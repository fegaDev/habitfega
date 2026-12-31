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

### Fase 9A — Cuenta y fiabilidad (completada y desplegada en producción, commit `18e016a`)
- Sesiones revocables con `User.sessionVersion` (`sv` en el JWT); cambiar o restablecer la contraseña y «cerrar todas las sesiones» invalidan tokens anteriores.
- Recuperación de contraseña con `PasswordResetToken` (hash SHA-256, caducidad de 1 h, un solo uso) y envío por Resend o consola en desarrollo.
- Páginas `/forgot-password` y `/reset-password`, enlace desde el acceso.
- Tarjetas de Seguridad y Zona de peligro en Preferencias: cambio de contraseña, cierre de sesiones y eliminación de cuenta con contraseña + confirmación `ELIMINAR`.
- `ErrorBoundary` global y aviso descartable ante fallos de LocalStorage (`habitflow:storage-error`).
- Pruebas de backend y frontend y job de CI `server-db` con PostgreSQL 16 real y `prisma migrate deploy`.
- Migración `20261222000000_account_recovery` aplicada; variables opcionales `RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL` en Render.

### Fase 9B — Hábitos sí/no y metas por periodo (completada y desplegada en producción, commit `a9b15f1`)
- Tipo de hábito `quantifiable` (por defecto) o `binary` (sí/no), con migración automática de datos locales v2/v1 a `habitflow:v3`.
- Nuevas frecuencias `weekly` y `monthly` con meta por periodo:
  - Cuantificables: objetivo total de la semana o del mes.
  - Binarios: veces por semana (1–7) o por mes (1–31).
- Registro de hábitos binarios con botones «Sí» y «No» y valores 0/1.
- Vista «Metas por periodo» en Hoy, separada del progreso diario; los hábitos por periodo no afectan al porcentaje diario ni al calendario diario.
- Progreso por periodo calculado sumando los registros de la semana (lunes a domingo) o del mes natural.
- Rachas e historial adaptados a días o periodos (semanas/meses).
- Sincronización del campo `type`; backend compatible con clientes anteriores sin `type` y validación de tipos, frecuencias y rangos.
- Migración `20261223000000_habit_types_and_periods` aplicada en Supabase.
- Pruebas nuevas de validación, formulario, registro binario, metas por periodo, rachas, historial, sincronización y API.

### Fase 9C — Corrección de sesiones y validación binaria (completada y desplegada en producción, commit `a1ee903`)
- La cookie de sesión se emite a partir del mismo token firmado con el `sessionVersion` real de la base en registro, login y cambio de contraseña; `sessionVersion` no se expone en las respuestas JSON.
- Tras cambiar la contraseña, cerrar todas las sesiones o restablecer la contraseña, las sesiones nuevas vuelven a funcionar con normalidad.
- El backend rechaza con `400` los valores distintos de `0` o `1` en registros de hábitos binarios, tanto en la API REST como en la sincronización por lotes.
- Pruebas de regresión de cookies con `sessionVersion` incrementada y de validación binaria.

### Fase 10A — Estadísticas avanzadas (completada y desplegada en producción, commit `ca8fc1b`)
- Selector de periodo ampliado a 7, 30 o 90 días.
- Comparativa con el periodo anterior de igual duración y variación en puntos porcentuales.
- Cumplimiento agregado por día de la semana con destacado del mejor día.
- Cumplimiento por categoría, incluidas las categorías personalizadas.
- Ranking de constancia por hábito diario o personalizado.
- Cálculos centralizados en `calculateAnalysisSummary` y nuevos componentes en `src/features/analysis/`.
- Pruebas unitarias de las nuevas métricas y de integración de la pantalla de Análisis.

### Fase 10B — PWA y uso offline (completada y desplegada en producción, commit `e95dc97`)
- PWA instalable con `vite-plugin-pwa` y Workbox: manifest en español, iconos 192/512/maskable y Apple touch icon.
- Service worker con precache de la interfaz, las rutas lazy y los iconos; actualización automática y limpieza de cachés antiguas.
- La API no se cachea; las peticiones a la cuenta siempre van a la red.
- Cola de cambios offline basada en el snapshot persistente y `buildSyncChanges`, sin duplicar estado.
- Recuperación de sesión al volver `online` tras un arranque sin red.
- Estados de sincronización «Sin conexión · se sincronizará al volver», sin reintentos mientras no hay red.
- Refs con el estado más reciente para que los reintentos y la reconexión suban siempre la última versión local.
- `vercel.json` sirve primero los archivos estáticos y evita cachear `sw.js`, `registerSW.js` y el manifest.
- Pruebas de reconexión de sesión y de subida de cambios offline→online.

### Fase 10C — Pulido de producto y accesibilidad (completada; pendiente de verificar despliegue)
- Auditoría automática con `axe-core` sobre Hoy, Análisis, Mis hábitos, Preferencias y Acceso, en tema claro y oscuro: 0 infracciones WCAG 2.2 A/AA y buenas prácticas.
- Contraste corregido en estados completados, días incumplidos y mensajes de éxito; `--destructive` en tema claro ajustado para cumplir 4.5:1.
- Nombres accesibles alineados con el texto visible en botones Sí/No y días del calendario; los días futuros ya no se muestran como incumplidos.
- Jerarquía de encabezados corregida en el calendario de actividad.
- Enlace «Saltar al contenido principal», foco visible en la navegación, gestión del foco y título del documento al cambiar de ruta, y soporte de `prefers-reduced-motion`.
- Comprobado sin desbordamiento horizontal en 360, 768 y 1280 px.

### Fase 9 — Seguridad, despliegue y deuda técnica (completada y desplegada en producción, commit `ef86e05`)
- Rate limiting en login y registro.
- Cabeceras de seguridad (`helmet`) y límites de cuerpo.
- Cookie `Secure` + `SameSite=None` y CORS restringido al dominio real.
- HTTPS y configuración de producción.
- Frontend sin vulnerabilidades en `npm audit`: actualización no disruptiva de `minimatch` y override de `glob@15.0.20` dentro de `workbox-build@7.4.1`; build y modo offline verificados.
- Backend: se mantiene `prisma@6.19.3`. Las 4 alertas altas están en dependencias de desarrollo del CLI (`@prisma/config` → `deepmerge-ts` y `effect`) y no se ejecutan en la API en runtime.
- Prisma 7.10.1 descartado: mantiene alertas altas (`effect` y `mysql2`) y su generador recomendado `prisma-client` solo emite TypeScript. Prisma 8.0.1 reduce las alertas, pero exige reescribir consultas y migraciones y contratos en TypeScript; se pospone. Decisión detallada en `server/README.md`.

### Fase 10D — Web Push (implementada; pendiente de despliegue y prueba real)
- Avisos por hábito y dispositivo desde Preferencias, con zona horaria local y despacho protegido.

### Fase 10 — Producto
- Verificación de correo.
- Recordatorios inteligentes.

## Riesgos abiertos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Conflictos entre dispositivos | Pérdida de cambios recientes | Política de conflicto y copia exportable |
| Cortes del pooler de Supabase | Errores intermitentes | Reintento y `sslmode=require` |
| Repositorio sin remoto | Sin respaldo fuera del equipo | Configurar GitHub y hacer push |
| Vulnerabilidades del CLI de Prisma | 4 avisos altos en dependencias de desarrollo/build, sin ejecución en la API en runtime | Riesgo acotado a desarrollo/build con esquema propio; revisar la migración cuando Prisma 7/8 resuelva la auditoría y el proyecto pueda asumir TypeScript |
| Override de `glob` en Workbox | Un cambio futuro de `vite-plugin-pwa` podría dejar de ser compatible | Validar `npm run build` y el modo offline tras actualizar la PWA |
