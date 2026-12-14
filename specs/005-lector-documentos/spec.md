# Feature Specification: Lector de documentos estilo Kindle

**Feature Branch**: `005-lector-documentos` (la spec no crea rama)

**Created**: 2026-12-13

**Status**: Draft (aclarada)

**Input**: User description: "incorporar un lector de documentos como si fuera un Kindle, adaptalo tambien a la version celular, recuerda que toda escritura ahora es en rust"

## Alcance de hoy

Hoy, al tocar un archivo (documento vigente, anexo, versión anterior, registro, documento de
inspección, material de capacitación), BPA Plus abre un diálogo con la vista previa de Google
Drive (`drive.previewStored`, un `iframe` de `drive.google.com/.../preview`) y un botón
«Descargar». Esa vista no se puede leer sin conexión, no recuerda dónde quedé, no deja cambiar la
letra ni el fondo y en el celular obliga a hacer zoom con los dedos.

El lector reemplaza esa vista previa en web y móvil. Por la spec 003, la lógica nueva va en el
núcleo de Rust (WebAssembly); la interfaz sigue en la web (`js/`) y en el móvil (`movil-app/`).

## Clarifications

### Session 2026-12-13

- Q: ¿Excel (.xlsx) y PowerPoint (.pptx) entran al lector o siguen con la vista de Drive? → A: Entran al lector: Excel como tabla por hoja; PowerPoint, una diapositiva por página.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Leer un POE cómodo, página por página (Priority: P1)

La responsable abre un POE desde Documentos. En vez de la vista de Drive se abre el lector a
pantalla completa: el texto se acomoda al ancho, en páginas, con márgenes y letra legibles. Pasa
de página con las flechas del teclado, con clic en los bordes, o deslizando en el celular. Abajo
ve «Página 4 de 18 · 22 %» y una barra para saltar a cualquier punto.

**Why this priority**: es el lector en sí; sin esto no hay función.

**Independent Test**: abrir un POE en .docx y uno en .pdf desde Documentos, en PC (1920 px) y a
375 px; recorrer todas las páginas con teclado, clic en bordes y deslizamiento; la numeración y el
porcentaje cuadran y no se corta ni se repite texto entre páginas.

**Acceptance Scenarios**:

1. **Given** un documento .docx guardado, **When** lo abro, **Then** veo su texto repartido en
   páginas que caben en la pantalla, sin barra de desplazamiento.
2. **Given** el lector abierto, **When** pulso → / ← o toco el borde derecho / izquierdo, **Then**
   avanza / retrocede una página.
3. **Given** el celular, **When** deslizo a la izquierda, **Then** pasa a la página siguiente.
4. **Given** un PDF, **When** lo abro, **Then** veo cada página del PDF ajustada a la pantalla y
   paso entre ellas igual que en un .docx.

---

### User Story 2 - Ajustar la lectura a mi gusto (Priority: P1)

Desde un menú «Aa» cambia tamaño de letra (5 pasos), tipo de letra (con serifa / sin serifa),
interlineado y fondo (claro, sepia, oscuro). Al cambiar la letra, las páginas se rearman y sigue
en el mismo párrafo. La elección queda guardada para todos los documentos.

**Why this priority**: es lo que distingue un lector tipo Kindle de una vista previa.

**Independent Test**: con un POE abierto en la página 5, subir la letra dos pasos y pasar a
oscuro; el párrafo que estaba arriba sigue visible; cerrar y abrir otro documento conserva letra
y fondo.

**Acceptance Scenarios**:

1. **Given** estoy en un párrafo, **When** cambio el tamaño de letra, **Then** el total de páginas
   cambia y sigo viendo ese párrafo.
2. **Given** elijo fondo sepia, **When** abro otro documento mañana, **Then** se abre en sepia.

---

### User Story 3 - Volver donde quedé, en la PC o en el celular (Priority: P2)

Al cerrar un documento se guarda la posición. Al abrirlo de nuevo, en la PC o en el celular, sigue
desde ahí. En la ficha del documento se ve «Leído 40 %».

**Why this priority**: es útil para POE largos y manuales, pero el lector sirve sin esto.

**Independent Test**: leer hasta el 40 % en la PC, abrir el mismo documento en el celular (misma
cuenta) y comprobar que abre en ese punto.

**Acceptance Scenarios**:

1. **Given** cerré un documento al 40 %, **When** lo abro en otro dispositivo, **Then** abre en el
   mismo párrafo aunque la letra y el ancho sean distintos.
2. **Given** se sube una versión nueva del documento, **When** lo abro, **Then** empieza desde el
   principio (la posición era de la versión anterior).

---

### User Story 4 - Buscar, índice y marcadores (Priority: P2)

Un panel lateral (en el celular, una hoja que sube desde abajo) tiene tres pestañas: **Índice**
(los títulos del documento), **Buscar** (cada coincidencia con su frase y su página) y
**Marcadores** (los que puse con el botón de marcador, con nota opcional). Tocar cualquiera salta
a esa página.

**Why this priority**: acelera encontrar un punto concreto en una inspección, pero es un extra.

**Independent Test**: buscar «temperatura» en un POE, saltar a la tercera coincidencia y verla
resaltada; poner un marcador, cerrar, reabrir y encontrarlo en Marcadores.

**Acceptance Scenarios**:

1. **Given** un .docx con títulos, **When** abro Índice, **Then** veo los títulos y al tocar uno voy
   a su página.
2. **Given** busco una palabra sin tildes, **When** el documento la tiene con tildes, **Then**
   aparece igual («recepcion» encuentra «recepción»).
3. **Given** un PDF escaneado sin texto, **When** abro Buscar, **Then** dice «Este PDF no tiene
   texto para buscar» en vez de mostrar cero resultados sin explicación.

---

### User Story 5 - Leer sin conexión (Priority: P3)

Los documentos que ya abrí una vez se pueden volver a abrir sin internet (por ejemplo en el
almacén). El lector muestra un ícono de «disponible sin conexión» en los que tiene guardados.

**Why this priority**: la app ya funciona sin conexión para los datos; los archivos no. Útil, pero
depende del espacio del teléfono.

**Independent Test**: abrir un POE con red, cortar la red, cerrar y volver a abrirlo.

**Acceptance Scenarios**:

1. **Given** abrí un documento con conexión, **When** lo abro sin conexión, **Then** se lee igual.
2. **Given** nunca lo abrí, **When** lo abro sin conexión, **Then** dice «Necesitas conexión para
   abrirlo la primera vez».

### Edge Cases

- **Excel (.xlsx) y PowerPoint (.pptx)**: no son texto corrido. Excel se muestra como tabla por
  hoja (cada hoja es un capítulo del índice; columnas anchas se desplazan a lo ancho, con la fila
  de encabezado fija). PowerPoint, una diapositiva por página, ajustada a la pantalla.
- **Hojas de Excel enormes** (miles de filas): se paginan por filas; la búsqueda llega a todas.
- **Tablas anchas en un .docx** (p. ej. un registro de temperatura): no se parten en columnas; se
  desplazan a lo ancho dentro de la página.
- **Imágenes** del documento: se ajustan al ancho de la página, nunca se cortan entre dos páginas.
- **Archivo dañado o formato no soportado**: mensaje claro y botón «Descargar» para abrirlo fuera.
- **Documento muy largo** (manual de 200 páginas): abre en menos de 3 s y muestra el avance mientras
  arma las páginas.
- **Girar el celular**: las páginas se rearman y sigue en el mismo párrafo.
- **Cambio de archivo** (nueva versión): la posición y los marcadores de la versión anterior no se
  mezclan con la nueva.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Todo punto de la app que hoy abre la vista previa de Drive (documento vigente,
  anexos, versiones anteriores, registros, documentos de inspección, materiales de capacitación)
  MUST abrir el lector, en web y móvil.
- **FR-002**: El lector MUST mostrar .docx como texto reacomodable en páginas; .pdf y .pptx como
  páginas fijas (una por página o diapositiva) ajustadas a la pantalla; y .xlsx como tablas por
  hoja, paginadas por filas. Índice, búsqueda, marcadores y posición funcionan en los cuatro.
- **FR-003**: El lector MUST pasar página con ← / →, AvPág / RePág, espacio, clic o toque en los
  bordes, y deslizamiento horizontal en pantallas táctiles.
- **FR-004**: El lector MUST mostrar página actual, total, porcentaje y una barra para saltar.
- **FR-005**: El usuario MUST poder cambiar tamaño de letra (5 pasos), tipo de letra (serifa / sin
  serifa), interlineado (3 pasos) y fondo (claro, sepia, oscuro); las preferencias se guardan en la
  cuenta y aplican a todos los documentos.
- **FR-006**: Al cambiar letra, interlineado, ancho de ventana u orientación, el lector MUST
  rearmar las páginas y mantener visible el mismo punto del texto.
- **FR-007**: El sistema MUST guardar la posición de lectura por documento y por versión de
  archivo, en la cuenta (sincronizada entre PC y celular), expresada como punto del texto y no
  como número de página.
- **FR-008**: El lector MUST ofrecer índice (títulos del documento; en PDF, su índice si lo trae),
  búsqueda sin distinguir mayúsculas ni tildes con resaltado, y marcadores con nota opcional.
- **FR-009**: El sistema MUST guardar en el dispositivo los archivos ya abiertos para leerlos sin
  conexión, con un límite de espacio y descartando primero los menos recientes.
- **FR-010**: El lector MUST conservar el botón «Descargar» y un botón «Cerrar» siempre visibles
  (y Esc en la PC).
- **FR-011**: La lógica nueva (partir el texto en bloques, paginar, ubicar la posición, buscar
  normalizando tildes, armar el índice, calcular porcentaje) MUST escribirse en el núcleo de Rust,
  con sus casos de prueba, según la spec 003. La interfaz queda en la web y en el móvil React.
- **FR-012**: A 375 px, toda la interfaz del lector (barra superior, menú «Aa», panel de índice /
  búsqueda / marcadores, barra inferior) MUST caber sin cortes ni controles tapados.
- **FR-013**: El lector MUST respetar la paleta propia de BPA Plus en sus controles; los fondos de
  lectura (claro, sepia, oscuro) son los únicos colores fuera de la paleta.

### Key Entities

- **Preferencias de lectura**: tamaño de letra, tipo, interlineado, fondo. Una por cuenta.
- **Progreso de lectura**: documento, versión del archivo (driveId), posición en el texto,
  porcentaje, fecha. Uno por archivo.
- **Marcador**: documento, versión del archivo, posición, fragmento de texto, nota opcional, fecha.
- **Copia sin conexión**: archivo guardado en el dispositivo, fecha del último uso, tamaño. Solo
  local, no va a la cuenta.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un POE de 20 páginas abre y muestra su primera página en menos de 2 s con conexión y
  en menos de 1 s si ya está guardado en el dispositivo.
- **SC-002**: Pasar de página responde en menos de 100 ms en PC y celular.
- **SC-003**: Tras cambiar la letra o girar el celular, el párrafo que se leía sigue en pantalla en
  el 100 % de los casos de prueba.
- **SC-004**: La posición guardada en la PC se recupera en el celular en el mismo párrafo.
- **SC-005**: Ningún documento de la regresión (`bpa-plus-test`) pierde texto ni lo repite al
  paginar (comparado con el texto completo del archivo).
- **SC-006**: `node regression.js` sigue imprimiendo `OK` y los casos del núcleo de Rust pasan.

## Assumptions

- Los archivos siguen en Google Drive del usuario; el lector los baja con la sesión de Drive que ya
  usa la app (`downloadBinary`). No se agrega almacenamiento en la nube (constitución I).
- Progreso, marcadores y preferencias van a Firestore en un store nuevo bajo `users/{uid}`.
- Se reutilizan las librerías que la app ya carga (pdf.js, mammoth, SheetJS y JSZip) para abrir
  PDF, .docx y .xlsx; Rust recibe el texto y la estructura, y hace la paginación, búsqueda, índice
  y posición.
- La app no tiene hoy con qué dibujar un .pptx. El plan compara 2 o 3 formas (leer el XML de cada
  diapositiva en Rust, o un proyecto que ya lo resuelva); si hace falta una dependencia nueva, se
  pregunta antes.
- La primera versión no tiene subrayados de colores ni diccionario.
- La impresión y la descarga no cambian.
