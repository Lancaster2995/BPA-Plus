// Prueba el camino completo que usa la app: js/domain.js → js/nucleo.js → js/rust/bpa_nucleo.wasm,
// con los casos de rust/casos (salidas del JS original, ya retirado). Imprime OK o las diferencias.
//   node rust/probar-puente.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const casosDir = path.join(RAIZ, 'rust', 'casos');
const HOY = JSON.parse(fs.readFileSync(path.join(casosDir, 'dias.json'), 'utf8')).hoy;

const [ha, hm, hd] = HOY.split('-').map(Number);
class DateFijo extends Date {
  constructor(...a) { if (a.length === 0) super(ha, hm - 1, hd, 10, 0, 0); else super(...a); }
  static now() { return new DateFijo().getTime(); }
}
const wasm = fs.readFileSync(path.join(RAIZ, 'js', 'rust', 'bpa_nucleo.wasm'));
const ctx = {
  // Object, Array, JSON… los pone el vm: con los de Node la guardia de nucleo.js vería cada objeto
  // del vm como «raro» y todo caería al JS sin probar Rust.
  Date: DateFijo, console, TextEncoder, TextDecoder, WebAssembly,
  fetch: async () => new Response(wasm, { headers: { 'Content-Type': 'application/wasm' } }),
};
ctx.window = ctx;
vm.createContext(ctx);
ctx.BPAPLUS = { ui: { esc: String, icon: () => '', tag: () => '' } }; // retiro.js lo pide al cargar
for (const f of ['domain', 'nucleo', 'retiro']) vm.runInContext(fs.readFileSync(path.join(RAIZ, 'js', f + '.js'), 'utf8'), ctx);
// Los objetos de los casos vienen de este contexto de Node: se rehacen dentro del vm para que
// la guardia de nucleo.js los vea como objetos simples, como en el navegador.
const enVm = (x) => (x === undefined ? undefined : vm.runInContext('(' + JSON.stringify(x) + ')', ctx));
const decodificar = (x) => {
  if (x && typeof x === 'object' && !Array.isArray(x) && typeof x.$js === 'string') return x.$js === 'undefined' ? undefined : Number(x.$js);
  if (Array.isArray(x)) return x.map(decodificar);
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, decodificar(v)]));
  return x;
};
const N = ctx.BPAPLUS.nucleo, D = Object.assign({}, ctx.BPAPLUS.domain, ctx.BPAPLUS.retiro);
if (!(await N.cargar('bpa_nucleo.wasm'))) throw new Error('no cargó el núcleo');

// Cuenta qué funciones respondió Rust (no FALLA): una que nunca responde es que no se delega.
const deRust = {}, llamarOrig = N.llamar;
N.llamar = (f, a, h) => { const r = llamarOrig(f, a, h); if (r !== N.FALLA) deRust[f] = (deRust[f] || 0) + 1; return r; };
let total = 0;
const fallas = [];
for (const archivo of fs.readdirSync(casosDir)) {
  const fn = path.basename(archivo, '.json');
  const { casos } = JSON.parse(fs.readFileSync(path.join(casosDir, archivo), 'utf8'));
  for (const c of casos) {
    const args = decodificar(c.args).map(enVm);
    // hallazgos se graba con (checklist, respuestas) y recibe el acta
    let out;
    if (fn === 'hallazgos') out = D.hallazgos(enVm({ checklist: args[0], respuestas: args[1] }));
    // fase 7: el id del acta (nextId) es al azar y se graba fijo (args[1]); aplicarHallazgos se graba
    // como {h, campos}; leerActa como {error} si tira.
    else if (fn === 'actaNueva') { out = D.actaNueva(args[0]); out.id = args[1]; }
    else if (fn === 'aplicarHallazgos') {
      const a = args[0], h = D.aplicarHallazgos(a);
      out = { h, campos: { hallCritico: a.hallCritico, hallMayor: a.hallMayor, hallMenor: a.hallMenor, hall: a.hall, completada: a.completada } };
    } else if (fn === 'leerActa') {
      try { out = D.leerActa(args[0]); out.acta.id = args[1]; } catch (e) { out = { error: e.message }; }
    } else out = D[fn](...args);
    if (fn === 'queHacer') {
      out = out.map((f) => {
        const lista = f.kind === 'doc' ? args[0] : f.kind === 'cap' ? args[1] : args[2];
        return { kind: f.kind, i: lista.indexOf(f.obj), titulo: f.titulo, sub: f.sub, nivel: f.nivel };
      });
    }
    const esperado = decodificar(c.out);
    total++;
    // claves en orden: Rust devuelve los objetos con las claves ordenadas y nadie las recorre
    const canon = (k, v) => (typeof v === 'number' && !isFinite(v) ? String(v)
      : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((c) => [c, v[c]])) : v);
    const a = JSON.stringify(out, canon), b = JSON.stringify(esperado, canon);
    if (a !== b) fallas.push(`${fn}(${JSON.stringify(c.args)}) → ${a} · esperado ${b}`);
  }
}
// Escaneo y cronograma (drive.js): los casos que grabó rust-anything (rust/ra/fase6-rs) con «hoy»
// igual al de aquí, llamados como los llama la app. Los que el shim marca FALLA no son preguntas
// de la app; los demás tienen que dar lo mismo por el puente.
const F6 = path.join(RAIZ, 'rust', 'ra', 'fase6-rs', 'cases.jsonl');
const drive = [];
if (fs.existsSync(F6)) {
  ctx.localStorage = undefined;
  vm.runInContext(fs.readFileSync(path.join(RAIZ, 'js', 'drive.js'), 'utf8'), ctx);
  const DR = ctx.BPAPLUS.drive;
  const desmarcar = (x) => (x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length === 1 && (x.$undefined || typeof x.$num === 'string')
    ? (x.$undefined ? undefined : Number(x.$num)) : Array.isArray(x) ? x.map(desmarcar)
      : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, desmarcar(v)])) : x);
  for (const linea of fs.readFileSync(F6, 'utf8').split('\n')) {
    if (!linea.trim()) continue;
    const c = JSON.parse(linea);
    if (!('ok' in c) || c.args[0] !== HOY) continue;
    const [, ...a] = desmarcar(c.args).map(enVm);
    let out;
    if (c.fn === 'standardName') {
      const nowReal = ctx.Date.now; ctx.Date.now = () => a[0];
      try { out = DR.standardName(a[1], enVm({ name: a[2] }), a[3], a[4]); } finally { ctx.Date.now = nowReal; }
    } else if (c.fn === 'asignarCodigos') out = DR.asignarCodigos(enVm(JSON.parse(JSON.stringify(a[0]))), a[1], a[2]);
    else out = DR[c.fn](...a);
    drive.push(c.fn);
    total++;
    const canon = (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((x) => [x, v[x]])) : v);
    const x = JSON.stringify(out, canon), y = JSON.stringify(desmarcar(c.ok), canon);
    if (x !== y) fallas.push(`${c.fn}(${JSON.stringify(c.args).slice(0, 200)}) → ${x} · esperado ${y}`);
  }
}

// La guardia: una fecha como objeto no viaja a Rust; ya no hay JS detrás, así que es un Error con motivo.
const conDate = enVm({ rev: '2020-01-01' }); conDate.rev = new ctx.Date(2020, 0, 1);
try { D.edoc(conDate); fallas.push('edoc con Date: no lanzó'); } catch (e) { if (!/no se puede pasar/.test(e.message)) fallas.push('edoc con Date: ' + e.message); }

for (const fn of fs.readdirSync(casosDir).map((a) => path.basename(a, '.json')).concat([...new Set(drive)])) if (!deRust[fn]) fallas.push(fn + ': nunca respondió Rust');
console.log(`núcleo ${N.version}: ${total} casos por el puente`);
if (fallas.length) { console.log(fallas.length + ' distintos:\n' + fallas.slice(0, 20).join('\n')); process.exit(1); }
console.log('OK');
