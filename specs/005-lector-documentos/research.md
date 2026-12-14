# Research: Lector de documentos estilo Kindle

**Fecha**: 2026-12-14 · **Spec**: [spec.md](spec.md) · **Boceto aprobado**: [boceto.html](boceto.html)

## R1. Qué parte va en Rust y qué parte no puede

- **Decision**: Rust hace todo el modelo del documento y sus cálculos: convertir cada formato en
  una lista de **bloques** (párrafo, título, tabla, fila de Excel, hoja de PDF, diapositiva), el
  índice, la búsqueda sin tildes, el ancla de posición, el porcentaje, los marcadores por página,
  el reparto de filas de Excel por página y qué copias sin conexión se descartan. El navegador
  solo **dibuja** los bloques y **mide** en qué página cayó cada uno (columnas CSS, como el boceto),
  y le devuelve a Rust esa lista de páginas.
- **Rationale**: partir texto en páginas depende de cómo el navegador dibuja la letra (fuente,
  ancho, guiones); Rust en WebAssembly no tiene acceso a eso. Medir en Rust obligaría a copiar
  las métricas de las fuentes y aun así no cuadraría con lo dibujado. Con la medición en el
  navegador y todas las decisiones en Rust, se cumple «la lógica nueva en Rust» (FR-011) sin que
  un párrafo quede cortado o repetido (SC-005).
- **Alternatives considered**: *paginar en Rust con métricas de fuente propias* (descartado: no
  coincide con lo que se ve, falla SC-005); *todo en JS como el boceto* (descartado: contradice la
  spec 003 y FR-011).

## R2. Cómo se abre cada formato

| Formato | Quién lee el archivo | Qué recibe Rust | Cómo se dibuja |
|---|---|---|---|
| .docx | mammoth (ya cargado en `drive.js`) → HTML | el HTML de mammoth | Rust lo convierte en bloques; texto reacomodable en columnas |
| .pdf | pdf.js (ya cargado) | texto por página + índice del PDF (`getOutline`) | cada página como imagen en `<canvas>`, ajustada a la pantalla |
| .xlsx | SheetJS (ya cargado) | filas por hoja (`sheet_to_json`, `header:1`) | Rust reparte filas por página según el alto que mide la web |
| .pptx | JSZip (ya cargado) abre el zip | el XML de cada diapositiva y sus relaciones | ver R3 |

- **Decision**: reusar las cuatro librerías que `drive.js` ya carga por CDN. No entra ninguna
  librería JS nueva.
- **Rationale**: ya están probadas con los archivos reales del usuario (escaneo de carpeta BPA).

## R3. PowerPoint (.pptx): cómo mostrar una diapositiva

Se compararon cuatro opciones (activas en el último año y con licencia permisiva):

| Opción | Licencia · uso · último cambio | Qué da | Por qué sí / no |
|---|---|---|---|
| **A. Leer el XML en Rust** con [`quick-xml`](https://crates.io/crates/quick-xml) | MIT · muy usado (base de casi todo lector XML en Rust) | Posición y tamaño de cada cuadro de texto, textos con negrita y tamaño, imágenes, fondo sólido | Encaja en el núcleo; dependencia chica y sin `std::fs`; ~60 KB más de `.wasm`. No dibuja gráficos ni SmartArt (se muestran como recuadro «Gráfico: ábrelo descargando») |
| B. [PPTXjs](https://github.com/meshesha/PPTXjs) | MIT · 283 ★ · dic. 2026 | HTML bastante fiel | Requiere jQuery y es lógica en JS: contradice FR-011 |
| C. [PptxViewJS](https://github.com/gptsci/pptxviewjs) | MIT · 26 ★ · dic. 2026 | Dibujo en canvas, fiel | Muy poco uso; lógica en JS |
| D. crate [`pptx-to-md`](https://crates.io/crates/pptx-to-md) | 63 mil descargas · oct. 2026 | Solo texto e imágenes en Markdown | Pierde la disposición; arrastra `rayon` e `image` (pesados para wasm) |

- **Decision**: **A**. JSZip abre el archivo en el navegador; Rust recibe el XML de cada
  diapositiva, lo lee con `quick-xml` y devuelve una lista de formas con posición en EMU,
  convertida a porcentajes de la diapositiva; la web la dibuja con HTML en una lámina 16:9 (o 4:3).
- **Rationale**: es la única que deja la lógica en Rust y cabe en el núcleo. Las capacitaciones del
  usuario salen de `slide-maker` (texto, títulos, imágenes, formas simples), que es justo lo que A
  dibuja bien.
- **Aprobada** por el usuario el 2026-12-14: `quick-xml` 0.42 (MIT, 634 M descargas, última versión
  ago. 2026), sin características por defecto. Compila a `wasm32-unknown-unknown` y `cargo test` sigue
  en verde.

## R4. Dónde se guardan progreso, marcadores y preferencias

- **Decision**: un store nuevo `lectura` en Firestore bajo `users/{uid}` (mismo `db.js`, mismo
  caché sin conexión). Un documento `pref` con las preferencias y uno por archivo (id = `driveId`)
  con ancla, total de bloques y marcadores.
- **Rationale**: sincroniza PC ↔ celular (US3) sin servicios nuevos (constitución I). Usar el
  `driveId` como clave hace que una versión nueva del archivo empiece de cero (US3, escenario 2).
- **Constitución III**: no se guarda el porcentaje. Se guarda el ancla (índice de bloque) y el total
  de bloques; «Leído n %» lo calcula Rust al pintar la lista.

## R5. Copias sin conexión

- **Decision**: los bytes del archivo van a la **Cache API** del navegador (`caches.open('lector')`,
  clave = `driveId`); la lista de copias (tamaño, último uso) va en `localStorage`. Límite 200 MB;
  al pasarlo, Rust decide qué copias borrar (las de uso más antiguo).
- **Rationale**: la Cache API guarda binarios grandes mejor que IndexedDB en Safari de iPhone y ya
  la usa el service worker. No va a la cuenta (solo es local, como dice la spec).
- **Alternatives considered**: *IndexedDB* (funciona, pero en iOS borra antes los datos grandes);
  *guardar en Firestore* (no: los archivos pesan MB y Spark tiene cupo de 1 GB).

## R6. El móvil necesita bajar los archivos de Drive

- **Hallazgo**: hoy el móvil (`movil-app/src/App.jsx`, `ArchivoLink`) abre el enlace de Drive en
  otra pestaña y no carga `js/drive.js`.
- **Decision**: el lector es un solo archivo de interfaz en JS sin framework, `js/lector.js`, que
  usan la web (`views.js`, `drive.previewStored`) y el móvil (`legacy.js` lo importa; `ArchivoLink`
  llama a `BPAPLUS.lector.abrir(meta)`). El móvil carga `drive.js` solo al abrir el primer archivo,
  para bajar con la misma sesión de Google.
- **Riesgo a verificar en quickstart**: el permiso de Google Drive (ventana de Google) en la PWA
  instalada del iPhone y de Android. Si se bloquea, el lector abre desde la copia sin conexión o
  muestra «Abrir en Drive» como hoy.
- **Alternatives considered**: *dos lectores, uno en React y otro en la web* (descartado: doble
  trabajo y las dos versiones se separarían).

## R7. Tamaño del `.wasm`

- **Hallazgo**: `js/rust/bpa_nucleo.wasm` ya pesa ~1 MB (la meta de la spec 003 era < 400 KB).
- **Decision**: el lector suma solo `quick-xml` (~60 KB). El lector carga después de pintar la app,
  así que no retrasa Panorama. Bajar el peso total queda fuera de esta spec.
