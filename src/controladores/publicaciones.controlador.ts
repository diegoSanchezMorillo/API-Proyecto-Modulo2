/**
 * publicaciones.controlador.ts
 * Recibe las peticiones de /publicaciones, llama al servicio y construye la respuesta.
 * No usa Prisma: eso lo hace publicaciones.servicio.ts.
 */

import type { Request, Response } from "express";

import type { DatosId, DatosPaginacion } from "../esquemas/comunes.esquema";
import type { FiltrosGestion, FiltrosPublicaciones } from "../esquemas/publicaciones.esquema";
import {
  actualizarPublicacion,
  borrarPublicacion,
  cambiarImagen,
  crearPublicacion,
  listarGestion,
  listarPublicaciones,
  listarVersiones,
  obtenerGestion,
  obtenerPublicacion,
} from "../servicios/publicaciones.servicio";
import type { ImagenSubida } from "../utilidades/imagenes";
import type { DatosToken } from "../utilidades/token";

/** GET /publicaciones: solo lo publicado. Ruta pública. */
export async function listar(_req: Request, res: Response) {
  const filtros: FiltrosPublicaciones = res.locals.query;

  const { publicaciones, total } = await listarPublicaciones(filtros);

  res.status(200).json({
    datos: publicaciones,
    meta: { pagina: filtros.pagina, limite: filtros.limite, total },
  });
}

/** GET /publicaciones/:id: detalle de una publicada. Ruta pública. */
export async function detalle(_req: Request, res: Response) {
  const { id }: DatosId = res.locals.params;

  const publicacion = await obtenerPublicacion(id);

  res.status(200).json({ datos: publicacion });
}

/** GET /publicaciones/gestion: en cualquier estado. EDITOR (las suyas) y ADMIN. */
export async function listarDeGestion(_req: Request, res: Response) {
  const filtros: FiltrosGestion = res.locals.query;
  const usuario: DatosToken = res.locals.usuario;

  const { publicaciones, total } = await listarGestion(filtros, usuario);

  res.status(200).json({
    datos: publicaciones,
    meta: { pagina: filtros.pagina, limite: filtros.limite, total },
  });
}

/** GET /publicaciones/gestion/:id: detalle en cualquier estado. EDITOR (las suyas) y ADMIN. */
export async function detalleDeGestion(_req: Request, res: Response) {
  const { id }: DatosId = res.locals.params;
  const usuario: DatosToken = res.locals.usuario;

  const publicacion = await obtenerGestion(id, usuario);

  res.status(200).json({ datos: publicacion });
}

/** POST /publicaciones: crea un borrador. Solo EDITOR y ADMIN. */
export async function crear(req: Request, res: Response) {
  const usuario: DatosToken = res.locals.usuario;

  const publicacion = await crearPublicacion(req.body, usuario.id);

  res.status(201).json({ datos: publicacion, mensaje: "Publicación creada" });
}

/** PATCH /publicaciones/:id: edita una publicación. El EDITOR, solo las suyas. */
export async function actualizar(req: Request, res: Response) {
  const { id }: DatosId = res.locals.params;
  const usuario: DatosToken = res.locals.usuario;

  const publicacion = await actualizarPublicacion(id, req.body, usuario);

  res.status(200).json({ datos: publicacion, mensaje: "Publicación actualizada" });
}

/** GET /publicaciones/:id/versiones: el historial. EDITOR (las suyas) y ADMIN. */
export async function versiones(_req: Request, res: Response) {
  const { id }: DatosId = res.locals.params;
  const paginacion: DatosPaginacion = res.locals.query;
  const usuario: DatosToken = res.locals.usuario;

  const { versiones, total } = await listarVersiones(id, paginacion, usuario);

  res.status(200).json({
    datos: versiones,
    meta: { pagina: paginacion.pagina, limite: paginacion.limite, total },
  });
}

/** DELETE /publicaciones/:id: borra una publicación. Solo ADMIN. */
export async function borrar(_req: Request, res: Response) {
  const { id }: DatosId = res.locals.params;

  await borrarPublicacion(id);

  res.status(204).send();
}

/** PUT /publicaciones/:id/imagen: sube o cambia la imagen. EDITOR (las suyas) y ADMIN. */
export async function subir(_req: Request, res: Response) {
  const { id }: DatosId = res.locals.params;
  const imagen: ImagenSubida = res.locals.imagen;
  const usuario: DatosToken = res.locals.usuario;

  const publicacion = await cambiarImagen(id, imagen, usuario);

  res.status(200).json({ datos: publicacion, mensaje: "Imagen guardada" });
}
