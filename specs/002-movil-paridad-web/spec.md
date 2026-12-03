# Feature Specification: App móvil con las funciones de la web

**Feature Branch**: `feat/crear-diapositiva` (la spec no crea rama)

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "hay funciones que no están en la app móvil y deben estar, por ejemplo no visualizo retiro de mercado, etc, verifica e implementa"

## Comparación web ↔ móvil (hecha el 2026-12-02)

| Sección de la web | En el móvil hoy |
|---|---|
| Panorama | Sí |
| Documentos | Sí (consulta y ficha; abrir en Drive) |
| Documentos de inspección | Sí (pestaña «Expediente de inspección» dentro de Documentos) |
| Autoinspecciones · actas REGISTRO_004 | Sí (pestaña Acta) |
| Autoinspecciones · programa (programar, registrar resultado, ver pendientes/realizadas) | Parcial: solo «Iniciar acta» desde «Qué hacer ahora» y «Registrar resultado» al cerrar un acta |
| Capacitaciones | Parcial: solo el botón «Realizada» en «Qué hacer ahora» |
| Retiro de mercado | **No** |
| Información del almacén | **No** |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Retiro de mercado en el teléfono (Priority: P1)

La persona responsable, en el almacén o fuera de la oficina, abre el móvil y ve los simulacros y
retiros de la droguería activa: producto, lote, si es simulacro o retiro real, cuánto se recuperó
de lo distribuido y los archivos que ya se cargaron. Puede crear un simulacro nuevo o corregir uno
existente desde el teléfono, y lo que guarda aparece igual en la web.

**Why this priority**: es lo que el usuario nombró y hoy no existe en absoluto en el móvil.

**Independent Test**: con una droguería que tenga un simulacro, abrir «Retiro» en el móvil, ver la
ficha, crear un segundo simulacro con dos destinatarios, y comprobar en la web que está con los
mismos datos y los mismos diez documentos.

**Acceptance Scenarios**:

1. **Given** una droguería con simulacros, **When** abro Retiro, **Then** veo la lista ordenada por
   fecha de la carta del fabricante, con producto, lote, etiqueta Simulacro/Retiro real y
   «Recuperado X de Y».
2. **Given** un simulacro, **When** lo toco, **Then** veo sus datos (fabricante, carta, motivo,
   registro sanitario, recuperado), la lista de los documentos del expediente y los archivos
   cargados, que se abren en Drive.
3. **Given** la lista, **When** toco «Nuevo simulacro» y lleno producto, lote, fabricante, carta,
   motivo y al menos un destinatario (almacén o cliente, cantidad entregada y stock), **Then** se
   guarda y aparece en la lista y en la web.
4. **Given** un simulacro, **When** toco Editar y cambio el stock de un destinatario, **Then** el
   «Recuperado» se recalcula y coincide con la conciliación que imprime la web.
5. **Given** un expediente cargado a mano en la web (sin documentos generados), **When** lo abro,
   **Then** veo solo su fecha y sus archivos.
6. **Given** una droguería sin retiros, **When** abro Retiro, **Then** veo un mensaje vacío con el
   botón «Nuevo simulacro».

---

### User Story 2 - Capacitaciones (Priority: P2)

Ver el programa de capacitaciones de la droguería con su estado (pendiente, realizada, vencida),
marcar una como realizada, programar una nueva y editar una existente.

**Why this priority**: es trabajo de campo frecuente (se capacita en el almacén) y hoy solo se ve
si ya está vencida o próxima.

**Independent Test**: programar una capacitación en el móvil, marcarla realizada y verla así en la web.

**Acceptance Scenarios**:

1. **Given** capacitaciones cargadas, **When** abro Capacitaciones, **Then** veo filtros Todas /
   Pendientes / Realizadas / Vencidas con su número y cada fila con tema, fecha y estado.
2. **Given** una pendiente, **When** toco «Realizada», **Then** cambia de estado al instante y puedo deshacer.
3. **Given** la lista, **When** toco «Programar» y lleno tema y fecha, **Then** aparece en la lista y en la web.
4. **Given** una capacitación, **When** la abro, **Then** puedo editar sus campos o eliminarla (con deshacer).

---

### User Story 3 - Programa de autoinspecciones (Priority: P2)

Ver las autoinspecciones programadas de la droguería (pendientes y realizadas), con el acta
vinculada si la hay; programar una nueva; iniciar o seguir su acta; registrar el resultado.

**Why this priority**: hoy solo se llega a ellas cuando aparecen en «Qué hacer ahora».

**Independent Test**: programar una autoinspección en el móvil, iniciar su acta desde la lista y
registrar el resultado; verlo en la web.

**Acceptance Scenarios**:

1. **Given** autoinspecciones programadas, **When** abro la pestaña Acta, **Then** veo además de las
   actas el programa con filtros Pendientes / Realizadas, ordenado por fecha programada.
2. **Given** una pendiente sin acta, **When** toco «Iniciar acta», **Then** abre el alta de acta
   vinculada a ella (el flujo que ya existe).
3. **Given** la lista, **When** toco «Programar» y lleno área y fecha, **Then** aparece en el programa.
4. **Given** una realizada, **When** la abro, **Then** veo la fecha real, el resultado y el acta vinculada.

---

### User Story 4 - Información del almacén (Priority: P3)

Ver y corregir la ficha de la droguería (empresa, registro DIGEMID, almacén) desde el teléfono,
con las mismas validaciones que la web (razón social obligatoria, RUC de 11 dígitos).

**Why this priority**: se usa poco en campo, pero los datos aparecen en las actas y conviene poder
consultarlos (dirección, DT, N° de registro) durante una inspección.

**Independent Test**: cambiar el horario en el móvil y verlo en Información del almacén de la web.

**Acceptance Scenarios**:

1. **Given** una droguería, **When** abro Información del almacén, **Then** veo los mismos campos que la web, agrupados en Empresa, Registro DIGEMID y Almacén.
2. **Given** el formulario, **When** dejo la razón social vacía o pongo un RUC de 10 dígitos y guardo, **Then** se marca el campo con su error y no se guarda.
3. **Given** datos válidos, **When** guardo, **Then** se ve «Información del almacén guardada» y el nombre de la droguería en la cabecera se actualiza.

---

### Edge Cases

- Sin señal: crear o editar guarda en la caché y se envía al volver, como el acta hoy.
- Registro borrado desde la web mientras está abierto en el móvil: aviso «ya no está» y volver.
- Simulacro con decenas de destinatarios: el formulario sigue siendo usable a 375 px (cada destinatario en su tarjeta, sin tabla ancha).
- Archivo sin enlace de Drive: se muestra el nombre sin botón para abrir.
- Cambio de droguería con una pantalla de las nuevas abierta: la pantalla muestra la nueva droguería.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El móvil MUST dar acceso a Retiro, Capacitaciones e Información del almacén desde la navegación inferior, alcanzable con el pulgar a 375 px.
- **FR-002**: El móvil MUST listar, mostrar, crear y editar simulacros de retiro con los mismos campos que el formulario de la web (producto, lote, registro sanitario, fabricante, N° y fecha de carta, motivo, lema, simulacro sí/no, cantidad distribuida, destinatarios con tipo, nombre, dirección, entregada y stock).
- **FR-003**: Las cifras derivadas del retiro (recuperado, consumido, numeración de documentos) MUST salir de las mismas reglas que usa la web; el móvil no las recalcula con reglas propias (Constitución III).
- **FR-004**: La ficha del retiro MUST listar los documentos del expediente por nombre y los archivos cargados, abriendo cada archivo en Drive.
- **FR-005**: El móvil MUST listar capacitaciones con su estado y filtros, marcar realizada con deshacer, crear, editar y eliminar con deshacer.
- **FR-006**: El móvil MUST listar el programa de autoinspecciones con filtros pendientes/realizadas, programar, editar, e iniciar/seguir el acta vinculada.
- **FR-007**: El móvil MUST mostrar y editar la información del almacén con las validaciones de la web.
- **FR-008**: Todo lo guardado en el móvil MUST verse igual en la web y viceversa (mismos registros, sin copia aparte).
- **FR-009**: Ninguna acción espera al servidor: la pantalla cambia al instante y la escritura va a la caché.
- **FR-010**: Quedan en la web, con un enlace «Abrir en la web» donde aplique: imprimir documentos, cargar archivos a Drive, «Cargar expediente» de retiro, conectar con LogisticS, eliminar retiros, alta/baja de droguerías.

### Key Entities

- **Retiro**: producto, lote, fabricante, carta (N°, fecha), motivo, registro sanitario, simulacro sí/no, destinatarios, archivos cargados; manual = expediente subido sin documentos generados.
- **Destinatario**: tipo (almacén/cliente), nombre, dirección, cantidad entregada, stock recuperado.
- **Capacitación**: tema, fecha programada, estado, datos de realización.
- **Autoinspección**: área, fecha programada, fecha real, resultado, acta vinculada.
- **Droguería**: ficha de empresa, registro DIGEMID y almacén.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Las 7 secciones de la web tienen su equivalente en el móvil (hoy 4 de 7, dos parciales).
- **SC-002**: Crear un simulacro con 2 destinatarios desde el teléfono toma menos de 3 minutos.
- **SC-003**: Un simulacro creado en el móvil imprime en la web los mismos documentos y cifras que uno creado en la web con los mismos datos (0 diferencias).
- **SC-004**: A 375 px no hay contenido cortado, tapado ni scroll horizontal en ninguna pantalla nueva.
- **SC-005**: Las pruebas actuales (`npm run check` del móvil y la regresión de la web) siguen pasando.

## Assumptions

- La navegación inferior pasa a 5 destinos: Panorama, Acta (actas + programa de autoinspecciones), Documentos, Retiro y «Más» (Capacitaciones, Información del almacén). Cinco es el máximo cómodo a 375 px.
- Imprimir y cargar archivos se quedan en la web: requieren la ventana de impresión y el acceso a Drive de escritorio. El móvil enlaza a la web para eso.
- Eliminar un retiro queda en la web (borra un expediente de diez documentos; en el teléfono es fácil tocarlo sin querer).
- Mismo diseño que las pantallas actuales del móvil (tarjetas, hojas inferiores, píldoras de estado); no se hace boceto aparte porque reutiliza los componentes ya aprobados.
