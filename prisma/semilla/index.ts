/**
 * index.ts
 * Punto de entrada de la semilla: llena la base de datos con datos de ejemplo para probar la API.
 * Se ejecuta con "npm run semilla". Borra antes todos los datos, así que solo se usa en desarrollo.
 * Cada tipo de dato está en su fichero; aquí solo se llaman en orden, porque cada uno necesita
 * los ids que devuelven los anteriores.
 */

import { prisma } from "../../src/config/prisma";
import { borrarDatos } from "./borrar-datos";
import { copiarImagenes } from "./copiar-imagenes";
import { crearCategorias } from "./categorias";
import { crearComentarios } from "./comentarios";
import { crearConvocatorias } from "./convocatorias";
import { crearLocalidades } from "./localidades";
import { crearPublicaciones } from "./publicaciones";
import { crearUsuarios } from "./usuarios";

async function sembrar() {
  try {
    // 1. Vaciamos las tablas para no duplicar datos si se ejecuta más de una vez.
    await borrarDatos();

    // 2. Primero lo que no depende de nada.
    const localidades = await crearLocalidades();
    const categorias = await crearCategorias();
    const usuarios = await crearUsuarios();

    // 3. Después el contenido, que necesita los ids anteriores.
    const editorId = usuarios.editor.id;
    const { publicada } = await crearPublicaciones(editorId, categorias, localidades);
    const { abierta } = await crearConvocatorias(editorId, categorias, localidades);
    await crearComentarios(usuarios.vecino.id, editorId, publicada.id, abierta.id);

    // 4. Los ficheros de las imágenes a las que apuntan las publicaciones.
    await copiarImagenes();

    console.log("Semilla terminada");
  } catch (error) {
    // Código de salida 1 para que quien la ejecute sepa que ha fallado.
    console.error("Error en la semilla:", error);
    process.exitCode = 1;
  } finally {
    // Cerramos la conexión con MySQL para que el script termine.
    await prisma.$disconnect();
  }
}

sembrar();
