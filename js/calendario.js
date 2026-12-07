/* ==========================================================================
   BPA-Plus — calendario.js  (specs/004-calendario-bpa)
   Tareas periódicas que mandan los POE de cada droguería. Se guardan las
   ACTIVIDADES (qué y cada cuánto) y las MARCAS (hecha / reprogramada); las
   fechas se calculan, no se guardan (constitución III).
   ========================================================================== */
(function (global) {
  'use strict';

  /* ------------------------------ Fechas (puro) ------------------------------ */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { var p = String(s).slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function sumaDias(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return iso(d); }
  function diasEntre(a, b) { return Math.round((parse(b) - parse(a)) / 864e5); }

  /* Último día hábil (lunes a viernes) del mes `m` (1–12). */
  function ultimoHabil(y, m) {
    var d = new Date(y, m, 0);
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
    return iso(d);
  }
  function diaDelMes(y, m, dia) {
    if (!dia) return ultimoHabil(y, m);
    var fin = new Date(y, m, 0).getDate();
    return y + '-' + pad(m) + '-' + pad(Math.min(dia, fin));
  }
  function lunes(s) { var d = parse(s), w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return iso(d); }

  var CON_FECHA = { mensual: 1, meses: 1, cadaN: 1 };
  function conFecha(a) { return !!CON_FECHA[a.frec]; }
  function rutina(a) { return a.frec === 'diaria' || a.frec === 'semanal'; }

  /* Fechas originales de una actividad entre `desde` y `hasta` (ISO, inclusivo). */
  function fechas(a, desde, hasta, marcas) {
    var out = [], ini = a.inicio && a.inicio > desde ? a.inicio : desde;
    var y = +ini.slice(0, 4), m = +ini.slice(5, 7), f;
    if (a.frec === 'mensual' || a.frec === 'meses') {
      for (var k = 0; k < 400; k++) {
        if (a.frec === 'mensual' || (a.meses || []).indexOf(m) >= 0) {
          f = diaDelMes(y, m, a.dia);
          if (f > hasta) break;
          if (f >= ini) out.push(f);
        } else if (y + '-' + pad(m) > hasta.slice(0, 7)) break;
        if (++m > 12) { m = 1; y++; }
      }
    } else if (a.frec === 'cadaN') {
      /* Cuenta desde la última vez hecha; si nunca se marcó, desde el inicio. */
      var c = a.cada || { n: 1, unidad: 'mes' }, meses = c.unidad === 'anio' ? 12 * c.n : c.n;
      var base = a.inicio || desde;
      Object.keys(marcas || {}).forEach(function (k) {
        var mk = marcas[k];
        if (mk.act === a.id && mk.estado === 'hecha' && mk.fecha > base) base = mk.fecha;
      });
      var by = +base.slice(0, 4), bm = +base.slice(5, 7);
      for (var j = 1; j < 200; j++) {
        var t = bm - 1 + meses * j, yy = by + Math.floor(t / 12), mm = t % 12 + 1;
        f = diaDelMes(yy, mm, a.dia);
        if (f > hasta) break;
        if (f >= desde) out.push(f);
      }
    }
    return out;
  }

  /* Ocurrencias con su estado. `marcas`: { 'act@fecha': marca }. `hechos`: fechas ISO en que el
     módulo enlazado (capacitaciones / inspecciones) registró la tarea: cuentan como hecha la
     ocurrencia cuyo período las contiene (desde la anterior, exclusiva, hasta esta). */
  function ocurrencias(a, desde, hasta, marcas, hoy, hechos) {
    if (!conFecha(a)) return [];
    marcas = marcas || {};
    var previas = fechas(a, sumaDias(desde, -400), hasta, marcas), out = [];
    previas.forEach(function (orig, i) {
      if (orig < desde) return;
      var id = a.id + '@' + orig, mk = marcas[id], fecha = orig, estado = 'pendiente';
      var antes = i ? previas[i - 1] : sumaDias(orig, -31);
      if (mk && mk.estado === 'hecha') estado = 'hecha';
      else if (mk && mk.estado === 'reprog') { estado = 'reprog'; fecha = mk.fecha; }
      else if ((hechos || []).some(function (h) { return h > antes && h <= orig; })) estado = 'hecha';
      out.push({ act: a, id: id, original: orig, fecha: fecha, estado: estado, marca: mk || null,
        vencida: estado !== 'hecha' && fecha < hoy });
    });
    return out;
  }

  /* Vencido (solo la última de cada actividad) · Hoy · Esta semana · Este mes · Próximos 3 meses. */
  function agrupar(occs, hoy) {
    var g = { venc: [], hoy: [], sem: [], mes: [], prox: [] };
    var finSem = sumaDias(lunes(hoy), 6), mes = hoy.slice(0, 7), lim = sumaDias(hoy, 92), ultimaVenc = {};
    occs.forEach(function (o) {
      if (o.vencida) { var u = ultimaVenc[o.act.id]; if (!u || o.fecha > u.fecha) ultimaVenc[o.act.id] = o; return; }
      if (o.estado === 'hecha' && o.fecha < hoy && o.original.slice(0, 7) !== mes) return;
      if (o.fecha === hoy) g.hoy.push(o);
      else if (o.fecha > hoy && o.fecha <= finSem) g.sem.push(o);
      else if (o.fecha.slice(0, 7) === mes || o.original.slice(0, 7) === mes) g.mes.push(o);
      else if (o.fecha > hoy && o.fecha <= lim) g.prox.push(o);
    });
    Object.keys(ultimaVenc).forEach(function (k) { g.venc.push(ultimaVenc[k]); });
    var orden = function (a, b) { return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0; };
    Object.keys(g).forEach(function (k) { g[k].sort(orden); });
    // Próximos meses: solo la siguiente de cada actividad que no esté ya más arriba (una mensual no se repite 3 veces).
    var visto = {};
    ['hoy', 'sem', 'mes'].forEach(function (k) { g[k].forEach(function (o) { visto[o.act.id] = 1; }); });
    g.prox = g.prox.filter(function (o) { if (visto[o.act.id]) return false; visto[o.act.id] = 1; return true; });
    return g;
  }

  function mapaMarcas(lista) { var m = {}; (lista || []).forEach(function (x) { m[x.id] = x; }); return m; }

  /* Fechas en que el módulo enlazado registró la tarea, por droguería. */
  function hechosModulo(data, e, modulo) {
    if (modulo === 'capacitaciones') return (data.capacitaciones || []).filter(function (c) { return c.e === e && c.est === 'realizada' && c.fecha; }).map(function (c) { return c.fecha; });
    if (modulo === 'inspecciones') return (data.inspecciones || []).filter(function (i) { return i.e === e && i.real; }).map(function (i) { return i.real; });
    return [];
  }

  /* Todas las ocurrencias de una droguería (o de todas si `e` es null). */
  function todas(data, e, desde, hasta, hoy) {
    var marcas = mapaMarcas(data.calendarioMarcas), out = [];
    (data.calendario || []).forEach(function (a) {
      if (e && a.e !== e) return;
      out = out.concat(ocurrencias(a, desde, hasta, marcas, hoy, hechosModulo(data, a.e, a.modulo)));
    });
    return out;
  }

  /* Ítems para alerts.js / el Worker (contracts/avisos.md). `cal`: pendientes de actividades con
     fecha que avisan; `sem`: un resumen el lunes (actual y siguiente) con las rutinas que avisan. */
  function itemsAviso(data, hoy, ventana) {
    var items = [], hasta = sumaDias(hoy, ventana), desde = sumaDias(hoy, -366);
    todas(data, null, desde, hasta, hoy).forEach(function (o) {
      if (o.estado === 'hecha' || o.act.avisa === false) return;
      items.push({ kind: 'cal', id: 'cal:' + o.id, e: o.act.e, fecha: o.fecha, titulo: o.act.nombre + (o.act.registro ? ' · ' + o.act.registro : ''), obj: o });
    });
    var porDg = {};
    (data.calendario || []).forEach(function (a) { if (rutina(a) && a.avisa !== false) porDg[a.e] = (porDg[a.e] || 0) + 1; });
    var l = lunes(hoy);
    Object.keys(porDg).forEach(function (e) {
      [l, sumaDias(l, 7)].forEach(function (f) {
        if (f < hoy) return;
        items.push({ kind: 'sem', id: 'sem:' + e + '@' + f, e: e, fecha: f, solo0: true,
          titulo: 'Esta semana: ' + porDg[e] + ' tarea' + (porDg[e] === 1 ? '' : 's') + ' diarias y semanales', obj: { id: e + '@' + f } });
      });
    });
    return items;
  }

  var FREC_TXT = { diaria: 'Diaria', semanal: 'Semanal', mensual: 'Mensual', meses: '', cadaN: '', evento: 'Por evento' };
  var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
  var DIA_SEM = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  function frecTexto(a) {
    if (a.frec === 'meses') {
      var ms = a.meses || [];
      var nombre = ms.length === 1 ? 'Anual' : ms.length === 2 ? 'Semestral' : ms.length === 4 ? 'Trimestral' : ms.length === 6 ? 'Bimestral' : ms.length + ' veces al año';
      return nombre + ' (' + ms.map(function (m) { return MES[m - 1]; }).join(', ') + ')';
    }
    if (a.frec === 'cadaN') { var c = a.cada || { n: 1, unidad: 'mes' }; return 'Cada ' + c.n + ' ' + (c.unidad === 'anio' ? (c.n === 1 ? 'año' : 'años') : (c.n === 1 ? 'mes' : 'meses')); }
    if (a.frec === 'semanal' && a.dia) return 'Semanal (' + DIA_SEM[a.dia] + ')';
    return FREC_TXT[a.frec] || a.frec;
  }


  /* ------------------------------ Vista (web) ------------------------------ */
  var vista = 'pend', anioVer = 0, progVer = '', avisosEstado = '';
  function S() { return global.BPAPLUS.store; }
  function U() { return global.BPAPLUS.ui; }
  function esc(x) { return U().esc(x); }
  function ico(n, z) { return U().icon(n, z || 16); }
  function hoyISO() { return global.BPAPLUS.domain.isoHoy(); }
  function fCorta(f) { var p = f.split('-'); return (+p[2]) + ' ' + MES[+p[1] - 1] + (p[0] !== hoyISO().slice(0, 4) ? ' ' + p[0] : ''); }
  function datos() { return S().data; }
  function acts() { return S().byDg('calendario'); }

  function meta(a) {
    return [frecTexto(a), a.responsable, (a.poe || '') + (a.registro ? ' → ' + a.registro : '')].filter(Boolean).map(esc).join(' · ');
  }
  function tarea(o) {
    var a = o.act, hecha = o.estado === 'hecha';
    var est = hecha ? U().tag('realizada', 'Hecha') : o.estado === 'reprog' ? U().tag('pendiente', 'Reprogramada') : o.vencida ? U().tag('vencida', 'Vencida') : '';
    return '<div class="cal-tarea' + (hecha ? ' hecha' : '') + '">' +
      '<div class="cal-t"><button class="cal-nom" data-cal="editar" data-act="' + esc(a.id) + '" title="Editar actividad">' + esc(a.nombre) + '</button><small>' + meta(a) + '</small></div>' +
      '<div class="cal-f">' + (est ? est + '<span>' + fCorta(o.fecha) + '</span>' : fCorta(o.fecha)) + '</div>' +
      '<div class="cal-acc">' + (hecha
        ? (o.marca ? '<button class="btn btn-text btn-sm" data-cal="deshacer" data-id="' + esc(o.id) + '">Deshacer</button>' : '<span class="cal-auto">Registrada en ' + (a.modulo === 'inspecciones' ? 'Autoinspecciones' : 'Capacitaciones') + '</span>')
        : '<button class="btn btn-sm" data-cal="hecha" data-id="' + esc(o.id) + '">' + ico('check') + 'Hecha</button>' +
          '<button class="btn btn-text btn-sm" data-cal="reprog" data-id="' + esc(o.id) + '">Reprogramar</button>') +
      '</div></div>';
  }

  function vistaPendientes() {
    var hoy = hoyISO(), occs = todas(datos(), S().dg().id, sumaDias(hoy, -400), sumaDias(hoy, 100), hoy);
    var g = agrupar(occs, hoy), finSem = sumaDias(lunes(hoy), 6);
    var MESL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
    function grupo(k, t, sub, cls) {
      return g[k].length ? '<section class="cal-grupo"><h3' + (cls ? ' class="' + cls + '"' : '') + '>' + t + ' <small>' + sub + '</small></h3>' + g[k].map(tarea).join('') + '</section>' : '';
    }
    var lista = grupo('venc', 'Vencido', 'sin marcar', 'bad') + grupo('hoy', 'Hoy', fCorta(hoy)) + grupo('sem', 'Esta semana', 'hasta el domingo ' + (+finSem.slice(8))) +
      grupo('mes', 'Este mes', MESL[+hoy.slice(5, 7) - 1] + ' ' + hoy.slice(0, 4)) + grupo('prox', 'Próximos meses', 'hasta ' + fCorta(sumaDias(hoy, 92)));
    if (!lista) lista = '<div class="empty"><span class="es-title">Nada pendiente con fecha</span><span class="es-sub">Las tareas con fecha aparecen aquí cuando les toca.</span></div>';
    var marcas = mapaMarcas(datos().calendarioMarcas);
    function rut(frec, clave, titulo, sub) {
      var xs = acts().filter(function (a) { return a.frec === frec; });
      if (!xs.length) return '';
      return '<aside class="box box-list"><h2 class="cal-h2">' + titulo + ' <small>' + sub + '</small></h2><ul class="cal-chk">' + xs.map(function (a) {
        var id = a.id + '@' + clave, on = !!marcas[id];
        return '<li><input type="checkbox" id="r_' + esc(id) + '" data-cal="rut" data-id="' + esc(id) + '" data-act="' + esc(a.id) + '"' + (on ? ' checked' : '') + '>' +
          '<label for="r_' + esc(id) + '"><span class="cal-n">' + esc(a.nombre) + '</span><small>' + esc([a.frec === 'semanal' && a.dia ? DIA_SEM[a.dia] : '', a.registro, a.nota].filter(Boolean).join(' · ')) + '</small></label></li>';
      }).join('') + '</ul></aside>';
    }
    var lado = rut('diaria', hoy, 'Hoy, todos los días', 'sin aviso push') + rut('semanal', lunes(hoy), 'Esta semana', 'resumen push el lunes 08:00');
    return '<div class="cal-dos"><div class="box box-list">' + lista + '</div>' + (lado ? '<div class="cal-lado">' + lado + '</div>' : '') + '</div>';
  }

  /* Estado P/X/R del mes `m` del año `y` para una actividad, o '' si no le toca. */
  function estadoMes(a, y, m, marcas, hoy) {
    var desde = y + '-' + pad(m) + '-01', hasta = y + '-' + pad(m) + '-' + pad(new Date(y, m, 0).getDate());
    var oc = ocurrencias(a, desde, hasta, marcas, hoy, hechosModulo(datos(), a.e, a.modulo))[0];
    if (!oc) return '';
    return oc.estado === 'hecha' ? 'X' : oc.estado === 'reprog' ? 'R' : 'P';
  }
  // Código del programa oficial de una actividad: el primer REG de su registro («REG-034 · REG-014» → REG-034).
  function progDe(a) { return a.filaPrograma && a.filaPrograma.length ? (String(a.registro || '').match(/REG-\d+/) || [''])[0] : ''; }
  function programas() {
    var regs = {};
    acts().forEach(function (a) { if (progDe(a)) regs[progDe(a)] = 1; });
    return Object.keys(regs).sort();
  }
  // En diciembre se arman los programas del año siguiente: la vista abre en ese año.
  function anioPorDefecto() { var h = hoyISO(); return +h.slice(0, 4) + (h.slice(5, 7) === '12' ? 1 : 0); }
  function vistaAnio() {
    var y = anioVer || anioPorDefecto(), hoy = hoyISO(), marcas = mapaMarcas(datos().calendarioMarcas);
    var lista = acts().filter(function (a) { return conFecha(a) && (!progVer || progDe(a) === progVer); });
    var progs = programas();
    var pills = function (items, cur, attr) { return '<div class="pills" role="group">' + items.map(function (it) {
      return '<button class="pill' + (String(it.v) === String(cur) ? ' active' : '') + '" aria-pressed="' + (String(it.v) === String(cur)) + '" data-cal="' + attr + '" data-v="' + esc(it.v) + '">' + esc(it.l) + '</button>'; }).join('') + '</div>'; };
    var anioAct = +hoyISO().slice(0, 4);
    var hayDoc = progVer && S().byDg('documentos').some(function (d) { return d.codigo === progVer && d.file && d.file.driveId; });
    var barra = '<div class="toolbar">' + pills([{ v: anioAct, l: anioAct }, { v: anioAct + 1, l: anioAct + 1 }], y, 'anio') +
      pills([{ v: '', l: 'Todas' }].concat(progs.map(function (p) { return { v: p, l: p }; })), progVer, 'prog') +
      (progVer ? (hayDoc ? '<button class="btn" data-cal="descargar">' + ico('download', 18) + 'Descargar ' + esc(progVer) + ' ' + y + '</button>'
        : '<span class="hint">' + esc(progVer) + ' no tiene archivo en Documentos.</span>') : '') + '</div>';
    var filas = lista.map(function (a) {
      return '<tr><td class="strong"><button class="cal-nom" data-cal="editar" data-act="' + esc(a.id) + '" title="Editar actividad">' + esc(a.nombre) + '</button><small>' + esc(frecTexto(a)) + ' · ' + esc(a.responsable || '') + '</small></td><td class="mono">' + esc(a.registro || '') + '</td>' +
        MES.map(function (_, i) { var e = estadoMes(a, y, i + 1, marcas, hoy); return '<td class="cal-m">' + (e ? '<span class="cal-' + e + '" title="' + MES[i] + ' · ' + (e === 'P' ? 'programado' : e === 'X' ? 'realizado' : 'reprogramado') + '">' + e + '</span>' : '') + '</td>'; }).join('') + '</tr>';
    }).join('');
    return barra + '<div class="box tabla-env"><div class="tbl-wrap"><table class="tbl cal-anio"><thead><tr><th>Actividad</th><th>Registro</th>' +
      MES.map(function (m) { return '<th class="cal-m">' + m + '</th>'; }).join('') + '</tr></thead><tbody>' + (filas || '<tr><td colspan="14">Sin actividades con fecha.</td></tr>') + '</tbody></table></div>' +
      '<div class="cal-leyenda"><span><span class="cal-P">P</span>Programado</span><span><span class="cal-X">X</span>Realizado</span><span><span class="cal-R">R</span>Reprogramado</span><span>Elige un programa para descargarlo lleno sobre su formato.</span></div></div>';
  }

  function vistaEventos() {
    var xs = acts().filter(function (a) { return a.frec === 'evento'; });
    if (!xs.length) return '<div class="box"><div class="empty"><span class="es-title">Sin tareas por evento</span></div></div>';
    return '<div class="box box-list">' + xs.map(function (a) {
      return '<div class="box-row" data-cal="editar" data-act="' + esc(a.id) + '" role="button" tabindex="0"><div class="box-row-txt"><b>' + esc(a.nombre) + '</b><small>' + esc(a.nota || '') + '</small></div><span class="mono cal-reg">' + esc([a.poe, a.registro].filter(Boolean).join(' → ')) + '</span></div>';
    }).join('') + '</div>';
  }

  function bannerAvisos() {
    var A = global.BPAPLUS.avisos, C = global.BPAPLUS.cloud;
    var e = !A || !A.soportado() ? 'nosoporte' : !C || !C.getAuth || !C.getAuth() ? 'sinsesion' : avisosEstado || 'cargando';
    var t = {
      activo: ['check', 'Avisos activos en este equipo', 'Mensuales o más: 7 días antes y el día que vencen, a las 08:00. Diarias y semanales: resumen el lunes.', '<button class="btn btn-text btn-sm" data-cal="avisos">Mandar prueba</button>'],
      apagado: ['bell', 'Recibe estas fechas como notificación', 'Se activa en cada equipo (esta PC, tu teléfono). Al activar llega una de prueba.', '<button class="btn btn-primary" data-cal="avisos">' + ico('bell', 18) + 'Activar avisos en este equipo</button>'],
      bloq: ['alert', 'El navegador bloqueó las notificaciones', 'Permítelas desde el candado de la barra de direcciones › Notificaciones, y vuelve a intentar.', '<button class="btn btn-sm" data-cal="avisos">Reintentar</button>'],
      activando: ['bell', 'Activando avisos…', 'Acepta el permiso que pide el navegador.', ''],
      cargando: ['bell', 'Avisos en este equipo…', '', ''],
      nosoporte: ['alert', 'Este navegador no recibe notificaciones', 'En el iPhone, abre BPA Plus desde la pantalla de inicio (iOS 16.4 o más).', ''],
      sinsesion: ['alert', 'Los avisos necesitan tu sesión', 'Inicia sesión para activarlos en este equipo.', '']
    }[e];
    return '<div class="cal-avisos' + (e === 'bloq' || e === 'nosoporte' ? ' warn' : '') + '" id="calAvisos"><span class="cal-ico">' + ico(t[0], 18) + '</span><span class="cal-t"><b>' + t[1] + '</b>' + (t[2] ? '<small>' + t[2] + '</small>' : '') + '</span>' + t[3] + '</div>';
  }
  function refrescarAvisos() {
    var A = global.BPAPLUS.avisos;
    if (!A || !A.soportado() || avisosEstado === 'activando') return;
    A.activo().then(function (on) {
      var nuevo = on ? 'activo' : (global.Notification && Notification.permission === 'denied' ? 'bloq' : 'apagado');
      if (nuevo === avisosEstado) return;
      avisosEstado = nuevo;
      var el = document.getElementById('calAvisos'); if (el) el.outerHTML = bannerAvisos();
    }, function () {});
  }

  function view() {
    var st = S(), dg = st.dg();
    var OM = global.BPAPLUS.calendarioOM;
    var cargando = OM && OM.asegurar(st, function () { st.render(); });
    var cab = '<div class="view-header"><div><h1 class="view-title">Calendario</h1><div class="view-sub">' + esc(dg.nombre) + ' · lo que mandan los POE, con su fecha</div></div>' +
      '<div class="header-actions"><div class="pills" role="tablist" aria-label="Vista">' + [['pend', 'Pendientes'], ['anio', 'Año y programas'], ['evento', 'Cuando ocurre']].map(function (v) {
        return '<button class="pill' + (vista === v[0] ? ' active' : '') + '" role="tab" aria-selected="' + (vista === v[0]) + '" data-cal="vista" data-v="' + v[0] + '">' + v[1] + '</button>'; }).join('') + '</div>' +
      '<button class="btn" data-cal="nueva">' + ico('plus', 18) + 'Actividad</button></div></div>';
    setTimeout(refrescarAvisos, 0);
    if (!acts().length) {
      return cab + '<section class="box"><div class="empty"><span class="es-ico">' + ico('calendar', 22) + '</span>' +
        (cargando ? '<span class="es-title">Cargando el calendario de ' + esc(dg.nombre) + '…</span>' :
        '<span class="es-title">Esta droguería no tiene calendario todavía</span><span class="es-sub">Agrega sus actividades periódicas (qué, cada cuánto, qué POE y registro) y aparecerán aquí con sus avisos.</span>' +
        '<button class="btn btn-primary" data-cal="nueva">' + ico('plus', 18) + 'Agregar la primera actividad</button>') + '</div></section>';
    }
    return cab + bannerAvisos() + (vista === 'anio' ? vistaAnio() : vista === 'evento' ? vistaEventos() : vistaPendientes());
  }

  /* ------------------------------ Acciones ------------------------------ */
  function porId(id) {
    var at = id.lastIndexOf('@'), actId = id.slice(0, at), orig = id.slice(at + 1);
    return { act: S().find('calendario', actId), original: orig };
  }
  function quien() { var C = global.BPAPLUS.cloud, u = C && C.getAuth && C.getAuth(); return (u && u.email) || ''; }
  function marcar(id, estado, fecha) {
    var r = porId(id);
    return S().save('calendarioMarcas', { id: id, e: r.act.e, act: r.act.id, estado: estado, fecha: fecha, por: quien(), en: Date.now() });
  }

  function reprogramar(id) {
    var r = porId(id), UI = U();
    var m = UI.dialog({
      title: 'Reprogramar',
      body: '<p class="dialog-note">' + esc(r.act.nombre) + ' · tocaba el ' + esc(fCorta(r.original)) + '</p>' +
        '<div class="field" id="wrap_rf"><label for="rf">Nueva fecha</label><input class="inp" type="date" id="rf" value="' + sumaDias(hoyISO(), 7) + '"><div class="err">Elige una fecha.</div></div>' +
        '<p class="hint">Queda con R en el programa y los avisos usan la fecha nueva.</p>',
      footer: '<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="rf_ok">Reprogramar</button>',
      onMount: function (root) {
        root.querySelector('#rf_ok').onclick = function () {
          var v = root.querySelector('#rf').value;
          if (!v) { root.querySelector('#wrap_rf').classList.add('invalid'); return; }
          marcar(id, 'reprog', v).then(function () { m.close(); UI.note('Reprogramada al ' + fCorta(v)); });
        };
      }
    });
  }

  var FRECS = [['diaria', 'Todos los días'], ['semanal', 'Cada semana'], ['mensual', 'Cada mes'], ['meses', 'En meses fijos (anual, trimestral…)'], ['cadaN', 'Cada N meses o años desde la última vez'], ['evento', 'Cuando ocurre (sin fecha)']];
  function editar(a) {
    var UI = U(), nuevo = !a; a = a || { frec: 'mensual', inicio: hoyISO().slice(0, 8) + '01', avisa: true, meses: [] };
    var c = a.cada || { n: 2, unidad: 'mes' };
    var mesesChk = MES.map(function (m, i) { return '<label class="cal-mes"><input type="checkbox" value="' + (i + 1) + '"' + ((a.meses || []).indexOf(i + 1) >= 0 ? ' checked' : '') + '>' + m + '</label>'; }).join('');
    var body =
      '<div class="field" id="wrap_an"><label for="an">Qué hay que hacer</label><input class="inp" id="an" value="' + esc(a.nombre || '') + '"><div class="err">Escribe la tarea.</div></div>' +
      '<div class="field"><label for="af">Cada cuánto</label><select class="inp" id="af">' + FRECS.map(function (f) { return '<option value="' + f[0] + '"' + (a.frec === f[0] ? ' selected' : '') + '>' + f[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="field" data-si="semanal"><label for="ad">Día de la semana</label><select class="inp" id="ad"><option value="">Cualquiera</option>' + DIA_SEM.slice(1).map(function (d, i) { return '<option value="' + (i + 1) + '"' + (+a.dia === i + 1 && a.frec === 'semanal' ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select></div>' +
      '<div class="field" id="wrap_am" data-si="meses"><label>Meses en que toca</label><div class="cal-meses">' + mesesChk + '</div><div class="err">Marca al menos un mes.</div></div>' +
      '<div class="field" id="wrap_ac" data-si="cadaN"><label for="acn">Cada</label><div class="cal-cada"><input class="inp" type="number" min="1" id="acn" value="' + c.n + '"><select class="inp" id="acu"><option value="mes"' + (c.unidad === 'mes' ? ' selected' : '') + '>meses</option><option value="anio"' + (c.unidad === 'anio' ? ' selected' : '') + '>años</option></select></div><div class="err">Debe ser 1 o más.</div></div>' +
      '<div class="field" data-si="mensual meses cadaN"><label for="adm">Día del mes</label><input class="inp" type="number" min="1" max="31" id="adm" placeholder="Último día hábil" value="' + (a.frec !== 'semanal' && a.dia ? a.dia : '') + '"></div>' +
      '<div class="field" data-si="mensual meses cadaN"><label for="ai">Desde</label><input class="inp" type="date" id="ai" value="' + esc(a.inicio || '') + '"></div>' +
      '<div class="grid-2"><div class="field"><label for="ar">Responsable</label><input class="inp" id="ar" value="' + esc(a.responsable || '') + '"></div>' +
      '<div class="field"><label for="ap">POE</label><input class="inp" id="ap" value="' + esc(a.poe || '') + '" placeholder="POE-ALM-001"></div></div>' +
      '<div class="grid-2"><div class="field"><label for="ag">Registro</label><input class="inp" id="ag" value="' + esc(a.registro || '') + '" placeholder="REG-002"></div>' +
      '<div class="field" data-si="diaria semanal mensual meses cadaN"><label class="cal-check"><input type="checkbox" id="aa"' + (a.avisa !== false ? ' checked' : '') + '> Avisar con notificación</label></div></div>' +
      '<div class="field"><label for="ao">Nota</label><input class="inp" id="ao" value="' + esc(a.nota || '') + '"></div>';
    var m = UI.dialog({
      title: nuevo ? 'Nueva actividad' : 'Editar actividad', body: body,
      footer: (nuevo ? '' : '<button class="btn btn-danger" id="a_del" style="margin-right:auto">Quitar</button>') + '<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="a_ok">Guardar</button>',
      onMount: function (root) {
        var q = function (s) { return root.querySelector(s); };
        function mostrar() { var f = q('#af').value; root.querySelectorAll('[data-si]').forEach(function (el) { el.hidden = el.dataset.si.split(' ').indexOf(f) < 0; }); }
        q('#af').onchange = mostrar; mostrar(); q('#an').focus();
        q('#a_ok').onclick = function () {
          var f = q('#af').value, ok = true;
          var nx = Object.assign({}, a, { id: a.id || global.BPAPLUS.domain.nextId(), e: a.e || S().dg().id, nombre: q('#an').value.trim(), frec: f,
            responsable: q('#ar').value.trim(), poe: q('#ap').value.trim(), registro: q('#ag').value.trim(), nota: q('#ao').value.trim(),
            avisa: f !== 'evento' && q('#aa').checked, inicio: q('#ai').value || hoyISO() });
          nx.meses = [].map.call(root.querySelectorAll('.cal-meses input:checked'), function (x) { return +x.value; });
          nx.dia = f === 'semanal' ? (+q('#ad').value || null) : (+q('#adm').value || null);
          nx.cada = { n: +q('#acn').value, unidad: q('#acu').value };
          ['wrap_an', 'wrap_am', 'wrap_ac'].forEach(function (w) { q('#' + w).classList.remove('invalid'); });
          if (!nx.nombre) { q('#wrap_an').classList.add('invalid'); ok = false; }
          if (f === 'meses' && !nx.meses.length) { q('#wrap_am').classList.add('invalid'); ok = false; }
          if (f === 'cadaN' && !(nx.cada.n >= 1)) { q('#wrap_ac').classList.add('invalid'); ok = false; }
          if (!ok) return;
          if (f !== 'meses') delete nx.meses; if (f !== 'cadaN') delete nx.cada;
          S().save('calendario', nx).then(function () { m.close(); UI.note(nuevo ? 'Actividad agregada' : 'Actividad guardada'); });
        };
        var del = q('#a_del');
        if (del) del.onclick = function () { m.close(); S().removeWithUndo('calendario', a, 'Actividad quitada'); };
      }
    });
  }

  function activarAvisos() {
    var A = global.BPAPLUS.avisos;
    avisosEstado = 'activando';
    var el = document.getElementById('calAvisos'); if (el) el.outerHTML = bannerAvisos();
    A.activar().then(function () {
      avisosEstado = 'activo'; U().note('Avisos activos: llega una notificación de prueba');
    }, function (err) {
      avisosEstado = global.Notification && Notification.permission === 'denied' ? 'bloq' : 'apagado';
      U().note((err && err.message) || String(err));
    }).then(function () { var el2 = document.getElementById('calAvisos'); if (el2) el2.outerHTML = bannerAvisos(); });
  }

  function click(e) {
    var b = e.target.closest('[data-cal]'), k = b.dataset.cal, st = S();
    if (k === 'vista') { vista = b.dataset.v; st.render(); }
    else if (k === 'anio') { anioVer = +b.dataset.v; st.render(); }
    else if (k === 'prog') { progVer = b.dataset.v; st.render(); }
    else if (k === 'hecha') { marcar(b.dataset.id, 'hecha', hoyISO()).then(function () { U().note('Marcada hecha · deja de avisar'); U().haptic(); }); }
    else if (k === 'deshacer') { st.remove('calendarioMarcas', b.dataset.id).then(function () { U().note('Vuelve a pendiente'); }); }
    else if (k === 'reprog') reprogramar(b.dataset.id);
    else if (k === 'rut') {
      if (b.checked) { var a = st.find('calendario', b.dataset.act); st.save('calendarioMarcas', { id: b.dataset.id, e: a.e, act: a.id, estado: 'hecha', fecha: hoyISO(), por: quien(), en: Date.now() }); }
      else st.remove('calendarioMarcas', b.dataset.id);
    }
    else if (k === 'nueva') editar(null);
    else if (k === 'editar') editar(st.find('calendario', b.dataset.act));
    else if (k === 'avisos') activarAvisos();
    else if (k === 'descargar') descargarPrograma(b);
    else return false;
    return true;
  }

  /* ------------------------------ Programa oficial lleno ------------------------------ */
  function normal(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim(); }
  function descargarPrograma(btn) {
    var y = anioVer || anioPorDefecto(), reg = progVer, st = S(), UI = U();
    var doc = st.byDg('documentos').filter(function (d) { return d.codigo === reg && d.file && d.file.driveId; })[0];
    if (!doc) return UI.note(reg + ' no tiene archivo en Documentos.');
    var marcas = mapaMarcas(datos().calendarioMarcas), hoy = hoyISO();
    var filas = acts().filter(function (a) { return progDe(a) === reg; }).map(function (a) {
      return { nombre: a.nombre, claves: a.filaPrograma.map(normal), meses: MES.map(function (_, i) { return estadoMes(a, y, i + 1, marcas, hoy); }) };
    });
    btn.disabled = true;
    global.BPAPLUS.drive.programaAnual(doc.file, filas, y).then(function (r) {
      var nombre = reg + ' ' + (doc.nombre || '') + ' ' + y + '.docx';
      var url = URL.createObjectURL(r.blob), aEl = document.createElement('a');
      aEl.href = url; aEl.download = nombre; document.body.appendChild(aEl); aEl.click(); aEl.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      UI.note(r.faltan.length ? 'Descargado. Sin fila en el formato: ' + r.faltan.join(', ') : 'Descargado ' + nombre);
    }, function (err) { UI.note('No se pudo armar el programa: ' + ((err && err.message) || err)); })
      .then(function () { btn.disabled = false; });
  }

  /* ------------------------------ Autoprueba ------------------------------ */
  function demo() {
    var ok = function (c, m) { if (!c) throw new Error('calendario.demo: ' + m); };
    ok(ultimoHabil(2026, 12) === '2026-12-31', 'último hábil dic 2026');
    ok(ultimoHabil(2027, 1) === '2027-01-29', 'último hábil ene 2027 (31 es domingo)');
    var men = { id: 'm', frec: 'mensual', inicio: '2026-12-01' };
    ok(fechas(men, '2026-12-01', '2027-03-31').join() === '2026-12-31,2027-01-29,2027-02-26,2027-03-31', 'mensual');
    var sem = { id: 's', frec: 'meses', meses: [6, 12], inicio: '2026-12-01' };
    ok(fechas(sem, '2026-12-01', '2027-12-31').join() === '2026-12-31,2027-06-30,2027-12-31', 'semestral');
    var bi = { id: 'b', frec: 'cadaN', cada: { n: 2, unidad: 'mes' }, inicio: '2026-11-15' };
    ok(fechas(bi, '2026-12-01', '2027-04-30').join() === '2027-01-29,2027-03-31', 'cada 2 meses desde inicio');
    ok(fechas(bi, '2026-12-01', '2027-04-30', { x: { act: 'b', estado: 'hecha', fecha: '2026-12-10' } }).join() === '2027-02-26,2027-04-30', 'cada 2 meses desde la última hecha');
    var hoy = '2026-12-07';
    var oc = ocurrencias(men, '2026-12-01', '2027-03-31', { 'm@2026-12-31': { estado: 'reprog', fecha: '2027-01-15' } }, hoy);
    ok(oc[0].estado === 'reprog' && oc[0].fecha === '2027-01-15', 'reprogramada');
    var cap = { id: 'c', frec: 'meses', meses: [3, 6, 9, 12], inicio: '2026-01-01' };
    var oc2 = ocurrencias(cap, '2026-12-01', '2026-12-31', {}, hoy, ['2026-10-20']);
    ok(oc2[0].estado === 'hecha', 'capacitación registrada en el trimestre cuenta como hecha');
    men.inicio = '2026-10-01';
    var g = agrupar(ocurrencias(men, '2026-10-01', '2027-03-31', {}, hoy), hoy);
    ok(g.venc.length === 1 && g.venc[0].original === '2026-11-30', 'vencido: solo la última');
    ok(g.mes.length === 1 && g.prox.length === 0, 'una mensual en este mes no se repite en próximos');
    var g2 = agrupar(ocurrencias({ id: 'q', frec: 'meses', meses: [1, 2], inicio: '2026-12-01' }, '2026-12-01', '2027-03-31', {}, hoy), hoy);
    ok(g2.prox.length === 1 && g2.prox[0].fecha === '2027-01-29', 'próximos: la siguiente de cada actividad');
    ok(lunes('2026-12-10') === '2026-12-07', 'lunes');
    return 'OK';
  }

  global.BPAPLUS = global.BPAPLUS || {};
  global.BPAPLUS.calendario = {
    iso: iso, sumaDias: sumaDias, diasEntre: diasEntre, lunes: lunes, ultimoHabil: ultimoHabil,
    fechas: fechas, ocurrencias: ocurrencias, agrupar: agrupar, todas: todas, mapaMarcas: mapaMarcas,
    itemsAviso: itemsAviso, frecTexto: frecTexto, conFecha: conFecha, rutina: rutina, MES: MES, demo: demo,
    view: view, click: click, editar: editar, normal: normal
  };
})(typeof window !== 'undefined' ? window : globalThis);
