// Fase 3 de specs/003-reescritura-rust como módulo para rust-anything: las funciones JS de
// js/domain.js (la versión de respaldo, sin el wasm) con la forma con que las llama el núcleo.
import fs from 'node:fs';
import vm from 'node:vm';

/* «Hoy» llega como argumento, como en el núcleo (lo pone el JS): el reloj se para en ese día. */
const DateReal = Date;
let hoyFijo = [2026, 11, 3];
globalThis.Date = class extends DateReal {
  constructor(...a) { if (a.length === 0) super(hoyFijo[0], hoyFijo[1], hoyFijo[2], 10); else super(...a); }
  static now() { return new globalThis.Date().getTime(); }
};
globalThis.window = globalThis;
vm.runInThisContext(fs.readFileSync(new URL('../../../js/domain.js', import.meta.url), 'utf8'));
const D = globalThis.BPAPLUS.domain;

/* Solo lo que js/nucleo.js manda a Rust: lo demás (NaN, Infinity, funciones, undefined dentro de
   una lista, objetos que no son simples) se queda en el JS. Aquí eso es el error FALLA, y el
   port lo devuelve igual: así cada caso grabado es una pregunta que Rust sí recibe en la app. */
function guarda(k, v) {
  const x = this[k], t = typeof x;
  if ((t === 'number' && !isFinite(x)) || t === 'function' || t === 'symbol' || t === 'bigint' || (x === undefined && Array.isArray(this))) throw new Error('FALLA');
  if (x && t === 'object' && !Array.isArray(x)) { const p = Object.getPrototypeOf(x); if (p !== Object.prototype && p !== null) throw new Error('FALLA'); }
  return v;
}
/* El JS siempre manda un día real AAAA-MM-DD (isoHoy); otro valor no es una pregunta de la app. */
function fijarHoy(hoy) {
  if (typeof hoy !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(hoy)) throw new Error('FALLA');
  hoyFijo = [+hoy.slice(0, 4), +hoy.slice(5, 7) - 1, +hoy.slice(8)];
  if (D.isoHoy() !== hoy) throw new Error('FALLA');
}
const viaja = (...a) => a.forEach((x) => x !== undefined && JSON.stringify(x, guarda));

/** @param {string} hoy @param {unknown} iso @returns {number} */
export function dias(hoy, iso) { fijarHoy(hoy); viaja(iso); return D.dias(iso); }
/** @param {string} hoy @param {unknown} doc @returns {string} */
export function edoc(hoy, doc) { fijarHoy(hoy); viaja(doc); return D.edoc(doc); }
/** @param {string} hoy @param {unknown} cap @returns {string} */
export function ecap(hoy, cap) { fijarHoy(hoy); viaja(cap); return D.ecap(cap); }
/** @param {string} hoy @param {unknown} s @returns {string} */
export function normTxt(hoy, s) { fijarHoy(hoy); viaja(s); return D.normTxt(s); }
/** @param {string} hoy @param {unknown} nombre @returns {number} */
export function numeroEnNombre(hoy, nombre) { fijarHoy(hoy); viaja(nombre); if (typeof nombre !== 'string') throw new Error('FALLA'); return D.numeroEnNombre(nombre); }
/** @param {string} hoy @param {unknown} doc @param {string[]} crit @returns {string} */
export function criterioDeDoc(hoy, doc, crit) {
  fijarHoy(hoy);
  viaja(doc, crit);
  // domain.js: criterios con símbolos de RegExp los resuelve el JS
  if (!(Array.isArray(crit) && crit.every((c) => typeof c === 'string' && !/[.*+?^${}()|[\]\\/]/.test(c)))) throw new Error('FALLA');
  return D.criterioDeDoc(doc, crit); }
/** @param {string} hoy @param {unknown} docs @param {unknown} caps @param {unknown} insp @returns {unknown} */
export function scoreCumplimiento(hoy, docs, caps, insp) { fijarHoy(hoy); viaja(docs, caps, insp); return D.scoreCumplimiento(docs, caps, insp); }
/** queHacer con el objeto cambiado por su posición en la lista, como lo devuelve el núcleo.
 * @param {string} hoy @param {unknown} docs @param {unknown} caps @param {unknown} insp @returns {unknown} */
export function queHacer(hoy, docs, caps, insp) {
  fijarHoy(hoy);
  viaja(docs, caps, insp);
  return D.queHacer(docs, caps, insp).map((f) => {
    const lista = f.kind === 'doc' ? docs : f.kind === 'cap' ? caps : insp;
    return { kind: f.kind, i: lista.indexOf(f.obj), titulo: f.titulo, sub: f.sub, nivel: f.nivel };
  });
}
