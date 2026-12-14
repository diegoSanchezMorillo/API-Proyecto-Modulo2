/**
 * entorno.ts
 * Carga las variables del .env y las deja comprobadas y con su tipo en el objeto "entorno".
 * Es el único fichero que lee process.env; el resto de la API importa "entorno" desde aquí.
 */

import dotenv from "dotenv";

import { ORIGEN_FRONTEND_POR_DEFECTO } from "./constantes";

// 1. Cargamos el .env en process.env. quiet evita el mensaje que dotenv imprime al cargar.
dotenv.config({ quiet: true });

/**
 * Lee una variable de entorno obligatoria.
 * @param nombre Nombre de la variable en el .env (por ejemplo "DATABASE_URL").
 * @returns Su valor como texto.
 * @throws Error si no existe o está vacía, para que la API no llegue a arrancar.
 */
function leerVariable(nombre: string): string {
  const valor = process.env[nombre];

  if (!valor) {
    throw new Error(`Falta la variable de entorno ${nombre}. Revisa el fichero .env`);
  }

  return valor;
}

// 2. process.env siempre da texto, así que el puerto hay que pasarlo a número y comprobarlo.
const puerto = Number(leerVariable("PUERTO"));

if (!Number.isInteger(puerto) || puerto <= 0) {
  throw new Error("La variable PUERTO tiene que ser un número entero positivo");
}

/** Configuración de la API sacada del .env, ya comprobada. */
export const entorno = {
  puerto,
  urlBaseDatos: leerVariable("DATABASE_URL"),
  secretoJwt: leerVariable("JWT_SECRET"),
  // Opcional: único origen desde el que un navegador puede usar la API.
  origenFrontend: process.env.ORIGEN_FRONTEND || ORIGEN_FRONTEND_POR_DEFECTO,
};
