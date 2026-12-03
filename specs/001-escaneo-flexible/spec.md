# Feature Specification: Escaneo de documentos flexible

**Feature Branch**: `feat/crear-diapositiva` (sin rama propia: el runner que se reusa vive en esta rama)

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "El escaneo de documentos no debe ser rígido. Si tenemos internet puede usar el plan de Claude para clasificar; sin internet usa los criterios establecidos pero con mayor flexibilidad. El botón de escaneo debe estar en la sección Documentos."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Escanear desde Documentos (Priority: P1)

La persona está en la sección Documentos de una droguería y quiere cargar la carpeta BPA de su
cliente. Encuentra el botón «Escanear documentos» en la cabecera de esa sección, junto a
«Criterios» y «Nuevo», sin tener que abrir el menú de la cuenta.

**Why this priority**: Es el punto de entrada de todo lo demás y hoy está escondido en un menú que
no tiene relación con documentos.

**Independent Test**: Abrir Documentos a 1920 px y a 375 px, pulsar «Escanear documentos» y ver que
se abre el panel de escaneo.

**Acceptance Scenarios**:

1. **Given** la sección Documentos abierta, **When** la persona pulsa «Escanear documentos», **Then** se abre el panel de escaneo de la droguería activa.
2. **Given** un celular de 375 px, **When** se abre Documentos, **Then** el botón se ve entero y se puede pulsar sin tapar «Nuevo» ni «Criterios».
3. **Given** el menú de la cuenta, **When** se abre, **Then** ya no ofrece el escaneo (vive en Documentos); la paleta de comandos y el aviso «Droguería creada» lo siguen ofreciendo.

---

### User Story 2 - Clasificación con el plan de Claude (Priority: P1)

Con la PC conectada a internet y el runner de BPA Plus abierto (el mismo que usa «Crear
diapositiva»), la persona escanea una carpeta con documentos de nombres y códigos no estándar
(«procedimiento recepcion v3.docx», «pg alm 02 programa de limpieza.pdf», «Kardex 2025.xlsx»).
Claude, con la suscripción de la persona, lee cada documento y propone código, nombre,
categoría (uno de los criterios de clasificación de la droguería), área y versión.

**Why this priority**: Es el cambio de fondo que pidió el usuario: que el escaneo entienda
documentos reales en vez de exigir que se llamen de una forma fija.

**Independent Test**: Con el runner abierto, escanear una carpeta de prueba con 10 documentos de
nombres irregulares y comparar lo propuesto con lo que una persona pondría a mano.

**Acceptance Scenarios**:

1. **Given** el runner abierto y con internet, **When** se escanea un lote, **Then** cada documento llega a la revisión con código, nombre, categoría, área y versión propuestos por Claude, y la ficha dice «clasificado por Claude».
2. **Given** un documento cuyo código está escrito en el texto pero no en el nombre del archivo, **When** Claude lo clasifica, **Then** el código propuesto es el del texto.
3. **Given** un documento sin código escrito en ningún lado, **When** Claude lo clasifica, **Then** Claude no inventa uno; la ficha queda para revisar con el motivo.
4. **Given** un documento que Claude clasifica con dudas, **When** llega a la revisión, **Then** aparece abierto en «Revisar» con la duda escrita; los demás aparecen como listos.
5. **Given** el escaneo en curso, **When** la persona mira el panel, **Then** ve el avance (n de N) y que se está clasificando con Claude.

---

### User Story 3 - Reglas locales más flexibles sin conexión (Priority: P2)

Sin internet, o sin el runner abierto (otra PC, el runner cerrado), el escaneo sigue
funcionando con las reglas de la app, pero entiende más variantes que hoy: códigos en minúsculas
o separados por espacios, sinónimos de tipo («procedimiento» → POE, «planilla» → Formato,
«guía» → Instructivo), las siglas y criterios propios de la droguería, y el nombre de la carpeta
como pista de categoría («Formatos/limpieza.docx» → Formato).

**Why this priority**: Es el respaldo; el escaneo no puede depender de que el runner esté abierto.

**Independent Test**: Con el runner cerrado, escanear la misma carpeta de prueba y verificar que
documentos que hoy quedan como «Otro» o «sin código» ahora salen clasificados.

**Acceptance Scenarios**:

1. **Given** el runner cerrado, **When** se escanea, **Then** el panel avisa una vez que se usan las reglas locales y el escaneo sigue sin errores.
2. **Given** un archivo «poe 12 recepcion.pdf», **When** se analiza con reglas locales, **Then** el código propuesto es POE-012.
3. **Given** una droguería con la sigla PG definida como «Programa», **When** se analiza «pg alm 02 limpieza.pdf», **Then** el código es PG-ALM-002 y la categoría Programa.
4. **Given** un archivo dentro de una carpeta «Formatos», **When** su nombre no dice el tipo, **Then** la categoría propuesta es Formato.
5. **Given** cualquier documento analizado con reglas locales, **When** llega a la revisión, **Then** su ficha dice «clasificado por reglas locales».
6. **Given** textos como «COVID-19», «DS-014-2011» o «Manual de usuario 2019», **When** se analizan, **Then** siguen sin dar código (la flexibilidad no los convierte en códigos).

---

### User Story 4 - Documentos sin código no frenan el lote (Priority: P2)

Hoy, si una sola ficha no tiene código, «Guardar en Documentos» no guarda nada hasta que se
escriba. Ahora, cuando ni Claude ni las reglas encuentran un código, la app propone el siguiente
código libre con las siglas de la droguería según la categoría y el área del documento (p. ej.
POE-ALM-014 si ya existen hasta el 013), marcado «código asignado» para que la persona lo
confirme o lo cambie.

**Why this priority**: Afloja la regla más rígida del escaneo hoy sin perder que cada documento
tenga un código único.

**Independent Test**: Escanear un lote con un documento sin código y guardar el lote completo sin
escribir nada a mano.

**Acceptance Scenarios**:

1. **Given** un POE del área Almacén sin código y una droguería con POE-ALM-001 a POE-ALM-013, **When** se analiza, **Then** la ficha propone POE-ALM-014 con la marca «código asignado».
2. **Given** dos documentos sin código de la misma categoría y área en el mismo lote, **When** se analizan, **Then** reciben códigos libres distintos y consecutivos.
3. **Given** una ficha con «código asignado», **When** la persona pulsa guardar sin tocarla, **Then** el lote se guarda; la ficha aparece en «Revisar» para que la vea, pero no bloquea.
4. **Given** una ficha con «código asignado», **When** la persona escribe otro código, **Then** se guarda el que escribió.

---

### Edge Cases

- El runner se cierra o pierde internet a mitad del lote: los documentos que faltan se clasifican con reglas locales y cada ficha dice cuál se usó.
- Claude tarda o no responde: pasado un tiempo razonable por tanda, esa tanda cae a reglas locales; el escaneo nunca se queda colgado.
- Se agotó el límite de uso de la suscripción: igual que sin conexión, con un aviso que lo diga.
- Claude propone una categoría que no está entre los criterios de la droguería: antes de la revisión se ofrece como criterio nuevo (junto a las siglas nuevas, en el mismo paso); si la persona lo acepta, se suma a los criterios de la droguería; si no, el documento va a «Otros».
- Una categoría sin sigla conocida y sin código (p. ej. «Programa» sin sigla definida): el código libre usa la sigla que proponga Claude o, sin Claude, las primeras letras de la categoría, y la sigla pasa por el paso de siglas nuevas.
- Claude propone un código que no está escrito en el nombre del archivo ni en el texto: se descarta.
- Dos documentos del lote reciben el mismo código: se mantiene la validación actual (cada documento lleva el suyo, salvo los formatos llenados).
- PDF escaneado sin texto (solo imagen): Claude trabaja con el nombre del archivo y la carpeta; si no alcanza, la ficha queda para revisar.
- BPA Plus abierto desde otra PC o desde el celular: no alcanza el runner, usa reglas locales.
- Archivos que no son PDF, Word ni Excel (.doc antiguo): se siguen identificando por el nombre.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: La sección Documentos MUST tener un botón «Escanear documentos» en su cabecera que abra el panel de escaneo actual.
- **FR-002**: El menú de la cuenta MUST dejar de ofrecer el escaneo; la paleta de comandos y el aviso «Droguería creada» MUST seguir ofreciéndolo.
- **FR-003**: Al iniciar un escaneo, el sistema MUST comprobar si la clasificación con Claude está disponible (runner de esta PC abierto y con internet) y decirlo en el panel antes de analizar.
- **FR-004**: Con Claude disponible, el sistema MUST pedirle a Claude, con la suscripción de la persona y nunca con una clave de API de pago por uso, código, nombre, categoría, área, versión y una duda opcional por documento.
- **FR-005**: Claude MUST recibir como contexto los criterios de clasificación y las siglas de la droguería activa, y MUST elegir la categoría entre esos criterios.
- **FR-006**: El sistema MUST descartar todo código propuesto por Claude que no aparezca escrito en el nombre del archivo, la carpeta o el texto del documento.
- **FR-007**: La clasificación con Claude MUST hacerse por tandas (no una llamada por documento) y en un solo trabajo a la vez, para no gastar de más el límite de la suscripción.
- **FR-008**: Si Claude no está disponible, falla o no responde a tiempo, el sistema MUST clasificar con reglas locales sin mostrar errores al usuario más allá de un aviso.
- **FR-009**: Las reglas locales MUST aceptar códigos en minúsculas y separados por espacios cuando sus siglas son conocidas (de la app o de la droguería).
- **FR-010**: Las reglas locales MUST reconocer sinónimos de tipo (procedimiento, planilla, guía, programa, plan, política, entre otros) y los criterios propios de la droguería.
- **FR-011**: Las reglas locales MUST usar el nombre de la carpeta como pista de categoría cuando el nombre y el texto no la dicen.
- **FR-012**: Las reglas locales MUST seguir sin convertir en código textos como «COVID-19», «DS-014-2011» o un año suelto.
- **FR-013**: Cada ficha de la revisión MUST decir si la clasificó Claude o las reglas locales.
- **FR-014**: Las fichas que Claude marque con duda, o con «código asignado», MUST aparecer abiertas en «Revisar» con el motivo; las demás, en «Listos para guardar».
- **FR-015**: El panel MUST mostrar el avance del análisis (n de N) durante todo el escaneo.
- **FR-016**: Cuando no se encuentra código, el sistema MUST proponer el siguiente código libre con las siglas de la categoría y el área (sin chocar con los documentos guardados ni con el resto del lote), marcado «código asignado».
- **FR-017**: Una ficha con «código asignado» MUST poder guardarse sin cambios; aparece en «Revisar» pero no bloquea el guardado del lote.
- **FR-018**: Cuando Claude propone una categoría fuera de los criterios de la droguería, el sistema MUST ofrecerla como criterio nuevo antes de la revisión; si se acepta, se suma a los criterios; si no, el documento va a «Otros».

### Key Entities

- **Documento escaneado (borrador)**: archivo leído más lo propuesto (código, nombre, categoría, área, versión) y de dónde salió cada dato (Claude o reglas locales, nombre o texto). No se guarda hasta que la persona lo confirma en la revisión.
- **Criterios de clasificación de la droguería**: lista de categorías que ordena la sección Documentos; ya existe y se edita en «Criterios».
- **Siglas de la droguería**: qué significa cada sigla de los códigos (categoría o área); ya existe.
- **Runner de la PC**: servicio local que ya usa la suscripción de Claude Code para «Crear diapositiva»; esta función le suma la clasificación.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Desde Documentos, la persona llega al panel de escaneo en un clic, en PC (≈1920 px) y en celular (375 px).
- **SC-002**: En una carpeta de prueba de 20 documentos con nombres irregulares, con Claude al menos 18 salen con la categoría correcta sin tocarlos.
- **SC-003**: En la misma carpeta, con reglas locales, la cantidad de fichas en «Revisar» baja al menos a la mitad respecto de hoy.
- **SC-004**: Un lote de 50 documentos queda clasificado con Claude en menos de 3 minutos.
- **SC-005**: Con el runner cerrado, el escaneo de 50 documentos tarda lo mismo que hoy (no espera a Claude más de unos segundos antes de caer a reglas locales).
- **SC-006**: Todo código guardado o está escrito en el archivo, su nombre o su carpeta, o lleva la marca «código asignado»; ninguno repite el de otro documento de la droguería.
- **SC-007**: Un lote con documentos sin código se guarda completo sin escribir nada a mano.

## Clarifications

### Session 2026-12-02

- Q: Documento sin código → A: la app propone el siguiente código libre con las siglas de la droguería, marcado «código asignado»; no bloquea el guardado.
- Q: Categoría fuera de los criterios → A: se propone como criterio nuevo antes de la revisión; si no se acepta, va a «Otros».

## Assumptions

- «Con internet» en la práctica es «con el runner de esta PC abierto»: el navegador no puede usar la suscripción de Claude por sí solo. Desde otra PC o desde el celular el escaneo usa reglas locales.
- La app móvil no escanea documentos; el cambio es solo de la web.
- El texto de los documentos sale de la PC hacia Claude con la cuenta de la persona; es lo que ella pidió al elegir su plan de Claude.
- Claude recibe un extracto de cada documento (el comienzo, donde van código, título, área y versión), no el documento entero.
- El modelo local del navegador (Gemini Nano), cuando existe, sigue sumando a las reglas locales sin conexión.
- Cambiar criterios o siglas no reescribe documentos ya guardados: afecta a los próximos escaneos (como hoy).
- No hay cambios de costo: no se usa la API de Anthropic ni servicios pagos nuevos (Principio I de la constitución).
