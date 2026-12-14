# Tasks: BPA Plus en Rust (núcleo) con la interfaz del boceto

**Input**: Design documents from `specs/003-reescritura-rust/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/nucleo.md, contracts/interfaz.md, quickstart.md

**Tests**: Sí. La spec los pide (FR-011 paridad, FR-014 cada pieza se reemplaza solo si su comparación
pasa). Cada pieza de Rust tiene sus casos grabados del JS antes de escribirse.

**Organization**: por historia de usuario. Cada pieza de Rust delega desde la misma función JS, así
que web y móvil la reciben a la vez. La interfaz (US6) no depende de Rust y puede avanzar en paralelo.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: se puede hacer en paralelo (otros archivos, sin depender de tareas incompletas)
- **[Story]**: US1…US6 de spec.md

## Path Conventions

Crate en `rust/`; salida generada en `js/rust/`; web en `index.html`, `styles.css`, `js/`; móvil en
`movil-app/src/`; regresión fuera del repo en `../bpa-plus-test/regression.js`.

---

## Phase 1: Setup

**Purpose**: herramientas y crate vacío

- [X] T001 Instalar el target `wasm32-unknown-unknown` con `rustup target add wasm32-unknown-unknown` (aprobado 2026-12-03)
- [X] T002 Crear el crate `bpa-nucleo` (`crate-type = ["cdylib", "rlib"]`, única dependencia `serde_json` con versión exacta; sin wasm-bindgen, research R1) en `rust/Cargo.toml` y `rust/src/lib.rs`
- [X] T003 ~~Instalar `wasm-bindgen-cli`~~ — obsoleta: el núcleo exporta `alloc`/`llamar`/`salida_ptr`/`salida_len` sin wasm-bindgen (research R1)
- [X] T004 [P] Agregar `rust/target/` a `.gitignore` (se versiona `js/rust/`, no `rust/target/`)
- [X] T005 [P] Crear `rust/compilar.cmd` (cargo build wasm32 release y copia a `js/rust/bpa_nucleo.wasm`)

---

## Phase 2: Foundational

**Purpose**: cargar el núcleo en web y móvil, caer al JS si falla, y poder grabar y comparar casos

**⚠️ CRITICAL**: ninguna pieza de Rust se activa antes de terminar esta fase

- [X] T006 Exportar `version` por `llamar` en `rust/src/lib.rs` y compilar a `js/rust/bpa_nucleo.wasm`
- [X] T007 Crear `js/nucleo.js` (script clásico) que carga el `.wasm` y expone `BPAPLUS.nucleo = { listo, version, cargando, cargar, llamar, FALLA }` según `contracts/nucleo.md` (JSON entra y sale; lo que JSON cambiaría no se manda; error → FALLA y aviso en consola)
- [X] T008 Cargar `js/nucleo.js` después de `js/domain.js` en `index.html` y llamar a `BPAPLUS.nucleo.cargar('js/rust/bpa_nucleo.wasm')` (sin esperarlo: mientras carga se usa el JS, mismo resultado)
- [X] T009 Importar `js/nucleo.js` y el `.wasm` (`?url`) en `movil-app/src/legacy.js` y llamar a `B.nucleo.cargar(url)`
- [X] T010 [P] Agregar `js/nucleo.js` y `js/rust/bpa_nucleo.wasm` a la caché de `sw.js` (v95) y `wasm` al `globPatterns` del PWA en `movil-app/vite.config.js`
- [X] T011 Crear `rust/grabar-casos.mjs`: carga en Node (con `vm`, como `regression.js`) `js/domain.js`, `js/retiro.js` y `js/drive.js`, corre una función con una lista de entradas y escribe `rust/casos/<funcion>.json` (entrada → salida, con «hoy» fijo)
- [X] T012 Agregar a `rust/grabar-casos.mjs` la opción `--respaldo <archivo.json>` que toma como entradas todos los registros de un respaldo exportado (botón «Exportar respaldo»)
- [X] T013 Crear `rust/tests/casos.rs`: por cada `rust/casos/*.json`, llama a la función Rust del mismo nombre y compara la salida con la grabada
- [x] T014 Exportar el respaldo de la cuenta real (lo hace el usuario con «Exportar respaldo») y guardarlo fuera del repo en `../bpa-plus-test/respaldo-real.json`; si no está, los casos usan solo los ejemplos a mano — 11/12: exportado con «Exportar respaldo» desde la sesión de producción (3 droguerías, 244 documentos, 357 KB)
- [X] T015 Comprobar la caída: con `js/rust/bpa_nucleo.wasm` renombrado, la app abre y funciona con el JS (quickstart, fila «Sin wasm»)

**Checkpoint**: el núcleo carga en web y móvil, se guarda sin conexión, y hay con qué comparar

---

## Phase 3: User Story 1 - Mismo trabajo diario (Priority: P1) 🎯 MVP

**Goal**: estados, fechas, clasificación y «qué hacer ahora» salen de Rust con el mismo resultado

**Independent Test**: con el respaldo real, `cargo test` pasa y la web muestra en las siete secciones los mismos estados que la versión actual

### Tests for User Story 1

- [X] T016 [P] [US1] Grabar casos de `dias`, `edoc`, `ecap` (incluir `rev` vacío, hoy, ayer, justo en `VENTANA_POR_VENCER` y uno más; `data-model.md` Documento.rev, Capacitación.fecha, Capacitación.est) en `rust/casos/`
- [X] T017 [P] [US1] Grabar casos de `normTxt`, `criterioDeDoc`, `numeroEnNombre` (criterios por defecto y uno propio de droguería; `data-model.md` Droguería) en `rust/casos/`
- [X] T018 [P] [US1] Grabar casos de `queHacer` y `scoreCumplimiento` (droguería vacía, con vencidos, con todo al día; `data-model.md` Inspección) en `rust/casos/`

### Implementation for User Story 1

- [X] T019 [US1] Implementar `dias`, `edoc`, `ecap` en `rust/src/fechas.rs` (fechas ISO, «hoy» como argumento, sin `chrono`; reglas de `data-model.md` Documento.rev y Capacitación.est) y exportarlos en `rust/src/lib.rs`
- [X] T020 [US1] Implementar `normTxt`, `criterioDeDoc`, `numeroEnNombre` en `rust/src/clasificar.rs`
- [X] T021 [US1] Implementar `queHacer` y `scoreCumplimiento` en `rust/src/fechas.rs`
- [X] T022 [US1] `cargo test` con los casos de T016–T018 en verde; compilar a `js/rust/`
- [X] T023 [US1] Hacer que `dias`, `edoc`, `ecap`, `normTxt`, `criterioDeDoc`, `numeroEnNombre`, `queHacer`, `scoreCumplimiento` de `js/domain.js` deleguen en `BPAPLUS.nucleo` cuando esté listo (la versión JS queda como respaldo, FR-012)
- [x] T024 [US1] Correr `timeout 240 node regression.js` en `../bpa-plus-test/` (imprime `OK`) y recorrer las siete secciones de la web con clics a 1920 px comparando estados con producción — 11/12: regresión OK; en producción con sesión (OPEN MEDIC) las 8 secciones dan el mismo texto con Rust y con `nucleo.listo=false`, 0 llamadas a Rust en la pasada JS

**Checkpoint**: US1 publicable sola

---

## Phase 4: User Story 2 - Documentos impresos idénticos (Priority: P1)

**Goal**: las cifras del retiro y los hallazgos del acta salen de Rust; lo impreso no cambia

**Independent Test**: imprimir a PDF un simulacro con dos destinatarios y un acta con hallazgos, antes y después: mismo contenido

### Tests for User Story 2

- [X] T025 [P] [US2] Grabar casos de `consumida`, `recuperado`, `distribuida`, `enAlmacen`, `nroDoc`, `anio` (stock mayor que lo entregado, `distribuida` vacía y cargada, destinatarios `almacen` y cliente; `data-model.md` Retiro) en `rust/casos/`
- [X] T026 [P] [US2] Grabar casos de `clave`, `sevOf`, `hallazgos` (acta vacía, con un «No» crítico, con observaciones; `data-model.md` Acta) en `rust/casos/`
- [X] T027 [P] [US2] Guardar en `../bpa-plus-test/pdf-antes/` los PDF de los diez documentos de un simulacro, un acta REGISTRO_004 y un acta de asistencia, impresos con la versión actual

### Implementation for User Story 2

- [X] T028 [US2] Implementar las cifras del retiro en `rust/src/retiro.rs` (reglas de `data-model.md` Retiro) y exportarlas
- [X] T029 [US2] Implementar `clave`, `sevOf`, `hallazgos` en `rust/src/actas.rs` y exportarlas
- [X] T030 [US2] `cargo test` en verde; compilar a `js/rust/`
- [X] T031 [US2] Hacer que `consumida`, `recuperado`, `distribuida`, `enAlmacen`, `nroDoc`, `anio` de `js/retiro.js` y `clave`, `sevOf`, `hallazgos` de `js/domain.js` deleguen en `BPAPLUS.nucleo`
- [X] T032 [US2] Imprimir los mismos documentos de T027 y comparar página por página con `pdf-antes/` (texto y cifras iguales)

**Checkpoint**: US1 y US2 publicables

---

## Phase 5: User Story 6 - Interfaz del boceto (Priority: P2)

**Goal**: la web es una calca de `boceto.html` y cada función actual está donde dice `contracts/interfaz.md`

**Independent Test**: recorrer `contracts/interfaz.md` fila por fila con clics a 1920 y 375 px; nada falta y todo hace lo mismo que hoy

### Base visual

- [X] T033 [US6] Reescribir los tokens de `:root` de `styles.css` con los del boceto (`--bg`, `--sup`, `--sup2`, `--txt`, `--txt2`, `--borde`, `--navy*`, `--acento*`, estados, radios) y su variante oscura con la paleta oscura de `gusto.md`; letra Inter cargada desde Google Fonts en `index.html` y guardada en la caché de `sw.js`
- [X] T034 [US6] Pasar a `styles.css` los componentes del boceto (`.btn` primario/secundario/terciario/peq, `.seg`, `.buscar`, `.est`, `.sev`, `.panel`, `.lista`, tabla, `.ficha`, `.form`/`.campo`, `.vacio`, `.cargando`, `.aviso`, `.toast`, `.menu`) reemplazando las clases actuales que cumplen la misma función; iconos lineales de 18 px en `js/ui.js` (`UI.icon`)
- [X] T035 [US6] Rehacer la barra lateral en `js/app.js`: marca, selector de droguería con su menú (cambiar, nueva, editar, eliminar, criterios, siglas), siete secciones, pie con Importar cronograma, Respaldo (menú exportar/importar), Alertas con número, Tema, línea de sincronización con menú de cuenta (avisos en este equipo, cerrar sesión); según `contracts/interfaz.md` «Global»
- [X] T036 [US6] Rehacer la vista de 375 px en `js/app.js` y `styles.css`: barra superior con selector de droguería, barra inferior con Panorama, Documentos, Capacit., Autoinsp. y «Más» (hoja con las otras tres secciones y las acciones del pie)
- [X] T037 [US6] Quitar el botón «Nuevo» de la barra superior (`quickNew` en `js/app.js`), redundante según `contracts/interfaz.md`; Ctrl+K (`buildCmdIndex`) conserva todas sus acciones con el estilo de `.menu`
- [X] T038 [US6] Rehacer en `js/ui.js` el aviso (`toast`), los menús de acciones (`actionsheet`), la confirmación y los diálogos con el estilo del boceto

### Secciones (una tarea por sección, en `js/views.js` salvo que se indique)

- [X] T039 [US6] Panorama: listas «Vencido / Este mes / Próximo» con «Abrir» (boceto); quitar el faro y los indicadores (redundantes según `contracts/interfaz.md`); estado vacío con «Escanear carpeta BPA»
- [X] T040 [US6] Documentos: cabecera (Escanear carpeta BPA, Nuevo documento), buscador, filtro de estado y filtro «Documentos · Biblioteca», tabla con fila de título por criterio, ficha a la derecha con datos, Abrir en Drive, Editar, Eliminar, Anexos y Versiones anteriores; propuesta del escaneo en panel con su carga; vincular Drive al escanear si falta (`js/drive.js`)
- [X] T041 [US6] Documentos de inspección: tres grupos con «Agregar otro», filas con estado Cargado/Falta, Subir/Abrir y menú con Descargar y Eliminar
- [X] T042 [US6] Información del almacén: formulario por secciones (Empresa, Almacén, Director técnico y las que falten para los campos actuales), error junto al campo, Descartar/Guardar al pie
- [X] T043 [US6] Capacitaciones: listas por mes con estado y acción de fila; cabecera (Formato de asistencia, Importar cronograma, Nueva capacitación); ficha con Editar, Participantes y notas, Marcar realizada, Evaluación, Material (subir, Crear diapositiva) y Actas (asistencia, formatos llenados)
- [X] T044 [US6] Autoinspecciones: pestañas Programa / Actas / Sub-programa; Programa con cronograma, Programar, Registrar resultado, Realizadas e Importar cronograma; Actas con Nueva acta y actas vinculadas; ficha con archivos y Descargar todo (ZIP); botón Formato propio
- [X] T045 [US6] Acta REGISTRO_004: navegación por las 15 secciones, ítem con código, texto, severidad, Sí/No y observación, Anterior/Siguiente sección; cabecera con Formato para sub-programa, Cargar acta llenada, Imprimir acta
- [X] T046 [US6] Retiro de mercado en `js/retiro.js`: tabla de simulacros y retiros, cabecera con Simulacro de retiro y Cargar expediente; detalle con destinatarios, recuperado, Editar, Imprimir los diez y ficha «Expediente · 10 documentos» con imprimir, cargar/quitar archivo por fila y Descargar todos (ZIP); Traer lote de LogisticS dentro del formulario

### Formularios y diálogos

- [X] T047 [P] [US6] Formularios de documento, capacitación, droguería, autoinspección y simulacro con el estilo `.campo` del boceto en `js/views.js` y `js/retiro.js`
- [X] T048 [P] [US6] Formato propio (`js/formatos.js`) y Revisar cronograma (`js/drive.js`) a página completa con el estilo del boceto, en vez de modal
- [X] T049 [US6] Estados vacío, carga, error y éxito en cada sección (FR-010), con los textos del boceto donde los hay
- [X] T050 [US6] Ajustar selectores de `../bpa-plus-test/regression.js` al HTML nuevo sin cambiar lo que comprueba; `timeout 240 node regression.js` imprime `OK`
- [x] T051 [US6] Recorrer `contracts/interfaz.md` fila por fila con clics reales a 1920 y 375 px en la web; comparar cada sección con `boceto.html` a media resolución; nada cortado ni desbordado — 11/12 (demo local, Playwright): todas las filas presentes a 1920 y 375 px, sin desborde. Arreglado: Escape no cerraba los menús, la ficha a 375 px dejaba 30 px a la izquierda, voseo en 33 textos. «Biblioteca» queda como sección de la ficha, no como filtro (contrato corregido)

**Checkpoint**: la web se ve como el boceto y no perdió funciones

---

## Phase 6: User Story 3 - Escanear la carpeta BPA (Priority: P2)

**Goal**: la lectura de códigos, revisión, versión y vigencia del escaneo y del cronograma sale de Rust

**Independent Test**: escanear la carpeta BPA de prueba: la propuesta es igual a la de la versión actual

### Tests for User Story 3

- [x] T052 [P] [US3] Grabar casos de `normalizeCode`, `isStandardCode`, `codigoFlexible`, `codigoFromName`, `leerCodigo`, `versionFromName`, `finVigencia`, `tipoFromName`, `areaFromName`, `standardName`, `asignarCodigos` con los nombres reales de la carpeta de prueba más `POE ALM N°001 REVISION 07`, `F-ALM-002` y nombres sin código (`data-model.md` reglas de códigos) en `rust/casos/`
- [x] T053 [P] [US3] Grabar casos de `parseFechaTexto` y `analizarFilasCronograma` (meses fusionados, filas duplicadas, el XLSX que usa `regression.js`) en `rust/casos/`

### Implementation for User Story 3

- [x] T054 [US3] Implementar las funciones de códigos en `rust/src/codigos.rs` y exportarlas
- [x] T055 [US3] Implementar `parseFechaTexto` y `analizarFilasCronograma` en `rust/src/cronograma.rs` y exportarlas
- [x] T056 [US3] `cargo test` en verde; compilar a `js/rust/`
- [x] T057 [US3] Hacer que esas funciones de `js/drive.js` deleguen en `BPAPLUS.nucleo` (la extracción de texto con mammoth, JSZip y pdf.js sigue en JS)
- [X] T058 [US3] Escanear la carpeta BPA de prueba con clics en la web, con y sin el runner encendido, y comparar la propuesta con la de producción — 14/12: carpeta OPEN MEDIC (62 archivos) en local. Sin runner: 60 listos, 2 a revisar. Con runner (Claude): mismos códigos y versiones, 45 a revisar porque Claude pide confirmar el área o la versión. Se corrigió el área de REG-008 («Proceso: Retiro ⇥ Simulacro» son casillas). Producción corre el mismo código; no se escaneó en la cuenta real.

---

## Phase 7: User Story 4 - Sub-programa de autoinspecciones (Priority: P3)

**Goal**: checklist y archivo del sub-programa salen de Rust y siguen leyendo formatos viejos

**Independent Test**: un formato descargado de la versión actual se llena en el sub-programa nuevo y vuelve como acta

- [x] T059 [P] [US4] Grabar casos de `checklistOficial` (291 ítems, 16 secciones), `actaNueva`, `aplicarHallazgos`, `formatoActa`, `leerActa`, incluido un formato descargado hoy de producción (`data-model.md` Acta) en `rust/casos/`
- [x] T060 [US4] Implementar esas funciones en `rust/src/actas.rs`, con el checklist copiado sin editar (constitución IV), y exportarlas
- [x] T061 [US4] `cargo test` en verde; compilar; hacer que esas funciones de `js/domain.js` deleguen en `BPAPLUS.nucleo`
- [x] T062 [US4] Cargar `js/nucleo.js` en `autoinspecciones/` si el sub-programa usa estas funciones (sigue sin cuenta ni nube)
- [x] T063 [US4] Con clics: descargar el formato desde la web, llenarlo en `autoinspecciones/`, cargarlo de vuelta y ver el acta; repetir con el formato guardado en T059

---

## Phase 8: User Story 5 - En el teléfono (Priority: P3)

**Goal**: el móvil tiene la apariencia de la vista de 375 px del boceto y todas sus funciones

**Independent Test**: `npm --prefix movil-app run demo`, recorrer todas las pantallas a 375 px con toques

- [X] T064 [US5] Pasar los tokens, la letra y los componentes de T033–T034 a `movil-app/src/app.css`
- [X] T065 [US5] Rehacer la navegación de `movil-app/src/App.jsx` como la de 375 px del boceto (barra superior con droguería, barra inferior con cuatro secciones y «Más»)
- [X] T066 [US5] Rehacer cada pantalla de `movil-app/src/App.jsx` con las listas, fichas, acta y estados del boceto, conservando todas sus funciones actuales (spec 002)
- [X] T067 [US5] Compilar el móvil (`npm --prefix movil-app run build`) y recorrerlo a 375 px con toques: sin cortes, mismo resultado que la web

---

## Phase 9: Polish & Cross-Cutting

- [x] T068 Paridad completa con el respaldo real: `node rust/grabar-casos.mjs --respaldo ../bpa-plus-test/respaldo-real.json` para todas las funciones y `cargo test` sin diferencias (SC-001) — 11/12: 21 funciones, 2302 casos, `cargo test` OK. Los casos con datos reales no se suben al repo (público): se graban, se prueba y se vuelve `rust/casos` a lo de git
- [x] T069 [P] Medir el peso de `js/rust/bpa_nucleo_bg.wasm` (menos de 400 KB) y el tiempo hasta pintar Panorama en la PC del usuario (menos de 2 s, SC-004) — 11/12: peso OK (273 KB br). CDN de Firebase activada (firebase.json): scripts en frío 0,35 s, Panorama con sesión 0,54–1,13 s. 13/12, en producción (v104) en el Chrome del usuario con sesión: Panorama 600–660 ms en frío (Ctrl+Shift+R) y 684 ms en caliente
- [x] T070 [P] Prueba sin conexión en web y móvil (quickstart, fila «Sin conexión») — 13/12: producción con sesión, red cortada de verdad: web (8 secciones) y móvil (9 pantallas) abren sin red; un cambio sin red llega a Firestore al volver (ver PENDIENTES.md)
- [x] T071 [P] Modo oscuro: recorrer las siete secciones con el tema oscuro, misma composición
- [x] T072 Actualizar `README.md`, `ESTADO.md` y `PENDIENTES.md` (núcleo en Rust, cómo compilar, interfaz nueva) y la entrada de BPA Plus en `Desktop/Claude Core/MAPA.md` si cambia dónde vive algún concepto
- [x] T073 Pedir al usuario el visto bueno para retirar las versiones JS de las funciones migradas (FR-012); hasta entonces quedan como respaldo — 11/12: aprobado y hecho; domain.js 719→133 líneas, drive.js y retiro.js sin `…Js`; la app espera al wasm; pruebas y clics a 1920/375 y móvil OK

---

## Dependencies & Execution Order

- **Setup (1)** → **Foundational (2)** → piezas de Rust: **US1 (3)** → **US2 (4)** → **US3 (6)** → **US4 (7)**. Cada una se publica sola.
- **US6 (5)** solo necesita Setup terminado (no usa Rust): puede ir en paralelo con las fases 3–4.
- **US5 (8)** necesita T033–T034 (tokens y componentes) y T009 (núcleo en el móvil).
- **Polish (9)** al final.

## Parallel Opportunities

- T004 y T005; T016, T017 y T018; T025, T026 y T027; T052 y T053; T047 y T048; T069, T070 y T071.
- Rust (fases 3, 4, 6, 7) e interfaz (fase 5) en paralelo: no comparten archivos.

### Ejemplo: US1

```text
En paralelo: T016 (casos de fechas) · T017 (casos de clasificación) · T018 (casos de qué hacer)
Luego:       T019 → T020 → T021 → T022 → T023 → T024
```

## Implementation Strategy

1. **MVP**: Setup + Foundational + US1. Se publica cuando T024 pasa: la app se ve igual y los estados salen de Rust.
2. Luego US2 (cifras e impresos) y, en paralelo, US6 (interfaz web).
3. Luego US3, US4 y US5.
4. Publicar por ronda (CLAUDE.md): una vez al cerrar cada fase, no por tarea.
