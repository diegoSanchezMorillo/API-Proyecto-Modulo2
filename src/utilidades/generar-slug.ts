/**
 * generar-slug.ts
 * Convierte un texto en un slug para URL: "Formación digital" → "formacion-digital".
 * Lo usan la semilla y los servicios de categorías, publicaciones y convocatorias.
 */

/**
 * Genera el slug de un texto.
 * @param texto Título o nombre original, con tildes, mayúsculas o signos.
 * @returns El texto en minúsculas, sin tildes ni signos y con guiones entre palabras.
 */
export function generarSlug(texto: string): string {
  return (
    texto
      // 1. Separa cada letra de su tilde ("ó" pasa a ser "o" + "´") y quita las tildes sueltas.
      //    Con la ñ pasa lo mismo: "pequeño" queda "pequeno".
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      // 2. Todo en minúsculas y sin espacios al principio ni al final.
      .toLowerCase()
      .trim()
      // 3. Cualquier grupo de caracteres que no sea letra o número pasa a ser un solo guion.
      .replace(/[^a-z0-9]+/g, "-")
      // 4. Quita los guiones que hayan quedado al principio o al final.
      .replace(/^-+|-+$/g, "")
  );
}

/**
 * Genera un slug que no esté en uso, añadiendo -2, -3… si hace falta.
 * @param texto Título del que sale el slug.
 * @param existe Función que dice si un slug ya está cogido. Cada recurso pasa la suya, porque
 *   cada uno busca en su tabla.
 * @returns El primer slug libre.
 */
export async function generarSlugUnico(
  texto: string,
  existe: (slug: string) => Promise<boolean>,
): Promise<string> {
  const base = generarSlug(texto);
  let slug = base;
  let numero = 2;

  while (await existe(slug)) {
    slug = `${base}-${numero}`;
    numero++;
  }

  return slug;
}
