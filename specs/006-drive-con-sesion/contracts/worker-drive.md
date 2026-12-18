# Contrato: rutas de Drive del worker `bpa-plus`

Base: `BPAPLUS_CONFIG.workerUrl` (`https://bpa-plus.logisticss.workers.dev`).
Todas exigen `Authorization: Bearer <ID token de Firebase>` válido para `bpa-db`
(`verificarToken`). Errores siempre `{ "error": "<mensaje en español>" }`.

## Conexión (JSON, `POST`, como las rutas de hoy)

### `POST /drive/conectar`
Cuerpo `{ "code": "<código de initCodeClient>" }`.
- Canjea el código en Google (`redirect_uri: postmessage`), exige que venga `refresh_token`,
  lee el correo y guarda `drive/conexion` con el `uid` de quien llama.
- 200 `{ "email": "dueno@gmail.com" }`.
- 400 `Google no entregó el permiso permanente. Vuelve a conectar.` (sin `refresh_token`).
- 403 `Drive ya está conectado por otra cuenta de BPA Plus.` (existe conexión con otro `uid`).

### `POST /drive/estado`
Cuerpo `{}`. 200 `{ "conectado": true, "email": "…", "desde": "<ISO>" }` o
`{ "conectado": false }`. No consulta a Google.

### `POST /drive/desconectar`
Cuerpo `{}`. Revoca el refresh token en Google (si falla, sigue) y borra `drive/conexion` y
`drive/acceso`. 200 `{ "conectado": false }`. Solo el `uid` dueño.

## Paso a Google (cualquier método, cuerpo tal cual)

### `* /g/drive/v3/<resto>` y `* /g/upload/drive/v3/<resto>`
- Reenvía a `https://www.googleapis.com/<misma ruta>?<misma query>` con el mismo método,
  `Content-Type`, `Content-Range`, `X-Upload-Content-Type`, `X-Upload-Content-Length`, `Range`
  y cuerpo (en flujo). Cambia solo `Authorization` por el token de la cuenta dueña.
- Devuelve el estado, el cuerpo (en flujo) y las cabeceras `Content-Type`, `Content-Length`,
  `Content-Range`, `Range`; reescribe `Location` de `https://www.googleapis.com/` a
  `<workerUrl>/g/` y la expone por CORS (`Access-Control-Expose-Headers: Location`).
- 401 sesión de BPA Plus inválida o vencida (mensajes actuales de `verificarToken`).
- 403 `Esta cuenta de BPA Plus no puede usar el Drive conectado.` (`uid` distinto al dueño).
- 404 cualquier otra ruta bajo `/g/`.
- 409 `{ "error": "Drive no está conectado.", "codigo": "drive-desconectado" }` si no hay
  conexión o Google respondió `invalid_grant` al renovar (en ese caso se borra la conexión).

## CORS

`Access-Control-Allow-Methods` pasa a `GET, POST, PUT, PATCH, DELETE, OPTIONS`;
`Allow-Headers` agrega `Content-Range, X-Upload-Content-Type, X-Upload-Content-Length, Range`.
Orígenes: la lista `ORIGENES` actual, sin cambios.
