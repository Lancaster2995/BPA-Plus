# Research: Calendario BPA

## 1. Guardar ocurrencias o calcularlas

- **Decision**: calcularlas a partir de la actividad (frecuencia + meses/día + inicio). Solo se guarda una **marca** por ocurrencia, con clave `actividadId@AAAA-MM-DD`.
- **Rationale**: constitución III. Si cambia la frecuencia, el futuro se recalcula solo y las marcas pasadas siguen valiendo. Sin tareas programadas en el servidor (Spark).
- **Alternatives considered**: generar 2 años de ocurrencias en Firestore. Se descartó porque duplica datos, hay que regenerarlas al editar y cuesta más lecturas.

## 2. Reglas de recurrencia

- **Decision**: un formato propio y chico en lugar de RRULE (RFC 5545). Frecuencias: `diaria`, `semanal` (día 1–7), `mensual` (día del mes, por defecto el último día hábil), `meses` (lista fija de meses: sirve para trimestral, semestral, anual y «verano e invierno»), `cadaN` (N meses o años desde la última vez hecha) y `evento` (sin fecha).
- **Rationale**: los POE solo usan estos casos. Una librería RRULE (rrule.js, ~30 KB) cubre muchísimo más de lo necesario, y la web no tiene build.
- **Alternatives considered**: `rrule` (MIT, mantenida). Queda anotada por si algún día hace falta «el segundo martes de cada mes».

## 3. Avisos: qué se manda al Worker

- **Decision**: la app manda dos tipos nuevos en la misma lista de `/avisos/sync`:
  - `cal`: una ocurrencia pendiente de una actividad mensual o más larga. Usa los hitos de siempre (7 días antes y el día).
  - `sem`: un ítem por semana con fecha el **lunes**, título «Esta semana: N tareas diarias y semanales» y `solo0: true` (avisa solo ese día, no 7 días antes). Se mandan el lunes actual y el siguiente, para que el cron lo tenga aunque la app no se abra.
- **Rationale**: el Worker no aprende reglas de BPA (decisión de la ronda de avisos push). El único cambio en el Worker es respetar `solo0` y aceptar los dos tipos.
- **Alternatives considered**: un cron semanal aparte en el Worker. Se descartó porque metería lógica de calendario en el Worker.

## 4. Activar el push

- **Decision**: el mismo `avisos.activar()` de hoy, con un botón dentro de Calendario (web) y en la vista Calendario de la móvil. La notificación de prueba y el borrado con 404/410 quedan como están.
- **Rationale**: ya está construido y desplegado. Lo que falta es la prueba real en un teléfono, que entra en el quickstart.
- **Nota**: el permiso lo concede el usuario con un toque en cada equipo; no se puede activar por él.

## 5. Programas anuales (REG-028…037)

- **Decision**: cada programa se asocia a sus actividades por el código del registro (campo `registro` de la actividad). Se toma el DOCX del programa desde Documentos (su `file.driveId`), se busca la fila de la tabla cuyo texto coincide con la actividad («DESINFECCIÓN», «TERMOHIDROMETRO», etc.) y se escribe P, X o R en la columna del mes. Se reusa `JSZip` + el patrón de `exportarFormatoDocx`.
- **Rationale**: constitución IV: el formato no se rediseña.
- **Riesgo**: las filas repetidas («TERMOHIDROMETRO» ×2, «DATA LOGGER» ×2) se cruzan por orden. Si una actividad no encuentra su fila, se avisa en pantalla en vez de inventarla.

## 6. Capacitaciones y autoinspecciones ya registradas

- **Decision**: las actividades «Capacitación trimestral» y «Autoinspección anual» se enlazan con sus módulos (`modulo: 'capacitaciones' | 'inspecciones'`). Si hay un registro de ese módulo dentro del período, la ocurrencia cuenta como hecha.
- **Rationale**: no marcar dos veces lo mismo (constitución III).
