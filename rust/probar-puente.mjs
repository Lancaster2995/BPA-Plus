// Prueba el camino completo que usa la app: js/domain.js → js/nucleo.js → js/rust/bpa_nucleo.wasm,
// con los casos de rust/casos (salidas del JS original). Imprime OK o las diferencias.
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
  Date: DateFijo, Math, JSON, String, Number, Object, Array, RegExp, isFinite, parseInt, Infinity, NaN, console,
  TextEncoder, TextDecoder, WebAssembly, Promise, Error,
  fetch: async () => new Response(wasm, { headers: { 'Content-Type': 'application/wasm' } }),
};
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ['domain', 'nucleo']) vm.runInContext(fs.readFileSync(path.join(RAIZ, 'js', f + '.js'), 'utf8'), ctx);
// Los objetos de los casos vienen de este contexto de Node: se rehacen dentro del vm para que
// la guardia de nucleo.js los vea como objetos simples, como en el navegador.
const enVm = (x) => (x === undefined ? undefined : vm.runInContext('(' + JSON.stringify(x) + ')', ctx));
const decodificar = (x) => {
  if (x && typeof x === 'object' && !Array.isArray(x) && typeof x.$js === 'string') return x.$js === 'undefined' ? undefined : Number(x.$js);
  if (Array.isArray(x)) return x.map(decodificar);
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, decodificar(v)]));
  return x;
};
const N = ctx.BPAPLUS.nucleo, D = ctx.BPAPLUS.domain;
if (!(await N.cargar('bpa_nucleo.wasm'))) throw new Error('no cargó el núcleo');

let total = 0;
const fallas = [];
for (const archivo of fs.readdirSync(casosDir)) {
  const fn = path.basename(archivo, '.json');
  const { casos } = JSON.parse(fs.readFileSync(path.join(casosDir, archivo), 'utf8'));
  for (const c of casos) {
    const args = decodificar(c.args).map(enVm);
    let out = D[fn](...args);
    if (fn === 'queHacer') {
      out = out.map((f) => {
        const lista = f.kind === 'doc' ? args[0] : f.kind === 'cap' ? args[1] : args[2];
        return { kind: f.kind, i: lista.indexOf(f.obj), titulo: f.titulo, sub: f.sub, nivel: f.nivel };
      });
    }
    const esperado = decodificar(c.out);
    total++;
    const a = JSON.stringify(out, (k, v) => (typeof v === 'number' && !isFinite(v) ? String(v) : v));
    const b = JSON.stringify(esperado, (k, v) => (typeof v === 'number' && !isFinite(v) ? String(v) : v));
    if (a !== b) fallas.push(`${fn}(${JSON.stringify(c.args)}) → ${a} · esperado ${b}`);
  }
}
// La guardia: una fecha como objeto no viaja a Rust y la respuesta sigue siendo la del JS.
const conDate = enVm({ rev: '2020-01-01' }); conDate.rev = new ctx.Date(2020, 0, 1);
if (D.edoc(conDate) !== 'vigente') fallas.push('edoc con Date: ' + D.edoc(conDate));

console.log(`núcleo ${N.version}: ${total} casos por el puente`);
if (fallas.length) { console.log(fallas.length + ' distintos:\n' + fallas.slice(0, 20).join('\n')); process.exit(1); }
console.log('OK');
