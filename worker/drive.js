/* Google Drive por el worker (spec 006): la sesión de BPA Plus basta para usar los archivos.
   El dueño conecta una vez su cuenta de Google (code model de GIS) y acá queda el permiso largo
   (refresh token) en KV. Después, cada pedido de drive.js llega a /g/<ruta de googleapis>, se
   verifica la sesión de Firebase en index.js y se reenvía a Google con el token de la cuenta dueña.
   El navegador nunca ve un token de Google. Aparte de index.js por lo mismo que avisos.js: Google
   no tiene nada que ver con la IA.

   Mismo Client ID que Sentinel (conector universal, MAPA.md) y mismo permiso angosto, drive.file.
   La clave secreta es del mismo cliente y va como secreto:  npx wrangler secret put GOOGLE_CLIENT_SECRET */

const CLIENT_ID = '161641607766-vv5th22dmp45t78tlo7e7drtmr85p85j.apps.googleusercontent.com';
const GOOGLE = 'https://www.googleapis.com/';
const CONEXION = 'drive/conexion';
const ACCESO = 'drive/acceso';
// Solo la API de Drive; cualquier otra ruta de googleapis queda afuera.
const RUTA_PERMITIDA = /^\/g\/(upload\/)?drive\/v3\//;
const CABECERAS_IDA = ['content-type', 'content-range', 'content-length', 'range', 'x-upload-content-type', 'x-upload-content-length'];
const CABECERAS_VUELTA = ['content-type', 'content-length', 'content-range', 'range', 'content-disposition'];

const falla = (status, mensaje, codigo) => Object.assign(new Error(mensaje), { status, codigo });
const desconectado = () => falla(409, 'Drive no está conectado.', 'drive-desconectado');

const leerConexion = (env) => env.AVISOS.get(CONEXION, 'json');
let enMemoria = { token: '', vence: 0 };
async function borrarConexion(env) {
  enMemoria = { token: '', vence: 0 };
  await Promise.all([env.AVISOS.delete(CONEXION), env.AVISOS.delete(ACCESO)]);
}

async function pedirToken(env, cuerpo) {
  if (!env.GOOGLE_CLIENT_SECRET) throw falla(500, 'Falta la clave secreta de Google en el servidor.');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(Object.assign({ client_id: CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET }, cuerpo))
  });
  const datos = await res.json().catch(() => ({}));
  return { ok: res.ok, datos };
}

/* Token de 1 hora: memoria del isolate, después KV, y recién entonces Google. */
async function tokenDeAcceso(env, conexion) {
  const ahora = Date.now();
  if (enMemoria.token && enMemoria.vence - ahora > 60e3) return enMemoria.token;
  const guardado = await env.AVISOS.get(ACCESO, 'json');
  if (guardado && guardado.vence - ahora > 60e3) { enMemoria = guardado; return guardado.token; }

  const { ok, datos } = await pedirToken(env, { grant_type: 'refresh_token', refresh_token: conexion.refreshToken });
  if (!ok) {
    // invalid_grant: el permiso se revocó o venció. Se olvida para que la app ofrezca reconectar.
    if (datos.error === 'invalid_grant') { await borrarConexion(env); throw desconectado(); }
    throw falla(502, 'Google no respondió al renovar el acceso a Drive.');
  }
  enMemoria = { token: datos.access_token, vence: ahora + (Number(datos.expires_in) || 3600) * 1000 };
  await env.AVISOS.put(ACCESO, JSON.stringify(enMemoria));
  return enMemoria.token;
}

/* ------------------------------ Conexión ------------------------------ */
export async function conectar(env, uid, { code }) {
  if (!code || typeof code !== 'string') throw falla(400, 'Falta el código de Google.');
  const previa = await leerConexion(env);
  if (previa && previa.uid !== uid) throw falla(403, 'Drive ya está conectado por otra cuenta de BPA Plus.');

  const { ok, datos } = await pedirToken(env, { grant_type: 'authorization_code', code, redirect_uri: 'postmessage' });
  if (!ok) throw falla(400, 'Google no aceptó la autorización. Vuelve a conectar.');
  if (!datos.refresh_token) throw falla(400, 'Google no entregó el permiso permanente. Vuelve a conectar.');

  const yo = await fetch(GOOGLE + 'drive/v3/about?fields=user(emailAddress)', { headers: { Authorization: 'Bearer ' + datos.access_token } })
    .then((r) => r.json()).catch(() => ({}));
  const conexion = { refreshToken: datos.refresh_token, email: (yo.user && yo.user.emailAddress) || '', uid, conectado: new Date().toISOString() };
  enMemoria = { token: datos.access_token, vence: Date.now() + (Number(datos.expires_in) || 3600) * 1000 };
  await Promise.all([env.AVISOS.put(CONEXION, JSON.stringify(conexion)), env.AVISOS.put(ACCESO, JSON.stringify(enMemoria))]);
  return { email: conexion.email };
}

export async function estado(env, uid) {
  const c = await leerConexion(env);
  if (!c) return { conectado: false };
  if (c.uid !== uid) return { conectado: false, otraCuenta: true };
  return { conectado: true, email: c.email, desde: c.conectado };
}

export async function desconectar(env, uid) {
  const c = await leerConexion(env);
  if (!c) return { conectado: false };
  if (c.uid !== uid) throw falla(403, 'Esta cuenta de BPA Plus no puede usar el Drive conectado.');
  await fetch('https://oauth2.googleapis.com/revoke', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token: c.refreshToken })
  }).catch(() => {});
  await borrarConexion(env);
  return { conectado: false };
}

/* ------------------------------ Paso a Google ------------------------------ */
export async function pasarAGoogle(request, env, uid, cors) {
  const url = new URL(request.url);
  if (!RUTA_PERMITIDA.test(url.pathname)) throw falla(404, 'No existe esa función.');
  const conexion = await leerConexion(env);
  if (!conexion) throw desconectado();
  if (conexion.uid !== uid) throw falla(403, 'Esta cuenta de BPA Plus no puede usar el Drive conectado.');

  const ida = new Headers({ Authorization: 'Bearer ' + await tokenDeAcceso(env, conexion) });
  for (const h of CABECERAS_IDA) if (request.headers.has(h)) ida.set(h, request.headers.get(h));
  const conCuerpo = !['GET', 'HEAD'].includes(request.method);
  const res = await fetch(GOOGLE + url.pathname.slice(3) + url.search, {
    method: request.method, headers: ida, body: conCuerpo ? request.body : undefined, redirect: 'manual'
  });

  const vuelta = new Headers(cors);
  for (const h of CABECERAS_VUELTA) if (res.headers.has(h)) vuelta.set(h, res.headers.get(h));
  const location = res.headers.get('location');
  // La sesión de subida reanudable vuelve al worker, así el PUT tampoco sale directo a Google.
  if (location) vuelta.set('Location', location.startsWith(GOOGLE) ? url.origin + '/g/' + location.slice(GOOGLE.length) : location);
  return new Response(res.body, { status: res.status, headers: vuelta });
}
