/**
 * convocatorias.controlador.ts
 * Recibe las peticiones de /convocatorias, llama al servicio y construye la respuesta.
 * No usa Prisma: eso lo hace convocatorias.servicio.ts.
 */

import type { Request, Response } from "express";

import type { DatosId, DatosPaginacion } from "../esquemas/comunes.esquema";
import type { FiltrosConvocatorias } from "../esquemas/convocatorias.esquema";
import {
  actualizarConvocatoria,
  borrarConvocatoria,
  crearConvocatoria,
  listarConvocatorias,
  listarProximasACerrar,
  obtenerConvocatoria,
} from "../servicios/convocatorias.servicio";
import type { DatosToken } from "../utilidades/token";

/** GET /convocatorias: listado con filtros y paginado. Ruta pública. */
export async function listar(_req: Request, res: Response) {
  // 1. Los filtros ya los ha validado el middleware validar y están en res.locals.query.
  const filtros: FiltrosConvocatorias = res.locals.query;

  const { convocatorias, total } = await listarConvocatorias(filtros);

  res.status(200).json({
    datos: convocatorias,
    meta: { pagina: filtros.pagina, limite: filtros.limite, total },
  });
}

/** GET /convocatorias/:id: detalle de una convocatoria. Ruta pública. */
export async function detalle(_req: Request, res: Response) {
  const { id }: DatosId = res.locals.params;

  const convocatoria = await obtenerConvocatoria(id);

  res.status(200).json({ datos: convocatoria });
}

/** POST /convocatorias: crea una convocatoria. Solo EDITOR y ADMIN. */
export async function crear(req: Request, res: Response) {
  // 1. El autor es quien ha iniciado sesión: lo dejó autenticar en res.locals.usuario.
  const usuario: DatosToken = res.locals.usuario;

  const convocatoria = await crearConvocatoria(req.body, usuario.id);

  res.status(201).json({ datos: convocatoria, mensaje: "Convocatoria creada" });
}

/** PATCH /convocatorias/:id: edita una convocatoria. El EDITOR, solo las suyas. */
export async function actualizar(req: Request, res: Response) {
  const { id }: DatosId = res.locals.params;
  const usuario: DatosToken = res.locals.usuario;

  const convocatoria = await actualizarConvocatoria(id, req.body, usuario);

  res.status(200).json({ datos: convocatoria, mensaje: "Convocatoria actualizada" });
}

/** GET /convocatorias/proximas-a-cerrar: las que están a punto de cerrar. Ruta pública. */
export async function proximasACerrar(_req: Request, res: Response) {
  const paginacion: DatosPaginacion = res.locals.query;

  const { convocatorias, total } = await listarProximasACerrar(paginacion);

  res.status(200).json({
    datos: convocatorias,
    meta: { pagina: paginacion.pagina, limite: paginacion.limite, total },
  });
}

/** DELETE /convocatorias/:id: borra una convocatoria. Solo ADMIN. */
export async function borrar(_req: Request, res: Response) {
  const { id }: DatosId = res.locals.params;

  await borrarConvocatoria(id);

  // 204: ha ido bien y no hay nada que devolver.
  res.status(204).send();
}
