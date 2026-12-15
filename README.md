# HabitFlow

Aplicación web para crear hábitos cuantificables, registrar el avance diario y analizar el progreso según la programación de cada hábito.

## Estado actual: Fase 7 (backend y sincronización)

- Crear hábitos con objetivo numérico y unidad opcional (por ejemplo, `8 vasos` o `30 minutos`).
- Clasificar cada hábito con categorías incorporadas o personalizadas creadas por el usuario (con nombre e icono propios).
- Programar el hábito a diario o en días concretos de la semana.
- Editar los datos de un hábito sin alterar el objetivo histórico de sus registros.
- Archivar y restaurar hábitos conservando su historial.
- Eliminar hábitos con confirmación previa; se borran también sus registros.
- Registrar y actualizar el valor diario con botones `−`/`+`, campo numérico o «Completar objetivo». El valor se limita al objetivo: al completarlo se deshabilita seguir aumentando.
- Calcular el progreso diario solo con los hábitos programados para ese día.
- Buscar hábitos por nombre y filtrarlos por categoría en la pantalla de gestión.
- Consultar estadísticas de los últimos 7 o 30 días, con gráfico diario de cumplimiento.
- Explorar un calendario mensual de actividad con navegación entre meses y detalle hábito a hábito al pulsar un día.
- Ver la racha actual y la mejor racha de cada hábito activo.
- Consultar el historial reciente de días programados de cualquier hábito.
- Configurar preferencias personales: tema claro, oscuro o del sistema; nombre para el saludo; página inicial; y ocultar los hábitos ya completados en Hoy.
- Exportar una copia de seguridad en JSON con hábitos, registros y preferencias, e importarla tras confirmación para restaurarla o moverla a otro navegador.
- Persistir hábitos y preferencias en LocalStorage con esquemas versionados (`habitflow:v2` y `habitflow:preferences:v2`), migrando automáticamente los datos anteriores.
- Backend en `server/` (Express + Prisma + PostgreSQL): autenticación JWT y CRUD protegido de hábitos, registros, preferencias y categorías personalizadas.
- Sincronización con cuenta: al acceder, si la cuenta está vacía se suben tus datos locales; si ya tiene datos, se descargan. Después, cada cambio local se sube automáticamente de forma incremental, con reintento y sin volver a enviar todo el historial. Sin sesión, la app sigue en modo local.
- Sesión segura en el navegador mediante cookie HttpOnly (sin tokens en LocalStorage). Ver `server/README.md`.

## Tecnología

- JavaScript ES6+, React y Vite.
- Tailwind CSS v4 y componentes shadcn/ui en `src/components/ui`.
- React Router, Lucide React y Recharts.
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
