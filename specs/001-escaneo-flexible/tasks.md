# Tasks: Escaneo de documentos flexible

**Input**: `specs/001-escaneo-flexible/` (plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md)

**Tests**: la constitución (VI) exige la regresión; se suman asserts a `../bpa-plus-test/regression.js`.

**Ojo**: otra sesión edita el cronograma en `js/drive.js`, `worker/index.js` y `styles.css` en
este checkout. Solo ediciones puntuales; nunca reescribir esos archivos.

## Phase 1: Setup

- [X] T001 Con la sesión del CLI renovada (`claude setup-token` o `claude auth login`, lo hace el usuario), correr una clasificación de prueba con los argumentos de research.md §2 y anotar en `specs/001-escaneo-flexible/research.md` en qué campo del JSON llega la salida estructurada

## Phase 2: Foundational

- [X] T002 En `js/drive.js`, `analizarArchivo(file, siglas, opts)`: guardar el extracto (data-model.md Borrador._texto), marcar data-model.md Borrador._via = `reglas`, y con `opts.sinIA` no llamar a `aiComplete` (Claude lo reemplaza)
- [X] T003 En `js/drive.js`, `revisionPendiente` y `procedencia`: mostrar la vía (data-model.md Borrador._via), la duda (data-model.md Borrador._duda) y el código asignado (data-model.md Borrador._asignado); un código asignado va a «Revisar» sin bloquear el guardado

## Phase 3: User Story 1 - Escanear desde Documentos (P1) 🎯 MVP

**Goal**: el escaneo se abre desde la cabecera de Documentos.
**Independent Test**: Documentos a 1920 y 375 px → «Escanear documentos» abre el panel.

- [X] T004 [P] [US1] En `js/views.js`: botón «Escanear documentos» (`data-action="escanear"`) en `listaDocumentos`, entre Criterios y Nuevo; en `bind`, `escanear` → `global.BPAPLUS.app.driveImport()`; el aviso «Droguería creada» usa la etiqueta «Escanear documentos»
- [X] T005 [P] [US1] En `js/app.js`: quitar el escaneo de `toolOptions` y renombrar la entrada de la paleta a «Escanear documentos»
- [X] T006 [US1] En `styles.css` (solo si hace falta): que la cabecera de Documentos entre a 375 px sin tapar botones — no hizo falta: a 375 px «Nuevo» baja a una segunda línea, sin desborde
- [X] T007 [US1] En `../bpa-plus-test/regression.js`: el menú de la cuenta ya no ofrece el escaneo; Documentos tiene el botón y abre `#im_local`; el aviso de droguería creada busca «Escanear documentos»

## Phase 4: User Story 2 - Clasificación con el plan de Claude (P1)

**Goal**: con el runner abierto, Claude clasifica el lote por tandas.
**Independent Test**: runner abierto, escanear 10 documentos irregulares → fichas «clasificado por Claude».

- [X] T008 [US2] En `runner/diapositivas.mjs`: `GET /salud` y `POST /clasificar` según `contracts/runner-clasificar.md`; cola propia (no la de diapositivas); `claude` con los argumentos de research.md §2, entorno sin `ANTHROPIC_API_KEY`/`ANTHROPIC_AUTH_TOKEN`, carpeta de trabajo vacía; máximo 15 documentos y 1.200 caracteres por texto; tope de 120 s; errores 400/503/504; actualizar el comentario de cabecera
- [X] T009 [US2] En `js/drive.js`: `claudeDisponible()` (`GET /salud` a `BPAPLUS_CONFIG.runnerUrl`, 1,5 s) y una línea en `importPanel` que diga si clasifica Claude o las reglas locales (FR-003)
- [X] T010 [US2] En `js/drive.js`: `clasificarConClaude(drafts, dg, avance)` por tandas de 15; tomar lo que diga Claude con las validaciones de data-model.md (Borrador.codigo solo si está escrito en nombre, carpeta o texto; data-model.md Borrador._duda; data-model.md Borrador._sigla; data-model.md Borrador._criterioNuevo); data-model.md Borrador._via = `claude`; una tanda que falla sigue por reglas locales y se avisa una vez
- [X] T011 [US2] En `js/drive.js`, `importPanel` → «Agregar seleccionados»: analizar (con `sinIA` si hay Claude), clasificar con Claude, mostrar el avance «n/N» de cada paso (FR-015) y seguir a siglas/criterios y revisión
- [X] T012 [US2] En `js/drive.js`, `siglasPanel`: sumar las categorías nuevas (data-model.md Borrador._criterioNuevo) con casilla marcada; las aceptadas se agregan a `dg.criterios`; las rechazadas dejan el documento en «Otros» (FR-018)

## Phase 5: User Story 3 - Reglas locales más flexibles (P2)

**Goal**: sin Claude, el escaneo entiende más variantes.
**Independent Test**: runner cerrado → `poe 12` = POE-012, `pg alm 02` = PG-ALM-002 (con PG definida), carpeta «Formatos» = Formato, COVID-19 sin código.

- [X] T013 [P] [US3] En `js/drive.js`: `codigoFlexible(nombre, siglas)` para el nombre del archivo y la carpeta (minúsculas y espacios si la primera sigla es conocida; número de 1–3 cifras o con ceros), usado en `analizarArchivo` cuando `codigoFromName` no da nada
- [X] T014 [US3] En `js/drive.js`: `tipoFromName(nombre, siglas, criterios)` con sinónimos (research.md §6) y los criterios y siglas de tipo de la droguería; en `analizarArchivo`, probar nombre → carpeta → comienzo del texto
- [X] T015 [US3] En `js/drive.js`: área por siglas de área conocidas en el nombre o la carpeta cuando el texto no trae «Área:»
- [X] T016 [US3] En `../bpa-plus-test/regression.js`: asserts de T013–T015, y que siguen valiendo los de COVID-19, DS-014-2011, «Manual de usuario 2019» y «A-001»

## Phase 6: User Story 4 - Documentos sin código no frenan el lote (P2)

**Goal**: el documento sin código recibe el siguiente código libre.
**Independent Test**: lote con un documento sin código → se guarda entero sin escribir nada.

- [X] T017 [US4] En `js/drive.js`: `asignarCodigos(drafts, existentes, siglas)` según research.md §7 (data-model.md Borrador._asignado), llamado antes de `siglasPanel` para que las siglas nuevas del código asignado pasen por ese paso
- [X] T018 [US4] En `../bpa-plus-test/regression.js`: con POE-ALM-001..013 guardados, dos POE de Almacén sin código reciben POE-ALM-014 y POE-ALM-015, y el lote se guarda

## Phase 7: Polish

- [X] T019 [P] `README.md` y `ESTADO.md`: el escaneo con Claude por el runner, las reglas flexibles, el código asignado y cómo renovar la sesión del CLI
- [X] T020 Correr `cd ../bpa-plus-test && node regression.js` → `OK`
- [X] T021 Validar `quickstart.md` con clics reales a 1920 y 375 px (con runner y sin runner) — 2026-12-03: los 8 escenarios pasan; la carpeta se cargó por script (el selector nativo no se puede manejar) y la subida a Drive se cortó para no ensuciar el Drive del usuario

## Dependencies & Execution Order

- T001 bloquea solo la prueba real de US2 (T021); el código de US2 se puede escribir antes.
- T002–T003 antes de US2, US3 y US4.
- US1 (T004–T007) no depende de nada más: es el MVP.
- US2: T008 → T009 → T010 → T011 → T012.
- US3 (T013–T016) independiente de US2.
- US4: T017 después de T002–T003; usa las siglas de T013/T014 si ya están.
- Polish al final.

## Parallel Example

```text
T004 (js/views.js) y T005 (js/app.js) a la vez.
T008 (runner) y T013 (reglas en js/drive.js) a la vez: archivos distintos.
```

## Implementation Strategy

1. US1 (botón) → probar → es lo más visible.
2. Fundacional + US3 (reglas) → el escaneo mejora aunque no haya runner.
3. US2 (Claude) → necesita la sesión del CLI renovada para probarse.
4. US4 (código asignado) → regresión → quickstart completo.
