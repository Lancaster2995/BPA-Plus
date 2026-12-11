// Entradas reales para rust/ra/fase6-rs (rust-anything record --inputs): nombres de la carpeta BPA
// de prueba (OPEN MEDIC), los de test_drive_codigos.js y regression.js, bordes de data-model.md
// y filas de cronograma. Solo nombres y encabezados, nunca el contenido de los documentos.
//   node rust/ra/entradas-fase6.mjs [carpeta BPA de prueba]   → rust/ra/fase6-rs/inputs.jsonl
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const HOY = '2026-12-03';
const carpeta = process.argv[2] || 'C:/Users/USAURIO/Downloads/2026-12-02';

// drive.js para armar entradas parecidas a las de la app (borradores del escaneo)
const ctx = { BPAPLUS: { ui: {} }, console };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'js/domain.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'js/drive.js'), 'utf8'), ctx);
const dr = ctx.BPAPLUS.drive, D = ctx.BPAPLUS.domain;
const plano = (x) => JSON.parse(JSON.stringify(x));

/* ---------- nombres ---------- */
const test = fs.readFileSync(path.join(RAIZ, 'test_drive_codigos.js'), 'utf8');
const reales = JSON.parse(test.match(/const reales = (\[.*\]);/)[1]);
const PARTES = JSON.parse(test.match(/const PARTES = (\{.*\});/)[1]);
const deTest = [...test.matchAll(/\['([^']+)', '[A-Z]/g)].map((m) => m[1]);
const enCarpeta = [], carpetas = [];
(function leer(dir, rel) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { carpetas.push(rel ? rel + ' / ' + e.name : e.name); leer(path.join(dir, e.name), rel ? rel + ' / ' + e.name : e.name); }
    else enCarpeta.push(e.name);
  }
})(carpeta, '');
const regresion = ['POE-ALM-001 Recepción.docx', 'POE-ALM-001_recepcion-de-productos_V01.pdf', 'FOR-ALM-012 - Control.xlsx',
  'Manual de usuario 2019.pdf', 'XPOE-ALM-001.pdf', 'PG-ALM-001 Programa de fumigación.pdf', 'ALM-POE-001.pdf', 'FOR_ALM_REC_1.xlsx',
  'Protocolo COVID-19.pdf', 'Según DS-014-2011-SA.pdf', 'F-ALM-002 -Inspeccion de Calidad.xlsx', 'A-001 lista.pdf', 'poe 12 recepcion.pdf',
  'pg alm 02 programa de limpieza.pdf', 'Manual 2019.pdf', 'f 2 control.xlsx', 'pg 3 fumigacion.pdf', 'copia de poe 12 recepcion.pdf',
  'procedimiento de recepcion.docx', 'planilla de temperatura.xlsx', 'Formato de registro de limpieza.xlsx', 'Kardex 2025.xlsx',
  'limpieza.docx', 'POEs / Calidad', 'poe alm recepcion', 'FOR-ALM-011 Control.xlsx', 'POE-ALM-001_20260928_1759000000000.xlsx',
  'POE-ALM-001_f-alm-002-inspeccion-de-calidad_V03.xlsx', 'F-ALM-002_inspeccion-de-calidad_V01.xlsx'];
const bordes = ['POE ALM N°001 REVISION 07', 'F-ALM-002', 'POE ALM Nº 1 REV. 3 x.docx', 'POE ALM N.001 REVICIÓN 05', 'REG-030-04',
  'REG-046.00 Guia.xlsx', 'REG-0301-04', 'SGC N° 001 MANUAL', 'SGC N 001', 'sgc nro 1', 'POE_ALM_01', 'POE-ALM-1234 x', 'POE-ALM-12345',
  'INSTRUCTIVO ALM 4', 'REGISTRO 12', 'FORMATO-CAL-3', 'MANUAL 2', 'INS 0002', 'ins-alm-007', 'a-alm-002', 'F-A-001', 'FA-001', 'F-AB-01',
  'POE-ALM-001-2026', 'POE-ALM-001-07 x', 'x_V7.pdf', 'X_v12', 'x_V1234.pdf', 'VERSIÓN 2', 'versión: 08', 'REV 3', 'Rev.4', 'revisión N° 10',
  'Ñandú POE 3', 'ÁREA-ALM-001', 'POE-ÁLM-001', 'POE—ALM—001', 'POE ALM ００1', 'POE ALM ٠٠1', 'poe\u00a0alm\u00a0001', 'POE\talm\t1',
  'Plano del local', 'LISTA DE CLIENTES', 'ORGANIGRAMA 2026.docx', '', ' ', '.docx', 'sin extension', 'COPIA (2).pdf', 'x - copia.docx',
  'ſ-ALM-001', 'K-ALM-001', 'K-ALM-001', 'İNS-1', 'DE POE 3', 'LA ALM 4', 'PG DE 3', 'POE N° 12 X', 'POE NO 012', 'POE NRO 1',
  'POE ALM N 001 REVISION 07 LIMPIEZA', 'REG 011 06', 'REG-011-6', 'REG-011.6', 'REG_011_06', 'POE-ALM-001.12'];
const nombres = [...new Set([...reales, ...deTest, ...enCarpeta, ...carpetas, ...regresion, ...bordes])];

/* ---------- siglas y criterios ---------- */
const BASE = plano(dr.SIGLAS_BASE);
const SIGLAS = [
  BASE,
  Object.assign(plano(BASE), { PG: { s: 'Programa', k: 'tipo' } }),
  Object.assign(plano(BASE), { SGC: { s: 'Sistema de Gestión de la Calidad', k: 'tipo' }, DTE: { s: 'Dirección Técnica', k: 'area' },
    GGE: { s: 'Gerencia General', k: 'area' }, DT: { s: 'Dirección técnica', k: 'area' } }),
  { POE: { s: 'POE', k: 'tipo' }, REG: { s: 'Registro', k: 'tipo' }, ALM: { s: 'Almacén', k: 'area' }, CAL: { s: 'Calidad', k: 'area' }, ALMACEN: { s: 'Almacén', k: 'area' } },
  {},
];
const CRIT = [plano(D.CRITERIOS_DEFAULT), ['POEs', 'Kardex'], ['Procedimientos', 'Registros', 'Guías', 'Programas', 'Planes'], [], undefined];

/* ---------- casos ---------- */
const lineas = [];
const add = (fn, ...args) => lineas.push({ fn, args: [HOY, ...args.map((a) => (a === undefined ? { $undefined: true } : a))] });

for (const n of nombres) {
  add('normalizeCode', n); add('isStandardCode', n); add('codigoFromName', n); add('versionFromName', n);
  add('parseFechaTexto', n); add('finVigencia', n);
  for (const sg of SIGLAS) { add('codigoFlexible', n, sg); add('areaFromName', n, sg); }
  for (const [i, c] of CRIT.entries()) add('tipoFromName', n, SIGLAS[i % SIGLAS.length], c);
  const cod = dr.codigoFromName(n) || dr.codigoFlexible(n, SIGLAS[1]);
  if (cod) for (const sg of SIGLAS) add('leerCodigo', cod, sg);
}
for (const v of [undefined, null, 0, 12, 'poe alm 1', 'POE-ALM-001', 'PG-DT-003', 'ALM-PG-001', 'FOR-ALM-REC-001', 'X-1', 'POE--ALM--1', '-POE-1-', 'poe_alm_0001', 'POE-ALM-00012'])
  for (const sg of SIGLAS) add('leerCodigo', v, sg);

// versión pegada al código en el pie (commit 20e04f7) y vigencias
const textos = [
  'Periodo de vigencia:    13-06-2026 - 13-06-2028                            REG-011-06', 'Periodo de Vigencia: 05-06-2026 – 05-06-2028REG-030-04',
  'Ver formato REG-002-05\nPie: REG-021-04', 'REG-0301-04', 'sin versión REG-017', 'REG-017-04', 'reg 017 4', 'REG_017.04', 'REG-017-123',
  'CODIGO:\nPOE-ALM-001\nPeriodo de Vigencia:\n05-06-2026 – 05-06-2028\nRevisión N°:\n07', 'Periodo de vigencia: | 05-06-2026 - 05-06-2028 | REG-002-05',
  'Periodo de vigencia:    13.06.2026 - 13.06.2028', 'Fecha de vigencia: 15/01/2028', 'sin vigencia', 'PERÍODO DE VIGENCIA 1/2/27',
  'Fecha de vigencia 2027-3-4 hasta 2029-03-04', 'Periodo de vigencia: del 1 de enero de 2026 al 31 de diciembre de 2027',
  'Periodo de vigencia: ' + 'x'.repeat(70) + ' 01-01-2030', 'Fecha de vigencia: 32-13-2027', 'Fecha de vigencia: 31/12/99',
  ...Object.values(PARTES).map((p) => dr.textoDeXml(p)),
];
for (const t of textos) {
  add('finVigencia', t);
  for (const c of ['REG-011', 'REG-030', 'REG-021', 'REG-017', 'REG-002', 'POE-ALM-001', 'reg 17', 'REG_017', '', undefined, 'A.B-1', 'REG-0(3)0'])
    add('versionEnTexto', t, c);
}
for (const n of reales) {
  const c = dr.codigoFromName(n);
  if (c) add('versionEnTexto', 'Pie de página ' + n.replace(/\.[a-z]+$/, '').replace(/ .*/, ''), c);
}

// fechas en texto
const fechas = ['2026-12-03', '2026-1-5', '2026-13-40', '1999-01-01', '3/12/2026', '03.12.26', '31-12-99', '32/01/2026', '1/13/2026', '0/1/2026',
  '15 de marzo de 2026', '15 de Setiembre de 2026', '1 de sept de 2026', '2 de xyz de 2026', '15 mar 2026', '15 MARZO 2026', '15 Mzo 2026',
  '5 dic. 2026', '5 dic 1999', '5 diciembre 2026', 'ENERO', 'Fecha: 07/08/2026 hasta 09/10/2027', '20260101', '12/2026', '', ' ', null,
  undefined, 0, 15, 'aa 2026-02-30 bb', '2026-02-30', '7-7-7', '1 de ábril de 2026', '1 de Abril de 2026', '1 de ABRIL DE 2026', '٣/١٢/٢٠٢٦'];
for (const f of fechas) add('parseFechaTexto', f);

// nombres normalizados (standardName)
const docs = [{ codigo: 'POE-ALM-001', nombre: 'Recepción de productos' }, { codigo: 'FOR-ALM-012', fecha: '2026-09-28' },
  { codigo: 'poe alm 1', nombre: 'Limpieza del almacén y áreas auxiliares (1)', version: 7 }, { codigo: 'F-ALM-002', nombre: '', version: '3' },
  { codigo: '', nombre: '¡¡!!' }, { codigo: 'REG-030', nombre: 'x'.repeat(90), fecha: '2026-01-02', version: 12 }, {}];
for (const d of docs) for (const fn of ['x.pdf', 'a.b.XLSX', 'sin', '', '.docx']) for (const role of ['registro', 'controlado', 'plantilla', undefined])
  for (const v of [undefined, 1, 4, '9', 123]) add('standardName', 1759000000000, d, fn, role, v);

// códigos asignados: borradores como los arma analizarArchivo
const borradores = (lista) => lista.map((n, i) => {
  const sg = SIGLAS[2], c = dr.codigoFromName(n) || dr.codigoFlexible(n, sg);
  const d = { codigo: c, sourceId: 'f' + i, tipo: dr.tipoFromName(n, sg, CRIT[0]), area: dr.areaFromName(n, sg) || 'Almacén' };
  if (i % 7 === 3) d._lleno = true;
  if (i % 11 === 5) d._sigla = 'XYZ';
  return d;
});
const guardados = Array.from({ length: 13 }, (_, i) => ({ codigo: 'POE-ALM-' + String(i + 1).padStart(3, '0'), tipo: 'POE' }));
const sinCodigo = [{ codigo: '', tipo: 'POE', area: 'Almacén' }, { codigo: '', tipo: 'POE', area: 'Almacén' },
  { codigo: '', tipo: 'Programa', area: 'Almacén' }, { codigo: '', tipo: 'Protocolo', area: 'Almacén' }, { codigo: '', tipo: 'Otro', area: 'Calidad' },
  { codigo: '', tipo: 'POE', area: 'Almacén', sourceId: 'ya-escaneado' }];
const existentesOM = reales.map((n, i) => ({ codigo: dr.codigoFromName(n) || dr.codigoFlexible(n, SIGLAS[2]), tipo: dr.tipoFromName(n, SIGLAS[2], CRIT[0]), sourceId: i % 5 ? undefined : 'f' + i }));
const juegos = [
  [sinCodigo, guardados.concat({ codigo: 'POE-ALM-007', tipo: 'POE', sourceId: 'ya-escaneado' })],
  [borradores(enCarpeta.slice(0, 120)), []], [borradores(enCarpeta.slice(0, 120)), existentesOM],
  [borradores(reales), existentesOM], [borradores(nombres.slice(-80)), guardados],
  [[{ codigo: '', tipo: 'Kardex', area: 'Almacén' }, { codigo: '', tipo: 'Kárdex', area: 'Calidad' }, { codigo: '', tipo: 'Otro', area: 'Otra área', _sigla: 'POE' },
    { codigo: '', tipo: '', area: '' }, { codigo: '', tipo: 'Registro', area: 'Almacén', _lleno: true }, { codigo: 'PG-ALM-002', tipo: 'Otro' },
    { codigo: '', tipo: 'Programa', area: 'Almacén', _sigla: 'PRO' }, { codigo: '', tipo: 'Protocolo', area: 'Almacén', _sigla: 'PRO' }], guardados],
  [[], []],
];
for (const [ds, ex] of juegos) for (const sg of SIGLAS.slice(0, 4)) add('asignarCodigos', ds, ex, sg);

// cronogramas: el de regression.js (con la celda fusionada ya repartida, como la deja rowsFromXlsx)
const cronoReg = [['CRONOGRAMA DE CAPACITACIÓN 2026'], ['TEMA', 'ÁREA', 'FRECUENCIA', 'ENERO', 'ENERO'],
  ['Buenas prácticas de almacenamiento', 'Almacén', 'Anual', '', '15'], ['CRONOGRAMA DE AUTOINSPECCIÓN'], ['ÁREA', 'ENERO', 'FEBRERO'], ['Recepción', '', '20']];
const meses = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SETIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
const cronos = [
  cronoReg, cronoReg.map((r) => r.slice(0, 4)),
  [['PROGRAMA ANUAL DE CAPACITACIÓN'], ['N°', 'TEMA', 'DIRIGIDO A', 'PERIODICIDAD', ...meses],
    ['1', 'BPA', 'Todo el personal', 'Semestral', 'X', '', '', '', '', '', 'X', '', '', '', '', ''],
    ['2', 'Cadena de frío', 'Almacén', '', '', '✓', '', '', '', '', '', '', '', '', '', '10'],
    ['2', 'Cadena de frío', 'Almacén', '', '', '✓', '', '', '', '', '', '', '', '', '', '10'],
    ['3', 'Personal de limpieza', 'Limpieza', 'Anual', '', '', '40', '', '', '', '', '', '', '', '', '']],
  [['TEMA', 'FECHA', 'RESPONSABLE'], ['Inducción', '15/03/2026', 'DT'], ['Inducción', '15/03/2026', 'DT'], ['Retiro de mercado', '2 de mayo de 2026', 'DT'],
    ['Sin fecha', '', 'DT'], ['Fecha rara', '32/13/2026', 'DT'], ['Con fecha en otra celda', '', '5 jun 2026']],
  [['CRONOGRAMA DE AUTOINSPECCIONES 2027'], ['ÁREA', 'ENE', 'FEB', 'MAR', 'ABR'], ['Almacén', 'X', '', 'X', ''], ['Despacho', '', '0', '', '31'], ['', 'X', '', '', ''], ['ab', 'X', '', '', '']],
  [['ACTIVIDAD', 'SECTOR', 'MAYO', 'JUNIO', 'JULIO'], ['Auto inspección almacén', 'Almacén', 'X', '', ''], ['Capacitación BPA', 'Personal', '', '12', '']],
  [['tema', 'curso', 'enero', 'febrero', 'marzo'], ['', '', 'X', 'X', 'X']], [], [[]], [['ENERO', 'FEBRERO', 'MARZO']], [[null, 'TEMA', 7, 'MARZO'], ['x', 'Lavado', 'y', 3]],
];
const archivos = [{ id: 'F1', name: 'Cronograma 2026.xlsx' }, { id: 'F2', name: 'AUTOINSPECCION 2025.xlsx', webViewLink: 'https://drive.google.com/x' },
  { id: 'F3', name: 'sin año.xlsx' }, { id: 'F4' }];
for (const rows of cronos) for (const f of archivos) for (const k of [undefined, 'inspecciones', 'capacitaciones', ''])
  add('analizarFilasCronograma', rows, f, k);
for (const h of ['2025-06-30', '2027-01-01']) { lineas.push({ fn: 'analizarFilasCronograma', args: [h, cronos[2], archivos[2], { $undefined: true }] }); lineas.push({ fn: 'standardName', args: [h, 1, {}, 'x.pdf', 'registro', { $undefined: true }] }); }

const salida = path.join(RAIZ, 'rust/ra/fase6-rs/inputs.jsonl');
fs.mkdirSync(path.dirname(salida), { recursive: true });
fs.writeFileSync(salida, lineas.map((l) => JSON.stringify(l)).join('\n') + '\n');
const cuenta = {};
for (const l of lineas) cuenta[l.fn] = (cuenta[l.fn] || 0) + 1;
console.log(nombres.length, 'nombres (' + enCarpeta.length + ' de la carpeta);', lineas.length, 'entradas', cuenta);
