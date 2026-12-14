/**
 * comunes.esquema.ts
 * Esquemas de zod compartidos entre recursos: el :id de la URL, la paginación y los campos
 * que se repiten en publicaciones y convocatorias.
 * Se aplican con validar(esquema, "params") y validar(esquema, "query") en los ficheros de rutas.
 */

import { z } from "zod";

import { LIMITE_MAXIMO, LIMITE_POR_DEFECTO } from "../config/constantes";

// Lo que llega en la URL siempre es texto. z.coerce.number() lo convierte a número:
// "5" pasa a 5 y "abc" falla.
export const esquemaId = z.object({
  id: z.coerce.number().int().positive(),
});

export type DatosId = z.infer<typeof esquemaId>;

// Un id que llega en el body (ya es un número, no hace falta convertirlo).
export const idNumerico = z.number().int().positive();

// Título de publicaciones y convocatorias. Se pide alguna letra o número para que
// el slug no quede vacío.
export const esquemaTitulo = z
  .string()
  .trim()
  .min(5)
  .max(200)
  .regex(/[a-zA-Z0-9]/, "El título debe tener alguna letra o número");

// Al menos una localidad. Se quitan las repetidas, que chocarían con la clave
// de la tabla intermedia.
export const esquemaLocalidades = z
  .array(idNumerico)
  .min(1)
  .transform((ids) => [...new Set(ids)]);

// ?pagina=2&limite=10. Si no se indican, se usan los valores por defecto.
export const esquemaPaginacion = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(LIMITE_MAXIMO).default(LIMITE_POR_DEFECTO),
});

export type DatosPaginacion = z.infer<typeof esquemaPaginacion>;
