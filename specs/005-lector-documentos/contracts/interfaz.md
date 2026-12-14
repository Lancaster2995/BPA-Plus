# Contrato: dónde se abre el lector

Interfaz: la del [boceto aprobado](../boceto.html), en `js/lector.js` + estilos en `styles.css`
(prefijo `.lector`). Una sola implementación para web y móvil.

## API de `js/lector.js`

```js
BPAPLUS.lector.abrir(meta, { doc })   // meta = {driveId, name, contentType}; doc = id del registro
BPAPLUS.lector.leido(driveId)         // "Leído n %" o "" — para las listas
BPAPLUS.lector.disponible(driveId)    // true si hay copia sin conexión
```

## Puntos que hoy abren la vista de Drive y pasan al lector (FR-001)

| Dónde | Hoy | Después |
|---|---|---|
| Web · Documentos: vigente, anexos, versiones anteriores, registros (`views.js` `preview()`) | `drive.previewStored` | `lector.abrir` |
| Web · Documentos de inspección (`views.js` `previewInspeccion`, `data-ai-preview`) | `drive.previewStored` | `lector.abrir` |
| Web · Capacitaciones, material (`views.js`, `data-mat`) | `drive.previewStored` | `lector.abrir` |
| Móvil · ficha de documento y documentos de inspección (`App.jsx` `ArchivoLink`) | enlace a Drive en otra pestaña | `lector.abrir` |
| Móvil · material de capacitación (`ArchivoLink`) | enlace a Drive | `lector.abrir` |

`drive.previewStored` queda como respaldo para formatos fuera de los cuatro (p. ej. imágenes):
el lector solo abre `.docx`, `.pdf`, `.xlsx` y `.pptx`.

## Atajos y gestos
← → · AvPág RePág · espacio / Mayús+espacio · Inicio / Fin · Esc (cierra menú, luego el lector) ·
clic o toque en los bordes · deslizar en horizontal (no si hay texto seleccionado) · botón atrás
del teléfono cierra el lector (ruta `?h=lector` en el móvil).
