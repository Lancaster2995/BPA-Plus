# Tasks: Lector de documentos estilo Kindle

**Input**: Design documents from `specs/005-lector-documentos/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/nucleo-lector.md, contracts/interfaz.md, quickstart.md, boceto.html (aprobado 2026-12-13)

**Tests**: Sí (constitución VI). Casos del núcleo en `rust/casos/lector*.json` (entran en `cargo test`), casos de interfaz en `../bpa-plus-test/regression.js`, y quickstart.md a mano con clics a 1920 px, 375 px y en teléfono.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: se puede hacer en paralelo (otro archivo, sin depender de una tarea abierta)
- **[Story]**: historia de spec.md (US1–US5)

## Phase 1: Setup

- [x] T001 Agregar `'lectura'` a `STORES` en `js/db.js` (keyPath `id` = `driveId`) y subir la versión de IndexedDB (data-model.md Lectura.id)
- [x] T002 [P] Crear `rust/src/lector.rs` con el tipo `Bloque` (data-model.md Bloque.i/tipo/texto/html/cap/nivel) y declararlo en `rust/src/lib.rs`
- [x] T003 [P] Agregar `<script src="js/lector.js">` en `index.html` después de `drive.js`, sumar `js/lector.js` al precache de `sw.js` y subir `CACHE`
- [x] T004 [P] Verificar que `firestore.rules` cubre `users/{uid}/lectura` (regla comodín `{document=**}`)

## Phase 2: Foundational (bloquea todas las historias)

- [x] T005 `rust/src/lector.rs`: `lectorPagina`, `lectorAncla` y `lectorEstado` (`{total, pct, cap, marcada}`) a partir de `paginas[]` (data-model.md Paginación; contracts/nucleo-lector.md)
- [x] T006 `rust/src/lib.rs`: entradas en `despachar()` para cada función `lector*` de contracts/nucleo-lector.md, con error `lectorX: …` si la entrada no es del tipo esperado
- [x] T007 [P] `rust/casos/lectorPagina.json`, `lectorAncla.json`, `lectorEstado.json`: bordes (primera y última página, bloque partido entre dos páginas, documento de una página); `cargo test` en verde
- [x] T008 `js/lector.js`: esqueleto del boceto — pantalla completa con barra superior (Cerrar, título, panel, Aa, marcador, Descargar), área de página y barra inferior; estados `cargando`, `error` (con «Descargar») y `sinRed` (data-model.md Transiciones)
- [x] T009 `js/lector.js`: medición — dibuja bloques en columnas CSS, devuelve `paginas[]` a Rust y mueve con `translateX`; vuelve a medir con `ResizeObserver` conservando el ancla
- [x] T010 `js/drive.js`: exportar `downloadBinary` y `loadScript` (hoy son internos); `js/lector.js`: bajar el archivo con `drive.downloadBinary(meta.driveId)` y elegir formato por tipo y extensión; formatos fuera de los cuatro → `drive.previewStored` como hoy (contracts/interfaz.md)
- [x] T011 [P] `styles.css`: estilos `.lector` del boceto con los tokens de la app; temas claro, sepia y oscuro como variables (`--l-bg`, `--l-txt`…); 1920 y 375 px; `prefers-reduced-motion` — *hecho en `lector.css` aparte, porque el móvil no carga `styles.css`*

**Checkpoint**: el lector abre y cierra un archivo cualquiera y muestra sus estados.

## Phase 3: US1 — Leer página por página (P1) 🎯 MVP

**Goal**: .docx, .pdf, .xlsx y .pptx se leen en páginas desde todos los puntos que hoy abren Drive.

**Independent Test**: quickstart.md pasos 1 y 4 a 1920 y 375 px; el texto completo aparece una vez (SC-005).

- [x] T012 [P] [US1] `rust/src/lector.rs` `lectorDocx`: HTML de mammoth → bloques `portada|h1–h3|p|li|tabla|img`, HTML limpio y escapado, `cap` por título, índice por `nivel`; casos en `rust/casos/lectorDocx.json` con un POE real (data-model.md Bloque.tipo/html/cap/nivel)
- [x] T013 [P] [US1] `rust/src/lector.rs` `lectorPdf`: texto por página + índice de pdf.js (o una entrada por página si no trae); `sinTexto` si ninguna página tiene texto; casos en `rust/casos/lectorPdf.json` (data-model.md Documento abierto.sinTexto)
- [X] T014 [P] [US1] `rust/src/lector.rs` `lectorXlsx` y `lectorXlsxPaginas`: una fila = un bloque, fila 1 = encabezado, páginas de filas sin mezclar hojas; casos con una hoja de 46 filas y otra de 9 en `rust/casos/lectorXlsx.json`
- [X] T015 [P] [US1] `rust/src/lector.rs` `lectorPptx` con `quick-xml`: formas de cada lámina (cuadros de texto con runs, imágenes por `rels`, relleno sólido) en % del tamaño de la presentación; gráficos y SmartArt → forma `aviso`; casos con un deck de `slide-maker` en `rust/casos/lectorPptx.json`
- [x] T016 [US1] `js/lector.js`: .docx — mammoth → `lectorDocx` → bloques reacomodables; tablas anchas se desplazan a lo ancho; imágenes ajustadas al ancho sin partirse
- [x] T017 [US1] `js/lector.js`: .pdf — pdf.js dibuja cada página en `<canvas>` ajustado a la página; texto y `getOutline()` a `lectorPdf`
- [X] T018 [US1] `js/lector.js`: .xlsx — SheetJS → `lectorXlsx`; filas por página según el alto medido (`lectorXlsxPaginas`); encabezado repetido en cada página
- [X] T019 [US1] `js/lector.js`: .pptx — JSZip abre el archivo, manda XML y `rels` de cada lámina a `lectorPptx` y dibuja la lámina 16:9 / 4:3 con las formas
- [x] T020 [US1] `js/lector.js`: pasar página con ← → AvPág RePág espacio Mayús+espacio Inicio Fin, clic en bordes, deslizar (no con texto seleccionado), barra para saltar; barra inferior con `lectorEstado`; Esc cierra
- [x] T021 [US1] `js/views.js` y `js/drive.js`: `preview()` (vigente, anexos, versiones, registros), `previewInspeccion` y material de capacitación llaman a `BPAPLUS.lector.abrir(meta, {doc})` (contracts/interfaz.md) — *resuelto en `drive.previewStored`, por donde pasan todos esos puntos (y también formatos.js y retiro.js)*
- [x] T022 [US1] `movil-app/src/legacy.js`: importar `js/lector.js`; cargar `js/drive.js` al abrir el primer archivo
- [x] T023 [US1] `movil-app/src/App.jsx`: `ArchivoLink` abre `BPAPLUS.lector.abrir`; ruta `?h=lector` para que el botón atrás del teléfono lo cierre — *también `ArchivosDrive` (documentos de inspección); el botón atrás usa una entrada del historial con la misma URL en vez de `?h=lector`, para no cerrar la hoja de debajo*
- [x] T024 [US1] Casos en `../bpa-plus-test/regression.js`: abrir cada formato desde Documentos, recorrer todo, comparar el texto visto con el texto completo (SC-005)

**Checkpoint**: MVP — se puede leer cualquier documento en web y móvil.

## Phase 4: US2 — Ajustar la lectura (P1)

**Goal**: «Aa» con tamaño, tipo, interlineado y fondo, guardado en la cuenta.

**Independent Test**: quickstart.md paso 2.

- [X] T025 [P] [US2] `rust/src/lector.rs` `lectorPref`: valida `tam` 0–4, `fuente` `serif|sans`, `interl` `1.4|1.6|1.85`, `tema` `claro|sepia|oscuro`; fuera de rango → por defecto; casos en `rust/casos/lectorPref.json` (data-model.md Preferencias.tam/fuente/interl/tema)
- [X] T026 [US2] `js/lector.js`: menú «Aa» del boceto (popover en PC, hoja desde abajo en el celular); guarda en `meta` clave `lectorPref` con `db.setMeta` (data-model.md Preferencias)
- [X] T027 [US2] `js/lector.js`: al cambiar letra o interlineado, rotar o cambiar el ancho, volver a medir con el ancla actual (FR-006, SC-003); en PDF, Excel y PowerPoint solo cambia el fondo y se avisa «Este archivo tiene páginas fijas»

## Phase 5: US3 — Volver donde quedé (P2)

**Goal**: la posición se guarda por archivo y se sincroniza entre PC y celular.

**Independent Test**: quickstart.md pasos 5 y 6.

- [X] T028 [P] [US3] `rust/src/lector.rs` `lectorLeido`: porcentaje entero desde `ancla` y `bloques`; casos en `rust/casos/lectorLeido.json` (data-model.md Lectura.ancla/bloques)
- [X] T029 [US3] `js/lector.js`: al cerrar y al pasar página (con espera de 2 s), guardar `{id: driveId, doc, ancla, bloques, fecha}` en `lectura`; al abrir, ir al ancla guardada (data-model.md Lectura.id/doc/ancla/bloques/fecha)
- [X] T030 [US3] `js/views.js` y `movil-app/src/App.jsx`: «Leído n %» (`BPAPLUS.lector.leido`) junto a cada archivo abierto alguna vez

## Phase 6: US4 — Buscar, índice y marcadores (P2)

**Goal**: panel lateral (hoja en el celular) con Índice, Buscar y Marcadores.

**Independent Test**: quickstart.md paso 3; PDF escaneado avisa que no tiene texto.

- [X] T031 [P] [US4] `rust/src/lector.rs` `lectorBuscar`: coincidencias sin mayúsculas ni tildes reusando `nfd_tabla`, posiciones en el texto original y frase de contexto; casos en `rust/casos/lectorBuscar.json` («recepcion» ↔ «recepción», ñ, mayúsculas)
- [X] T032 [P] [US4] `rust/src/lector.rs` `lectorMarcar`: quita la marca de la página o agrega una con los primeros 90 caracteres del primer bloque; casos en `rust/casos/lectorMarcar.json` (data-model.md Lectura.marcas)
- [X] T033 [US4] `js/lector.js`: panel con pestañas; Índice con la entrada actual resaltada; Buscar con resaltado (`CSS.highlights`, con respaldo `<mark>`) y salto; aviso de PDF sin texto
- [X] T034 [US4] `js/lector.js`: Marcadores — botón de la barra (lleno si la página tiene uno), lista con capítulo y página, nota editable, quitar; se guardan en `lectura.marcas`

## Phase 7: US5 — Leer sin conexión (P3)

**Goal**: archivos ya abiertos se leen sin red.

**Independent Test**: quickstart.md paso 7.

- [X] T035 [P] [US5] `rust/src/lector.rs` `lectorPurgar`: ids a borrar por uso más antiguo hasta quedar bajo el límite; casos en `rust/casos/lectorPurgar.json` (data-model.md Copia sin conexión.bytes/uso)
- [X] T036 [US5] `js/lector.js`: guardar los bytes en la Cache API `lector` al abrir; leer de ahí sin red; lista de copias en `localStorage['lector.copias']`; purgar sobre 200 MB (data-model.md Copia sin conexión.id/bytes/uso)
- [X] T037 [US5] `js/lector.js`: ícono «Disponible sin conexión» en la barra (`BPAPLUS.lector.disponible`) y estado «Necesitas conexión para abrirlo la primera vez»

## Phase 8: Polish

- [X] T038 `rust\compilar.cmd` → `js/rust/bpa_nucleo.wasm`; anotar el peso nuevo (research R7)
- [ ] T039 (hecho a 1920 y 375 px en la demo móvil; falta la PWA en un teléfono real y la web con sesión) Quickstart completo a 1920 px y 375 px con clics y teclado reales; PWA en teléfono real (permiso de Google Drive, R6); tiempos SC-001 y SC-002
- [X] T040 `cd ../bpa-plus-test && node regression.js` imprime `OK`
- [X] T041 [P] `ESTADO.md` y `PENDIENTES.md`: el lector, cómo se prueba y lo que quedó fuera (gráficos de PowerPoint, peso del núcleo)

## Dependencies & Execution Order

- Setup (T001–T004) → Foundational (T005–T011) → historias.
- **US1** primero (MVP). **US2**, **US3**, **US4** dependen solo de US1 y pueden ir en cualquier orden. **US5** depende de US1 (T010).
- Dentro de cada historia: funciones Rust y sus casos antes de `js/lector.js`; `js/lector.js` es un solo archivo, así que sus tareas van una tras otra.
- Polish al final.

## Parallel Example: US1

```text
En paralelo (archivos o funciones independientes de lector.rs, cada una con su casos/*.json):
  T012 lectorDocx · T013 lectorPdf · T014 lectorXlsx · T015 lectorPptx
Luego, en orden: T016 → T017 → T018 → T019 → T020 (js/lector.js) → T021, T022, T023 → T024
```

## Implementation Strategy

1. **MVP**: Setup + Foundational + US1 solo con .docx y .pdf (T012, T013, T016, T017, T020–T024). Probar con quickstart 1 y publicar si el usuario lo pide.
2. Sumar Excel y PowerPoint (T014, T015, T018, T019).
3. US2 → US3 → US4 → US5, probando cada una sola con su paso del quickstart.
4. Publicar una vez al cerrar la ronda (CLAUDE.md, «publicar por ronda»).
