# Data Model: Lector de documentos

## En la cuenta (Firestore `users/{uid}/…`, vía `db.js`)

### Preferencias de lectura — `meta`, clave `lectorPref`
Se reusa el store `meta` (ya existe, `{k, v}`). Una por cuenta.

| Campo | Tipo | Valores | Por defecto |
|---|---|---|---|
| `tam` | entero | 0–4 (15, 17, 19, 22, 25 px) | 1 |
| `fuente` | texto | `serif` · `sans` | `serif` |
| `interl` | texto | `1.4` · `1.6` · `1.85` | `1.6` |
| `tema` | texto | `claro` · `sepia` · `oscuro` | `claro` |

Validación (Rust, `lectorPref`): valor fuera de rango → por defecto, sin error.

### Lectura de un archivo — store nuevo `lectura`, clave `id` = `driveId`
Uno por archivo abierto. Como la clave es el `driveId`, una versión nueva del documento (otro
archivo en Drive) empieza de cero y no hereda marcadores (US3-2, caso borde «cambio de archivo»).

| Campo | Tipo | Notas |
|---|---|---|
| `id` | texto | `driveId` del archivo |
| `doc` | texto | id del registro dueño (documento, inspección, capacitación) |
| `ancla` | entero | índice del primer bloque de la página donde quedó |
| `bloques` | entero | total de bloques del archivo; «Leído n %» = Rust(`ancla`, `bloques`) |
| `marcas` | lista | `{ancla, texto (≤ 90 car.), nota, fecha}` ordenada por `ancla` |
| `fecha` | texto ISO | última lectura |

No se guarda el porcentaje ni el número de página (constitución III): dependen del tamaño de
letra y de la pantalla.

## Solo en el dispositivo

### Copia sin conexión — Cache API `lector` + `localStorage['lector.copias']`
| Campo | Tipo | Notas |
|---|---|---|
| `id` | texto | `driveId` (también es la clave en la Cache API) |
| `bytes` | entero | tamaño |
| `uso` | texto ISO | último uso; Rust elige qué borrar si la suma pasa 200 MB |

## Solo en memoria (modelo que arma Rust al abrir)

### Bloque
| Campo | Tipo | Notas |
|---|---|---|
| `i` | entero | posición en el documento (es el ancla) |
| `tipo` | texto | `portada` · `h1`–`h3` · `p` · `li` · `tabla` · `img` · `hojaPdf` · `fila` · `lamina` |
| `texto` | texto | texto plano para buscar (vacío en PDF escaneado) |
| `html` | texto | lo que dibuja la web (ya escapado por Rust) |
| `cap` | texto | título del capítulo al que pertenece (barra inferior) |
| `nivel` | entero | 1–3 si es título (índice) |

### Documento abierto
`{formato, bloques[], indice[], sinTexto}`; `sinTexto` = verdadero si ningún bloque tiene texto
(PDF escaneado → «Este PDF no tiene texto para buscar»).

### Paginación
La web devuelve `paginas[i]` = página de cada bloque tras medir. Con eso Rust responde página
actual ↔ ancla, porcentaje, capítulo, si hay marcador en la página y el número de página de cada
resultado de búsqueda y de cada entrada del índice.

## Transiciones del lector
`cerrado → cargando → (error | sinRed | listo)`; `listo` vuelve a paginar (sin cambiar de ancla)
al cambiar letra, interlineado, ancho u orientación; al cerrar guarda el ancla.
