/**
 * publicaciones.ts
 * Tres publicaciones de ejemplo, una por estado: publicada, programada y borrador.
 * Las imágenes están en la carpeta imagenes/ y las copia copiar-imagenes.ts.
 */

import { prisma } from "../../src/config/prisma";
import { generarSlug } from "../../src/utilidades/generar-slug";
import { diasDesdeHoy, filasLocalidades, idDe, MapaIds } from "./ayudantes";

/**
 * Crea las publicaciones de ejemplo con sus localidades.
 * @param autorId Id del editor, que es el autor de todas.
 * @param categorias Mapa nombre → id de las categorías.
 * @param localidades Mapa nombre → id de las localidades.
 * @returns La publicación publicada, para colgarle los comentarios.
 */
export async function crearPublicaciones(
  autorId: number,
  categorias: MapaIds,
  localidades: MapaIds,
) {
  // 1. Publicada hace 5 días, con una versión anterior para que el historial no esté vacío.
  const tituloPublicada = "Abre el nuevo punto de acceso a internet en Pedrera";
  const publicada = await prisma.publicacion.create({
    data: {
      titulo: tituloPublicada,
      slug: generarSlug(tituloPublicada),
      resumen:
        "El Ayuntamiento habilita un aula con seis ordenadores y conexión gratuita, " +
        "abierta de lunes a viernes por la mañana.",
      contenido:
        "El Ayuntamiento de Pedrera ha abierto un aula con seis ordenadores y conexión a " +
        "internet gratuita. Está abierta de lunes a viernes de 9:00 a 14:00 y hay una persona " +
        "que ayuda a crear un correo, hacer una videollamada o pedir una cita.",
      imagen: "publicaciones/ejemplo-1.png",
      estado: "PUBLICADA",
      fechaPublicacion: diasDesdeHoy(-5),
      autorId,
      categoriaId: idDe(categorias, "Formación digital"),
      // Escritura anidada: Prisma crea la publicación y, a la vez, sus filas en la tabla
      // intermedia y su versión anterior, sin tener que saber antes el id de la publicación.
      localidades: { create: filasLocalidades(localidades, ["Pedrera"]) },
      versiones: {
        create: {
          editorId: autorId,
          titulo: "Nuevo punto de acceso a internet en Pedrera",
          resumen: "El Ayuntamiento habilita un aula con ordenadores y conexión gratuita.",
          contenido: "El Ayuntamiento de Pedrera ha abierto un aula con ordenadores.",
        },
      },
    },
  });

  // 2. Programada para dentro de 3 días: hasta entonces no es pública.
  //    Es una charla sin inscripción, así que va como publicación y no como convocatoria.
  const tituloProgramada = "Charla sobre venta online para comercios en Estepa";
  await prisma.publicacion.create({
    data: {
      titulo: tituloProgramada,
      slug: generarSlug(tituloProgramada),
      resumen:
        "Una charla gratuita para aprender a vender por internet y en redes sociales, " +
        "pensada para tiendas y negocios pequeños.",
      contenido:
        "La asociación de comerciantes organiza una charla en el salón de actos del " +
        "Ayuntamiento de Estepa. Se explicará cómo abrir una tienda online sencilla, cómo usar " +
        "las redes sociales para dar a conocer el negocio y qué ayudas hay para hacerlo. " +
        "Pueden ir también los comercios de Casariche y no hace falta inscribirse.",
      imagen: "publicaciones/ejemplo-2.png",
      estado: "PROGRAMADA",
      fechaPublicacion: diasDesdeHoy(3),
      autorId,
      categoriaId: idDe(categorias, "Comercio local"),
      localidades: { create: filasLocalidades(localidades, ["Estepa", "Casariche"]) },
    },
  });

  // 3. Borrador: todavía sin imagen ni fecha de publicación.
  const tituloBorrador = "Cómo pedir cita médica desde el móvil";
  await prisma.publicacion.create({
    data: {
      titulo: tituloBorrador,
      slug: generarSlug(tituloBorrador),
      resumen:
        "Guía paso a paso para pedir cita en el centro de salud con la aplicación del " +
        "Servicio Andaluz de Salud.",
      contenido:
        "Explicamos cómo descargar la aplicación, identificarse y pedir cita con el médico de " +
        "familia sin tener que llamar por teléfono. Falta añadir capturas de pantalla.",
      estado: "BORRADOR",
      autorId,
      categoriaId: idDe(categorias, "Administración electrónica"),
      localidades: { create: filasLocalidades(localidades, ["Los Corrales", "El Saucejo"]) },
    },
  });

  return { publicada };
}
