# Pendientes — BPA Plus

Verificado el **2026-10-03**. Estado completo: [ESTADO.md](ESTADO.md) · encargo:
[ENCARGO-CODEX-1.md](ENCARGO-CODEX-1.md). Esto es sólo lo que queda abierto.

## Estado hoy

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
  `F-ALM-0xx_…` en Drive. **Falta:** código para el organigrama y la relación de personal (hoy
  `POE-ALM-001`, el mismo de «Elaboración, manejo y control de la documentación»).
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

## Contexto que no hay que reabrir

- **`bpa-db` se queda en el plan Spark** (decisión del 31/08). Eso descarta Cloud Functions y
  Cloud Storage; no volver a proponer Blaze.
- **Firebase Storage nunca funcionó acá**: en Spark, desde el 01/10/2025, no hay bucket. Por eso
  los archivos van al **Drive del usuario** (`js/drive.js`).
- El harness (`cd ../bpa-plus-test && timeout 240 node regression.js`, imprime `OK`) **vive fuera del repo**: sus
  aserciones no viajan con el código. Cada cambio no trivial debe dejar una aserción ahí.
