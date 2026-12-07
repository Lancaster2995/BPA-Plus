/* ==========================================================================
   BPA-Plus — calendario-om.js
   Primera carga del Calendario de OPEN MEDIC S.A.C., sacada de sus 63
   documentos en BPA Plus (Desktop/Claude Core/DataBase/OPEN MEDIC/
   calendario-BPA-OPENMEDIC.md). Se carga una sola vez; después se edita en la app.
   Los meses de las anuales que el POE no fija son una propuesta: se cambian en «Actividad».
   ========================================================================== */
(function (global) {
  'use strict';
  var RUC = '20524232104', INI = '2026-12-01';

  function a(nombre, frec, extra) { return Object.assign({ nombre: nombre, frec: frec, inicio: INI, avisa: frec !== 'evento' }, extra); }
  var DT = 'Director técnico', JA = 'Jefe de almacén', AA = 'Asistente de almacén', PL = 'Personal de limpieza', PE = 'Proveedor externo', GG = 'Gerencia general';

  var ACTIVIDADES = [
    // Todos los días
    a('Temperatura y humedad · 9:00 (≤ 30 °C, HR ≤ 70 %)', 'diaria', { responsable: AA, poe: 'POE-ALM-003', registro: 'REG-005', nota: 'Fuera de rango: avisar al DT de inmediato y registrar la acción correctora.' }),
    a('Temperatura y humedad · 14:00', 'diaria', { responsable: AA, poe: 'POE-ALM-003', registro: 'REG-005' }),
    a('Limpieza de pisos y mesas del almacén (inicio y fin de jornada)', 'diaria', { responsable: PL, poe: 'POE-ALM-001', registro: 'REG-002', nota: 'Lejía del 1 al 15, amonio cuaternario del 16 a fin de mes.' }),
    a('SS.HH., vestidor y oficina: pisos, inodoros y escritorios', 'diaria', { responsable: PL, poe: 'POE-ALM-001', registro: 'REG-003' }),
    a('Eliminar desechos', 'diaria', { responsable: PL, poe: 'POE-ALM-001', registro: '' }),
    // Cada semana
    a('Máximos y mínimos de los termohigrómetros', 'semanal', { dia: 1, responsable: JA, poe: 'POE-ALM-003', registro: 'REG-005' }),
    a('Guía de inspección rutinaria (seguimiento de no conformidades)', 'semanal', { responsable: DT, poe: 'POE-DTE-004', registro: 'REG-046' }),
    a('Limpieza de andamios y parihuelas', 'semanal', { responsable: PL, poe: 'POE-ALM-001', registro: 'REG-002' }),
    a('Limpieza de bancas y casilleros del vestidor', 'semanal', { responsable: PL, poe: 'POE-ALM-001', registro: 'REG-003' }),
    // Cada mes
    a('Inspección al personal (incluye carnet de sanidad vigente)', 'mensual', { responsable: DT, poe: 'POE-DTE-004', registro: 'REG-020' }),
    a('Control del contenido del botiquín', 'mensual', { responsable: DT, poe: 'POE-ALM-015', registro: 'REG-024' }),
    a('Control de extintores (tarjeta del extintor)', 'mensual', { responsable: JA, poe: 'POE-ALM-015', registro: '' }),
    a('Limpieza de paredes, techos y puertas', 'mensual', { responsable: PL, poe: 'POE-ALM-001', registro: 'REG-002 / REG-003' }),
    a('Cerrar y archivar REG-002, REG-003 y REG-005 del mes', 'mensual', { responsable: JA, poe: 'POE-DTE-008', registro: 'REG-002 / 003 / 005' }),
    // Cada 2 meses
    a('Back-up de los documentos de calidad en la nube', 'cadaN', { cada: { n: 2, unidad: 'mes' }, inicio: '2026-11-30', responsable: DT, poe: 'POE-DTE-003', registro: '' }),
    // Capacitación trimestral (REG-037: un tema por trimestre)
    a('Capacitación: Buenas Prácticas de Almacenamiento', 'meses', { meses: [3], responsable: DT, poe: 'POE-DTE-006', registro: 'REG-037', filaPrograma: ['BUENAS PRACTICAS DE ALMACENAMIENTO'] }),
    a('Capacitación: Normas de higiene y seguridad', 'meses', { meses: [6], responsable: DT, poe: 'POE-DTE-006', registro: 'REG-037', filaPrograma: ['NORMAS DE HIGIENE Y SEGURIDAD'] }),
    a('Capacitación: Buenas prácticas documentarias', 'meses', { meses: [9], responsable: DT, poe: 'POE-DTE-006', registro: 'REG-037', filaPrograma: ['BUENAS PRACTICAS DOCUMENTARIAS'] }),
    a('Capacitación: Uso de EPP y manejo de extintores', 'meses', { meses: [12], responsable: DT, poe: 'POE-DTE-006', registro: 'REG-037', filaPrograma: ['USO DE IMPLEMENTOS DE SEGURIDAD'] }),
    // Semestral
    a('Saneamiento ambiental: desinfección y desinsectación (+ reservorio de agua)', 'meses', { meses: [6, 12], responsable: PE, poe: 'POE-ALM-002', registro: 'REG-028', filaPrograma: ['DESINFECCIÓN', 'DESINSECTACIÓN'], nota: 'Programarlo un fin de semana. Desratización: está en REG-028 pero ningún POE da su frecuencia.' }),
    a('Mapeo térmico (verano e invierno)', 'meses', { meses: [2, 8], responsable: DT, poe: 'POE-ALM-014', registro: 'REG-030', filaPrograma: ['MAPEO TÉRMICO'] }),
    // Anual
    a('Inventario general', 'meses', { meses: [12], responsable: JA, poe: 'POE-ALM-007', registro: 'REG-010', nota: 'Si una diferencia persiste: no conformidad en REG-004.' }),
    a('Evaluación de desempeño de proveedores', 'meses', { meses: [12], responsable: GG + ' y DT', poe: 'POE-GGE-003', registro: 'REG-025' }),
    a('Análisis anual de quejas y reclamos (informe al GG)', 'meses', { meses: [12], responsable: DT, poe: 'POE-ALM-010', registro: 'REG-018 / REG-019' }),
    a('Simulacro de retiro de mercado (si en el año no hubo retiro real)', 'meses', { meses: [12], responsable: DT, poe: 'POE-DTE-005', registro: 'REG-008' }),
    a('Revisión por la dirección del sistema de calidad', 'meses', { meses: [12], responsable: GG, poe: 'SGC-001', registro: '' }),
    a('Armar los programas del año siguiente', 'meses', { meses: [12], responsable: DT, poe: 'POE-DTE-006', registro: 'REG-028 … REG-037' }),
    a('Autoinspección del almacén', 'meses', { meses: [10], responsable: DT, poe: 'SGC-001 · POE-DTE-004', registro: 'REG-034 · REG-014 · REG-015', modulo: 'inspecciones', filaPrograma: ['AUTOINSPECCIÓN DEL ALMACÉN'] }),
    a('Calibración de termohigrómetros y data loggers', 'meses', { meses: [7], responsable: PE, poe: 'POE-ALM-014', registro: 'REG-029', filaPrograma: ['TERMOHIDROMETRO', 'DATA LOGGER'] }),
    a('Mantenimiento de aires acondicionados', 'meses', { meses: [3], responsable: PE, poe: 'POE-ALM-014', registro: 'REG-030', filaPrograma: ['AIRES ACONDICIONADOS'] }),
    a('Mantenimiento de deshumedecedores', 'meses', { meses: [3], responsable: PE, poe: 'POE-ALM-014', registro: 'REG-030', filaPrograma: ['DESHUMEDECEDORES'] }),
    a('Mantenimiento de instalaciones eléctricas y tablero', 'meses', { meses: [4], responsable: PE, poe: 'POE-ALM-014', registro: 'REG-030', filaPrograma: ['INSTALACIONES ELECTRICAS'] }),
    a('Mantenimiento de paredes, piso y techo', 'meses', { meses: [4], responsable: PE, poe: 'POE-ALM-011', registro: 'REG-030', filaPrograma: ['PAREDES, PISO Y TECHO'], nota: 'ALM-011 suma pintado de líneas de delimitación y tratamiento de parihuelas.' }),
    a('Mantenimiento de cortina de PVC', 'meses', { meses: [4], responsable: PE, poe: 'POE-ALM-014', registro: 'REG-030', filaPrograma: ['CORTINA DE PVC'] }),
    a('Sistema de alarmas y sensores de humo', 'meses', { meses: [5], responsable: PE, poe: 'POE-ALM-011', registro: 'REG-030', filaPrograma: ['ALARMAS Y SENSORES'] }),
    a('Luces de emergencia y bomba de agua', 'meses', { meses: [5], responsable: PE, poe: 'POE-ALM-011', registro: 'REG-030', filaPrograma: ['LUCES DE EMERGENCIA'] }),
    a('Recarga de extintores', 'meses', { meses: [5], responsable: PE, poe: 'POE-ALM-015', registro: 'REG-033', filaPrograma: ['EXTINTOR'] }),
    a('Examen médico / carnet de sanidad del personal', 'meses', { meses: [1], responsable: GG, poe: 'SGC-001 · POE-ALM-015', registro: 'REG-020' }),
    a('Destrucción de productos del área de bajas', 'meses', { meses: [11], responsable: DT, poe: 'POE-ALM-006', registro: 'Acta', nota: 'Solicitud a DIGEMID para el inspector veedor; aviso a contabilidad.' }),
    // Cada 2 años
    a('Revisión total de los documentos de calidad (vigencia 2 años)', 'cadaN', { cada: { n: 2, unidad: 'anio' }, dia: 5, inicio: '2026-06-05', responsable: DT, poe: 'POE-DTE-008', registro: 'REG-001', nota: 'DOC-001, DOC-002 y REG-046 vencen antes: 02-12-2027.' }),
    // Cuando ocurre
    a('Llega mercadería', 'evento', { responsable: JA + ' y DT', poe: 'POE-ALM-008', registro: 'REG-011 · REG-043 · REG-038/039', nota: 'Acta de recepción, cuarentena, evaluación organoléptica; 30 contramuestras si el RS es propio.' }),
    a('Pedido de cliente', 'evento', { responsable: JA, poe: 'POE-ALM-013', registro: 'REG-026', nota: 'Orden de salida y guía con 24 h de anticipación.' }),
    a('Canje o devolución', 'evento', { responsable: DT, poe: 'POE-ALM-004', registro: 'REG-006', nota: 'Guía de remisión y protocolo de descontaminación del cliente.' }),
    a('Queja o reclamo', 'evento', { responsable: DT, poe: 'POE-ALM-010', registro: 'REG-018 · REG-019', nota: 'Evaluar otros lotes y responder al cliente.' }),
    a('Retiro de mercado', 'evento', { responsable: DT, poe: 'POE-DTE-005', registro: 'REG-008', nota: 'Inmovilizar de inmediato; recojo y destrucción en 60 días calendario; informe a DIGEMID.' }),
    a('No conformidad', 'evento', { responsable: DT, poe: 'POE-DTE-007', registro: 'REG-004', nota: 'Clasificar, análisis de causa, CAPA con plazo y responsable.' }),
    a('Personal nuevo', 'evento', { responsable: DT + ' y GG', poe: 'POE-DTE-006 · POE-GGE-002', registro: 'REG-017 · REG-023 · REG-022 · REG-027', nota: 'Inducción de 1 semana; uniforme y EPP el primer día.' }),
    a('Nueva versión de un documento', 'evento', { responsable: DT, poe: 'POE-DTE-008 · POE-ALM-016 · POE-DTE-003', registro: 'REG-022 · REG-001', nota: 'Copia controlada, retirar la obsoleta, back-up, actualizar REG-001.' }),
    a('Visita externa', 'evento', { responsable: JA, poe: 'POE-DTE-002', registro: 'REG-045' }),
    a('Corte de luz, incendio, sismo o robo', 'evento', { responsable: GG, poe: 'POE-GGE-001', registro: '', nota: 'Robo: denuncia policial y aviso a DIGEMID.' })
  ];

  /* Una sola vez por droguería (marca en meta): si luego se borran todas, no vuelve a cargarse. */
  function asegurar(store, onDone) {
    var dg = store.dg(), DB = global.BPAPLUS.db, nid = global.BPAPLUS.domain.nextId;
    if (!dg || String(dg.ruc) !== RUC || store.byDg('calendario').length) return false;
    var llave = 'calCarga:' + dg.id;
    if (asegurar.enCurso === llave) return true;
    asegurar.enCurso = llave;
    DB.getMeta(llave, false).then(function (hecho) {
      if (hecho) return null;
      var filas = ACTIVIDADES.map(function (x) { return Object.assign({ id: nid(), e: dg.id, createdAt: Date.now() }, x); });
      return DB.putMany('calendario', filas).then(function () {
        store.data.calendario = store.data.calendario.concat(filas);
        return DB.setMeta(llave, true);
      });
    }).then(function () { asegurar.enCurso = null; if (onDone) onDone(); }, function () { asegurar.enCurso = null; });
    return true;
  }

  global.BPAPLUS = global.BPAPLUS || {};
  global.BPAPLUS.calendarioOM = { RUC: RUC, ACTIVIDADES: ACTIVIDADES, asegurar: asegurar };
})(window);
