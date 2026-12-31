# HabitFlow

Aplicación web para crear hábitos cuantificables o de sí/no, registrar el avance diario o por periodo y analizar el progreso según la programación de cada hábito.

## Estado actual: Fase 10D (Web Push pendiente de activación en producción)

- Preferencias → Recordatorios: activa avisos por dispositivo y elige la hora local para cada hábito de tu cuenta. Configuración en [Despliegue](docs/DEPLOY.md#7-recordatorios-web-push).

- Crear hábitos de dos tipos:
  - **Cuantificable**: objetivo numérico y unidad opcional (por ejemplo, `8 vasos` o `30 minutos`).
  - **Sí / No**: se marca como hecho o pendiente, sin unidad.
- Clasificar cada hábito con categorías incorporadas o personalizadas creadas por el usuario (con nombre e icono propios).
- Programar el hábito a diario, en días concretos de la semana, semanal o mensual.
- Definir metas por periodo en hábitos semanales o mensuales: objetivo total del periodo en cuantificables o veces por semana/mes (1–7 / 1–31) en binarios.
- Editar los datos de un hábito sin alterar el objetivo histórico de sus registros; editar una meta por periodo solo actualiza el periodo vigente.
- Archivar y restaurar hábitos conservando su historial.
- Eliminar hábitos con confirmación previa; se borran también sus registros.
- Registrar el valor diario con botones `−`/`+`, campo numérico o «Completar objetivo»; en binarios, con botones «Sí» y «No». El valor diario se limita al objetivo.
- Calcular el progreso diario solo con los hábitos diarios o personalizados programados para ese día. Los hábitos semanales y mensuales se muestran aparte en «Metas por periodo» y su avance suma los registros de la semana (lunes a domingo) o del mes natural.
- Buscar hábitos por nombre y filtrarlos por categoría en la pantalla de gestión.
- Consultar estadísticas de los últimos 7, 30 o 90 días, con gráfico diario de cumplimiento, comparativa con el periodo anterior, cumplimiento por día de la semana y por categoría, ranking de constancia por hábito y el avance de las metas por periodo activas.
- Explorar un calendario mensual de actividad con navegación entre meses y detalle hábito a hábito al pulsar un día.
- Ver la racha actual y la mejor racha de cada hábito activo, en días o en periodos consecutivos según su frecuencia.
- Consultar el historial reciente por días programados o por periodos según el hábito.
- Configurar preferencias personales: tema claro, oscuro o del sistema; nombre para el saludo; página inicial; y ocultar los hábitos ya completados en Hoy.
- Exportar una copia de seguridad en JSON con hábitos, registros y preferencias, e importarla tras confirmación para restaurarla o moverla a otro navegador.
- Persistir hábitos y preferencias en LocalStorage con esquemas versionados (`habitflow:v3` y `habitflow:preferences:v2`), migrando automáticamente los datos v1/v2 anteriores.
- Gestionar la cuenta: registro, acceso, cierre de sesión, recuperación y restablecimiento de contraseña, cambio de contraseña, cierre de todas las sesiones y eliminación de cuenta con confirmación.
- Backend en `server/` (Express + Prisma + PostgreSQL): autenticación JWT, sesiones revocables, recuperación de contraseña, y CRUD protegido de hábitos, registros, preferencias, categorías personalizadas y sincronización por lotes.
- Sincronización con cuenta: al acceder, si la cuenta está vacía se suben tus datos locales; si ya tiene datos, se descargan. Después, cada cambio local se sube automáticamente de forma incremental, con reintento y sin volver a enviar todo el historial. Sin sesión, la app sigue en modo local.
- Sesión segura en el navegador mediante cookie HttpOnly (sin tokens en LocalStorage), firmada con la versión de sesión vigente tras iniciar sesión o cambiar la contraseña. Ver `server/README.md`.
- El backend valida que los registros de hábitos binarios solo usen valores `0` o `1`.
- Aplicación instalable (PWA) con manifest en español, iconos y service worker generado con Workbox: la interfaz y las rutas lazy quedan precacheadas para abrir la app sin conexión. La API nunca se cachea.
- Sin conexión, los cambios se guardan en LocalStorage y se suben en un único lote al reconectar. Si la app se abre sin red, la sesión se recupera automáticamente al volver la conexión y el indicador muestra «Sin conexión · se sincronizará al volver».
- Accesibilidad revisada con `axe-core` (0 infracciones en las pantallas principales, en tema claro y oscuro): contraste, nombres accesibles, jerarquía de encabezados, enlace para saltar al contenido, foco visible y gestión de foco al navegar.

## Tecnología

- JavaScript ES6+, React y Vite.
- Tailwind CSS v4 y componentes shadcn/ui en `src/components/ui`.
- React Router, Lucide React y Recharts.
- `vite-plugin-pwa` y Workbox para la PWA y el precache offline.
- Vitest, React Testing Library y ESLint.

## Comandos

```bash
npm run dev      # Servidor de desarrollo
npm test         # Pruebas
npm run lint     # ESLint
npm run build    # Compilación de producción
```

Para el backend (ver `server/README.md`):

```powershell
cd server
npm install
npm run dev      # API en http://127.0.0.1:3001
```

## Estructura principal

```text
src/
  app/                    Rutas y composición de la aplicación
  components/ui/          Componentes shadcn/ui
  features/analysis/      Estadísticas, calendario, rachas e historial
  features/auth/          Sesión de cuenta y pantalla de acceso
  features/sync/          Sincronización con el backend
  features/backup/        Copia de seguridad (exportar/importar)
  features/habits/        Creación, edición, categorías y gestión de hábitos
  features/preferences/   Preferencias personales y tema
  features/tracking/      Registro diario y cálculo de progreso
  services/storage/       Acceso validado y migración en LocalStorage
  shared/                 Utilidades, constantes y helpers
public/                   Iconos, favicon y recursos estáticos de la PWA
server/                   API Express + Prisma + PostgreSQL
docs/                     PRD, arquitectura, base de datos y roadmap
```

## Documentación

- `docs/PRD.md`: requisitos y alcance.
- `docs/ARCHITECTURE.md`: arquitectura y decisiones técnicas.
- `docs/DATABASE.md`: LocalStorage y modelos PostgreSQL.
- `docs/ROADMAP.md`: fases completadas y próximas.
- `docs/DEPLOY.md`: despliegue en Vercel + Render.
- `server/README.md`: puesta en marcha y endpoints de la API.
