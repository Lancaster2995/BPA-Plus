# Tasks: Calendario BPA

**Input**: Design documents from `specs/004-calendario-bpa/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/avisos.md, quickstart.md, boceto.html (aprobado 2026-12-07)

**Tests**: Sí (constitución VI). Casos en `../bpa-plus-test/regression.js`, `worker/test-avisos.mjs` y una autoprueba de `ocurrencias()`.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Agregar `'calendario'` y `'calendarioMarcas'` a `STORES` en `js/db.js`; subir la versión de IndexedDB (data-model.md Actividad, Marca)
- [x] T002 [P] Agregar `<script src="js/calendario.js">` y `js/calendario-om.js` en `index.html`, y los dos archivos al precache de `sw.js`
- [x] T003 [P] Verificar que `firestore.rules` permita las colecciones nuevas bajo `users/{uid}` (regla comodín); si no, agregarlas

## Phase 2: Foundational

- [x] T004 `js/calendario.js`: función pura `ocurrencias(act, desde, hasta, marcas, hoy)` para `diaria|semanal|mensual|meses|cadaN|evento`, con último día hábil por defecto, reprogramación y estado `vencida` (data-model.md Actividad.frec/dia/meses/cada/inicio; Marca.estado/fecha). Autoprueba `calendario.demo()` con asserts
- [x] T005 `js/calendario.js`: `agrupar(ocurrencias, hoy)` → Vencido (solo la última por actividad) · Hoy · Esta semana · Este mes · Próximos 3 meses
- [x] T006 `js/calendario.js`: marca automática por módulo: capacitación o inspección registrada en el período cuenta como hecha (Actividad.modulo; research §6)
- [x] T007 `js/calendario-om.js`: actividades de Open Medic sacadas de `calendario-BPA-OPENMEDIC.md` (con poe, registro, filaPrograma); se cargan una sola vez si la droguería no tiene actividades

## Phase 3: US1 + US2 — Ver y marcar (P1) 🎯 MVP

**Independent Test**: Open Medic › Calendario muestra diciembre 2026 con sus grupos; «Hecha» y «Reprogramar» con clic funcionan y sobreviven a recargar.

- [x] T008 [US1] `js/app.js`: NAV `{ view:'calendario', label:'Calendario', icon:'cal', movil:true }` (Autoinspecciones pasa a «Más» en el celular), ruta `#/calendario`, ícono `cal` en `js/ui.js`
- [x] T009 [US1] `js/calendario.js`: vista Pendientes como en el boceto (lista por grupos + paneles «Todos los días» y «Esta semana»; en el celular esos paneles van primero)
- [x] T010 [US1] Vista «Cuando ocurre» (actividades `evento`) y estado vacío para droguerías sin actividades
- [x] T011 [US2] Hecha / Deshacer / Reprogramar (diálogo con fecha) → `calendarioMarcas` (Marca.id = `act@fechaOriginal`, por, en)
- [x] T012 [P] [US1] `styles.css`: estilos del boceto con los tokens de la app (`.tarea`, `.grupo`, `.chk`, `.anio`, `.avisos`), 1920 y 375 px
- [x] T013 [US1] Casos en `regression.js`: vista con grupos, marcar, deshacer, reprogramar, droguería vacía

## Phase 4: US3 — Avisos push (P1)

**Independent Test**: botón en Calendario → permiso → prueba; el Worker recibe ítems `cal`/`sem`.

- [x] T014 [US3] `js/alerts.js` `collect()`: ocurrencias pendientes `cal` (actividades mensuales o más largas) e ítems `sem` (lunes actual y siguiente, `solo0`) por droguería
- [x] T015 [US3] `js/avisos.js` `lista()`: pasar `solo0` y el id `cal:`/`sem:` (contracts/avisos.md); el panel de Alertas los muestra y al tocarlos lleva a Calendario
- [x] T016 [US3] Banner de avisos en Calendario (apagado / bloqueado con instrucción / activo + «Mandar prueba») usando `avisos.activo()` y `avisos.activar()`
- [x] T017 [P] [US3] `worker/avisos.js`: KINDS + `cal`,`sem`; `solo0` sin hito 7; `url` `#/calendario` si todo es de calendario. Casos en `worker/test-avisos.mjs`
- [x] T018 [US3] `sw.js` y `app.js`: `#/calendario` desde la notificación

## Phase 5: US4 — Editar actividades (P2)

- [x] T019 [US4] Botón «Actividad»: panel para agregar/editar/quitar (nombre, frecuencia, día/meses/cada, inicio, responsable, POE, registro, avisa) con validación junto al campo (data-model.md Validación)
- [x] T020 [US4] Caso en `regression.js`: agregar actividad semestral a otra droguería y verla en sus meses

## Phase 6: US5 — Año y programas (P3)

- [x] T021 [US5] Vista «Año y programas»: grilla P/X/R por año (2026/2027) y filtro por registro
- [x] T022 [US5] `js/drive.js` `programaAnual(fmt, filas, anio)`: abre el DOCX del programa (Documentos de la droguería, por código REG-0xx), ubica la fila por `filaPrograma`/nombre (repetidas por orden) y escribe P/X/R en la columna del mes; avisa si una fila no se encuentra
- [ ] T023 [US5] Botón «Descargar REG-0xx AAAA»; probar con REG-028 y REG-030 de Open Medic reales — *07/12: el llenado se probó con el REG-030 real (P en los meses correctos y año 2027); falta la descarga desde Drive con sesión.*

## Phase 7: Móvil

- [x] T024 `movil-app/src/legacy.js` + `App.jsx`: pestaña Calendario (Pendientes, marcar, avisos) con la misma lógica `BPAPLUS.calendario`; `npm run check`

## Phase 8: Polish

- [x] T025 Prueba con clics a 1920 y 375 px (quickstart.md 3)
- [x] T026 `ESTADO.md`: sección Calendario; `MAPA.md` si aplica
- [ ] T027 (Hosting y Worker desplegados el 14/12, versión 5e026e95; falta activar los avisos en la PC y el teléfono del usuario) Al publicar (cuando el usuario diga): Hosting + `wrangler deploy`; activar avisos en la PC y el teléfono del usuario (quickstart.md 4)

## Dependencies

Setup → Foundational → US1/US2 (MVP) → US3 → US4 → US5 → Móvil → Polish. T012 y T017 en paralelo.

## Implementation Strategy

MVP = Phases 1–3 (ver y marcar); luego avisos (Phase 4), que es la otra mitad del pedido. Publicación una sola vez al cerrar la ronda.
