# Contrato: funciones nuevas del núcleo (Rust)

Se agregan a `despachar()` en `rust/src/lib.rs` (módulo nuevo `rust/src/lector.rs`) y se llaman
desde `js/lector.js` con `BPAPLUS.nucleo.llamar(nombre, args)`, igual que las de la spec 003.
Entradas y salidas en JSON. Cada una tiene su archivo en `rust/casos/<nombre>.json` y entra en
`cargo test` (constitución VI).

| Función | Entrada | Salida |
|---|---|---|
| `lectorDocx` | HTML de mammoth | `{bloques, indice, sinTexto}` — un bloque por `h1–h3`, `p`, `li`, tabla, imagen; HTML limpio y escapado |
| `lectorPdf` | `[{texto}]` por página, índice de pdf.js (`[{titulo, pagina, hijos}]` o `null`) | `{bloques, indice, sinTexto}`; sin índice → una entrada por página |
| `lectorXlsx` | `[{hoja, filas: [[celda…]]}]` | `{bloques, indice}` — una fila = un bloque; la fila 1 de cada hoja es el encabezado |
| `lectorXlsxPaginas` | `{bloques, filasPorPagina}` | `[{hoja, desde, hasta}]` — páginas de filas, sin mezclar hojas |
| `lectorPptx` | `{tamano: {cx, cy}, laminas: [{xml, rels, imagenes}]}` | `{bloques, indice}`; cada lámina trae `formas: [{tipo, x, y, w, h (en %), texto, runs, img, relleno}]` |
| `lectorBuscar` | `{bloques, q}` | `[{i, ini, largo, antes, coincide, despues}]` — sin mayúsculas ni tildes (reusa `nfd_tabla`), posiciones en el texto original |
| `lectorPagina` | `{paginas, ancla}` | página que contiene el ancla |
| `lectorAncla` | `{paginas, pagina}` | primer bloque de esa página |
| `lectorEstado` | `{paginas, pagina, bloques, marcas}` | `{total, pct, cap, marcada}` para la barra inferior y el botón de marcador |
| `lectorLeido` | `{ancla, bloques}` | porcentaje entero para «Leído n %» |
| `lectorMarcar` | `{marcas, paginas, pagina, bloques}` | marcas nuevas: quita la de esa página o agrega una con el texto del primer bloque |
| `lectorPref` | objeto cualquiera | preferencias válidas (fuera de rango → por defecto) |
| `lectorPurgar` | `{copias, limite}` | ids de copias a borrar, la de uso más antiguo primero |

Errores: entrada que no es el tipo esperado → `Err("lectorX: …")`; `js/lector.js` muestra el
estado «No se pudo abrir el archivo» con «Descargar».
