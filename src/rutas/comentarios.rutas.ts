/**
 * comentarios.rutas.ts
 * Rutas de /comentarios: la cadena de middlewares y el controlador de cada una.
 * Se registran en app.ts.
 */

import { Router } from "express";

import {
  actualizar,
  borrar,
  crear,
  detalle,
  listar,
  mios,
  moderacion,
  moderar,
} from "../controladores/comentarios.controlador";
import {
  esquemaActualizarComentario,
  esquemaCrearComentario,
  esquemaModerarComentario,
  esquemaFiltrosComentarios,
  esquemaFiltrosModeracion,
} from "../esquemas/comentarios.esquema";
import { esquemaId, esquemaPaginacion } from "../esquemas/comunes.esquema";
import { autenticar } from "../middlewares/autenticar";
import { autorizar } from "../middlewares/autorizar";
import { validar } from "../middlewares/validar";

const router = Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     Comentario:
 *       type: object
 *       properties:
 *         id: { type: integer, example: 1 }
 *         contenido: { type: string, example: 'Muy útil, gracias' }
 *         estado: { type: string, enum: [PENDIENTE, APROBADO, RECHAZADO] }
 *         autorId: { type: integer }
 *         publicacionId: { type: integer, nullable: true }
 *         convocatoriaId: { type: integer, nullable: true }
 *         creadoEn: { type: string, format: date-time }
 *         actualizadoEn: { type: string, format: date-time }
 *         autor: { type: object }
 */

/**
 * @openapi
 * /comentarios:
 *   get:
 *     summary: Comentarios de un contenido
 *     description: Ruta pública. Solo los aprobados. Indica publicacionId o convocatoriaId.
 *     tags: [Comentarios]
 *     parameters:
 *       - in: query
 *         name: publicacionId
 *         schema: { type: integer }
 *       - in: query
 *         name: convocatoriaId
 *         schema: { type: integer }
 *       - $ref: '#/components/parameters/Pagina'
 *       - $ref: '#/components/parameters/Limite'
 *     responses:
 *       200:
 *         description: Listado paginado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Comentario'
 *                 meta:
 *                   $ref: '#/components/schemas/Meta'
 *       404:
 *         $ref: '#/components/responses/NoEncontrado'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
router.get("/", validar(esquemaFiltrosComentarios, "query"), listar);

/**
 * @openapi
 * /comentarios/mios:
 *   get:
 *     summary: Mis comentarios
 *     description: En cualquier estado, el más reciente primero.
 *     tags: [Comentarios]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Pagina'
 *       - $ref: '#/components/parameters/Limite'
 *     responses:
 *       200:
 *         description: Listado paginado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Comentario'
 *                 meta:
 *                   $ref: '#/components/schemas/Meta'
 *       401:
 *         $ref: '#/components/responses/NoAutenticado'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
// "mios" y "moderacion" van antes de "/:id", para que no se tomen como un id.
// "mios" no lleva autorizar: vale cualquier rol.
router.get("/mios", autenticar, validar(esquemaPaginacion, "query"), mios);

/**
 * @openapi
 * /comentarios/moderacion:
 *   get:
 *     summary: Comentarios para moderar
 *     description: EDITOR y ADMIN. El que más lleva esperando primero.
 *     tags: [Comentarios]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: estado
 *         schema: { type: string, enum: [PENDIENTE, APROBADO, RECHAZADO], default: PENDIENTE }
 *       - $ref: '#/components/parameters/Pagina'
 *       - $ref: '#/components/parameters/Limite'
 *     responses:
 *       200:
 *         description: Listado paginado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Comentario'
 *                 meta:
 *                   $ref: '#/components/schemas/Meta'
 *       401:
 *         $ref: '#/components/responses/NoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SinPermiso'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
router.get(
  "/moderacion",
  autenticar,
  autorizar("EDITOR", "ADMIN"),
  validar(esquemaFiltrosModeracion, "query"),
  moderacion,
);

/**
 * @openapi
 * /comentarios/{id}:
 *   get:
 *     summary: Muestra un comentario
 *     description: Ruta pública. Solo si está aprobado.
 *     tags: [Comentarios]
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       200:
 *         description: El comentario
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   $ref: '#/components/schemas/Comentario'
 *       404:
 *         $ref: '#/components/responses/NoEncontrado'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
router.get("/:id", validar(esquemaId, "params"), detalle);

/**
 * @openapi
 * /comentarios:
 *   post:
 *     summary: Escribir un comentario
 *     description: >
 *       Cualquier usuario con sesión. Queda pendiente de revisión. Indica publicacionId o
 *       convocatoriaId. Máximo 5 por hora.
 *     tags: [Comentarios]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example:
 *             contenido: '¿Hace falta llevar ordenador propio?'
 *             publicacionId: 1
 *     responses:
 *       201:
 *         description: Comentario creado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   $ref: '#/components/schemas/Comentario'
 *                 mensaje:
 *                   type: string
 *                   example: 'Comentario enviado, pendiente de revisión'
 *       401:
 *         $ref: '#/components/responses/NoAutenticado'
 *       404:
 *         $ref: '#/components/responses/NoEncontrado'
 *       409:
 *         description: La convocatoria está cerrada
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 *       429:
 *         description: Demasiados comentarios en la última hora
 */
router.post("/", autenticar, validar(esquemaCrearComentario), crear);

/**
 * @openapi
 * /comentarios/{id}:
 *   patch:
 *     summary: Editar mi comentario
 *     description: Solo el autor. Vuelve a quedar pendiente de revisión.
 *     tags: [Comentarios]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example:
 *             contenido: '¿Hace falta apuntarse antes?'
 *     responses:
 *       200:
 *         description: Comentario pendiente de revisión
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   $ref: '#/components/schemas/Comentario'
 *                 mensaje:
 *                   type: string
 *                   example: Comentario pendiente de revisión
 *       401:
 *         $ref: '#/components/responses/NoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SinPermiso'
 *       404:
 *         $ref: '#/components/responses/NoEncontrado'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 *       409:
 *         description: La convocatoria está cerrada
 */
router.patch(
  "/:id",
  autenticar,
  validar(esquemaId, "params"),
  validar(esquemaActualizarComentario),
  actualizar,
);

/**
 * @openapi
 * /comentarios/{id}/estado:
 *   patch:
 *     summary: Aprobar o rechazar un comentario
 *     description: EDITOR y ADMIN.
 *     tags: [Comentarios]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example:
 *             estado: APROBADO
 *     responses:
 *       200:
 *         description: Comentario moderado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   $ref: '#/components/schemas/Comentario'
 *                 mensaje:
 *                   type: string
 *                   example: Comentario moderado
 *       401:
 *         $ref: '#/components/responses/NoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SinPermiso'
 *       404:
 *         $ref: '#/components/responses/NoEncontrado'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
router.patch(
  "/:id/estado",
  autenticar,
  autorizar("EDITOR", "ADMIN"),
  validar(esquemaId, "params"),
  validar(esquemaModerarComentario),
  moderar,
);

/**
 * @openapi
 * /comentarios/{id}:
 *   delete:
 *     summary: Borrar un comentario
 *     description: Su autor o el ADMIN.
 *     tags: [Comentarios]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       204:
 *         description: Comentario borrado
 *       401:
 *         $ref: '#/components/responses/NoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SinPermiso'
 *       404:
 *         $ref: '#/components/responses/NoEncontrado'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
router.delete("/:id", autenticar, validar(esquemaId, "params"), borrar);

export default router;
