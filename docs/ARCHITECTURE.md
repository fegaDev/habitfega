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
| `AuthProvider` / `useAuth` | Sesión, login, registro y logout |
| `PreferencesProvider` / `usePreferences` | Tema, página inicial y categorías personalizadas |
| `HabitProvider` / `useHabits` | Hábitos, registros y operaciones CRUD |

La composición vive en `src/app/App.jsx`:

```text
BrowserRouter
└── AuthProvider
    └── PreferencesProvider
        └── HabitProvider
            ├── SyncManager
            ├── AppHeader
            └── AppRoutes
```

`SyncManager` no renderiza la aplicación: observa el estado y coordina la sincronización. Su indicador flotante muestra *Sincronizando…*, *Sincronizado* o *Sin sincronizar*.

### 2.3 Persistencia local

`src/services/storage/` centraliza el acceso a LocalStorage:

- `habitRepository.js`: hábitos y registros, clave `habitflow:v2`.
- `preferencesRepository.js`: preferencias y categorías, clave `habitflow:preferences:v2`.

Ambos repositorios:

- Validan y sanitizan los datos recuperados.
- Versionan el esquema y migran datos antiguos.
- Gestionan errores de almacenamiento sin romper la interfaz.

### 2.4 Cliente API

`src/services/api/apiClient.js`:

- Usa `VITE_API_URL` o `http://127.0.0.1:3001/api/v1`.
- Envía `credentials: "include"` para transportar la cookie HttpOnly.
- Convierte respuestas de error en objetos con `status`, `code` y `message`.
- Devuelve `null` en respuestas `204`.

### 2.5 Flujo de sincronización

`src/features/sync/syncService.js` traduce entre el formato local y el de la API:

1. Al acceder, `fetchRemoteState()` descarga hábitos con registros, preferencias y categorías.
2. Si la cuenta está vacía y hay datos locales, `pushAllState()` sube todo.
3. Si la cuenta tiene datos, se reemplaza el estado local con lo remoto.
4. Tras cambios locales, `SyncManager` espera 600 ms y vuelve a subir el estado completo.
5. Si falla, muestra el error y permite reintentar.

Decisiones actuales:

- El `id` lo genera el cliente y se conserva en el servidor (facilita la reconciliación).
- La política de conflicto es *última subida gana*; no hay fusión por campo.
- La subida es completa, no incremental. Es simple y suficiente para el volumen actual, pero es el principal punto a optimizar.

## 3. Backend

```text
server/src/
  app.js               Express, CORS, JSON y montaje de rutas
  index.js             Arranque y apagado limpio
  lib/prisma.js        Cliente Prisma perezoso y reintento transitorio
  middleware/          authMiddleware, errorHandler
  routes/              health, auth, habits, preferences, categories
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
- Cada consulta filtra por `userId`; los recursos ajenos responden `404` para no filtrar su existencia.

### 3.3 Errores y resiliencia

- Formato uniforme: `{ "error": { "code": "...", "message": "..." } }`.
- Códigos: `VALIDATION_ERROR` (400), `UNAUTHORIZED` (401), `NOT_FOUND` (404), `CONFLICT` (409).
- `lib/prisma.js` reintenta una vez los errores transitorios (`P1001`, `P1008`, `P1011`, `P1017`); si persisten, responde `503`.
- El motivo es la inestabilidad del pooler de Supabase en conexiones cortas.

### 3.4 Configuración

Variables de entorno en `server/.env` (nunca versionado):

- `DATABASE_URL`: cadena PostgreSQL con `sslmode=require` si el proveedor lo exige.
- `JWT_SECRET`: 48+ caracteres aleatorios.
- `PORT`, `HOST`: por defecto `3001` y `127.0.0.1`.
- `CLIENT_ORIGIN`: origen permitido por CORS (`http://localhost:5173` en desarrollo).

## 4. Pruebas

- **Frontend**: Vitest + React Testing Library; pruebas de componentes, hooks, validación, repositorios y sincronización con `fetch` falso.
- **Backend**: runner nativo de Node con `fakePrisma` en memoria; no toca la base real.
- `vitest.config.js` excluye `server/**` del frontend.

## 5. Decisiones registradas

| Decisión | Motivo |
|---|---|
| Cookie HttpOnly en vez de token en LocalStorage | Evita exponer el token a JavaScript y cumple la regla de seguridad del proyecto |
| IDs generados en el cliente | Permite crear en local y reconciliar con el servidor sin remapear registros |
| Modo local como respaldo | La aplicación sigue siendo útil sin conexión o sin cuenta |
| Reintento de errores Prisma | El pooler de Supabase corta conexiones de forma intermitente |
| Subida completa con debounce | Sencillez inicial; pendiente de optimización incremental |
