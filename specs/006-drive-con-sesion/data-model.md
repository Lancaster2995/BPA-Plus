# Data Model: Archivos de Drive con solo la sesión de BPA Plus

No cambia ningún dato de Firestore: los documentos siguen guardando `driveId`, nombre, tamaño,
etc. Lo nuevo vive en el KV del worker (namespace ya existente, id `8fe5a7f3…`, que hoy usan
`uso/<uid>` y `avisos/<uid>`).

## Conexión de Drive — clave KV `drive/conexion`

| Campo | Qué es | Reglas |
|---|---|---|
| `refreshToken` | permiso largo de Google de la cuenta dueña | nunca sale del worker; nunca se registra en logs |
| `email` | correo de la cuenta de Google conectada | se lee de Drive (`about.user.emailAddress`) al conectar |
| `uid` | `uid` de Firebase de quien conectó (el dueño) | solo este `uid` puede usar `/g/*` y `/drive/*` |
| `conectado` | fecha ISO de la conexión | informativa, para Ajustes |

Estados: **sin conexión** (no existe la clave) → `conectar` → **conectada** → `desconectar` o
Google rechaza la renovación (`invalid_grant`) → **sin conexión** (se borra la clave).

## Token de acceso — clave KV `drive/acceso`

| Campo | Qué es | Reglas |
|---|---|---|
| `token` | token de Google de 1 hora | se renueva si faltan < 60 s; también se cachea en memoria del worker |
| `vence` | epoch ms | |

Se borra junto con `drive/conexion`.

## Secretos del worker (Cloudflare, no KV)

- `GOOGLE_CLIENT_SECRET`: clave secreta del Client ID de Sentinel. La pone el usuario con
  `wrangler secret put`. El Client ID es público y va en el código del worker.

## Navegador

- Se borra la clave `localStorage` `bpa-plus-drive` (token viejo de Google) la primera vez que
  carga el `drive.js` nuevo.
