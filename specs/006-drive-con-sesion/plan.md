# Implementation Plan: Archivos de Drive con solo la sesión de BPA Plus

**Branch**: `006-drive-con-sesion` (sin rama propia) | **Date**: 2026-12-17 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/006-drive-con-sesion/spec.md`

## Summary

Hoy cada navegador pide su propio permiso de Google para tocar archivos. Con este cambio, el
worker `bpa-plus` (Cloudflare, gratis, ya verifica la sesión de Firebase) guarda una vez el
permiso largo de la cuenta dueña y reenvía a Google los pedidos de `drive.js`. El cliente cambia
un solo punto: en vez de llamar a `www.googleapis.com` con un token de Google, llama a
`<workerUrl>/g/...` con el token de la sesión de BPA Plus. Detalle en [research.md](research.md).

## Technical Context

**Language/Version**: JavaScript (ES5 en `js/`, módulo ES en el worker); React/Vite en `movil-app/`

**Primary Dependencies**: Google Identity Services (ya cargada), Cloudflare Workers + KV (ya en uso). Sin dependencias nuevas.

**Storage**: KV del worker (namespace existente) para la conexión; secreto de Cloudflare para la clave del cliente de Google ([data-model.md](data-model.md))

**Testing**: `../bpa-plus-test/regression.js` (Playwright, web y móvil) + escenarios de [quickstart.md](quickstart.md) a mano en el navegador

**Target Platform**: navegador de escritorio (≈1920 px) y móvil (375 px); worker en Cloudflare

**Project Type**: web estática + PWA móvil + un worker

**Performance Goals**: abrir un documento en < 10 s desde el login (SC-001)

**Constraints**: costo cero; archivos hasta 25 MB; solo `drive.file`; Client ID de Sentinel

**Scale/Scope**: un usuario, unas decenas de archivos por escaneo

## Constitution Check

| Principio | Cumple | Cómo |
|---|---|---|
| I. Costo cero (Spark) | Sí | Ni Functions ni Storage: Workers y KV gratis, ya en uso |
| II. Una persona | Sí | El worker solo atiende al `uid` que conectó (R7) |
| III. Documentos derivados | N/A | No cambia ningún dato |
| IV. Formatos oficiales | N/A | |
| V. Entrada desde Sentinel por Drive | Sí | La carpeta «BPA Plus» y el escaneo no cambian; no se crea API entre las apps: el worker habla con Google, no con Sentinel |
| VI. Regresión | Sí | `regression.js` en web y móvil, y se actualiza la prueba del `iframe` (R5) |
| Probado como el usuario | Sí | Escenarios de quickstart en incógnito, 1920 px y 375 px |
| Buscar antes de escribir | Sí | R1: tres proyectos comparados; sin dependencia nueva |
| No elegir servicios sin preguntar | Sí | El usuario aprobó usar el worker (2026-12-17) |
| Concepto entre apps (MAPA.md) | Sí | Se actualiza la entrada «Recepcion y envio universal de documentos»: BPA Plus ya no pide Google en el navegador |

Sin violaciones. Revisado de nuevo después del diseño: sin cambios.

## Project Structure

### Documentation (this feature)

```text
specs/006-drive-con-sesion/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/worker-drive.md
├── checklists/requirements.md
└── tasks.md             # lo crea /speckit-tasks
```

### Source Code (lo que se toca)

```text
worker/
├── index.js        # rutas /drive/conectar|estado|desconectar, paso /g/*, CORS
└── drive.js        # nuevo: canje del código, renovación del token, reenvío a Google
js/
├── drive.js        # driveFetch() reemplaza ensureAuth() y las ~10 llamadas a googleapis;
│                   #   botón «Conectar Google Drive»; imágenes por blob en vez del iframe
├── views.js        # Ajustes: cuenta de Drive conectada + Desconectar
└── cloud.js        # exportar el ID token para driveFetch (hoy está dentro de callFn)
movil-app/src/      # nada: importa js/drive.js; solo se prueba
../bpa-plus-test/regression.js   # prueba del iframe → imagen; driveFetch simulado
README.md, ESTADO.md, ../../MAPA.md   # explicar el nuevo camino
```

**Structure Decision**: se queda la estructura actual; el único archivo nuevo es
`worker/drive.js`, para no mezclar Google con la IA y los avisos en `worker/index.js` (mismo
criterio que `worker/avisos.js`).

## Orden de trabajo

1. Worker: `drive.js` + rutas + CORS; probar con `wrangler dev` y `curl` (escenario 8).
2. Cliente: `driveFetch`, borrar `ensureAuth`, aviso y botón de conexión, Ajustes, imágenes.
3. Usuario: pasos «Una sola vez» del quickstart (clave secreta, estado In production).
4. Quickstart entero en local, web y móvil; regresión `OK`.
5. Publicar al cerrar la ronda: `wrangler deploy` del worker **antes** que Hosting, para que la
   web nueva nunca hable con un worker viejo.

## Riesgos

- **Refresh token que vence a los 7 días** si el proyecto de Google sigue en Testing (R3):
  se revisa en el paso 3 antes de conectar.
- **Clave secreta**: si el cliente de Sentinel no admite agregar otra, hay que preguntar al
  usuario antes de crear otro Client ID (rompe el conector universal).
- **Corte de transición**: entre desplegar y conectar, los archivos muestran «Drive no está
  conectado». Se conecta enseguida después de publicar.

## Complexity Tracking

Sin violaciones que justificar.
