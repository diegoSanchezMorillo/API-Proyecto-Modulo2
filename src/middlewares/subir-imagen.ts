/**
 * subir-imagen.ts
 * Middleware que lee una imagen enviada como multipart/form-data en el campo "imagen" y
 * comprueba que es válida. La deja en res.locals.imagen; no la guarda en el disco.
 */

import type { NextFunction, Request, Response } from "express";
import multer from "multer";

import { TAMANO_MAXIMO_IMAGEN } from "../config/constantes";
import { ErrorApi } from "../utilidades/error-api";
import { detectarExtension } from "../utilidades/imagenes";

// memoryStorage: el fichero se queda en memoria. Así no se escribe nada en el disco hasta
// saber que es válido y que quien lo sube puede hacerlo.
const leerFichero = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: TAMANO_MAXIMO_IMAGEN, files: 1 },
}).single("imagen");

/**
 * @throws ErrorApi 422 si falta la imagen, pesa demasiado o no es JPG, PNG ni WEBP, y 400 si
 * el formulario llega roto.
 */
export function subirImagen(req: Request, res: Response, next: NextFunction) {
  // multer avisa con una función en lugar de con una promesa, así que los errores se pasan
  // con next(error): un throw aquí dentro no llegaría al manejadorErrores.
  leerFichero(req, res, (error: unknown) => {
    // 1. Límites de multer.
    if (error instanceof multer.MulterError) {
      const mensaje =
        error.code === "LIMIT_FILE_SIZE"
          ? "La imagen no puede pesar más de 2 MB"
          : "Envía un solo fichero, en el campo imagen";
      return next(new ErrorApi(422, "IMAGEN_NO_VALIDA", mensaje));
    }

    // 2. Cualquier otro fallo al leer es un formulario mal formado.
    if (error) {
      return next(new ErrorApi(400, "FORMULARIO_NO_VALIDO", "El formulario no se puede leer"));
    }

    // 3. Que venga algo y que de verdad sea una imagen.
    if (!req.file) {
      return next(new ErrorApi(422, "IMAGEN_NO_VALIDA", "Falta la imagen"));
    }

    const extension = detectarExtension(req.file.buffer);

    if (!extension) {
      return next(new ErrorApi(422, "IMAGEN_NO_VALIDA", "Solo se admiten JPG, PNG o WEBP"));
    }

    res.locals.imagen = { contenido: req.file.buffer, extension };
    next();
  });
}
