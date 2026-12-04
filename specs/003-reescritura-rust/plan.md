# Implementation Plan: BPA Plus en Rust (núcleo) con la interfaz del boceto

**Branch**: `main` (sin rama propia todavía) | **Date**: 2026-12-03 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `specs/003-reescritura-rust/spec.md`

## Summary

La lógica de dominio pura (fechas y estados, lectura de códigos del escaneo, cifras del retiro,
checklist y actas, cronograma) pasa a un crate de Rust compilado a WebAssembly. Las funciones
públicas de `BPAPLUS.domain`, `BPAPLUS.retiro` y `BPAPLUS.drive` **no cambian de firma**: por
dentro llaman a Rust. Como el móvil ya importa esos mismos archivos (`movil-app/src/legacy.js`),
web y móvil cambian a la vez sin tocar sus pantallas. Firebase, Drive, la impresión (HTML) y la
interfaz se quedan en JS. Cada pieza se reemplaza solo cuando su comparación con el JS da igual.

En paralelo, la interfaz de la web y del móvil pasa a ser una calca de `boceto.html`: se
reemplazan `styles.css` y el HTML que arman `app.js` y `views.js` (y `movil-app/src`), sin tocar
la lógica ni los datos. Toda función actual se ubica según [contracts/interfaz.md](contracts/interfaz.md);
solo se quitan tres redundantes (botón «Nuevo» global, puntaje del faro e indicadores).

## Technical Context

**Language/Version**: Rust 1.100 (instalado), target `wasm32-unknown-unknown` (falta instalar)
**Primary Dependencies**: solo `serde_json` (MIT/Apache-2.0) para pasar datos como texto JSON.
Sin wasm-bindgen (ver research R1, revisado al implementar): exportaciones `extern "C"` y puente
propio en `js/nucleo.js`. Sin wasm-pack ni Trunk.
**Storage**: Firestore (sin cambios; lo sigue manejando `js/cloud.js` y `js/db.js`)
**Testing**: `cargo test` contra casos grabados del JS; `node regression.js` (constitución VI);
comparación de paridad con los datos reales (respaldo exportado)
**Target Platform**: navegador (web `bpa-db.web.app` y PWA móvil), sin servidor
**Project Type**: web estática + módulo WebAssembly
**Performance Goals**: el `.wasm` pesa menos de 400 KB y carga antes de pintar Panorama (SC-004)
**Constraints**: plan Spark, costo cero; funciona sin conexión (el service worker guarda el `.wasm`);
si el `.wasm` no carga, la app sigue con el JS de siempre
**Scale/Scope**: ~35 funciones puras de 4 archivos (ver [contracts/nucleo.md](contracts/nucleo.md))

## Constitution Check

| Principio | Cumple | Cómo |
|---|---|---|
| I. Costo cero, Spark | Sí | WebAssembly corre en el navegador; se publica en Firebase Hosting como un archivo más |
| II. Una persona, varias droguerías | Sí | No toca cuentas ni la separación por droguería |
| III. Derivados no se contradicen | Sí, refuerza | Orden de retiro y conciliación salen de la misma función en Rust (`recuperado`, `consumida`) |
| IV. Formatos oficiales tal cual | Sí | El checklist REGISTRO_004 se mueve con sus 291 ítems sin editar; la impresión sigue en JS y el rediseño no toca lo impreso |
| V. Entrada desde Sentinel por Drive | Sí | El escaneo sigue igual; solo cambia quién lee el código del nombre |
| VI. Regresión antes de dar por hecho | Sí | `regression.js` imprime `OK` con Rust activo, más la paridad por pieza |
| Dependencia nueva se pregunta | Sí | Target wasm32 y `serde_json` aprobados por el usuario el 2026-12-03 |
| Interfaz: spec antes del boceto; aprobado, se aplica completo | Sí | Boceto aprobado como calca el 2026-12-03; letra Inter (se carga de Google Fonts y se guarda en la caché del SW) |

Sin violaciones; no hace falta Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/003-reescritura-rust/
├── spec.md · plan.md · research.md · data-model.md · quickstart.md
├── contracts/nucleo.md      # funciones que pasan a Rust, con su firma JS
├── contracts/interfaz.md    # dónde queda cada función actual en el boceto
└── boceto.html              # referencia visual que la app calca (FR-009)
```

### Source Code (repository root)

```text
rust/                        # crate bpa-nucleo (nuevo)
├── Cargo.toml
├── src/
│   ├── lib.rs               # alloc/llamar/salida_*: JSON entra, JSON sale
│   ├── fechas.rs            # dias, edoc, ecap, queHacer, scoreCumplimiento
│   ├── codigos.rs           # normalizeCode, isStandardCode, codigoFlexible, versionFromName, finVigencia…
│   ├── retiro.rs            # consumida, recuperado, distribuida, enAlmacen, nroDoc
│   ├── actas.rs             # checklistOficial, hallazgos, aplicarHallazgos, formatoActa, leerActa
│   └── cronograma.rs        # analizarFilasCronograma, parseFechaTexto
└── casos/                   # casos grabados del JS (entrada → salida), uno por función

js/rust/bpa_nucleo.wasm      # compilado con rust/compilar.cmd y versionado (Hosting no compila)

js/nucleo.js                 # nuevo: carga el .wasm y expone BPAPLUS.nucleo.listo (promesa)
js/domain.js · js/retiro.js · js/drive.js   # cada función migrada delega en BPAPLUS.nucleo si está listo
index.html · movil-app/src/legacy.js        # cargan el núcleo sin esperarlo (mismo resultado con JS)
sw.js · movil-app/vite.config.js             # agregan el .wasm y la letra a la caché sin conexión
styles.css                                   # se reescribe con los tokens del boceto
js/app.js · js/views.js · js/ui.js           # el HTML que arman sigue la organización del boceto
movil-app/src/App.jsx · app.css              # misma apariencia que la vista de 375 px del boceto
```

**Structure Decision**: un solo crate en `rust/`, sin workspace. El JS existente queda como
respaldo y como referencia de comportamiento hasta que el usuario apruebe retirarlo (FR-012).

## Fases de implementación (para `/speckit-tasks`)

Cada fase es una pieza independiente que se puede publicar sola (FR-014). Orden por riesgo/valor:

1. **Base**: crate, build a `js/rust/`, `js/nucleo.js`, carga en web y móvil, caché del SW, caída al JS.
2. **Fechas y estados** (`domain.js`): `dias`, `edoc`, `ecap`, `queHacer`, `scoreCumplimiento`.
3. **Retiro** (`retiro.js`): cifras derivadas y numeración de cartas y órdenes.
4. **Códigos del escaneo** (`drive.js`): lectura de código, revisión, versión y vigencia del nombre y del encabezado. La extracción de texto (mammoth, JSZip, pdf.js) sigue en JS.
5. **Actas** (`domain.js`): checklist, hallazgos y el archivo del sub-programa (`formatoActa` / `leerActa`).
6. **Cronograma** (`drive.js`): meses fusionados y duplicados.
7. **Interfaz · base**: tokens, letra, lateral con pie, selector de droguería, barra inferior y «Más», estados (vacío, carga, error, éxito, aviso).
8. **Interfaz · secciones**: una por sección, en el orden del lateral, cada una con su fila de `contracts/interfaz.md` comprobada.
9. **Interfaz · formularios y diálogos**: estilo de campos; formato propio y revisar cronograma a página completa.
10. **Interfaz · móvil**: `movil-app` con la apariencia de 375 px.
11. **Cierre**: paridad con el respaldo real, `regression.js` (se ajustan sus selectores si el HTML cambió, sin cambiar lo que comprueba), prueba con clics a 1920 y 375 px en web y móvil, y la tabla de `contracts/interfaz.md` completa.

Las fases 2–6 (Rust) y 7–10 (interfaz) no tocan los mismos archivos ; se pueden avanzar en paralelo.

## Complexity Tracking

Sin entradas.
