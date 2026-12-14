/**
 * publicaciones.servicio.ts
 * Lógica de negocio de las publicaciones. Lo llama publicaciones.controlador.ts y es el único
 * que habla con la base de datos (vía Prisma).
 */

import { prisma } from "../config/prisma";
import type { DatosPaginacion } from "../esquemas/comunes.esquema";
import type {
  DatosActualizarPublicacion,
  DatosCrearPublicacion,
  FiltrosGestion,
  FiltrosPublicaciones,
} from "../esquemas/publicaciones.esquema";
import type { EstadoPublicacion, Prisma } from "../generated/prisma/client";
import { ErrorApi } from "../utilidades/error-api";
import { calcularEstadoPublicacion } from "../utilidades/estado-publicacion";
import { generarSlugUnico } from "../utilidades/generar-slug";
import { borrarImagen, guardarImagen, type ImagenSubida } from "../utilidades/imagenes";
import type { DatosToken } from "../utilidades/token";
import { comprobarRelaciones } from "./relaciones.servicio";

// Del autor solo el nombre, nunca el email ni la contraseña.
const incluirRelaciones = {
  autor: { select: { id: true, nombre: true } },
  categoria: { select: { id: true, nombre: true, slug: true } },
  localidades: { select: { localidad: { select: { id: true, nombre: true } } } },
} satisfies Prisma.PublicacionInclude;

// Lo que necesita prepararRespuesta de una publicación.
type DatosParaRespuesta = {
  estado: EstadoPublicacion;
  fechaPublicacion: Date | null;
  localidades: { localidad: { id: number; nombre: string } }[];
};

/**
 * Deja una publicación como se devuelve en la API. La <T> es un "tipo genérico": sirve igual
 * con contenido (detalle) y sin él (listados), y no se pierde ningún campo.
 */
function prepararRespuesta<T extends DatosParaRespuesta>(publicacion: T) {
  return {
    ...publicacion,
    localidades: publicacion.localidades.map((fila) => fila.localidad),
    estado: calcularEstadoPublicacion(publicacion.estado, publicacion.fechaPublicacion),
  };
}

/**
 * Condiciones de cada estado. Tiene que decir lo mismo que calcularEstadoPublicacion.
 * PUBLICADA es además lo único que puede ver el público.
 */
function condicionEstado(estado: EstadoPublicacion, ahora: Date): Prisma.PublicacionWhereInput {
  if (estado === "BORRADOR") {
    return { estado: "BORRADOR" };
  }

  if (estado === "PROGRAMADA") {
    return { estado: "PROGRAMADA", fechaPublicacion: { gt: ahora } };
  }

  return {
    OR: [{ estado: "PUBLICADA" }, { estado: "PROGRAMADA", fechaPublicacion: { lte: ahora } }],
  };
}

/** Una página de publicaciones y el total. En los listados no va el contenido, solo el resumen. */
async function buscarPagina(
  donde: Prisma.PublicacionWhereInput,
  orderBy: Prisma.PublicacionOrderByWithRelationInput[],
  pagina: number,
  limite: number,
) {
  const [publicaciones, total] = await Promise.all([
    prisma.publicacion.findMany({
      where: donde,
      include: incluirRelaciones,
      omit: { contenido: true },
      orderBy,
      skip: (pagina - 1) * limite,
      take: limite,
    }),
    prisma.publicacion.count({ where: donde }),
  ]);

  return { publicaciones: publicaciones.map(prepararRespuesta), total };
}

/** Listado público: solo lo publicado, lo más reciente primero. */
export async function listarPublicaciones(filtros: FiltrosPublicaciones) {
  const { pagina, limite, categoria, localidad } = filtros;

  const donde: Prisma.PublicacionWhereInput = {
    categoriaId: categoria,
    localidades: localidad ? { some: { localidadId: localidad } } : undefined,
    ...condicionEstado("PUBLICADA", new Date()),
  };

  return buscarPagina(donde, [{ fechaPublicacion: "desc" }, { id: "desc" }], pagina, limite);
}

/** Listado de gestión: el EDITOR ve las suyas y el ADMIN todas, en cualquier estado. */
export async function listarGestion(filtros: FiltrosGestion, usuario: DatosToken) {
  const { pagina, limite, categoria, localidad, estado } = filtros;

  const donde: Prisma.PublicacionWhereInput = {
    autorId: usuario.rol === "ADMIN" ? undefined : usuario.id,
    categoriaId: categoria,
    localidades: localidad ? { some: { localidadId: localidad } } : undefined,
    ...(estado ? condicionEstado(estado, new Date()) : {}),
  };

  // Primero lo último que se ha tocado, que es en lo que se estará trabajando.
  return buscarPagina(donde, [{ actualizadoEn: "desc" }, { id: "desc" }], pagina, limite);
}

/**
 * Detalle público.
 * @throws ErrorApi 404 si no existe o no está publicada (no se distingue a propósito).
 */
export async function obtenerPublicacion(id: number) {
  const publicacion = await prisma.publicacion.findFirst({
    where: { id, ...condicionEstado("PUBLICADA", new Date()) },
    include: incluirRelaciones,
  });

  if (!publicacion) {
    throw new ErrorApi(404, "NO_ENCONTRADO", "La publicación no existe");
  }

  return prepararRespuesta(publicacion);
}

/**
 * Detalle de gestión, en cualquier estado.
 * @throws ErrorApi 404 si no existe y 403 si un EDITOR pide una que no es suya.
 */
export async function obtenerGestion(id: number, usuario: DatosToken) {
  const publicacion = await prisma.publicacion.findUnique({
    where: { id },
    include: incluirRelaciones,
  });

  if (!publicacion) {
    throw new ErrorApi(404, "NO_ENCONTRADO", "La publicación no existe");
  }

  if (usuario.rol !== "ADMIN" && publicacion.autorId !== usuario.id) {
    throw new ErrorApi(403, "SIN_PERMISO", "Solo puedes ver tus publicaciones");
  }

  return prepararRespuesta(publicacion);
}

/**
 * Crea una publicación, siempre como borrador (es el valor por defecto en la base de datos).
 * @param datos Datos ya validados por zod (esquemaCrearPublicacion).
 * @param autorId Id del usuario autenticado, que viene del token.
 * @throws ErrorApi 422 si la categoría o una localidad no existen.
 */
export async function crearPublicacion(datos: DatosCrearPublicacion, autorId: number) {
  // 1. Lo que zod no puede saber sin mirar la base de datos.
  await comprobarRelaciones(datos.categoriaId, datos.localidades);

  // 2. Slug único a partir del título.
  const slug = await generarSlugUnico(datos.titulo, async (candidato) => {
    const existente = await prisma.publicacion.findUnique({ where: { slug: candidato } });
    return existente !== null;
  });

  // 3. La publicación y sus filas de la tabla intermedia, en una sola operación.
  const { localidades, ...campos } = datos;
  const publicacion = await prisma.publicacion.create({
    data: {
      ...campos,
      slug,
      autorId,
      localidades: { create: localidades.map((localidadId) => ({ localidadId })) },
    },
    include: incluirRelaciones,
  });

  return prepararRespuesta(publicacion);
}

/**
 * Decide qué estado y qué fecha se guardan al editar. Lo que sale undefined no se toca.
 * @throws ErrorApi 422 si la fecha sobra, falta o no es futura.
 */
function calcularCambioEstado(
  actual: { estado: EstadoPublicacion; fechaPublicacion: Date | null },
  datos: DatosActualizarPublicacion,
  ahora: Date,
) {
  // El estado que se ve ahora: una programada cuya fecha ya pasó cuenta como publicada.
  const estadoActual = calcularEstadoPublicacion(actual.estado, actual.fechaPublicacion, ahora);
  const estadoFinal = datos.estado ?? estadoActual;

  // 1. La fecha solo tiene sentido al programar.
  if (datos.fechaPublicacion && estadoFinal !== "PROGRAMADA") {
    throw new ErrorApi(422, "FECHA_NO_PERMITIDA", "La fecha solo se indica al programar");
  }

  // 2. Si no se pide ni estado ni fecha, se quedan como están.
  if (!datos.estado && !datos.fechaPublicacion) {
    return {};
  }

  if (estadoFinal === "BORRADOR") {
    return { estado: estadoFinal, fechaPublicacion: null };
  }

  // 3. Publicar: si ya estaba publicada, conserva su fecha original.
  if (estadoFinal === "PUBLICADA") {
    const fecha = estadoActual === "PUBLICADA" ? actual.fechaPublicacion : ahora;
    return { estado: estadoFinal, fechaPublicacion: fecha };
  }

  // 4. Programar: hace falta una fecha futura, la nueva o la que ya tenía.
  const fecha = datos.fechaPublicacion ?? actual.fechaPublicacion;

  if (!fecha || fecha <= ahora) {
    throw new ErrorApi(422, "FECHA_NO_VALIDA", "Para programar hace falta una fecha futura");
  }

  return { estado: estadoFinal, fechaPublicacion: fecha };
}

/**
 * Busca una publicación que el usuario pueda modificar.
 * @throws ErrorApi 404 si no existe y 403 si un EDITOR pide una que no es suya.
 */
async function buscarEditable(id: number, usuario: DatosToken) {
  const publicacion = await prisma.publicacion.findUnique({ where: { id } });

  if (!publicacion) {
    throw new ErrorApi(404, "NO_ENCONTRADO", "La publicación no existe");
  }

  if (usuario.rol !== "ADMIN" && publicacion.autorId !== usuario.id) {
    throw new ErrorApi(403, "SIN_PERMISO", "Solo puedes editar tus publicaciones");
  }

  return publicacion;
}

/**
 * Edita una publicación y guarda la versión anterior si cambia el texto.
 * @throws ErrorApi 404 si no existe, 403 si no es suya, 409 si se publica sin imagen y 422
 * si la fecha o los ids no son válidos.
 */
export async function actualizarPublicacion(
  id: number,
  datos: DatosActualizarPublicacion,
  usuario: DatosToken,
) {
  // 1. Existe y la puede tocar.
  const actual = await buscarEditable(id, usuario);

  // 2. Reglas de ids, fecha e imagen.
  await comprobarRelaciones(datos.categoriaId, datos.localidades);
  const cambioEstado = calcularCambioEstado(actual, datos, new Date());

  if (cambioEstado.estado && cambioEstado.estado !== "BORRADOR" && !actual.imagen) {
    throw new ErrorApi(409, "SIN_IMAGEN", "No se puede publicar ni programar sin imagen");
  }

  // 3. ¿Cambia el texto? Solo entonces hay versión nueva en el historial.
  const cambiaElTexto =
    (datos.titulo !== undefined && datos.titulo !== actual.titulo) ||
    (datos.resumen !== undefined && datos.resumen !== actual.resumen) ||
    (datos.contenido !== undefined && datos.contenido !== actual.contenido);

  // 4. Todo en una sola operación: si falla algo, no queda una versión suelta.
  const { localidades, ...campos } = datos;
  const publicacion = await prisma.publicacion.update({
    where: { id },
    data: {
      ...campos,
      ...cambioEstado,
      // A mano: si solo cambian las localidades, Prisma no renueva esta fecha.
      actualizadoEn: new Date(),
      localidades: localidades
        ? { deleteMany: {}, create: localidades.map((localidadId) => ({ localidadId })) }
        : undefined,
      versiones: cambiaElTexto
        ? {
            create: {
              editorId: usuario.id,
              titulo: actual.titulo,
              resumen: actual.resumen,
              contenido: actual.contenido,
            },
          }
        : undefined,
    },
    include: incluirRelaciones,
  });

  return prepararRespuesta(publicacion);
}

/**
 * Historial de una publicación, de la versión más reciente a la más antigua.
 * @throws ErrorApi 404 si no existe y 403 si un EDITOR pide una que no es suya.
 */
export async function listarVersiones(
  id: number,
  { pagina, limite }: DatosPaginacion,
  usuario: DatosToken,
) {
  // 1. Mismos permisos que el detalle de gestión, así que se reutiliza su comprobación.
  await obtenerGestion(id, usuario);

  // 2. Las versiones de esa publicación, con el nombre de quien la editó.
  const donde = { publicacionId: id };
  const [versiones, total] = await Promise.all([
    prisma.publicacionVersion.findMany({
      where: donde,
      include: { editor: { select: { id: true, nombre: true } } },
      orderBy: { id: "desc" },
      skip: (pagina - 1) * limite,
      take: limite,
    }),
    prisma.publicacionVersion.count({ where: donde }),
  ]);

  return { versiones, total };
}

/**
 * Borra una publicación. La base de datos borra con ella sus versiones, sus localidades y sus
 * comentarios (onDelete: Cascade en el schema.prisma).
 * @throws ErrorApi 404 si no existe.
 */
export async function borrarPublicacion(id: number) {
  const publicacion = await prisma.publicacion.findUnique({ where: { id } });

  if (!publicacion) {
    throw new ErrorApi(404, "NO_ENCONTRADO", "La publicación no existe");
  }

  await prisma.publicacion.delete({ where: { id } });

  if (publicacion.imagen) {
    await borrarImagen(publicacion.imagen);
  }
}

/**
 * Pone o cambia la imagen de una publicación.
 * @throws ErrorApi 404 si no existe y 403 si un EDITOR pide una que no es suya.
 */
export async function cambiarImagen(id: number, imagen: ImagenSubida, usuario: DatosToken) {
  // 1. Permisos antes de escribir nada en el disco.
  const actual = await buscarEditable(id, usuario);

  // 2. Primero se guarda la nueva y se apunta en la base de datos.
  const ruta = await guardarImagen(imagen.contenido, "publicaciones", imagen.extension);
  const publicacion = await prisma.publicacion.update({
    where: { id },
    data: { imagen: ruta },
    include: incluirRelaciones,
  });

  // 3. La anterior se borra al final: si algo falla antes, no se pierde.
  if (actual.imagen) {
    await borrarImagen(actual.imagen);
  }

  return prepararRespuesta(publicacion);
}
