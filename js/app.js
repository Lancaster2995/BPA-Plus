/* ==========================================================================
   BPA-Plus — app.js
   Núcleo: estado en memoria + persistencia (store), enrutado por hash,
   chrome (barra lateral, barra superior, barra inferior), tema claro/oscuro,
   buscador de comandos, respaldo (exportar/importar) y arranque.
   ========================================================================== */
(function (global) {
  'use strict';
  var D = global.BPAPLUS.domain, DB = global.BPAPLUS.db, UI = global.BPAPLUS.ui, V = global.BPAPLUS.views;

  /* Las siete secciones, en el orden del boceto (specs/003-reescritura-rust/boceto.html). `movil`:
     van en la barra inferior del celular; las demás, en la hoja «Más». */
  var NAV = [
    { view: 'dashboard', label: 'Panorama', icon: 'pan', movil: true },
    { view: 'documentos', label: 'Documentos', icon: 'doc', movil: true },
    { view: 'calendario', label: 'Calendario', icon: 'calendar', movil: true },
    { view: 'documentos-inspeccion', label: 'Documentos de inspección', icon: 'carp' },
    { view: 'informacion-almacen', label: 'Información del almacén', icon: 'alm' },
    { view: 'capacitaciones', label: 'Capacitaciones', corto: 'Capacit.', icon: 'gente', movil: true },
    { view: 'autoinspecciones', label: 'Autoinspecciones', corto: 'Autoinsp.', icon: 'ins' },
    { view: 'retiros', label: 'Retiro de mercado', icon: 'ret' }
  ];

  /* ------------------------------ Store ------------------------------ */
  var store = {
    state: { dg: '', view: 'dashboard', qDoc: '', filtDoc: 'todos', filtCap: 'todos', filtInsp: 'todos' },
    data: { droguerias: [], documentos: [], documentosInspeccion: [], capacitaciones: [], inspecciones: [], actas: [], retiros: [], calendario: [], calendarioMarcas: [] },

    load: function (cached) {
      var kinds = Object.keys(store.data);
      return Promise.all(kinds.map(function (k) { return DB.getAll(k, cached); }).concat(DB.getMeta('dgActiva', '', cached))).then(function (r) {
        kinds.forEach(function (k, i) { store.data[k] = r[i]; });
        store.state.dg = r[kinds.length] || (r[0][0] && r[0][0].id) || '';
      });
    },

    dg: function () {
      return store.data.droguerias.filter(function (e) { return e.id === store.state.dg; })[0] ||
        store.data.droguerias[0] || { id: '', nombre: '—', ruc: '', init: '?', criterios: D.CRITERIOS_DEFAULT.slice() };
    },
    byDg: function (kind) {
      var id = store.dg().id;
      return store.data[kind].filter(function (x) { return x.e === id; });
    },
    find: function (kind, id) { return store.data[kind].filter(function (x) { return x.id === id; })[0]; },

    save: function (kind, obj) {
      return DB.put(kind, obj).then(function () {
        var arr = store.data[kind], i = arr.findIndex(function (x) { return x.id === obj.id; });
        if (i >= 0) arr[i] = obj; else arr.push(obj);
        store.render(); store.renderChrome();
      }).catch(function (err) {
        UI.note('No se pudo guardar: ' + (err && err.message || err));
        throw err;
      });
    },
    remove: function (kind, id) {
      return DB.del(kind, id).then(function () {
        store.data[kind] = store.data[kind].filter(function (x) { return x.id !== id; });
        store.render(); store.renderChrome();
      }).catch(function (err) {
        UI.note('No se pudo eliminar: ' + (err && err.message || err));
        throw err;
      });
    },
    removeWithUndo: function (kind, obj, msg) {
      store.remove(kind, obj.id).then(function () {
        UI.note(msg, { actionLabel: 'Deshacer', onAction: function () { store.save(kind, obj); } });
      }).catch(function () {});
    },

    setDg: function (id) {
      store.state.dg = id; DB.setMeta('dgActiva', id);
      store.state.qDoc = ''; store.state.filtDoc = 'todos'; store.state.filtCap = 'todos'; store.state.filtInsp = 'todos';
      store.render(); store.renderChrome();
    },
    deleteDg: function (id) {
      var kinds = ['documentos', 'documentosInspeccion', 'capacitaciones', 'inspecciones', 'actas', 'retiros', 'calendario', 'calendarioMarcas'];
      var ops = store.data.droguerias.filter(function (e) { return e.id === id; }).map(function (e) { return DB.del('droguerias', e.id); });
      kinds.forEach(function (k) { store.data[k].filter(function (x) { return x.e === id; }).forEach(function (x) { ops.push(DB.del(k, x.id)); }); });
      Promise.all(ops).then(function () {
        store.data.droguerias = store.data.droguerias.filter(function (e) { return e.id !== id; });
        kinds.forEach(function (k) { store.data[k] = store.data[k].filter(function (x) { return x.e !== id; }); });
        store.setDg(store.data.droguerias[0] ? store.data.droguerias[0].id : '');
        UI.note('Droguería eliminada');
      }).catch(function (err) {
        // Igual que save/remove: un borrado que falla tiene que decirlo, no quedarse callado.
        UI.note('No se pudo eliminar: ' + (err && err.message || err));
      });
    },

    go: function (view) { location.hash = '#/' + view; },

    render: function () { store.renderInto(); },
    renderInto: function () {
      var el = document.getElementById('content');
      var active = document.activeElement, wasSearch = active && active.id === 'qDoc';
      var caret = wasSearch ? active.selectionStart : null;
      el.innerHTML = V.render(store.state.view);
      store.editando = false;
      /* Fuera del Panorama, cada vista lleva arriba del título un atajo de vuelta al panel principal. */
      var head = store.state.view !== 'dashboard' && el.querySelector('.view-header > div');
      if (head) head.insertAdjacentHTML('afterbegin', '<a class="back-link" href="#/dashboard">' + UI.icon('left', 16) + 'Panel principal</a>');
      if (wasSearch) { var s = document.getElementById('qDoc'); if (s) { s.focus(); try { s.setSelectionRange(caret, caret); } catch (e) {} } }
    },
    renderChrome: renderChrome,
    exportData: exportData,
    importCronograma: importCronograma
  };

  /* ------------------------------ Chrome ------------------------------ */
  /* Como el boceto: en escritorio, barra lateral con marca, droguería, secciones y pie; en el
     celular (≤760 px), barra superior con la droguería y las alertas, barra inferior con cuatro
     secciones y «Más» (hoja con las otras tres y las acciones del pie). */
  function renderChrome() {
    var dg = store.dg(), v = store.state.view;
    var alertN = global.BPAPLUS.alerts ? global.BPAPLUS.alerts.count() : 0;
    var esc = UI.esc, ico = function (n) { return UI.icon(n, 18); };
    var offline = global.BPAPLUS.cloud && !navigator.onLine;
    var enviando = !offline && global.BPAPLUS.cloud && global.BPAPLUS.cloud.pendientes() > 0;
    var syncTxt = !global.BPAPLUS.cloud ? 'Guardado en este equipo' : offline ? 'Sin conexión · se envía al volver' : enviando ? 'Enviando cambios…' : 'Sincronizado';
    function item(n) {
      return '<button class="nav-item" data-nav="' + n.view + '"' + (v === n.view ? ' aria-current="page"' : '') + '>' + ico(n.icon) + '<span>' + n.label + '</span></button>';
    }
    var drog = '<span class="drog-t"><small>Droguería</small><b>' + esc(dg.nombre) + '</b></span><span class="ws-dg">' + esc(dg.init || '?') + '</span>' + ico('chevron');

    var side = document.getElementById('sidebar');
    if (side) side.innerHTML =
      '<div class="marca"><img class="logo" src="icons/icon-192.png?v=6" alt=""><span>BPA <b>Plus</b></span></div>' +
      '<button class="drog" id="dgSwitch" aria-haspopup="menu" aria-label="Droguería: ' + esc(dg.nombre) + ' · cambiar">' + drog + '</button>' +
      '<nav class="nav" aria-label="Secciones">' + NAV.map(item).join('') + '</nav>' +
      '<div class="pie">' +
        '<button id="cronBtn">' + ico('sub') + 'Importar cronograma</button>' +
        '<button id="respBtn" aria-haspopup="menu">' + ico('baj') + 'Respaldo</button>' +
        '<button id="alertBell">' + ico('bell') + 'Alertas' + (alertN ? '<span class="cuenta">' + alertN + '</span>' : '') + '</button>' +
        '<button id="themeBtn">' + ico(isDark() ? 'sun' : 'moon') + (isDark() ? 'Tema claro' : 'Tema oscuro') + '</button>' +
        '<button id="salirBtn">' + ico('sal') + 'Cerrar sesión</button>' +
        '<button class="sync' + (offline || enviando ? ' off' : '') + '" id="accountBtn" aria-haspopup="menu" title="Mi cuenta"><i></i>' + syncTxt + '</button>' +
      '</div>';

    var top = document.getElementById('topbar');
    if (top) top.innerHTML =
      '<span class="marca"><img class="logo" src="icons/icon-192.png?v=6" alt=""></span>' +
      '<button class="drog" id="dgSwitchM" aria-haspopup="menu" aria-label="Droguería: ' + esc(dg.nombre) + ' · cambiar"><span class="drog-t"><b>' + esc(dg.nombre) + '</b></span>' + ico('chevron') + '</button>' +
      '<button class="icon-btn" id="alertBellM" aria-label="Alertas' + (alertN ? ' (' + alertN + ')' : '') + '">' + UI.icon('bell', 20) + (alertN ? '<span class="bell-badge">' + alertN + '</span>' : '') + '</button>';

    var enMas = !NAV.filter(function (n) { return n.view === v; })[0].movil;
    var bot = document.getElementById('navMovil');
    if (bot) bot.innerHTML = NAV.filter(function (n) { return n.movil; }).map(function (n) {
      return '<button data-nav="' + n.view + '"' + (v === n.view ? ' aria-current="page"' : '') + '>' + ico(n.icon) + (n.corto || n.label) + '</button>';
    }).join('') + '<button id="masBtn"' + (enMas ? ' aria-current="page"' : '') + ' aria-haspopup="menu">' + ico('mas') + 'Más</button>';

    wireChrome();
    /* Se repinta tras cada carga y cada guardado: buen momento para pasarle al Worker los
       vencimientos (js/avisos.js), así lo renovado acá deja de avisar en el teléfono. */
    if (global.BPAPLUS.avisos) global.BPAPLUS.avisos.programar();
  }

  function on(id, fn) { var el = document.getElementById(id); if (el) el.onclick = fn; }
  function wireChrome() {
    document.querySelectorAll('[data-nav]').forEach(function (b) { b.onclick = function () { store.go(b.dataset.nav); }; });
    on('dgSwitch', function () { V.open.dgSwitcher(this); });
    on('dgSwitchM', function () { V.open.dgSwitcher(this); });
    on('alertBell', openAlerts);
    on('alertBellM', openAlerts);
    on('themeBtn', toggleTheme);
    on('cronBtn', function () { importCronograma(); });
    on('respBtn', function () { UI.actionsheet(respaldoOptions(), this); });
    on('salirBtn', logout);
    on('accountBtn', function () { UI.actionsheet(accountOptions(), this); });
    /* «Más» del celular: las otras secciones y lo que en escritorio está al pie. */
    on('masBtn', function () {
      UI.actionsheet(NAV.filter(function (n) { return !n.movil; }).map(function (n) {
        return { label: n.label, icon: n.icon, onClick: function () { store.go(n.view); } };
      }).concat({ sep: true },
        { label: 'Importar cronograma', icon: 'sub', onClick: function () { importCronograma(); } },
        { label: 'Respaldo', icon: 'baj', onClick: function () { UI.actionsheet(respaldoOptions()); } },
        { label: isDark() ? 'Tema claro' : 'Tema oscuro', icon: isDark() ? 'sun' : 'moon', onClick: toggleTheme },
        { label: 'Mi cuenta', icon: 'user', onClick: function () { UI.actionsheet(accountOptions()); } },
        { label: 'Cerrar sesión', icon: 'sal', danger: true, onClick: logout }));
    });
  }

  function openAlerts() { global.BPAPLUS.alerts.open(); }
  function logout() {
    var Auth = global.BPAPLUS.auth;
    if (Auth) Auth.signOut().then(function () { location.reload(); }); else location.reload();
  }
  function respaldoOptions() {
    return [
      { label: 'Exportar respaldo', icon: 'baj', onClick: exportData },
      { label: 'Importar respaldo', icon: 'sub', onClick: importData }
    ];
  }
  /* Menú de cuenta (al tocar la línea de sincronización): quién eres, avisos y salir. */
  function accountOptions() {
    var Auth = global.BPAPLUS.auth, u = Auth && Auth.current();
    var A = global.BPAPLUS.avisos, opts = [];
    if (u && u.email) opts.push({ label: u.email, icon: 'user', hint: !navigator.onLine ? 'Sin conexión · se envía al volver' : global.BPAPLUS.cloud.pendientes() ? 'Enviando cambios…' : 'Sincronizado' });
    if (A && A.soportado && A.soportado()) opts.push({ label: 'Activar avisos en este equipo', icon: 'bell', onClick: function () {
      A.activar().then(function () { UI.note('Avisos activados en este equipo'); }, function (e) { UI.note('No se pudieron activar: ' + (e && e.message || e)); });
    } });
    if (global.BPAPLUS.drive && global.BPAPLUS.cloud) opts.push({ label: 'Google Drive', icon: 'doc', onClick: function () { global.BPAPLUS.drive.cuentaDrive(); } });
    if (opts.length) opts.push({ sep: true });
    opts.push({ label: 'Cerrar sesión', icon: 'sal', danger: true, onClick: logout });
    return opts;
  }

  function driveImport() {
    global.BPAPLUS.drive.importPanel(function (drafts) {
      var nuevos = 0, actualizados = 0, fallidos = 0, ultimoError = '';
      var uploads = drafts.filter(function (d) { return d._file && !d.driveFileId; });
      function saveAll() {
        var canUpload = true, done = 0;
        var progress = UI.note('Guardando 0/' + drafts.length + ' documento(s)…', { duration: 600000 });
        (uploads.length ? global.BPAPLUS.drive.prepareUpload().catch(function (err) {
          canUpload = false; ultimoError = err && err.message || String(err);
        }) : Promise.resolve()).then(function () { return Promise.all(drafts.map(function (d) {
        var existing = d.existingId ? store.find('documentos', d.existingId) : null;
        var file = d._file;
        var clean = Object.assign({}, d); delete clean.existingId;
        /* Todo lo que el escaneo usó para sí mismo va con guion bajo y no se guarda. */
        Object.keys(clean).forEach(function (k) { if (k.charAt(0) === '_') delete clean[k]; });
        var obj = existing ? Object.assign({}, existing, clean, { id: existing.id }) : Object.assign({ id: D.nextId(), e: store.dg().id, area: 'Almacén', version: 1 }, clean);
        /* `clean` ya trae la versión del escaneo: el reemplazo compara contra la de la ficha. */
        var antes = existing ? Object.assign({}, obj, { version: existing.version }) : obj;
        var unchanged = existing && existing.file && clean.modifiedTime && existing.modifiedTime === clean.modifiedTime;
        if (d.driveFileId) obj = global.BPAPLUS.drive.ponerVigente(antes, {
          driveId: d.driveFileId, name: d._fileName || d.nombre, originalName: d._fileName || d.nombre,
          size: file && file.size || 0, contentType: file && file.type || '', driveUrl: d.driveUrl
        }, obj.version);
        var needsUpload = file && !d.driveFileId && !unchanged;
        if (needsUpload && !canUpload) fallidos++;
        var ready = needsUpload && canUpload ? global.BPAPLUS.drive.storeFile(store.dg().id, antes, file, clean.role, obj.version) : Promise.resolve(obj);
        return ready.catch(function (err) {
          fallidos++; ultimoError = err && err.message || String(err); return obj;
        }).then(function (saved) { return store.save('documentos', saved); })
          .then(function () {
            if (existing) actualizados++; else nuevos++;
            progress.querySelector('span').textContent = 'Guardando ' + (++done) + '/' + drafts.length + ' documento(s)…';
          });
      })); }).then(function () { progress.remove(); UI.note(nuevos + ' nuevo(s), ' + actualizados + ' actualizado(s)' + (fallidos ? ', ' + fallidos + ' sin archivo: ' + ultimoError : '') + ' en la biblioteca', { duration: fallidos ? 10000 : 4000 }); })
          .catch(function (err) { UI.note('No se pudieron subir los archivos: ' + (err && err.message || err)); });
      }
      saveAll();
    }, store.byDg('documentos'));
  }

  /* Un solo camino para importar el cronograma; lo llaman la barra lateral y los
     botones de Capacitaciones y Autoinspecciones. kindHint dice qué es la hoja
     cuando ni su nombre ni su contenido lo aclaran. */
  function importCronograma(kindHint) {
    global.BPAPLUS.drive.cronogramaPanel(function (drafts) {
      var caps = drafts.capacitaciones || [], inspecciones = drafts.inspecciones || [];
      Promise.all(caps.map(function (c) {
        var existing = c.existingId ? store.find('capacitaciones', c.existingId) : null;
        var clean = Object.assign({}, c); delete clean.existingId;
        return store.save('capacitaciones', existing
          ? Object.assign({}, existing, clean, { id: existing.id })
          : Object.assign({ id: D.nextId(), e: store.dg().id, est: 'pendiente', capacitados: [] }, clean));
      }).concat(inspecciones.map(function (i) {
        var existing = i.existingId ? store.find('inspecciones', i.existingId) : null;
        var clean = Object.assign({}, i); delete clean.existingId;
        return store.save('inspecciones', existing
          ? Object.assign({}, existing, clean, { id: existing.id })
          : Object.assign({ id: D.nextId(), e: store.dg().id, real: null, result: '', hall: 0 }, clean));
      }))).then(function () { UI.note(caps.length + ' capacitación(es), ' + inspecciones.length + ' autoinspección(es) importadas'); });
    }, store.byDg('capacitaciones'), store.byDg('inspecciones'), kindHint);
  }

  /* ------------------------------ Tema ------------------------------ */
  var THEME_KEY = 'bpa-plus-theme-v2';
  function isDark() { return document.documentElement.classList.contains('dark'); }
  function applyTheme(t) {
    document.documentElement.classList.toggle('dark', t === 'dark');
    var meta = document.getElementById('themeColor');
    if (meta) meta.content = t === 'dark' ? '#11151C' : '#F3F6FA';
    try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
  }
  function toggleTheme() { applyTheme(isDark() ? 'light' : 'dark'); renderChrome(); }

  /* ------------------------------ Respaldo ------------------------------ */
  function exportData() {
    DB.exportAll().then(function (data) {
      UI.download('bpa-plus-respaldo-' + D.isoHoy() + '.json', data);
      UI.note('Respaldo exportado');
    });
  }

  function importData() {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
    inp.onchange = function () {
      var file = inp.files[0]; if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var data; try { data = JSON.parse(reader.result); } catch (e) { UI.note('Archivo inválido'); return; }
        if (!data || (data.app !== 'bpa-plus' && data.app !== 'bpa-beast')) { UI.note('No es un respaldo de BPA Plus'); return; }
        UI.confirm({ title: 'Importar respaldo', message: 'Se reemplazarán todos los datos actuales por los del archivo. ¿Continuar?', okLabel: 'Importar', danger: true })
          .then(function (ok) {
            if (!ok) return;
            var normalized = data;
            if (data.app === 'bpa-beast' && data.empresas) { normalized = Object.assign({}, data, { droguerias: data.empresas }); }
            DB.importAll(normalized, true).then(function () { return store.load(); }).then(function () { store.render(); store.renderChrome(); UI.note('Respaldo importado'); });
          });
      };
      reader.readAsText(file);
    };
    inp.click();
  }

  /* ------------------------------ Buscador de comandos ------------------------------ */
  var cmdEl;
  function buildCmdIndex() {
    var idx = [];
    NAV.forEach(function (n) { idx.push({ type: 'Ir a', name: n.label, run: function () { store.go(n.view); } }); });
    idx.push({ type: 'Acción', name: 'Nuevo documento', run: function () { V.open.docForm(null); } });
    idx.push({ type: 'Acción', name: 'Nueva capacitación', run: function () { V.open.capForm(null); } });
    idx.push({ type: 'Acción', name: 'Programar autoinspección', run: function () { V.open.inspForm(null); } });
    idx.push({ type: 'Acción', name: 'Nueva acta de inspección', run: function () { V.open.actaForm(null); } });
    idx.push({ type: 'Acción', name: 'Descargar formato de acta', run: function () { V.open.formatoActa(); } });
    idx.push({ type: 'Acción', name: 'Cargar acta llenada', run: function () { V.open.cargarActa(); } });
    idx.push({ type: 'Acción', name: 'Exportar respaldo', run: exportData });
    idx.push({ type: 'Acción', name: 'Importar respaldo', run: importData });
    idx.push({ type: 'Acción', name: 'Escanear documentos', run: driveImport });
    idx.push({ type: 'Acción', name: 'Importar cronograma', run: function () { importCronograma(); } });
    idx.push({ type: 'Acción', name: 'Cambiar tema claro/oscuro', run: toggleTheme });
    idx.push({ type: 'Acción', name: 'Nueva droguería', run: function () { V.open.dgForm(null); } });
    store.data.droguerias.forEach(function (e) { idx.push({ type: 'Droguería', name: e.nombre, run: function () { store.setDg(e.id); } }); });
    store.byDg('documentos').forEach(function (d) { idx.push({ type: 'Documento', name: d.codigo + ' · ' + d.nombre, run: function () { V.panels.docPanel(d); } }); });
    store.byDg('capacitaciones').forEach(function (c) { idx.push({ type: 'Capacitación', name: c.tema, run: function () { V.panels.capPanel(c); } }); });
    store.byDg('inspecciones').forEach(function (i) { idx.push({ type: 'Autoinspección', name: i.area + ' · ' + D.fLocal(i.prog), run: function () { V.panels.inspPanel(i); } }); });
    return idx;
  }

  function openCmd() {
    if (cmdEl) return;
    var index = buildCmdIndex(), sel = 0, filtered = index.slice(0, 8);
    cmdEl = document.createElement('div'); cmdEl.className = 'finder';
    var bd = document.createElement('div'); bd.className = 'scrim';
    cmdEl.innerHTML = '<div class="finder-box"><div class="finder-input">' + UI.icon('search', 20) +
      '<input type="text" id="cmdInput" placeholder="Buscar o ejecutar una acción…" autocomplete="off"></div>' +
      '<div class="finder-results" id="cmdResults"></div></div>';
    document.body.appendChild(bd); document.body.appendChild(cmdEl);

    function close() { bd.remove(); cmdEl.remove(); cmdEl = null; }
    function draw() {
      var box = document.getElementById('cmdResults');
      box.innerHTML = filtered.length ? filtered.map(function (it, i) {
        return '<div class="finder-item ' + (i === sel ? 'active' : '') + '" data-i="' + i + '"><span class="fi-type">' + UI.esc(it.type) + '</span><span class="fi-name">' + UI.esc(it.name) + '</span></div>';
      }).join('') : '<div class="finder-empty">Sin resultados</div>';
      box.querySelectorAll('.finder-item').forEach(function (el) { el.onclick = function () { var it = filtered[+el.dataset.i]; close(); it.run(); }; });
    }
    function filter(q) {
      q = D.normTxt(q);
      filtered = (q ? index.filter(function (it) { return D.normTxt(it.type + ' ' + it.name).includes(q); }) : index).slice(0, 40);
      sel = 0; draw();
    }
    var input = document.getElementById('cmdInput');
    input.addEventListener('input', function () { filter(input.value); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, filtered.length - 1); draw(); scrollSel(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); draw(); scrollSel(); }
      else if (e.key === 'Enter') { e.preventDefault(); var it = filtered[sel]; if (it) { close(); it.run(); } }
      else if (e.key === 'Escape') { close(); }
    });
    function scrollSel() { var a = document.querySelector('.finder-item.active'); if (a) a.scrollIntoView({ block: 'nearest' }); }
    bd.onclick = close;
    requestAnimationFrame(function () { bd.classList.add('show'); cmdEl.classList.add('show'); input.focus(); });
    draw();
  }

  /* ------------------------------ Router ------------------------------ */
  function route() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    /* `#/alertas` es a donde lleva un aviso push: abre el panel sobre la vista que haya. */
    if (h === 'alertas') {
      h = store.state.view;
      history.replaceState(null, '', '#/' + h);
      setTimeout(openAlerts, 0);
    }
    var view = NAV.filter(function (n) { return n.view === h; })[0] ? h : 'dashboard';
    store.state.view = view;
    /* Fundido nativo entre secciones (View Transitions); sin soporte, cambio directo. Si se
       salta (pestaña oculta, otro clic antes de terminar) el cambio se aplica igual y `ready`
       se rechaza: no es un error. */
    if (document.startViewTransition) document.startViewTransition(paint).ready.catch(function () {}); else paint();
  }
  function paint() { store.render(); store.renderChrome(); window.scrollTo(0, 0); }

  /* ------------------------------ Arranque ------------------------------ */
  function boot() {
    var saved; try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
    applyTheme(saved || 'light');

    var Auth = global.BPAPLUS.auth;
    function start() {
      V.setStore(store);
      if (global.BPAPLUS.alerts) global.BPAPLUS.alerts.setStore(store, V);
      V.bind(document.getElementById('content'));

      document.addEventListener('keydown', function (e) {
        if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openCmd(); }
      });
      window.addEventListener('hashchange', route);
      // Aviso push tocado con la web ya abierta (sw.js): abrir las alertas sin recargar.
      if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', function (e) {
        if (e.data && e.data.ir === '#/alertas') openAlerts();
        else if (e.data && e.data.ir) location.hash = e.data.ir;
      });
      window.addEventListener('online', renderChrome);
      window.addEventListener('offline', renderChrome);
      window.addEventListener('bpa-envio', renderChrome);
      /* Otra pestaña u otro equipo pudo cambiar algo: al volver a esta, se relee el servidor. Sin
         esto la pantalla se quedaba con lo de la carga y guardar ese formulario viejo pisaba el
         cambio. Un formulario a medio escribir no se repinta (ver refresh). */
      document.getElementById('content').addEventListener('input', function (e) { if (e.target.closest('form')) store.editando = true; });
      document.addEventListener('visibilitychange', alVolver);
      window.addEventListener('focus', alVolver);
      window.addEventListener('online', alVolver);
    }
    function gate(mod) { return new Promise(function (ok) { if (mod) mod.gate(ok); else ok(); }); }

    /* Sin PIN: basta la sesión de la cuenta, que Firebase recuerda en este equipo. */
    var authed = gate(Auth);
    /* Las reglas (estados, códigos, acta) las calcula el núcleo en Rust: sin él no se pinta nada. */
    var listo = global.BPAPLUS.nucleo.cargando.then(function (ok) { if (!ok) throw new Error(global.BPAPLUS.nucleo.SIN_NUCLEO); });
    var ambos = Promise.all([authed, listo]);
    var loaded = ambos.then(loadData);
    Promise.all([loaded, ambos.then(start)]).then(function (r) {
      route();
      if (r[0]) refresh();
    }).catch(function (err) {
      var sinNucleo = err && err.message === global.BPAPLUS.nucleo.SIN_NUCLEO;
      document.getElementById('content').innerHTML = '<div class="empty"><span class="es-title">' + (sinNucleo ? 'No se pudo abrir BPA Plus' : 'No se pudieron cargar tus datos') + '</span>' +
        '<span class="es-sub">' + UI.esc(err && err.message || err) + '</span></div>';
    });
  }

  /* Primero la caché local de Firestore, que responde al instante; getDocs a secas espera al
     servidor (y sin red, a que se rinda). Sin nada en caché —equipo nuevo, otra cuenta— se va al
     servidor como siempre: ensureSeed tiene que saber de verdad si la cuenta está vacía antes de
     sembrar el ejemplo. Devuelve true si los datos salieron de la caché. */
  function loadData() {
    return store.load(true).catch(function () {}).then(function () {
      if (store.data.droguerias.length) return true;
      return DB.ensureSeed().then(function () { return store.load(); });
    });
  }
  /* Lo que trae el servidor reemplaza a la caché; solo se repinta si algo cambió. Con un
     formulario a medio escribir no se repinta (se perdería lo tecleado): se ponen al día solo
     los campos que no se tocaron, para que guardar no devuelva su valor viejo. */
  var ultimoRefresh = 0;
  function refresh() {
    ultimoRefresh = Date.now();
    var before = JSON.stringify(store.data);
    store.load().then(function () {
      if (JSON.stringify(store.data) === before) return;
      store.renderChrome();
      if (UI.refrescarPaneles()) UI.note('Llegaron cambios de otro equipo; guarda o cierra el panel para verlos.');
      if (!store.editando) return store.render();
      var tmp = document.createElement('div'); tmp.innerHTML = V.render(store.state.view);
      document.querySelectorAll('#content form [id]').forEach(function (el) {
        var nu = tmp.querySelector('#' + CSS.escape(el.id));
        if (!nu || el.tagName !== nu.tagName) return;
        if (el.tagName === 'SELECT') {
          var intacto = Array.prototype.every.call(el.options, function (o) { return o.selected === o.defaultSelected; });
          if (intacto && nu.options.length === el.options.length) Array.prototype.forEach.call(nu.options, function (o, i) { el.options[i].defaultSelected = o.defaultSelected; el.options[i].selected = o.defaultSelected; });
        } else if ('defaultValue' in el && el.value === el.defaultValue) { el.defaultValue = nu.defaultValue; el.value = nu.defaultValue; }
      });
      UI.note('Llegaron cambios de otro equipo; lo que no tocaste ya está al día.');
    }).catch(function () { /* sin red: queda lo de la caché, que Firestore sincroniza solo */ });
  }
  // ponytail: relee todo al volver (lecturas de Firestore); cada 15 s como mucho. Si pesa, onSnapshot.
  function alVolver() {
    if (document.visibilityState === 'visible' && navigator.onLine && Date.now() - ultimoRefresh > 15000) refresh();
  }

  global.BPAPLUS = global.BPAPLUS || {};
  global.BPAPLUS.store = store;
  global.BPAPLUS.app = { boot: boot, driveImport: driveImport };

  if (document.readyState !== 'loading') boot();
  else document.addEventListener('DOMContentLoaded', boot);
})(window);
