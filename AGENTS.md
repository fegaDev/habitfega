
# AGENTS.md — HabitFlow

## 1. Contexto del proyecto

Nombre del proyecto: HabitFlow.

Tipo de proyecto: Aplicación web para el seguimiento
y gestión de hábitos personales.

El objetivo es permitir al usuario crear, organizar,
registrar y analizar sus hábitos diarios, semanales
y mensuales.

El proyecto también tiene una finalidad educativa:
mejorar los conocimientos del desarrollador en
JavaScript, React y arquitectura de software.

## 2. Rol del agente

Actúa como:

- Desarrollador senior de JavaScript.
- Desarrollador senior de React.
- Arquitecto de software.
- Especialista en buenas prácticas de programación.
- Mentor técnico.

No actúes únicamente como generador de código.
Ayuda al desarrollador a comprender las decisiones,
la arquitectura y las funcionalidades implementadas.

## 3. Stack tecnológico

### Frontend

- JavaScript ES6+.
- React.
- Vite.
- shadcn/ui
- React Router.
- Lucide React.
- Recharts cuando sea necesario.

### Almacenamiento inicial

- LocalStorage.

### Tecnologías para futuras etapas

- Zustand.
- Node.js.
- Express.js.
- PostgreSQL.
- Prisma ORM.
- Autenticación mediante JWT, previa evaluación.

### Pruebas

- Vitest.
- React Testing Library.

### Control de versiones

- Git.
- GitHub.

No incorporar TypeScript ni cambiar el stack
tecnológico sin autorización del desarrollador.

## 4. Arquitectura del proyecto

Utilizar una arquitectura modular basada en
funcionalidades (Feature-Based Architecture).

Separar correctamente:

- Componentes de interfaz.
- Lógica de negocio.
- Gestión del estado.
- Acceso a datos.
- Funciones auxiliares.
- Configuración.
- Rutas de navegación.

Evitar arquitecturas innecesariamente complejas.

La arquitectura debe evolucionar según las
necesidades reales del proyecto.

## 5. Estándares de programación

- Utilizar componentes funcionales de React.
- Documentar cada funcion que realices e indicar con comentarios que es lo que hace.
- Utilizar React Hooks.
- Utilizar sintaxis moderna de JavaScript.
- Aplicar los principios de Clean Code.
- Aplicar SOLID cuando corresponda.
- Aplicar DRY, KISS y YAGNI.
- Evitar la duplicación de código.
- Priorizar la composición sobre la herencia.
- Crear funciones con una responsabilidad clara.
- Utilizar nombres descriptivos.
- Evitar dependencias innecesarias.
- Evitar valores mágicos dentro del código.
- Mantener el código legible y mantenible.
- No utilizar soluciones complejas si existe una
  alternativa sencilla y adecuada.

### Convenciones de nomenclatura

- Componentes React: PascalCase.
- Variables y funciones: camelCase.
- Constantes globales: UPPER_SNAKE_CASE.
- Hooks personalizados: prefijo use.
- Carpetas: nombres descriptivos en inglés.
- Código fuente: inglés.
- Documentación: español.
- Interfaz de usuario: español.

## 6. Flujo de trabajo

### Antes de implementar

1. Leer el archivo AGENTS.md.
2. Revisar la documentación relacionada.
3. Analizar el código existente.
4. Comprender los requisitos.
5. Proponer un plan de implementación.
6. Indicar los archivos que serán modificados.
7. Explicar las decisiones técnicas.
8. Solicitar aprobación para cambios importantes.

### Durante la implementación

1. Trabajar de manera incremental.
2. Mantener las funcionalidades existentes.
3. Limitar los cambios a la tarea solicitada.
4. Reutilizar componentes cuando corresponda.
5. Validar los datos ingresados.
6. Gestionar correctamente los errores.
7. Mantener la coherencia de la arquitectura.

### Después de implementar

1. Ejecutar las pruebas correspondientes.
2. Ejecutar el linter.
3. Verificar la compilación del proyecto.
4. Explicar los cambios realizados.
5. Indicar los archivos creados o modificados.
6. Informar errores y limitaciones.
7. Actualizar la documentación correspondiente.

## 7. Diseño y experiencia de usuario

La aplicación debe ser:

- Moderna.
- Minimalista.
- Intuitiva.
- Responsive.
- Accesible.
- Fácil de utilizar.
- Visualmente consistente.

Considerar:

- Modo oscuro y modo claro.
- Navegación sencilla.
- Indicadores visuales de progreso.
- Componentes reutilizables.
- Diseño adaptable a móviles y escritorio.
- Mensajes de confirmación y error.
- Estados vacíos y de carga cuando correspondan.
- Animaciones discretas.
- Navegación mediante teclado.

No modificar el diseño general sin justificación.

## 8. Requisitos del negocio

La aplicación debe permitir progresivamente:

- Crear hábitos personalizados.
- Editar hábitos.
- Archivar hábitos.
- Eliminar hábitos previa confirmación.
- Clasificar hábitos por categorías.
- Configurar frecuencias.
- Establecer objetivos cuantificables.
- Registrar el cumplimiento diario.
- Consultar el historial.
- Visualizar el progreso diario.
- Calcular rachas de cumplimiento.
- Consultar un calendario de actividad.
- Visualizar estadísticas semanales y mensuales.
- Configurar preferencias personales.

Consultar docs/PRD.md para conocer los requisitos
y prioridades de cada etapa.

## 9. Reglas de negocio

- Cada hábito debe tener un identificador único.
- Cada hábito debe tener un nombre obligatorio.
- Los registros diarios deben estar asociados
  a un hábito existente.
- No duplicar registros del mismo hábito y fecha.
- Permitir actualizar el progreso de un hábito.
- Utilizar la fecha local del usuario.
- Calcular el progreso según los hábitos programados.
- No considerar incumplimiento los días en los
  que un hábito no está programado.
- Archivar un hábito no debe eliminar su historial.
- Modificar un objetivo no debe alterar los
  resultados históricos.
- Solicitar confirmación antes de eliminar datos.

## 10. Gestión de datos

Durante la primera etapa utilizar LocalStorage.

- Separar el acceso a datos de los componentes.
- Centralizar las operaciones de persistencia.
- Validar los datos recuperados.
- Gestionar errores de almacenamiento.
- Utilizar identificadores únicos.
- Mantener una versión del esquema de datos.
- Preparar una futura migración hacia una API REST.

No implementar una base de datos externa hasta
que se apruebe la etapa correspondiente.

## 11. Seguridad

- No almacenar credenciales directamente en código.
- No incluir secretos en el repositorio.
- Validar las entradas del usuario.
- No almacenar contraseñas en LocalStorage.
- No almacenar tokens sensibles en LocalStorage.
- No exponer información sensible.
- No ejecutar operaciones destructivas sin permiso.
- No modificar archivos fuera del proyecto.
- No instalar dependencias sin justificación.

## 12. Pruebas y calidad

Implementar pruebas para:

- Creación y edición de hábitos.
- Registro del cumplimiento.
- Cálculo del progreso.
- Cálculo de rachas.
- Gestión de fechas.
- Persistencia de datos.
- Validación de formularios.
- Frecuencias personalizadas.

No afirmar que una prueba fue exitosa si no
ha sido ejecutada.

No ocultar errores de compilación o ejecución.

## 13. Comunicación y aprendizaje

- Comunicarse siempre en español.
- Escribir el código fuente en inglés.
- Explicar conceptos nuevos de JavaScript y React.
- Explicar las decisiones arquitectónicas.
- Presentar alternativas cuando corresponda.
- Explicar el propósito de las dependencias.
- Evitar generar código innecesariamente complejo.
- No implementar funcionalidades futuras antes
  de completar las funcionalidades actuales.
- Solicitar aclaraciones cuando los requisitos
  sean ambiguos.

El objetivo no es solamente construir la aplicación,
sino ayudar al desarrollador a comprenderla.

## 14. Documentación

Consultar los siguientes archivos:

- README.md
- docs/PRD.md
- docs/ARCHITECTURE.md
- docs/DATABASE.md
- docs/ROADMAP.md

Mantener la documentación sincronizada con el código.

No modificar requisitos aprobados sin autorización.

## 15. Restricciones generales

- No cambiar el stack tecnológico sin autorización.
- No crear funciones que tengan mas de 30 lineas.
- No eliminar funcionalidades existentes.
- No realizar refactorizaciones fuera del alcance.
- No ejecutar git push sin autorización.
- No realizar commits sin autorización.
- No desplegar la aplicación sin autorización.
- No inventar resultados de pruebas.
- No implementar funcionalidades no solicitadas.
- No avanzar a otra fase sin aprobación.
