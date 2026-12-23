# Base de datos — HabitFlow

HabitFlow usa dos almacenes con propósitos distintos:

| Almacén | Uso | Fuente de verdad |
|---|---|---|
| LocalStorage | Modo local, respaldo y caché del dispositivo | Sin sesión |
| PostgreSQL | Sincronización entre dispositivos | Con sesión |

## 1. LocalStorage

### 1.1 Claves y versiones

| Clave | Contenido | Versión actual |
|---|---|---|
| `habitflow:v2` | Hábitos y registros diarios | `2` |
| `habitflow:preferences:v2` | Preferencias y categorías personalizadas | `2` |

Los repositorios de `src/services/storage/` validan, sanitizan y migran los datos. Si el contenido es inválido, se descarta y se usan valores por defecto sin romper la aplicación.

### 1.2 `habitflow:v2`

```json
{
  "version": 2,
  "habits": [
    {
      "id": "habit-...",
      "name": "Beber agua",
      "targetValue": 8,
      "unit": "vasos",
      "category": "health",
      "frequency": "daily",
      "weekdays": [1, 2, 3, 4, 5, 6, 7],
      "archived": false,
      "createdAt": "2026-12-01"
    }
  ],
  "entries": [
    {
      "id": "entry-...",
      "habitId": "habit-...",
      "date": "2026-12-01",
      "value": 8,
      "targetValue": 8
    }
  ]
}
```

### 1.3 `habitflow:preferences:v2`

```json
{
  "version": 2,
  "theme": "system",
  "startPage": "today",
  "userName": "",
  "hideCompletedToday": false,
  "customCategories": [
    { "id": "custom-music", "name": "Música", "icon": "music" }
  ]
}
```

### 1.4 Reglas de integridad local

- `habit.id`, `entry.id` y `category.id` son únicos.
- No se permiten dos registros con el mismo `habitId` y `date`.
- `entry.targetValue` conserva el objetivo del día del registro.
- Las fechas se guardan como `YYYY-MM-DD` en hora local.

## 2. PostgreSQL (Prisma)

### 2.1 Modelos

#### `User`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String` | `cuid()` |
| `email` | `String?` | único |
| `passwordHash` | `String?` | hash `scrypt`, nunca texto plano |
| `displayName` | `String?` | nombre visible |
| `syncVersion` | `Int` | contador global de versiones de la cuenta |
| `sessionVersion` | `Int` | versión de sesión; al incrementarse se revocan los JWT anteriores |
| `createdAt` / `updatedAt` | `DateTime` | auditoría |

#### `Habit`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String` | generado por el cliente |
| `userId` | `String?` | propietaria; índice |
| `name` | `String` | obligatorio |
| `targetValue` | `Float` | objetivo actual |
| `unit` | `String` | por defecto `""` |
| `category` | `String` | identificador de categoría |
| `frequency` | `String` | `daily` o días concretos |
| `weekdays` | `Int[]` | días programados |
| `archived` | `Boolean` | por defecto `false` |
| `createdDate` | `String` | fecha local de creación |
| `syncVersion` | `Int` | versión en la que se modificó por última vez |
| `createdAt` / `updatedAt` | `DateTime` | auditoría |

#### `Entry`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String` | generado por el cliente |
| `habitId` | `String` | FK a `Habit` con borrado en cascada |
| `date` | `String` | `YYYY-MM-DD` |
| `value` | `Float` | avance registrado |
| `targetValue` | `Float` | objetivo histórico del día |
| `syncVersion` | `Int` | versión en la que se modificó por última vez |
| `createdAt` / `updatedAt` | `DateTime` | auditoría |

Restricción `@@unique([habitId, date])`: un registro por hábito y día.

#### `CustomCategory`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String` | generado por el cliente |
| `userId` | `String?` | propietaria; índice |
| `name` | `String` | nombre visible |
| `icon` | `String` | identificador de icono |
| `syncVersion` | `Int` | versión en la que se modificó por última vez |
| `createdAt` / `updatedAt` | `DateTime` | auditoría |

#### `UserPreference`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String` | `cuid()` |
| `userId` | `String?` | único, una fila por usuaria |
| `theme` | `String` | `system` por defecto |
| `startPage` | `String` | `today` por defecto |
| `userName` | `String` | por defecto `""` |
| `hideCompletedToday` | `Boolean` | por defecto `false` |
| `syncVersion` | `Int` | versión en la que se modificó por última vez |

#### `Tombstone`

Marca de borrado para replicar eliminaciones entre dispositivos.

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String` | `cuid()` |
| `userId` | `String` | propietaria, con borrado en cascada |
| `entityType` | `String` | `habit`, `entry` o `category` |
| `entityId` | `String` | identificador del cliente |
| `syncVersion` | `Int` | versión en la que ocurrió el borrado |
| `createdAt` | `DateTime` | auditoría |

Restricción `@@unique([userId, entityType, entityId])`: una marca por entidad y cuenta.

#### `PasswordResetToken`

Token de un solo uso para restablecer la contraseña. Solo se almacena su hash SHA-256.

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String` | `cuid()` |
| `userId` | `String` | propietaria, con borrado en cascada |
| `tokenHash` | `String` | único; nunca se guarda el token en claro |
| `expiresAt` | `DateTime` | caduca una hora después de crearse |
| `usedAt` | `DateTime?` | se marca al usarse o al emitir uno nuevo |
| `createdAt` | `DateTime` | auditoría |

### 2.2 Relaciones y borrado

```text
User 1───* Habit 1───* Entry
User 1───* CustomCategory
User 1───1 UserPreference
User 1───* Tombstone
User 1───* PasswordResetToken
```

- `Habit.user`, `Entry.habit`, `CustomCategory.user`, `UserPreference.user`, `Tombstone.user` y `PasswordResetToken.user` usan `onDelete: Cascade`.
- Borrar una cuenta elimina hábitos, registros, categorías, preferencias, marcas de borrado y tokens de restablecimiento.
- Borrar un hábito elimina sus registros.

### 2.3 Índices

- `Habit(userId)`, `CustomCategory(userId)`, `Entry(habitId)`.
- `Habit(userId, syncVersion)`, `CustomCategory(userId, syncVersion)`, `Entry(habitId, syncVersion)` y `Tombstone(userId, syncVersion)` para descargas incrementales.
- `User.email` y `UserPreference.userId` son únicos.

### 2.4 Migraciones

Las migraciones están en `server/prisma/migrations/` (`init`, `sync_batch` y `account_recovery`). Comandos:

```powershell
cd server
npm run db:generate       # Genera el cliente Prisma
npm run db:migrate:dev    # Crea/aplica migraciones en desarrollo
npm run db:migrate:deploy # Aplica migraciones en entornos reales
npm run db:studio         # Explorador visual
```

### 2.5 Criterios de diseño

- El `id` lo genera el cliente para crear registros sin conexión y sincronizar después.
- `date` y `createdDate` son cadenas `YYYY-MM-DD` para respetar la fecha local, evitando desfases de zona horaria.
- `targetValue` se copia en cada registro para preservar el objetivo histórico.
- Las preferencias se modelan aparte para no mezclar configuración con el dominio de hábitos.
- `syncVersion` permite descargar solo cambios posteriores a la última versión conocida por el dispositivo.
- Los tombstones impiden que un dispositivo desactualizado recree una entidad ya borrada en otro.
- `User.sessionVersion` viaja en el JWT (`sv`): cambiarla invalida todos los tokens anteriores sin esperar su caducidad.
- Los tokens de restablecimiento se guardan hasheados y con caducidad, igual que las contraseñas nunca se guardan en claro.
