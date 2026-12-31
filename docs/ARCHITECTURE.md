# Arquitectura — HabitFlow

## 1. Vista general

HabitFlow es una aplicación de una sola página (SPA) con dos procesos independientes:

```text
Navegador (Vite + React)  <-- HTTP/JSON -->  API (Express + Prisma)  <-- SQL -->  PostgreSQL (Supabase)
        |                                           
        +-- LocalStorage (respaldo y modo local)
```

- El **frontend** puede funcionar sin backend usando LocalStorage.
- El **backend** es la fuente de verdad de la cuenta cuando hay sesión.
- La sincronización reconcilia ambos mundos al acceder y tras cada cambio local.

## 2. Frontend

### 2.1 Arquitectura por funcionalidades

```text
src/
  app/            Composición, rutas y layout
  components/     UI compartida (shadcn/ui, layout, shared)
  features/
    analysis/     Estadísticas, calendario, rachas e historial
    auth/         Sesión de cuenta y pantalla de acceso
    backup/       Exportación e importación JSON
    habits/       CRUD de hábitos, categorías y formularios
    preferences/  Preferencias personales y tema
    sync/         Sincronización con la API
    tracking/     Registro diario y progreso
  lib/            Utilidades (cn)
  services/
    api/          Cliente HTTP de la API
    storage/      Repositorios de LocalStorage
  shared/         Constantes y helpers transversales
```

Cada funcionalidad agrupa sus componentes, hooks, utilidades y pruebas. La UI no accede directamente a LocalStorage: lo hace a través de los repositorios.

### 2.2 Estado global

Se usa React Context con hooks, sin dependencias externas de estado:

| Contexto | Responsabilidad |
|---|---|
| `AuthProvider` / `useAuth` | Sesión, login, registro, logout, cambio de contraseña, cierre de sesiones y borrado de cuenta |
| `PreferencesProvider` / `usePreferences` | Tema, página inicial y categorías personalizadas |
| `HabitProvider` / `useHabits` | Hábitos, registros y operaciones CRUD |

La composición vive en `src/app/App.jsx`:

```text
BrowserRouter
└── AuthProvider
    └── PreferencesProvider
        └── HabitProvider
            ├── SyncManager
            ├── StorageWarning
            ├── AppHeader
            └── AppRoutes
```

La raíz se envuelve en `ErrorBoundary` (`src/app/ErrorBoundary.jsx`): si un componente falla al renderizar, se muestra una pantalla de recuperación con botón para recargar en lugar de una página en blanco.

`SyncManager` no renderiza la aplicación: observa el estado y coordina la sincronización. Su indicador flotante muestra *Sincronizando…*, *Sincronizado*, *Sin sincronizar* o *Sin conexión · se sincronizará al volver*.

### 2.3 Persistencia local

`src/services/storage/` centraliza el acceso a LocalStorage:

- `habitRepository.js`: hábitos, tipo, meta por periodo, registros y su objetivo histórico, clave `habitflow:v3`; lee y migra `habitflow:v2` y `habitflow:v1`.
- `preferencesRepository.js`: preferencias y categorías, clave `habitflow:preferences:v2`.

Ambos repositorios:

- Validan y sanitizan los datos recuperados.
- Versionan el esquema y migran datos antiguos.
- Gestionan errores de almacenamiento sin romper la interfaz: si `setItem` falla (cuota llena o modo privado), `saveHabitState`/`savePreferences` devuelven `false` y emiten el evento `habitflow:storage-error`, que `StorageWarning` muestra como aviso descartable.

### 2.4 Cliente API

`src/services/api/apiClient.js`:

- Usa `VITE_API_URL` o `http://127.0.0.1:3001/api/v1`.
- Envía `credentials: "include"` para transportar la cookie HttpOnly.
- Convierte respuestas de error en objetos con `status`, `code` y `message`.
- Devuelve `null` en respuestas `204`.

### 2.4.1 Semántica de tipos y periodos

- `type` (`quantifiable` por defecto o `binary`) distingue hábitos con objetivo numérico de hábitos de sí/no.
- `frequency` admite `daily`, `custom`, `weekly` y `monthly`.
- En `weekly` y `monthly`, `weekdays` queda vacío y `targetValue` representa la meta del periodo. El avance se obtiene sumando los registros del hábito dentro de la semana (lunes–domingo) o del mes natural.
- Los hábitos por periodo se excluyen del progreso diario y del calendario diario; se muestran en «Metas por periodo».
- `trackingUtils.js` concentra el cálculo de progreso diario y por periodo; `analysisUtils.js` adapta rachas e historial a días o periodos y calcula las estadísticas avanzadas (comparativa con el periodo anterior, días de la semana, categorías y ranking por hábito).
- La pantalla de Análisis compone `PeriodStats`, `TrendSummary`, `WeekdayBreakdownChart`, `CategoryBreakdown` y `HabitPerformanceList` sobre un único resumen calculado por `calculateAnalysisSummary`.
- `habitUtils.js` centraliza el formato de objetivos, avances y rachas según tipo y frecuencia.

### 2.5 Flujo de sincronización

`src/features/sync/syncService.js` traduce entre el formato local y el de la API:

1. Al acceder, `fetchRemoteState()` llama a `GET /sync/pull` y descarga hábitos, registros, preferencias, categorías y la versión actual del servidor.
2. Si la cuenta está vacía y hay datos locales, `pushAllState()` envía un lote con `replaceAll: true` por `POST /sync/push`.
3. Si la cuenta tiene datos, se reemplaza el estado local con lo remoto.
4. Tras cambios locales, `useSyncEngine` espera 600 ms, calcula el diff contra el snapshot y sube solo lo cambiado en un único lote atómico.
5. Al recuperar conexión o volver a la pestaña, descarga la versión remota si no hay cambios locales pendientes; si los hay, los sube primero.
6. Si falla, muestra el error y reintenta con espera exponencial (2 s → 30 s), además del botón manual.
7. El snapshot se guarda en `habitflow:sync:v1` con la cuenta propietaria y la última `serverVersion` conocida; si otra cuenta inicia sesión, no se suben los datos locales ajenos.

Decisiones actuales:

- El `id` lo genera el cliente y se conserva en el servidor (facilita la reconciliación).
- Cada subida incrementa `User.syncVersion` y marca las entidades modificadas con esa versión.
- Los borrados se registran en `Tombstone`; si un cliente envía una creación con `baseVersion` anterior al borrado, el servidor respeta el borrado y no resucita la entidad.
- La política de conflicto es *última subida gana* por entidad; no hay fusión por campo.
- El campo `type` del hábito viaja en el lote de sincronización; los clientes antiguos sin `type` se interpretan como `quantifiable`.
- La subida es un lote transaccional: si una operación falla, se revierte todo el lote.
- `GET /sync/pull?since=N` permite descargas incrementales por `syncVersion`; el cliente actual usa la descarga completa (`since=0`) y ya guarda la versión para futuras optimizaciones.

### 2.6 PWA y modo offline

- `vite-plugin-pwa` genera el manifest (`manifest.webmanifest`), el service worker (`sw.js`) y el script de registro (`registerSW.js`) durante `npm run build`; en desarrollo el service worker está desactivado.
- Workbox precachea `index.html`, los assets con hash, el chunk lazy de Análisis, los iconos y el manifest. La navegación de la SPA cae a `index.html` mediante `navigateFallback`.
- **La API no se cachea**: no hay rutas de runtime caching para Render, de modo que los datos de cuenta nunca se sirven desde una caché obsoleta del service worker.
- El registro usa `registerType: "autoUpdate"`: al publicar una versión nueva, el service worker se actualiza, activa clientes y limpia cachés antiguas.
- La cola offline es el propio estado local: los hábitos, registros y preferencias se guardan en LocalStorage, y el snapshot de sincronización conserva el último punto subido. Al reconectar, `buildSyncChanges` calcula el diff completo y `useSyncEngine` lo envía en un lote atómico.
- `useOnlineStatus` expone `navigator.onLine` y escucha los eventos `online`/`offline`. Mientras no hay red, `useSyncEngine` no programa reintentos y el indicador muestra el estado offline.
- Si la app arranca sin red, `useAuthState` marca que la comprobación de sesión falló por red y reintenta `GET /auth/me` al volver `online`; al recuperar la usuaria, el motor sincroniza los cambios pendientes. Un cierre de sesión explícito desactiva ese reintento.
- Las funciones asíncronas del motor leen el estado más reciente desde una ref y guardan como snapshot exactamente el estado enviado, para no perder cambios hechos durante una petición o antes de un reintento.
- En Vercel, `vercel.json` sirve primero los archivos del sistema (`handle: filesystem`) y solo después aplica el fallback de la SPA; `sw.js`, `registerSW.js` y el manifest se sirven con `Cache-Control: public, max-age=0, must-revalidate`.

### 2.7 Accesibilidad y pulido

- `App.jsx` incluye un enlace «Saltar al contenido principal», un `<main id="main-content">` enfocable y `RouteFocusManager`, que actualiza el título del documento y lleva el foco al contenido al cambiar de ruta.
- Los enlaces de navegación tienen foco visible; los botones y campos usan los estilos de foco de shadcn/ui.
- Los nombres accesibles incluyen el texto visible de botones y celdas del calendario para que coincidan con lo que muestra la pantalla.
- Los estados de éxito usan `text-emerald-700` en tema claro (y `emerald-400` en oscuro); los días futuros del calendario se muestran como neutros, no como incumplidos.
- `index.css` respeta `prefers-reduced-motion` reduciendo animaciones y transiciones.
- La auditoría se realiza con `axe-core` sobre las pantallas principales en modo claro y oscuro.

## 3. Backend

```text
server/src/
  app.js               Express, CORS, JSON y montaje de rutas
  index.js             Arranque y apagado limpio
  lib/prisma.js        Cliente Prisma perezoso y reintento transitorio
  middleware/          authMiddleware, errorHandler
  routes/              health, auth, habits, preferences, categories, sync
  services/            Lógica de auth, tokens, contraseñas y recursos
  utils/httpError.js   Errores con código HTTP y de dominio
  validation/          Validación y normalización de entradas
server/prisma/         schema.prisma y migraciones
server/tests/          Pruebas con base en memoria (fakePrisma)
```

### 3.1 Capas

- **Rutas**: definen endpoints y delegan.
- **Servicios**: contienen la lógica de negocio y consultas Prisma.
- **Middleware**: autenticación JWT y traducción de errores.
- **Validación**: normaliza y rechaza entradas inválidas.

### 3.2 Autenticación

- Contraseñas con `scrypt` y sal aleatoria.
- JWT HS256 de 7 días firmado con `JWT_SECRET`.
- El token se envía en la cookie `habitflow_token` (`HttpOnly`, `SameSite=Lax`, `Secure` en producción).
- `authMiddleware` acepta además `Authorization: Bearer` para clientes API.
- Cada JWT incluye `sv` (versión de sesión). En cada petición protegida se compara con `User.sessionVersion`; si no coincide o la cuenta no existe, responde `401`. Cambiar la contraseña, restablecerla o llamar a `POST /auth/logout-all` incrementa esa versión y revoca los tokens anteriores.
- La cookie se guarda con el mismo token firmado que devuelve el servicio (registro, login y cambio de contraseña), usando el `sessionVersion` real sin exponerlo en el JSON público.
- Recuperación: `POST /auth/forgot-password` responde siempre `{ requested: true }` para no revelar correos registrados; invalida tokens previos, guarda solo el hash SHA-256 de un token aleatorio de 32 bytes (caduca en 1 h) y envía el enlace por Resend (o lo registra en consola si falta `RESEND_API_KEY`). `POST /auth/reset-password` valida el token vigente, actualiza la contraseña, lo marca como usado y revoca sesiones.
- Gestión de cuenta (protegidas): `PUT /auth/password` (contraseña actual + nueva; reemite cookie), `POST /auth/logout-all` y `DELETE /auth/account` (contraseña + confirmación `ELIMINAR`; borra en cascada).
- El rate limiter se aplica solo a las rutas públicas sensibles (`register`, `login`, `forgot-password`, `reset-password`) para no bloquear la gestión de cuenta autenticada.
- Cada consulta filtra por `userId`; los recursos ajenos responden `404` para no filtrar su existencia.

### 3.3 Errores y resiliencia

- Formato uniforme: `{ "error": { "code": "...", "message": "..." } }`.
- Códigos: `VALIDATION_ERROR` (400), `UNAUTHORIZED` (401), `NOT_FOUND` (404), `CONFLICT` (409).
- `lib/prisma.js` reintenta una vez los errores transitorios (`P1001`, `P1008`, `P1011`, `P1017`); si persisten, responde `503`.
- El motivo es la inestabilidad del pooler de Supabase en conexiones cortas.

### 3.4 Sincronización por lotes

- `POST /api/v1/sync/push`: recibe `baseVersion`, `replaceAll` opcional y grupos `habits`, `entries`, `categories` con `upsert` y `delete`, más `preferences`. Se aplica en una transacción Prisma y devuelve `{ version }`.
- `GET /api/v1/sync/pull?since=N`: devuelve `version`, hábitos, registros, categorías, preferencias y `tombstones`. Con `since=0` (u omitido) devuelve todo; con `since>0`, solo lo modificado después de esa versión.
- Operaciones idempotentes: crear una entidad existente la actualiza; borrar algo inexistente deja igualmente su marca de borrado.
- Los hábitos y registros ajenos no se modifican; reutilizar un identificador de otra cuenta responde `409`.

### 3.5 Configuración

Variables de entorno en `server/.env` (nunca versionado):

- `DATABASE_URL`: cadena PostgreSQL con `sslmode=require` si el proveedor lo exige.
- `JWT_SECRET`: 48+ caracteres aleatorios.
- `PORT`, `HOST`: por defecto `3001` y `127.0.0.1`. En Render: `HOST=0.0.0.0` y el puerto asignado.
- `NODE_ENV`: `production` en Render (activa `trust proxy`, cookies seguras y `SameSite=None`).
- `AUTH_COOKIE_SAME_SITE`: `none` si el frontend (Vercel) y la API (Render) están en dominios distintos.
- `CLIENT_ORIGIN`: orígenes permitidos por CORS, separados por comas (`http://localhost:5173` en desarrollo).
- `APP_URL`: URL pública del frontend para construir enlaces en los correos (por defecto se usa el primer origen de `CLIENT_ORIGIN`).
- `RESEND_API_KEY`: clave de Resend para enviar correos reales; si falta, los correos se registran en consola (modo desarrollo).
- `EMAIL_FROM`: remitente verificado en Resend (por defecto `HabitFlow <onboarding@resend.dev>`, válido solo para probar con el correo de la cuenta de Resend).

### 3.6 Web Push

`src/features/reminders` usa la API autenticada al abrir Preferencias. `src/sw.js` usa `injectManifest` para combinar precache, navegación offline, recepción push y apertura de `/today`. El cron llama a Express cada cinco minutos. El servidor calcula la hora por dispositivo, reserva el envío en PostgreSQL y usa `web-push` con VAPID. Los errores temporales liberan la reserva; 404/410 eliminan la suscripción.

## 4. Pruebas

- **Frontend**: Vitest + React Testing Library; pruebas de componentes, hooks, validación, repositorios y sincronización con `fetch` falso.
- **Backend**: runner nativo de Node con `fakePrisma` en memoria; no toca la base real (`npm test`).
- **Integración con PostgreSQL real**: `server/db-tests/core.db.js` (`npm run test:db`) usa un PostgreSQL real y el cliente Prisma sin fake; el job `server-db` de GitHub Actions levanta `postgres:16`, aplica `prisma migrate deploy` y ejecuta esas pruebas. Requiere `DATABASE_URL` y prueba registro, sync con versiones, restablecimiento y borrado en cascada.
- `vitest.config.js` excluye `server/**` del frontend.

## 5. Decisiones registradas

| Decisión | Motivo |
|---|---|
| Cookie HttpOnly en vez de token en LocalStorage | Evita exponer el token a JavaScript y cumple la regla de seguridad del proyecto |
| IDs generados en el cliente | Permite crear en local y reconciliar con el servidor sin remapear registros |
| Modo local como respaldo | La aplicación sigue siendo útil sin conexión o sin cuenta |
| Reintento de errores Prisma | El pooler de Supabase corta conexiones de forma intermitente |
| Subida incremental con snapshot en cliente | Evita reenviar todo el historial en cada cambio |
| Lote transaccional con `syncVersion` y tombstones | Evita escrituras parciales, repeticiones y que un borrado reaparezca desde otro dispositivo |
| `sessionVersion` en el JWT | Permite revocar sesiones de inmediato sin almacenar tokens en el servidor |
| Tokens de restablecimiento hasheados y de un solo uso | Limita el daño si se filtra la base y evita reutilizar enlaces |
| Respuesta genérica en `forgot-password` | Evita enumerar cuentas registradas |
| Rate limit solo en rutas públicas de autenticación | Protege el acceso sin bloquear a usuarias autenticadas gestionando su cuenta |
| Hábitos binarios y metas por periodo como campos del mismo hábito | Evita entidades duplicadas y mantiene un único historial de registros diarios |
| Periodos semanales de lunes a domingo y meses naturales | Reglas claras y independientes de la zona horaria del servidor |
| Objetivo histórico en cada registro y sincronización solo del periodo vigente | Preserva resultados pasados al editar metas |
| Override de `glob@15.0.20` dentro de `workbox-build` | Cierra las alertas moderadas de `glob`/`minimatch` sin degradar `vite-plugin-pwa`; se valida el build y el modo offline tras el cambio |
| Permanecer en `prisma@6.19.3` | Prisma 7.10.1 no elimina las alertas altas y su generador recomendado exige TypeScript; Prisma 8.0.1 cambia consultas, migraciones y contratos. El riesgo actual queda acotado al CLI de desarrollo/build |
