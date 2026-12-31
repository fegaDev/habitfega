# HabitFlow API

Backend en Node.js + Express + Prisma + PostgreSQL, con autenticación JWT y CRUD protegido por usuaria. El frontend ya se sincroniza con esta API cuando hay sesión iniciada.

## Puesta en marcha con PostgreSQL alojado

1. Crea un proyecto gratuito en Neon o Supabase y copia su cadena de conexión.
2. En esta carpeta, crea tu archivo de entorno (nunca lo subas al repo):

```powershell
Copy-Item .env.example .env
```

3. Edita `.env`:
   - Pega tu `DATABASE_URL` real (con `sslmode=require` si tu proveedor lo exige).
   - Genera un `JWT_SECRET` largo y aleatorio, por ejemplo:
     `node --input-type=commonjs -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`
4. Instala dependencias y aplica la migración inicial:

```powershell
npm install
npm run db:generate
npm run db:migrate:deploy
```

5. Arranca el servidor:

```powershell
npm run dev
```

La API responde en `http://127.0.0.1:3001/api/v1/health`.

## Endpoints

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/health` | Público | Salud del servicio |
| `GET` | `/api/v1/ready` | Público | Preparación: comprueba la base de datos |
| `POST` | `/api/v1/auth/register` | Público | Registro: devuelve usuaria y token |
| `POST` | `/api/v1/auth/login` | Público | Acceso: devuelve usuaria y token |
| `POST` | `/api/v1/auth/logout` | Cookie | Cierra la sesión borrando la cookie |
| `POST` | `/api/v1/auth/forgot-password` | Público | Solicita restablecer contraseña (respuesta genérica) |
| `POST` | `/api/v1/auth/reset-password` | Público | Restablece la contraseña con un token de un solo uso |
| `GET` | `/api/v1/auth/me` | Token | Datos de la cuenta actual |
| `PUT` | `/api/v1/auth/password` | Token | Cambia la contraseña y revoca sesiones anteriores |
| `POST` | `/api/v1/auth/logout-all` | Token | Revoca todas las sesiones de la cuenta |
| `DELETE` | `/api/v1/auth/account` | Token | Elimina la cuenta tras verificar contraseña y confirmación |
| `GET` | `/api/v1/habits` | Token | Hábitos propios (`?archived=true/false` opcional) |
| `POST` | `/api/v1/habits` | Token | Crear hábito (conserva el `id` del cliente) |
| `GET` | `/api/v1/habits/:id` | Token | Hábito con sus registros |
| `PUT` | `/api/v1/habits/:id` | Token | Actualizar campos editables (incluye `type`) |
| `DELETE` | `/api/v1/habits/:id` | Token | Borrar hábito y sus registros |
| `GET` | `/api/v1/habits/:habitId/entries` | Token | Registros del hábito |
| `POST` | `/api/v1/habits/:habitId/entries` | Token | Crear o actualizar el registro de un día |
| `DELETE` | `/api/v1/habits/entries/:entryId` | Token | Borrar un registro |
| `GET/PUT` | `/api/v1/preferences` | Token | Leer/guardar preferencias |
| `GET` | `/api/v1/reminders` | Sesión | Listar recordatorios |
| `PUT` | `/api/v1/reminders/:habitId` | Sesión | Guardar `enabled` y `time` (`HH:MM`) |
| `POST/DELETE` | `/api/v1/push/subscriptions` | Sesión | Alta con `endpoint`, `auth`, `p256dh`, `timeZone`; baja por `endpoint` |
| `POST` | `/api/v1/reminders/dispatch` | `x-cron-secret` | Despachar avisos y devolver contadores |
| `GET` | `/api/v1/categories` | Token | Categorías personalizadas |
| `POST` | `/api/v1/categories` | Token | Crear categoría personalizada |
| `PUT` | `/api/v1/categories/:id` | Token | Actualizar nombre/icono de una categoría |
| `DELETE` | `/api/v1/categories/:id` | Token | Borrar categoría sin uso |
| `POST` | `/api/v1/sync/push` | Token | Subir un lote incremental o reemplazo total |
| `GET` | `/api/v1/sync/pull` | Token | Descargar el estado desde una versión (`?since=`) |

Las rutas de recursos exigen la cabecera `Authorization: Bearer <token>`. Cada usuaria solo puede ver y modificar sus propios datos: los recursos de otra cuenta responden `404`.

Errores estándar en JSON: `{ "error": { "code": "...", "message": "..." } }` con códigos `VALIDATION_ERROR` (400), `UNAUTHORIZED` (401), `NOT_FOUND` (404) y `CONFLICT` (409).

## Seguridad

- Las contraseñas se guardan con hash `scrypt` (integrado en Node) y sal aleatoria; nunca en texto plano.
- La sesión del navegador viaja en una cookie `HttpOnly` (el frontend nunca almacena el token); las rutas también aceptan `Authorization: Bearer` para clientes API.
- Las rutas de auth aplican un límite de 20 intentos cada 15 minutos por IP.
- `helmet` añade cabeceras de seguridad a todas las respuestas.
- La cookie usa `SameSite=Lax` en local y `SameSite=None; Secure` cuando `NODE_ENV=production` o `AUTH_COOKIE_SAME_SITE=none` (frontend y API en dominios distintos).
- Sin autenticación el servidor escucha solo en `127.0.0.1`. En producción usa `HOST=0.0.0.0` detrás del proxy de Render (con `trust proxy`).
- `.env` está ignorado por Git. No pegues credenciales en código, issues ni capturas.
- `JWT_SECRET` debe ser largo y aleatorio; si no está configurado, las rutas de autenticación fallan de forma segura.

## Comandos

```powershell
npm run dev               # Desarrollo, con recarga automática
npm start                 # Producción local
npm test                  # Pruebas (usan una base falsa en memoria)
npm run db:generate       # Genera el cliente de Prisma
npm run db:migrate:dev    # Crea/aplica migraciones en desarrollo
npm run db:migrate:deploy # Aplica migraciones (entornos reales)
npm run db:studio         # Explorador visual de la base de datos
```

## Estructura

```text
src/
  app.js               Aplicación Express y montaje de rutas
  index.js             Arranque del servidor y apagado limpio
  lib/prisma.js        Cliente único y perezoso de Prisma
  middleware/          Autenticación JWT y errores estándar
  routes/              Salud, auth, hábitos, preferencias y categorías
  services/            Lógica de contraseñas, tokens y recursos
  utils/httpError.js   Errores con código HTTP y de dominio
  validation/          Validación y normalización de entradas
prisma/
  schema.prisma        Modelo de datos de sincronización
  migrations/          Migraciones versionadas
tests/                 Pruebas con el runner nativo de Node
```

## Sincronización del frontend

- Al iniciar sesión, si la cuenta está vacía se suben los datos locales; si ya tiene datos, se descargan y reemplazan los locales.
- Después, cada cambio local se sube automáticamente (con debounce y reintento manual si falla).
- Al cerrar sesión queda en el dispositivo la última copia local, y la app puede seguir usándose sin cuenta.
- Los hábitos incluyen `type` (`quantifiable` por defecto o `binary`) y admiten las frecuencias `daily`, `custom`, `weekly` y `monthly`. Los clientes anteriores sin `type` se interpretan como cuantificables.
- En `weekly` y `monthly` los `weekdays` se normalizan a `[]` y `targetValue` representa la meta del periodo; en binarios semanales/mensuales se valida como veces por periodo (1–7 o 1–31) y `unit` queda vacía.
- Los registros de hábitos binarios solo admiten `value` `0` o `1`; cualquier otro valor devuelve `400` tanto en la API REST como en `POST /sync/push`.

## Auditoría de dependencias

- `npm audit` en `server/` informa 4 vulnerabilidades altas en dependencias de desarrollo del CLI de Prisma (`@prisma/config` → `deepmerge-ts` y `effect`); `@prisma/client` no carga ese código en tiempo de ejecución.
- Se mantiene `prisma@6.19.3` y no se aplican overrides de `effect`/`deepmerge-ts`: probados en un proyecto aislado, rompen el arranque del CLI.
- Prisma 7.10.1 no resuelve la auditoría (mantiene 4 alertas altas por `effect` y `mysql2`) y su generador recomendado `prisma-client` emite únicamente TypeScript, frente a la regla del proyecto de mantener JavaScript.
- Prisma 8.0.1 reduce las alertas de Prisma, pero deja 1 alerta alta en `tar` y exige reescribir consultas y migraciones, además de contratos y configuración en TypeScript. Se pospone.
- Revisar esta decisión cuando una versión de Prisma 7/8 resuelva la auditoría y el proyecto pueda asumir TypeScript o una alternativa equivalente.
