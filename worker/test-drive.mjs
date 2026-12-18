// Prueba de worker/drive.js sin red: KV en memoria y Google simulado.  node worker/test-drive.mjs
import assert from 'node:assert/strict';
import { conectar, estado, desconectar, pasarAGoogle } from './drive.js';
import worker from './index.js';

const mapa = new Map();
const kv = {
  get: async (k, tipo) => (mapa.has(k) ? (tipo === 'json' ? JSON.parse(mapa.get(k)) : mapa.get(k)) : null),
  put: async (k, v) => { mapa.set(k, v); },
  delete: async (k) => { mapa.delete(k); }
};
const env = { AVISOS: kv, CUPO: kv, GOOGLE_CLIENT_SECRET: 'secreto' };
const pedidos = [];
let refreshFalla = false;
globalThis.fetch = async (url, o = {}) => {
  url = String(url);
  pedidos.push({ url, o });
  if (url === 'https://oauth2.googleapis.com/token') {
    const p = new URLSearchParams(o.body);
    assert.equal(p.get('client_secret'), 'secreto');
    if (p.get('grant_type') === 'authorization_code') {
      assert.equal(p.get('redirect_uri'), 'postmessage');
      return Response.json({ access_token: 'acc-1', refresh_token: 'ref-1', expires_in: 3600 });
    }
    if (refreshFalla) return Response.json({ error: 'invalid_grant' }, { status: 400 });
    return Response.json({ access_token: 'acc-2', expires_in: 3600 });
  }
  if (url.includes('/drive/v3/about')) return Response.json({ user: { emailAddress: 'dueno@gmail.com' } });
  if (url.includes('/upload/drive/v3/files?uploadType=resumable') && !url.includes('upload_id')) {
    return new Response(null, { status: 200, headers: { Location: 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=XYZ' } });
  }
  if (url.startsWith('https://www.googleapis.com/')) return new Response('datos', { status: 200, headers: { 'Content-Type': 'application/pdf' } });
  if (url === 'https://oauth2.googleapis.com/revoke') return new Response('');
  throw new Error('URL inesperada ' + url);
};
const W = 'https://bpa-plus.test';
const falla = async (p, status, codigo) => {
  const e = await p.then(() => null, (x) => x);
  assert(e, 'debía fallar'); assert.equal(e.status, status, e.message);
  if (codigo) assert.equal(e.codigo, codigo);
};

// Sin conexión: 409 con código, para que la app ofrezca conectar.
await falla(pasarAGoogle(new Request(W + '/g/drive/v3/files'), env, 'u1', {}), 409, 'drive-desconectado');
assert.deepEqual(await estado(env, 'u1'), { conectado: false });

// Conectar guarda el permiso del dueño y el correo.
assert.deepEqual(await conectar(env, 'u1', { code: 'c' }), { email: 'dueno@gmail.com' });
assert.equal(JSON.parse(mapa.get('drive/conexion')).refreshToken, 'ref-1');
assert.equal((await estado(env, 'u1')).email, 'dueno@gmail.com');
await falla(conectar(env, 'u2', { code: 'c' }), 403);

// Paso a Google: solo el dueño, solo Drive, con el token del dueño y la misma ruta.
await falla(pasarAGoogle(new Request(W + '/g/drive/v3/files'), env, 'u2', {}), 403);
await falla(pasarAGoogle(new Request(W + '/g/oauth2/v2/userinfo'), env, 'u1', {}), 404);
pedidos.length = 0;
const r = await pasarAGoogle(new Request(W + '/g/drive/v3/files/abc?alt=media', { headers: { Authorization: 'Bearer firebase' } }), env, 'u1', { 'Access-Control-Allow-Origin': 'x' });
assert.equal(await r.text(), 'datos');
assert.equal(r.headers.get('content-type'), 'application/pdf');
assert.equal(r.headers.get('access-control-allow-origin'), 'x');
assert.equal(pedidos[0].url, 'https://www.googleapis.com/drive/v3/files/abc?alt=media');
assert.equal(pedidos[0].o.headers.get('authorization'), 'Bearer acc-1', 'el token de Firebase no llega a Google');

// La sesión de subida vuelve al worker.
const s = await pasarAGoogle(new Request(W + '/g/upload/drive/v3/files?uploadType=resumable', {
  method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json', 'X-Upload-Content-Length': '3' } }), env, 'u1', {});
assert.equal(s.headers.get('location'), W + '/g/upload/drive/v3/files?uploadType=resumable&upload_id=XYZ');
assert.equal(pedidos.at(-1).o.headers.get('x-upload-content-length'), '3');
const put = await pasarAGoogle(new Request(s.headers.get('location'), { method: 'PUT', body: 'abc', headers: { 'Content-Range': 'bytes 0-2/3' }, duplex: 'half' }), env, 'u1', {});
assert.equal(put.status, 200);
assert.equal(pedidos.at(-1).o.headers.get('content-range'), 'bytes 0-2/3');

// Token vencido: se renueva; si Google lo rechaza, se olvida la conexión.
mapa.set('drive/acceso', JSON.stringify({ token: 'viejo', vence: Date.now() - 1 }));
refreshFalla = true;
const mod2 = await import('./drive.js?otra=1');   // módulo aparte: sin el token en memoria del primero
await falla(mod2.pasarAGoogle(new Request(W + '/g/drive/v3/files'), env, 'u1', {}), 409, 'drive-desconectado');
assert(!mapa.has('drive/conexion') && !mapa.has('drive/acceso'), 'invalid_grant borra la conexión');

// Desconectar revoca y borra.
refreshFalla = false;
await conectar(env, 'u1', { code: 'c' });
assert.deepEqual(await desconectar(env, 'u1'), { conectado: false });
assert(pedidos.some((p) => p.url === 'https://oauth2.googleapis.com/revoke'));
assert(!mapa.has('drive/conexion'));

// Por index.js: /g/ sin sesión de Firebase no llega a Drive; el preflight acepta PUT.
const sin = await worker.fetch(new Request(W + '/g/drive/v3/files', { headers: { Origin: 'https://bpa-db.web.app' } }), env);
assert.equal(sin.status, 401);
const pre = await worker.fetch(new Request(W + '/g/upload/drive/v3/files', { method: 'OPTIONS', headers: { Origin: 'https://bpa-db.web.app' } }), env);
assert.match(pre.headers.get('access-control-allow-methods'), /PUT/);
assert.match(pre.headers.get('access-control-expose-headers'), /Location/);
console.log('OK drive del worker');
