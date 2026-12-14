/**
 * convocatorias.servicio.ts
 * Lógica de negocio de las convocatorias (ayudas, subvenciones y cursos).
 * Lo llama convocatorias.controlador.ts y es el único que habla con la base de datos (vía Prisma).
 */

import { DIAS_PROXIMAS_A_CERRAR } from "../config/constantes";
import { prisma } from "../config/prisma";
import type { DatosPaginacion } from "../esquemas/comunes.esquema";
import type {
  DatosActualizarConvocatoria,
  DatosCrearConvocatoria,
  FiltrosConvocatorias,
} from "../esquemas/convocatorias.esquema";
import type { Prisma } from "../generated/prisma/client";
import { ErrorApi } from "../utilidades/error-api";
import {
  calcularEstadoConvocatoria,
  type EstadoConvocatoria,
} from "../utilidades/estado-convocatoria";
import { generarSlugUnico } from "../utilidades/generar-slug";
import type { DatosToken } from "../utilidades/token";

// Datos relacionados que acompañan a cada convocatoria. Del autor solo el nombre, nunca el
// email ni la contraseña. "satisfies" comprueba que esto es un include válido de Prisma.
const incluirRelaciones = {
  autor: { select: { id: true, nombre: true } },
  categoria: { select: { id: true, nombre: true, slug: true } },
  localidades: { select: { localidad: { select: { id: true, nombre: true } } } },
} satisfies Prisma.ConvocatoriaInclude;

// El tipo de una convocatoria tal como la devuelve Prisma con esas relaciones.
type ConvocatoriaConRelaciones = Prisma.ConvocatoriaGetPayload<{
  include: typeof incluirRelaciones;
}>;

/**
 * Deja una convocatoria como se devuelve en la API: con las localidades sin la tabla
 * intermedia y con su estado calculado.
 */
function prepararRespuesta(convocatoria: ConvocatoriaConRelaciones) {
  return {
    ...convocatoria,
    // Prisma devuelve [{ localidad: { id, nombre } }]; nos quedamos con [{ id, nombre }].
    localidades: convocatoria.localidades.map((fila) => fila.localidad),
    estado: calcularEstadoConvocatoria(convocatoria.fechaInicio, convocatoria.fechaLimite),
  };
}

/**
 * Traduce el filtro ?estado a condiciones sobre las fechas, porque el estado no está en la
 * base de datos. Tiene que decir lo mismo que calcularEstadoConvocatoria.
 */
function condicionEstado(estado: EstadoConvocatoria, ahora: Date): Prisma.ConvocatoriaWhereInput {
  if (estado === "PROXIMA") {
    return { fechaInicio: { gt: ahora } };
  }

  if (estado === "CERRADA") {
    return { fechaLimite: { lt: ahora } };
  }

  return { fechaInicio: { lte: ahora }, fechaLimite: { gte: ahora } };
}

/**
 * La fecha límite tiene que ser posterior a la de inicio. Como el inicio es a las 00:00 y el
 * límite a las 23:59, una convocatoria de un solo día es válida.
 * @throws ErrorApi 422 si no lo es.
 */
function comprobarFechas(fechaInicio: Date, fechaLimite: Date) {
  if (fechaLimite <= fechaInicio) {
    throw new ErrorApi(
      422,
      "FECHAS_INVALIDAS",
      "La fecha límite debe ser posterior a la de inicio",
    );
  }
}

/**
 * Comprueba que la categoría y las localidades existen. Los parámetros son opcionales porque
 * al editar puede venir solo uno de los dos.
 * @throws ErrorApi 422 si alguno de los ids no existe.
 */
async function comprobarRelaciones(categoriaId?: number, localidades?: number[]) {
  if (categoriaId !== undefined) {
    const categoria = await prisma.categoria.findUnique({ where: { id: categoriaId } });

    if (!categoria) {
      throw new ErrorApi(422, "CATEGORIA_NO_EXISTE", "La categoría indicada no existe");
    }
  }

  if (localidades !== undefined) {
    // Contamos cuántos de esos ids existen. Vienen sin repetidos, así que deben ser todos.
    const encontradas = await prisma.localidad.count({ where: { id: { in: localidades } } });

    if (encontradas !== localidades.length) {
      throw new ErrorApi(422, "LOCALIDAD_NO_EXISTE", "Alguna de las localidades no existe");
    }
  }
}

/**
 * Devuelve una página de convocatorias, de la fecha límite más lejana a la más antigua.
 * @param filtros Paginación y filtros ya validados (esquemaFiltrosConvocatorias).
 * @returns Las convocatorias de esa página y el total que cumple los filtros.
 */
export async function listarConvocatorias(filtros: FiltrosConvocatorias) {
  const { pagina, limite, tipo, categoria, localidad, estado } = filtros;

  // 1. Condiciones de búsqueda. Prisma ignora las que valen undefined, así que los filtros
  //    que no vienen no filtran nada.
  const donde: Prisma.ConvocatoriaWhereInput = {
    tipo,
    categoriaId: categoria,
    // "some": que alguna de sus filas de la tabla intermedia sea esa localidad.
    localidades: localidad ? { some: { localidadId: localidad } } : undefined,
    ...(estado ? condicionEstado(estado, new Date()) : {}),
  };

  // 2. Los datos de la página y el total, con las mismas condiciones.
  //    El id desempata para que el orden entre páginas sea siempre el mismo.
  const [convocatorias, total] = await Promise.all([
    prisma.convocatoria.findMany({
      where: donde,
      include: incluirRelaciones,
      orderBy: [{ fechaLimite: "desc" }, { id: "desc" }],
      skip: (pagina - 1) * limite,
      take: limite,
    }),
    prisma.convocatoria.count({ where: donde }),
  ]);

  return { convocatorias: convocatorias.map(prepararRespuesta), total };
}

/**
 * Busca una convocatoria por su id.
 * @throws ErrorApi 404 si no existe.
 */
export async function obtenerConvocatoria(id: number) {
  const convocatoria = await prisma.convocatoria.findUnique({
    where: { id },
    include: incluirRelaciones,
  });

  if (!convocatoria) {
    throw new ErrorApi(404, "NO_ENCONTRADO", "La convocatoria no existe");
  }

  return prepararRespuesta(convocatoria);
}

/**
 * Crea una convocatoria.
 * @param datos Datos ya validados por zod (esquemaCrearConvocatoria).
 * @param autorId Id del usuario autenticado, que viene del token.
 * @returns La convocatoria creada, con sus relaciones y su estado.
 * @throws ErrorApi 422 si las fechas no tienen sentido o la categoría o una localidad no existen.
 */
export async function crearConvocatoria(datos: DatosCrearConvocatoria, autorId: number) {
  // 1. Reglas que zod no puede comprobar: comparan campos entre sí o miran la base de datos.
  comprobarFechas(datos.fechaInicio, datos.fechaLimite);
  await comprobarRelaciones(datos.categoriaId, datos.localidades);

  // 2. Slug único a partir del título (-2, -3… si el título se repite).
  const slug = await generarSlugUnico(datos.titulo, async (candidato) => {
    const existente = await prisma.convocatoria.findUnique({ where: { slug: candidato } });
    return existente !== null;
  });

  // 3. Las localidades no son una columna: cada una es una fila de la tabla intermedia.
  //    Prisma crea la convocatoria y esas filas en una sola operación (si algo falla,
  //    no se guarda nada). El autor sale del token, nunca del body.
  const { localidades, ...campos } = datos;
  const convocatoria = await prisma.convocatoria.create({
    data: {
      ...campos,
      slug,
      autorId,
      localidades: { create: localidades.map((localidadId) => ({ localidadId })) },
    },
    include: incluirRelaciones,
  });

  return prepararRespuesta(convocatoria);
}

/**
 * Edita una convocatoria. Solo cambia los campos que llegan.
 * @param id Id de la convocatoria.
 * @param datos Datos ya validados por zod (esquemaActualizarConvocatoria).
 * @param usuario Quién la edita (id y rol, del token).
 * @returns La convocatoria actualizada.
 * @throws ErrorApi 404 si no existe, 403 si no es suya, 409 si está cerrada y 422 si las
 * fechas o los ids no son válidos.
 */
export async function actualizarConvocatoria(
  id: number,
  datos: DatosActualizarConvocatoria,
  usuario: DatosToken,
) {
  // 1. Tiene que existir.
  const actual = await prisma.convocatoria.findUnique({ where: { id } });

  if (!actual) {
    throw new ErrorApi(404, "NO_ENCONTRADO", "La convocatoria no existe");
  }

  // 2. El EDITOR solo toca las suyas; el ADMIN, cualquiera.
  if (usuario.rol !== "ADMIN" && actual.autorId !== usuario.id) {
    throw new ErrorApi(403, "SIN_PERMISO", "Solo puedes editar tus convocatorias");
  }

  // 3. Se mira el estado que tiene ahora, antes de aplicar los cambios.
  //    409 porque la petición está bien, pero choca con el estado de la convocatoria.
  if (calcularEstadoConvocatoria(actual.fechaInicio, actual.fechaLimite) === "CERRADA") {
    throw new ErrorApi(409, "CONVOCATORIA_CERRADA", "No se puede editar una convocatoria cerrada");
  }

  // 4. Si una fecha no viene, se compara con la que ya está guardada.
  comprobarFechas(datos.fechaInicio ?? actual.fechaInicio, datos.fechaLimite ?? actual.fechaLimite);
  await comprobarRelaciones(datos.categoriaId, datos.localidades);

  // 5. Si vienen localidades, se borran sus filas de la tabla intermedia y se crean las
  //    nuevas, todo en la misma operación. El slug no se toca para no romper enlaces.
  const { localidades, ...campos } = datos;
  const convocatoria = await prisma.convocatoria.update({
    where: { id },
    data: {
      ...campos,
      // A mano: si solo cambian las localidades, Prisma no renueva esta fecha.
      actualizadoEn: new Date(),
      localidades: localidades
        ? { deleteMany: {}, create: localidades.map((localidadId) => ({ localidadId })) }
        : undefined,
    },
    include: incluirRelaciones,
  });

  return prepararRespuesta(convocatoria);
}

/**
 * Devuelve las convocatorias cuyo plazo termina en los próximos días, la más urgente primero.
 * @param paginacion Página y límite ya validados (esquemaPaginacion).
 * @returns Las convocatorias de esa página y el total.
 */
export async function listarProximasACerrar({ pagina, limite }: DatosPaginacion) {
  // 1. Desde ahora (las cerradas no salen) hasta dentro de DIAS_PROXIMAS_A_CERRAR días.
  const ahora = new Date();
  const tope = new Date(ahora.getTime() + DIAS_PROXIMAS_A_CERRAR * 24 * 60 * 60 * 1000);
  const donde: Prisma.ConvocatoriaWhereInput = { fechaLimite: { gte: ahora, lte: tope } };

  // 2. Aquí el orden es ascendente: interesa ver primero la que antes cierra.
  const [convocatorias, total] = await Promise.all([
    prisma.convocatoria.findMany({
      where: donde,
      include: incluirRelaciones,
      orderBy: [{ fechaLimite: "asc" }, { id: "asc" }],
      skip: (pagina - 1) * limite,
      take: limite,
    }),
    prisma.convocatoria.count({ where: donde }),
  ]);

  return { convocatorias: convocatorias.map(prepararRespuesta), total };
}

/**
 * Borra una convocatoria. La base de datos borra con ella sus filas de localidades y sus
 * comentarios (onDelete: Cascade en el schema.prisma).
 * @throws ErrorApi 404 si no existe.
 */
export async function borrarConvocatoria(id: number) {
  // 1. Se comprueba antes para responder 404 y no un error de Prisma.
  const convocatoria = await prisma.convocatoria.findUnique({ where: { id } });

  if (!convocatoria) {
    throw new ErrorApi(404, "NO_ENCONTRADO", "La convocatoria no existe");
  }

  await prisma.convocatoria.delete({ where: { id } });
}
