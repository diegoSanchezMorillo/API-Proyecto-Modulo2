/**
 * convocatorias.esquema.ts
 * Esquemas de zod de las convocatorias: crear, editar y los filtros del listado.
 * Los usa convocatorias.rutas.ts y de ellos salen los tipos del servicio.
 */

import { z } from "zod";

import { TipoConvocatoria } from "../generated/prisma/client";
import { ESTADOS_CONVOCATORIA } from "../utilidades/estado-convocatoria";
import { esquemaPaginacion } from "./comunes.esquema";

// Un id que llega en el body (ya es un número, no hace falta convertirlo).
const idNumerico = z.number().int().positive();

export const esquemaCrearConvocatoria = z.object({
  // Se pide alguna letra o número para que el slug no quede vacío.
  titulo: z
    .string()
    .trim()
    .min(5)
    .max(200)
    .regex(/[a-zA-Z0-9]/, "El título debe tener alguna letra o número"),
  descripcion: z.string().trim().min(20).max(5000),
  tipo: z.enum(TipoConvocatoria),
  organismo: z.string().trim().min(2).max(150),
  // Solo http y https: así nadie puede colar un enlace "javascript:" que ejecute código
  // en el navegador de quien lo pulse. Es opcional, y con null se quita al editar.
  enlace: z
    .url({ protocol: /^https?$/ })
    .max(255)
    .nullable()
    .optional(),
  // El cliente manda solo el día (2026-12-31). El plazo empieza a las 00:00 del día de inicio
  // y acaba a las 23:59:59 del día límite (UTC), para que "hasta el 31" incluya el 31.
  fechaInicio: z.iso.date().transform((dia) => new Date(`${dia}T00:00:00.000Z`)),
  fechaLimite: z.iso.date().transform((dia) => new Date(`${dia}T23:59:59.000Z`)),
  categoriaId: idNumerico,
  // Al menos una. Se quitan las repetidas, que chocarían con la clave de la tabla intermedia.
  localidades: z
    .array(idNumerico)
    .min(1)
    .transform((ids) => [...new Set(ids)]),
});

// Para editar: los mismos campos, todos opcionales (PATCH), pero tiene que venir alguno.
export const esquemaActualizarConvocatoria = esquemaCrearConvocatoria
  .partial()
  .refine((datos) => Object.keys(datos).length > 0, "Manda al menos un campo");

// Filtros del listado, además de la paginación. Llegan por la URL, así que se convierten.
export const esquemaFiltrosConvocatorias = esquemaPaginacion.extend({
  tipo: z.enum(TipoConvocatoria).optional(),
  categoria: z.coerce.number().int().positive().optional(),
  localidad: z.coerce.number().int().positive().optional(),
  estado: z.enum(ESTADOS_CONVOCATORIA).optional(),
});

export type DatosCrearConvocatoria = z.infer<typeof esquemaCrearConvocatoria>;
export type DatosActualizarConvocatoria = z.infer<typeof esquemaActualizarConvocatoria>;
export type FiltrosConvocatorias = z.infer<typeof esquemaFiltrosConvocatorias>;
