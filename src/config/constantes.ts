/**
 * constantes.ts
 * Valores fijos de la API en un solo sitio, para no repetir números ni textos sueltos por el código.
 * Lo importa app.ts; más adelante también los servicios.
 * Lo que cambia según el entorno (puerto, base de datos…) no va aquí, sino en entorno.ts.
 */

/** Prefijo común de todas las rutas. El "v1" permite sacar una v2 sin romper a quien use la v1. */
export const PREFIJO_API = "/api/v1";

/** Rondas de bcrypt al guardar una contraseña. Más rondas = más seguro pero más lento (mínimo 10). */
export const RONDAS_BCRYPT = 10;

/** Cuánto dura un token JWT desde el login. Pasado ese tiempo, hay que volver a iniciar sesión. */
export const DURACION_TOKEN = "2h";

/** Dónde se sirve la documentación Swagger. Va fuera de /api/v1 porque describe toda la API. */
export const RUTA_DOCUMENTACION = "/api/docs";

/** Cuántos elementos devuelve un listado si no se indica ?limite. */
export const LIMITE_POR_DEFECTO = 10;

/** Máximo de elementos por página. Evita que alguien pida una tabla entera de golpe. */
export const LIMITE_MAXIMO = 100;

/** Días que abarca "próximas a cerrar" en GET /convocatorias/proximas-a-cerrar. */
export const DIAS_PROXIMAS_A_CERRAR = 7;

// Carpeta donde se guardan las imágenes subidas. Está fuera de Git.
export const CARPETA_SUBIDAS = "uploads";

// Tamaño máximo de una imagen: 2 MB, en bytes.
export const TAMANO_MAXIMO_IMAGEN = 2 * 1024 * 1024;

// Antispam: comentarios que puede escribir un usuario en una hora.
export const MAX_COMENTARIOS_POR_HORA = 5;

// Origen del frontend si no se indica ORIGEN_FRONTEND en el .env.
export const ORIGEN_FRONTEND_POR_DEFECTO = "http://localhost:3001";
