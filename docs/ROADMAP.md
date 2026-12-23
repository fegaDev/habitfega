# Roadmap — HabitFlow

## Fases completadas

### Fase 1 — Fundación y MVP
Aplicación Vite + React, layout, navegación y creación de hábitos con objetivo y frecuencia.

### Fase 2 — Registro diario y progreso
Registro por día, límite al objetivo, «Completar objetivo» y progreso diario basado en hábitos programados.

### Fase 3 — Estadísticas
Gráfico de los últimos 7/30 días y calendario mensual de actividad.

### Fase 4 — Detalle y rachas
Detalle por día, racha actual, mejor racha e historial por hábito.

### Fase 5 — Categorías, filtros y preferencias
Categorías personalizadas con icono, búsqueda, filtros, tema, página inicial y saludo.

### Fase 6 — Copia de seguridad
Exportación e importación JSON con validación y confirmación.

### Fase 7 — Backend y sincronización
- API Express + Prisma + PostgreSQL (Supabase).
- Autenticación JWT, contraseñas `scrypt` y sesión en cookie HttpOnly.
- CRUD protegido y aislado por usuaria.
- Pantalla de acceso, contexto de sesión y sincronización frontend con respaldo local.
- Documentación de API, arquitectura y base de datos.

## Próximas fases (pendientes de aprobación)

### Fase 8A — Sincronización incremental (completada)
- Snapshot persistido del último estado sincronizado (`habitflow:sync:v1`).
- Subida solo de las entidades cambiadas, comparando contra el snapshot.
- Pull al recuperar conexión o volver a la pestaña, sin pisar cambios locales pendientes.
- Reintento automático con espera exponencial y botón manual.
- Guarda contra subir datos locales pertenecientes a otra cuenta.

### Fase 8B — Protocolo de sincronización en servidor (completada)
- Endpoint batch transaccional (`POST /sync/push`) con operaciones idempotentes y `replaceAll`.
- Endpoint de descarga total o incremental (`GET /sync/pull?since=N`).
- `Tombstone` para recordar borrados entre dispositivos y evitar resurrecciones.
- `syncVersion` por cuenta y entidad con política de conflicto *última subida gana*.
- Pruebas de rutas de sincronización con `fakePrisma` (atomicidad, idempotencia, tombstones y aislamiento).
- Pendiente opcional: job de CI con PostgreSQL real en entorno aislado.

### Fase 9A — Cuenta y fiabilidad (completada en código; pendiente aplicar migración y desplegar)
- Sesiones revocables con `User.sessionVersion` (`sv` en el JWT); cambiar o restablecer la contraseña y «cerrar todas las sesiones» invalidan tokens anteriores.
- Recuperación de contraseña con `PasswordResetToken` (hash SHA-256, caducidad de 1 h, un solo uso) y envío por Resend o consola en desarrollo.
- Páginas `/forgot-password` y `/reset-password`, enlace desde el acceso.
- Tarjetas de Seguridad y Zona de peligro en Preferencias: cambio de contraseña, cierre de sesiones y eliminación de cuenta con contraseña + confirmación `ELIMINAR`.
- `ErrorBoundary` global y aviso descartable ante fallos de LocalStorage (`habitflow:storage-error`).
- Pruebas de backend (34) y frontend (108) y job de CI `server-db` con PostgreSQL 16 real y `prisma migrate deploy`.
- Migración `20261222000000_account_recovery` pendiente de aplicar en Supabase antes de desplegar; variables opcionales `RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL` en Render.

### Fase 9 — Seguridad y despliegue
- Rate limiting en login y registro.
- Cabeceras de seguridad (`helmet`) y límites de cuerpo.
- Cookie `Secure` + `SameSite=None` y CORS restringido al dominio real.
- HTTPS y configuración de producción.
- Revisar `npm audit` (4 vulnerabilidades altas en dependencias dev del CLI de Prisma; el arreglo implica Prisma 7).

### Fase 10 — Producto
- Verificación de correo.
- Recordatorios y notificaciones (pendiente de decidir canal).
- PWA instalable y uso offline con cola de cambios.
- Estadísticas avanzadas y objetivos por periodo.

## Riesgos abiertos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Conflictos entre dispositivos | Pérdida de cambios recientes | Política de conflicto y copia exportable |
| Cortes del pooler de Supabase | Errores intermitentes | Reintento y `sslmode=require` |
| Repositorio sin remoto | Sin respaldo fuera del equipo | Configurar GitHub y hacer push |
| Vulnerabilidades dev de Prisma | Aviso de auditoría | Planificar Prisma 7 antes del despliegue público |
