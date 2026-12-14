/**
 * app.ts
 * Configuración de la aplicación de Express: middlewares y rutas.
 * No arranca el servidor; eso lo hace servidor.ts, que importa este fichero.
 */

import cors from "cors";
import express from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";

import { CARPETA_SUBIDAS, PREFIJO_API, RUTA_DOCUMENTACION } from "./config/constantes";
import { entorno } from "./config/entorno";
import { especificacion } from "./config/swagger";
import { manejadorErrores } from "./middlewares/manejador-errores";
import { rutaNoEncontrada } from "./middlewares/ruta-no-encontrada";
import rutasAuth from "./rutas/auth.rutas";
import rutasCategorias from "./rutas/categorias.rutas";
import rutasComentarios from "./rutas/comentarios.rutas";
import rutasConvocatorias from "./rutas/convocatorias.rutas";
import rutasLocalidades from "./rutas/localidades.rutas";
import rutasPublicaciones from "./rutas/publicaciones.rutas";

// 1. Creamos la aplicación. "app" es el objeto al que se le añaden middlewares y rutas.
const app = express();

// 2. Seguridad. Van los primeros para que se apliquen a todas las respuestas, errores incluidos.
//    helmet añade cabeceras de seguridad. Se quita la que fuerza https, porque en local vamos
//    por http.
app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));

// CORS: solo el frontend puede leer las respuestas desde un navegador. No sustituye a la
// autenticación, porque Postman y similares no lo aplican.
app.use(cors({ origin: entorno.origenFrontend }));

// 3. Middleware que lee el body de las peticiones con JSON y lo deja como objeto en req.body.
//    Un middleware es una función que se ejecuta en cada petición antes de llegar a la ruta.
app.use(express.json());

// 4. Ruta de prueba para comprobar que la API está viva (health check).
//    _req lleva guion bajo porque no la usamos, pero Express la pasa siempre en primer lugar.
/**
 * @openapi
 * /salud:
 *   get:
 *     summary: Comprueba que la API está funcionando
 *     tags: [Salud]
 *     responses:
 *       200:
 *         description: La API está viva
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 datos:
 *                   type: object
 *                   properties:
 *                     estado:
 *                       type: string
 *                       example: ok
 */
app.get(`${PREFIJO_API}/salud`, (_req, res) => {
  res.status(200).json({ datos: { estado: "ok" } });
});

// 5. Rutas de la API. Van antes del 404, porque Express las evalúa en el orden en que se registran.
app.use(`${PREFIJO_API}/auth`, rutasAuth);
app.use(`${PREFIJO_API}/categorias`, rutasCategorias);
app.use(`${PREFIJO_API}/comentarios`, rutasComentarios);
app.use(`${PREFIJO_API}/convocatorias`, rutasConvocatorias);
app.use(`${PREFIJO_API}/localidades`, rutasLocalidades);
app.use(`${PREFIJO_API}/publicaciones`, rutasPublicaciones);

// Las imágenes subidas, sin /api/v1: son ficheros, no recursos de la API.
// El frontend está en otro origen, así que aquí se permite que cargue las imágenes.
app.use(
  `/${CARPETA_SUBIDAS}`,
  helmet.crossOriginResourcePolicy({ policy: "cross-origin" }),
  express.static(CARPETA_SUBIDAS),
);

// 6. Documentación Swagger: la página en /api/docs y la especificación en bruto en
//    /api/docs.json (sirve, por ejemplo, para importarla en Postman).
app.use(RUTA_DOCUMENTACION, swaggerUi.serve, swaggerUi.setup(especificacion));
app.get(`${RUTA_DOCUMENTACION}.json`, (_req, res) => {
  res.status(200).json(especificacion);
});

// 7. Ninguna ruta ha atendido la petición: 404 con nuestro formato (si no, Express responde HTML).
app.use(rutaNoEncontrada);

// 8. Siempre el último: recoge cualquier error lanzado antes y lo convierte en { error: … }.
app.use(manejadorErrores);

export default app;
