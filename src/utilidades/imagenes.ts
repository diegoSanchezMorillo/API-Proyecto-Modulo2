/**
 * imagenes.ts
 * Reconoce, guarda y borra las imágenes de la carpeta de subidas.
 */

import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { CARPETA_SUBIDAS } from "../config/constantes";

// Lo que deja el middleware subirImagen para el controlador.
export type ImagenSubida = {
  contenido: Buffer;
  extension: string;
};

/**
 * Mira los primeros bytes, que identifican el formato. No nos fiamos del nombre ni del tipo
 * que dice el cliente, porque se pueden falsear.
 * @returns La extensión, o null si no es JPG, PNG ni WEBP.
 */
export function detectarExtension(contenido: Buffer): "jpg" | "png" | "webp" | null {
  const empiezaPor = (bytes: number[], desde = 0) =>
    bytes.every((byte, i) => contenido[desde + i] === byte);

  if (empiezaPor([0xff, 0xd8, 0xff])) {
    return "jpg";
  }

  if (empiezaPor([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "png";
  }

  // WEBP: las letras "RIFF" al principio y "WEBP" a partir del byte 8.
  if (empiezaPor([0x52, 0x49, 0x46, 0x46]) && empiezaPor([0x57, 0x45, 0x42, 0x50], 8)) {
    return "webp";
  }

  return null;
}

/**
 * Guarda la imagen con un nombre aleatorio, para que no se pueda adivinar ni pise a otra.
 * @returns La ruta relativa dentro de la carpeta de subidas, que es lo que va a la BD.
 */
export async function guardarImagen(contenido: Buffer, carpeta: string, extension: string) {
  const ruta = `${carpeta}/${randomUUID()}.${extension}`;

  await mkdir(path.join(CARPETA_SUBIDAS, carpeta), { recursive: true });
  await writeFile(path.join(CARPETA_SUBIDAS, ruta), contenido);

  return ruta;
}

/** Borra una imagen. Con force no falla si el fichero ya no está. */
export async function borrarImagen(ruta: string) {
  await rm(path.join(CARPETA_SUBIDAS, ruta), { force: true });
}
