/**
 * publicaciones.esquema.ts
 * Esquemas de zod de las publicaciones: crear, editar y los filtros de los listados.
 * Los usa publicaciones.rutas.ts y de ellos salen los tipos del servicio.
 */

import { z } from "zod";

import { EstadoPublicacion } from "../generated/prisma/client";
import {
  esquemaLocalidades,
  esquemaPaginacion,
  esquemaTitulo,
  idNumerico,
} from "./comunes.esquema";

// No lleva estado: una publicación nueva es siempre un borrador, porque aún no tiene imagen.
export const esquemaCrearPublicacion = z.object({
  titulo: esquemaTitulo,
  // El texto corto que sale en los listados (en la base de datos caben 300).
  resumen: z.string().trim().min(10).max(300),
  contenido: z.string().trim().min(20).max(10000),
  categoriaId: idNumerico,
  localidades: esquemaLocalidades,
});

// Al editar se puede cambiar además el estado. La fecha solo tiene sentido al programar.
export const esquemaActualizarPublicacion = esquemaCrearPublicacion
  .extend({
    estado: z.enum(EstadoPublicacion),
    // Solo el día (2026-12-31): se publica a las 00:00 (UTC).
    fechaPublicacion: z.iso.date().transform((dia) => new Date(`${dia}T00:00:00.000Z`)),
  })
  .partial()
  .refine((datos) => Object.keys(datos).length > 0, "Manda al menos un campo");

// Filtros del listado público.
export const esquemaFiltrosPublicaciones = esquemaPaginacion.extend({
  categoria: z.coerce.number().int().positive().optional(),
  localidad: z.coerce.number().int().positive().optional(),
});

// El listado de gestión permite además filtrar por estado.
export const esquemaFiltrosGestion = esquemaFiltrosPublicaciones.extend({
  estado: z.enum(EstadoPublicacion).optional(),
});

export type DatosCrearPublicacion = z.infer<typeof esquemaCrearPublicacion>;
export type DatosActualizarPublicacion = z.infer<typeof esquemaActualizarPublicacion>;
export type FiltrosPublicaciones = z.infer<typeof esquemaFiltrosPublicaciones>;
export type FiltrosGestion = z.infer<typeof esquemaFiltrosGestion>;
