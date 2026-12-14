/**
 * copiar-imagenes.ts
 * Deja en uploads/ las imágenes de las publicaciones de ejemplo.
 */

import { cp, rm } from "node:fs/promises";
import path from "node:path";

import { CARPETA_SUBIDAS } from "../../src/config/constantes";

/** Vacía las imágenes de publicaciones y copia las de ejemplo. */
export async function copiarImagenes() {
  const destino = path.join(CARPETA_SUBIDAS, "publicaciones");

  // La semilla borra todas las publicaciones, así que sus imágenes ya no las usa nadie.
  await rm(destino, { recursive: true, force: true });
  await cp(path.join(__dirname, "imagenes"), destino, { recursive: true });
}
