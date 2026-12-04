# Contrato: funciones que pasan a Rust

La firma JS de cada función **no cambia**: quien la llama (web, móvil, `regression.js`) no se
entera. `js/nucleo.js` traduce a texto JSON y llama a la exportación de Rust del mismo nombre.

| Fase | Archivo JS | Funciones |
|---|---|---|
| 2 | `js/domain.js` | `dias`, `edoc`, `ecap`, `queHacer`, `scoreCumplimiento`, `criterioDeDoc`, `numeroEnNombre`, `normTxt` |
| 3 | `js/retiro.js` | `consumida`, `recuperado`, `distribuida`, `enAlmacen`, `nroDoc`, `anio` |
| 4 | `js/drive.js` | `normalizeCode`, `isStandardCode`, `codigoFlexible`, `codigoFromName`, `leerCodigo`, `versionFromName`, `finVigencia`, `tipoFromName`, `areaFromName`, `standardName`, `asignarCodigos` |
| 5 | `js/domain.js` | `checklistOficial`, `actaNueva`, `clave`, `hallazgos`, `sevOf`, `aplicarHallazgos`, `formatoActa`, `leerActa` |
| 6 | `js/drive.js` | `parseFechaTexto`, `analizarFilasCronograma` |

## Forma de cada llamada

```text
JS:   BPAPLUS.domain.edoc(doc)                      (sin cambios)
      → nucleo.listo ? nucleo.llamar('edoc', [doc], isoHoy()) : edocJs(doc)
Rust: llamar(ptr, len) recibe {"f":"edoc","a":["<doc en JSON>"],"hoy":"AAAA-MM-DD"}
      y despacha a pub fn edoc(doc_json: &str, hoy: &str) -> String
```

- Entrada y salida: texto JSON. Errores de Rust → la función JS cae a su versión JS y lo anota en
  la consola (no rompe la pantalla).
- «Hoy» siempre llega desde el JS.

## Carga

`js/nucleo.js` expone `BPAPLUS.nucleo = { listo, version, cargando, cargar(url), llamar, FALLA }`.
`index.html` y `movil-app/src/legacy.js` llaman a `cargar(...)`; la app **no espera**: hasta que
carga (milisegundos) las funciones usan el JS, que da el mismo resultado.
