/**
 * comentarios.servicio.ts
 * Lógica de negocio de los comentarios. Lo llama comentarios.controlador.ts y es el único
 * que habla con la base de datos (vía Prisma).
 */

import { MAX_COMENTARIOS_POR_HORA } from "../config/constantes";
import { prisma } from "../config/prisma";
import type {
  DatosActualizarComentario,
  DatosCrearComentario,
  DatosModerarComentario,
  FiltrosComentarios,
  FiltrosModeracion,
} from "../esquemas/comentarios.esquema";
import type { DatosPaginacion } from "../esquemas/comunes.esquema";
import type { Prisma } from "../generated/prisma/client";
import { ErrorApi } from "../utilidades/error-api";
import type { DatosToken } from "../utilidades/token";
import { obtenerConvocatoria } from "./convocatorias.servicio";
import { obtenerPublicacion } from "./publicaciones.servicio";

// Del autor y del moderador solo el nombre.
const incluirAutor = {
  autor: { select: { id: true, nombre: true } },
} satisfies Prisma.ComentarioInclude;

// En los listados privados hace falta saber además de qué contenido es cada comentario.
const incluirTodo = {
  ...incluirAutor,
  moderador: { select: { id: true, nombre: true } },
  publicacion: { select: { id: true, titulo: true } },
  convocatoria: { select: { id: true, titulo: true } },
} satisfies Prisma.ComentarioInclude;

// Quién lo moderó no le interesa al público.
const ocultarModeracion = { moderadorId: true, moderadoEn: true } as const;

/**
 * Comprueba que el público puede ver el contenido del que cuelga un comentario.
 * @throws ErrorApi 404 si no existe o es una publicación sin publicar.
 */
async function comprobarContenidoVisible(
  publicacionId?: number | null,
  convocatoriaId?: number | null,
) {
  if (publicacionId) {
    await obtenerPublicacion(publicacionId);
  }

  if (convocatoriaId) {
    await obtenerConvocatoria(convocatoriaId);
  }
}

/** Listado público: los aprobados de un contenido, en orden de conversación. */
export async function listarComentarios(filtros: FiltrosComentarios) {
  const { pagina, limite, publicacionId, convocatoriaId } = filtros;

  // 1. Si el contenido no se puede ver, sus comentarios tampoco.
  await comprobarContenidoVisible(publicacionId, convocatoriaId);

  // 2. Solo los aprobados, el más antiguo primero.
  const donde: Prisma.ComentarioWhereInput = {
    publicacionId,
    convocatoriaId,
    estado: "APROBADO",
  };

  const [comentarios, total] = await Promise.all([
    prisma.comentario.findMany({
      where: donde,
      include: incluirAutor,
      omit: ocultarModeracion,
      orderBy: [{ creadoEn: "asc" }, { id: "asc" }],
      skip: (pagina - 1) * limite,
      take: limite,
    }),
    prisma.comentario.count({ where: donde }),
  ]);

  return { comentarios, total };
}

/**
 * Detalle público.
 * @throws ErrorApi 404 si no existe, no está aprobado o su contenido no se puede ver.
 */
export async function obtenerComentario(id: number) {
  const comentario = await prisma.comentario.findFirst({
    where: { id, estado: "APROBADO" },
    include: incluirAutor,
    omit: ocultarModeracion,
  });

  if (!comentario) {
    throw new ErrorApi(404, "NO_ENCONTRADO", "El comentario no existe");
  }

  await comprobarContenidoVisible(comentario.publicacionId, comentario.convocatoriaId);

  return comentario;
}

/** Una página de un listado privado. */
async function buscarPagina(
  donde: Prisma.ComentarioWhereInput,
  orden: "asc" | "desc",
  { pagina, limite }: DatosPaginacion,
) {
  const [comentarios, total] = await Promise.all([
    prisma.comentario.findMany({
      where: donde,
      include: incluirTodo,
      orderBy: [{ creadoEn: orden }, { id: orden }],
      skip: (pagina - 1) * limite,
      take: limite,
    }),
    prisma.comentario.count({ where: donde }),
  ]);

  return { comentarios, total };
}

/** Los comentarios propios, en cualquier estado, el más reciente primero. */
export async function listarMios(paginacion: DatosPaginacion, usuario: DatosToken) {
  return buscarPagina({ autorId: usuario.id }, "desc", paginacion);
}

/** Para moderar: por estado, el que más lleva esperando primero. */
export async function listarModeracion({ estado, ...paginacion }: FiltrosModeracion) {
  return buscarPagina({ estado }, "asc", paginacion);
}

/**
 * Comprueba que se puede escribir en ese contenido.
 * @throws ErrorApi 404 si no se puede ver y 409 si es una convocatoria cerrada.
 */
async function comprobarAdmiteComentarios(
  publicacionId?: number | null,
  convocatoriaId?: number | null,
) {
  if (publicacionId) {
    await obtenerPublicacion(publicacionId);
  }

  if (convocatoriaId) {
    const convocatoria = await obtenerConvocatoria(convocatoriaId);

    if (convocatoria.estado === "CERRADA") {
      throw new ErrorApi(409, "CONVOCATORIA_CERRADA", "La convocatoria está cerrada");
    }
  }
}

/**
 * Crea un comentario, que queda PENDIENTE (es el valor por defecto en la base de datos).
 * @throws ErrorApi 404, 409 o 429 si se ha superado el límite por hora.
 */
export async function crearComentario(datos: DatosCrearComentario, usuario: DatosToken) {
  // 1. El contenido tiene que admitir comentarios.
  await comprobarAdmiteComentarios(datos.publicacionId, datos.convocatoriaId);

  // 2. Antispam: cuántos ha escrito en los últimos 60 minutos.
  const haceUnaHora = new Date(Date.now() - 60 * 60 * 1000);
  const recientes = await prisma.comentario.count({
    where: { autorId: usuario.id, creadoEn: { gte: haceUnaHora } },
  });

  if (recientes >= MAX_COMENTARIOS_POR_HORA) {
    throw new ErrorApi(
      429,
      "DEMASIADOS_COMENTARIOS",
      "Has llegado al límite de comentarios por hora. Prueba más tarde",
    );
  }

  return prisma.comentario.create({
    data: { ...datos, autorId: usuario.id },
    include: incluirAutor,
    omit: ocultarModeracion,
  });
}

/**
 * @throws ErrorApi 404 si el comentario no existe.
 */
async function buscarComentario(id: number) {
  const comentario = await prisma.comentario.findUnique({ where: { id } });

  if (!comentario) {
    throw new ErrorApi(404, "NO_ENCONTRADO", "El comentario no existe");
  }

  return comentario;
}

/**
 * Solo el autor. El comentario vuelve a PENDIENTE, porque el texto nuevo no está revisado.
 * @throws ErrorApi 404, 403 si no es suyo y 409 si la convocatoria está cerrada.
 */
export async function actualizarComentario(
  id: number,
  datos: DatosActualizarComentario,
  usuario: DatosToken,
) {
  // 1. Ni siquiera el ADMIN cambia lo que ha escrito otra persona.
  const actual = await buscarComentario(id);

  if (actual.autorId !== usuario.id) {
    throw new ErrorApi(403, "SIN_PERMISO", "Solo puedes editar tus comentarios");
  }

  // 2. El contenido tiene que seguir admitiendo comentarios.
  await comprobarAdmiteComentarios(actual.publicacionId, actual.convocatoriaId);

  // 3. Se guarda el texto y se borra la moderación anterior.
  return prisma.comentario.update({
    where: { id },
    data: {
      contenido: datos.contenido,
      estado: "PENDIENTE",
      moderadorId: null,
      moderadoEn: null,
    },
    include: incluirAutor,
    omit: ocultarModeracion,
  });
}

/**
 * Aprueba o rechaza, y apunta quién lo ha hecho y cuándo.
 * @throws ErrorApi 404 si no existe.
 */
export async function moderarComentario(
  id: number,
  datos: DatosModerarComentario,
  usuario: DatosToken,
) {
  await buscarComentario(id);

  return prisma.comentario.update({
    where: { id },
    data: { estado: datos.estado, moderadorId: usuario.id, moderadoEn: new Date() },
    include: incluirTodo,
  });
}

/**
 * Borra un comentario: su autor o el ADMIN.
 * @throws ErrorApi 404 si no existe y 403 si no puede borrarlo.
 */
export async function borrarComentario(id: number, usuario: DatosToken) {
  const comentario = await buscarComentario(id);

  if (usuario.rol !== "ADMIN" && comentario.autorId !== usuario.id) {
    throw new ErrorApi(403, "SIN_PERMISO", "No puedes borrar este comentario");
  }

  await prisma.comentario.delete({ where: { id } });
}
