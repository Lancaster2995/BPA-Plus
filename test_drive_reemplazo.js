const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

/* Reemplazo del archivo vigente (`ponerVigente`): versión mayor → «Versiones anteriores»;
   misma versión → el archivo que subió BPA Plus va a la papelera de Drive; uno vinculado del
   cliente no se toca. Prueba: node test_drive_reemplazo.js */
function cargar(conectado) {
  const llamadas = [];
  const window = { BPAPLUS: { domain: {}, ui: {} } };
  const localStorage = {
    getItem: () => conectado ? JSON.stringify({ token: 't', expiresAt: Date.now() + 3600e3 }) : null,
    setItem() {}
  };
  const fetch = (url, opts) => { llamadas.push([url, opts && opts.method, opts && opts.body]); return Promise.resolve({ ok: true }); };
  vm.runInNewContext(fs.readFileSync('js/drive.js', 'utf8'), { window, localStorage, fetch });
  return { poner: window.BPAPLUS.drive.ponerVigente, llamadas };
}

const subido = { driveId: 'viejo', uploadedAt: 1 };
const nuevo = { driveId: 'nuevo', uploadedAt: 2 };
const ficha = { codigo: 'SGC-001', version: 5, file: subido, history: [] };

let { poner, llamadas } = cargar(true);

// Misma versión (una corrección): el viejo va a la papelera y no a «Versiones anteriores».
let d = poner(ficha, nuevo, 5);
assert.equal(d.file, nuevo);
assert.equal(d.version, 5);
assert.equal(d.history.length, 0);
assert.equal(llamadas.length, 1);
assert.match(llamadas[0][0], /\/files\/viejo$/);
assert.equal(llamadas[0][1], 'PATCH');
assert.equal(llamadas[0][2], '{"trashed":true}');

// Versión mayor: el viejo queda archivado y no se toca en Drive.
llamadas.length = 0;
d = poner(ficha, nuevo, 6);
assert.equal(d.history.length, 1);
assert.equal(d.history[0], subido);
assert.equal(llamadas.length, 0);

// Archivo vinculado del cliente (no lo subió BPA Plus): nunca a la papelera.
poner(Object.assign({}, ficha, { file: { driveId: 'cliente' } }), nuevo, 5);
assert.equal(llamadas.length, 0);

// El mismo archivo otra vez: nada que archivar ni mandar a la papelera.
d = poner(ficha, { driveId: 'viejo', name: 'otro nombre' }, 5);
assert.equal(d.history.length, 0);
assert.equal(llamadas.length, 0);

// Sin sesión de Google no se pide una: el viejo queda como estaba.
({ poner, llamadas } = cargar(false));
poner(ficha, nuevo, 5);
assert.equal(llamadas.length, 0);

console.log('reemplazo OK');
