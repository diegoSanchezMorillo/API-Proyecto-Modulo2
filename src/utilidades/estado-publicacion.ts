/**
 * estado-publicacion.ts
 * Estado que se muestra de una publicación. En la base de datos una programada sigue como
 * PROGRAMADA aunque su fecha haya llegado, porque nadie la actualiza ese día.
 */

import type { EstadoPublicacion } from "../generated/prisma/client";

/**
 * @returns PUBLICADA si era PROGRAMADA y su fecha ya ha llegado; si no, el estado guardado.
 */
export function calcularEstadoPublicacion(
  estado: EstadoPublicacion,
  fechaPublicacion: Date | null,
  ahora = new Date(),
): EstadoPublicacion {
  if (estado === "PROGRAMADA" && fechaPublicacion && fechaPublicacion <= ahora) {
    return "PUBLICADA";
  }

  return estado;
}
