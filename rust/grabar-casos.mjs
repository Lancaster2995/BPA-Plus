// Graba casos entrada → salida corriendo el JS actual (js/domain.js) en Node con «hoy» fijo.
// Los escribe en rust/casos/<funcion>.json; `cargo test` (tests/casos.rs) exige que Rust dé lo mismo.
//
//   node rust/grabar-casos.mjs                                  casos a mano
//   node rust/grabar-casos.mjs --respaldo <respaldo.json>       + todos los registros de un respaldo
//                                                               («Exportar respaldo» de la app)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SALIDA = path.join(RAIZ, 'rust', 'casos');
const HOY = '2026-12-03';

/* ---------- el JS original, con el reloj parado en HOY ---------- */
const [ha, hm, hd] = HOY.split('-').map(Number);
const DateReal = Date;
class DateFijo extends DateReal {
  constructor(...a) { if (a.length === 0) super(ha, hm - 1, hd, 10, 0, 0); else super(...a); }
  static now() { return new DateFijo().getTime(); }
}
const ctx = { Date: DateFijo, Math, JSON, String, Number, Object, Array, RegExp, isFinite, parseInt, Infinity, NaN, console };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'js', 'domain.js'), 'utf8'), ctx);
const D = ctx.BPAPLUS.domain;
if (D.isoHoy() !== HOY) throw new Error('el reloj fijo no funcionó: ' + D.isoHoy());

/* ---------- datos ---------- */
let respaldo = null;
const iR = process.argv.indexOf('--respaldo');
if (iR > 0) respaldo = JSON.parse(fs.readFileSync(process.argv[iR + 1], 'utf8'));
const deRespaldo = (store) => (respaldo && Array.isArray(respaldo[store]) ? respaldo[store] : []);

const off = (n) => D.isoDesdeHoy(n);
const FECHAS = [undefined, null, '', 0, HOY, off(-1), off(1), off(-400), off(60), off(61), off(59),
  '2026-02-30', '2026-13-01', '2026-00-10', '99-01-01', '2026-12-03T10:00:00Z', '2026-1-5', ' 2026-12-05',
  '2026/12/05', 'abc', '2026-xx-01', 20261203, true, '2028-02-29', '1900-03-01', '2100-03-01'];

// Datos de ejemplo de la app (db.js seed) más bordes.
const docsEj = [
  ['POE-ALM-001', 'Recepción de productos farmacéuticos', 'POE', off(320)],
  ['POE-ALM-002', 'Control de temperatura y humedad', 'POE', off(41)],
  ['POE-ALM-003', 'Limpieza y sanitización del almacén', 'POE', off(-12)],
  ['FOR-ALM-011', 'Registro de recepción de mercadería', 'Formato', off(28)],
  ['INS-ALM-021', 'Uso del datalogger de temperatura', 'Instructivo', off(-3)],
  ['MAN-CAL-031', 'Manual de Buenas Prácticas de Almacenamiento', 'Manual', off(500)],
  ['F-ALM-002', 'Registro de temperatura', '', off(-3)],
  [undefined, 'Sin código', undefined, off(-30)],
  ['POE 7', 'Sin fecha', 'POE', null],
].map(([codigo, nombre, tipo, rev], i) => ({ id: 'd' + i, codigo, nombre, tipo, rev, version: 1 }));
const capsEj = [
  ['Inducción en BPA', off(-8), 'pendiente'], ['Cadena de frío', off(15), null],
  ['Control especial', off(60), 'pendiente'], ['Limpieza', off(-40), 'realizada'],
  ['Trazabilidad', off(120), null], ['Sin fecha', '', null], [undefined, off(-8), null],
].map(([tema, fecha, est], i) => ({ id: 'c' + i, tema, fecha, est }));
const inspEj = [
  { id: 'i0', area: 'Almacén general', prog: off(-20), real: off(-18), hall: 2 },
  { id: 'i1', area: 'Cadena de frío', prog: off(25), real: null, hall: 0 },
  { id: 'i2', area: 'Almacén general', prog: off(-2), real: null, hall: 0 },
  { id: 'i3', area: 'Despacho', prog: off(-5), real: off(-4), hall: '1' },
  { id: 'i4', area: 'Sin fecha', prog: '', real: null },
  { id: 'i5', area: 'Otra', prog: off(25), real: null },
];

const CRIT = [
  D.CRITERIOS_DEFAULT,
  ['POEs', 'Formatos', 'Instructivos', 'Registros', 'Manuales', 'Programas', 'Planes'],
  ['Procedimientos', 'Registros', 'Guías'], ['Otros documentos'], [],
];
const NOMBRES = ['POE-ALM-001 Recepción.docx', 'POE ALM N°001 REVISION 07', 'FOR 12 temperatura', 'F-ALM-002',
  'Registro de temperatura', 'Plano del local', 'Instructivo de limpieza', 'IT-03 datalogger', 'SOP_04 limpieza.pdf',
  'Manual de calidad', 'PNO-1', 'guia 2', 'Programa anual', 'Plan de contingencia', 'REG-ALM-009 Orden', 'proc 5',
  'Ñandú 1', 'ÁREA-3 almacén', 'formatos varios', 'registros.xlsx', '.oculto', 'nombre.', 'MAN 1 y POE 2', '', 'POEs'];

/* ---------- casos ---------- */
const casos = {};
const add = (fn, args, out) => (casos[fn] = casos[fn] || []).push({ args, out });

for (const f of FECHAS) {
  add('dias', [f], D.dias(f));
  add('edoc', [{ rev: f }], D.edoc({ rev: f }));
  add('ecap', [{ fecha: f }], D.ecap({ fecha: f }));
  add('ecap', [{ fecha: f, est: 'realizada' }], D.ecap({ fecha: f, est: 'realizada' }));
  add('normTxt', [f], D.normTxt(f));
}
add('edoc', [{}], D.edoc({}));
add('ecap', [{}], D.ecap({}));
for (const s of NOMBRES.concat(['  Almacén Ñandú  ', 'ÀÉÎÕÜ çß ﬁ Ω Å 한', 'İstanbul', 'ΟΔΟΣ'])) add('normTxt', [s], D.normTxt(s));
for (const n of NOMBRES) add('numeroEnNombre', [n], D.numeroEnNombre(n));
for (const crit of CRIT) {
  for (const n of NOMBRES) {
    const d = { codigo: '', nombre: n };
    add('criterioDeDoc', [d, crit], D.criterioDeDoc(d, crit));
  }
  for (const d of docsEj) add('criterioDeDoc', [d, crit], D.criterioDeDoc(d, crit));
}
const juegos = [[docsEj, capsEj, inspEj], [[], [], []], [docsEj.slice(0, 2), [], inspEj.slice(1, 2)]];
const dg = deRespaldo('droguerias');
for (const e of dg) {
  const por = (s) => deRespaldo(s).filter((x) => x.e === e.id);
  juegos.push([por('documentos'), por('capacitaciones'), por('inspecciones')]);
  for (const d of por('documentos')) {
    add('edoc', [d], D.edoc(d));
    add('criterioDeDoc', [d, e.criterios || D.CRITERIOS_DEFAULT], D.criterioDeDoc(d, e.criterios || D.CRITERIOS_DEFAULT));
  }
  for (const c of por('capacitaciones')) add('ecap', [c], D.ecap(c));
}
for (const [docs, caps, insp] of juegos) {
  add('scoreCumplimiento', [docs, caps, insp], D.scoreCumplimiento(docs, caps, insp));
  const filas = D.queHacer(docs, caps, insp).map((f) => {
    const lista = f.kind === 'doc' ? docs : f.kind === 'cap' ? caps : insp;
    return { kind: f.kind, i: lista.indexOf(f.obj), titulo: f.titulo, sub: f.sub, nivel: f.nivel };
  });
  add('queHacer', [docs, caps, insp], filas);
}

/* ---------- escribir: undefined, Infinity y NaN no existen en JSON ---------- */
const codificar = (x) => {
  if (x === undefined) return { $js: 'undefined' };
  if (typeof x === 'number' && !Number.isFinite(x)) return { $js: String(x) };
  if (Array.isArray(x)) return x.map(codificar);
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).map(([k, v]) => [k, codificar(v)]));
  return x;
};
fs.mkdirSync(SALIDA, { recursive: true });
for (const [fn, lista] of Object.entries(casos)) {
  fs.writeFileSync(path.join(SALIDA, fn + '.json'), JSON.stringify({ hoy: HOY, casos: lista.map(codificar) }, null, 1));
  console.log(fn.padEnd(20), lista.length);
}
console.log(respaldo ? `con respaldo: ${dg.length} droguerías` : 'sin respaldo (solo casos a mano)');
