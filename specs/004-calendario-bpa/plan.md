# Implementation Plan: Calendario BPA

**Branch**: `004-calendario-bpa` | **Date**: 2026-12-07 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `specs/004-calendario-bpa/spec.md`

## Summary

Una sección **Calendario** por droguería, en la web y en la móvil. Muestra las tareas periódicas que
mandan los POE, con su fecha. Se pueden marcar como hechas o reprogramadas. Las fechas entran al
sistema de avisos push que ya existe. Además, la sección descarga los programas anuales oficiales
llenos con P/X/R.

Enfoque: un catálogo de **actividades** por droguería, guardado como un store más de Firestore. Las
**ocurrencias** no se guardan: se calculan de la frecuencia. Solo se guarda la **marca** de cada
ocurrencia (hecha o reprogramada), como pide la constitución III («ningún documento guarda un número
que pueda calcularse»).

Los avisos reusan el camino actual: `alerts.collect` → `avisos.sincronizar` → Worker
`/avisos/sync` → cron de las 08:00. Al Worker solo se le agregan dos tipos de aviso y una regla:
el resumen semanal avisa solo el mismo día. Para los programas se reusa `exportarFormatoDocx`
(JSZip), que ya llena formatos DOCX.

## Technical Context

**Language/Version**: JavaScript ES5 en la web (`js/*.js`, sin build); React 18 + Vite en `movil-app/`; Worker de Cloudflare en ES modules.
**Primary Dependencies**: las que ya están: Firebase Auth + Firestore (compat), JSZip, SheetJS. Ninguna nueva.
**Storage**: Firestore `users/{uid}/calendario` (actividades) y `users/{uid}/calendarioMarcas` (marcas); IndexedDB local con los mismos stores (`db.js` STORES). KV del Worker sin cambios de esquema.
**Testing**: `../bpa-plus-test/regression.js` (jsdom + fake-indexeddb); `node worker/test-avisos.mjs`; `npm run check` en `movil-app/`; prueba manual con clics a 1920 y 375 px; push real en la PC y el teléfono del usuario.
**Target Platform**: Chrome y Edge de escritorio; Chrome Android; Safari iOS 16.4+ con la app en la pantalla de inicio (solo para el push).
**Project Type**: web estática + PWA móvil + Worker.
**Performance Goals**: Calendario se dibuja en < 300 ms con ~60 actividades × 2 años de ocurrencias.
**Constraints**: plan Spark (sin Functions ni Storage); sin servicios nuevos; offline con la caché de Firestore.
**Scale/Scope**: 3 droguerías; Open Medic con ~45 actividades cargadas.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cómo se cumple | Estado |
|---|---|---|
| I. Costo cero (Spark) | Dos stores nuevos en Firestore; el push va por el Worker gratuito ya desplegado. Sin Functions ni Storage. | ✅ |
| II. Una persona, varias droguerías | Actividades y marcas llevan `e` (id de droguería), como el resto. | ✅ |
| III. Derivados no se contradicen | Las ocurrencias y los P/X/R de los programas se calculan de las actividades y las marcas; no se guardan dos veces. Capacitaciones y autoinspecciones ya registradas en sus módulos marcan su ocurrencia sin que haya que marcarla a mano. | ✅ |
| IV. Formatos tal cual | Los programas se llenan sobre el DOCX original de la droguería (REG-028…037) con `exportarFormatoDocx`; solo se escriben P/X/R en las celdas de los meses. | ✅ |
| V. Entrada por Sentinel/Drive | No cambia; los programas se leen del archivo ya cargado en Documentos. | ✅ |
| VI. Regresión | Se agregan casos a `regression.js` (Calendario, marcar, avisos `cal`/`sem`) y a `test-avisos.mjs`; se prueban web y móvil. | ✅ |
| Portafolio: probado como el usuario | Prueba con clics a 1920 y 375 px, y push real en los dos equipos del usuario antes de entregar. | ✅ |
| Interfaz: spec → boceto | El boceto sale de esta spec y se aprueba antes de implementar la UI. | ✅ |

Sin violaciones; Complexity Tracking vacío.

## Project Structure

### Documentation (this feature)

```text
specs/004-calendario-bpa/
├── spec.md
├── plan.md              # este archivo
├── research.md          # decisiones
├── data-model.md        # Actividad, Marca, Ocurrencia
├── quickstart.md        # cómo probarlo de punta a punta
├── contracts/
│   └── avisos.md        # ítems nuevos que la app manda al Worker
├── boceto.html          # boceto de la pantalla (para aprobar)
└── checklists/requirements.md
```

### Source Code (repository root)

```text
js/
├── calendario.js        # NUEVO: ocurrencias(actividad, desde, hasta, marcas) puro + vista Calendario + panel de actividad
├── calendario-om.js     # NUEVO: carga inicial de Open Medic (actividades sacadas de sus POE)
├── db.js                # + stores 'calendario' y 'calendarioMarcas'
├── alerts.js            # + collect() suma ocurrencias 'cal' (mensual o más) y 'sem' (resumen de la semana)
├── app.js               # + NAV { view:'calendario' }, ruta #/calendario, botón de avisos en la vista
├── drive.js             # + programaAnual(actividades, marcas, año, fmt): reusa exportarFormatoDocx
└── views.js             # sin cambios salvo enlazar la vista
styles.css               # + estilos de la vista (lista por grupos y grilla del año)
sw.js                    # + url '#/calendario' al tocar un aviso de calendario
index.html               # + <script src="js/calendario.js">, calendario-om.js
worker/avisos.js         # + KINDS 'cal','sem'; ítem con `solo0` avisa solo el día; url por tipo
worker/test-avisos.mjs   # + casos cal/sem
movil-app/src/
├── App.jsx              # + pestaña/vista Calendario (usa la misma lógica vía legacy.js)
└── legacy.js            # + expone BPAPLUS.calendario
../bpa-plus-test/regression.js  # + casos
```

**Structure Decision**: Se mantiene la estructura actual. La lógica de fechas queda en
`js/calendario.js` como función pura, para que la móvil la use por `legacy.js` (como ya hace con
otras) y para que la spec 003 (Rust) pueda portarla después.

## Complexity Tracking

Sin violaciones.
