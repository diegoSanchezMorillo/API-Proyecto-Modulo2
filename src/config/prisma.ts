/**
 * prisma.ts
 * Cliente de Prisma que usa la API para hablar con MySQL.
 * Se crea una sola vez aquí y lo importan los servicios (nunca los controladores).
 */

import { PrismaMariaDb } from "@prisma/adapter-mariadb";

import { entorno } from "./entorno";
import { PrismaClient } from "../generated/prisma/client";

// 1. MySQL 8.4 pide un intercambio de claves en la primera conexión después de arrancar el
//    contenedor, y el driver lo bloquea por defecto.
const url = new URL(entorno.urlBaseDatos);
url.searchParams.set("allowPublicKeyRetrieval", "true");

// 2. Adaptador: conecta Prisma con MySQL usando el driver de MariaDB, que es compatible con MySQL.
const adaptador = new PrismaMariaDb(url.toString());

// 3. Un único cliente para toda la API. Si cada servicio creara el suyo,
//    cada uno abriría sus propias conexiones y MySQL acabaría saturado.
export const prisma = new PrismaClient({ adapter: adaptador });
