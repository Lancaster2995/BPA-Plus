# Implementation Plan: Lector de documentos estilo Kindle

**Branch**: `main` (sin rama propia) | **Date**: 2026-12-14 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `specs/005-lector-documentos/spec.md` · Boceto aprobado: [boceto.html](boceto.html)

## Summary

Un lector a pantalla completa reemplaza la vista previa de Drive en web y móvil para .docx, .pdf,
.xlsx y .pptx. Rust (módulo nuevo `lector.rs` del núcleo WebAssembly) convierte cada archivo en
bloques y decide todo lo demás: índice, búsqueda sin tildes, ancla de posición, porcentaje,
marcadores, reparto de filas de Excel y qué copias sin conexión borrar. La interfaz es una sola,
`js/lector.js`, calcada del boceto, que usan la web y el móvil; el navegador solo dibuja y mide en
qué página cae cada bloque (columnas CSS). Progreso, marcadores y preferencias se sincronizan por
Firestore; los archivos ya abiertos quedan en el dispositivo para leer sin conexión.

## Technical Context

**Language/Version**: Rust 1.100 → `wasm32-unknown-unknown` (núcleo actual); JS sin framework
para `js/lector.js`; React solo para el punto de entrada del móvil
**Primary Dependencies**: `serde_json` (ya está); **`quick-xml` 0.42** (MIT, para .pptx; aprobada
el 2026-12-14, ya en `Cargo.toml`). En JS: mammoth, pdf.js, SheetJS y JSZip, ya cargados por `drive.js`
**Storage**: Firestore vía `db.js` — store nuevo `lectura` y clave `lectorPref` en `meta`; Cache
API del navegador para las copias sin conexión
**Testing**: `cargo test` con `rust/casos/lector*.json`; `node regression.js`; quickstart a mano
con clics a 1920 y 375 px y en teléfono real
**Target Platform**: navegador de PC y PWA móvil (Android, iPhone)
**Project Type**: web estática + módulo WebAssembly + PWA React
**Performance Goals**: primera página < 2 s (< 1 s desde copia); pasar página < 100 ms
**Constraints**: plan Spark (sin Storage ni Functions); funciona sin conexión para archivos ya
abiertos; ≤ 200 MB de copias por dispositivo
**Scale/Scope**: 13 funciones Rust nuevas, 1 archivo de interfaz, 6 puntos de entrada (web y móvil)

## Constitution Check

| Principio | Cumple | Cómo |
|---|---|---|
| I. Costo cero, Spark | Sí | Archivos siguen en Drive; copias en el dispositivo; solo datos chicos en Firestore |
| II. Una persona, varias droguerías | Sí | Lectura por archivo (`driveId`), que ya pertenece a una droguería |
| III. No se guarda lo calculable | Sí | Se guarda ancla + total de bloques; página y % los calcula Rust |
| IV. Formatos oficiales tal cual | Sí | PDF y diapositivas se muestran fijos, como el original; el .docx solo cambia de letra |
| V. Entrada desde Sentinel por Drive | Sí | No cambia cómo llegan los archivos |
| VI. Regresión | Sí | Casos nuevos en `cargo test` + `regression.js` + quickstart web y móvil |
| Probado como el usuario, 1920 y 375 | Sí | quickstart.md |
| Buscar antes de escribir · dependencia nueva se pregunta | Sí | `quick-xml` (R3) aprobada por el usuario el 2026-12-14 |
| Reusar el portafolio | Sí | Reusa `nfd_tabla` (tildes), `drive.js` (descarga y librerías), `db.js` |

Re-evaluado después del diseño: sin violaciones.

## Project Structure

### Documentation (this feature)

```text
specs/005-lector-documentos/
├── spec.md · boceto.html · plan.md
├── research.md         # R1–R7
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── nucleo-lector.md   # funciones Rust nuevas
│   └── interfaz.md        # API de js/lector.js y dónde se abre
└── checklists/requirements.md
```

### Source Code (repository root)

```text
rust/
├── Cargo.toml              # + quick-xml (ya agregado)
├── src/lector.rs           # nuevo: bloques, índice, búsqueda, ancla, Excel, pptx, purga
├── src/lib.rs              # + entradas en despachar()
└── casos/lector*.json      # casos de prueba nuevos
js/
├── lector.js               # nuevo: interfaz del boceto, medición, Cache API, eventos
├── nucleo.js               # sin cambios (ya expone llamar)
├── drive.js                # previewStored → lector para los 4 formatos; expone el lector de bytes
├── views.js                # 3 puntos de entrada + «Leído n %» en las listas
├── db.js                   # + store `lectura` (sube versión de IndexedDB)
└── rust/bpa_nucleo.wasm    # recompilado
styles.css                  # + estilos .lector del boceto
index.html · sw.js          # carga lector.js; sube CACHE
movil-app/src/legacy.js     # importa lector.js (y drive.js al abrir el primer archivo)
movil-app/src/App.jsx       # ArchivoLink → BPAPLUS.lector.abrir; ruta ?h=lector para «atrás»
```

**Structure Decision**: un solo lector en JS sin framework para web y móvil, como ya se hace con
`domain.js`, `retiro.js` y `calendario.js` (el móvil los importa en `legacy.js`). Así las dos
versiones no se separan y la lógica queda en un solo lugar del núcleo.

## Fases de implementación (para /speckit-tasks)

1. **Núcleo** — `lector.rs`: docx, búsqueda, ancla/página/estado, pref, leído (US1–US4); casos y
   `cargo test`.
2. **Lector web** — `js/lector.js` + estilos desde el boceto; .docx y .pdf; entradas de `views.js`
   (US1, US2).
3. **Progreso y marcadores** — store `lectura`, «Leído n %», marcadores con nota (US3, US4).
4. **Excel y PowerPoint** — `lectorXlsx*`, `lectorPptx`.
5. **Sin conexión** — Cache API + `lectorPurgar` (US5).
6. **Móvil** — `legacy.js`, `ArchivoLink`, botón atrás, permiso de Drive en la PWA (R6).
7. **Cierre** — quickstart completo a 1920 / 375 / teléfono, `regression.js` OK.

## Complexity Tracking

| Excepción | Por qué hace falta | Alternativa más simple descartada porque |
|---|---|---|
| La medición de páginas queda en el navegador | Rust no conoce cómo se dibuja la letra | Paginar en Rust daría páginas que no cuadran con lo que se ve (SC-005) |
| Dependencia `quick-xml` | Leer el XML de las diapositivas | Un lector XML a mano es más código y más fallas que una librería MIT muy usada |
