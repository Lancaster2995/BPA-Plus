// Fase 7 de specs/003-reescritura-rust como módulo para rust-anything: checklist oficial, acta en
// blanco y formato de intercambio con autoinspecciones/ (js/domain.js), en su versión JS.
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

/* Solo lo que js/nucleo.js manda a Rust; lo demás se queda en el JS (FALLA). */
function guarda(k, v) {
  const x = this[k], t = typeof x;
  if ((t === 'number' && !isFinite(x)) || t === 'function' || t === 'symbol' || t === 'bigint' || (x === undefined && Array.isArray(this))) throw new Error('FALLA');
  if (x && t === 'object' && !Array.isArray(x)) { const p = Object.getPrototypeOf(x); if (p !== Object.prototype && p !== null) throw new Error('FALLA'); }
  return v;
}
function fijarHoy(hoy) {
  if (typeof hoy !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(hoy)) throw new Error('FALLA');
  hoyFijo = [+hoy.slice(0, 4), +hoy.slice(5, 7) - 1, +hoy.slice(8)];
  if (D.isoHoy() !== hoy) throw new Error('FALLA');
}
const viaja = (...a) => a.forEach((x) => x !== undefined && JSON.stringify(x, guarda));
/* Lo que recibe el JS de la app es una copia por JSON (nucleo.js no comparte objetos). */
const copia = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
/* El id (nextId, al azar) lo manda el JS: siempre una cadena. */
const id = (x) => { if (typeof x !== 'string') throw new Error('FALLA'); return x; };

/** @param {string} hoy @returns {unknown} */
export function checklistOficial(hoy) { fijarHoy(hoy); return D.checklistOficial(); }
/** @param {string} hoy @param {unknown} dg @param {unknown} idActa @returns {unknown} */
export function actaNueva(hoy, dg, idActa) {
  fijarHoy(hoy); id(idActa); viaja(dg);
  const a = D.actaNueva(copia(dg)); a.id = idActa; return a;
}
/** El recuento y los campos que el JS escribe en el acta.
 * @param {string} hoy @param {unknown} acta @returns {unknown} */
export function aplicarHallazgos(hoy, acta) {
  fijarHoy(hoy); viaja(acta);
  const c = copia(acta), h = D.aplicarHallazgos(c);
  return { h, campos: { hallCritico: c.hallCritico, hallMayor: c.hallMayor, hallMenor: c.hallMenor, hall: c.hall, completada: c.completada } };
}
/** @param {string} hoy @param {unknown} dg @param {unknown} acta @returns {unknown} */
export function formatoActa(hoy, dg, acta) { fijarHoy(hoy); viaja(dg, acta); return D.formatoActa(copia(dg), copia(acta)); }
/** @param {string} hoy @param {unknown} obj @param {unknown} idActa @returns {unknown} */
export function leerActa(hoy, obj, idActa) {
  fijarHoy(hoy); id(idActa); viaja(obj);
  const r = D.leerActa(copia(obj)); r.acta.id = idActa; return r;
}
