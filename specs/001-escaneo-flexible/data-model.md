# Data Model: Escaneo de documentos flexible

No hay entidades nuevas en Firestore. Cambian el borrador del escaneo (vive solo en memoria) y,
si la persona acepta, `dg.criterios` y `dg.siglas` (ya existen).

## Borrador (documento escaneado, en memoria)

Lo que ya tiene (`analizarArchivo` en `js/drive.js`): `codigo`, `nombre`, `tipo`, `area`,
`version`, `rev`, `role`, `_file`, `_fileName`, `_folderName`, `_origen` (`nombre`|`texto`|`ia`),
`_nuevas`, `_lleno`, `_ia`.

Campos nuevos (todos con guion bajo: `driveImport` los descarta al guardar):

| Campo | Qué es | Reglas |
|---|---|---|
| `_texto` | extracto del documento (1.200 caracteres) para Claude | no se guarda |
| `_via` | `claude` o `reglas` | se muestra en la ficha (FR-013) |
| `_duda` | duda que escribió Claude | si no está vacía, la ficha va a «Revisar» |
| `_asignado` | el código lo propuso la app | ficha en «Revisar», no bloquea (FR-017) |
| `_criterioNuevo` | categoría de Claude que ningún criterio nombra | se ofrece antes de la revisión (FR-018) |
| `_sigla` | sigla de tipo que propone Claude | solo para armar un código asignado |

Validaciones al tomar lo que dice Claude:

- `codigo` solo si es estándar (`isStandardCode`) y aparece escrito en el nombre, la carpeta o
  el texto (comparando sin signos); si no, se descarta.
- `tipo` y `nombre` se recortan (60 y 120 caracteres); `version` entero > 0; `area` 60 caracteres.
- `categoria` fuera de `dg.criterios` → `_criterioNuevo`.

## Droguería (ya existe)

- `criterios: string[]` — se le suma un criterio nuevo aceptado.
- `siglas: { [sigla]: { s, k: 'tipo'|'area' } }` — se le suman siglas nuevas (incluidas las de
  códigos asignados) por el paso de siglas que ya existe.
