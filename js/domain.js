/* ==========================================================================
   BPA-Plus — domain.js
   Fechas y etiquetas para la pantalla, el expediente de inspección y la puerta
   al núcleo en Rust (js/nucleo.js), que calcula las reglas: vigencias, estados,
   clasificación, puntaje, «qué hacer ahora» y el acta de inspección.
   ========================================================================== */
(function (global) {
  'use strict';
  var EST_LABEL = {
    vigente: 'Vigente', por_vencer: 'Por vencer', vencido: 'Vencido',
    realizada: 'Realizada', pendiente: 'Pendiente', vencida: 'Vencida'
  };

  /* ----- Fechas (ISO local, sin desfase UTC) ----- */
  function hoyLocal() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }

  function isoLocal(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function isoHoy() { return isoLocal(hoyLocal()); }
  function isoDesdeHoy(n) { return isoLocal(new Date(hoyLocal().getTime() + n * 864e5)); }

  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var MESES_LARGO = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];

  function fLocal(iso) {
    if (!iso) return '';
    var p = String(iso).slice(0, 10).split('-');
    return (+p[2]) + ' ' + MESES[+p[1] - 1] + ' ' + p[0];
  }
  function fLarga(iso) {
    if (!iso) return '';
    var p = String(iso).slice(0, 10).split('-');
    return (+p[2]) + ' de ' + MESES_LARGO[+p[1] - 1] + ' de ' + p[0];
  }

  function fDias(n) {
    if (!isFinite(n)) return { txt: 'Sin fecha', cls: 'muted' };
    if (n < 0) return { txt: 'Vencido hace ' + Math.abs(n) + ' d', cls: 'late' };
    if (n === 0) return { txt: 'Vence hoy', cls: 'soon' };
    if (n <= 30) return { txt: 'En ' + n + ' días', cls: 'soon' };
    return { txt: 'En ' + n + ' días', cls: 'ok' };
  }

  var CRITERIOS_DEFAULT = ['POEs', 'Formatos', 'Instructivos', 'Registros', 'Manuales'];
  var MISC_LABEL = 'Otros';

  var _c = 0;
  function nextId() { return Date.now().toString(36) + '_' + (_c++).toString(36) + '_' + Math.random().toString(36).slice(2, 7); }

  var SEV_LABEL = { critico: 'Crítico', mayor: 'Mayor', menor: 'Menor', informativo: 'Informativo', '': '' };

  /* ----- Expediente de inspección (Documentos de inspección) -----
     `grupo` junta secciones consecutivas bajo un mismo título (subcategorías). El id
     'resoluciones' se conserva: los documentos ya cargados ahí siguen en su lugar. */
  var SECCIONES_INSPECCION = [
    { id: 'listados', titulo: 'Listados', docs: [
      ['listado-clientes', 'Lista de clientes'], ['listado-proveedores', 'Lista de proveedores'], ['listado-registros', 'Listado de registros']
    ] },
    { id: 'resoluciones', grupo: 'Documentos emitidos', titulo: 'Resoluciones', ejemplo: 'Ej. Resolución de ampliación de rubro', docs: [
      ['autorizacion-sanitaria', 'Autorización Sanitaria'], ['certificado-bpa', 'Certificado BPA']
    ] },
    { id: 'cartas', grupo: 'Documentos emitidos', titulo: 'Cartas', boton: 'Agregar carta', ejemplo: 'Ej. Carta N.° 015-2026', docs: [] },
    { id: 'almacen', titulo: 'Documentos del almacén', docs: [
      ['planos-almacen', 'Planos e información del almacén', ['planos-drogueria']]
    ] }
  ];
  var LEGACY_SECCION = { 'ficha-ruc': 'resoluciones', 'resoluciones-bpa': 'resoluciones' };
  function existenteInspeccion(docs, def) { return docs.filter(function (d) { return d.tipoInspeccion === def[0] || (def[2] || []).indexOf(d.tipoInspeccion) >= 0; })[0]; }
  /* Documentos de una sección en el orden de la pantalla: los requeridos y después los agregados.
     Lo usan la vista, el ZIP y la app móvil, para que el expediente se vea igual en todos. */
  function docsSeccion(seccion, docs) {
    var conocidos = {};
    SECCIONES_INSPECCION.forEach(function (s) { s.docs.forEach(function (def) { conocidos[def[0]] = true; (def[2] || []).forEach(function (a) { conocidos[a] = true; }); }); });
    return seccion.docs.map(function (def) { return { d: existenteInspeccion(docs, def), titulo: def[1], tipo: def[0] }; })
      .concat(docs.filter(function (d) { return !conocidos[d.tipoInspeccion] && (d.seccion === seccion.id || LEGACY_SECCION[d.tipoInspeccion] === seccion.id); })
        .map(function (d) { return { d: d, titulo: d.nombre }; }));
  }

  /* ----- Núcleo en Rust (js/nucleo.js) -----
     Estas reglas se calculan solo en Rust. Sus resultados se compararon con los de la versión
     JS anterior, con el respaldo real (rust/casos, `cargo test`). Si Rust no acepta un pedido,
     se lanza un Error con el motivo: nunca hay un resultado a medias. */
  function rust(f, args) {
    var N = global.BPAPLUS.nucleo;
    var r = N.llamar(f, args, isoHoy());
    if (r === N.FALLA) throw new Error(N.error || f);
    return r;
  }
  function dias(iso) { return rust('dias', [iso]); }
  function edoc(d) { return rust('edoc', [d]); }
  function ecap(c) { return rust('ecap', [c]); }
  function normTxt(s) { return rust('normTxt', [s]); }
  function scoreCumplimiento(docs, caps, insp) { return rust('scoreCumplimiento', [docs, caps, insp]); }
  function numeroEnNombre(nombre) { return rust('numeroEnNombre', [typeof nombre === 'string' ? nombre : '']); }
  function criterioDeDoc(d, crit) { return rust('criterioDeDoc', [d, crit]); }
  /* Rust devuelve la posición en su lista; aquí vuelve el objeto original (la vista lo abre). */
  function queHacer(docs, caps, insp) {
    var listas = { doc: docs, cap: caps, insp: insp };
    return rust('queHacer', [docs, caps, insp]).map(function (f) {
      return { kind: f.kind, obj: listas[f.kind][f.i], titulo: f.titulo, sub: f.sub, nivel: f.nivel };
    });
  }
  /* La clave solo lee `seccion`: se manda eso y no la sección con todos sus ítems. */
  function clave(sec, i) { return rust('clave', [{ seccion: sec.seccion }, i]); }
  /* Sin checklist propio el acta usa el oficial. */
  function hallazgos(acta) { return rust('hallazgos', [acta.checklist || checklistOficial(), acta.respuestas]); }

  /* Acta: el id del acta (nextId, al azar) lo pone el JS. */
  function checklistOficial() { return rust('checklistOficial', []); }
  function actaNueva(dg) { return rust('actaNueva', [dg, nextId()]); }
  function aplicarHallazgos(acta) {
    var r = rust('aplicarHallazgos', [acta]);
    Object.keys(r.campos).forEach(function (k) { acta[k] = r.campos[k]; });
    return r.h;
  }
  function formatoActa(dg, acta) { return rust('formatoActa', [dg, acta]); }
  /* Un archivo inválido lanza el Error con el motivo («No es un formato de acta…»). */
  function leerActa(obj) { return rust('leerActa', [obj, nextId()]); }

  global.BPAPLUS = global.BPAPLUS || {};
  global.BPAPLUS.domain = {
    EST_LABEL: EST_LABEL, CRITERIOS_DEFAULT: CRITERIOS_DEFAULT, MISC_LABEL: MISC_LABEL,
    dias: dias, isoHoy: isoHoy, isoDesdeHoy: isoDesdeHoy,
    fLocal: fLocal, fLarga: fLarga, fDias: fDias,
    edoc: edoc, ecap: ecap, normTxt: normTxt,
    criterioDeDoc: criterioDeDoc, numeroEnNombre: numeroEnNombre,
    scoreCumplimiento: scoreCumplimiento, nextId: nextId, checklistOficial: checklistOficial, SEV_LABEL: SEV_LABEL,
    actaNueva: actaNueva, clave: clave, hallazgos: hallazgos, aplicarHallazgos: aplicarHallazgos,
    formatoActa: formatoActa, leerActa: leerActa, queHacer: queHacer, rust: rust,
    SECCIONES_INSPECCION: SECCIONES_INSPECCION, existenteInspeccion: existenteInspeccion, docsSeccion: docsSeccion
  };
})(window);
