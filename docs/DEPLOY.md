# Despliegue — HabitFlow

Arquitectura elegida:

```text
Vercel (frontend estático)  ──HTTPS──>  Render (API Express)  ──SQL──>  Supabase (PostgreSQL)
```

Al estar en dominios distintos, la cookie de sesión usa `Secure; SameSite=None` y CORS acepta solo el origen exacto de Vercel.

## 0. Requisitos

- Cuenta en GitHub, Vercel, Render y Supabase.
- `DATABASE_URL` del proyecto de Supabase activo (con `sslmode=require`).
- `JWT_SECRET` largo y aleatorio (48+ caracteres).

## 1. Subir el código a GitHub

Crea un repositorio **vacío** en GitHub y, en la raíz del proyecto:

```powershell
git remote add origin https://github.com/TU_USUARIO/habitflow.git
git push -u origin main
```

El archivo `.gitignore` ya excluye `node_modules`, `dist` y todos los `.env`.

## 2. Desplegar la API en Render

1. En Render: **New → Blueprint** y selecciona el repositorio (detecta `render.yaml`).
2. Si prefieres manual: **New → Web Service**, root directory `server`, build `npm ci && npm run db:generate`, start `npm run db:migrate:deploy && npm start`, health check `/api/v1/ready`.
3. Configura las variables de entorno:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | cadena de Supabase |
| `JWT_SECRET` | secreto aleatorio |
| `CLIENT_ORIGIN` | `https://TU-FRONTEND.vercel.app` |
| `NODE_ENV` | `production` |
| `HOST` | `0.0.0.0` |
| `AUTH_COOKIE_SAME_SITE` | `none` |
| `APP_URL` | `https://TU-FRONTEND.vercel.app` (enlaces de los correos) |
| `RESEND_API_KEY` | opcional; sin ella el enlace de recuperación solo se registra en los logs |
| `EMAIL_FROM` | opcional; remitente verificado en Resend (por defecto `HabitFlow <onboarding@resend.dev>`) |

4. Anota la URL del servicio, por ejemplo `https://habitflow-api.onrender.com`.
5. Comprueba `https://habitflow-api.onrender.com/api/v1/ready` → `{ "status": "ready" }`.
   - Si es la primera vez y faltan tablas, ejecuta `npm run db:migrate:deploy` desde Render Shell.
   - La Fase 9B añade la migración `20261223000000_habit_types_and_periods` (`Habit.type` con valor por defecto `quantifiable`); debe aplicarse con `npm run db:migrate:deploy` antes de desplegar el frontend nuevo y exige regenerar el cliente Prisma en el build (`npm run db:generate`).

> El plan gratuito de Render suspende el servicio tras un periodo de inactividad: la primera petición puede tardar unos segundos.

## 3. Desplegar el frontend en Vercel

1. **Add New → Project** e importa el repositorio. Framework: Vite. Build: `npm run build`. Output: `dist`.
2. Variable de entorno:

```text
VITE_API_URL=https://habitflow-api.onrender.com/api/v1
```

3. Despliega y anota la URL (por ejemplo `https://habitflow.vercel.app`).
4. Vuelve a Render y actualiza `CLIENT_ORIGIN` con esa URL exacta (sin barra final). Guarda y redespliega.
5. Si cambias `VITE_API_URL`, vuelve a desplegar en Vercel: Vite la incrusta en el build.
6. `npm run build` incluye Workbox en `dist/sw.js` y genera el manifest, el registro y los iconos. Vercel sirve los archivos estáticos antes del fallback y exige revalidación del worker y del manifest.

## 4. Verificación

- `GET /api/v1/health` → `status: ok`.
- `GET /api/v1/ready` → `status: ready`.
- Registro desde la web → debe crear la cuenta y poner la cookie `habitflow_token` (`HttpOnly`, `Secure`, `SameSite=None`).
- DevTools → Application → Cookies: la cookie debe existir en el dominio de la API.
- Crear un hábito y comprobarlo en Supabase → Table Editor.
- Recargar y entrar desde otro navegador para confirmar la descarga.
- PWA: `GET /manifest.webmanifest` devuelve JSON con `name: "HabitFlow — Tus hábitos diarios"` y los iconos; `GET /sw.js` devuelve JavaScript (no `index.html`) con cabecera `Cache-Control: no-cache`.
- En Chrome DevTools → Application → Service Workers debe aparecer `/sw.js` activo y en Cache Storage el precache con `index.html`, los assets y `AnalysisPage-*.js`.
- Tras una primera visita con red, activar «Offline» en DevTools o Network y recargar: la app debe abrir, navegar a Hoy, Análisis, Mis hábitos y Preferencias, y permitir registrar cambios.
- Al desactivar «Offline», el indicador debe pasar de «Sin conexión» a «Sincronizando…» y después «Sincronizado»; el cambio debe aparecer en Supabase.
- Si la app se abre sin red con una sesión válida, al volver la conexión debe recuperar la sesión y subir los cambios pendientes sin recargar.

## 5. Problemas frecuentes

| Síntoma | Causa probable | Solución |
|---|---|---|
| CORS bloqueado | `CLIENT_ORIGIN` no coincide exactamente | Igualar la URL de Vercel, sin `/` final |
| Login responde 401 tras entrar | Cookie no enviada | Comprobar `AUTH_COOKIE_SAME_SITE=none`, HTTPS y `credentials: "include"` |
| `P1001` / tenant no encontrado | `DATABASE_URL` antigua o proyecto pausado | Reactivar Supabase y actualizar la variable |
| `ready` devuelve 503 | Base caída o migraciones sin aplicar | Revisar logs y ejecutar `db:migrate:deploy` |
| Primer acceso muy lento | Render free suspendido | Esperar al arranque en frío |
| El service worker o el manifest devuelven HTML | Fallback de la SPA aplicado antes de los archivos estáticos | Mantener `routes` con `handle: filesystem` en `vercel.json` |
| Cambios de una versión nueva no aparecen | Service worker antiguo aún controlando la pestaña | Recargar una vez; `registerType: autoUpdate` activa la versión nueva y limpia cachés antiguas |

## 6. Seguridad

- No subas `.env` al repositorio ni pegues secretos en capturas o issues.
- Rota la contraseña de Supabase si estuvo expuesta en texto plano.
- Mantén `JWT_SECRET` solo en Render/Vercel (variables de entorno).
- Rate limit de autenticación: 20 intentos cada 15 minutos por IP.
- `helmet` añade cabeceras de seguridad a todas las respuestas.

## 7. Recordatorios Web Push

1. En Render configura `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (URL pública HTTPS o `mailto:` de contacto) y `CRON_SECRET` aleatorio. Conserva el par VAPID entre despliegues.
2. Una vez autorizado el despliegue, Render regenera Prisma y aplica `20261230000000_web_push_reminders` al arrancar según `render.yaml`. Comprueba los logs antes de continuar.
3. En Vercel define `VITE_VAPID_PUBLIC_KEY` con la misma clave pública y recompila. Usa HTTPS y el build de producción: el worker está desactivado en `npm run dev`.
4. En cron-job.org programa cada cinco minutos `POST https://habitflow-api-gqp9.onrender.com/api/v1/reminders/dispatch` con cabecera `x-cron-secret` igual a `CRON_SECRET`, sin incluirlo en la URL. La ventana de envío es de 30 minutos.
5. Con cuenta temporal crea un hábito, espera a que se sincronice y activa los avisos en Preferencias. En iOS abre la app desde la pantalla de inicio. Guarda una hora próxima, verifica la recepción y que el clic abra Hoy. Desactiva los avisos y elimina la cuenta temporal. Comprueba también la navegación offline.
