// Fase 6 de specs/003-reescritura-rust como módulo para rust-anything: lectura de códigos del
// escaneo y del cronograma (js/drive.js), en su versión JS, con lo que el núcleo recibe.
import fs from 'node:fs';
import vm from 'node:vm';

/* «Hoy» llega como argumento, como en el núcleo (lo pone el JS): el reloj se para en ese día. */
const DateReal = Date;
let hoyFijo = [2026, 11, 3], ahoraFijo = null;
globalThis.Date = class extends DateReal {
  constructor(...a) { if (a.length === 0) super(hoyFijo[0], hoyFijo[1], hoyFijo[2], 10); else super(...a); }
  static now() { return ahoraFijo !== null ? ahoraFijo : new globalThis.Date().getTime(); }
};
globalThis.window = globalThis;
vm.runInThisContext(fs.readFileSync(new URL('../../../js/domain.js', import.meta.url), 'utf8'));
const D = globalThis.BPAPLUS.domain;
globalThis.BPAPLUS.ui = {};
Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true }); // el acceso a Drive no se usa aquí
vm.runInThisContext(fs.readFileSync(new URL('../../../js/drive.js', import.meta.url), 'utf8'));
const dr = globalThis.BPAPLUS.drive;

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
const simple = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const viaja = (...a) => a.forEach((x) => x !== undefined && JSON.stringify(x, guarda));

/** @param {string} hoy @param {unknown} value @returns {string} */
export function normalizeCode(hoy, value) { fijarHoy(hoy); viaja(value); return dr.normalizeCode(value); }
/** @param {string} hoy @param {unknown} value @returns {boolean} */
export function isStandardCode(hoy, value) { fijarHoy(hoy); viaja(value); return dr.isStandardCode(value); }
/** @param {string} hoy @param {unknown} name @returns {string} */
export function codigoFromName(hoy, name) { fijarHoy(hoy); viaja(name); return dr.codigoFromName(name); }
/** @param {string} hoy @param {unknown} name @param {unknown} siglas @returns {string} */
export function codigoFlexible(hoy, name, siglas) { fijarHoy(hoy); viaja(name, siglas); return dr.codigoFlexible(name, siglas); }
/** drive.js manda siempre las siglas (siglasDe() si no las tenía).
 * @param {string} hoy @param {unknown} codigo @param {unknown} siglas @returns {unknown} */
export function leerCodigo(hoy, codigo, siglas) { fijarHoy(hoy); if (!siglas) throw new Error('FALLA'); viaja(codigo, siglas); return dr.leerCodigo(codigo, siglas); }
/** @param {string} hoy @param {unknown} name @returns {number} */
export function versionFromName(hoy, name) { fijarHoy(hoy); viaja(name); return dr.versionFromName(name); }
/** @param {string} hoy @param {unknown} text @param {unknown} codigo @returns {number} */
export function versionEnTexto(hoy, text, codigo) { fijarHoy(hoy); viaja(text, codigo); return dr.versionEnTexto(text, codigo); }
/** @param {string} hoy @param {unknown} text @returns {unknown} */
export function finVigencia(hoy, text) { fijarHoy(hoy); viaja(text); return dr.finVigencia(text); }
/** @param {string} hoy @param {unknown} s @returns {unknown} */
export function parseFechaTexto(hoy, s) { fijarHoy(hoy); viaja(s); return dr.parseFechaTexto(s); }
/** @param {string} hoy @param {unknown} name @param {unknown} siglas @param {unknown} criterios @returns {string} */
export function tipoFromName(hoy, name, siglas, criterios) { fijarHoy(hoy); viaja(name, siglas, criterios); return dr.tipoFromName(name, siglas, criterios); }
/** @param {string} hoy @param {unknown} name @param {unknown} siglas @returns {string} */
export function areaFromName(hoy, name, siglas) { fijarHoy(hoy); viaja(name, siglas); return dr.areaFromName(name, siglas); }
/** drive.js manda el nombre del archivo, no el archivo, y la hora (Date.now) de la PC.
 * @param {string} hoy @param {unknown} ahora @param {unknown} doc @param {unknown} fileName @param {unknown} role @param {unknown} version @returns {string} */
export function standardName(hoy, ahora, doc, fileName, role, version) {
  fijarHoy(hoy);
  if (typeof ahora !== 'number') throw new Error('FALLA');
  viaja(ahora, doc, fileName, role, version);
  ahoraFijo = ahora;
  try { return dr.standardName(doc, { name: fileName }, role, version); } finally { ahoraFijo = null; }
}
/** drive.js manda los borradores y los guardados como objetos simples con los campos que se
 * leen, y las siglas de la droguería. Devuelve los borradores con su código, sin tocar los que
 * recibe (la app copia los campos).
 * @param {string} hoy @param {unknown} drafts @param {unknown} existentes @param {unknown} siglas @returns {unknown} */
export function asignarCodigos(hoy, drafts, existentes, siglas) {
  fijarHoy(hoy);
  if (!Array.isArray(drafts) || !drafts.every(simple) || !Array.isArray(existentes) || !existentes.every(simple) || !simple(siglas)) throw new Error('FALLA');
  viaja(drafts, existentes, siglas);
  return dr.asignarCodigos(structuredClone(drafts), existentes, siglas);
}
/** drive.js manda las filas (listas, o vacías) y el archivo con su id.
 * @param {string} hoy @param {unknown} rows @param {unknown} file @param {unknown} kindHint @returns {unknown} */
export function analizarFilasCronograma(hoy, rows, file, kindHint) {
  fijarHoy(hoy);
  if (!Array.isArray(rows) || !rows.every((r) => !r || Array.isArray(r)) || !simple(file) || typeof file.id !== 'string') throw new Error('FALLA');
  viaja(rows, file, kindHint); return dr.analizarFilasCronograma(rows, file, kindHint); }
