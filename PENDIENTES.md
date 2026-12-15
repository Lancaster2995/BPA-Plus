# Pendientes — BPA Plus

Verificado el **2026-10-03**. Estado completo: [ESTADO.md](ESTADO.md) · encargo:
[ENCARGO-CODEX-1.md](ENCARGO-CODEX-1.md). Esto es sólo lo que queda abierto.

## Estado hoy

- **14/12: Worker desplegado** (`wrangler deploy`, versión `5e026e95`, cron 08:00 Lima). Falta que el usuario active los avisos en su PC y su teléfono (Calendario › «Activar avisos en este equipo») y que llegue el resumen del día siguiente (T027).
- **14/12 (publicado, `CACHE` v109, web y `movil/`):** spec 005 completa — el lector abre Word, PDF, Excel y PowerPoint, con «Aa», «Leído n %», índice, búsqueda, marcadores y copias sin conexión. Falta probarlo en un teléfono real y con sesión (ver «Lector» en Pendiente).
- **13/12 (commiteado): T069 cerrado**, medido en producción (v104). Detalle en «T069» más abajo.
- **11/12 (publicado, v104):** T014, T068 y T073 hechos: Rust da lo mismo con tu respaldo real y las versiones JS se retiraron (web, sub-programa y móvil esperan al wasm; si no carga, avisan que hay que recargar).
- **11/12 (publicado, `046d552`, `CACHE` v103, web y Worker):** T024 y T051 recorridos y marcados. Arreglos: Escape cierra los menús y devuelve el foco (`ui.js`), la ficha lateral ocupa todo el ancho en el móvil (`styles.css`), voseo → tú en 33 textos (web y Worker; el Worker se despliega aparte con Wrangler). Regresión OK.
- **11/12 (publicado, `c7e49b2`, `CACHE` v101, web y `movil/`):** todo lo de abajo marcado «en local»
  del 06/12 al 11/12 (fases 4, 6, 7 y 8, T070, T071, `ponerVigente`). Comprobado en producción: el wasm
  viaja en 273 KB con brotli; con la v101 activa, `codigoFromName` y `checklistOficial` (16 secciones)
  responden desde Rust; el móvil sirve el bundle nuevo. **Falta medir** el tiempo hasta el Panorama en
  frío con tu sesión (T069): Claude in Chrome no estaba conectado.
- **11/12 (en local, sin commit):** fases 6, 7 y 8 de `specs/003-reescritura-rust`.
  Fase 6 (códigos y cronograma en Rust) hecha salvo **T058** (escanear la carpeta con clics).
  Fase 7 (actas en Rust, T059–T063) terminada. Fase 8 (móvil con la apariencia del boceto,
  T064–T067) terminada: web y móvil comparados lado a lado a 375 px con los mismos datos.
  Detalle en las secciones «Núcleo en Rust…», «Fase 7» y «Fase 8» más abajo. Al publicar: subir
  `CACHE` de `sw.js` y desplegar también `movil/`.
- **11/12 (en local, sin commit): T070, prueba sin conexión** (Playwright con la red cortada de verdad).
  - **Web:** el wasm está en la caché del SW. Dos fallos corregidos en `sw.js`: (1) el SDK de Firebase
    (`www.gstatic.com/firebasejs/`) no estaba en la caché del SW; al vaciar el navegador su caché HTTP,
    la web sin red no arrancaba («Failed to fetch dynamically imported module»). (2) La hoja de Google
    Fonts llega opaca (status 0) y el SW solo guardaba status 200: sin red no había letra Inter. Probado:
    sin red y con la caché HTTP vacía abre, Firebase listo e Inter cargada. Va con el `CACHE` nuevo al publicar.
    **13/12, hecho con sesión (producción v104, Playwright con `setOffline`, la cuenta real):** sin red y
    recargando, la web abre las 8 secciones con los mismos datos que con red y el pie dice «Sin conexión ·
    se envía al volver»; el móvil (`/movil/`, 375 px) abre sus 9 pantallas igual. «Nombre comercial» de
    OPEN MEDIC + « (prueba)» + Guardar sin red (web y móvil): sigue tras recargar sin red y, al volver la
    red, el servidor lo tiene (leído desde otro navegador con `getDocsFromServer`). Devuelto a «OPEN MEDIC
    S.A.C.» y comprobado en el servidor. El modo Offline de DevTools no sirve en la pestaña que maneja Claude
    in Chrome (la extensión lo anula): usar Playwright y que el usuario inicie sesión ahí.
    **13/12 (publicado en v105): arreglado que una pestaña abierta pisara cambios de otro equipo.**
    Antes los datos se leían una sola vez al abrir; guardar el formulario viejo devolvía los valores
    anteriores. Ahora web (`alVolver`/`refresh` en `js/app.js`) y móvil (`App.jsx`) releen el servidor al
    volver a la pestaña o la ventana y al volver la red (cada 15 s como mucho). Con un formulario a medio
    escribir no se repinta: los campos no tocados se ponen al día, lo tecleado se queda y sale «Llegaron
    cambios de otro equipo…». Probado con clics y la cuenta real (nombre comercial de OPEN MEDIC, devuelto a su
    valor; «Horario» solo se tecleó sin guardar): web con cambio de pestaña real en Chrome y con la red; móvil
    compilado aparte, con la red. En producción: `bpa-plus-v105` activa y `movil/` con el bundle nuevo.
    **13/12 (publicado en v106): «Sincronizado» ya no miente.** `js/cloud.js` cuenta las escrituras que
    el servidor no confirmó (y las que quedaron en cola de la visita anterior, con `waitForPendingWrites`);
    con alguna, el pie de la web y la barra del móvil dicen «Enviando cambios…» (punto ámbar). Probado con
    clics en web y móvil: guardar sin red → «Sin conexión…»; al volver la red → «Enviando cambios…» →
    «Sincronizado»; también tras recargar con el cambio en cola. Nombre comercial devuelto a su valor.
    En producción: `bpa-plus-v106`.
    **Hecho 14/12:** los paneles abiertos (documento, capacitación, autoinspección, retiro, alertas) se reabren con
    los datos nuevos al llegar cambios de otro equipo, salvo si tienen algo escrito (`UI.refrescarPaneles`).
- **13/12 (publicado en v107):** el móvil (`/movil/`) mostraba en la barra y en el acceso el texto «B+»
  en vez del logo nuevo «b» de la web. `Logo` de `App.jsx` ahora usa `pwa-192.png` (idéntico a
  `icons/icon-192.png`). Los íconos de pestaña y de instalación ya eran los mismos. Probado a 375 px.
  - **Móvil (demo compilado y servido con `vite preview`, 375 px):** wasm en la precaché de workbox; sin
    red abre y responden con clics Panorama, Documentos, Calendario, Capacitaciones, Documentos de
    inspección, Información del almacén, Retiro, Autoinspecciones y Alertas. Un cambio sin red
    («Nombre comercial» + Guardar) sigue tras recargar sin red y al volver la red (se dejó como estaba).
    La letra se guarda desde la segunda carga con red. El demo no sincroniza: el envío a Firestore al
    volver la red también **falta con sesión**. `movil-demo` (Vite dev) no tiene SW: para probar sin red
    hay que compilar el demo (`npx vite build --mode demo --outDir <otra carpeta>`, nunca en `../movil`).
- **09/12 (en producción, datos):** SGC-001 de OPEN MEDIC reemplazado por el corregido (le quedaba
  «PROGRAMACION SEGÚN FIFO» en rojo), misma versión 05; el archivo en Drive es idéntico al de
  `Corregidos para BPA Plus 04-12-2026`. Las 63 fichas de OPEN MEDIC apuntan a archivos sin rojo.
  Las 60 copias de OPEN MEDIC sin ficha (52 con rojo, de las cargas del 03/12) están en la
  papelera de Drive (se recuperan hasta el 08/01/2027).
- **09/12 (en local, sin publicar):** reemplazar el archivo vigente ya no deja copias sueltas en
  Drive. Todo pasa por `ponerVigente` (`drive.js`): versión mayor → «Versiones anteriores»; misma
  versión → el que subió BPA Plus (`uploadedAt`) va a la papelera de Drive; uno vinculado del cliente
  no se toca. Lo usan «Reemplazar archivo» (`storeFile`), el reescaneo y la carpeta de Sentinel
  (`driveImport` en `app.js`, que además comparaba contra la versión del escaneo y nunca archivaba).
  Aviso nuevo en el diálogo. Pruebas: `node test_drive_reemplazo.js`; `regression.js` OK (su
  simulación de Drive ahora da un id por subida). Diálogo probado con clics a 1536 px; a 375 px solo
  medido. **Falta:** probarlo en producción con Drive real (en local Google no da permiso).
- **06/12 (en local, sin publicar):** fase 4 de `specs/003-reescritura-rust` (T025–T032): las cifras del
  retiro (`recuperado`, `distribuida`, `enAlmacen`, `consumida`, `anio`, `nroDoc`) y del acta (`clave`,
  `hallazgos`, con `sevOf` adentro) salen de Rust (`rust/src/retiro.rs`, `actas.rs`); el JS queda de respaldo.
  1756 casos iguales (`cargo test`) y por el puente (`node rust/probar-puente.mjs`, que ahora sí prueba los
  objetos: antes la guardia los mandaba todos al JS en Node y solo se probaban los de texto; además avisa si
  una función nunca respondió desde Rust). Impreso con clics en local con tu sesión, antes (04/12) y después
  (06/12): simulacro de 13 hojas, acta REGISTRO_004 y acta de asistencia, iguales página por página salvo
  la fecha del día en «Lima, …» (`../bpa-plus-test/pdf-antes/` y `pdf-despues/`). `regression.js` imprime OK
  (luego no termina solo y lo corta el `timeout`). Al publicar: subir `CACHE` de `sw.js` para que llegue el
  `.wasm` nuevo. **Borra tú** los registros de prueba: simulacro «PRUEBA RUST (borrar)» en ITC y
  capacitación «PRUEBA RUST (borrar)» en ALMA BONITA.
- **06/12 (publicado, `CACHE` v98):** subidos el 04/12 a OPEN MEDIC los 30 corregidos + REG-001 (escaneo en
  producción). El escáner leía v1 en los REG sin «Revisión N°» (la versión va en el pie pegada al
  código: «…2028REG-030-04»); ahora la saca de ahí (`versionEnTexto` en `drive.js`, casos en
  `test_drive_codigos.js`). Probado con clics en local con tu sesión: los 5 REG salen v6/v4
  (cancelado sin guardar).
- **03/12 (publicado, `CACHE` v97):** fase 5 de `specs/003-reescritura-rust` (T033–T050): la web con
  la apariencia y el orden del boceto (barra lateral, barra inferior con «Más», Panorama por
  Vencido/Este mes/Próximo, tabla de Documentos y de Retiro, acta, formato propio y revisar
  cronograma a página completa). Regresión ajustada y en verde. Falta T051 (recorrido fila por fila
  de `contracts/interfaz.md`), «Configurar formato» con un archivo real y la letra Inter sin conexión.
- **03/12 (publicado, `CACHE` v95):** núcleo en Rust (spec `specs/003-reescritura-rust`, MVP T001–T023).
  `dias`, `edoc`, `ecap`, `normTxt`, `criterioDeDoc`, `numeroEnNombre`, `queHacer` y
  `scoreCumplimiento` corren en `js/rust/bpa_nucleo.wasm` (web y móvil) vía `js/nucleo.js`; si no
  carga, el JS. Iguales al JS en 362 casos (`cargo test`, `node rust/probar-puente.mjs`). Compilar:
  `& rust\compilar.cmd`. **Falta:** T024 (web con clics a 1920 px, con sesión) y T014 (casos con el
  respaldo real en `../bpa-plus-test/respaldo-real.json`).
- **03/12 (publicado, `3986efa`, `CACHE` v94):** reescanear un documento con ficha conserva su
  tipo, uso y área; solo cambian archivo, versión y vigencia. Probado con clics en local con dos POE
  de OPEN MEDIC. **Falta:** la subida a Drive con tu cuenta (en local el origen 5180 no está autorizado).
- **03/12 (en local, sin publicar):** escaneo de documentos. Lee «POE ALM N°001 REVISION 07 …» y
  «REG-002-05 …» (código, versión, nombre), el encabezado de los Word y toma como próxima revisión el fin
  de la vigencia; el campo de la revisión del lote se llama «Próxima revisión / vencimiento». Prueba:
  `node test_drive_codigos.js`. Ese día se cargaron los 62 documentos de OPEN MEDIC a mano en la revisión.
  Publicado con `CACHE` v91; v92 arregla `loadScript` (con varios archivos a la vez solo el primero
  se leía entero: los demás quedaban sin texto, vigencia ni área) y quita «(1)» del nombre.
  Probado en producción el 03/12: escaneo de 5 archivos de OPEN MEDIC (nombres originales del ZIP),
  código, versión, nombre y próxima revisión correctos; cancelado sin guardar.
- **02/12:** desplegado y pusheado `d2ba2fa`: la app móvil gana Retiro de mercado, Capacitaciones,
  Programa de autoinspecciones e Información del almacén (ESTADO.md § App móvil), `CACHE` v89.
  Desplegado desde un worktree en ese commit: lo del escaneo flexible (`drive.js`, `views.js`,
  `worker/`, `runner/`) seguía sin commit y **no** está en producción. **Falta:** probar las pantallas
  nuevas con la cuenta real en el teléfono (se probaron con clics en el modo demo).
- **30/11:** desplegado y pusheado todo lo del 27/11 (abajo) con `movil/` compilada y `CACHE` v88.
  Antes, el mismo día, «Información del almacén» → sección **Registro DIGEMID** (N° de registro,
  fecha de inicio, actividad, horario, representantes, grupos de producto; `e099b12`, `CACHE` v87).
  Alta de OPEN MEDIC S.A.C. (RUC 20524232104) con esos datos.
- **27/11 (publicado el 30/11):** códigos de documento. El lector reconoce `F-ALM-002`;
  no quedan códigos de ejemplo (`POE-ALM-001`, `FOR-ALM-011`) en casillas, avisos ni en el prompt del
  modelo local, y un código del modelo que no está en el documento se descarta. La ficha y la importación
  no dejan guardar un código que ya usa otro documento. Guardar una ficha renombra sus archivos en Drive
  (`renombrarArchivos`). Harness arreglado (cargaba `lock.js`) y en OK; `views.js?v=68`, `drive.js?v=60`,
  `formatos.js?v=52`, `CACHE` v88. ALMA BONITA: los archivos de los 17 formatos ya se llaman
  `F-ALM-0xx_…` en Drive. **14/12:** los 34 archivos `.doc` (Word 97–2003) de ALMA BONITA se convirtieron a `.docx` por Drive (copia como Google Doc → export → subida); el `.doc` quedó en «Versiones anteriores». El lector no lee `.doc`.
  **14/12:** el organigrama pasó a `ORG-ALM-001` y la relación de personal a `ORG-ALM-002` (decisión del usuario).
  **Falta:** renombrar sus archivos en Drive (siguen como `POE-ALM-001_…`): abrir cada ficha en Chrome, Editar → Guardar y permitir la ventana de Google.
- **27/11 (publicado el 30/11):** poda de sobreingeniería. Drive usa fijo el Client ID
  de Sentinel (fuera el panel «Conectar Google Drive», que ya no se abría); `subirArchivo(file, name)`
  sin la ruta que se descartaba; la subida reintenta por `driveRequest`. Fuera la migración
  IndexedDB → Firestore de agosto, `boceto-movil-bpaplus.html` y `.nojekyll`. Una sola clave para las
  respuestas del acta (`D.clave`: web, sub-programa y móvil) y un solo texto de errores de acceso
  (`Cloud.authMessage`). Los scripts ya no llevan `?v=`: al desplegar basta subir `CACHE`. Harness
  (`../bpa-plus-test/regression.js`, adaptado a la firma nueva) en OK, `npm run check` y avisos en OK;
  probado con clics en local (acta web y móvil a 375 px, ventana de Google con el Client ID) y una
  subida real a tu Drive desde «Cargar archivo» (vigente + anexo en la carpeta `BPA-Plus`, vista previa
  OK).
- **25/11:** desplegado y pusheado `6cd8ccf` (`views.js?v=65`, `CACHE` v84); `main` = `feat/crear-diapositiva`
  = producción (fast-forward). Panorama → «Descargar todos los documentos»: un ZIP por droguería con
  una carpeta por módulo (sin versiones anteriores). Probado en local (`localhost:8080`, el origen que
  acepta el Client ID de Drive) con tu cuenta: 54 archivos de ALMA BONITA bajados de Drive.
- **18/11:** desplegado y pusheado `607eb47` en `feat/crear-diapositiva` (`CACHE` v82): varias
  droguerías a la vista (siglas en el riel, «Nueva droguería» en «Nuevo» y Ctrl+K, el aviso de alta
  ofrece «Escanear carpeta BPA»; detalle en [ENCARGO-DROGUERIAS.md](ENCARGO-DROGUERIAS.md)) y los
  títulos de los formularios enfocan su caja. `main` = esa rama = producción (fast-forward el 18/11). Falta probar con
  tu cuenta: importar de verdad la carpeta del cliente desde Drive.
- **06/11: `main` = `feat/crear-diapositiva` = producción** (fast-forward a `5948f90`, sin merge).
- **06/11:** desplegado `js/drive.js?v=55` (`CACHE` v79): en un navegador sin Client ID guardado
  (otra PC), cualquier función de Drive —p. ej. el acta de asistencia con formato propio— abre
  el panel «Conectar Google Drive» en vez de fallar con `NO_CLIENT_ID`. Harness en OK.
- **03/11:** desplegado (Hosting y Worker) y commiteado en `feat/crear-diapositiva`: la app móvil,
  los avisos push y su refactor, y el cambio de `js/actas.js` (evaluaciones impresas sin pies de
  firma, `?v=48`), con el harness en OK y `CACHE` v78.
- Antes del 03/11: `main` pusheado y producción (`https://bpa-db.web.app/`) igual al árbol,
  desplegado el 03/10. GitHub Pages está desactivado.
- **Push no es despliegue.** Producción se publica aparte con
  `firebase deploy --only hosting --project bpa-db`, subiendo antes el `CACHE` de `sw.js`
  (los scripts ya no llevan `?v=`) y compilando `movil/` si cambió `movil-app/` o `js/`.
- El Worker de Cloudflare **ya está desplegado** y conectado en `workerUrl`, con KV y secreto.

## App móvil y avisos push (2026-11-03)

**Publicada en https://bpa-db.web.app/movil/** y Worker desplegado (`/avisos/sync`, `/push/subscribe`,
cron `0 13 * * *`, secreto `VAPID_PRIVATE_KEY`). Código en `movil-app/`, compilado en `movil/`
([ESTADO.md](ESTADO.md) § App móvil y § Avisos push). Verificado en producción hasta el acceso de
Firebase, sin errores.

1. **Probarla con tu sesión en el teléfono**: instalarla (Chrome › Instalar aplicación; iPhone:
   Compartir › Agregar a inicio), entrar, crear un acta, llenarla en modo avión y ver que llegue a la
   web al volver la señal.
2. **Activar los avisos** en el teléfono: Droguerías › «Activar avisos en este teléfono». Tiene que
   llegar «Avisos activados». Es la primera prueba real contra Apple/Google.
3. **Al cambiar `movil-app/`:** `npm --prefix movil-app run build` antes de `firebase deploy`.

## Núcleo en Rust: fases 3, 4 y 6 con rust-anything (2026-12-09, sin commit)

- Las fases 3, 4 y 6 se rehicieron con rust-anything en `rust/ra/`. Cada fase tiene un shim
  (`fase3/`, `fase4/`, `fase6/`) que carga el JS original y un crate `*-rs` cuyo `port.rs`
  llama a `bpa_nucleo::despachar`, el mismo código que va en el wasm. Las tres gates pasan:
  2241, 3248 y 15032 casos. La fase 6 usa los nombres reales de `Downloads/2026-12-02`
  (341 archivos), los de `test_drive_codigos.js` y `regression.js`, pies tipo «REG-030-04» y
  cronogramas con meses fusionados y filas duplicadas.
- Fase 6: se agregaron `rust/src/codigos.rs` y `rust/src/cronograma.rs`. `js/drive.js` delega
  14 funciones en el núcleo y conserva la versión JS (`…Js`) como respaldo.
  `rust/probar-puente.mjs` también reproduce los casos de la fase 6 a través de
  drive.js → nucleo.js → wasm: 13491 casos, OK.
- Dependencias: `fancy-regex` 0.21 (MIT, sin features por defecto) y `preserve_order` en
  serde_json. El wasm pesa 927 KB (unos 336 KB con gzip).
- Corrección: `es_blanco` contaba U+0085 como espacio; JS no lo hace.
- Ya pasan: `cargo test`, `node rust/probar-puente.mjs`, `node test_drive_codigos.js` y
  `regression.js`. Esta última imprime OK y termina con código 124 por el `timeout`, como antes.
- **Falta T058**: escanear la carpeta con clics. La web local carga el núcleo nuevo y
  `BPAPLUS.domain.rust('codigoFromName', …)` responde, pero no se pudieron subir los archivos
  de `Downloads/…/POE Y FORMATOS OPEN MEDIC 2026 - UNIFORMIZADO` desde Chrome: esta sesión no
  tiene permiso para leer esa carpeta. Hay que agregarla a la sesión o hacerlo a mano.
  Después, repetir con el runner encendido y comparar con producción.
- Nota de rust-anything: el código que genera tapa un parámetro que se llame `r` (en fase 4
  se renombró a `retiro`). Las huellas de grabación cubren solo los shims: si cambian
  domain.js, retiro.js o drive.js, hay que volver a grabar.

## Pendiente

1. **Generar una evaluación real** con sesión iniciada: comprobar las 5 preguntas, el contador
   KV y el guardado en Firestore.
2. **Probar la subida a Drive de verdad.** El harness sustituye `subirArchivo`, así que la
   subida resumable, la creación de la carpeta y el permiso `drive.file` nunca se ejercitaron
   contra Google. Ojo: el Client ID existente **vuelve a pedir consentimiento** porque el scope
   cambió.
3. **Formatos propios por droguería** ([js/formatos.js](js/formatos.js)): la lectura del archivo
   en blanco está probada contra filas armadas a mano, no contra un XLSX ni un DOCX real. Cargar
   un formato real y ver cómo salen título, campos y columnas. El peor caso es tipear.
4. **Verificar en Chrome real**: (a) borrado y guardado sin conexión con sesión iniciada (modo
   avión) — cierra el reporte del 04/08; (b) el reconocimiento on-device (Chrome 138+ con el
   modelo ya descargado); (c) con sesión, que el arranque lea de la caché de Firestore y que
   `refresh` traiga lo del servidor (ver «Arranque y transiciones» en ESTADO.md).

**Lector (spec 005) — falta probar:** la PWA en un teléfono real (permiso de Drive, R6),
los tiempos SC-001 y SC-002, y la web con la sesión real (en local se probó en la demo del
móvil). Fuera de esta versión: gráficos y SmartArt de PowerPoint, y el respaldo con `<mark>`
para navegadores sin Custom Highlight API.

## Contexto que no hay que reabrir

- **`bpa-db` se queda en el plan Spark** (decisión del 31/08). Eso descarta Cloud Functions y
  Cloud Storage; no volver a proponer Blaze.
- **Firebase Storage nunca funcionó acá**: en Spark, desde el 01/10/2025, no hay bucket. Por eso
  los archivos van al **Drive del usuario** (`js/drive.js`).
- El harness (`cd ../bpa-plus-test && timeout 240 node regression.js`, imprime `OK`) **vive fuera del repo**: sus
  aserciones no viajan con el código. Cada cambio no trivial debe dejar una aserción ahí.

## Fase 7 (actas en Rust) — 10/12, terminada en local (sin commit)
- T059–T063 hechas y marcadas. `rust/src/actas.rs`: checklistOficial (copia exacta en `rust/src/checklist_oficial.rs`, 291 ítems y **16** secciones, no 15; igual a producción), actaNueva, aplicarHallazgos, formatoActa, leerActa; despacho en lib.rs. El id del acta (nextId, al azar) lo sigue poniendo el JS.
- El checklist va como texto dentro de un .rs y no con `include_str!` de un .json: el gate de rust-anything rechaza incluir archivos de fuera del crate.
- rust-anything `rust/ra/fase7` + `fase7-rs`: 1332/1332 y gate en verde. Gates fase3/4/6 en verde de nuevo. `cargo test`, `probar-puente.mjs` (13 655 casos, ya con la fase 7) y `test_drive_codigos.js` OK.
- Formato de producción: `rust/ra/fase7/formato-produccion-2026-12-09.json`, generado en Node con el domain.js de bpa-db.web.app (sin cuenta, no con clics en la web en vivo).
- T063 con Playwright en `?demo` (local, sin nube): formato descargado de la web → llenado en autoinspecciones/ → descargado → cargado en la web → acta abierta, a 1920 px; y lo mismo a 375 px con el formato de producción. Todas las llamadas del acta las respondió Rust; sin avisos en consola.
- Al publicar: subir CACHE de sw.js (domain.js, autoinspecciones/index.html y el wasm cambiaron).
- ~~A 1920 px la lista de secciones del acta tenía scroll horizontal~~ — corregido el 11/12 en local (`<wbr>` tras cada «/» en `views.js`, `overflow-wrap` en `styles.css`; a 375 px las fichas siguen en una línea).
- Un archivo de acta inválido deja en consola «Núcleo Rust: No es un formato… — se usa el JS» (el aviso sale una sola vez por sesión y después calla otros errores de Rust).

## Fase 8 · móvil con la apariencia del boceto (2026-12-10/11, sin commitear)
Hecho y probado con toques a 375 px en el modo demo (`movil-app`):
- T064: tokens, Inter y componentes del boceto (claro y oscuro) en `src/app.css`; `index.html` carga Inter.
- T065: barra superior con la droguería; barra inferior Panorama · Documentos · Calendario · Capacit. · Más, igual que la web (spec 004); Autoinspecciones va en «Más». Las hojas (Más, droguerías, alertas) se abren sobre la sección actual (`#/…?h=mas`); `#/mas` y `#/alertas` viejos siguen abriendo su hoja.
- T066: Panorama (Vencido / Este mes / Próximo, misma agrupación que `views.js`; sin puntaje), Documentos (buscar + filtro de estado), Documentos de inspección, Capacitaciones por mes, Autoinspecciones (Actas / Programa, ficha, resultado, eliminar con Deshacer), acta (mapa, ítem Sí/No con observación, anterior, datos generales, cierre y resultado), Retiro (lista, ficha, editar), Información del almacén (paneles, error de RUC junto al campo, Descartar), Calendario (rutinas y Hecha/Deshacer), cambio de droguería, tema oscuro, alertas que abren su ficha. Fichas a pantalla completa. Sin desborde horizontal en ninguna de las 23 rutas.
- `npm run check` y `npm run build` en verde.

- T067 (11/12): web (`localhost:8080/?demo`) y móvil (`localhost:5174`) a 375 px con los mismos datos (copiados del móvil a la web con `importAll`). Con toques: Panorama (mismas filas, fechas y estados), retiro (1 de 1, 2 destinatarios, 10 documentos), Documentos (8; 4/2/2; filtro «Vencidos» = POE-ALM-003 e INS-ALM-021) y acta 009-2026 (2/291, 0 críticos, 1 mayor, 0 menores, 16 secciones). Diferencias corregidas: la barra inferior (el móvil llevaba Autoinsp. en lugar de Calendario) y el estado del acta («En curso» → «En progreso (1%)»). `check` y `build` en verde.
- Diferencias que quedan a propósito: el móvil tiene la tarjeta «Acta en curso» en el Panorama y atajos por fila («Realizada», «Iniciar acta»); la web abre la ficha con «Abrir». Autoinspecciones abre en Actas en el móvil y en Programa en la web.

Falta:
- No probado: inicio de sesión real y avisos push (necesitan la cuenta; el demo no los tiene).
- El demo local quedó con datos de prueba (segunda droguería, calendario, un documento de inspección, un acta 009-2026) en el IndexedDB de localhost:5174 y, copiados, en el de localhost:8080. No toca la cuenta real.
- ~~Ficha del retiro con voseo e ícono invisible~~ — corregido el 11/12 en local, junto con otros tres textos con voseo (`retiro.js`, `drive.js`).

## T069 · peso del wasm y tiempo hasta Panorama (11/12, sin marcar)
Peso de `js/rust/bpa_nucleo.wasm` (núcleo con las fases 3–7):
- Crudo 996 817 B (973 KB); gzip -9 351 KB; brotli -11 273 KB. Lo publicado hoy (más chico, sin fase 7) pesa 237 KB crudo y Firebase lo manda en 82 KB con brotli.
- Firebase Hosting comprime solo (`Content-Encoding: br`, `Vary: accept-encoding`) cuando el cliente lo pide: con curl (MSYS y el de Windows, también con `no-cache`) llegan 81 856 B. La cifra que cuenta para la meta es la que viaja: **273 KB con brotli → cumple los 400 KB**.
- Pero en el Chrome del usuario la Resource Timing de bpa-db.web.app da `encodedBodySize = decodedBodySize` en todos los archivos (wasm 237 687, views.js 108 053…): **Chrome los recibe sin comprimir**, sin explicación aún (no hay proxy en Windows; curl sí recibe br). Si es así de verdad, el wasm nuevo bajaría 973 KB en frío → **no cumple** para este usuario. Falta averiguar si es una extensión de Chrome o un antivirus que pide los archivos sin `br`.
- `opt-level = "z"` (probado aparte en el scratchpad, sin tocar Cargo.toml): 963 866 B crudo, 264 KB br (−1 %, −3 %). No vale volver a correr los gates por eso; queda en `"s"`. `wasm-opt` no está instalado. Lo grande es regex-automata/regex-syntax con sus tablas Unicode (vía fancy-regex): quitarlas cambiaría lo que reconocen las expresiones, así que no se tocó.

Tiempo hasta pintar Panorama (Chrome, ventana 1920 px, sesión iniciada en OPEN MEDIC; LCP = el texto del Panorama; FCP = LCP en todas las corridas):
| | en caliente (F5) | en frío (Ctrl+Shift+R) |
|---|---|---|
| local `localhost:5180` (este árbol, wasm 973 KB sin comprimir) | 644 / 696 ms | 760 / 832 / 760 ms |
| producción bpa-db.web.app (versión publicada) | 632 / 748 ms | 2392 / 2252 / 1924 ms (y 1040 con el wasm desde el sw) |
- Local cumple de sobra (< 1 s). En producción en caliente cumple; **en frío no** (1,9–2,4 s) ya con la versión publicada: el DOMContentLoaded llega a 1,25–1,47 s porque ~20 scripts sin comprimir compiten por la red (alerts.js, 6 KB, terminó a los 1252 ms detrás del wasm), y después el Panorama espera los SDK de Firebase y `accounts:lookup` (~0,3 s).
- El núcleo no frena el primer pintado por sí mismo (nadie espera `nucleo.cargando`; si no está listo se usa el JS), pero sí le quita ancho de banda a los scripts en frío.

**Resuelto el 11/12:** Chrome no recibe sin comprimir. Esas cifras salían de la caché del service worker
(`transferSize 0`, `workerStart > 0`): el SW guarda el cuerpo ya descomprimido. Sin SW, la misma página
da wasm 81 856 B por la red de 237 687 B (brotli). El wasm nuevo viaja en ~273 KB → **cumple los 400 KB**.
Además, el wasm ahora se pide en el evento `load` (`index.html`): ya no compite con los scripts en frío.

**Medido el 11/12 en producción (v101), con sesión en OPEN MEDIC, vista de 1920 px, en el navegador de
la app** (ahí el SW no se registra, así que cada recarga baja todo: 417 KB, wasm 273 KB con br):
Panorama pintado (LCP = «Nada vencido ni pendiente…») a **1900 / 2036 / 2348 ms**; DOMContentLoaded
1377 / 1657 / 1995 ms. Igual que antes de publicar (1924–2392 ms): el wasm ya no influye (se pide en
`load`, después del DOMContentLoaded). **En frío no cumple < 2 s de forma estable**; lo que pesa son los
~20 scripts que se bajan uno por uno antes del DOMContentLoaded. En caliente, con el SW, cumple (632–748 ms,
medido antes). No se pudo medir con Ctrl+Shift+R: el panel no hace la recarga forzada y Claude in Chrome
no estaba conectado.

**Corregido el 11/12 (desplegado):** la causa no eran los scripts sino `Cache-Control: no-cache` en
`firebase.json`: con eso la CDN de Firebase no guardaba nada (`X-Cache: MISS` siempre) y cada archivo iba al
origen (TTFB 350–950 ms). Ahora `public, max-age=0, s-maxage=604800`: la CDN guarda (se vacía sola en cada
deploy, según la documentación de Firebase Hosting) y el navegador sigue revalidando cada vez. Resultado: TTFB 120–160 ms (`HIT`);
en frío, sin caché (Playwright, contexto nuevo, 1920 px) DOMContentLoaded **340–370 ms** (antes 1,4–2,0 s);
con sesión en el navegador de la app, Panorama **1132 / 568 / 540 ms**. No hizo falta juntar los scripts.
Sin medir exacto: el Panorama en frío **con sesión** (el panel no vacía la caché y Claude in Chrome no
conectaba); por los números de arriba debería quedar cerca de 1–1,3 s.

Para cerrar T069 falta (si se quiere la cifra exacta):
- Medir producción en frío ya con el wasm nuevo (al publicar la ronda).
- Si sigue > 2 s en frío: el wasm ya no es la causa; quedan ~20 scripts sin agrupar y los SDK de Firebase.

**Cerrado el 13/12, medido en producción (v104)** en el Chrome del usuario (Claude in Chrome), con sesión
en OPEN MEDIC, ventana de 1536 px CSS (pantalla de 1920 px al 125 %). LCP = «Nada vencido ni pendiente…»:
- En frío (Ctrl+Shift+R, sin SW ni caché, 1,53 MB bajados): Panorama **660 / 600 / 624 ms**; DOMContentLoaded 71–102 ms.
- En caliente (F5, con SW): **684 ms**.
- Peso del wasm por la red: **273 240 B con brotli** (curl con el `Accept-Encoding` de Chrome).
- Por qué Chrome «recibe sin comprimir» (`transferSize` 997 117 B): el **ESET Security** del usuario tiene activo
  el filtro SSL (raíz «ESET SSL Filter CA», proceso `ekrn`). Intercepta el HTTPS de Chrome y le entrega los
  archivos ya descomprimidos; la respuesta trae `x-content-encoding-over-network: br` y no trae `content-encoding`.
  La pierna de internet viaja en br. curl no pasa por ese filtro. No es un problema del servidor:
  no se cambió nada (ni `firebase.json`, ni `sw.js`, ni el wasm).
- Las dos metas de SC-004 se cumplen: T069 marcado.

## T071 — Modo oscuro (11/12)

Hecho y probado con clics en `localhost:5180/BPA-Plus/?demo` (datos del demo, nada en la cuenta real), con «Tema oscuro» activado desde la barra lateral:
- A 1920 px: las siete secciones (Panorama, Documentos, Calendario —vacío en el demo—, Documentos de inspección, Información del almacén, Capacitaciones, Autoinspecciones con sus pestañas Programa/Actas/Sub-programa, Retiro de mercado), las fichas laterales (documento, retiro, autoinspección, capacitación) y los diálogos «Nuevo documento», «Nueva actividad» y «Otro documento». A 375 px: las mismas secciones desde la barra inferior y el menú «Más», y la ficha del retiro.
- Revisado con un escáner de contraste (getComputedStyle, WCAG 4,5:1 texto / 3:1 iconos y texto grande) y capturas a media resolución. Sin fondos blancos sueltos y sin desborde horizontal a 375 px. Las reglas `:root.dark` solo cambian colores, así que la composición es la del tema claro. El boceto no tiene modo oscuro.
- Corregido en `styles.css`:
  - Botón primario: blanco sobre `#3A8FC4` daba 3,6:1 → relleno `#2370A1` en oscuro (hover `#2C7AAE`); `--primary` sigue igual para textos y enlaces.
  - Contador rojo de «Alertas» (barra lateral y campana): blanco sobre `#F4978E` daba 2,2:1 → número en el color del fondo.
  - Placeholder de los campos: el gris por defecto (`#757575`) → `--ink-3`.
  - Acción del aviso (toast claro en oscuro): `--primary-hover` sobre `#F1F4F8` daba ~2,9:1 → `#1C6290` (calculado, no visto: no se disparó un aviso).
  - Bordes de «Simulacro» y de severidad mayor/crítico: tonos claros que brillaban sobre oscuro → tonos apagados.
- **14/12, revisado con clics y medición de contraste (WCAG):** «Escanear carpeta BPA» con su revisión, «Cargar archivo»/«Subir», panel de Alertas, Calendario con tareas y todas las secciones del móvil a 375 px. Corregido: `.cal-P` (3,7→5,8), la etiqueta «Actualiza el existente» (1:1, invisible) y el botón principal del móvil (3,6). «Acta» de capacitación abre la impresión (papel, siempre claro).
- Ojo al probar en local: el sw sirve «stale-while-revalidate» y el caché HTTP del navegador puede devolverle la hoja vieja a python http.server; tras editar `styles.css` puede hacer falta `fetch('styles.css',{cache:'reload'})` y recargar.
