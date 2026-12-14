/**
 * comentarios.esquema.ts
 * Esquemas de zod de los comentarios: crear, editar, moderar y los filtros de los listados.
 * Los usa comentarios.rutas.ts y de ellos salen los tipos del servicio.
 */

import { z } from "zod";

import { EstadoComentario } from "../generated/prisma/client";
import { esquemaPaginacion, idNumerico } from "./comunes.esquema";

const contenido = z.string().trim().min(2).max(1000);

const MENSAJE_UN_CONTENIDO = "Indica publicacionId o convocatoriaId, solo uno de los dos";

// Tiene que venir uno de los dos ids: ni ninguno ni ambos.
function tieneUnSoloContenido(datos: { publicacionId?: number; convocatoriaId?: number }) {
  return (datos.publicacionId === undefined) !== (datos.convocatoriaId === undefined);
}

export const esquemaCrearComentario = z
  .object({
    contenido,
    publicacionId: idNumerico.optional(),
    convocatoriaId: idNumerico.optional(),
  })
  .refine(tieneUnSoloContenido, MENSAJE_UN_CONTENIDO);

// Solo se puede cambiar el texto: un comentario no se mueve a otro contenido.
export const esquemaActualizarComentario = z.object({ contenido });

// Moderar es aprobar o rechazar. Nadie puede devolverlo a PENDIENTE a mano.
export const esquemaModerarComentario = z.object({
  estado: z.enum([EstadoComentario.APROBADO, EstadoComentario.RECHAZADO]),
});

// Listado público: los comentarios de una publicación o de una convocatoria.
export const esquemaFiltrosComentarios = esquemaPaginacion
  .extend({
    publicacionId: z.coerce.number().int().positive().optional(),
    convocatoriaId: z.coerce.number().int().positive().optional(),
  })
  .refine(tieneUnSoloContenido, MENSAJE_UN_CONTENIDO);

// Listado de moderación: si no se indica estado, los que están por revisar.
export const esquemaFiltrosModeracion = esquemaPaginacion.extend({
  estado: z.enum(EstadoComentario).default(EstadoComentario.PENDIENTE),
});

export type DatosCrearComentario = z.infer<typeof esquemaCrearComentario>;
export type DatosActualizarComentario = z.infer<typeof esquemaActualizarComentario>;
export type DatosModerarComentario = z.infer<typeof esquemaModerarComentario>;
export type FiltrosComentarios = z.infer<typeof esquemaFiltrosComentarios>;
export type FiltrosModeracion = z.infer<typeof esquemaFiltrosModeracion>;
