/**
 * comentarios.controlador.ts
 * Recibe las peticiones de /comentarios, llama al servicio y construye la respuesta.
 * No usa Prisma: eso lo hace comentarios.servicio.ts.
 */

import type { Request, Response } from "express";

import type { FiltrosComentarios, FiltrosModeracion } from "../esquemas/comentarios.esquema";
import type { DatosId, DatosPaginacion } from "../esquemas/comunes.esquema";
import {
  actualizarComentario,
  borrarComentario,
  crearComentario,
  listarComentarios,
  listarMios,
  listarModeracion,
  moderarComentario,
  obtenerComentario,
} from "../servicios/comentarios.servicio";
import type { DatosToken } from "../utilidades/token";

/** GET /comentarios: los aprobados de un contenido. Ruta pública. */
export async function listar(_req: Request, res: Response) {
  const filtros: FiltrosComentarios = res.locals.query;

  const { comentarios, total } = await listarComentarios(filtros);

  res.status(200).json({
    datos: comentarios,
    meta: { pagina: filtros.pagina, limite: filtros.limite, total },
  });
}

/** GET /comentarios/:id: un comentario aprobado. Ruta pública. */
export async function detalle(_req: Request, res: Response) {
  const { id }: DatosId = res.locals.params;

  const comentario = await obtenerComentario(id);

  res.status(200).json({ datos: comentario });
}

/** GET /comentarios/mios: los del usuario que ha iniciado sesión. */
export async function mios(_req: Request, res: Response) {
  const paginacion: DatosPaginacion = res.locals.query;
  const usuario: DatosToken = res.locals.usuario;

  const { comentarios, total } = await listarMios(paginacion, usuario);

  res.status(200).json({
    datos: comentarios,
    meta: { pagina: paginacion.pagina, limite: paginacion.limite, total },
  });
}

/** GET /comentarios/moderacion: por estado. Solo EDITOR y ADMIN. */
export async function moderacion(_req: Request, res: Response) {
  const filtros: FiltrosModeracion = res.locals.query;

  const { comentarios, total } = await listarModeracion(filtros);

  res.status(200).json({
    datos: comentarios,
    meta: { pagina: filtros.pagina, limite: filtros.limite, total },
  });
}

/** POST /comentarios: cualquier usuario con sesión. */
export async function crear(req: Request, res: Response) {
  const usuario: DatosToken = res.locals.usuario;

  const comentario = await crearComentario(req.body, usuario);

  res.status(201).json({ datos: comentario, mensaje: "Comentario enviado, pendiente de revisión" });
}

/** PATCH /comentarios/:id: el autor cambia el texto. */
export async function actualizar(req: Request, res: Response) {
  const { id }: DatosId = res.locals.params;
  const usuario: DatosToken = res.locals.usuario;

  const comentario = await actualizarComentario(id, req.body, usuario);

  res.status(200).json({ datos: comentario, mensaje: "Comentario pendiente de revisión" });
}

/** PATCH /comentarios/:id/estado: aprobar o rechazar. Solo EDITOR y ADMIN. */
export async function moderar(req: Request, res: Response) {
  const { id }: DatosId = res.locals.params;
  const usuario: DatosToken = res.locals.usuario;

  const comentario = await moderarComentario(id, req.body, usuario);

  res.status(200).json({ datos: comentario, mensaje: "Comentario moderado" });
}

/** DELETE /comentarios/:id: su autor o el ADMIN. */
export async function borrar(_req: Request, res: Response) {
  const { id }: DatosId = res.locals.params;
  const usuario: DatosToken = res.locals.usuario;

  await borrarComentario(id, usuario);

  res.status(204).send();
}
