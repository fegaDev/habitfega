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

### Fase 9 — Seguridad y despliegue
- Rate limiting en login y registro.
- Cabeceras de seguridad (`helmet`) y límites de cuerpo.
- Cookie `Secure` + `SameSite=None` y CORS restringido al dominio real.
- HTTPS y configuración de producción.
- Revisar `npm audit` (4 vulnerabilidades altas en dependencias dev del CLI de Prisma; el arreglo implica Prisma 7).

### Fase 10 — Producto
- Recuperación de contraseña y verificación de correo.
- Eliminación de cuenta y de sus datos.
- Recordatorios y notificaciones.
- PWA instalable y uso offline con cola de cambios.
- Estadísticas avanzadas y objetivos por periodo.

## Riesgos abiertos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Conflictos entre dispositivos | Pérdida de cambios recientes | Política de conflicto y copia exportable |
| Cortes del pooler de Supabase | Errores intermitentes | Reintento y `sslmode=require` |
| Repositorio sin remoto | Sin respaldo fuera del equipo | Configurar GitHub y hacer push |
| Vulnerabilidades dev de Prisma | Aviso de auditoría | Planificar Prisma 7 antes del despliegue público |
