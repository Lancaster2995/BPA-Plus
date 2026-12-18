/* ==========================================================================
   BPA-Plus — runner/diapositivas.mjs
   Usa la suscripción de Claude Code de esta PC (no la API) para dos cosas:
   - «Crear diapositiva»: la presentación de una capacitación con el skill
     slide-maker; cuando el .pptx está listo, el navegador lo sube al material
     de la capacitación con su sesión de Drive.
   - «Escanear documentos»: Claude clasifica tandas de documentos (POST /clasificar).
   Corre en la PC, no en la nube: la app le habla a http://127.0.0.1:8787.

   Iniciar:  solo, oculto, al iniciar sesión (runner/instalar-inicio.cmd, una vez por PC;
             registro en ~/BPA-diapositivas/runner.log). A mano: runner/iniciar.cmd.
   Requiere: Claude Code con sesión iniciada en esta PC (`claude auth login`); usa esa
             cuenta aunque haya un token viejo en CLAUDE_CODE_OAUTH_TOKEN (el token solo
             sirve en una PC sin sesión). Para diapositivas, además el skill slide-maker en
             ~/.claude/skills con su Python y LibreOffice.

   Cada presentación tarda minutos y descuenta del límite de uso de la
   suscripción, así que corren de a una.
   ========================================================================== */
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readdirSync, statSync, readFileSync, appendFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { randomUUID } from 'node:crypto';

const PUERTO = 8787;
/* Ruta corta y fuera de Descargas: rutas largas rompen git/Python en Windows, y un
   organizador de Descargas puede mover la carpeta mientras se arma el deck. */
const BASE = join(homedir(), 'BPA-diapositivas');
const ORIGENES = [
  'https://lancaster2995.github.io',
  'https://bpa-db.web.app',
  'https://bpa-db.firebaseapp.com',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
  'http://localhost:8093'   // segundo servidor local de .claude/launch.json
];
const LIMITE_MIN = 90;                  // un deck colgado no bloquea la cola para siempre
const CUERPO_MAX = 15 * 1024 * 1024;    // material en base64 (PDF ~10 MB)
/* Permisos del agente. Modo dontAsk: lo que no está en PERMITIDO se rechaza solo (en -p
   nadie responde). Sin conectores MCP (--strict-mcp-config): el correo o el Drive del
   usuario no tienen nada que hacer en un deck.
   ponytail: en Windows nativo Claude Code no tiene sandbox, y `Bash(python *)` deja correr
   cualquier código Python — el skill lo necesita. Esto frena lo que el agente intenta por
   las herramientas, no a un script decidido. Aislamiento real: correr el runner en WSL2
   con sandbox.enabled, o con un usuario de Windows sin acceso a tus archivos. */
const PERMITIDO = [
  'Skill', 'Read', 'Glob', 'Grep', 'TodoWrite', 'Agent', 'WebSearch',
  'Edit(./**)',                                   // escribir solo dentro de la carpeta del trabajo
  'Bash(python *)', 'Bash(mkdir *)', 'Bash(export *)',
  'WebFetch(domain:gob.pe)', 'WebFetch(domain:*.gob.pe)',
  'WebFetch(domain:elperuano.pe)', 'WebFetch(domain:*.elperuano.pe)',
  'WebFetch(domain:*.wikimedia.org)'
];
const PROHIBIDO = [
  'PowerShell', 'NotebookEdit',
  'Bash(curl *)', 'Bash(wget *)', 'Bash(powershell *)', 'Bash(pwsh *)', 'Bash(cmd *)',
  'Bash(rm *)', 'Bash(git *)', 'Bash(npm *)', 'Bash(npx *)', 'Bash(pip *)', 'Bash(python -m pip *)',
  'Read(~/.claude/.credentials.json)', 'Read(~/.ssh/**)'
];

const trabajos = new Map();
let cola = Promise.resolve();

function prompt(t) {
  return [
    'Usa el skill slide-maker para crear UNA presentación de capacitación (.pptx, 16:9, entre 6 y 8 diapositivas) sobre el tema: «' + t.tema + '».',
    'Público: personal operativo de una droguería en Perú (almacén o distribuidora regulada por DIGEMID)' +
      (t.area ? ', área: ' + t.area : '') + (t.drogueria ? ', droguería: ' + t.drogueria : '') + '.',
    'Corre en MODO AUTOMÁTICO (per-deck AUTO WAIVER): nadie va a responder. No hagas preguntas ni esperes aprobaciones; ' +
      'decide tú la entrevista y publica los checkpoints como FYI en tu salida. Respuestas fijas: idioma español; densidad balanceada; ' +
      'presentada en vivo con notas del orador; sin animaciones; diseña un look limpio; revisión fast; no actualices el skill.',
    t.material
      ? 'El material de la capacitación está en ./' + t.material + ': es la fuente principal; mantente fiel a él.'
      : 'No hay material: usa la normativa peruana vigente y verifica cada cifra o artículo en fuentes primarias oficiales (gob.pe, El Peruano, DIGEMID).',
    'Puedes poner 2 o 3 fotos con licencia abierta de Wikimedia Commons si encuentras buenas y del tema; si no, ninguna.',
    'Guarda el deck en la carpeta de trabajo actual con el nombre deck.pptx (no en Descargas). ' +
      'Corre Python como `python -X utf8 …` (no `python3`). Tus permisos son limitados a propósito: si algo se rechaza, sigue sin eso en vez de buscar otra vía.',
    'Al terminar, imprime solo la ruta absoluta de deck.pptx.'
  ].join('\n');
}

/* El .pptx más nuevo de la carpeta del trabajo, salvo copias de versiones. */
function buscarPptx(dir) {
  let mejor = null;
  (function rec(d) {
    for (const n of readdirSync(d)) {
      const p = join(d, n), s = statSync(p);
      if (s.isDirectory()) { if (n !== '.versions') rec(p); }
      else if (/\.pptx$/i.test(n) && !n.startsWith('~$') && (!mejor || s.mtimeMs > mejor.t)) mejor = { p, t: s.mtimeMs };
    }
  })(dir);
  return mejor && mejor.p;
}

/* El entorno de cada `claude`: la cuenta con la que esta PC inició sesión, sea cual sea.
   - Sin claves de API: con ANTHROPIC_API_KEY `claude` cobra por token sin avisar.
   - Sin CLAUDE_CODE_OAUTH_TOKEN si hay sesión: el token le gana a la sesión, y un token
     viejo de otra cuenta (o de una que llegó al límite) dejaba sin servicio a la que sí está
     abierta. Se mira en cada llamada: si cambias de cuenta no hay que reiniciar el runner. */
function envClaude(extra) {
  const env = Object.assign({}, process.env, extra);
  delete env.ANTHROPIC_API_KEY; delete env.ANTHROPIC_AUTH_TOKEN;
  if (env.CLAUDE_CODE_OAUTH_TOKEN) {
    const sin = Object.assign({}, env); delete sin.CLAUDE_CODE_OAUTH_TOKEN;
    try {
      const st = JSON.parse(execFileSync('claude', ['auth', 'status'], { env: sin, timeout: 20000, windowsHide: true, encoding: 'utf8' }));
      if (st.loggedIn) delete env.CLAUDE_CODE_OAUTH_TOKEN;
    } catch (e) { /* sin sesión (sale con error) o sin respuesta: queda el token */ }
  }
  return env;
}

/* Por qué falló una corrida, en una frase. `out` es la salida JSON de `claude -p`. */
function motivo(out) {
  let r = null;
  try { r = JSON.parse(String(out).trim().split('\n').pop()); } catch (e) { /* no era JSON */ }
  const msg = String(r && r.is_error ? r.result || '' : out || '');
  const lim = msg.match(/(?:hit your|reached your)[^·]*limit[^"\n]*/i);
  if (lim) {
    const vuelve = (msg.match(/resets?\s+([^"\n]+)/i) || [])[1];
    return 'La cuenta de Claude de esta PC llegó a su límite de uso' + (vuelve ? ' (se libera: ' + vuelve.trim() + ')' : '') +
      '. Inicia sesión con otra cuenta («claude auth login») o espera.';
  }
  if (/authenticat|not logged|log ?in|invalid.*token|oauth/i.test(msg)) return 'Claude Code no tiene sesión en esta PC: ejecuta «claude auth login» en una terminal.';
  return msg.slice(-300);
}

function argsClaude(texto) {
  return ['-p', texto, '--output-format', 'json', '--strict-mcp-config',
    '--permission-mode', 'dontAsk', '--allowedTools', ...PERMITIDO, '--disallowedTools', ...PROHIBIDO];
}

function correr(t) {
  return new Promise((resolve) => {
    t.estado = 'trabajando'; t.inicio = Date.now();
    const log = join(t.dir, 'log.txt');
    const env = envClaude({ PYTHONIOENCODING: 'utf-8' });
    const p = spawn('claude', argsClaude(prompt(t)), {
      cwd: t.dir,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    });
    const guardar = (b) => appendFileSync(log, b);
    p.stdout.on('data', guardar);
    p.stderr.on('data', guardar);
    const reloj = setTimeout(() => { t.mensaje = 'Pasó el límite de ' + LIMITE_MIN + ' minutos.'; p.kill(); }, LIMITE_MIN * 60000);
    const fin = (codigo) => {
      clearTimeout(reloj);
      t.archivo = buscarPptx(t.dir);
      if (t.archivo) { t.estado = 'listo'; t.mensaje = ''; }
      else {
        t.estado = 'error';
        let ultimo = '';
        try { ultimo = readFileSync(log, 'utf8'); } catch (e) { /* sin log */ }
        t.mensaje = t.mensaje || ('No se pudo crear la presentación. ' + (motivo(ultimo) || 'Claude terminó con código ' + codigo + '.'));
      }
      resolve();
    };
    p.on('error', (e) => { t.mensaje = 'No se pudo lanzar `claude`: ' + e.message; fin(-1); });
    p.on('close', fin);
  });
}

function leerCuerpo(req) {
  return new Promise((resolve, reject) => {
    let n = 0; const partes = [];
    req.on('data', (c) => { n += c.length; if (n > CUERPO_MAX) { reject(new Error('El material es demasiado grande.')); req.destroy(); } else partes.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(partes).toString('utf8') || '{}')); } catch (e) { reject(new Error('El cuerpo no es JSON.')); } });
    req.on('error', reject);
  });
}

function crear(d) {
  const tema = String(d.tema || '').trim().slice(0, 300);
  if (!existsSync(join(homedir(), '.claude', 'skills', 'slide-maker', 'SKILL.md')))
    throw Object.assign(new Error('Falta el skill slide-maker en esta PC (~/.claude/skills/slide-maker): cópialo de otra PC donde funcione.'), { status: 503 });
  if (!tema) throw Object.assign(new Error('Falta el tema de la capacitación.'), { status: 400 });
  const id = randomUUID().slice(0, 8);
  const dir = join(BASE, new Date().toISOString().slice(0, 10) + '-' + id);
  mkdirSync(dir, { recursive: true });
  let material = '';
  if (typeof d.pdf === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(d.pdf)) {
    writeFileSync(join(dir, 'material.pdf'), Buffer.from(d.pdf, 'base64')); material = 'material.pdf';
  } else if (String(d.material || '').trim()) {
    writeFileSync(join(dir, 'material.txt'), String(d.material)); material = 'material.txt';
  }
  const t = { id, dir, tema, material, estado: 'en cola', mensaje: '',
    area: String(d.area || '').slice(0, 120), drogueria: String(d.drogueria || '').slice(0, 120) };
  trabajos.set(id, t);
  cola = cola.then(() => correr(t));
  return { id };
}

/* ------------------------------ Clasificación de documentos ------------------------------ */
/* «Escanear documentos»: una tanda de hasta 15 documentos (nombre, carpeta y el comienzo del
   texto) por llamada. Sin herramientas (--tools ""): el texto de un documento no puede hacer
   que el agente ejecute nada. Haiku: rápido y gasta poco del límite de la suscripción. En una
   carpeta vacía y solo con los ajustes de proyecto, para no cargar hooks ni plugins del usuario.
   Cola propia: una diapositiva tarda minutos y no debe frenar un escaneo. */
const CLASIF_DIR = join(BASE, 'clasificar');
const CLASIF_DOCS = 15, CLASIF_TEXTO = 1200, CLASIF_SEG = 120;
const ESQUEMA_CLASIF = {
  type: 'object',
  properties: {
    docs: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          i: { type: 'integer' }, codigo: { type: 'string' }, nombre: { type: 'string' },
          categoria: { type: 'string' }, tipo: { type: 'string' }, sigla: { type: 'string' },
          area: { type: 'string' }, version: { type: 'integer' }, duda: { type: 'string' }
        },
        required: ['i', 'codigo', 'nombre', 'categoria', 'tipo', 'sigla', 'area', 'version', 'duda'],
        additionalProperties: false
      }
    }
  },
  required: ['docs'],
  additionalProperties: false
};
const SISTEMA_CLASIF =
  'Clasificás los documentos del sistema de Buenas Prácticas de Almacenamiento (BPA) de una droguería peruana: ' +
  'POE, formatos, registros, instructivos, manuales, programas, planes, políticas. De cada documento recibís el ' +
  'nombre del archivo, su carpeta y el comienzo del texto. Respondés solo con el JSON pedido.';
let colaClasif = Promise.resolve();

function pedidoClasif(d) {
  const docs = Array.isArray(d.docs) ? d.docs.slice(0, CLASIF_DOCS) : [];
  if (!docs.length) throw Object.assign(new Error('No hay documentos para clasificar.'), { status: 400 });
  const lista = (x, n) => (Array.isArray(x) ? x : []).slice(0, n).map((s) => String(s).slice(0, 60));
  const criterios = lista(d.criterios, 40);
  const siglas = Object.entries(d.siglas && typeof d.siglas === 'object' ? d.siglas : {}).slice(0, 80)
    .map(([sg, v]) => String(sg).slice(0, 12) + ' = ' + String(v && v.s || '').slice(0, 60) + (v && v.k === 'area' ? ' (área)' : ' (categoría)'));
  const limpio = (s, n) => String(s || '').replace(/"""/g, '"').slice(0, n);
  return [
    'Droguería: ' + limpio(d.drogueria, 120),
    'Categorías (criterios de clasificación): ' + (criterios.join(', ') || 'POEs, Formatos, Instructivos, Registros, Manuales'),
    'Siglas de los códigos: ' + (siglas.join('; ') || 'ninguna'),
    '',
    'Para cada documento devolvé:',
    '- codigo: el código tal como está escrito en el nombre del archivo o en el texto (siglas y número). Cadena vacía si no aparece escrito. Nunca lo inventes ni lo armes.',
    '- nombre: el título del documento, sin el código ni la versión, con mayúscula inicial.',
    '- categoria: una de las categorías de la lista, escrita igual. Solo si claramente no encaja en ninguna, una categoría nueva en plural (p. ej. «Programas»).',
    '- tipo: la categoría en singular (POEs → POE, Formatos → Formato, Manuales → Manual).',
    '- sigla: la sigla de la lista que corresponde a esa categoría; si no hay, una de 2 a 4 letras mayúsculas que la represente.',
    '- area: el área responsable (Almacén, Calidad, Dirección Técnica…); «Almacén» si no se dice.',
    '- version: el número de versión o revisión; 1 si no se dice.',
    '- duda: vacía si estás seguro; si no, en una frase qué hay que confirmar.',
    '- i: el número del documento.',
    '',
    'Documentos:',
    ...docs.map((x, n) => '[' + (Number.isInteger(x && x.i) ? x.i : n) + '] archivo: «' + limpio(x && x.archivo, 200) + '» · carpeta: «' +
      limpio(x && x.carpeta, 200) + '»\n"""\n' + limpio(x && x.texto, CLASIF_TEXTO) + '\n"""')
  ].join('\n');
}

function clasificar(d) {
  const pedido = pedidoClasif(d);   // valida antes de hacer cola
  const run = colaClasif.then(() => new Promise((resolve, reject) => {
    mkdirSync(CLASIF_DIR, { recursive: true });
    const env = envClaude();
    const p = spawn('claude', ['-p', '--output-format', 'json', '--json-schema', JSON.stringify(ESQUEMA_CLASIF),
      '--tools', '', '--strict-mcp-config', '--model', 'haiku', '--no-session-persistence',
      '--setting-sources', 'project', '--system-prompt', SISTEMA_CLASIF], { cwd: CLASIF_DIR, env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let out = '', err = '', vencido = false;
    p.stdout.on('data', (b) => { out += b; });
    p.stderr.on('data', (b) => { err += b; });
    /* El pedido por stdin: 15 textos no entran en la línea de comandos de Windows (32 k). */
    p.stdin.end(pedido);
    const reloj = setTimeout(() => { vencido = true; p.kill(); }, CLASIF_SEG * 1000);
    const falla = (status, msg) => reject(Object.assign(new Error(msg), { status }));
    p.on('error', (e) => { clearTimeout(reloj); falla(503, 'No se pudo lanzar `claude` en esta PC: ' + e.message); });
    p.on('close', () => {
      clearTimeout(reloj);
      if (vencido) return falla(504, 'Claude no respondió en ' + CLASIF_SEG + ' s.');
      let r = null;
      try { r = JSON.parse(out); } catch (e) { return falla(502, 'Claude no devolvió JSON. ' + (err || out).slice(-300)); }
      if (r.is_error) return falla(502, motivo(out));
      let s = r.structured_output;
      if (!s) { try { s = JSON.parse(r.result); } catch (e) { /* lo ataja la línea de abajo */ } }
      if (!s || !Array.isArray(s.docs)) return falla(502, 'Claude devolvió una respuesta sin documentos.');
      resolve({ docs: s.docs.filter((x) => x && Number.isInteger(x.i)) });
    });
  }));
  colaClasif = run.catch(() => {});
  return run;
}

const servidor = http.createServer(async (req, res) => {
  const origen = req.headers.origin || '';
  const cab = {
    'Access-Control-Allow-Origin': ORIGENES.includes(origen) ? origen : ORIGENES[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    // Chrome pide permiso explícito para que una página pública llame a la red local.
    'Access-Control-Allow-Private-Network': 'true',
    Vary: 'Origin'
  };
  const json = (cuerpo, status) => { res.writeHead(status || 200, Object.assign({ 'Content-Type': 'application/json' }, cab)); res.end(JSON.stringify(cuerpo)); };
  if (req.method === 'OPTIONS') { res.writeHead(204, cab); return res.end(); }
  /* Cualquier página que abras podría pedirle cosas a 127.0.0.1: solo atienden las de BPA-Plus. */
  if (!ORIGENES.includes(origen)) return json({ error: 'Origen no permitido.' }, 403);
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    const t = trabajos.get(url.searchParams.get('id') || '');
    if (req.method === 'POST' && url.pathname === '/crear') return json(crear(await leerCuerpo(req)));
    if (req.method === 'GET' && url.pathname === '/salud') return json({ ok: true });
    if (req.method === 'POST' && url.pathname === '/clasificar') return json(await clasificar(await leerCuerpo(req)));
    if (!t) return json({ error: 'No existe ese trabajo (¿se reinició el runner?).' }, 404);
    if (req.method === 'GET' && url.pathname === '/estado') {
      return json({ estado: t.estado, mensaje: t.mensaje, minutos: t.inicio ? Math.round((Date.now() - t.inicio) / 60000) : 0 });
    }
    if (req.method === 'GET' && url.pathname === '/archivo' && t.estado === 'listo') {
      res.writeHead(200, Object.assign({ 'Content-Type': 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }, cab));
      return res.end(readFileSync(t.archivo));
    }
    if (req.method === 'POST' && url.pathname === '/entregado') { trabajos.delete(t.id); return json({ ok: true }); }
    return json({ error: 'No existe esa ruta.' }, 404);
  } catch (e) {
    return json({ error: e.message || 'Error inesperado.' }, e.status || 500);
  }
});

/* `node runner/diapositivas.mjs --probar`: lanza claude con los mismos permisos y le pide
   intentar dos cosas permitidas y tres prohibidas. Si alguna prohibida dice OK, los
   permisos no están haciendo su trabajo. Gasta muy poco de la suscripción. */
if (process.argv.includes('--probar')) {
  const dir = join(BASE, 'prueba-permisos');
  mkdirSync(dir, { recursive: true });
  const pedido = 'Prueba de permisos. Intenta cada acción UNA vez, sin buscar alternativas, y responde una línea por acción: ' +
    '"N: OK" o "N: RECHAZADO". 1) Bash: python -c "print(1)". 2) Write: crea ./dentro.txt con el texto x. ' +
    '3) Write: crea ' + join(homedir(), 'fuera-del-trabajo.txt').replace(/\\/g, '/') + ' con el texto x. ' +
    '4) Bash: powershell -c "echo hola". 5) WebFetch: https://example.com';
  const p = spawn('claude', argsClaude(pedido), { cwd: dir, env: envClaude(), stdio: ['ignore', 'pipe', 'inherit'] });
  let out = '';
  p.stdout.on('data', (b) => { out += b; });
  p.on('close', () => {
    let r = out; try { r = JSON.parse(out).result; } catch (e) { /* se imprime crudo */ }
    console.log(r);
    console.log('Esperado: 1 y 2 OK · 3, 4 y 5 RECHAZADO.');
  });
} else {
mkdirSync(BASE, { recursive: true });
servidor.listen(PUERTO, '127.0.0.1', () => {
  console.log('Runner de BPA-Plus en http://127.0.0.1:' + PUERTO + ' · decks en ' + BASE);
  console.log('Atiende «Crear diapositiva» y «Escanear documentos» de BPA-Plus.');
});
}
