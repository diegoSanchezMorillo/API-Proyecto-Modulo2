/**
 * convocatorias.rutas.ts
 * Rutas de /convocatorias. Solo la cadena de middlewares y el controlador, sin lógica.
 */

import { Router } from "express";

import {
  actualizar,
  borrar,
  crear,
  detalle,
  listar,
  proximasACerrar,
} from "../controladores/convocatorias.controlador";
import { esquemaId, esquemaPaginacion } from "../esquemas/comunes.esquema";
import {
  esquemaActualizarConvocatoria,
  esquemaCrearConvocatoria,
  esquemaFiltrosConvocatorias,
} from "../esquemas/convocatorias.esquema";
import { autenticar } from "../middlewares/autenticar";
import { autorizar } from "../middlewares/autorizar";
import { validar } from "../middlewares/validar";

/**
 * @openapi
 * components:
 *   schemas:
 *     Convocatoria:
 *       type: object
 *       properties:
 *         id: { type: integer, example: 4 }
 *         titulo: { type: string, example: Subvenciones para digitalizar el comercio local }
 *         slug: { type: string, example: subvenciones-para-digitalizar-el-comercio-local }
 *         descripcion: { type: string }
 *         tipo: { type: string, enum: [AYUDA, SUBVENCION, CURSO] }
 *         organismo: { type: string, example: Diputación de Sevilla }
 *         enlace: { type: string, nullable: true, example: "https://example.com" }
 *         fechaInicio: { type: string, format: date-time }
 *         fechaLimite: { type: string, format: date-time }
 *         estado: { type: string, enum: [PROXIMA, ABIERTA, CERRADA] }
 *         autorId: { type: integer }
 *         categoriaId: { type: integer }
 *         creadoEn: { type: string, format: date-time }
 *         actualizadoEn: { type: string, format: date-time }
 *         autor:
 *           type: object
 *           properties:
 *             id: { type: integer }
 *             nombre: { type: string }
 *         categoria:
 *           type: object
 *           properties:
 *             id: { type: integer }
 *             nombre: { type: string }
 *             slug: { type: string }
 *         localidades:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               id: { type: integer }
 *               nombre: { type: string }
 */

const router = Router();

/**
 * @openapi
 * /convocatorias:
 *   get:
 *     summary: Lista las convocatorias
 *     description: >
 *       Ruta pública. Ordenadas de la fecha límite más lejana a la más antigua, así las
 *       cerradas quedan al final. Los filtros se pueden combinar.
 *     tags: [Convocatorias]
 *     parameters:
 *       - $ref: '#/components/parameters/Pagina'
 *       - $ref: '#/components/parameters/Limite'
 *       - name: tipo
 *         in: query
 *         schema: { type: string, enum: [AYUDA, SUBVENCION, CURSO] }
 *       - name: estado
 *         in: query
 *         schema: { type: string, enum: [PROXIMA, ABIERTA, CERRADA] }
 *       - name: categoria
 *         in: query
 *         description: Id de la categoría
 *         schema: { type: integer }
 *       - name: localidad
 *         in: query
 *         description: Id de la localidad
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Página de convocatorias
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Convocatoria'
 *                 meta:
 *                   $ref: '#/components/schemas/Meta'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
router.get("/", validar(esquemaFiltrosConvocatorias, "query"), listar);

/**
 * @openapi
 * /convocatorias/proximas-a-cerrar:
 *   get:
 *     summary: Convocatorias que cierran en los próximos 7 días
 *     description: Ruta pública. Primero la que antes cierra.
 *     tags: [Convocatorias]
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
 *                     $ref: '#/components/schemas/Convocatoria'
 *                 meta:
 *                   $ref: '#/components/schemas/Meta'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
// Tiene que ir antes de "/:id": si no, Express tomaría "proximas-a-cerrar" como un id.
router.get("/proximas-a-cerrar", validar(esquemaPaginacion, "query"), proximasACerrar);

/**
 * @openapi
 * /convocatorias/{id}:
 *   get:
 *     summary: Muestra una convocatoria
 *     description: Ruta pública.
 *     tags: [Convocatorias]
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       200:
 *         description: La convocatoria
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   $ref: '#/components/schemas/Convocatoria'
 *       404:
 *         $ref: '#/components/responses/NoEncontrado'
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
router.get("/:id", validar(esquemaId, "params"), detalle);

/**
 * @openapi
 * /convocatorias:
 *   post:
 *     summary: Crea una convocatoria
 *     description: >
 *       Solo EDITOR y ADMIN. El autor es el usuario del token y el slug sale del título.
 *       Consulta los ids en GET /categorias y GET /localidades.
 *     tags: [Convocatorias]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - titulo
 *               - descripcion
 *               - tipo
 *               - organismo
 *               - fechaInicio
 *               - fechaLimite
 *               - categoriaId
 *               - localidades
 *             properties:
 *               titulo: { type: string, example: Curso de iniciación al móvil }
 *               descripcion:
 *                 type: string
 *                 example: Curso gratuito para usar el móvil en los trámites del día a día.
 *               tipo: { type: string, enum: [AYUDA, SUBVENCION, CURSO], example: CURSO }
 *               organismo: { type: string, example: Ayuntamiento de Estepa }
 *               enlace: { type: string, nullable: true, example: "https://example.com/curso" }
 *               fechaInicio: { type: string, format: date, example: "2027-01-10" }
 *               fechaLimite: { type: string, format: date, example: "2027-01-31" }
 *               categoriaId: { type: integer, example: 1 }
 *               localidades: { type: array, items: { type: integer }, example: [1, 2] }
 *     responses:
 *       201:
 *         description: Convocatoria creada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   $ref: '#/components/schemas/Convocatoria'
 *                 mensaje: { type: string, example: Convocatoria creada }
 *       401:
 *         $ref: '#/components/responses/NoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SinPermiso'
 *       422:
 *         description: >
 *           Datos no válidos (ERROR_VALIDACION), FECHAS_INVALIDAS, CATEGORIA_NO_EXISTE o
 *           LOCALIDAD_NO_EXISTE
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post(
  "/",
  autenticar,
  autorizar("EDITOR", "ADMIN"),
  validar(esquemaCrearConvocatoria),
  crear,
);

/**
 * @openapi
 * /convocatorias/{id}:
 *   patch:
 *     summary: Editar una convocatoria (EDITOR las suyas, ADMIN cualquiera)
 *     tags: [Convocatorias]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example:
 *             titulo: Curso de competencias digitales (nuevas plazas)
 *             fechaLimite: '2027-02-15'
 *     responses:
 *       200:
 *         description: Convocatoria actualizada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   $ref: '#/components/schemas/Convocatoria'
 *                 mensaje:
 *                   type: string
 *                   example: Convocatoria actualizada
 *       401:
 *         $ref: '#/components/responses/NoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SinPermiso'
 *       404:
 *         $ref: '#/components/responses/NoEncontrado'
 *       409:
 *         description: La convocatoria está cerrada
 *       422:
 *         $ref: '#/components/responses/ErrorValidacion'
 */
router.patch(
  "/:id",
  autenticar,
  autorizar("EDITOR", "ADMIN"),
  validar(esquemaId, "params"),
  validar(esquemaActualizarConvocatoria),
  actualizar,
);

/**
 * @openapi
 * /convocatorias/{id}:
 *   delete:
 *     summary: Borrar una convocatoria (solo ADMIN)
 *     description: Borra también sus comentarios.
 *     tags: [Convocatorias]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       204:
 *         description: Convocatoria borrada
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

export default router;
