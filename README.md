# API Conexión Rural

API REST para **Conexión Rural**, un programa de difusión sobre la brecha digital rural en la
Sierra Sur: noticias, cursos, ayudas y subvenciones. Es el proyecto final de API del Máster Full
Stack. Funciona como un CMS sin interfaz, pensado para un futuro frontend en Next.js.

## Tecnologías

Node.js, Express 5, TypeScript, MySQL, Prisma 7, JWT, bcryptjs, zod, multer, cors, helmet y
Swagger.

## Requisitos

- Node.js 22.12 o superior
- Git
- MySQL 8: con Docker (recomendado) o instalado en el equipo

## Puesta en marcha

### 1. Clonar el repositorio

```bash
git clone https://github.com/diegoSanchezMorillo/modulo2.git
cd modulo2
```

### 2. Crear el fichero `.env`

Hay que hacerlo **antes de instalar**, porque la instalación ya lee estas variables.

```bash
cp .env.example .env
```

En Windows: `copy .env.example .env`.

| Variable | Para qué sirve |
|---|---|
| `PUERTO` | Puerto de la API (3000) |
| `MYSQL_ROOT_PASSWORD` | Contraseña del MySQL de Docker |
| `MYSQL_DATABASE` | Nombre de la base de datos |
| `DATABASE_URL` | Conexión de Prisma, con la misma contraseña y base de datos |
| `JWT_SECRET` | Clave para firmar los tokens: un texto largo y aleatorio |
| `ORIGEN_FRONTEND` | Opcional. Origen permitido por CORS (`http://localhost:3001`) |

La contraseña no puede llevar `@`, `:` ni `/`, porque rompen la `DATABASE_URL`. Para generar el
`JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 3. Instalar las dependencias

```bash
npm install
```

### 4. Preparar MySQL

**Opción A, con Docker:**

```bash
docker compose up -d
```

La primera vez, MySQL tarda unos segundos en estar listo. Usa el puerto 3306, así que no puede
haber otro MySQL funcionando en él.

**Opción B, sin Docker:** con un MySQL 8 ya instalado, crear la base de datos y poner en
`DATABASE_URL` el usuario y la contraseña propios.

```sql
CREATE DATABASE conexion_rural;
```

```
DATABASE_URL="mysql://usuario:contraseña@localhost:3306/conexion_rural"
```

### 5. Crear las tablas y cargar los datos de ejemplo

```bash
npx prisma migrate deploy
npm run semilla
```

La semilla **borra todos los datos** antes de cargar los de ejemplo.

### 6. Arrancar la API

```bash
npm run dev
```

O compilada:

```bash
npm run build
npm start
```

Para comprobar que funciona: <http://localhost:3000/api/v1/salud>.

## Documentación de la API

Con la API arrancada, en <http://localhost:3000/api/docs> (Swagger) están todos los endpoints, con
ejemplos y posibles errores. La especificación en JSON está en `/api/docs.json`.

Para las rutas privadas: hacer login en `POST /auth/login`, copiar el token y pegarlo en el botón
**Authorize**. El token dura 2 horas.

Los ids cambian cada vez que se ejecuta la semilla. Antes de usar los ejemplos, conviene consultar
`GET /categorias` y `GET /localidades`.

## Usuarios de prueba

Todos con la contraseña `Prueba1234`.

| Email | Rol |
|---|---|
| `admin@conexionrural.es` | `ADMIN` |
| `editor@conexionrural.es` | `EDITOR` |
| `vecino@conexionrural.es` | `USUARIO` |

## Recursos y permisos

Todas las rutas empiezan por `/api/v1`.

| Recurso | Público | Con permisos |
|---|---|---|
| `/auth` | Registro y login | |
| `/publicaciones` | Ver las publicadas | `EDITOR` las suyas y `ADMIN` todas; borrar, `ADMIN` |
| `/convocatorias` | Ver y próximas a cerrar | `EDITOR` las suyas y `ADMIN` todas; borrar, `ADMIN` |
| `/comentarios` | Ver los aprobados | Escribir con sesión; moderar, `EDITOR` y `ADMIN` |
| `/categorias`, `/localidades` | Ver | Crear y editar, `EDITOR` y `ADMIN`; borrar, `ADMIN` |

Algunas reglas:

- Una publicación nace como borrador y necesita imagen para publicarse o programarse.
- El estado de una convocatoria se calcula con sus fechas, y las cerradas no se pueden editar ni
  comentar.
- Los comentarios se revisan antes de verse, con un máximo de 5 por usuario y hora.

## Base de datos

![Diagrama entidad-relación](docs/diagrama-er.png)

## Estructura

```
src/
  config/         variables de entorno, Prisma y Swagger
  rutas/          cadena de middlewares de cada endpoint y su documentación
  controladores/  reciben la petición y responden
  servicios/      reglas de negocio y acceso a la base de datos
  esquemas/       validación con zod
  middlewares/    autenticación, permisos, validación, imágenes y errores
  utilidades/     funciones compartidas
prisma/           esquema, migraciones y semilla
```

Las imágenes subidas se guardan en `uploads/` y se ven en `/uploads/...`.

## Nota sobre la conexión con MySQL

La API añade `allowPublicKeyRetrieval=true` a la conexión, porque MySQL 8.4 lo necesita tras
arrancar. Vale para un MySQL local. Con una base de datos remota habría que usar SSL en su lugar.
