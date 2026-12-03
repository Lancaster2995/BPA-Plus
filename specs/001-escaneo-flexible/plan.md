# Implementation Plan: Escaneo de documentos flexible

**Branch**: `feat/crear-diapositiva` (el runner que se reusa vive acá) | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-escaneo-flexible/spec.md`

## Summary

El escaneo deja de exigir nombres y códigos fijos. Con el runner de la PC abierto, Claude (con la
suscripción de Claude Code, nunca la API) clasifica el lote por tandas: código, nombre, categoría
dentro de los criterios de la droguería, área, versión y duda. Sin runner, las reglas locales
aceptan más variantes (minúsculas y espacios en códigos del nombre, sinónimos de tipo, carpeta
como pista, siglas y criterios de la droguería). Un documento sin código recibe el siguiente
código libre; una categoría nueva se ofrece como criterio. El botón pasa a la cabecera de
Documentos. Detalle de cada decisión en [research.md](research.md).

## Technical Context

**Language/Version**: JavaScript ES2018 en el navegador (sin build); Node 18+ en el runner.

**Primary Dependencies**: ninguna nueva. Runner: `node:http`, `node:child_process` y el CLI
`claude` 2.1.x ya instalado. Web: lo que ya carga `js/drive.js` (pdf.js, mammoth, xlsx).

**Storage**: Firestore, sin cambios de esquema (`dg.criterios` y `dg.siglas` ya existen).

**Testing**: `../bpa-plus-test/regression.js` (jsdom, imprime `OK`) + prueba manual del
[quickstart](quickstart.md) con clics reales a 1920 y 375 px.

**Target Platform**: Chrome/Edge en Windows (la PC del usuario); el runner en esa misma PC.

**Project Type**: web estática + servicio local.

**Performance Goals**: 50 documentos clasificados con Claude en < 3 min; sin runner, el escaneo
no espera más de 1,5 s por Claude.

**Constraints**: costo cero (sin API de pago); el texto va a Claude solo con la cuenta del usuario;
sin herramientas para el agente que clasifica.

**Scale/Scope**: lotes de hasta 300 archivos (tope actual de `localFiles`/`filesInFolder`).

## Constitution Check

| Principio | Cumple | Cómo |
|---|---|---|
| I. Costo cero (Spark) | Sí | Ni Functions ni Storage ni API paga: la suscripción por el runner local |
| II. Una persona, varias droguerías | Sí | Criterios y siglas por droguería, como hoy |
| III. Derivados no se contradicen | Sí | No se guardan números calculables; el criterio sale del tipo |
| IV. Formatos oficiales | N/A | No toca checklists |
| V. Entrada desde Sentinel por Drive | Sí | El escaneo sigue leyendo la carpeta «BPA Plus»; solo cambia la clasificación |
| VI. Regresión | Sí | Se corre al final; se actualizan los asserts del menú y se suman los de reglas flexibles |
| Probado como el usuario | Pendiente | Requiere renovar el login del CLI (`claude setup-token`) para el camino con Claude |
| Buscar antes de escribir | Sí | No hay librería nueva: se reusa el runner y el CLI ya instalado |
| No elegir servicios sin preguntar | Sí | Ningún servicio nuevo |

Post-diseño: sin violaciones; no hace falta Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/001-escaneo-flexible/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/runner-clasificar.md
└── tasks.md            (lo crea /speckit-tasks)
```

### Source Code (repository root)

```text
runner/diapositivas.mjs   + GET /salud, POST /clasificar, cola propia de clasificación
js/drive.js               reglas flexibles (código, tipo, área), clasificarConClaude por tandas,
                          código asignado, criterio nuevo en el paso de siglas, ficha con «vía»,
                          aviso de disponibilidad y avance en el panel
js/views.js               botón «Escanear documentos» en la cabecera de Documentos
js/app.js                 sale del menú de la cuenta; etiqueta nueva en paleta y aviso
styles.css                solo si la cabecera no entra a 375 px
README.md, ESTADO.md      cómo funciona ahora y cómo se inicia el runner
../bpa-plus-test/regression.js   asserts del menú, del botón y de las reglas flexibles
```

**Structure Decision**: se extienden los archivos que ya hacen cada cosa; no se crea ningún
archivo de código nuevo. Otra sesión está editando el cronograma en `js/drive.js`,
`worker/index.js` y `styles.css` en este mismo checkout: los cambios de esta función van en
otras funciones y se hacen con ediciones puntuales, sin reescribir archivos.
