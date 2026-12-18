# Research: Archivos de Drive con solo la sesión de BPA Plus

Fecha: 2026-12-17. Cada punto: decisión, por qué, qué más se miró.

## R1. Quién habla con Google: el worker de siempre, de intermediario

- **Decisión**: el worker `bpa-plus` (Cloudflare, ya en producción) guarda el permiso de la
  cuenta dueña y reenvía a Google los pedidos de `drive.js`. El navegador nunca recibe el
  permiso de Google: recibe solo lo que el worker le devuelve.
- **Por qué**: el worker ya verifica la sesión de Firebase (`verificarToken`), es gratis
  (principio I) y no agrega servicio nuevo. Es el mismo patrón de los proyectos que ya lo
  resolvieron en GitHub: `aynh/cloudflare-gdrive`, `donwa/goindex` y `@googledrive/index`
  guardan `client_id`, `client_secret` y `refresh_token` en un Worker y desde ahí sirven Drive.
  Se copia la idea, no el código: esos proyectos son índices públicos (sin login) y sirven
  todo el Drive; acá cada pedido exige la sesión del dueño y el permiso sigue siendo
  `drive.file`. No entra ninguna dependencia nueva.
- **Alternativas**: cuenta de servicio con la carpeta compartida (descartada: en un Drive
  personal no puede crear archivos porque no tiene cuota, y BPA Plus sube); Cloud Functions
  (descartada: exige Blaze, viola el principio I); seguir con el token en el navegador y
  alargarlo (imposible: Google no da permisos largos al navegador).

## R2. Cómo se consigue el permiso largo: «code model» de Google, una vez

- **Decisión**: el botón «Conectar Google Drive» usa `google.accounts.oauth2.initCodeClient`
  (misma librería GIS que ya carga `drive.js`) en modo popup, con `access_type` offline y
  `prompt: 'consent'` para que Google entregue el permiso de renovación (refresh token). El
  navegador manda el código al worker; el worker lo canjea en Google con el Client ID y la
  clave secreta, y guarda el refresh token.
- **Por qué**: es el flujo oficial de Google para «el servidor actúa sin el usuario delante»
  (guía *Use Code Model*). En popup, el `redirect_uri` del canje es `postmessage`.
- **Identidad**: el mismo Client ID de Sentinel (conector universal, MAPA.md). Ese cliente hoy
  se usa sin clave secreta; para el canje hace falta una. Google ya no muestra las claves
  viejas, así que el dueño **agrega una clave secreta nueva** al mismo cliente en la consola de
  Google (un cliente admite dos; Sentinel no la usa y no se entera). La clave va como secreto del
  worker (`wrangler secret put GOOGLE_CLIENT_SECRET`), escrita por el usuario, nunca en el repo
  ni en el chat.
- **Alternativa**: un Client ID nuevo solo para BPA Plus (descartada: rompe «un Client ID
  unificado» y con `drive.file` no vería lo que creó Sentinel).

## R3. Que el permiso no venza a los 7 días

- **Hallazgo**: si la pantalla de consentimiento del proyecto de Google está en estado
  **«Testing»** con usuarios externos, Google entrega refresh tokens que **vencen a los 7 días**
  (respuestas del equipo de soporte de Google en los foros de la API). En «In production» no.
  Un token sacado en Testing conserva su vencimiento aunque luego se pase a producción.
- **Decisión**: antes de conectar, el dueño confirma que la pantalla de consentimiento del
  proyecto de Sentinel está «In production» (o la pasa). `drive.file` no es un permiso sensible,
  así que pasar a producción no exige la verificación de Google. Si el permiso igual cae
  (revocado, cambio de contraseña), la app muestra «Drive no está conectado» (FR-006) y se
  reconecta con un clic.

## R4. Cambio mínimo en el cliente: un solo punto de salida

- **Decisión**: `drive.js` tiene ~10 llamadas directas a `https://www.googleapis.com/...`, todas
  con `ensureAuth()`. Se reemplazan por una función `driveFetch(url, opciones)` que cambia el
  prefijo `https://www.googleapis.com/` por `<workerUrl>/g/` y pone el token de la sesión de
  Firebase (el mismo que usa `cloud.callFn`). Las rutas, parámetros y cuerpos de Google quedan
  iguales, así que la lógica de escaneo, subida, reintentos y renombrado no se toca.
  `ensureAuth`, el `localStorage` `bpa-plus-drive` y el diálogo «La sesión de Google venció»
  se borran (FR-008).
- **Subida reanudable**: Google devuelve la sesión de subida en `Location`
  (`https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=…`). El
  worker reescribe ese `Location` al mismo prefijo `/g/`, y el `PUT` pasa también por el worker.
  Así nada sale del navegador hacia Google directo.
- **Móvil**: `movil-app/src/legacy.js` importa el mismo `js/drive.js`; el cambio lo cubre.

## R5. Vista previa de Drive en `iframe`

- **Hallazgo**: lo que el lector no lee (imágenes y otros) se muestra con un `iframe` a
  `drive.google.com/file/d/<id>/preview` (regresión, línea 207). Esa página es de Google y pide
  la sesión de Google del navegador: rompería FR-001 en una PC nueva.
- **Decisión**: imágenes → `<img>` con el archivo bajado por el worker (blob); el resto →
  «Descargar» (ya existe). El `iframe` de Drive se quita.

## R6. Límites del plan gratuito de Workers

- **Hallazgo**: el cuerpo de un pedido admite hasta 100 MB y el tiempo de espera de red no
  cuenta como CPU; el tope de BPA Plus es 25 MB. Un escaneo hace un pedido por carpeta, muy por
  debajo de 100 000 pedidos diarios.
- **Decisión**: el worker reenvía los cuerpos como flujo (sin cargarlos en memoria). El token de
  acceso de Google (1 h) se guarda en memoria del worker y en KV con su vencimiento, y se renueva
  solo cuando le falta menos de un minuto.

## R7. Solo el dueño

- **Decisión**: al conectar, el worker guarda el `uid` de Firebase de quien conectó. Después
  solo ese `uid` puede usar `/g/`; cualquier otra cuenta del proyecto recibe 403. Cumple el
  principio II y cierra la puerta si alguien llegara a crear otra cuenta en `bpa-db`.
- **Rutas permitidas**: solo `drive/v3/*` y `upload/drive/v3/*`. Cualquier otra ruta de Google
  da 404 sin tocar Google.

Fuentes: [Use Code Model (Google)](https://developers.google.com/identity/oauth2/web/guides/use-code-model),
[Refresh token expira a los 7 días en Testing](https://groups.google.com/g/adwords-api/c/Z_kihrf6VCE),
[aynh/cloudflare-gdrive](https://github.com/aynh/cloudflare-gdrive),
[BoostTag/goindex](https://github.com/BoostTag/goindex).
