// Fase 4 de specs/003-reescritura-rust como módulo para rust-anything: cifras del retiro
// (js/retiro.js) y del acta (js/domain.js), en su versión JS, como las pide el núcleo.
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
globalThis.BPAPLUS.ui = { esc: String, icon: () => '', tag: () => '' }; // retiro.js lo pide al cargar
vm.runInThisContext(fs.readFileSync(new URL('../../../js/retiro.js', import.meta.url), 'utf8'));
const R = globalThis.BPAPLUS.retiro;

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

/** @param {string} hoy @param {unknown} r @returns {number} */
export function recuperado(hoy, r) { fijarHoy(hoy); viaja(r); return R.recuperado(r); }
/** @param {string} hoy @param {unknown} r @returns {number} */
export function distribuida(hoy, r) { fijarHoy(hoy); viaja(r); return R.distribuida(r); }
/** @param {string} hoy @param {unknown} r @returns {number} */
export function enAlmacen(hoy, r) { fijarHoy(hoy); viaja(r); return R.enAlmacen(r); }
/** @param {string} hoy @param {unknown} d @returns {number} */
export function consumida(hoy, d) { fijarHoy(hoy); viaja(d); return R.consumida(d); }
/** @param {string} hoy @param {unknown} r @returns {string} */
export function anio(hoy, r) { fijarHoy(hoy); viaja(r); return R.anio(r); }
/** retiro.js manda a Rust solo un índice numérico.
 * @param {string} hoy @param {unknown} r @param {unknown} i @returns {string} */
export function nroDoc(hoy, r, i) { fijarHoy(hoy); if (typeof i !== 'number') throw new Error('FALLA'); viaja(r, i); return R.nroDoc(r, i); }
/** domain.js manda a Rust solo `{seccion}` y un índice numérico.
 * @param {string} hoy @param {unknown} sec @param {unknown} i @returns {string} */
export function clave(hoy, sec, i) {
  fijarHoy(hoy);
  if (typeof i !== 'number') throw new Error('FALLA');
  viaja({ seccion: sec.seccion }, i);
  return D.clave(sec, i);
}
/** domain.js manda el checklist del acta (o el oficial, que arma el JS) y las respuestas.
 * @param {string} hoy @param {unknown} checklist @param {unknown} respuestas @returns {unknown} */
export function hallazgos(hoy, checklist, respuestas) {
  fijarHoy(hoy);
  if (!checklist) throw new Error('FALLA');
  viaja(checklist, respuestas);
  return D.hallazgos({ checklist, respuestas });
}
