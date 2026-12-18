# Tasks: Archivos de Drive con solo la sesión de BPA Plus

**Input**: Design documents from `specs/006-drive-con-sesion/`
**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/worker-drive.md](contracts/worker-drive.md), [quickstart.md](quickstart.md)

**Tests**: la spec no pide TDD. La constitución (principio VI) exige que `regression.js` dé `OK`
y que se pruebe como el usuario; por eso hay tareas de regresión y de quickstart, no suites
nuevas.

«Ajustes» de la spec = el menú de cuenta (donde está «Cerrar sesión»): web `js/app.js`, móvil
`movil-app/src/App.jsx`. No hay pantalla de Ajustes aparte.

## Phase 1: Setup

- [X] T001 Agregar a `worker/wrangler.toml` el comentario del secreto nuevo (`npx wrangler secret put GOOGLE_CLIENT_SECRET`) junto a los de Anthropic y VAPID; sin binding nuevo (se reusa el KV `AVISOS`/`CUPO`, ver data-model.md)
- [X] T002 [P] Crear `worker/drive.js` vacío con su cabecera (qué hace y por qué vive aparte de `index.js`, como `worker/avisos.js`) y la constante del Client ID de Sentinel copiada de `js/drive.js` (`CLIENT_ID`)

---

## Phase 2: Foundational (bloquea las tres historias)

- [X] T003 En `worker/drive.js`: `leerConexion(env)` / `guardarConexion(env, c)` / `borrarConexion(env)` sobre la clave KV `drive/conexion` con los campos de data-model.md (`Conexión de Drive.refreshToken`, `.email`, `.uid`, `.conectado`); `borrarConexion` también borra `drive/acceso`
- [X] T004 En `worker/drive.js`: `tokenDeAcceso(env)` que usa la caché en memoria y la clave KV `drive/acceso` (data-model.md `Token de acceso.token`, `.vence`; renueva si faltan < 60 s) y, si hace falta, renueva con `POST https://oauth2.googleapis.com/token` (`grant_type=refresh_token`, `GOOGLE_CLIENT_SECRET`); ante `invalid_grant` llama a `borrarConexion` y lanza `ErrorHttp(409, 'Drive no está conectado.')` con `codigo: 'drive-desconectado'`
- [X] T005 En `worker/drive.js`: `pasarAGoogle(request, env, uid)` según contracts/worker-drive.md «Paso a Google»: solo `/g/drive/v3/*` y `/g/upload/drive/v3/*` (otra ruta → 404 sin tocar Google), `uid` distinto de `Conexión de Drive.uid` → 403, sin conexión → 409; reenvía método, query, cuerpo en flujo y las cabeceras listadas; reemplaza `Authorization`; devuelve el cuerpo en flujo y reescribe `Location` de `https://www.googleapis.com/` a `<origen del worker>/g/`
- [X] T006 En `worker/index.js`: ampliar `cors()` (métodos `GET, POST, PUT, PATCH, DELETE, OPTIONS`; cabeceras `Content-Range, X-Upload-Content-Type, X-Upload-Content-Length, Range`; `Access-Control-Expose-Headers: Location, Content-Range`), y en `fetch` enrutar `pathname` que empiece con `/g/` a `pasarAGoogle` después de `verificarToken`, antes del chequeo `POST`/JSON de las rutas actuales; que `ErrorHttp` pueda llevar `codigo` en la respuesta JSON
- [X] T007 En `js/cloud.js`: exportar `idToken()` (lo que hoy hace `callFn` con `auth.currentUser.getIdToken()`, con el mismo error «La sesión no está iniciada.») y que `callFn` lo use
- [X] T008 En `js/drive.js`: `driveFetch(url, opciones)` que cambia el prefijo `https://www.googleapis.com/` por `BPAPLUS_CONFIG.workerUrl + '/g/'`, pone `Authorization: Bearer <cloud.idToken()>`, y traduce 409 `drive-desconectado` → error «Drive no está conectado.», 404 de archivo → «El archivo ya no está en Drive», fallo de red sin conexión → «Sin conexión» (FR-011)
- [X] T009 En `js/drive.js`: reemplazar las ~10 llamadas `ensureAuth().then(fetch('https://www.googleapis.com/...'))` por `driveFetch` (en `api`, `downloadBinary`, exportación de Google Docs, `appFolder`, `driveUpload` —incluido el `PUT` a la sesión `Location`, que ya viene reescrita—, el `PATCH` de la línea ~752 que hoy exige `isConnected()`, `renombrarArchivos`, `descargarZip`, `deleteStored` y el `about` del correo); borrar `ensureAuth`, `isConnected`, `state`, `recordar`, el diálogo «La sesión de Google venció» y `CLAVE_ACCESO`, dejando un `localStorage.removeItem('bpa-plus-drive')` al cargar (FR-008); `SCOPE` y `CLIENT_ID` quedan para T014

**Checkpoint**: con una conexión cargada a mano en el KV local (`wrangler dev`), la web ya habla con Drive solo con la sesión de BPA Plus.

---

## Phase 3: User Story 1 — Abrir un documento en una PC nueva sin Google (P1) 🎯 MVP

**Goal**: ver y descargar cualquier archivo con solo la sesión de BPA Plus, en web y móvil.
**Independent Test**: incógnito, login en BPA Plus, abrir PDF, DOCX, XLSX e imagen y descargar: 0 ventanas de Google (quickstart escenarios 3, 6, 7).

- [X] T010 [US1] En `js/drive.js` `previewStored`: quitar el `iframe` a `drive.google.com/.../preview`; imágenes → `<img>` con `URL.createObjectURL` del blob de `downloadBinary` (revocar al cerrar el diálogo); otros tipos que el lector no lee → el aviso actual con «Descargar» (research R5)
- [X] T011 [US1] Revisar que `downloadStored` y `descargarZip` en `js/drive.js` y la caché sin conexión de `js/lector.js` (Cache API «lector») funcionen con `driveFetch` sin cambios de lógica; sin conexión, lo guardado se abre y lo demás muestra «Sin conexión»
- [X] T012 [US1] Actualizar `../bpa-plus-test/regression.js`: la prueba de la línea ~207 espera `<img>` con `src` `blob:` en vez del `iframe` de Drive; donde se simula Drive, simular `driveFetch`/`downloadBinary` en vez del token de Google
- [X] T013 [US1] Probar en el móvil (`movil-app`, `npm run dev`, 375 px) que `B.lector.cargarDrive` en `movil-app/src/legacy.js` sigue funcionando con el `js/drive.js` nuevo; corregir solo si algo se rompe

**Checkpoint**: US1 funciona sola si la conexión ya está guardada.

---

## Phase 4: User Story 2 — Escanear, importar y subir sin Google (P1)

**Goal**: escaneo de la carpeta BPA, importación, subida de hasta 25 MB, reemplazo, renombrado y borrado por el worker.
**Independent Test**: quickstart escenarios 4, 5 y 10 en incógnito.

- [x] T014 [US2] Verificar con `wrangler dev` que la subida reanudable de `driveUpload` en `js/drive.js` completa un archivo de ~20 MB pasando el `PUT` por `/g/upload/...` (flujo, sin cargarlo entero en memoria) y que el reintento por 404 de sesión abre otra; corregir `pasarAGoogle` en `worker/drive.js` si Google rechaza alguna cabecera
- [ ] T015 [US2] Verificar `carpetasSentinel`, `filesInFolder`, `importPanel`, `cronogramaPanel` y `linkPanel` en `js/drive.js` en incógnito; los archivos movidos por Sentinel a «BPA Plus» aparecen igual (FR-004, FR-005)

**Checkpoint**: US1 y US2 juntas cubren todo FR-001.

---

## Phase 5: User Story 3 — Autorizar la cuenta de Drive una sola vez (P2)

**Goal**: conectar, ver y desconectar la cuenta dueña desde BPA Plus.
**Independent Test**: quickstart escenarios 1, 2 y 9.

- [X] T016 [US3] En `worker/drive.js` + rutas en `worker/index.js`: `/drive/conectar` (canje del código con `redirect_uri: 'postmessage'`, exige `refresh_token`, lee el correo con `drive/v3/about`, guarda data-model.md `Conexión de Drive.refreshToken`, `.email`, `.uid`, `.conectado`; 403 si ya hay otro `uid`), `/drive/estado` y `/drive/desconectar` (revoca en `https://oauth2.googleapis.com/revoke` y borra), con los cuerpos y errores de contracts/worker-drive.md
- [X] T017 [US3] En `js/drive.js`: `conectarDrive()` con `google.accounts.oauth2.initCodeClient` (`client_id: CLIENT_ID`, `scope: SCOPE`, `ux_mode: 'popup'`, `access_type: 'offline'`, `prompt: 'consent'`) que manda el código a `cloud.callFn('drive/conectar', { code })`; exportarla junto con `estadoDrive()` y `desconectarDrive()` en `BPAPLUS.drive`
- [X] T018 [US3] En `js/drive.js`: cuando `driveFetch` recibe «Drive no está conectado», mostrar un diálogo (`UI.dialog`) con ese texto y el botón «Conectar Google Drive» que llama a `conectarDrive()` y reintenta la acción; un solo diálogo aunque fallen varios pedidos a la vez (FR-006)
- [X] T019 [P] [US3] En `js/app.js`, menú de cuenta (junto a «Cerrar sesión», líneas ~137–204): fila «Google Drive: <correo>» o «Google Drive: no conectado», con «Conectar» o «Desconectar» (FR-007)
- [X] T020 [P] [US3] En `movil-app/src/App.jsx`, menú de cuenta (junto a «Cerrar sesión», línea ~1463): la misma fila y los mismos botones, usando `B.lector.cargarDrive()` para llegar a `estadoDrive/conectarDrive/desconectarDrive`

**Checkpoint**: las tres historias andan de punta a punta en local.

---

## Phase 6: Polish & cross-cutting

- [X] T021 [P] Actualizar `README.md` («Conectar Google Drive», «Privacidad») y `ESTADO.md` con el camino nuevo: el navegador ya no pide Google; el worker guarda el permiso del dueño
- [X] T022 [P] Actualizar `Desktop/Claude Core/MAPA.md`, entrada «Recepcion y envio universal de documentos» y la línea de BPA Plus en el envío: BPA Plus usa el Client ID de Sentinel desde el worker con clave secreta propia; las demás apps siguen igual
- [x] T023 Pedirle al usuario los pasos «Una sola vez» de quickstart.md (estado In production, clave secreta nueva, `wrangler secret put`); Claude no escribe la clave
- [ ] T024 Correr quickstart.md completo con clics y teclado reales en incógnito, a 1920 px y a 375 px (web y móvil), incluido el escenario 8 (sin token / otra cuenta → 401/403)
- [X] T025 `cd ../bpa-plus-test && node regression.js` → `OK` (web y móvil)
- [x] T026 Al cerrar la ronda y con el «publica» del usuario: `wrangler deploy` del worker, después `firebase deploy --only hosting`; conectar Drive enseguida en producción y abrir un archivo en incógnito

---

## Dependencies & Execution Order

- Setup (T001–T002) → Foundational (T003–T009) → historias.
- US1 (T010–T013) y US2 (T014–T015) dependen solo de Foundational; se pueden hacer en cualquier orden.
- US3 (T016–T020) depende de Foundational. Mientras no esté, US1/US2 se prueban con la conexión cargada a mano en el KV local.
- Polish al final; T023 (pasos del usuario) puede pedirse en cuanto termine Foundational, para no esperar al final.

### Paralelo

- T002 con T001.
- T019 (web) con T020 (móvil): archivos distintos.
- T021 con T022: documentos distintos.
- El resto toca `worker/drive.js` o `js/drive.js` y va en orden.

## Implementation Strategy

1. **MVP** = Foundational + US1 + US3 mínimo (T016–T018): ya se abren archivos en cualquier PC.
2. Sumar US2 (subidas y escaneo) y verificarla.
3. Menú de cuenta (T019–T020), documentación, quickstart, regresión y publicación en una sola ronda.
