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
// retiro.js necesita `ui` al cargar; sus cifras no lo usan.
ctx.BPAPLUS.ui = { esc: String, icon: () => '', tag: () => '' };
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'js', 'retiro.js'), 'utf8'), ctx);
const R = ctx.BPAPLUS.retiro;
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

/* ---------- retiro (data-model.md Retiro) ---------- */
const destsEj = [
  [{ tipo: 'almacen', entregada: 30, stock: 30 }, { tipo: 'cliente', entregada: 50, stock: 70 }, { tipo: 'cliente', entregada: 40, stock: 15 }],
  [{ tipo: 'cliente', entregada: '12', stock: '5' }, { tipo: 'almacen', entregada: '', stock: null }, { tipo: 'Almacen', stock: 3 }],
  [{ entregada: 1.5, stock: 0.25 }, { entregada: -4, stock: -2 }, { entregada: 'abc', stock: 'x' }, {}],
  [{ entregada: 'Infinity', stock: 'Infinity' }, { tipo: 'almacen', stock: '-0' }],
  [{ entregada: 0.1, stock: 0.2 }, { entregada: 0.7, stock: 0.1 }, { tipo: 'almacen', stock: 0.1 }],
  ['texto', 7, true, []], [],
];
const retiros = [R.ejemplo('ejemplo'), {}, { dests: null }, { dests: [] }];
for (const ds of destsEj) for (const distribuida of [undefined, null, '', 0, 120, '120', 'x', '-3', 2.5]) retiros.push({ dests: ds, distribuida });
for (const f of [undefined, null, '', 0, 2025, '2025-11-20', '2026-12-04T10:00:00Z', 'ab', 'Año 2024', ['2023-01-01'], { a: 1 }, true, 'ÁÉÍÓÚ-x'])
  retiros.push({ cartaFabFecha: f, dests: destsEj[0] });
for (const r of retiros.concat(deRespaldo('retiros'))) {
  for (const fn of ['recuperado', 'distribuida', 'enAlmacen', 'anio']) add(fn, [r], R[fn](r));
  for (const i of [0, 1, 9, 98, 99, 999, 1000, -1, -5, 1.5]) add('nroDoc', [r, i], R.nroDoc(r, i));
  for (const d of r.dests || []) add('consumida', [d], R.consumida(d));
}
for (const ds of destsEj) for (const d of ds) add('consumida', [d], R.consumida(d));

/* ---------- acta (data-model.md Acta) ---------- */
const CHK = D.checklistOficial();
const k = (sev) => { for (const s of CHK) { const i = s.items.findIndex((it) => it.severidad === sev); if (i >= 0) return D.clave(s, i); } };
const [kc, km, kn] = [k('critico'), k('mayor'), k('menor')];
const s0 = CHK[0].seccion;
for (const sec of [CHK[0], { seccion: 'X' }, {}, { seccion: 3 }, { seccion: '' }, { seccion: null }])
  for (const i of [0, 1, 11, -1, 2.5]) add('clave', [{ seccion: sec.seccion }, i], D.clave(sec, i));
const todasSi = {}; CHK.forEach((s) => s.items.forEach((it, i) => (todasSi[D.clave(s, i)] = { v: 'si', obs: '' })));
const chicoChk = [{ seccion: 'A', items: [{ severidad: 'critico' }, { severidad: 'mayor' }, { severidad: 'menor' }, null, 0, 'x'] }, { seccion: 'A', items: [{ severidad: 'menor' }] }];
const actas = [
  {}, { respuestas: {} }, { respuestas: null }, { checklist: CHK, respuestas: {} },
  { respuestas: { [kc]: { v: 'no', obs: 'Falta' } } },
  { respuestas: { [kc]: { v: 'no', obs: 'a' }, [km]: { v: 'no', obs: 'b' }, [kn]: { v: 'no' }, [s0 + '::0']: { v: 'si', obs: '' }, [s0 + '::1']: { v: 'na' } } },
  { respuestas: todasSi }, { respuestas: Object.assign({}, todasSi, { [kc]: { v: 'no', obs: 'x' } }) },
  { checklist: [], respuestas: { [kc]: { v: 'no' } } },
  { checklist: chicoChk, respuestas: { 'A::0': { v: 'no' }, 'A::1': { v: 'no' }, 'A::2': { v: 'no' }, 'A::3': { v: 'no' }, 'A::4': { v: 'no' }, 'A::5': { v: 'no' }, 'A::6': { v: 'no' }, 'B::0': { v: 'no' } } },
  { checklist: chicoChk, respuestas: { 'A::00': { v: 'no' }, 'A::1.0': { v: 'no' }, 'A::': { v: 'no' }, A: { v: 'no' }, 'A::1e0': { v: 'no' }, 'A::-0': { v: 'no' }, 'A::0::9': { v: 'no' }, 'A:: 2': { v: 'si' } } },
  { checklist: chicoChk, respuestas: { 'A::0': 'no', 'A::1': { v: 'NO' }, 'A::2': { v: 'si' }, 'A::3': { obs: 'x' } } },
  { checklist: [{ seccion: 'A', items: [{ severidad: 'mayor' }, { severidad: 'mayor' }, { severidad: 'mayor' }] }], respuestas: { 'A::0': { v: 'si' }, 'A::1': { v: 'si' }, 'A::2': { v: 'no' } } },
];
for (const a of actas.concat(deRespaldo('actas'))) add('hallazgos', [a.checklist || CHK, a.respuestas], D.hallazgos(a));

/* ---------- checklist oficial, acta en blanco y formato de intercambio ----------
   El id del acta (nextId) es al azar: lo manda el JS como argumento y aquí se fija. */
const ID = 'mk0test_0_abcde';
const conId = (a) => { a.id = ID; return a; };
const copia = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
add('checklistOficial', [], D.checklistOficial());
const dgEj = { id: 'ejemplo', nombre: 'INTELLIGENCE TECHNOLOGY COMPANY S.A.C.', ruc: '20608966405', init: 'ITC',
  direccion: 'Av. Manuel Olguín 501 — Santiago de Surco, Lima', dt: 'EDUARDO F. CORDOVA ZORRILLA', formatos: [{ id: 'f1', nombre: 'Acta propia' }] };
const DGA = [undefined, null, {}, dgEj, { id: 5, dt: 0, nombre: '', ruc: null, direccion: 7, formatos: null },
  { id: 'x', dt: { a: 1 }, nombre: ['A', 'B'], formatos: 'no' }, 'texto', 7, true, [], 0, ''];
for (const g of DGA.concat(deRespaldo('droguerias'))) add('actaNueva', [g, ID], conId(D.actaNueva(g)));

const llena = conId(D.actaNueva(dgEj));
Object.assign(llena, { numActa: '012-2026', auditor: 'QF Ana', observAdicionales: 'Ninguna', paso: 3 });
CHK.forEach((s, si) => s.items.forEach((it, i) => { if ((si + i) % 3) llena.respuestas[D.clave(s, i)] = { v: (si + i) % 7 ? 'si' : 'no', obs: i % 5 ? '' : 'obs ' + i }; }));
const actasFormato = [undefined, null, '', 0, llena, 'x', {}, [],
  { numActa: '7', extra: 1, respuestas: { [kc]: { v: 'no' } }, hall: null, id: 'otro', e: 'otra' }];
for (const g of DGA) for (const a of actasFormato) add('formatoActa', [g, a], D.formatoActa(g, copia(a)));

const CAMPOS_HALL = ['hallCritico', 'hallMayor', 'hallMenor', 'hall', 'completada'];
const aplicar = (a) => { const c = copia(a), h = D.aplicarHallazgos(c); return { h, campos: Object.fromEntries(CAMPOS_HALL.map((k) => [k, c[k]])) }; };
for (const a of actas.concat([llena, [], D.actaNueva(dgEj)], deRespaldo('actas'))) add('aplicarHallazgos', [a], aplicar(a));

const prod = JSON.parse(fs.readFileSync(path.join(RAIZ, 'rust', 'ra', 'fase7', 'formato-produccion-2026-12-09.json'), 'utf8'));
const blanco = D.formatoActa(dgEj, null), lleno = D.formatoActa(dgEj, llena);
const conActa = (acta, extra) => Object.assign({ app: 'bpa-plus', tipo: 'acta-inspeccion', v: 1, drogueria: dgEj, acta }, extra);
const sobres = [prod, blanco, lleno, undefined, null, {}, 'texto', 5, [], { app: 'bpa-plus' }, { app: 'bpa-plus', tipo: 'acta-inspeccion' },
  { app: 'otra', tipo: 'acta-inspeccion', acta: llena }, { app: 'bpa-plus', tipo: 'otro', acta: llena },
  conActa({ checklist: [] }), conActa({ checklist: 'x' }), conActa([]), conActa('acta'), conActa(null),
  conActa({ checklist: CHK }, { drogueria: null }), conActa({ checklist: CHK }, { drogueria: 'texto' }), conActa({ checklist: CHK }, { drogueria: undefined }),
  conActa({ checklist: CHK, 1: 'uno', zeta: 'z', 0: 'cero', id: 'otro', e: 'otra', hall: 9, completada: true, fecha: '2020-01-01' }),
  conActa({ checklist: chicoChk, respuestas: { 'A::0': { v: 'no', obs: 5 }, 'A::1': { v: 'no', obs: { a: 1 } }, 'A::2': { v: 'no', obs: [1, null, 2] },
    'A::3': { v: 'si', obs: 0 }, 'A::4': { v: 'x' }, 'A::5': null, 'A::6': 'si', 'B::0': { v: 'si', obs: 'ok', extra: 1 }, 7: { v: 'no' } } }),
  conActa({ checklist: chicoChk, respuestas: [{ v: 'si' }, null, { v: 'no', obs: true }] }),
  conActa({ checklist: chicoChk, respuestas: 'sino' }), conActa({ checklist: chicoChk, respuestas: 7 }), conActa({ checklist: chicoChk, respuestas: null }),
];
for (const s of sobres) {
  let out;
  try { out = D.leerActa(copia(s)); out.acta.id = ID; } catch (e) { out = { error: e.message }; }
  add('leerActa', [s, ID], out);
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
