# PRD — HabitFlow

## 1. Visión

HabitFlow es una aplicación web para crear hábitos cuantificables o de sí/no, registrar el avance diario o por periodo y analizar el progreso según la programación de cada hábito. El proyecto tiene además una finalidad educativa: practicar JavaScript, React y arquitectura de software con decisiones justificadas.

## 2. Personas usuarias

- Persona que quiere construir hábitos medibles (agua, lectura, ejercicio) y ver su progreso.
- Persona que usa varios dispositivos y quiere que sus datos estén disponibles en todos.
- Persona que prefiere usar la aplicación sin crear cuenta.

## 3. Principios de producto

- La aplicación funciona sin cuenta: el modo local es siempre un respaldo válido.
- La cuenta sirve para sincronizar, no para bloquear el uso.
- Los datos son de la persona usuaria: sin publicidad, sin exponer información sensible.
- La interfaz es moderna, minimalista, accesible y responsive, con modo claro y oscuro.

## 4. Alcance implementado

### 4.1 Hábitos

- Crear hábitos con nombre obligatorio y uno de dos tipos:
  - **Cuantificable**: objetivo numérico y unidad opcional.
  - **Sí / No**: se marca como hecho o pendiente, sin unidad.
- Categoría incorporada o personalizada.
- Frecuencia diaria, días personalizados, semanal o mensual.
- En frecuencias semanales o mensuales se define una meta por periodo:
  - Cuantificable: objetivo total del periodo (por ejemplo, 150 minutos por semana).
  - Binario: veces por semana (1–7) o veces por mes (1–31).
- Editar un hábito sin alterar los resultados históricos de periodos anteriores.
- Archivar y restaurar conservando el historial.
- Eliminar con confirmación; se borran también sus registros.
- Buscar por nombre y filtrar por categoría.

### 4.2 Registro diario y por periodo

- Registrar el valor del día con botones `−`/`+`, campo numérico o «Completar objetivo».
- En hábitos binarios diarios o personalizados se registra con los botones «Sí» y «No».
- El valor diario se limita al objetivo; al completarlo no se puede seguir aumentando.
- No se duplican registros del mismo hábito y fecha.
- El progreso diario se calcula solo con los hábitos diarios o personalizados programados para ese día.
- Los hábitos semanales y mensuales se muestran aparte en «Metas por periodo»; sus registros diarios se suman dentro de la semana (lunes a domingo) o del mes natural.
- Las metas por periodo no alteran el porcentaje de progreso diario ni cuentan los días sin registro como incumplimiento.

### 4.3 Análisis

- Estadísticas de los últimos 7, 30 o 90 días con gráfico diario.
- Comparativa del cumplimiento con el periodo anterior de igual duración y variación en puntos porcentuales.
- Cumplimiento agregado por día de la semana y destacado del mejor día.
- Cumplimiento por categoría, incluidas las categorías personalizadas.
- Ranking de constancia por hábito diario o personalizado en el periodo seleccionado.
- Resumen del avance de las metas semanales y mensuales activas.
- Calendario mensual de actividad con detalle por día.
- Racha actual y mejor racha por hábito activo: en días para hábitos diarios o personalizados y en semanas o meses consecutivos para hábitos por periodo.
- Historial reciente por días programados o por periodos, según la frecuencia del hábito.

### 4.4 Preferencias y datos

- Tema claro, oscuro o del sistema.
- Nombre para el saludo, página inicial y opción de ocultar hábitos completados en Hoy.
- Categorías personalizadas con nombre e icono.
- Exportación de copia de seguridad JSON e importación con confirmación.

### 4.5 Cuenta y sincronización

- Registro e inicio de sesión con correo y contraseña.
- Sesión en cookie HttpOnly; el navegador nunca guarda el token.
- Primera sincronización: si la cuenta está vacía se suben los datos locales; si ya tiene datos, se descargan.
- Sincronización automática tras cada cambio local, con indicador de estado y reintento manual.
- Al cerrar sesión, la aplicación sigue funcionando en modo local.

### 4.6 Aplicación instalable y uso sin conexión

- Aplicación instalable (PWA) con manifest en español, iconos y modo `standalone`.
- Service worker con precache de la interfaz y las rutas lazy, actualización automática y limpieza de cachés antiguas.
- La API no se cachea: las peticiones a la cuenta siempre van a la red.
- Sin conexión, la aplicación sigue abriéndose y los cambios se guardan en LocalStorage.
- Los cambios pendientes se calculan contra el último snapshot sincronizado y se suben en un único lote al recuperar la conexión.
- Si la aplicación arranca sin red, la sesión se reintenta al volver la conexión; el indicador muestra «Sin conexión» mientras tanto.

### 4.7 Recordatorios Web Push

Con sesión, se puede configurar una hora por hábito activo y dar permiso en cada dispositivo. Los avisos abren Hoy y respetan los días personalizados. Las metas semanales y mensuales admiten avisos diarios.

## 5. Reglas de negocio

- Cada hábito tiene un identificador único.
- El nombre del hábito es obligatorio.
- Todo registro diario pertenece a un hábito existente.
- Un hábito binario usa valor objetivo 1 por día en frecuencia diaria o personalizada; en frecuencia semanal o mensual su objetivo es el número de veces por periodo.
- Un hábito binario no usa unidad y sus registros solo admiten valores 0 o 1.
- En frecuencia semanal los días programados quedan vacíos; en frecuencia mensual también. La semana se mide de lunes a domingo y el mes es el mes natural.
- El progreso de un periodo es la suma de los valores registrados en ese periodo frente a su meta; se considera cumplido al alcanzarla.
- No puede existir más de un registro por hábito y fecha.
- El objetivo histórico de un registro no cambia si se edita el hábito; editar una meta por periodo solo actualiza el periodo en curso.
- Los días en que un hábito no está programado no cuentan como incumplimiento.
- Una racha semanal o mensual se mantiene aunque el periodo actual siga pendiente, y se corta cuando un periodo anterior queda incumplido.
- Archivar un hábito no elimina su historial.
- Toda operación destructiva pide confirmación.
- Cada cuenta solo puede ver y modificar sus propios datos.

## 6. Requisitos no funcionales

- JavaScript ES6+ sin TypeScript.
- React + Vite, shadcn/ui, React Router, Lucide y Recharts.
- Arquitectura modular por funcionalidades.
- Accesibilidad: navegación por teclado, etiquetas y mensajes de estado.
- Rendimiento aceptable en móvil y escritorio.
- Pruebas con Vitest + React Testing Library en el frontend y `node:test` en el backend.
- Sin secretos ni tokens sensibles en el cliente.

## 7. Fuera de alcance por ahora

- Verificación de correo.
- Fusión avanzada de conflictos entre dispositivos.
- Despliegue público con dominio propio.

Estas funciones requieren aprobación expresa antes de implementarse.
