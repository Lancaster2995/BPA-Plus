/* ==========================================================================
   BPA-Plus — views.js
   Renderizado e interacción de cada pantalla (Panorama, Documentos,
   Capacitaciones, Autoinspecciones) y sus formularios/paneles.
   ========================================================================== */
(function (global) {
  'use strict';
  var D = global.BPAPLUS.domain, UI = global.BPAPLUS.ui, esc = UI.esc, icon = UI.icon, tag = UI.tag;
  var store; // inyectado por app.js
  var actas = global.BPAPLUS.actas;

  var AREAS = ['Almacén', 'Calidad', 'Aseguramiento de la calidad', 'Dirección Técnica', 'Administración', 'Otra'];
  var TIPOS = ['POE', 'Formato', 'Instructivo', 'Registro', 'Manual', 'Política', 'Otro'];
  var FRECS = ['Única', 'Trimestral', 'Semestral', 'Anual', 'Según necesidad'];
  /* Viven en domain.js: los lee también la app móvil. */
  var SECCIONES_INSPECCION = D.SECCIONES_INSPECCION, existenteInspeccion = D.existenteInspeccion, docsSeccion = D.docsSeccion;

  function opts(list, sel) { return list.map(function (o) { return '<option ' + (o === sel ? 'selected' : '') + '>' + esc(o) + '</option>'; }).join(''); }

  /* ===================================================================== *
   *  PANORAMA (dashboard)
   * ===================================================================== */
  /* Panorama (boceto): lo que pide atención, en tres listas por cuándo toca — Vencido, Este mes y
     Próximo —, cada fila con su estado y «Abrir». Sale de `queHacer`, que ya ordena por urgencia. */
  function vDashboard() {
    var docs = store.byDg('documentos'), caps = store.byDg('capacitaciones'), insp = store.byDg('inspecciones');
    var hoy = D.isoHoy().slice(0, 7);
    var ICO = { doc: 'doc', cap: 'gente', insp: 'ins' };
    function fecha(t) { return t.kind === 'doc' ? t.obj.rev : t.kind === 'cap' ? t.obj.fecha : t.obj.real || t.obj.prog; }
    var grupos = { vencido: [], mes: [], prox: [] };
    D.queHacer(docs, caps, insp).forEach(function (t) {
      var f = fecha(t);
      if (t.nivel === 'urgente') grupos.vencido.push(t);
      else if (f && String(f).slice(0, 7) <= hoy) grupos.mes.push(t);
      else grupos.prox.push(t);
    });
    function estado(t) {
      if (t.nivel === 'urgente') return t.kind === 'insp' && t.obj.real ? tag('vencido', 'Sin cerrar') : tag('vencido', 'Vencido');
      return t.kind === 'doc' ? tag('por_vencer', 'Por vencer') : tag('neu', 'Pendiente');
    }
    function fila(t) {
      var f = fecha(t);
      return '<li class="todo-row" data-' + t.kind + '="' + t.obj.id + '" role="button" tabindex="0">' +
        '<span class="ico">' + icon(ICO[t.kind], 18) + '</span>' +
        '<span class="t"><b>' + esc(t.titulo) + '</b><small>' + esc(t.sub) + '</small></span>' +
        (f ? '<span class="f">' + esc(D.fLocal(f)) + '</span>' : '') +
        estado(t) + '<button class="btn btn-sm" type="button">Abrir</button></li>';
    }
    function bloque(titulo, lista) {
      return lista.length ? '<section class="box box-list"><h2 class="grupo-t">' + titulo + '</h2><ul class="lista">' + lista.map(fila).join('') + '</ul></section>' : '';
    }
    var cuerpo = bloque('Vencido', grupos.vencido) + bloque('Este mes', grupos.mes) + bloque('Próximo', grupos.prox);
    if (!cuerpo) cuerpo = '<section class="box">' + (docs.length
      ? '<div class="empty"><span class="es-ico">' + icon('check', 22) + '</span><span class="es-title">Todo al día</span><span class="es-sub">Nada vencido ni pendiente en esta droguería.</span></div>'
      : '<div class="empty"><span class="es-ico">' + icon('scan', 22) + '</span><span class="es-title">Aún no hay documentos</span><span class="es-sub">Escanea la carpeta BPA de la droguería y la app arma la lista con sus fechas.</span>' +
        '<button class="btn btn-primary" type="button" data-action="escanear">' + icon('scan', 18) + 'Escanear carpeta BPA</button></div>') + '</section>';

    return '' +
      '<div class="view-header"><div><h1 class="view-title">Panorama</h1>' +
        '<div class="view-sub">' + esc(store.dg().nombre) + '</div></div>' +
        '<div class="header-actions"><button class="btn" type="button" data-todo-zip>' + icon('baj', 18) + 'Descargar todos los documentos</button></div></div>' +
      '<div class="pila">' + cuerpo + '</div>';
  }

  /* Sin botones: el alta ya está en el encabezado (y en «Nuevo» en el celular). */
  function emptyState(ico, title, sub) {
    return '<div class="empty"><span class="es-ico">' + icon(ico, 22) + '</span>' +
      '<span class="es-title">' + esc(title) + '</span>' +
      '<span class="es-sub">' + esc(sub) + '</span></div>';
  }

  function filterPills(current, list, attr) {
    return '<div class="pills">' + list.map(function (o) {
      return '<button class="pill ' + (current === o.v ? 'active' : '') + '" ' + attr + '="' + o.v + '">' +
        esc(o.l) + (o.c != null ? ' <span class="pcount">' + o.c + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }

  /* ===================================================================== *
   *  DOCUMENTOS
   * ===================================================================== */
  function vDocumentos() {
    var S = store.state;
    var all = store.byDg('documentos');
    var docs = all.slice();
    if (S.qDoc) { var q = S.qDoc.toLowerCase(); docs = docs.filter(function (d) { return (d.codigo + ' ' + d.nombre + ' ' + d.area).toLowerCase().includes(q); }); }
    if (S.filtDoc !== 'todos') docs = docs.filter(function (d) { return D.edoc(d) === S.filtDoc; });

    var crit = store.dg().criterios || D.CRITERIOS_DEFAULT;
    var cats = crit.concat([D.MISC_LABEL]);
    var grupos = {}; cats.forEach(function (c) { grupos[c] = []; });
    docs.forEach(function (d) { var c = criterioDeDoc(d, crit); (grupos[c] || (grupos[c] = [])).push(d); });
    Object.keys(grupos).forEach(function (k) {
      grupos[k].sort(function (a, b) {
        var na = D.numeroEnNombre(a.codigo || a.nombre), nb = D.numeroEnNombre(b.codigo || b.nombre);
        return na !== nb ? na - nb : (a.codigo || '').localeCompare(b.codigo || '');
      });
    });

    var counts = {
      todos: all.length,
      vigente: all.filter(function (d) { return D.edoc(d) === 'vigente'; }).length,
      por_vencer: all.filter(function (d) { return D.edoc(d) === 'por_vencer'; }).length,
      vencido: all.filter(function (d) { return D.edoc(d) === 'vencido'; }).length
    };

    /* Una sola tabla (boceto); cada criterio entra como fila de título. */
    var body = '<div class="box tabla-env"><div class="tbl-wrap"><table class="tbl tbl-docs resp"><thead><tr><th>Código</th><th>Título</th><th>Versión</th><th>Área</th><th>Próxima revisión</th><th>Estado</th></tr></thead><tbody>' +
      cats.map(function (cat) {
        var lista = grupos[cat]; if (!lista || !lista.length) return '';
        return '<tr class="tr-grupo"><th colspan="6" scope="colgroup" class="section-title">' + esc(cat) + ' <span class="section-count">· ' + lista.length + '</span></th></tr>' + lista.map(docRow).join('');
      }).join('') + '</tbody></table></div></div>';

    return listaDocumentos(S, all, docs, counts, body);
  }

  function listaDocumentos(S, all, docs, counts, body) {
    return '<div class="view-header"><div><h1 class="view-title">Documentos</h1>' +
        '<div class="view-sub">' + esc(store.dg().nombre) + ' · ' + all.length + ' documento' + (all.length === 1 ? '' : 's') + '</div></div>' +
        '<div class="header-actions"><button class="btn" data-action="escanear">' + icon('scan', 18) + 'Escanear carpeta BPA</button>' +
        '<button class="btn btn-primary" data-action="nuevo-doc">' + icon('plus', 18) + 'Nuevo documento</button></div></div>' +
      (all.length ? '<div class="toolbar"><label class="search-input">' + icon('search', 18) +
        '<input type="text" id="qDoc" placeholder="Buscar por código, título o área" value="' + esc(S.qDoc) + '" aria-label="Buscar documentos"></label>' +
        filterPills(S.filtDoc, [
          { v: 'todos', l: 'Todos', c: counts.todos }, { v: 'vigente', l: 'Vigentes', c: counts.vigente },
          { v: 'por_vencer', l: 'Por vencer', c: counts.por_vencer }, { v: 'vencido', l: 'Vencidos', c: counts.vencido }
        ], 'data-fdoc') + '</div>' : '') +
      (docs.length ? body : '<section class="box">' + (all.length
        ? emptyState('search', 'Ningún documento coincide', 'Prueba con otro código o quita el filtro de estado.')
        : emptyState('doc', 'Sin documentos', 'Escanea la carpeta «BPA Plus» que preparó Sentinel en Drive, o agrega un documento a mano.')) + '</section>');
  }

  var criterioDeDoc = D.criterioDeDoc;

  function docRow(d) {
    return '<tr class="doc-tr" data-doc="' + d.id + '" tabindex="0" role="button">' +
      '<td class="mono">' + esc(d.codigo) + '</td><td class="strong">' + esc(d.nombre) + '</td>' +
      '<td class="mono" data-l="Versión">' + esc(String(d.version || 1).padStart(2, '0')) + '</td><td data-l="Área">' + esc(d.area) + '</td>' +
      '<td data-l="Revisión">' + esc(D.fLocal(d.rev)) + '</td><td>' + tag(D.edoc(d)) + '</td></tr>';
  }

  function docForm(existing) {
    var d = existing || { codigo: '', nombre: '', area: 'Almacén', tipo: 'POE', version: 1, rev: D.isoDesdeHoy(365) };
    var m = UI.dialog({
      title: existing ? 'Editar documento' : 'Nuevo documento',
      body:
        '<div class="grid-2"><div class="field" id="wrap_codigo"><label for="f_cod">Código</label><input class="inp mono" id="f_cod" value="' + esc(d.codigo) + '" placeholder="Siglas y número"><div class="err">Siglas y número, como figura en el documento.</div></div>' +
        '<div class="field"><label for="f_ver">Versión</label><input class="inp mono" id="f_ver" type="number" min="1" value="' + esc(d.version) + '"></div></div>' +
        '<div class="field" id="wrap_nombre"><label for="f_nom">Nombre del documento</label><input class="inp" id="f_nom" value="' + esc(d.nombre) + '" placeholder="Recepción de productos"><div class="err">Ingresa un nombre.</div></div>' +
        '<div class="grid-2"><div class="field"><label for="f_area">Área</label><select class="inp" id="f_area">' + opts(global.BPAPLUS.drive.opciones(AREAS, 'area', d.area), d.area) + '</select></div>' +
        '<div class="field"><label for="f_tipo">Tipo</label><select class="inp" id="f_tipo">' + opts(global.BPAPLUS.drive.opciones(TIPOS, 'tipo', d.tipo), d.tipo) + '</select></div></div>' +
        '<div class="field"><label for="f_rev">Fecha de próxima revisión / vencimiento</label><input class="inp" id="f_rev" type="date" value="' + esc(d.rev) + '">' +
        '<div class="hint">El estado (vigente / por vencer / vencido) se calcula solo a partir de esta fecha.</div></div>',
      footer: '<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="f_save">Guardar</button>',
      onMount: function (root) {
        root.querySelector('#f_save').onclick = function () {
          var nom = root.querySelector('#f_nom').value.trim();
          if (!nom) { root.querySelector('#wrap_nombre').classList.add('invalid'); root.querySelector('#f_nom').focus(); return; }
          var dr = global.BPAPLUS.drive, code = dr.normalizeCode(root.querySelector('#f_cod').value), wrap = root.querySelector('#wrap_codigo');
          /* Un código nuevo para esta ficha no puede ser el de otro documento. */
          var otro = existing && dr.normalizeCode(existing.codigo) === code ? null : store.byDg('documentos').filter(function (x) {
            return x.id !== (existing && existing.id) && dr.normalizeCode(x.codigo) === code;
          })[0];
          if (!dr.isStandardCode(code) || otro) {
            wrap.querySelector('.err').textContent = otro ? code + ' ya es el código de «' + otro.nombre + '».' : 'Siglas y número, como figura en el documento.';
            wrap.classList.add('invalid'); root.querySelector('#f_cod').focus(); return;
          }
          var obj = Object.assign({}, existing || {}, {
            id: existing ? existing.id : D.nextId(), e: store.dg().id,
            codigo: code,
            nombre: nom, area: root.querySelector('#f_area').value,
            tipo: root.querySelector('#f_tipo').value,
            version: +root.querySelector('#f_ver').value || 1,
            rev: root.querySelector('#f_rev').value || D.isoHoy()
          });
          store.save('documentos', obj).then(function () {
            m.close(); UI.note(existing ? 'Documento actualizado' : 'Documento agregado');
            return dr.renombrarArchivos(obj);
          }).then(function (r) {
            if (!r || !(r.renombrados || r.fallidos)) return;
            if (r.renombrados) store.save('documentos', r.doc);
            UI.note((r.renombrados ? r.renombrados + ' archivo(s) renombrado(s) en Drive con ' + code + '. ' : '') +
              (r.fallidos ? 'No se pudo renombrar ' + r.fallidos + ' archivo(s) en Drive: ' + r.error : ''), { duration: r.fallidos ? 10000 : 4000 });
          });
        };
      }
    });
  }

  function docDetailHtml(d) {
    var e = D.edoc(d), f = D.fDias(D.dias(d.rev));
    var history = d.history || [], records = d.records || [], anexos = d.anexos || [];
    var files = (d.templateMissing ? '<div class="file-warning">Falta cargar la plantilla vacía oficial.</div>' : '') +
      (d.file ? '<button class="file-item" data-file-current>' + icon('doc', 15) + '<span><b>Archivo vigente</b><small>' + esc(d.file.name) + ' · ' + verTxt(d.file) + '</small></span></button>' : '<div class="row-empty">Sin archivo vigente.</div>') +
      (anexos.length ? '<div class="section-title">Anexos (' + anexos.length + ')</div>' + anexos.map(function (file, i) {
        return '<div class="file-item-row"><button class="file-item" data-file-anexo="' + i + '">' + icon('doc', 15) + '<span><b>Anexo</b><small>' + esc(file.name) + ' · ' + verTxt(file) + '</small></span></button>' +
          '<button class="icon-btn del" data-file-anexo-delete="' + i + '" aria-label="Eliminar anexo ' + esc(file.name) + '">' + icon('trash', 16) + '</button></div>';
      }).join('') : '') +
      (history.length ? '<div class="section-title">Versiones anteriores (' + history.length + ')</div>' + history.map(function (file, i) {
        return '<div class="file-item-row"><button class="file-item" data-file-history="' + i + '">' + icon('doc', 15) + '<span><b>Versión archivada</b><small>' + esc(file.name) + ' · ' + verTxt(file) + '</small></span></button>' +
          '<button class="icon-btn del" data-file-history-delete="' + i + '" aria-label="Eliminar versión anterior ' + esc(file.name) + '">' + icon('trash', 16) + '</button></div>';
      }).join('') : '') +
      (records.length ? '<div class="section-title">Formatos llenados (' + records.length + ')</div>' + records.map(function (file, i) {
        return '<button class="file-item" data-file-record="' + i + '">' + icon('doc', 15) + '<span><b>Registro</b><small>' + esc(file.name) + ' · ' + verTxt(file) + '</small></span></button>';
      }).join('') : '');
    return '<div class="panel-lead"><div><div class="row-code mono">' + esc(d.codigo) + ' · v' + esc(d.version) + '</div>' +
        '<div class="panel-lead-title">' + esc(d.nombre) + '</div></div>' + tag(e) + '</div>' +
      detailRow('Área', d.area) + detailRow('Tipo', d.tipo) +
      detailRow('Próxima revisión', D.fLocal(d.rev) + ' · ' + f.txt) +
      detailRow('Clasificación', criterioDeDoc(d, store.dg().criterios || D.CRITERIOS_DEFAULT)) +
      (global.BPAPLUS.drive.significado(d.codigo) ? detailRow('Siglas', global.BPAPLUS.drive.significado(d.codigo)) : '') +
      '<div class="section-title">Biblioteca documental</div><div class="file-list">' + files + '</div>' +
      '<button class="btn btn-primary btn-sm" data-file-upload style="margin-top:12px">' + icon('upload', 14) + (d.file ? 'Reemplazar / archivar registro' : 'Cargar archivo') + '</button>' +
      (d.driveUrl
        ? '<div class="drive-linked"><span>' + icon('doc', 15) + 'Vinculado a Google Drive</span><a href="' + d.driveUrl + '" target="_blank" rel="noopener" class="link-btn">Abrir original</a></div>'
        : '<button class="btn btn-ghost btn-sm" data-drivelink style="margin-top:12px">' + icon('upload', 14) + 'Vincular a Google Drive</button>');
  }
  var DOC_FOOTER = '<button class="btn btn-ghost" data-edit>' + icon('edit', 16) + 'Editar</button>' +
    '<button class="btn btn-danger" data-del>' + icon('trash', 16) + 'Eliminar</button>';

  /* «Leído n %» / «Leer» si el archivo se abre en el lector (js/lector.js, que lo pone al día al
     cerrar), «Vista previa» si va a la vista de Drive. */
  function verTxt(file) {
    var L = global.BPAPLUS.lector;
    if (!L || !file || !L.soporta(file)) return 'Vista previa';
    return '<span data-leido="' + esc(file.driveId) + '">' + (L.leido(file.driveId) || 'Leer') + '</span>';
  }

  /* `close` cierra el panel del detalle. */
  function docDetailClick(e, d, close) {
    var t = e.target, b;
    function preview(file) { global.BPAPLUS.drive.previewStored(file, { doc: d.id }).catch(function (error) { UI.note(error.message || error); }); }
    if (!d) return;
    if (t.closest('[data-detail-close]')) return close();
    if (t.closest('[data-edit]')) { close(); return docForm(d); }
    if (t.closest('[data-del]')) { close(); return store.removeWithUndo('documentos', d, 'Documento eliminado'); }
    if (t.closest('[data-drivelink]')) return global.BPAPLUS.drive.linkPanel(d, function (link) { store.save('documentos', Object.assign({}, d, link)); });
    if (t.closest('[data-file-current]')) return preview(d.file);
    function borrar(campo, index, titulo, hecho, button) {
      var lista = d[campo] || [], file = lista[index], cambio = {};
      cambio[campo] = lista.filter(function (_, i) { return i !== index; });
      return UI.confirm({ title: titulo, message: 'Se eliminará “' + file.name + '” de Google Drive. Esta acción no se puede deshacer.', okLabel: 'Eliminar', danger: true })
        .then(function (ok) {
          if (!ok) return;
          button.disabled = true;
          return global.BPAPLUS.drive.deleteStored(file)
            .then(function () { return store.save('documentos', Object.assign({}, d, cambio)); })
            .then(function () { close(); UI.note(hecho); })
            .catch(function (error) { button.disabled = false; UI.note(error.message || error); });
        });
    }
    if ((b = t.closest('[data-file-history-delete]'))) return borrar('history', +b.dataset.fileHistoryDelete, 'Eliminar versión anterior', 'Versión anterior eliminada', b);
    if ((b = t.closest('[data-file-anexo-delete]'))) return borrar('anexos', +b.dataset.fileAnexoDelete, 'Eliminar anexo', 'Anexo eliminado', b);
    if ((b = t.closest('[data-file-anexo]'))) return preview(d.anexos[+b.dataset.fileAnexo]);
    if ((b = t.closest('[data-file-history]'))) return preview(d.history[+b.dataset.fileHistory]);
    if ((b = t.closest('[data-file-record]'))) return preview(d.records[+b.dataset.fileRecord]);
    if (t.closest('[data-file-upload]')) { close(); return global.BPAPLUS.drive.filePanel(d, store.dg().id, function (saved) { return store.save('documentos', saved); }); }
  }

  function docPanel(d, sinAnim) {
    var p = UI.panel({
      title: 'Documento', body: docDetailHtml(d), footer: DOC_FOOTER, sinAnim: sinAnim,
      reabrir: function () { var n = store.find('documentos', d.id); return n && docPanel(n, true); },
      onMount: function (root) { root.addEventListener('click', function (e) { docDetailClick(e, d, function () { p.close(); }); }); }
    });
    return p;
  }

  /* Abrir un documento desde cualquier lado (lista, Panorama, alertas, buscador): siempre en el
     panel lateral, sobre la vista en la que se está. */
  function abrirDoc(d) { if (d) docPanel(d); }

  function detailRow(k, v) {
    return '<div class="detail-row"><span class="detail-k">' + esc(k) + '</span><span class="detail-v">' + esc(v) + '</span></div>';
  }

  /* ===================================================================== *
   *  DOCUMENTOS DE INSPECCIÓN
   * ===================================================================== */
  function definicionInspeccion(tipo) {
    for (var i = 0; i < SECCIONES_INSPECCION.length; i++) {
      for (var j = 0; j < SECCIONES_INSPECCION[i].docs.length; j++) {
        var d = SECCIONES_INSPECCION[i].docs[j];
        if (d[0] === tipo || (d[2] || []).indexOf(tipo) >= 0) return d;
      }
    }
  }

  function documentoInspeccion(tipo) {
    var existentes = store.byDg('documentosInspeccion');
    var def = definicionInspeccion(tipo);
    var doc = def ? existentes.filter(function (d) { return d.tipoInspeccion === def[0] || (def[2] || []).indexOf(d.tipoInspeccion) >= 0; })[0] :
      existentes.filter(function (d) { return d.tipoInspeccion === tipo; })[0];
    if (!doc && !def) return;
    doc = doc || { id: D.nextId(), e: store.dg().id, tipoInspeccion: def[0], codigo: 'INS-DOC-' + String(Date.now()).slice(-6), nombre: def[1], tipo: 'Otro', version: 1 };
    cargarInspeccion(doc);
  }
  function cargarInspeccion(doc) {
    global.BPAPLUS.drive.filePanel(doc, store.dg().id, function (saved) { return store.save('documentosInspeccion', saved); }, { agregar: true });
  }
  /* Quita un archivo; si era el último, se va el documento entero (vuelve a «Pendiente»).
     Pide confirmación dos veces: el expediente de inspección no se rehace fácil. */
  function quitarArchivoInspeccion(d, index) {
    var file = global.BPAPLUS.drive.archivos(d)[index] || {};
    return UI.confirm({ title: 'Eliminar archivo', message: '¿Eliminar “' + (file.name || 'archivo') + '” de ' + (d.nombre || 'este documento') + '?', okLabel: 'Eliminar', danger: true })
      .then(function (ok) {
        return ok && UI.confirm({ title: 'Confirmar eliminación', message: 'Segunda confirmación: “' + (file.name || 'archivo') + '” se quitará del expediente. ¿Seguro que quieres eliminarlo?', okLabel: 'Sí, eliminar', danger: true });
      })
      .then(function (ok) {
        if (!ok) return;
        if (global.BPAPLUS.drive.archivos(d).length <= 1) return store.removeWithUndo('documentosInspeccion', d, 'Archivo eliminado');
        return store.save('documentosInspeccion', global.BPAPLUS.drive.sinArchivo(d, index)).then(function () {
          UI.note('Archivo eliminado', { actionLabel: 'Deshacer', onAction: function () { store.save('documentosInspeccion', d); } });
        });
      });
  }
  function previewInspeccion(d, index) {
    global.BPAPLUS.drive.previewStored(global.BPAPLUS.drive.archivos(d)[index], { doc: d.id }).catch(function (err) { UI.note(err.message || err); });
  }

  function otroDocumentoInspeccion(seccionId) {
    var seccion = SECCIONES_INSPECCION.filter(function (s) { return s.id === seccionId; })[0];
    if (!seccion) return;
    var m = UI.dialog({
      title: seccion.boton || ('Otro documento · ' + seccion.titulo),
      body: '<div class="field" id="wrap_nombre"><label for="ins_otro_titulo">Título del documento</label><input class="inp" id="ins_otro_titulo" placeholder="' + esc(seccion.ejemplo || 'Ej. Relación de vehículos') + '"><div class="err">Ingresa un título.</div></div>',
      footer: '<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="ins_otro_save">Continuar</button>',
      onMount: function (root) {
        var input = root.querySelector('#ins_otro_titulo'); input.focus();
        root.querySelector('#ins_otro_save').onclick = function () {
          var titulo = input.value.trim();
          if (!titulo) { root.querySelector('#wrap_nombre').classList.add('invalid'); input.focus(); return; }
          var doc = { id: D.nextId(), e: store.dg().id, tipoInspeccion: 'otro-' + D.nextId(), seccion: seccion.id, nombre: titulo, codigo: 'INS-OTR-' + String(Date.now()).slice(-6), tipo: 'Otro', version: 1 };
          m.close(); cargarInspeccion(doc);
        };
      }
    });
  }

  function limpio(s) { return String(s || '').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim(); }
  function extDe(f) { return (String(f.name || f.originalName || '').match(/\.[a-z0-9]{1,5}$/i) || [''])[0].toLowerCase(); }

  /* El expediente de inspección: una carpeta por categoría (numerada como en la app) y cada
     archivo renombrado con el título del documento. */
  function entradasInspeccion(base) {
    var docs = store.byDg('documentosInspeccion'), entradas = [], grupo = 0, previo = null;
    SECCIONES_INSPECCION.forEach(function (s) {
      if (!s.grupo || s.grupo !== previo) grupo++;
      previo = s.grupo || null;
      var carpeta = base + grupo + '. ' + (s.grupo ? limpio(s.grupo) + '/' : '') + limpio(s.titulo), n = 0;
      docsSeccion(s, docs).forEach(function (x) {
        var lista = global.BPAPLUS.drive.archivos(x.d);
        if (lista.length) n++;
        lista.forEach(function (f, j) {
          entradas.push({ path: carpeta + '/' + limpio(String(n).padStart(2, '0') + ' ' + x.titulo + (j ? ' (' + (j + 1) + ')' : '')) + extDe(f), meta: f });
        });
      });
    });
    return entradas;
  }

  /* Dos archivos con la misma ruta se pisarían dentro del ZIP: al repetido se le agrega « (2)». */
  function zipear(button, entradas, nombre) {
    if (!entradas.length) return UI.note('Todavía no hay archivos cargados.');
    var usadas = {};
    entradas.forEach(function (e) {
      var p = e.path, base = p.replace(/(\.[a-z0-9]{1,5})?$/i, ''), ext = p.slice(base.length), k = 1;
      while (usadas[p.toLowerCase()]) p = base + ' (' + (++k) + ')' + ext;
      usadas[p.toLowerCase()] = true; e.path = p;
    });
    button.disabled = true;
    UI.note('Preparando el ZIP (' + entradas.length + ' archivo' + (entradas.length === 1 ? '' : 's') + ')…');
    return global.BPAPLUS.drive.descargarZip(entradas, limpio(nombre + ' - ' + store.dg().nombre + ' - ' + D.isoHoy()) + '.zip')
      .then(function (faltan) { UI.note(faltan ? 'ZIP descargado; ' + faltan + ' archivo(s) no se pudieron incluir.' : 'ZIP descargado'); })
      .catch(function (err) { UI.note(err.message || err); })
      .then(function () { button.disabled = false; });
  }

  function descargarInspeccionZip(button) { return zipear(button, entradasInspeccion(''), 'Documentos de inspección'); }

  /* Todo lo cargado en la droguería, una carpeta por módulo. Los documentos van con su versión
     vigente, sus anexos y los formatos llenados; las versiones anteriores quedan fuera. */
  function descargarTodoZip(button) {
    var dr = global.BPAPLUS.drive, crit = store.dg().criterios || D.CRITERIOS_DEFAULT, e = [];
    function tal(carpeta, lista) { (lista || []).forEach(function (f) { e.push({ path: carpeta + '/' + limpio(f.name || f.originalName || 'archivo'), meta: f }); }); }
    store.byDg('documentos').forEach(function (d) {
      var carpeta = '1. Documentos/' + limpio(criterioDeDoc(d, crit)), titulo = limpio((d.codigo ? d.codigo + ' ' : '') + d.nombre);
      dr.archivos(d).forEach(function (f, j) { e.push({ path: carpeta + '/' + titulo + (j ? ' - anexo ' + j : '') + extDe(f), meta: f }); });
      tal(carpeta + '/Formatos llenados/' + titulo, d.records);
    });
    e = e.concat(entradasInspeccion('2. Documentos de inspección/'));
    store.byDg('capacitaciones').forEach(function (c) { tal('3. Capacitaciones/' + limpio((c.fecha ? c.fecha + ' ' : '') + c.tema), c.materiales); });
    store.byDg('documentosInspeccion').forEach(function (d) {
      if (!d.inspeccionId) return;
      var i = store.find('inspecciones', d.inspeccionId);
      var carpeta = '4. Autoinspecciones/' + limpio(i ? (i.prog ? i.prog + ' ' : '') + i.area : 'Sin autoinspección');
      dr.archivos(d).forEach(function (f, j) { e.push({ path: carpeta + '/' + limpio(d.nombre + (j ? ' (' + (j + 1) + ')' : '')) + extDe(f), meta: f }); });
    });
    store.byDg('retiros').forEach(function (r) { tal('5. Retiro de mercado/' + limpio(r.producto + (r.lote ? ' lote ' + r.lote : '')), r.archivos); });
    return zipear(button, e, 'Documentos');
  }

  function vDocumentosInspeccion() {
    var docs = store.byDg('documentosInspeccion');
    function existente(def) { return existenteInspeccion(docs, def); }
    /* Boceto: una fila por documento con su estado (Cargado / Falta) y la acción; los archivos
       cargados quedan debajo, cada uno con vista previa y quitar. */
    function fila(d, titulo, tipo) {
      var lista = global.BPAPLUS.drive.archivos(d), n = lista.length;
      return '<li class="fila-ins"><span class="ico">' + icon('doc', 18) + '</span>' +
        '<span class="t"><b class="row-name">' + esc(titulo) + '</b><small>' + (n ? n + (n === 1 ? ' archivo' : ' archivos') : 'Requerido · sin archivo') + '</small></span>' +
        tag(n ? 'vigente' : 'vencido', n ? 'Cargado' : 'Falta') +
        '<button class="btn btn-sm' + (n ? ' btn-text' : '') + '" data-ins-upload="' + (tipo || d.tipoInspeccion) + '">' + icon('sub', 16) + (n ? 'Agregar' : 'Subir') + '</button>' +
        (n ? '<ul class="archivos">' + lista.map(function (f, i) {
          return '<li><button class="link-btn" data-ins-preview="' + d.id + '" data-i="' + i + '">' + icon('doc', 14) + esc(f.name) + '</button>' +
            '<button class="icon-btn del" data-ins-delete="' + d.id + '" data-i="' + i + '" aria-label="Eliminar ' + esc(f.name) + '">' + icon('trash', 16) + '</button></li>';
        }).join('') + '</ul>' : '') + '</li>';
    }
    var requeridos = []; SECCIONES_INSPECCION.forEach(function (s) { requeridos = requeridos.concat(s.docs); });
    var cargados = requeridos.filter(function (d) { var x = existente(d); return x && x.file; }).length;
    function bloque(seccion, h) {
      var filas = docsSeccion(seccion, docs).map(function (x) { return fila(x.d, x.titulo, x.tipo); }).join('');
      return '<div class="box box-list"><div class="grupo-t"><' + h + '>' + esc(seccion.titulo) + '</' + h + '>' +
        '<button class="btn btn-text btn-sm" data-ins-other="' + seccion.id + '">' + icon('plus', 16) + esc(seccion.boton || 'Agregar otro') + '</button></div>' +
        '<ul class="lista">' + (filas || '<li class="row-empty">Aún no hay documentos.</li>') + '</ul></div>';
    }
    var grupos = [];
    SECCIONES_INSPECCION.forEach(function (s) {
      var g = grupos[grupos.length - 1];
      if (s.grupo && g && g.subs && g.titulo === s.grupo) g.subs.push(s);
      else grupos.push(s.grupo ? { titulo: s.grupo, subs: [s] } : s);
    });
    return '<div class="view-header"><div><h1 class="view-title">Documentos de inspección</h1>' +
      '<div class="view-sub">' + esc(store.dg().nombre) + ' · expediente para la visita de DIGEMID · ' + cargados + ' de ' + requeridos.length + ' requeridos cargados</div></div>' +
      '<div class="header-actions"><button class="btn" data-ins-zip>' + icon('baj', 18) + 'Descargar todo (ZIP)</button></div></div>' +
      '<div class="pila">' + grupos.map(function (g) {
        return '<section class="inspection-group">' + (g.subs
          ? '<h2 class="grupo-sup">' + esc(g.titulo) + '</h2><div class="pila">' +
            g.subs.map(function (s) { return bloque(s, 'h3'); }).join('') + '</div>'
          : bloque(g, 'h2')) + '</section>';
      }).join('') + '</div>';
  }

  /* ===================================================================== *
   *  INFORMACIÓN DEL ALMACÉN
   * ===================================================================== */
  function vInformacionAlmacen() {
    var d = store.dg();
    var docs = store.byDg('documentosInspeccion'), req = [];
    SECCIONES_INSPECCION.forEach(function (x) { req = req.concat(x.docs); });
    var cargados = req.filter(function (def) { var x = existenteInspeccion(docs, def); return x && x.file; }).length;
    function campo(id, label, html, err) {
      return '<div class="field"' + (err ? ' id="wrap_' + id + '"' : '') + '><label for="' + id + '">' + label + '</label>' + html + (err ? '<div class="err">' + err + '</div>' : '') + '</div>';
    }
    function inp(id, v, extra) { return '<input class="inp' + (extra && extra.mono ? ' mono' : '') + '" id="' + id + '" value="' + esc(v || '') + '"' + (extra && extra.attrs || '') + '>'; }
    function seccion(t, campos, pie) {
      return '<section class="box box-list"><h2 class="grupo-t">' + t + '</h2><div class="grid-2 form-in">' + campos + '</div>' + (pie || '') + '</section>';
    }
    return '<div class="view-header"><div><h1 class="view-title">Información del almacén</h1>' +
        '<div class="view-sub">Los datos que llenan actas, cartas y formatos</div></div>' +
        '<div class="header-actions"><button class="btn" type="button" data-goto="documentos-inspeccion">' + icon('carp', 18) + 'Documentos de inspección · ' + cargados + ' de ' + req.length + '</button></div></div>' +
      '<form id="infoAlmacenForm" class="pila warehouse-info" novalidate>' +
      seccion('Empresa',
        campo('ia_razon', 'Razón social', inp('ia_razon', d.nombre), 'Ingresa la razón social.') +
        campo('ia_comercial', 'Nombre comercial', inp('ia_comercial', d.nombreComercial)) +
        campo('ia_ruc', 'RUC', inp('ia_ruc', d.ruc, { mono: true, attrs: ' inputmode="numeric" maxlength="11"' }), 'El RUC tiene 11 dígitos.')) +
      seccion('Registro DIGEMID',
        campo('ia_registro', 'N° de registro', inp('ia_registro', d.registroDigemid, { mono: true })) +
        campo('ia_inicio', 'Fecha de inicio', inp('ia_inicio', d.fechaInicio, { attrs: ' type="date"' })) +
        campo('ia_actividad', 'Actividad', inp('ia_actividad', d.actividad)) +
        campo('ia_horario', 'Horario de funcionamiento', inp('ia_horario', d.horario)) +
        campo('ia_representantes', 'Representantes legales (uno por línea)', '<textarea class="inp" id="ia_representantes" rows="3">' + esc(d.representantes || '') + '</textarea>') +
        campo('ia_grupos', 'Grupos de producto (uno por línea)', '<textarea class="inp" id="ia_grupos" rows="3">' + esc(d.gruposProducto || '') + '</textarea>')) +
      seccion('Almacén',
        campo('ia_direccion', 'Dirección', inp('ia_direccion', d.direccion)) +
        campo('ia_direccion_almacen', 'Dirección del almacén', inp('ia_direccion_almacen', d.direccionAlmacen)) +
        campo('ia_area', 'Área del almacén declarada (m²)', inp('ia_area', d.areaAlmacen, { attrs: ' type="number" min="0" step="0.01"' })) +
        campo('ia_cuarentena', 'Tipo de cuarentena', inp('ia_cuarentena', d.tipoCuarentena)) +
        campo('ia_almacenamiento', 'Tipo de almacenamiento', '<select class="inp" id="ia_almacenamiento"><option' + (d.tipoAlmacenamiento !== 'Tercerizado' ? ' selected' : '') + '>Propio</option><option' + (d.tipoAlmacenamiento === 'Tercerizado' ? ' selected' : '') + '>Tercerizado</option></select>')) +
      seccion('Director técnico',
        campo('ia_dt', 'Nombre', inp('ia_dt', d.dt)),
        '<div class="pie-form"><button class="btn" type="button" data-action="descartar-almacen">Descartar</button>' +
        '<button class="btn btn-primary" id="ia_save" type="submit">Guardar</button></div>') +
    '</form>';
  }

  function guardarInformacionAlmacen(form) {
    form.querySelectorAll('.invalid').forEach(function (x) { x.classList.remove('invalid'); });
    var razon = form.querySelector('#ia_razon').value.trim(), ruc = form.querySelector('#ia_ruc').value.trim();
    if (!razon) { form.querySelector('#wrap_ia_razon').classList.add('invalid'); form.querySelector('#ia_razon').focus(); return; }
    if (ruc && !/^\d{11}$/.test(ruc)) { form.querySelector('#wrap_ia_ruc').classList.add('invalid'); form.querySelector('#ia_ruc').focus(); return; }
    var button = form.querySelector('#ia_save'); button.disabled = true; button.textContent = 'Guardando…';
    var obj = Object.assign({}, store.dg(), {
      nombre: razon, nombreComercial: form.querySelector('#ia_comercial').value.trim(), ruc: ruc,
      direccion: form.querySelector('#ia_direccion').value.trim(), direccionAlmacen: form.querySelector('#ia_direccion_almacen').value.trim(),
      areaAlmacen: form.querySelector('#ia_area').value, tipoCuarentena: form.querySelector('#ia_cuarentena').value.trim(),
      dt: form.querySelector('#ia_dt').value.trim(), tipoAlmacenamiento: form.querySelector('#ia_almacenamiento').value,
      registroDigemid: form.querySelector('#ia_registro').value.trim(), fechaInicio: form.querySelector('#ia_inicio').value,
      actividad: form.querySelector('#ia_actividad').value.trim(), horario: form.querySelector('#ia_horario').value.trim(),
      representantes: form.querySelector('#ia_representantes').value.trim(), gruposProducto: form.querySelector('#ia_grupos').value.trim(),
      init: razon.split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase()
    });
    store.save('droguerias', obj).then(function () { UI.note('Información del almacén guardada'); })
      .catch(function () { button.disabled = false; button.textContent = 'Guardar'; });
  }

  /* ===================================================================== *
   *  CAPACITACIONES
   * ===================================================================== */
  function vCapacitaciones() {
    var S = store.state;
    var all = store.byDg('capacitaciones');
    var caps = all.slice();
    if (S.filtCap !== 'todos') caps = caps.filter(function (c) { return D.ecap(c) === S.filtCap; });
    caps.sort(function (a, b) { return D.dias(a.fecha) - D.dias(b.fecha); });

    var real = all.filter(function (c) { return D.ecap(c) === 'realizada'; }).length;
    var counts = {
      todos: all.length, pendiente: all.filter(function (c) { return D.ecap(c) === 'pendiente'; }).length,
      realizada: real, vencida: all.filter(function (c) { return D.ecap(c) === 'vencida'; }).length
    };

    /* Boceto: una lista por mes (del más próximo al más lejano), cada fila con su estado y una acción. */
    var MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    var porMes = [], idx = {};
    caps.forEach(function (c) {
      var k = String(c.fecha || '').slice(0, 7), m = /^\d{4}-\d{2}$/.test(k) ? MESES[+k.slice(5) - 1] + ' ' + k.slice(0, 4) : 'Sin fecha';
      if (!(m in idx)) { idx[m] = porMes.length; porMes.push({ t: m, items: [] }); }
      porMes[idx[m]].items.push(c);
    });
    return '<div class="view-header"><div><h1 class="view-title">Capacitaciones</h1>' +
        '<div class="view-sub">' + esc(store.dg().nombre) + ' · ' + real + ' de ' + all.length + ' realizadas</div></div>' +
        '<div class="header-actions">' +
          '<button class="btn" data-action="fmt-cap">Formato de asistencia</button>' +
          '<button class="btn" data-action="cron-cap">' + icon('sub', 18) + 'Importar cronograma</button>' +
          '<button class="btn btn-primary" data-action="nueva-cap">' + icon('plus', 18) + 'Nueva capacitación</button></div></div>' +
      (all.length ? '<div class="toolbar">' + filterPills(S.filtCap, [
        { v: 'todos', l: 'Todas', c: counts.todos }, { v: 'pendiente', l: 'Pendientes', c: counts.pendiente },
        { v: 'realizada', l: 'Realizadas', c: counts.realizada }, { v: 'vencida', l: 'Vencidas', c: counts.vencida }
      ], 'data-fcap') + '</div>' : '') +
      (caps.length ? '<div class="pila">' + porMes.map(function (m) {
          return '<section class="box box-list"><h2 class="grupo-t">' + esc(m.t) + '</h2><ul class="lista">' + m.items.map(capRow).join('') + '</ul></section>';
        }).join('') + '</div>'
        : '<section class="box">' + emptyState('gente', all.length ? 'Ninguna capacitación coincide' : 'Sin cronograma', all.length ? 'Quita el filtro de estado.' : 'Importa el cronograma anual en Excel o agrega la primera capacitación.') + '</section>');
  }

  function capRow(c) {
    var e = D.ecap(c), att = c.capacitados || [];
    var notas = att.map(function (p) { return p.nota; }).filter(function (n) { return n !== '' && n != null; });
    var prom = notas.length ? Math.round(notas.reduce(function (a, n) { return a + +n; }, 0) / notas.length * 10) / 10 : null;
    return '<li data-cap="' + c.id + '" tabindex="0" role="button"><span class="ico">' + icon('gente', 18) + '</span>' +
      '<span class="t"><b>' + esc(c.tema) + '</b><small>' + (att.length ? att.length + ' participante' + (att.length === 1 ? '' : 's') : 'Sin participantes') +
        (prom == null ? '' : ' · nota promedio ' + prom) + (c.area ? ' · ' + esc(c.area) : '') + '</small></span>' +
      '<span class="f">' + esc(D.fLocal(c.fecha)) + '</span>' + tag(e) +
      (e === 'realizada'
        ? '<button class="btn btn-sm" data-capacta="' + c.id + '">' + icon('print', 16) + 'Acta</button>'
        : '<button class="btn btn-sm" data-capdone="' + c.id + '" data-to="realizada">' + icon('check', 16) + 'Marcar realizada</button>') +
      '</li>';
  }

  function capForm(existing) {
    var c = existing || { tema: '', area: 'Almacén', frec: 'Anual', fecha: D.isoDesdeHoy(30), capacitados: [] };
    var attHtml = (c.capacitados || []).map(attRow).join('');
    var conocidos = {}, guardados = [];
    store.byDg('capacitaciones').forEach(function (cap) {
      (cap.capacitados || []).forEach(function (p) {
        var key = D.normTxt(p.nombre || '').replace(/\s+/g, ' ').trim();
        if (key) conocidos[key] = { nombre: p.nombre, cargo: p.cargo || '' };
      });
    });
    Object.keys(conocidos).forEach(function (key) { guardados.push(conocidos[key]); });
    guardados.sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
    var m = UI.dialog({
      title: existing ? 'Editar capacitación' : 'Nueva capacitación', wide: true,
      body:
        '<div class="field" id="wrap_tema"><label for="c_tema">Tema</label><input class="inp" id="c_tema" value="' + esc(c.tema) + '" placeholder="Inducción en BPA"><div class="err">Ingresa un tema.</div></div>' +
        '<div class="grid-2"><div class="field"><label for="c_area">Área</label><select class="inp" id="c_area">' + opts(AREAS, c.area) + '</select></div>' +
        '<div class="field"><label for="c_frec">Frecuencia</label><select class="inp" id="c_frec">' + opts(FRECS, c.frec) + '</select></div></div>' +
        '<div class="field"><label for="c_fecha">Fecha programada</label><input class="inp" id="c_fecha" type="date" value="' + esc(c.fecha) + '"></div>' +
        '<div class="field"><label>Material de la capacitación</label>' +
          '<input class="inp" id="c_material" type="file" accept=".pdf,.docx,.xlsx,.pptx" multiple>' +
          '<div class="hint">' + ((c.materiales || []).length ? (c.materiales.length + ' archivo(s) ya cargado(s). ') : '') +
            'PDF, Word, Excel o PowerPoint de menos de 25 MB cada uno.</div></div>' +
        '<div id="c_format_fields"></div>' +
        '<div class="field"><label>Participantes</label>' +
        (guardados.length ? '<div class="mini-row"><select class="inp" id="c_known"><option value="">Seleccionar participante guardado…</option>' + guardados.map(function (p, i) { return '<option value="' + i + '">' + esc(p.nombre) + (p.cargo ? ' · ' + esc(p.cargo) : '') + '</option>'; }).join('') + '</select>' +
          '<button class="btn btn-ghost btn-sm" id="c_add_known" type="button">' + icon('plus', 14) + 'Agregar</button></div>' : '') +
        '<div id="attList">' + attHtml + '</div>' +
        '<button class="btn btn-ghost btn-sm" id="c_add" type="button" style="margin-top:6px">' + icon('plus', 14) + 'Agregar participante nuevo</button></div>',
      footer: '<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="c_save">Guardar</button>',
      onMount: function (root) {
        var list = root.querySelector('#attList');
        var addKnown = root.querySelector('#c_add_known');
        if (addKnown) addKnown.onclick = function () {
          var select = root.querySelector('#c_known'), p = guardados[+select.value]; if (!p) return;
          var repeated = Array.prototype.some.call(list.querySelectorAll('.att-nom'), function (input) { return D.normTxt(input.value) === D.normTxt(p.nombre); });
          if (repeated) { UI.note('Ese participante ya está agregado.'); return; }
          var div = document.createElement('div'); div.innerHTML = attRow({ nombre: p.nombre, cargo: p.cargo, nota: '' }); list.appendChild(div.firstChild); select.value = '';
        };
        var fmt = global.BPAPLUS.formatos && global.BPAPLUS.formatos.para(store.dg(), 'capacitaciones');
        var box = root.querySelector('#c_format_fields'), requiredReady = !fmt;
        if (fmt) {
          box.innerHTML = '<div class="hint">Analizando los campos del formato de asistencia…</div>';
          global.BPAPLUS.drive.camposRequeridos(fmt).then(function (fields) {
            box.innerHTML = fields.length ? '<div class="section-title">Datos requeridos por el formato de asistencia</div>' + fields.map(function (field) {
              var value = (c.datosFormato || {})[field.key]; if (value == null) value = field.value;
              return '<div class="field"><label>' + esc(field.label) + '</label><input class="inp c-format-field" data-format-key="' + esc(field.key) + '" type="' + (field.type || 'text') + '" value="' + esc(value) + '"></div>';
            }).join('') : '';
            requiredReady = true;
          }).catch(function () { box.innerHTML = '<div class="hint">No se pudieron analizar los campos adicionales del formato.</div>'; requiredReady = true; });
        }
        root.querySelector('#c_add').onclick = function () { var div = document.createElement('div'); div.innerHTML = attRow({ nombre: '', cargo: '' }); list.appendChild(div.firstChild); };
        list.addEventListener('click', function (e) { var b = e.target.closest('[data-delatt]'); if (b) b.closest('.mini-row').remove(); });
        root.querySelector('#c_save').onclick = function () {
          if (!requiredReady) { UI.note('Espera un momento: todavía se está analizando el formato de asistencia.'); return; }
          var tema = root.querySelector('#c_tema').value.trim();
          if (!tema) { root.querySelector('#wrap_tema').classList.add('invalid'); root.querySelector('#c_tema').focus(); return; }
          var att = Array.prototype.map.call(list.querySelectorAll('.mini-row'), function (r) {
            var nota = r.querySelector('.att-nota').value;
            return { nombre: r.querySelector('.att-nom').value.trim(), cargo: r.querySelector('.att-cargo').value.trim(), nota: nota === '' ? '' : +nota };
          }).filter(function (a) { return a.nombre; });
          if (att.some(function (a) { return a.nota !== '' && (!Number.isInteger(a.nota) || a.nota < 0 || a.nota > 20); })) {
            UI.note('Cada nota debe ser un número entero de 0 a 20.'); return;
          }
          var obj = Object.assign({}, existing || {}, {
            id: existing ? existing.id : D.nextId(), e: store.dg().id,
            tema: tema, area: root.querySelector('#c_area').value, frec: root.querySelector('#c_frec').value,
            fecha: root.querySelector('#c_fecha').value || D.isoHoy(),
            est: existing ? existing.est : 'pendiente', capacitados: att,
            materiales: (existing && existing.materiales) || [], datosFormato: Object.assign({}, c.datosFormato || {})
          });
          root.querySelectorAll('.c-format-field').forEach(function (input) { obj.datosFormato[input.dataset.formatKey] = input.value.trim(); });
          var mats = Array.prototype.slice.call(root.querySelector('#c_material').files);
          if (mats.some(function (f) { return f.size >= 25 * 1024 * 1024; })) { UI.note('Cada material debe pesar menos de 25 MB.'); return; }
          var btn = root.querySelector('#c_save'); btn.disabled = true;
          var subida = mats.reduce(function (p, mat) {
            return p.then(function () { return global.BPAPLUS.drive.storeMaterial(store.dg().id, obj.id, mat); })
              .then(function (meta) { obj.materiales = obj.materiales.concat(meta); });
          }, Promise.resolve());
          subida.then(function () { return store.save('capacitaciones', obj); })
            .then(function () { m.close(); UI.note(existing ? 'Capacitación actualizada' : 'Capacitación agregada'); })
            .catch(function (err) { btn.disabled = false; UI.note('No se pudo subir el material: ' + (err && err.message || err)); });
        };
      }
    });
  }
  function attRow(p) {
    return '<div class="mini-row"><input class="inp att-nom" placeholder="Nombre y apellidos" value="' + esc(p.nombre || '') + '">' +
      '<input class="inp att-cargo" placeholder="Cargo" value="' + esc(p.cargo || '') + '" style="max-width:150px">' +
      '<input class="inp att-nota" type="number" min="0" max="20" step="1" placeholder="Nota / 20" aria-label="Nota de evaluación" value="' + esc(p.nota == null ? '' : p.nota) + '" style="max-width:100px">' +
      '<button class="icon-btn del" type="button" data-delatt aria-label="Quitar">' + icon('x', 16) + '</button></div>';
  }

  function capPanel(c, sinAnim) {
    var e = D.ecap(c);
    var att = (c.capacitados || []), mats = (c.materiales || []);
    return UI.panel({
      title: 'Capacitación', sinAnim: sinAnim,
      reabrir: function () { var n = store.find('capacitaciones', c.id); return n && capPanel(n, true); },
      body:
        '<div class="panel-lead"><div class="panel-lead-title">' + esc(c.tema) + '</div>' + tag(e) + '</div>' +
        detailRow('Área', c.area) + detailRow('Frecuencia', c.frec) + detailRow('Fecha programada', D.fLocal(c.fecha)) +
        '<div class="section-title">Material de capacitación (' + mats.length + ')</div>' +
        (mats.length ? '<div class="file-list">' + mats.map(function (f, i) {
          return '<div class="file-item-row"><button class="file-item" data-mat="' + i + '">' + icon('doc', 16) +
            '<span><b>' + esc(f.name || 'archivo') + '</b><small>' + verTxt(f) + '</small></span></button>' +
            '<button class="icon-btn" data-mat-dl="' + i + '" title="Descargar" aria-label="Descargar ' + esc(f.name || 'archivo') + '">' + icon('download', 16) + '</button></div>';
        }).join('') + '</div>' : '<div class="row-empty">Sin material cargado. Sube la diapositiva o el documento que se usó en la capacitación.</div>') +
        '<div class="row-foot"><button class="btn btn-primary btn-sm" data-mat-up>' + icon('upload', 14) + (mats.length ? 'Agregar material' : 'Subir material') + '</button>' +
        '<button class="btn btn-ghost btn-sm" data-diapo>' + icon('cap', 14) + 'Crear diapositiva</button>' +
        '<input type="file" data-mat-file accept=".pdf,.pptx,.ppt,.docx,.xlsx" multiple hidden></div>' +
        '<div class="hint" data-diapo-estado hidden></div>' +
        '<div class="section-title">Participantes (' + att.length + ')</div>' +
        (att.length ? att.map(function (p) { return '<div class="att-item"><div class="att-nombre">' + esc(p.nombre) + '</div><div class="att-cargo">' + esc(p.cargo || '—') + (p.nota == null || p.nota === '' ? '' : ' · Nota: ' + esc(p.nota) + '/20') + '</div></div>'; }).join('')
          : '<div class="row-empty">Sin participantes registrados.</div>'),
      footer:
        '<button class="btn btn-primary" data-toggle-est>' + (e === 'realizada' ? '↺ Volver a pendiente' : icon('check', 16) + 'Marcar realizada') + '</button>' +
        '<button class="btn btn-ghost" data-acta>' + icon('print', 16) + 'Acta de asistencia</button>' +
        '<button class="btn btn-ghost" data-eval>' + icon('check', 16) + 'Evaluación</button>' +
        '<button class="btn btn-ghost" data-edit>' + icon('edit', 16) + 'Editar</button>' +
        '<button class="btn btn-danger" data-del>' + icon('trash', 16) + 'Eliminar</button>',
      onMount: function (root) {
        root.querySelector('[data-acta]').onclick = function () { actas.actaAsistencia(store.dg(), c); };
        root.querySelector('[data-toggle-est]').onclick = function () {
          var to = e === 'realizada' ? 'pendiente' : 'realizada';
          root.querySelector('[data-close]').click();
          store.save('capacitaciones', Object.assign({}, c, { est: to })).then(function () { UI.note(to === 'realizada' ? 'Marcada como realizada' : 'Marcada como pendiente'); });
        };
        root.querySelectorAll('[data-mat]').forEach(function (b) {
          b.onclick = function () {
            global.BPAPLUS.drive.previewStored(mats[+b.dataset.mat], { doc: c.id }).catch(function (e) { UI.note(e.message || e); });
          };
        });
        root.querySelectorAll('[data-mat-dl]').forEach(function (b) {
          b.onclick = function () {
            global.BPAPLUS.drive.downloadStored(mats[+b.dataset.matDl]).catch(function (e) { UI.note(e.message || e); });
          };
        });
        var matFile = root.querySelector('[data-mat-file]'), matUp = root.querySelector('[data-mat-up]');
        matUp.onclick = function () { matFile.click(); };
        matFile.onchange = function () {
          var files = Array.prototype.slice.call(matFile.files);
          if (!files.length) return;
          if (files.some(function (f) { return f.size >= 25 * 1024 * 1024; })) { UI.note('Cada material debe pesar menos de 25 MB.'); return; }
          matUp.disabled = true; matUp.textContent = 'Subiendo…';
          var obj = Object.assign({}, c, { materiales: mats.slice() });
          files.reduce(function (p, f) {
            return p.then(function () { return global.BPAPLUS.drive.storeMaterial(store.dg().id, c.id, f); })
              .then(function (meta) { obj.materiales = obj.materiales.concat(meta); });
          }, Promise.resolve())
            .then(function () { return store.save('capacitaciones', obj); })
            .then(function () { root.querySelector('[data-close]').click(); capPanel(obj); UI.note('Material cargado'); })
            .catch(function (err) { matUp.disabled = false; matUp.textContent = 'Subir material'; UI.note('No se pudo subir el material: ' + (err && err.message || err)); });
        };

        /* «Crear diapositiva»: el runner de esta PC (runner/diapositivas.mjs) arma el deck con
           slide-maker y la suscripción de Claude Code. Tarda minutos, así que el id del trabajo
           queda en localStorage: al reabrir el panel se retoma y el .pptx se sube solo. */
        var diapo = root.querySelector('[data-diapo]'), diapoEst = root.querySelector('[data-diapo-estado]');
        var KEY = 'bpa-diapo-' + c.id, timer = null;
        function runner(path, opts) {
          var base = (global.BPAPLUS_CONFIG || {}).runnerUrl;
          return fetch(base + path, opts).catch(function () {
            throw new Error('No hay conexión con el runner de diapositivas. En esta PC se enciende solo al iniciar sesión; si es otra PC, corre una vez runner/instalar-inicio.cmd.');
          }).then(function (r) {
            if (r.ok) return r;
            return r.json().catch(function () { return {}; }).then(function (b) { throw new Error(b.error || 'El runner respondió ' + r.status + '.'); });
          });
        }
        function guardado(v) {
          try {
            if (v === undefined) return localStorage.getItem(KEY);
            if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY);
          } catch (e) { return null; }
        }
        function estado(txt) { diapoEst.hidden = !txt; diapoEst.textContent = txt || ''; }
        function seguir(id) {
          diapo.disabled = true; diapo.textContent = 'Creando…';
          function tick() {
            if (!document.body.contains(root)) { clearInterval(timer); return; }
            runner('/estado?id=' + id).then(function (r) { return r.json(); }).then(function (s) {
              if (s.estado === 'listo') {
                clearInterval(timer); estado('Subiendo la presentación…');
                return runner('/archivo?id=' + id).then(function (r) { return r.blob(); }).then(function (b) {
                  var nombre = ('Diapositivas - ' + c.tema).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 80) + '.pptx';
                  return global.BPAPLUS.drive.storeMaterial(store.dg().id, c.id, new File([b], nombre, { type: b.type }));
                }).then(function (meta) {
                  var actual = store.find('capacitaciones', c.id) || c;
                  var obj = Object.assign({}, actual, { materiales: (actual.materiales || []).concat(meta) });
                  return store.save('capacitaciones', obj).then(function () { return obj; });
                }).then(function (obj) {
                  guardado(null);
                  runner('/entregado?id=' + id, { method: 'POST' }).catch(function () {});
                  root.querySelector('[data-close]').click(); capPanel(obj); UI.note('Diapositiva cargada');
                });
              }
              if (s.estado === 'error') { clearInterval(timer); guardado(null); throw new Error(s.mensaje || 'No se pudo crear la presentación.'); }
              estado((s.estado === 'en cola' ? 'En cola' : 'Creando la presentación') + ' · ' + s.minutos +
                ' min. Puede tardar media hora o más; si cerrás este panel, se sube sola al volver a abrirlo.');
            }).catch(function (err) {
              clearInterval(timer); diapo.disabled = false; diapo.textContent = 'Crear diapositiva'; estado('');
              if (/No existe ese trabajo/.test(err.message)) guardado(null);
              UI.note(err && err.message || err);
            });
          }
          tick(); timer = setInterval(tick, 15000);
        }
        diapo.onclick = function () {
          diapo.disabled = true; diapo.textContent = 'Leyendo el material…';
          var leido = mats.length ? global.BPAPLUS.drive.materialEvaluacion(mats[mats.length - 1]) : Promise.resolve({});
          leido.then(function (mat) {
            return runner('/crear', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ tema: c.tema, area: c.area, drogueria: store.dg().nombre, material: mat.material || '', pdf: mat.pdf })
            });
          }).then(function (r) { return r.json(); }).then(function (j) { guardado(j.id); seguir(j.id); })
            .catch(function (err) { diapo.disabled = false; diapo.textContent = 'Crear diapositiva'; UI.note(err && err.message || err); });
        };
        if (guardado()) seguir(guardado());

        root.querySelector('[data-eval]').onclick = function () { root.querySelector('[data-close]').click(); evalPanel(c); };
        root.querySelector('[data-edit]').onclick = function () { root.querySelector('[data-close]').click(); capForm(c); };
        root.querySelector('[data-del]').onclick = function () { root.querySelector('[data-close]').click(); store.removeWithUndo('capacitaciones', c, 'Capacitación eliminada'); };
      }
    });
  }

  /* Evaluación de la capacitación: 5 preguntas de alternativa múltiple que
     genera el backend a partir del tema y del material cargado. Se guarda en
     la capacitación, así que se regenera solo cuando lo pedís. */
  function evalPanel(c) {
    var LETRAS = ['A', 'B', 'C', 'D'];
    var tieneFormato = !!c.formatoEvaluacion;
    function preguntasHtml(ev) {
      return ev.preguntas.map(function (p, i) {
        return '<div class="ev-item"><div class="ev-q"><b>' + (i + 1) + '.</b> ' + esc(p.enunciado) + '</div>' +
          '<div class="ev-ops">' + p.opciones.map(function (o, j) {
            return '<div class="ev-op' + (j === p.correcta ? ' ok' : '') + '"><span>' + LETRAS[j] + '</span>' + esc(o) + '</div>';
          }).join('') + '</div>' +
          '<div class="ev-just">' + esc(p.justificacion) + '</div></div>';
      }).join('');
    }
    var m = UI.panel({
      title: 'Evaluación de la capacitación',
      body: '<div class="panel-lead"><div class="panel-lead-title">' + esc(c.tema) + '</div></div>' +
        '<div id="ev_body">' + (c.evaluacion
          ? '<p class="dialog-note">Generada el ' + esc(D.fLocal(new Date(c.evaluacion.generadoEl).toISOString().slice(0, 10))) +
              (c.evaluacion.conMaterial ? ' a partir del material cargado.' : ' a partir del tema (sin material adjunto).') +
              ' La respuesta correcta va marcada; al imprimir sale en blanco.</p>' + preguntasHtml(c.evaluacion)
          : (tieneFormato
            ? '<div class="row-empty">El formato de evaluación está listo para emitirse con los nombres y notas de los participantes.</div>'
            : '<div class="row-empty">Todavía no hay evaluación. Se generan 5 preguntas de alternativa múltiple con el tema y, si cargaste material, con su contenido.</div>')) + '</div>',
      footer:
        '<button class="btn btn-primary" data-gen>' + icon('cap', 16) + (c.evaluacion ? 'Regenerar' : 'Generar evaluación') + '</button>' +
        '<button class="btn btn-ghost" data-formato-eval>' + icon('upload', 16) + (tieneFormato ? 'Cambiar formato' : 'Cargar formato') + '</button>' +
        (c.evaluacion || tieneFormato ? '<button class="btn btn-ghost" data-print>' + icon('print', 16) + 'Emitir para participantes</button>' : ''),
      onMount: function (root) {
        root.querySelector('[data-formato-eval]').onclick = function () { formatoEvaluacionPanel(c); };
        var pr = root.querySelector('[data-print]');
        if (pr) pr.onclick = function () { actas.actaEvaluacion(store.dg(), c); };
        root.querySelector('[data-gen]').onclick = function () {
          var btn = root.querySelector('[data-gen]'), box = root.querySelector('#ev_body');
          btn.disabled = true; btn.textContent = 'Leyendo el material…';
          var mats = c.materiales || [];
          var leido = mats.length ? global.BPAPLUS.drive.materialEvaluacion(mats[mats.length - 1]) : Promise.resolve({});
          leido.then(function (mat) {
            btn.textContent = 'Redactando las preguntas…';
            return global.BPAPLUS.cloud.callFn('generarEvaluacion', { tema: c.tema, area: c.area, material: mat.material || '', pdf: mat.pdf });
          }).then(function (ev) {
            box.innerHTML = preguntasHtml(ev);
            return store.save('capacitaciones', Object.assign({}, c, { evaluacion: ev }));
          }).then(function () {
            m.close(); UI.note('Evaluación lista'); evalPanel(store.find('capacitaciones', c.id));
          }).catch(function (err) {
            btn.disabled = false; btn.textContent = c.evaluacion ? 'Regenerar' : 'Generar evaluación';
            UI.note(err && err.message || 'No se pudo generar la evaluación.');
          });
        };
      }
    });
  }

  /* ===================================================================== *
   *  AUTOINSPECCIONES
   * ===================================================================== */
  function vAutoinspecciones() {
    var S = store.state;
    var all = store.byDg('inspecciones');
    var insp = all.slice();
    if (S.filtInsp === 'realizadas') insp = insp.filter(function (i) { return !!i.real; });
    else if (S.filtInsp === 'pendientes') insp = insp.filter(function (i) { return !i.real; });
    insp.sort(function (a, b) { return D.dias(a.prog) - D.dias(b.prog); });

    var actasList = store.byDg('actas').sort(function (a, b) { return (b.fecha || '').localeCompare(a.fecha || ''); });
    var counts = { todos: all.length, pendientes: all.filter(function (i) { return !i.real; }).length, realizadas: all.filter(function (i) { return !!i.real; }).length };

    /* Boceto + contrato: pestañas Programa / Actas / Sub-programa. */
    var tab = S.tabInsp || 'programa';
    var tabs = '<div class="pills" role="tablist">' + [['programa', 'Programa'], ['actas', 'Actas'], ['subprog', 'Sub-programa']].map(function (x) {
      return '<button class="pill' + (tab === x[0] ? ' active' : '') + '" role="tab" aria-selected="' + (tab === x[0]) + '" data-tabinsp="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div>';
    var acciones = tab === 'programa'
      ? '<button class="btn" data-action="cron-insp">' + icon('sub', 18) + 'Importar cronograma</button><button class="btn btn-primary" data-action="programar-insp">' + icon('plus', 18) + 'Programar autoinspección</button>'
      : tab === 'actas' ? '<button class="btn btn-primary" data-action="nueva-acta">' + icon('plus', 18) + 'Nueva acta</button>'
      : '<button class="btn" data-action="formato-acta">' + icon('baj', 18) + 'Formato para sub-programa</button><button class="btn btn-primary" data-action="cargar-acta">' + icon('sub', 18) + 'Cargar acta llenada</button>';
    var cuerpo;
    if (tab === 'programa') cuerpo = (all.length ? '<div class="toolbar">' + filterPills(S.filtInsp, [
        { v: 'todos', l: 'Todas', c: counts.todos }, { v: 'pendientes', l: 'Pendientes', c: counts.pendientes }, { v: 'realizadas', l: 'Realizadas', c: counts.realizadas }
      ], 'data-finsp') + '</div>' : '') +
      '<section class="box box-list">' + (insp.length ? '<ul class="lista">' + insp.map(inspRow).join('') + '</ul>'
        : emptyState('ins', all.length ? 'Ninguna coincide' : 'Ninguna autoinspección programada', all.length ? 'Quita el filtro.' : 'Programa la primera para tener el acta REGISTRO_004 lista el día de la visita.')) + '</section>';
    else if (tab === 'actas') cuerpo = '<section class="box box-list">' + (actasList.length ? '<div>' + actasList.map(actaRow).join('') + '</div>'
        : emptyState('ins', 'Sin actas', 'Empieza una acta REGISTRO_004 desde una autoinspección programada o en blanco.')) + '</section>';
    else cuerpo = '<section class="box box-list"><h2 class="grupo-t">Sub-programa de autoinspecciones</h2>' +
        '<div class="subprog-txt" style="padding:16px 20px">Llena el acta fuera de la app: descarga el formato de <b>' + esc(store.dg().nombre) +
        '</b>, complétalo en el sub-programa y vuelve a cargar aquí el archivo llenado.</div>' +
        '<div class="pie-form"><button class="btn" data-action="abrir-subprog">' + icon('ins', 18) + 'Abrir sub-programa</button></div></section>';
    return '<div class="view-header"><div><h1 class="view-title">Autoinspecciones</h1>' +
        '<div class="view-sub">' + esc(store.dg().nombre) + ' · cronograma, actas y hallazgos</div></div>' +
        '<div class="header-actions"><button class="btn" data-action="fmt-insp">Formato propio</button>' + acciones + '</div></div>' +
      '<div class="toolbar">' + tabs + '</div>' + cuerpo;
  }

  function inspRow(i) {
    var r = !!i.real, n = D.dias(i.prog), f = D.fDias(n);
    var estado = r ? tag('realizada') : n < 0 ? tag('vencido', 'Atrasada') : tag('neu', 'Programada');
    var sub = r ? (i.hall || 0) + ' hallazgo' + (i.hall === 1 ? '' : 's') + ' · ' + (i.result || (i.hall ? 'con hallazgos abiertos' : 'sin hallazgos')) : f.txt;
    return '<li class="insp-card" data-insp="' + i.id + '" tabindex="0" role="button"><span class="ico">' + icon('ins', 18) + '</span>' +
      '<span class="t"><b>' + esc(i.area) + '</b><small>' + esc(sub) + '</small></span>' +
      '<span class="f">' + esc(D.fLocal(r ? i.real : i.prog)) + '</span>' + estado +
      (r ? '<button class="btn btn-sm" type="button">Abrir</button>' : '<button class="btn btn-sm" type="button" data-action="nueva-acta">Iniciar acta</button>') + '</li>';
  }

  function actaRow(a) {
    var checklist = a.checklist || D.checklistOficial();
    var total = checklist.reduce(function (n, s) { return n + s.items.length; }, 0);
    var done = Object.keys(a.respuestas || {}).length;
    var pct = total ? Math.round(done / total * 100) : 0;
    var label = a.completada ? 'Completada' : 'En progreso (' + pct + '%)';
    var cls = a.completada ? 'realizada' : (pct > 0 ? 'por_vencer' : 'vencido');
    var hallTxt = a.hall > 0 ? ' · ' + a.hall + ' hallazgo' + (a.hall > 1 ? 's' : '') : '';
    var pasoTxt = (!a.completada && a.paso > 0 && a.paso <= checklist.length) ? ' · quedó en sección ' + a.paso + ' de ' + checklist.length : '';
    var destino = store.find('inspecciones', a.inspeccionId);
    return '<div class="box-row" data-acta="' + a.id + '" tabindex="0" role="button"><span class="box-row-txt">' +
      '<b>Acta N.° ' + esc(a.numActa || '—') + ' · Inspección al almacén</b>' +
      '<small>' + esc(D.fLocal(a.fecha)) + (a.auditor ? ' · ' + esc(a.auditor) : '') + esc(hallTxt) + esc(pasoTxt) + (destino ? ' · ' + esc(destino.area) : '') + '</small></span>' +
      tag(cls, label) + '</div>';
  }

  function inspForm(existing) {
    var i = existing || { area: 'Almacén general', prog: D.isoDesdeHoy(30) };
    var m = UI.dialog({
      title: existing ? 'Editar autoinspección' : 'Programar autoinspección',
      body:
        '<div class="field"><label for="i_area">Área a inspeccionar</label><input class="inp" id="i_area" value="' + esc(i.area) + '"></div>' +
        '<div class="field"><label for="i_prog">Fecha programada</label><input class="inp" id="i_prog" type="date" value="' + esc(i.prog) + '"></div>',
      footer: '<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="i_save">Guardar</button>',
      onMount: function (root) {
        root.querySelector('#i_save').onclick = function () {
          var obj = Object.assign({}, existing || {}, {
            id: existing ? existing.id : D.nextId(), e: store.dg().id,
            area: root.querySelector('#i_area').value.trim() || 'Almacén general',
            prog: root.querySelector('#i_prog').value || D.isoHoy(),
            real: existing ? existing.real : null, result: existing ? existing.result : '', hall: existing ? existing.hall : 0
          });
          store.save('inspecciones', obj).then(function () { m.close(); UI.note(existing ? 'Autoinspección actualizada' : 'Autoinspección programada'); });
        };
      }
    });
  }

  function inspPanel(i, sinAnim) {
    var r = !!i.real;
    var archivos = store.byDg('documentosInspeccion').filter(function (d) { return d.inspeccionId === i.id && d.file; });
    var total = archivos.reduce(function (n, d) { return n + global.BPAPLUS.drive.archivos(d).length; }, 0);
    var actasVinculadas = store.byDg('actas').filter(function (a) { return a.inspeccionId === i.id; });
    return UI.panel({
      title: 'Autoinspección', sinAnim: sinAnim,
      reabrir: function () { var n = store.find('inspecciones', i.id); return n && inspPanel(n, true); },
      body:
        '<div class="panel-lead-title" style="margin-bottom:12px">' + esc(i.area) + '</div>' +
        detailRow('Programada', D.fLocal(i.prog)) +
        (r ? detailRow('Realizada', D.fLocal(i.real)) + detailRow('Hallazgos abiertos', String(i.hall || 0)) : '') +
        (r && i.result ? '<div class="section-title">Resultado</div><p class="panel-text">' + esc(i.result) + '</p>' : '') +
        (r ? '<div class="section-title">Archivos (' + total + ')</div>' + (total ? '<div class="file-list">' + archivos.map(function (d) {
          var lista = global.BPAPLUS.drive.archivos(d);
          return lista.map(function (f, j) {
            return '<div class="file-item"><button class="link-btn" data-ai-preview="' + d.id + '" data-i="' + j + '">' + icon('doc', 16) + esc(d.nombre) + (lista.length > 1 ? ' · ' + esc(f.name) : '') + '</button><button class="icon-btn del" data-ai-delete="' + d.id + '" data-i="' + j + '" aria-label="Eliminar">' + icon('trash', 16) + '</button></div>';
          }).join('');
        }).join('') + '</div>' : '<div class="row-empty">Sin archivos adjuntos.</div>') +
        '<div class="section-title">Actas vinculadas (' + actasVinculadas.length + ')</div>' + (actasVinculadas.length ? '<div class="file-list">' + actasVinculadas.map(function (a) {
          return '<button class="file-item" data-ai-acta="' + a.id + '">' + icon('insp', 16) + '<span><b>Acta N.° ' + esc(a.numActa || '—') + '</b><small>' + esc(D.fLocal(a.fecha)) + '</small></span></button>';
        }).join('') + '</div>' : '<div class="row-empty">Sin actas vinculadas.</div>') : ''),
      footer:
        (r ? '<button class="btn btn-primary" data-add-ai-file>' + icon('upload', 16) + 'Agregar archivo</button>' : '<button class="btn btn-primary" data-close-ins>' + icon('check', 16) + 'Registrar resultado</button>') +
        '<button class="btn btn-ghost" data-edit>' + icon('edit', 16) + 'Editar</button>' +
        '<button class="btn btn-danger" data-del>' + icon('trash', 16) + 'Eliminar</button>',
      onMount: function (root) {
        var ce = root.querySelector('[data-close-ins]'); if (ce) ce.onclick = function () { root.querySelector('[data-close]').click(); inspCloseForm(i); };
        var addFile = root.querySelector('[data-add-ai-file]'); if (addFile) addFile.onclick = function () { root.querySelector('[data-close]').click(); archivoAutoinspeccion(i); };
        root.querySelectorAll('[data-ai-preview]').forEach(function (button) { button.onclick = function () { previewInspeccion(store.find('documentosInspeccion', button.dataset.aiPreview), +button.dataset.i); }; });
        root.querySelectorAll('[data-ai-delete]').forEach(function (button) { button.onclick = function () { var d = store.find('documentosInspeccion', button.dataset.aiDelete); root.querySelector('[data-close]').click(); quitarArchivoInspeccion(d, +button.dataset.i); }; });
        root.querySelectorAll('[data-ai-acta]').forEach(function (button) { button.onclick = function () { root.querySelector('[data-close]').click(); actaForm(store.find('actas', button.dataset.aiActa)); }; });
        root.querySelector('[data-edit]').onclick = function () { root.querySelector('[data-close]').click(); inspForm(i); };
        root.querySelector('[data-del]').onclick = function () { root.querySelector('[data-close]').click(); store.removeWithUndo('inspecciones', i, 'Autoinspección eliminada'); };
      }
    });
  }

  function inspCloseForm(i) {
    var m = UI.dialog({
      title: 'Registrar resultado',
      body:
        '<div class="field"><label for="r_fecha">Fecha de realización</label><input class="inp" id="r_fecha" type="date" value="' + D.isoHoy() + '"></div>' +
        '<div class="field"><label for="r_hall">Hallazgos abiertos</label><input class="inp mono" id="r_hall" type="number" min="0" value="0"></div>' +
        '<div class="field"><label for="r_res">Resultado / observaciones</label><textarea class="inp" id="r_res" placeholder="Resumen de la inspección…"></textarea></div>',
      footer: '<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="r_save">Registrar</button>',
      onMount: function (root) {
        root.querySelector('#r_save').onclick = function () {
          var obj = Object.assign({}, i, {
            real: root.querySelector('#r_fecha').value || D.isoHoy(),
            hall: +root.querySelector('#r_hall').value || 0,
            result: root.querySelector('#r_res').value.trim()
          });
          store.save('inspecciones', obj).then(function () { m.close(); UI.note('Resultado registrado'); });
        };
      }
    });
  }

  /* ----- Sub-programa `autoinspecciones/`: sale el formato, vuelve el acta llenada -----
     El sub-programa no ve esta base de datos; el archivo es todo el puente. */
  function formatoActaDescarga() {
    var dg = store.dg();
    UI.download('formato-acta-' + (dg.ruc || dg.init || 'drogueria') + '.json', D.formatoActa(dg, null));
    UI.note('Formato descargado — abrilo en el sub-programa');
  }

  function cargarActaLlenada() {
    UI.pickJSON(function (data) {
      var pack;
      try { pack = D.leerActa(data); } catch (err) { UI.note(err.message || 'Archivo inválido'); return; }
      var dg = store.dg();
      var otra = pack.drogueria.id && pack.drogueria.id !== dg.id;
      var previa = pack.acta.numActa
        ? store.byDg('actas').filter(function (x) { return x.numActa === pack.acta.numActa; })[0] : null;
      var h = D.hallazgos(pack.acta);
      UI.confirm({
        title: previa ? 'Reemplazar acta N.° ' + pack.acta.numActa : 'Cargar acta llenada',
        message: (otra ? 'Ojo: el archivo se llenó para «' + (pack.drogueria.nombre || '—') + '» y lo vas a cargar en «' + dg.nombre + '». ' : '') +
          h.evaluados + ' de ' + h.total + ' ítems evaluados, ' + h.abiertos + ' hallazgo(s) abierto(s). ' +
          (previa ? 'Ya hay un acta con ese número: se reemplaza por la del archivo.' : 'Se agrega a ' + dg.nombre + '.'),
        okLabel: previa ? 'Reemplazar' : 'Cargar', danger: otra || !!previa
      }).then(function (ok) {
        if (!ok) return;
        var obj = Object.assign({}, previa || {}, pack.acta, { id: previa ? previa.id : pack.acta.id, e: dg.id });
        store.save('actas', obj).then(function () { UI.note('Acta cargada'); });
      });
    });
  }

  /* ----- Editor de acta oficial de inspección al almacén (REGISTRO_004) ----- */
  function actaForm(existing) {
    var dg = store.dg();
    var isNew = !existing;
    var a = existing || D.actaNueva(dg);
    var destinos = store.byDg('inspecciones').slice().sort(function (x, y) { return (y.prog || '').localeCompare(x.prog || ''); });
    a.checklist = a.checklist || D.checklistOficial();
    a.respuestas = a.respuestas || {};
    if (typeof a.paso !== 'number') a.paso = 0;
    var total = a.checklist.reduce(function (n, s) { return n + s.items.length; }, 0);
    // Pasos: 0 = datos generales, 1..N = una sección de checklist cada uno, N+1 = resumen y cierre
    var STEP_HEADER = 0, STEP_SUMMARY = a.checklist.length + 1;

    function secDoneCount(sec) { return sec.items.filter(function (it, idx) { return a.respuestas[D.clave(sec, idx)]; }).length; }
    function totalDone() { return Object.keys(a.respuestas).length; }

    function persist() {
      return store.save('actas', a);
    }

    function computeHallazgos() { D.aplicarHallazgos(a); }

    /* ---- lista de secciones a la izquierda (boceto): datos, las 16 secciones y el resumen ---- */
    function wizardProgressHtml() {
      function b(step, n, t, p) {
        return '<li><button type="button" data-goto-step="' + step + '"' + (a.paso === step ? ' aria-current="true"' : '') + '><span class="n">' + n + '</span><span class="nom">' + esc(t).replace(/\//g, "/<wbr>") + '</span><span class="p">' + p + '</span></button></li>';
      }
      return '<nav class="box secs-box" aria-label="Secciones del acta"><ul class="secs">' +
        b(STEP_HEADER, '·', 'Datos generales', '') +
        a.checklist.map(function (s, i) {
          var d = secDoneCount(s), t = s.items.length;
          return b(i + 1, i + 1, s.seccion, d === t ? 'listo' : d ? d + '/' + t : '');
        }).join('') +
        b(STEP_SUMMARY, '·', 'Resumen y cierre', '') + '</ul></nav>';
    }

    /* ---- paso 0: datos generales ---- */
    function headerStepHtml() {
      return '<div class="field"><label for="a_num">Acta N.°</label><input class="inp mono" id="a_num" value="' + esc(a.numActa) + '" placeholder="001-2026"></div>' +
        '<div class="field"><label for="a_insp">Autoinspección destino</label><select class="inp" id="a_insp"><option value="">Sin asignar</option>' + destinos.map(function (i) { return '<option value="' + esc(i.id) + '"' + (a.inspeccionId === i.id ? ' selected' : '') + '>' + esc(i.area + ' · ' + D.fLocal(i.prog) + (i.real ? ' · Realizada' : ' · Pendiente')) + '</option>'; }).join('') + '</select></div>' +
        '<div class="grid-2"><div class="field"><label for="a_fecha">Fecha</label><input class="inp" id="a_fecha" type="date" value="' + esc(a.fecha) + '"></div>' +
        '<div class="field"><label for="a_aud">Auditor</label><input class="inp" id="a_aud" value="' + esc(a.auditor) + '"></div></div>' +
        '<div class="field"><label for="a_almacen">Almacén inspeccionado</label><input class="inp" id="a_almacen" value="' + esc(a.almacen) + '"></div>' +
        '<details class="acta-extra" open><summary>Datos generales del acta</summary>' +
          '<div class="grid-2"><div class="field"><label for="a_ruc">R.U.C.</label><input class="inp mono" id="a_ruc" value="' + esc(a.ruc) + '" maxlength="11"></div>' +
          '<div class="field"><label for="a_rd">R.D. autorización sanitaria</label><input class="inp" id="a_rd" value="' + esc(a.rdAutorizacion) + '"></div></div>' +
          '<div class="field"><label for="a_planos">Planos de distribución de las áreas del almacén</label><input class="inp" id="a_planos" value="' + esc(a.planos) + '"></div>' +
          '<div class="field"><label for="a_cliprov">Relación de clientes y proveedores</label><input class="inp" id="a_cliprov" value="' + esc(a.clientesProveedores) + '"></div>' +
          '<div class="field"><label for="a_prod">Relación de productos que comercializa</label><input class="inp" id="a_prod" value="' + esc(a.productos) + '"></div>' +
          '<div class="field"><label for="a_poe">Lista de procedimientos operativos estándar verificados</label><input class="inp" id="a_poe" value="' + esc(a.poeVerificados) + '"></div>' +
          '<div class="field"><label for="a_prev">Resultados de inspecciones anteriores</label><textarea class="inp" id="a_prev" placeholder="Plan de acciones realizadas y su eficacia…">' + esc(a.resultadosPrevios || '') + '</textarea></div>' +
        '</details>' +
        '<p class="dialog-note" style="margin-top:14px">Después de esto vas a completar el checklist sección por sección — ' + a.checklist.length + ' en total, ' + total + ' ítems. Puedes cerrar en cualquier momento: queda guardado tal cual lo dejaste.</p>';
    }
    function collectHeader(root) {
      a.numActa = root.querySelector('#a_num').value.trim();
      a.inspeccionId = root.querySelector('#a_insp').value || '';
      a.fecha = root.querySelector('#a_fecha').value || D.isoHoy();
      a.auditor = root.querySelector('#a_aud').value.trim();
      a.almacen = root.querySelector('#a_almacen').value.trim() || dg.nombre;
      a.ruc = root.querySelector('#a_ruc').value.trim();
      a.rdAutorizacion = root.querySelector('#a_rd').value.trim();
      a.planos = root.querySelector('#a_planos').value.trim();
      a.clientesProveedores = root.querySelector('#a_cliprov').value.trim();
      a.productos = root.querySelector('#a_prod').value.trim();
      a.poeVerificados = root.querySelector('#a_poe').value.trim();
      a.resultadosPrevios = root.querySelector('#a_prev').value.trim();
    }

    /* ---- pasos 1..N: una sección del checklist ---- */
    function sectionStepHtml(secIdx) {
      var sec = a.checklist[secIdx];
      var d = secDoneCount(sec);
      return '<div class="section-step-head"><div class="section-step-title">' + (secIdx + 1) + '. ' + esc(sec.seccion) + '</div>' +
        '<span class="section-step-count">' + d + ' / ' + sec.items.length + '</span></div>' +
        actas.itemsHtml(sec, a.respuestas);
    }

    /* ---- paso final: resumen ---- */
    function summaryStepHtml() {
      computeHallazgos();
      var pct = total ? Math.round(totalDone() / total * 100) : 0;
      var incompletas = a.checklist.filter(function (s) { return secDoneCount(s) < s.items.length; });
      return '<div class="progress" style="margin-bottom:16px"><div class="progress-top"><span>Ítems evaluados</span><strong>' + totalDone() + ' / ' + total + ' (' + pct + '%)</strong></div>' +
        '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div></div>' +
        '<table style="width:100%;margin-bottom:16px"><tbody>' +
          '<tr><th style="text-align:left">Hallazgos críticos</th><td>' + (a.hallCritico || 0) + '</td></tr>' +
          '<tr><th style="text-align:left">Hallazgos mayores</th><td>' + (a.hallMayor || 0) + '</td></tr>' +
          '<tr><th style="text-align:left">Hallazgos menores</th><td>' + (a.hallMenor || 0) + '</td></tr>' +
        '</tbody></table>' +
        (incompletas.length ? '<p class="dialog-note">Secciones sin terminar: ' + incompletas.map(function (s) { return esc(s.seccion); }).join(', ') + '.</p>' : '<p class="dialog-note">Todas las secciones están completas.</p>') +
        '<div class="field"><label for="a_obsad">Observaciones adicionales</label><textarea class="inp" id="a_obsad">' + esc(a.observAdicionales || '') + '</textarea></div>' +
        '<div class="field"><label for="a_conc">Evaluación y conclusiones</label><textarea class="inp" id="a_conc">' + esc(a.conclusiones || '') + '</textarea></div>' +
        '<div class="field"><label for="a_med">Propuestas de medidas correctivas</label><textarea class="inp" id="a_med">' + esc(a.medidas || '') + '</textarea></div>';
    }
    function collectSummary(root) {
      a.observAdicionales = root.querySelector('#a_obsad').value.trim();
      a.conclusiones = root.querySelector('#a_conc').value.trim();
      a.medidas = root.querySelector('#a_med').value.trim();
    }

    /* ---- render del paso actual dentro del diálogo ya abierto ---- */
    var dialogApi = null, mountRoot = null;
    function cardEl() { return (dialogApi && dialogApi.el) || (mountRoot && mountRoot.querySelector('.dialog-card')); }
    function stepTitle() {
      if (a.paso === STEP_HEADER) return existing ? 'Acta de inspección · Datos generales' : 'Nueva acta · Datos generales';
      if (a.paso === STEP_SUMMARY) return 'Acta de inspección · Resumen';
      return 'Sección ' + a.paso + ' de ' + a.checklist.length;
    }
    function bodyForStep() {
      var main = a.paso === STEP_HEADER ? headerStepHtml() : a.paso === STEP_SUMMARY ? summaryStepHtml() : '<div id="a_section">' + sectionStepHtml(a.paso - 1) + '</div>';
      return '<div class="acta-pag">' + wizardProgressHtml() + '<section class="box acta-main">' + main + '</section></div>';
    }
    function footerForStep() {
      var back = (a.paso > STEP_HEADER ? '<button class="btn btn-ghost" id="a_back">Anterior</button>' : '<button class="btn btn-ghost" data-close>Cerrar (queda guardado)</button>');
      var next = a.paso < STEP_SUMMARY
        ? '<button class="btn btn-primary" id="a_next">' + (a.paso === STEP_HEADER ? 'Comenzar checklist' : 'Siguiente sección') + '</button>'
        : '<button class="btn btn-ghost" id="a_print">' + icon('print', 16) + 'Imprimir</button><button class="btn btn-primary" id="a_finish">Guardar y cerrar</button>';
      return '<span class="guardado">Se guarda solo al responder</span>' + back + next;
    }

    function renderStep() {
      dialogApi.el.querySelector('.dialog-title').textContent = stepTitle();
      dialogApi.el.querySelector('.dialog-body').innerHTML = bodyForStep();
      dialogApi.el.querySelector('.dialog-foot').innerHTML = footerForStep();
      wireStep();
      dialogApi.el.querySelector('.dialog-body').scrollTop = 0;
    }

    function goToStep(n, root) {
      // recolecta lo que se ve en pantalla antes de cambiar de paso, para no perder nada
      if (a.paso === STEP_HEADER) collectHeader(root);
      else if (a.paso === STEP_SUMMARY) collectSummary(root);
      a.paso = Math.max(STEP_HEADER, Math.min(STEP_SUMMARY, n));
      computeHallazgos();
      persist().then(renderStep);
    }

    function wireStep() {
      var root = cardEl();
      var backBtn = root.querySelector('#a_back'); if (backBtn) backBtn.onclick = function () { goToStep(a.paso - 1, root); };
      var nextBtn = root.querySelector('#a_next'); if (nextBtn) nextBtn.onclick = function () { goToStep(a.paso + 1, root); };
      var finishBtn = root.querySelector('#a_finish');
      if (finishBtn) finishBtn.onclick = function () { collectSummary(root); computeHallazgos(); persist().then(function () { dialogApi.close(); UI.note('Acta guardada'); }); };
      var printBtn = root.querySelector('#a_print');
      if (printBtn) printBtn.onclick = function () { collectSummary(root); computeHallazgos(); persist().then(function () { actas.actaInspeccion(store.dg(), a); }); };

      function wireDots() {
        root.querySelectorAll('[data-goto-step]').forEach(function (btn) {
          btn.onclick = function () { goToStep(+btn.dataset.gotoStep, root); };
        });
      }

      var section = root.querySelector('#a_section');
      if (section) {
        section.addEventListener('click', function (e) {
          var b = e.target.closest('.chk-opt'); if (!b) return;
          var key = b.closest('[data-key]').dataset.key, v = b.dataset.v;
          var cur = (a.respuestas[key] || {}).v;
          if (cur === v) { delete a.respuestas[key]; } else { a.respuestas[key] = Object.assign(a.respuestas[key] || {}, { v: v }); }
          persist();
          section.innerHTML = sectionStepHtml(a.paso - 1);
          var dots = root.querySelector('.secs-box');
          if (dots) { dots.outerHTML = wizardProgressHtml(); wireDots(); }
        });
        section.addEventListener('input', function (e) {
          var t = e.target; if (!t.classList.contains('chk-obs')) return;
          var key = t.dataset.obskey;
          if (a.respuestas[key]) { a.respuestas[key].obs = t.value; persist(); }
        });
      }
      wireDots();
    }

    dialogApi = UI.dialog({
      title: stepTitle(), pagina: true,
      body: bodyForStep(),
      footer: footerForStep(),
      onMount: function (root) { mountRoot = root; wireStep(); },
      onClose: function () { if (isNew && totalDone() === 0 && a.paso === STEP_HEADER) store.remove('actas', a.id).catch(function () {}); }
    });
    // guarda el acta apenas se crea (paso 0), así "cerrar y volver después" ya tiene algo para retomar
    if (isNew) persist();
  }

  /* ===================================================================== *
   *  DROGUERÍAS + criterios
   * ===================================================================== */
  /* El logo va como data URI dentro de la droguería: viaja con ella a otros
     dispositivos y se imprime sin conexión, que es cuando hace falta. */
  function leerLogo(arch) {
    if (!arch) return Promise.resolve(null);
    return new Promise(function (res, rej) {
      var rd = new FileReader();
      rd.onload = function () { res(String(rd.result)); };
      rd.onerror = function () { rej(rd.error); };
      rd.readAsDataURL(arch);
    });
  }

  function dgForm(existing) {
    var e = existing || { nombre: '', ruc: '', direccion: '', dt: '', criterios: D.CRITERIOS_DEFAULT.slice() };
    var m = UI.dialog({
      title: existing ? 'Editar droguería' : 'Nueva droguería',
      body:
        '<div class="field" id="wrap_en"><label for="e_nom">Razón social</label><input class="inp" id="e_nom" value="' + esc(e.nombre) + '"><div class="err">Ingresa la razón social.</div></div>' +
        '<div class="grid-2"><div class="field"><label for="e_ruc">RUC</label><input class="inp mono" id="e_ruc" value="' + esc(e.ruc) + '" maxlength="11"></div>' +
        '<div class="field"><label for="e_dt">Director técnico</label><input class="inp" id="e_dt" value="' + esc(e.dt || '') + '"></div></div>' +
        '<div class="grid-2"><div class="field"><label for="e_dtc">Cargo del D.T. (sello)</label><input class="inp" id="e_dtc" value="' + esc(e.dtCargo || '') + '" placeholder="D.T QUIMICO FARMACEUTICO"></div>' +
        '<div class="field"><label for="e_dtn">Colegiatura (sello)</label><input class="inp mono" id="e_dtn" value="' + esc(e.dtColegiatura || '') + '" placeholder="CQFP 29902"></div></div>' +
        '<div class="field"><label for="e_dir">Dirección</label><input class="inp" id="e_dir" value="' + esc(e.direccion || '') + '"></div>' +
        '<div class="grid-2"><div class="field"><label for="e_tel">Teléfono</label><input class="inp" id="e_tel" value="' + esc(e.telefono || '') + '"></div>' +
        '<div class="field"><label for="e_mail">Correo</label><input class="inp" id="e_mail" value="' + esc(e.email || '') + '"></div></div>' +
        '<div class="field"><label for="e_web">Web</label><input class="inp" id="e_web" value="' + esc(e.web || '') + '"><div class="hint">Dirección, teléfono, correo y web salen en el pie de página del expediente de retiro.</div></div>' +
        '<div class="field"><label for="e_logo">Logo del membrete</label><input class="inp" id="e_logo" type="file" accept="image/png,image/jpeg,image/svg+xml">' +
          '<div class="hint">' + (e.logo ? 'Ya hay un logo cargado. ' : '') +
          'Sale arriba en las actas y en el expediente de retiro. PNG, JPG o SVG de menos de 300 KB.</div></div>',
      footer: (existing ? '<button class="btn btn-danger" id="e_del" style="margin-right:auto">Eliminar</button>' : '') +
        '<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="e_save">Guardar</button>',
      onMount: function (root) {
        root.querySelector('#e_save').onclick = function () {
          var nom = root.querySelector('#e_nom').value.trim();
          if (!nom) { root.querySelector('#wrap_en').classList.add('invalid'); return; }
          var init = existing && existing.init && existing.nombre === nom ? existing.init : nom.split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
          var obj = Object.assign({}, existing || { criterios: D.CRITERIOS_DEFAULT.slice() }, {
            id: existing ? existing.id : D.nextId(), nombre: nom,
            ruc: root.querySelector('#e_ruc').value.trim(), dt: root.querySelector('#e_dt').value.trim(),
            direccion: root.querySelector('#e_dir').value.trim(), init: init,
            dtCargo: root.querySelector('#e_dtc').value.trim(), dtColegiatura: root.querySelector('#e_dtn').value.trim(),
            telefono: root.querySelector('#e_tel').value.trim(), email: root.querySelector('#e_mail').value.trim(),
            web: root.querySelector('#e_web').value.trim()
          });
          var arch = root.querySelector('#e_logo').files[0];
          if (arch && arch.size >= 300 * 1024) { UI.note('El logo debe pesar menos de 300 KB.'); return; }
          leerLogo(arch).then(function (logo) {
            if (logo) obj.logo = logo;
            return store.save('droguerias', obj);
          }).then(function () {
            if (!existing) store.setDg(obj.id);
            /* Lo siguiente a crear una droguería es escanear la carpeta BPA de su cliente: va en el aviso. */
            m.close(); store.renderChrome();
            if (existing) UI.note('Droguería actualizada');
            else UI.note('Droguería creada', { actionLabel: 'Escanear documentos', onAction: global.BPAPLUS.app.driveImport, duration: 10000 });
          }).catch(function () { UI.note('No se pudo leer el logo.'); });
        };
        var del = root.querySelector('#e_del');
        if (del) del.onclick = function () {
          m.close();
          UI.confirm({ title: 'Eliminar droguería', message: 'Se eliminará la droguería y todos sus documentos, capacitaciones e inspecciones. Esta acción no se puede deshacer.', okLabel: 'Eliminar', danger: true })
            .then(function (ok) { if (ok) store.deleteDg(existing.id); });
        };
      }
    });
  }

  function dgSwitcher(anchor) {
    var list = store.data.droguerias;
    UI.actionsheet(list.map(function (e) {
      return { label: e.nombre + (e.id === store.dg().id ? '  ✓' : ''), icon: 'building', onClick: function () { store.setDg(e.id); } };
    }).concat([
      { sep: true },
      { label: 'Nueva droguería…', icon: 'plus', onClick: function () { dgForm(null); } },
      { label: 'Información del almacén…', icon: 'building', onClick: function () { store.go('informacion-almacen'); } },
      { label: 'Editar droguería actual…', icon: 'edit', onClick: function () { dgForm(store.dg()); } },
      { label: 'Criterios de clasificación y siglas…', icon: 'settings', onClick: function () { criteriosForm(); } },
      { label: 'Eliminar droguería actual…', icon: 'trash', danger: true, onClick: function () {
        var e = store.dg();
        UI.confirm({ title: 'Eliminar droguería', message: 'Se eliminará «' + e.nombre + '» con todos sus documentos, capacitaciones, autoinspecciones y retiros. No se puede deshacer.', okLabel: 'Eliminar', danger: true })
          .then(function (ok) { if (ok) store.deleteDg(e.id); });
      } }
    ]), anchor || document.getElementById('dgSwitch'));
  }

  function criteriosForm() {
    var e = store.dg();
    var crit = (e.criterios || D.CRITERIOS_DEFAULT).slice();
    var siglas = e.siglas || {}, base = global.BPAPLUS.drive.SIGLAS_BASE;
    function rowsHtml() {
      return crit.map(function (c) { return '<div class="mini-row"><input class="inp crit-inp" value="' + esc(c) + '"><button class="icon-btn" type="button" data-delc aria-label="Quitar">' + icon('x', 16) + '</button></div>'; }).join('');
    }
    function siglasHtml() {
      return Object.keys(siglas).sort().map(function (sg) {
        var k = siglas[sg].k;
        return '<div class="mini-row sig-row" data-sigla="' + esc(sg) + '"><b class="mono" style="min-width:52px">' + esc(sg) + '</b>' +
          '<input class="inp sig-s" value="' + esc(siglas[sg].s) + '" aria-label="Significado de ' + esc(sg) + '">' +
          '<select class="inp sig-k" style="flex:none;width:auto" aria-label="Qué nombra ' + esc(sg) + '"><option value="tipo"' + (k === 'tipo' ? ' selected' : '') + '>Categoría</option><option value="area"' + (k === 'area' ? ' selected' : '') + '>Área</option></select>' +
          '<button class="icon-btn" type="button" data-delc aria-label="Quitar">' + icon('x', 16) + '</button></div>';
      }).join('') || '<div class="row-empty">Ninguna todavía: se agregan al escanear documentos con siglas que la app no conoce.</div>';
    }
    var m = UI.dialog({
      title: 'Criterios de clasificación',
      body: '<p class="dialog-note">Los documentos se agrupan automáticamente en estas categorías según su código o nombre.</p>' +
        '<div id="critList">' + rowsHtml() + '</div>' +
        '<button class="btn btn-ghost btn-sm" id="critAdd" type="button" style="margin-top:6px">' + icon('plus', 14) + 'Agregar criterio</button>' +
        '<div class="section-title">Siglas de los códigos</div>' +
        '<p class="dialog-note">Ya incluidas: ' + esc(Object.keys(base).filter(function (sg) { return !siglas[sg] && D.normTxt(base[sg].s) !== D.normTxt(sg); }).map(function (sg) { return sg + ' ' + base[sg].s; }).join(' · ')) + '.</p>' +
        '<div id="sigList">' + siglasHtml() + '</div>',
      footer: '<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="critSave">Guardar</button>',
      onMount: function (root) {
        var list = root.querySelector('#critList');
        root.querySelector('#critAdd').onclick = function () { var d = document.createElement('div'); d.innerHTML = '<div class="mini-row"><input class="inp crit-inp" value=""><button class="icon-btn" type="button" data-delc aria-label="Quitar">' + icon('x', 16) + '</button></div>'; list.appendChild(d.firstChild); };
        root.addEventListener('click', function (ev) { var b = ev.target.closest('[data-delc]'); if (b) b.closest('.mini-row').remove(); });
        root.querySelector('#critSave').onclick = function () {
          var vals = Array.prototype.map.call(list.querySelectorAll('.crit-inp'), function (x) { return x.value.trim(); }).filter(Boolean);
          var sig = {};
          Array.prototype.forEach.call(root.querySelectorAll('.sig-row'), function (r) {
            var s = r.querySelector('.sig-s').value.trim();
            if (s) sig[r.dataset.sigla] = { s: s.slice(0, 60), k: r.querySelector('.sig-k').value };
          });
          store.save('droguerias', Object.assign({}, e, { criterios: vals.length ? vals : D.CRITERIOS_DEFAULT.slice(), siglas: sig })).then(function () { m.close(); UI.note('Criterios actualizados'); });
        };
      }
    });
  }

  /* ===================================================================== *
   *  Registro + despacho de vistas
   * ===================================================================== */
  var RENDERERS = {
    dashboard: vDashboard, documentos: vDocumentos, 'documentos-inspeccion': vDocumentosInspeccion, 'informacion-almacen': vInformacionAlmacen, capacitaciones: vCapacitaciones,
    autoinspecciones: vAutoinspecciones, retiros: function () { return global.BPAPLUS.retiro.view(); },
    calendario: function () { return global.BPAPLUS.calendario.view(); }
  };
  function render(view) { return (RENDERERS[view] || vDashboard)(); }

  /* Formatos propios de la droguería: viven en la droguería, así que guardarlos
     es guardar la droguería. Mismo panel desde Capacitaciones y Autoinspecciones. */
  function formatosPanel(modulo) {
    global.BPAPLUS.formatos.manage(store.dg(), modulo, function (dgNext) {
      return store.save('droguerias', dgNext);
    });
  }

  function formatoEvaluacionPanel(cap) {
    var holder = { id: cap.id, nombre: cap.tema, formatos: cap.formatoEvaluacion ? [cap.formatoEvaluacion] : [] };
    global.BPAPLUS.formatos.manage(holder, 'evaluaciones', function (next) {
      cap.formatoEvaluacion = global.BPAPLUS.formatos.para(next, 'evaluaciones');
      return store.save('capacitaciones', Object.assign({}, cap));
    }, { nombre: cap.tema });
  }

  function archivoAutoinspeccion(i) {
    var m = UI.dialog({
      title: 'Agregar archivo a la autoinspección',
      body: '<div class="field" id="wrap_ai_title"><label for="ai_title">Título del archivo</label><input class="inp" id="ai_title" placeholder="Ej. Evidencia fotográfica"><div class="err">Ingresa un título.</div></div>',
      footer: '<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="ai_continue">Continuar</button>',
      onMount: function (root) {
        var input = root.querySelector('#ai_title'); input.focus();
        root.querySelector('#ai_continue').onclick = function () {
          var title = input.value.trim(); if (!title) { root.querySelector('#wrap_ai_title').classList.add('invalid'); return; }
          var doc = { id: D.nextId(), e: store.dg().id, inspeccionId: i.id, tipoInspeccion: 'autoinspeccion-' + i.id + '-' + D.nextId(), nombre: title, codigo: 'INS-ADJ-' + String(Date.now()).slice(-6), tipo: 'Otro', version: 1 };
          m.close(); cargarInspeccion(doc);
        };
      }
    });
  }

  function bind(container) {
    container.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-cal]') && global.BPAPLUS.calendario.click(e)) return;
      var goto = t.closest('[data-goto]'); if (goto) return store.go(goto.dataset.goto);
      var act = t.closest('[data-action]');
      if (act) {
        var a = act.dataset.action;
        if (a === 'nuevo-doc') return docForm(null);
        if (a === 'criterios') return criteriosForm();
        if (a === 'escanear') return global.BPAPLUS.app.driveImport();
        if (a === 'descartar-almacen') { store.render(); return UI.note('Cambios descartados'); }
        if (a === 'nueva-cap') return capForm(null);
        if (a === 'programar-insp') return inspForm(null);
        if (a === 'nueva-acta') return actaForm(null);
        if (a === 'nuevo-retiro') return global.BPAPLUS.retiro.form(null);
        if (a === 'cargar-retiro') return global.BPAPLUS.retiro.cargarForm(null);
        if (a === 'cron-cap') return store.importCronograma('capacitaciones');
        if (a === 'cron-insp') return store.importCronograma('inspecciones');
        if (a === 'fmt-cap') return formatosPanel('capacitaciones');
        if (a === 'fmt-insp') return formatosPanel('inspecciones');
        if (a === 'abrir-subprog') return global.open('autoinspecciones/index.html', '_blank');
        if (a === 'formato-acta') return formatoActaDescarga();
        if (a === 'cargar-acta') return cargarActaLlenada();
        if (a === 'export') return store.exportData();
        if (a === 'alertas') return global.BPAPLUS.alerts.open();
        return;
      }
      var ti = t.closest('[data-tabinsp]'); if (ti) { store.state.tabInsp = ti.dataset.tabinsp; return store.render(); }
      var fd = t.closest('[data-fdoc]'); if (fd) { store.state.filtDoc = fd.dataset.fdoc; return store.render(); }
      var fc = t.closest('[data-fcap]'); if (fc) { store.state.filtCap = fc.dataset.fcap; return store.render(); }
      var fi = t.closest('[data-finsp]'); if (fi) { store.state.filtInsp = fi.dataset.finsp; return store.render(); }
      var done = t.closest('[data-capdone]');
      if (done) { e.stopPropagation();
        var c = store.find('capacitaciones', done.dataset.capdone);
        var to = done.dataset.to;
        store.save('capacitaciones', Object.assign({}, c, { est: to })).then(function () { UI.note(to === 'realizada' ? 'Marcada como realizada' : 'Marcada como pendiente'); UI.haptic(); });
        return;
      }
      var ca = t.closest('[data-capacta]');
      if (ca) { e.stopPropagation(); actas.actaAsistencia(store.dg(), store.find('capacitaciones', ca.dataset.capacta)); return; }
      var rp = t.closest('[data-retiro-print]');
      if (rp) { e.stopPropagation(); return global.BPAPLUS.retiro.imprimirTodo(store.dg(), store.find('retiros', rp.dataset.retiroPrint)); }
      var rr = t.closest('[data-retiro]'); if (rr) return global.BPAPLUS.retiro.panel(store.find('retiros', rr.dataset.retiro));
      var dr = t.closest('[data-doc]'); if (dr) return abrirDoc(store.find('documentos', dr.dataset.doc));
      var io = t.closest('[data-ins-other]'); if (io) return otroDocumentoInspeccion(io.dataset.insOther);
      var iu = t.closest('[data-ins-upload]'); if (iu) return documentoInspeccion(iu.dataset.insUpload);
      var idl = t.closest('[data-ins-preview]'); if (idl) return previewInspeccion(store.find('documentosInspeccion', idl.dataset.insPreview), +idl.dataset.i);
      var ide = t.closest('[data-ins-delete]'); if (ide) return quitarArchivoInspeccion(store.find('documentosInspeccion', ide.dataset.insDelete), +ide.dataset.i);
      var iz = t.closest('[data-ins-zip]'); if (iz) return descargarInspeccionZip(iz);
      var tz = t.closest('[data-todo-zip]'); if (tz) return descargarTodoZip(tz);
      var cr = t.closest('[data-cap]'); if (cr) return capPanel(store.find('capacitaciones', cr.dataset.cap));
      var ir = t.closest('[data-insp]'); if (ir) return inspPanel(store.find('inspecciones', ir.dataset.insp));
      var ar = t.closest('[data-acta]'); if (ar) return actaForm(store.find('actas', ar.dataset.acta));
    });
    container.addEventListener('input', function (e) {
      if (e.target.id === 'qDoc') { store.state.qDoc = e.target.value; store.renderInto(); }
    });
    // Las filas que abren un registro son foco de teclado: Enter o espacio las abren como un clic.
    container.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"][tabindex]')) { e.preventDefault(); e.target.click(); }
    });
    container.addEventListener('submit', function (e) {
      if (e.target.id === 'infoAlmacenForm') { e.preventDefault(); guardarInformacionAlmacen(e.target); }
    });
  }

  global.BPAPLUS = global.BPAPLUS || {};
  global.BPAPLUS.views = {
    setStore: function (s) { store = s; }, render: render, bind: bind,
    open: { docForm: docForm, capForm: capForm, inspForm: inspForm, actaForm: actaForm, dgSwitcher: dgSwitcher, dgForm: dgForm,
      formatoActa: formatoActaDescarga, cargarActa: cargarActaLlenada, documentoInspeccion: documentoInspeccion },
    panels: { docPanel: abrirDoc, capPanel: capPanel, inspPanel: inspPanel }
  };
})(window);
