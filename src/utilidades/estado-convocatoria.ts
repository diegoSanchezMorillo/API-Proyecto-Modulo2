/**
 * estado-convocatoria.ts
 * Calcula el estado de una convocatoria a partir de sus fechas. No se guarda en la base de datos:
 * si se guardara, habría que actualizarlo cada día. Lo usa convocatorias.servicio.ts y más
 * adelante los comentarios, porque una convocatoria cerrada no se puede comentar.
 */

export const ESTADOS_CONVOCATORIA = ["PROXIMA", "ABIERTA", "CERRADA"] as const;

export type EstadoConvocatoria = (typeof ESTADOS_CONVOCATORIA)[number];

/**
 * Devuelve el estado de una convocatoria en un momento dado.
 * @param fechaInicio Cuándo se abre el plazo.
 * @param fechaLimite Cuándo se cierra.
 * @param ahora Momento con el que se compara. Por defecto, el actual.
 * @returns PROXIMA si aún no ha empezado, CERRADA si ya pasó el plazo y ABIERTA en otro caso.
 */
export function calcularEstadoConvocatoria(
  fechaInicio: Date,
  fechaLimite: Date,
  ahora: Date = new Date(),
): EstadoConvocatoria {
  if (ahora < fechaInicio) {
    return "PROXIMA";
  }

  if (ahora > fechaLimite) {
    return "CERRADA";
  }

  return "ABIERTA";
}
