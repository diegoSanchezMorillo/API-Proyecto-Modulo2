/**
 * relaciones.servicio.ts
 * Comprobaciones que comparten publicaciones y convocatorias.
 */

import { prisma } from "../config/prisma";
import { ErrorApi } from "../utilidades/error-api";

/**
 * Comprueba que la categoría y las localidades existen. Los parámetros son opcionales porque
 * al editar puede venir solo uno de los dos.
 * @throws ErrorApi 422 si alguno de los ids no existe.
 */
export async function comprobarRelaciones(categoriaId?: number, localidades?: number[]) {
  if (categoriaId !== undefined) {
    const categoria = await prisma.categoria.findUnique({ where: { id: categoriaId } });

    if (!categoria) {
      throw new ErrorApi(422, "CATEGORIA_NO_EXISTE", "La categoría indicada no existe");
    }
  }

  if (localidades !== undefined) {
    // Contamos cuántos de esos ids existen. Vienen sin repetidos, así que deben ser todos.
    const encontradas = await prisma.localidad.count({ where: { id: { in: localidades } } });

    if (encontradas !== localidades.length) {
      throw new ErrorApi(422, "LOCALIDAD_NO_EXISTE", "Alguna de las localidades no existe");
    }
  }
}
