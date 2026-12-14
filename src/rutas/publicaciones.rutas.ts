/**
 * publicaciones.rutas.ts
 * Rutas de /publicaciones: la cadena de middlewares y el controlador de cada una.
 * Se registran en app.ts.
 */

import { Router } from "express";

import {
  actualizar,
  borrar,
  crear,
  detalle,
  detalleDeGestion,
  listar,
  listarDeGestion,
  subir,
  versiones,
} from "../controladores/publicaciones.controlador";
import { esquemaId, esquemaPaginacion } from "../esquemas/comunes.esquema";
import {
  esquemaActualizarPublicacion,
  esquemaCrearPublicacion,
  esquemaFiltrosGestion,
  esquemaFiltrosPublicaciones,
} from "../esquemas/publicaciones.esquema";
import { autenticar } from "../middlewares/autenticar";
import { autorizar } from "../middlewares/autorizar";
import { subirImagen } from "../middlewares/subir-imagen";
import { validar } from "../middlewares/validar";

const router = Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     PublicacionResumen:
 *       type: object
 *       properties:
 *         id: { type: integer, example: 1 }
 *         titulo: { type: string, example: Abre el nuevo punto de acceso en Pedrera }
 *         slug: { type: string }
 *         resumen: { type: string }
 *         imagen: { type: string, nullable: true, example: publicaciones/ejemplo-1.jpg }
 *         estado: { type: string, enum: [BORRADOR, PUBLICADA, PROGRAMADA] }
 *         fechaPublicacion: { type: string, format: date-time, nullable: true }
 *         autorId: { type: integer }
 *         categoriaId: { type: integer }
 *         creadoEn: { type: string, format: date-time }
 *         actualizadoEn: { type: string, format: date-time }
 *         autor: { type: object }
 *         categoria: { type: object }
 *         localidades: { type: array, items: { type: object } }
 *     Publicacion:
 *       allOf:
 *         - $ref: '#/components/schemas/PublicacionResumen'
 *         - type: object
 *           properties:
 *             contenido: { type: string }
 */

/**
 * @openapi
 * /publicaciones:
 *   get:
 *     summary: Listado de publicaciones
 *     description: Ruta pública. Solo las publicadas, la más reciente primero.
 *     tags: [Publicaciones]
 *     parameters:
 *       - $ref: '#/components/parameters/Pagina'
 *       - $ref: '#/components/parameters/Limite'
 *       - in: query
 *         name: categoria
 *         schema: { type: integer }
 *       - in: query
 *         name: localidad
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Listado paginado, sin el contenido
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/PublicacionResumen'
 *                 meta:
 *                   $ref: '#/components/schemas/Meta'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
router.get("/", validar(esquemaFiltrosPublicaciones, "query"), listar);

/**
 * @openapi
 * /publicaciones/gestion:
 *   get:
 *     summary: Listado de gestión
 *     description: En cualquier estado. El EDITOR ve las suyas y el ADMIN todas.
 *     tags: [Publicaciones]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Pagina'
 *       - $ref: '#/components/parameters/Limite'
 *       - in: query
 *         name: categoria
 *         schema: { type: integer }
 *       - in: query
 *         name: localidad
 *         schema: { type: integer }
 *       - in: query
 *         name: estado
 *         schema: { type: string, enum: [BORRADOR, PUBLICADA, PROGRAMADA] }
 *     responses:
 *       200:
 *         description: Listado paginado, sin el contenido
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/PublicacionResumen'
 *                 meta:
 *                   $ref: '#/components/schemas/Meta'
 *       401:
 *         $ref: '#/components/responses/NoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SinPermiso'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
// Las de gestión van antes de "/:id": si no, "gestion" se tomaría como un id.
router.get(
  "/gestion",
  autenticar,
  autorizar("EDITOR", "ADMIN"),
  validar(esquemaFiltrosGestion, "query"),
  listarDeGestion,
);

/**
 * @openapi
 * /publicaciones/gestion/{id}:
 *   get:
 *     summary: Detalle de gestión
 *     description: En cualquier estado. El EDITOR solo las suyas.
 *     tags: [Publicaciones]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       200:
 *         description: La publicación
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   $ref: '#/components/schemas/Publicacion'
 *       401:
 *         $ref: '#/components/responses/NoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SinPermiso'
 *       404:
 *         $ref: '#/components/responses/NoEncontrado'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
router.get(
  "/gestion/:id",
  autenticar,
  autorizar("EDITOR", "ADMIN"),
  validar(esquemaId, "params"),
  detalleDeGestion,
);

/**
 * @openapi
 * /publicaciones/{id}:
 *   get:
 *     summary: Muestra una publicación
 *     description: Ruta pública. Si no está publicada, 404.
 *     tags: [Publicaciones]
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       200:
 *         description: La publicación
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   $ref: '#/components/schemas/Publicacion'
 *       404:
 *         $ref: '#/components/responses/NoEncontrado'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
router.get("/:id", validar(esquemaId, "params"), detalle);

/**
 * @openapi
 * /publicaciones:
 *   post:
 *     summary: Crear una publicación (EDITOR y ADMIN)
 *     description: Siempre se crea como borrador.
 *     tags: [Publicaciones]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example:
 *             titulo: Nuevo horario del aula digital
 *             resumen: El aula de internet abre también las tardes de los jueves.
 *             contenido: Desde este mes, el aula digital abre los jueves de 17:00 a 20:00.
 *             categoriaId: 1
 *             localidades: [1]
 *     responses:
 *       201:
 *         description: Publicación creada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   $ref: '#/components/schemas/Publicacion'
 *                 mensaje:
 *                   type: string
 *                   example: Publicación creada
 *       401:
 *         $ref: '#/components/responses/NoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SinPermiso'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
router.post("/", autenticar, autorizar("EDITOR", "ADMIN"), validar(esquemaCrearPublicacion), crear);

/**
 * @openapi
 * /publicaciones/{id}:
 *   patch:
 *     summary: Editar una publicación (EDITOR las suyas, ADMIN cualquiera)
 *     description: >
 *       Para publicar se manda estado PUBLICADA. Para programar, estado PROGRAMADA y una
 *       fechaPublicacion futura. Las dos cosas necesitan que tenga imagen.
 *     tags: [Publicaciones]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example:
 *             titulo: Nuevo horario del aula digital (actualizado)
 *             estado: BORRADOR
 *     responses:
 *       200:
 *         description: Publicación actualizada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   $ref: '#/components/schemas/Publicacion'
 *                 mensaje:
 *                   type: string
 *                   example: Publicación actualizada
 *       401:
 *         $ref: '#/components/responses/NoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SinPermiso'
 *       404:
 *         $ref: '#/components/responses/NoEncontrado'
 *       409:
 *         description: No tiene imagen y se quiere publicar o programar
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
router.patch(
  "/:id",
  autenticar,
  autorizar("EDITOR", "ADMIN"),
  validar(esquemaId, "params"),
  validar(esquemaActualizarPublicacion),
  actualizar,
);

/**
 * @openapi
 * /publicaciones/{id}/versiones:
 *   get:
 *     summary: Historial de una publicación
 *     description: Cómo estaba antes de cada cambio de texto. El EDITOR solo las suyas.
 *     tags: [Publicaciones]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *       - $ref: '#/components/parameters/Pagina'
 *       - $ref: '#/components/parameters/Limite'
 *     responses:
 *       200:
 *         description: Versiones, de la más reciente a la más antigua
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id: { type: integer }
 *                       publicacionId: { type: integer }
 *                       editorId: { type: integer }
 *                       titulo: { type: string }
 *                       resumen: { type: string }
 *                       contenido: { type: string }
 *                       creadoEn: { type: string, format: date-time }
 *                       editor: { type: object }
 *                 meta:
 *                   $ref: '#/components/schemas/Meta'
 *       401:
 *         $ref: '#/components/responses/NoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SinPermiso'
 *       404:
 *         $ref: '#/components/responses/NoEncontrado'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
router.get(
  "/:id/versiones",
  autenticar,
  autorizar("EDITOR", "ADMIN"),
  validar(esquemaId, "params"),
  validar(esquemaPaginacion, "query"),
  versiones,
);

/**
 * @openapi
 * /publicaciones/{id}:
 *   delete:
 *     summary: Borrar una publicación (solo ADMIN)
 *     description: Borra también sus versiones y comentarios.
 *     tags: [Publicaciones]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       204:
 *         description: Publicación borrada
 *       401:
 *         $ref: '#/components/responses/NoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SinPermiso'
 *       404:
 *         $ref: '#/components/responses/NoEncontrado'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
router.delete("/:id", autenticar, autorizar("ADMIN"), validar(esquemaId, "params"), borrar);

/**
 * @openapi
 * /publicaciones/{id}/imagen:
 *   put:
 *     summary: Subir o cambiar la imagen (EDITOR las suyas, ADMIN cualquiera)
 *     description: >
 *       JPG, PNG o WEBP de 2 MB como máximo. La imagen se ve después en /uploads/ seguido
 *       del campo imagen de la respuesta.
 *     tags: [Publicaciones]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [imagen]
 *             properties:
 *               imagen:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Imagen guardada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   $ref: '#/components/schemas/Publicacion'
 *                 mensaje:
 *                   type: string
 *                   example: Imagen guardada
 *       400:
 *         description: El formulario no se puede leer
 *       401:
 *         $ref: '#/components/responses/NoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SinPermiso'
 *       404:
 *         $ref: '#/components/responses/NoEncontrado'
 *       422:
 *         description: Falta la imagen, pesa demasiado o el formato no vale
 */
router.put(
  "/:id/imagen",
  autenticar,
  autorizar("EDITOR", "ADMIN"),
  validar(esquemaId, "params"),
  subirImagen,
  subir,
);

export default router;
