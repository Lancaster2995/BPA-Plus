# Implementation Plan: App móvil con las funciones de la web

**Branch**: `feat/crear-diapositiva` | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

## Summary

Agregar al móvil (`movil-app/`) Retiro de mercado, Capacitaciones, programa de Autoinspecciones e
Información del almacén, con las mismas reglas y los mismos registros que la web. Se reutilizan
los scripts de la web (`js/domain.js`, `js/retiro.js`) importados por `legacy.js`; el móvil solo
dibuja otra interfaz.

## Technical Context

**Language/Version**: JavaScript (ES2020), React 18.3.1 en el móvil; scripts clásicos `window.BPAPLUS.*` en la web
**Primary Dependencies**: Vite 8.2.0, vite-plugin-pwa 1.3.0 (sin dependencias nuevas)
**Storage**: Firestore con caché offline (`js/db.js`); IndexedDB en modo demo
**Testing**: `npm --prefix movil-app run check`; regresión web `../bpa-plus-test/regression.js`; clics reales en `npm run demo` a 375 px y 1920 px
**Target Platform**: PWA en el teléfono (bpa-db.web.app/movil/)
**Constraints**: Firebase Spark; ninguna acción espera al servidor; sin scroll horizontal a 375 px

## Constitution Check

| Principio | Cumple |
|---|---|
| I. Spark | Sí: solo Firestore desde el cliente, como hoy |
| II. Una persona, varias droguerías | Sí: todo se filtra por la droguería activa (`e`) |
| III. Derivados no se contradicen | Sí: `recuperado` y `distribuida` se exportan de `retiro.js` y el móvil los usa; los nombres de los documentos salen de `retiro.documentos` |
| IV. Formatos oficiales | No se tocan |
| V. Sentinel por Drive | No aplica |
| VI. Regresión | Se corre la de la web (cambia el export de `retiro.js`) y el check del móvil |

## Diseño

- **Navegación** (`Tabs`): 5 destinos: Panorama · Acta · Documentos · Retiro · Más. «Más» es una
  pantalla con filas a Capacitaciones, Información del almacén, Abrir la versión web.
- **Rutas** (`data.js` `ruta`): `#/retiro`, `#/retiro/ficha/<id>`, `#/retiro/nuevo`, `#/retiro/editar/<id>`,
  `#/mas`, `#/capacitaciones` (+ `/nueva`, `/editar/<id>`), `#/almacen`,
  `#/actas` gana el programa: `#/actas/programar`, `#/actas/insp/<id>` (ficha), `#/actas/insp/<id>/editar`.
- **Retiro**: lista + ficha en `Hoja` (datos, recuperado, documentos por nombre, archivos a Drive,
  «Imprimir en la web»). Formulario de pantalla completa con las secciones de la web (Producto,
  Carta del fabricante, Destinatarios como tarjetas, Cierre y eficacia). Se guarda con `guardar`.
  Sin LogisticS, sin eliminar, sin «Cargar expediente».
- **Capacitaciones**: control segmentado de 4 filtros, filas con «Realizada»/«Pendiente», formulario
  (tema, área, frecuencia, fecha, participantes con nota 0–20). Materiales y formato de asistencia
  quedan en la web. Eliminar con deshacer (`DB.del` y volver a `put`).
- **Autoinspecciones**: en la pantalla Acta, segmentado «Actas · Programa». Programa con filtros
  Pendientes/Realizadas, ficha en `Hoja` con Iniciar/Seguir acta, Registrar resultado (fecha,
  hallazgos, resultado), Editar, Eliminar con deshacer.
- **Información del almacén**: formulario con los campos de `vInformacionAlmacen` y sus validaciones.
- `legacy.js` importa `js/retiro.js` (solo usa `domain` y `ui`; `actas` y `store` se piden al imprimir).

## Project Structure

```text
js/retiro.js              # export recuperado, distribuida
movil-app/src/legacy.js   # importa retiro.js, exporta R
movil-app/src/data.js     # rutas nuevas
movil-app/src/App.jsx     # pantallas nuevas
movil-app/src/app.css     # estilos de filtros de 4, tarjetas de destinatario
movil-app/scripts/check.mjs # aserciones de rutas nuevas
```
