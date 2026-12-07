# Feature Specification: Calendario BPA

**Feature Branch**: `004-calendario-bpa`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "crea una seccion en el programa que se llame calendario y llena lo pendiente, ademas permite que se activen las notificaciones para estos avisos de estas fechas, tambien activa las notificaciones push"

Contexto: los POE, manuales y programas de cada droguería fijan tareas con fecha (diarias,
semanales, mensuales, trimestrales, semestrales, anuales, cada 2 años) que hoy no están en ninguna
parte de la app. El mapa de Open Medic ya está hecho a partir de sus 63 documentos cargados
(`Desktop/Claude Core/DataBase/OPEN MEDIC/calendario-BPA-OPENMEDIC.md`) y sirve de primera carga.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver qué toca hoy, esta semana y este mes (Priority: P1)

El director técnico abre la sección **Calendario** de la droguería elegida y ve las tareas
periódicas que le tocan: hoy, esta semana, este mes y lo vencido sin hacer. Cada tarea dice qué
hacer, quién, qué POE la manda y en qué registro queda la evidencia.

**Why this priority**: Es lo que el usuario pidió y lo que hoy no tiene en ninguna parte; sin esto
no hay avisos que mandar.

**Independent Test**: Con Open Medic elegida, abrir Calendario y comprobar que diciembre 2026
muestra, entre otras, la inspección mensual al personal (REG-020), el control del botiquín (REG-024),
la limpieza mensual de paredes y techos, y como pendientes del año el inventario general, la
evaluación de proveedores y los programas 2027.

**Acceptance Scenarios**:

1. **Given** Open Medic elegida y su calendario cargado, **When** abro Calendario, **Then** veo las
   tareas agrupadas en Vencido · Hoy · Esta semana · Este mes · Próximos meses, cada una con
   frecuencia, responsable, POE de origen y registro.
2. **Given** una droguería sin calendario cargado, **When** abro Calendario, **Then** veo un
   estado vacío que explica cómo cargarlo, sin tareas inventadas.
3. **Given** el calendario abierto, **When** cambio de droguería, **Then** se ven solo las tareas
   de la nueva.

---

### User Story 2 - Marcar hecho o reprogramar (Priority: P1)

Al terminar una tarea la marco **Hecha** (con la fecha) o **Reprogramada** (con la fecha nueva),
como la leyenda P / X / R de los programas. La tarea pasa a la siguiente fecha según su frecuencia.

**Why this priority**: Sin marcar, todo se vería vencido para siempre y los avisos no pararían.

**Independent Test**: Marcar hecha la inspección al personal de diciembre; desaparece de pendientes,
queda en el historial con su fecha y la siguiente aparece en enero 2027.

**Acceptance Scenarios**:

1. **Given** una tarea pendiente, **When** la marco hecha, **Then** sale de pendientes, queda
   registrada con fecha y quién, y aparece la siguiente ocurrencia.
2. **Given** una tarea pendiente, **When** la reprogramo a otra fecha, **Then** se muestra en la
   fecha nueva marcada como reprogramada, y los avisos usan la fecha nueva.
3. **Given** una tarea marcada por error, **When** deshago la marca, **Then** vuelve a pendiente.

---

### User Story 3 - Avisos push de las fechas del calendario (Priority: P1)

Las tareas del calendario entran a los avisos que ya tiene la app (Alertas y push al teléfono o a la
PC). Desde Calendario hay un botón visible para **activar los avisos en este equipo**; al tocarlo,
el navegador pide el permiso y llega una notificación de prueba.

**Why this priority**: Es la segunda mitad del pedido: que las fechas avisen solas.

**Independent Test**: En el teléfono y en la PC del usuario, activar avisos desde Calendario,
recibir la notificación de prueba, y al día siguiente a las 08:00 de Lima recibir el resumen con
las tareas del calendario que vencen ese día o en 7 días.

**Acceptance Scenarios**:

1. **Given** un equipo sin avisos activados, **When** toco «Activar avisos» en Calendario y acepto
   el permiso, **Then** llega una notificación de prueba y el botón queda como «Avisos activos».
2. **Given** avisos activos, **When** una tarea mensual o más larga está a 7 días o vence hoy,
   **Then** entra en el resumen push de las 08:00 de Lima, junto con los vencimientos que ya avisa
   la app.
3. **Given** el permiso de notificaciones bloqueado en el navegador, **When** toco «Activar
   avisos», **Then** la app dice cómo desbloquearlo, sin quedar colgada.
4. **Given** una tarea marcada hecha, **When** llega el siguiente resumen, **Then** ya no aparece.
5. **Given** que toco la notificación, **Then** se abre la app en Calendario (o en Alertas, si
   el aviso trae varios tipos).

---

### User Story 4 - Cargar y editar el calendario de una droguería (Priority: P2)

El calendario de cada droguería es una lista de actividades periódicas (qué, frecuencia, meses,
responsable, POE, registro). Open Medic llega ya cargada con lo que sale de sus POE. Para otras
droguerías se puede agregar, editar o quitar actividades a mano.

**Why this priority**: Open Medic sale cargada; las demás droguerías pueden esperar a una ronda
siguiente.

**Independent Test**: Agregar a Alma Bonita una actividad «Fumigación · semestral · marzo y
setiembre · REG-028» y verla en Calendario en esos meses.

**Acceptance Scenarios**:

1. **Given** una droguería, **When** agrego una actividad con frecuencia y meses, **Then**
   aparecen sus ocurrencias en el calendario.
2. **Given** una actividad, **When** cambio su frecuencia o sus meses, **Then** las ocurrencias
   futuras sin marcar se recalculan y las ya marcadas se conservan.

---

### User Story 5 - Programas anuales llenos (Priority: P3)

Los programas oficiales de la droguería (Open Medic: REG-028 saneamiento, REG-029 calibración,
REG-030 mantenimiento, REG-033 extintores, REG-034 autoinspecciones, REG-037 capacitación) se
pueden descargar llenos para el año: P en los meses programados, X en lo hecho, R en lo
reprogramado, sobre el formato original sin cambiarle el diseño.

**Why this priority**: Cierra el hallazgo de «programas 2026 en blanco» y deja listos los de 2027,
pero depende de las historias 1 y 2.

**Independent Test**: Descargar REG-028 de 2027 de Open Medic y ver P en los meses de la
fumigación semestral, con el resto del formato idéntico al original.

**Acceptance Scenarios**:

1. **Given** el calendario 2027 de Open Medic, **When** descargo el programa REG-028, **Then**
   el archivo es el formato original con P en los meses correctos.
2. **Given** tareas marcadas hechas o reprogramadas en 2026, **When** descargo el programa 2026,
   **Then** muestra X y R donde corresponde.

---

### Edge Cases

- **Tareas diarias y semanales** (temperatura 2 veces al día, limpieza de pisos, máx./mín. de los
  lunes): se muestran como lista del día y de la semana. No mandan un push cada día: van en **un
  resumen push cada lunes a las 08:00 de Lima** con lo de la semana.
- **Tarea por evento** (recepción, queja, retiro, personal nuevo): no tiene fecha; se muestra en una
  pestaña «Cuando ocurre» como guía, sin avisos.
- **Tareas «cada 2 meses» y «cada 2 años»**: se calculan desde la última vez hecha; si nunca se
  marcó, desde la fecha de inicio que se indique.
- **Mapeo térmico «invierno y verano»**: se programa en meses fijos (por defecto febrero y agosto,
  editable).
- **Equipo sin soporte de push** (iPhone sin app en pantalla de inicio, navegador sin Web Push): el
  botón dice por qué no se puede, como hoy en Alertas.
- **Tarea vencida hace meses**: se muestra una sola vez en Vencido, no una por cada mes atrasado.
- **Dos personas en dos equipos**: el calendario y sus marcas se ven iguales en ambos (sincronizado
  con la cuenta).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: La app MUST tener una sección **Calendario** en la navegación de la web y de la app
  móvil, por droguería elegida.
- **FR-002**: Cada droguería MUST tener una lista de **actividades periódicas** con: nombre,
  frecuencia (diaria, semanal con día, mensual, cada N meses, trimestral, semestral, anual, cada N
  años, por evento), meses o día en que tocan, responsable, POE de origen y registro de evidencia.
- **FR-003**: Open Medic MUST quedar cargada con las actividades que salen de sus documentos
  (`calendario-BPA-OPENMEDIC.md`), incluidas las anuales pendientes de 2026 y las de 2027.
- **FR-004**: Calendario MUST mostrar las ocurrencias agrupadas en Vencido · Hoy · Esta semana ·
  Este mes · Próximos meses, y una vista por mes del año.
- **FR-005**: Cada ocurrencia MUST poder marcarse Hecha (fecha y usuario) o Reprogramada (fecha
  nueva), y deshacerse.
- **FR-006**: Las ocurrencias de actividades mensuales o más largas MUST entrar en los avisos de la
  app (panel Alertas y push) con los mismos hitos que hoy: 7 días antes y el día que vence (o el
  primero en que se ve vencida), en el resumen diario de las 08:00 de Lima.
- **FR-007**: Calendario MUST tener a la vista el botón para activar los avisos en el equipo
  actual, con su estado (activos / apagados / no disponible y por qué), el mismo que ya existe en
  Alertas y en la app móvil.
- **FR-008**: Al activar, el equipo MUST recibir una notificación de prueba; si no llega, la
  activación no se da por hecha (comportamiento actual del Worker).
- **FR-009**: Tocar un aviso de calendario MUST abrir la app en Calendario.
- **FR-010**: Las actividades MUST poder agregarse, editarse y quitarse por droguería; cambiar una
  actividad conserva las marcas ya hechas.
- **FR-011**: La app MUST poder descargar los programas anuales llenos (P/X/R) sobre el archivo
  original del formato, sin rediseñarlo.
- **FR-013**: Las actividades diarias y semanales MUST ir en un resumen push cada lunes a las
  08:00 de Lima con lo de esa semana (no un push por día).
- **FR-012**: Todo MUST funcionar dentro del plan gratuito actual (Firebase Spark + el Worker de
  Cloudflare ya desplegado); sin servicios nuevos.

### Key Entities

- **Actividad periódica**: qué hay que hacer en una droguería y cada cuánto. Atributos: droguería,
  nombre, frecuencia, meses/día, responsable, POE, registro, fecha de inicio, si avisa o no.
- **Ocurrencia**: una fecha concreta de una actividad (p. ej. «Inspección al personal · dic 2026»).
  Estado: pendiente, hecha (fecha, quién), reprogramada (fecha nueva).
- **Aviso**: lo que ya existe (`alerts.js` → Worker); se le suma el tipo «calendario».

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Con Open Medic elegida, el usuario ve en menos de 10 segundos qué le toca hoy y qué
  está vencido, sin abrir ningún POE.
- **SC-002**: Las 40+ actividades con fecha del mapa de Open Medic están en el calendario, cada una
  con su POE y registro; ninguna inventada.
- **SC-003**: Activar avisos desde Calendario lleva un toque y una aceptación de permiso, y la
  notificación de prueba llega en menos de 1 minuto, en la PC del usuario y en su teléfono.
- **SC-004**: Una tarea marcada hecha no vuelve a avisarse.
- **SC-005**: Se ve completo y usable a 1920 px y a 375 px.

## Assumptions

- Los avisos push reusan lo que ya está construido y desplegado (`js/avisos.js`, `worker/avisos.js`,
  `sw.js`); el Worker no aprende reglas nuevas, solo recibe más ítems de la app.
- El permiso de notificaciones lo concede el usuario en cada equipo; la app no puede activarlo por
  él (los navegadores lo exigen dentro de un toque).
- Las marcas y actividades se guardan en la cuenta del usuario como el resto de los datos
  (Firestore), y sincronizan entre web y móvil.
- La vista móvil sigue la paridad con la web (spec 002).
- En esta ronda solo **Open Medic** sale cargada; Alma Bonita e Intelligence Technology empiezan
  vacías y se cargan a mano (historia 4) o en otra ronda.
- La historia 5 (programas REG-028…037 llenos) **entra en esta ronda**.

## Clarifications

### Session 2026-12-07

- Q: ¿Diarias y semanales mandan push? → A: Un resumen el lunes a las 08:00 con lo de la semana; las diarias solo en la app.
- Q: ¿Qué droguerías salen cargadas? → A: Solo Open Medic.
- Q: ¿Programas oficiales llenos en esta ronda? → A: Sí.
