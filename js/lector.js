/* ==========================================================================
   BPA-Plus — lector.js
   Lector de documentos a pantalla completa (spec 005, boceto aprobado). Reemplaza la vista de
   Drive para .docx, .pdf, .xlsx y .pptx en la web y en el móvil (movil-app lo importa en legacy.js).
   Rust arma los bloques de cada formato y decide página, ancla, porcentaje, capítulo, búsqueda,
   marcadores y qué copias borrar (rust/src/lector.rs, pptx.rs); aquí solo se dibuja, se mide en
   qué página cae cada bloque con columnas CSS y se guarda.
   ========================================================================== */
(function (global) {
  'use strict';
  var B = global.BPAPLUS = global.BPAPLUS || {};

  var TAMS = [15, 17, 19, 22, 25];
  var LIMITE = 200 * 1024 * 1024; // copias sin conexión (data-model.md)
  var pref = { tam: 1, fuente: 'serif', interl: '1.6', tema: 'claro' };

  var ICO = {
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    lista: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    marca: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    bajar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    izq: '<path d="M15 5l-7 7 7 7"/>',
    der: '<path d="M9 5l7 7-7 7"/>',
    buscar: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    guardado: '<path d="M7 18h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.1 9.1 4.5 4.5 0 0 0 7 18z"/><path d="M9.5 13.5l2 2 3.5-3.5"/>',
    borrar: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    alerta: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
    sinred: '<path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M19 13a10 10 0 0 0-2.2-1.6M2 9.5a15 15 0 0 1 4.3-2.7M22 9.5A15 15 0 0 0 11 5.1M12 20h.01"/>'
  };
  function ico(n, extra) { return '<svg class="l-i" viewBox="0 0 24 24" aria-hidden="true"' + (extra || '') + '>' + ICO[n] + '</svg>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* Llama al núcleo; si Rust rechaza el pedido, es un error del archivo. */
  function N(f, args) {
    var r = B.nucleo.llamar(f, args, B.domain ? B.domain.isoHoy() : new Date().toISOString().slice(0, 10));
    if (r === B.nucleo.FALLA) throw new Error(B.nucleo.error);
    return r;
  }

  var MIME = {
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    pdf: 'application/pdf',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  };
  /* Formato que abre el lector, o null (el resto sigue en la vista de Drive). */
  function soporta(meta) {
    if (!meta || !meta.driveId) return null;
    var n = String(meta.name || meta.originalName || '').toLowerCase();
    for (var f in MIME) if (new RegExp('\\.' + f + '$').test(n) || meta.contentType === MIME[f]) return f;
    return null;
  }
  function fijo(fmt) { return fmt !== 'docx'; }

  /* ---------- lo guardado en la cuenta: preferencias y lectura de cada archivo ---------- */
  var LECT = {}, cargadas = 0, cargando = null;
  function cargarLecturas() {
    if (!B.db || cargando) return cargando || Promise.resolve();
    cargando = Promise.all([B.db.getAll('lectura'), B.db.getMeta('lectorPref', null)]).then(function (r) {
      LECT = {};
      r[0].forEach(function (x) { if (x && x.id) LECT[x.id] = x; });
      if (r[1]) pref = N('lectorPref', [r[1]]);
      cargadas = Date.now();
      avisarLeido();
    }).catch(function () {}).then(function () { cargando = null; });
    return cargando;
  }
  /* «Leído n %» o "" (para las listas de archivos). */
  function leido(id) {
    if (Date.now() - cargadas > 30000) cargarLecturas();
    var l = LECT[id];
    return l ? 'Leído ' + N('lectorLeido', [{ ancla: l.ancla, bloques: l.bloques }]) + ' %' : '';
  }
  /* Pone al día los «Leído n %» que ya están en pantalla (web: [data-leido]; móvil: el evento). */
  function avisarLeido() {
    if (!global.document) return;
    document.querySelectorAll('[data-leido]').forEach(function (el) { el.textContent = leido(el.dataset.leido) || 'Leer'; });
    try { global.dispatchEvent(new Event('lector:leido')); } catch (e) { /* navegador viejo */ }
  }
  function guardarLectura(rec) {
    LECT[rec.id] = rec;
    if (B.db) B.db.put('lectura', rec).catch(function (e) { if (global.console) console.warn('Lector: ' + (e && e.message || e)); });
    avisarLeido();
  }

  /* ---------- copias sin conexión: Cache API «lector» + lista en localStorage ---------- */
  function copias() { try { return JSON.parse(localStorage.getItem('lector.copias')) || []; } catch (e) { return []; } }
  function ponerCopias(l) { try { localStorage.setItem('lector.copias', JSON.stringify(l)); } catch (e) { /* sin espacio */ } }
  function disponible(id) { return copias().some(function (c) { return c.id === id; }); }
  function clave(id) { return new Request(new URL('lector-copia/' + encodeURIComponent(id), global.location.href).href); }
  function leerCopia(id) {
    if (!global.caches || !disponible(id)) return Promise.resolve(null);
    return caches.open('lector').then(function (c) { return c.match(clave(id)); })
      .then(function (r) { return r ? r.arrayBuffer() : null; })
      .then(function (buf) { if (buf) usar(id, buf.byteLength); else ponerCopias(copias().filter(function (c) { return c.id !== id; })); return buf; })
      .catch(function () { return null; });
  }
  function usar(id, bytes) {
    var l = copias().filter(function (c) { return c.id !== id; });
    l.push({ id: id, bytes: bytes, uso: new Date().toISOString() });
    var borrar = N('lectorPurgar', [{ copias: l, limite: LIMITE }]);
    ponerCopias(l.filter(function (c) { return borrar.indexOf(c.id) < 0; }));
    if (borrar.length && global.caches) caches.open('lector').then(function (c) { borrar.forEach(function (b) { c.delete(clave(b)); }); });
  }
  function guardarCopia(id, buf) {
    if (!global.caches) return;
    caches.open('lector').then(function (c) { return c.put(clave(id), new Response(buf.slice(0))); })
      .then(function () { usar(id, buf.byteLength); if (S && S.meta.driveId === id) subtitulo(); })
      .catch(function () { /* sin espacio: se lee igual, solo que no queda copia */ });
  }

  /* ---------- pantalla (una sola, se arma la primera vez) ---------- */
  var root, flujo, vista, area, estadoEl, cajaEl, posEl, capEl, rango, bAnt, bSig, titEl, subEl, bMarca, bPanel, bAa, panel, aa, velo, cuerpo, toast;
  function armar() {
    if (root) return;
    root = document.createElement('section');
    root.className = 'lector';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'lectorTit');
    root.innerHTML =
      '<header class="l-barra">' +
        '<button class="l-ib" data-l="cerrar" aria-label="Cerrar lector (Esc)" title="Cerrar (Esc)">' + ico('x') + '</button>' +
        '<div class="l-tit"><b id="lectorTit"></b><small></small></div>' +
        '<button class="l-ib" data-l="panel" aria-expanded="false" aria-label="Índice, búsqueda y marcadores" title="Índice, buscar y marcadores">' + ico('lista') + '</button>' +
        '<button class="l-ib" data-l="aa" aria-expanded="false" aria-label="Letra y fondo" title="Letra y fondo"><span class="l-aa-t">Aa</span></button>' +
        '<button class="l-ib" data-l="marca" aria-pressed="false" aria-label="Poner marcador en esta página" title="Marcador">' + ico('marca') + '</button>' +
        '<span class="l-sep"></span>' +
        '<button class="l-ib" data-l="bajar" aria-label="Descargar archivo" title="Descargar">' + ico('bajar') + '</button>' +
      '</header>' +
      '<div class="l-area">' +
        '<button class="l-borde izq" data-l="ant" aria-label="Página anterior">' + ico('izq') + '</button>' +
        '<div class="l-vista"><div class="l-flujo"></div></div>' +
        '<button class="l-borde der" data-l="sig" aria-label="Página siguiente">' + ico('der') + '</button>' +
        '<div class="l-velo"></div>' +
        '<aside class="l-panel" aria-label="Índice, buscar y marcadores"><div class="l-asa"></div>' +
          '<div class="l-pestanas" role="tablist">' +
            '<button role="tab" data-tab="indice" aria-selected="true">Índice</button>' +
            '<button role="tab" data-tab="buscar" aria-selected="false">Buscar</button>' +
            '<button role="tab" data-tab="marcas" aria-selected="false">Marcadores</button>' +
          '</div><div class="l-cuerpo"></div></aside>' +
        '<div class="l-menu-aa" role="dialog" aria-label="Letra y fondo"><div class="l-asa"></div>' +
          '<div class="l-grupo"><span>Tamaño de letra</span><div class="l-tam">' +
            '<button data-a="menos" aria-label="Letra más pequeña" style="font-size:13px">A</button><div class="l-puntos"></div>' +
            '<button data-a="mas" aria-label="Letra más grande" style="font-size:19px">A</button></div></div>' +
          '<div class="l-grupo"><span>Tipo de letra</span><div class="l-seg" data-k="fuente">' +
            '<button data-v="serif" style="font-family:\'Source Serif 4\',Georgia,serif">Con serifa</button><button data-v="sans">Sin serifa</button></div></div>' +
          '<div class="l-grupo"><span>Interlineado</span><div class="l-seg" data-k="interl">' +
            '<button data-v="1.4">Junto</button><button data-v="1.6">Normal</button><button data-v="1.85">Amplio</button></div></div>' +
          '<div class="l-grupo"><span>Fondo</span><div class="l-temas" data-k="tema">' +
            '<button data-v="claro" style="background:#fff;color:#182230">Claro</button>' +
            '<button data-v="sepia" style="background:#F6EFE0;color:#433422">Sepia</button>' +
            '<button data-v="oscuro" style="background:#11151C;color:#DCE3EB">Oscuro</button></div></div>' +
          '<p class="l-nota"></p></div>' +
        '<div class="l-estado"><div class="l-caja" role="status"></div></div>' +
      '</div>' +
      '<footer class="l-pie"><span class="l-pos"></span>' +
        '<input type="range" class="l-rango" min="1" max="1" value="1" aria-label="Ir a la página">' +
        '<span class="l-cap"></span></footer>' +
      '<div class="l-toast" role="status" aria-live="polite"></div>';
    document.body.appendChild(root);
    var q = function (s) { return root.querySelector(s); };
    flujo = q('.l-flujo'); vista = q('.l-vista'); area = q('.l-area'); estadoEl = q('.l-estado'); cajaEl = q('.l-caja');
    posEl = q('.l-pos'); capEl = q('.l-cap'); rango = q('.l-rango'); bAnt = q('[data-l="ant"]'); bSig = q('[data-l="sig"]');
    titEl = q('.l-tit b'); subEl = q('.l-tit small'); bMarca = q('[data-l="marca"]'); bPanel = q('[data-l="panel"]'); bAa = q('[data-l="aa"]');
    panel = q('.l-panel'); aa = q('.l-menu-aa'); velo = q('.l-velo'); cuerpo = q('.l-cuerpo'); toast = q('.l-toast');

    q('[data-l="cerrar"]').onclick = function () { cerrar(); };
    q('[data-l="bajar"]').onclick = bajar;
    bAnt.onclick = function () { ir(S.pag - 1); };
    bSig.onclick = function () { ir(S.pag + 1); };
    rango.oninput = function () { ir(+rango.value - 1); };
    bMarca.onclick = marcar;
    bPanel.onclick = function () { abrirMenu(panel, bPanel); };
    bAa.onclick = function () { abrirMenu(aa, bAa); };
    velo.onclick = cerrarMenus;
    root.querySelectorAll('.l-pestanas button').forEach(function (b) { b.onclick = function () { tab = b.dataset.tab; pintarPanel(true); }; });
    aa.onclick = function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.a) return cambiarPref('tam', pref.tam + (b.dataset.a === 'mas' ? 1 : -1));
      var g = b.closest('[data-k]');
      if (g) cambiarPref(g.dataset.k, b.dataset.v);
    };
    cajaEl.onclick = function (e) {
      var b = e.target.closest('[data-e]');
      if (!b) return;
      if (b.dataset.e === 'cerrar') cerrar();
      else if (b.dataset.e === 'bajar') bajar();
      else if (b.dataset.e === 'reintentar' && S) { var s = S; cerrar(true); abrir(s.meta, s.opts); }
    };
    /* en captura: con el lector abierto, las teclas no llegan a los diálogos de abajo */
    document.addEventListener('keydown', teclas, true);
    /* deslizar con el dedo o el ratón (no si hay texto seleccionado, ni en el panel, ni sobre una
       tabla que se desplaza a lo ancho) */
    var x0 = null, y0 = 0;
    area.addEventListener('pointerdown', function (e) { x0 = e.target.closest('.tabla-ancha,.l-marco,.l-panel,.l-menu-aa') ? null : e.clientX; y0 = e.clientY; });
    area.addEventListener('pointercancel', function () { x0 = null; });
    area.addEventListener('pointerup', function (e) {
      if (x0 === null || !listo()) return;
      var dx = e.clientX - x0, dy = e.clientY - y0, sel = global.getSelection && getSelection();
      x0 = null;
      if (sel && String(sel).trim()) return; // eligiendo texto, no pasando página
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) ir(S.pag + (dx < 0 ? 1 : -1));
    });
    /* al cambiar el ancho (rotar el teléfono, ventana) se vuelve a medir sin perder el párrafo */
    var tRes, ultimo = '';
    if (global.ResizeObserver) new ResizeObserver(function () {
      if (!listo()) return;
      var r = area.getBoundingClientRect(), k = Math.round(r.width) + 'x' + Math.round(r.height);
      if (k === ultimo) return;
      ultimo = k;
      clearTimeout(tRes);
      var a = anclaActual();
      tRes = setTimeout(function () { if (listo()) paginar(a); }, 120);
    }).observe(area);
  }

  function teclas(e) {
    if (!S) return;
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      if (menuAbierto()) { var b = panel.classList.contains('abierto') ? bPanel : bAa; cerrarMenus(); b.focus(); } else cerrar();
      return;
    }
    if (!listo() || e.altKey || e.ctrlKey || e.metaKey || (e.target.closest && e.target.closest('input,textarea,select,.l-panel,.l-menu-aa'))) return;
    var k = e.key, p = null;
    if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && !e.shiftKey)) p = S.pag + 1;
    else if (k === 'ArrowLeft' || k === 'PageUp' || (k === ' ' && e.shiftKey)) p = S.pag - 1;
    else if (k === 'Home') p = 0;
    else if (k === 'End') p = S.total - 1;
    if (p === null) return;
    e.preventDefault();
    ir(p);
  }

  /* ---------- abrir / cerrar ---------- */
  var S = null; // documento abierto
  function listo() { return !!(S && S.els.length && !estadoEl.classList.contains('abierto')); }

  function abrir(meta, opts) {
    var fmt = soporta(meta);
    if (!fmt) return B.drive ? B.drive.previewStored(meta) : Promise.reject(new Error('El archivo no está disponible.'));
    armar();
    if (S) cerrar(true);
    var yo = S = { meta: meta, fmt: fmt, opts: opts || {}, els: [], paginas: [], pag: 0, total: 1, urls: [], foco: document.activeElement };
    var nombre = meta.name || meta.originalName || 'Documento';
    titEl.textContent = nombre.replace(/\.(docx|pdf|xlsx|pptx)$/i, '');
    subtitulo();
    root.classList.add('abierto');
    document.documentElement.classList.add('con-lector');
    flujo.innerHTML = '';
    flujo.className = 'l-flujo';
    tab = 'indice'; busqueda = '';
    cerrarMenus();
    aplicarPref();
    root.querySelector('[data-l="cerrar"]').focus();
    estado('carga');
    var etapa = 'descarga';
    return Promise.all([traer(meta), cargarLecturas(), conDrive()])
      .then(function (r) {
        if (S !== yo) return;
        aplicarPref(); // las preferencias pueden haber llegado de la cuenta recién
        etapa = 'lectura';
        progreso(45);
        return ({ docx: leerDocx, pdf: leerPdf, xlsx: leerXlsx, pptx: leerPptx })[fmt](r[0]);
      })
      .then(function () {
        if (S !== yo) return;
        if (!S.els.length && fmt !== 'xlsx') throw new Error('vacío');
        if (fmt === 'xlsx' && !S.doc.bloques.length) throw new Error('vacío');
        S.caps = S.doc.bloques.map(function (b) { return { cap: b.cap, texto: b.texto }; });
        S.lect = LECT[meta.driveId] || { id: meta.driveId, marcas: [] };
        progreso(100);
        estado(null);
        paginar(S.lect.ancla || 0);
      })
      .catch(function (e) {
        if (S !== yo) return;
        if (global.console) console.warn('Lector: ' + (e && e.message || e));
        estado(e && e.sinRed ? 'sinred' : etapa === 'descarga' ? (navigator.onLine === false || (e && e.name === 'TypeError') ? 'sinred' : 'descarga') : 'error', e);
      });
  }

  /* El archivo: de la copia sin conexión si la hay; si no, de Drive (y queda la copia). */
  function traer(meta) {
    var id = meta.driveId;
    return leerCopia(id).then(function (buf) {
      if (buf) return buf;
      if (global.navigator && navigator.onLine === false) { var e = new Error('Sin conexión'); e.sinRed = true; throw e; }
      return conDrive().then(function () { return B.drive.downloadBinary(id); }).then(function (b) { guardarCopia(id, b); return b; });
    });
  }

  /* El móvil no carga drive.js al iniciar: lo pide al abrir el primer archivo (legacy.js). */
  function conDrive() {
    if (B.drive && B.drive.downloadBinary) return Promise.resolve();
    return L.cargarDrive ? Promise.resolve(L.cargarDrive()) : Promise.reject(new Error('No se pudo conectar con Google Drive.'));
  }

  function subtitulo() {
    if (!S) return;
    var d = disponible(S.meta.driveId);
    subEl.innerHTML = '.' + S.fmt + (d ? ' · ' + ico('guardado', ' role="img" aria-label="Disponible sin conexión"') + '<span class="l-sin-red-txt">Disponible sin conexión</span>' : '');
  }

  function cerrar(sinAviso) {
    if (!S) return;
    var s = S;
    guardarProgreso(true);
    S = null;
    clearTimeout(tGuardar);
    cerrarMenus();
    if (global.CSS && CSS.highlights) CSS.highlights.delete('lector');
    root.classList.remove('abierto');
    document.documentElement.classList.remove('con-lector');
    flujo.innerHTML = '';
    estadoEl.classList.remove('abierto');
    if (s.pdf) s.pdf.destroy();
    s.urls.forEach(function (u) { URL.revokeObjectURL(u); });
    if (!sinAviso && s.foco && s.foco.isConnected && s.foco.focus) s.foco.focus();
    if (!sinAviso && s.opts.onCerrar) s.opts.onCerrar();
  }

  function bajar() {
    if (!S) return;
    var meta = S.meta;
    conDrive().then(function () { return B.drive.downloadStored(meta); }).catch(function (e) { if (B.ui) B.ui.note(e.message || e); else aviso(e.message || String(e)); });
  }

  function estado(tipo, err) {
    estadoEl.classList.toggle('abierto', !!tipo);
    if (!tipo) return;
    posEl.textContent = ''; capEl.textContent = ''; rango.max = 1; rango.value = 1;
    bAnt.style.visibility = bSig.style.visibility = 'hidden';
    var nombre = esc(S.meta.name || S.meta.originalName || '');
    var cerrarB = '<button class="l-btn" data-e="cerrar">Cerrar</button>';
    if (tipo === 'carga') cajaEl.innerHTML = '<b>Preparando páginas…</b><div class="l-carga"><i style="width:15%"></i></div><p>' + nombre + '</p>';
    else if (tipo === 'error') cajaEl.innerHTML = ico('alerta') + '<b>No se pudo abrir el archivo</b><p>El archivo está dañado o su formato no se puede leer. Descárgalo para abrirlo con otro programa.</p>' +
      '<div class="l-botones">' + cerrarB + '<button class="l-btn pri" data-e="bajar">' + ico('bajar') + 'Descargar</button></div>';
    else if (tipo === 'descarga') cajaEl.innerHTML = ico('alerta') + '<b>No se pudo traer el archivo de Google Drive</b><p>' + esc(err && err.message || 'Revisa la conexión y vuelve a intentarlo.') + '</p>' +
      '<div class="l-botones">' + cerrarB + '<button class="l-btn pri" data-e="reintentar">Reintentar</button></div>';
    else if (tipo === 'sinred') cajaEl.innerHTML = ico('sinred') + '<b>Necesitas conexión para abrirlo la primera vez</b><p>Después de abrirlo una vez con internet, queda guardado en este dispositivo para leerlo sin conexión.</p>' +
      '<div class="l-botones">' + cerrarB + '<button class="l-btn pri" data-e="reintentar">Reintentar</button></div>';
  }
  function progreso(n) { var i = cajaEl.querySelector('.l-carga i'); if (i) i.style.width = n + '%'; }
  var tToast;
  function aviso(t) { toast.textContent = t; toast.classList.add('ver'); clearTimeout(tToast); tToast = setTimeout(function () { toast.classList.remove('ver'); }, 1800); }

  /* ---------- formatos ---------- */
  function leerDocx(buf) {
    return B.drive.loadScript(B.drive.MAMMOTH_SRC)
      .then(function () { return global.mammoth.convertToHtml({ arrayBuffer: buf }); })
      .then(function (r) {
        var d = S.doc = N('lectorDocx', [r.value]);
        flujo.classList.add('texto');
        var t = document.createElement('template'), frag = document.createDocumentFragment();
        d.bloques.forEach(function (b) {
          t.innerHTML = b.html;
          var el = t.content.firstElementChild;
          el.dataset.b = b.i;
          S.els.push(el);
          frag.appendChild(el);
        });
        flujo.appendChild(frag);
        return imagenes();
      });
  }
  /* las imágenes cambian el alto al cargar: medir después */
  function imagenes() {
    return Promise.all(Array.prototype.map.call(flujo.querySelectorAll('img'), function (img) {
      return img.decode ? img.decode().catch(function () {}) : null;
    }));
  }

  function leerPdf(buf) {
    return B.drive.pdfDoc(buf).then(function (pdf) {
      S.pdf = pdf;
      var hojas = [];
      for (var i = 1; i <= pdf.numPages; i++) hojas.push(pdf.getPage(i).then(function (page) {
        var vp = page.getViewport({ scale: 1 });
        return page.getTextContent().then(function (c) {
          return { ar: vp.width / vp.height, texto: c.items.map(function (x) { return x.str + (x.hasEOL ? '\n' : ''); }).join(' ') };
        });
      }));
      return Promise.all([Promise.all(hojas), indicePdf(pdf)]).then(function (r) {
        var d = S.doc = N('lectorPdf', [r[0].map(function (h) { return { texto: h.texto }; }), r[1]]);
        flujo.classList.add('fijo');
        d.bloques.forEach(function (b, i) {
          var h = document.createElement('div');
          h.className = 'l-hoja';
          h.dataset.b = b.i;
          h.dataset.ar = r[0][i].ar;
          h.innerHTML = '<canvas class="l-pdf" role="img" aria-label="Página ' + (i + 1) + '"></canvas>';
          S.els.push(h);
          flujo.appendChild(h);
        });
      });
    });
  }
  /* Índice propio del PDF (marcadores) como [{titulo, pagina (1…), hijos}], o null. */
  function indicePdf(pdf) {
    function pagina(dest) {
      return (typeof dest === 'string' ? pdf.getDestination(dest) : Promise.resolve(dest))
        .then(function (d) { return d && d[0] ? pdf.getPageIndex(d[0]) : -1; })
        .then(function (i) { return i + 1; }, function () { return 0; });
    }
    function lista(items) {
      return Promise.all((items || []).map(function (it) {
        return Promise.all([pagina(it.dest), lista(it.items)]).then(function (r) { return { titulo: it.title || '', pagina: r[0], hijos: r[1] }; });
      }));
    }
    return pdf.getOutline().then(function (o) { return o && o.length ? lista(o) : null; }).catch(function () { return null; });
  }
  /* Dibuja la hoja actual y sus vecinas (no todas: un PDF largo pesaría demasiado). */
  function pintarPdf() {
    if (!S || !S.pdf) return;
    var pdf = S.pdf;
    [S.pag, S.pag + 1, S.pag - 1, S.pag + 2].forEach(function (i) {
      var h = S.els[i], c = h && h.firstChild;
      if (!c || c.dataset.listo === S.medida) return;
      c.dataset.listo = S.medida;
      var w = parseFloat(c.style.width), dpr = global.devicePixelRatio || 1;
      pdf.getPage(i + 1).then(function (page) {
        if (!S || S.pdf !== pdf) return;
        var vp = page.getViewport({ scale: w / page.getViewport({ scale: 1 }).width * dpr });
        if (c._tarea) c._tarea.cancel();
        c.width = Math.round(vp.width); c.height = Math.round(vp.height);
        c._tarea = page.render({ canvasContext: c.getContext('2d'), viewport: vp });
        c._tarea.promise.catch(function () {});
      });
    });
  }

  /* Excel: SheetJS lee las hojas; las páginas de filas se arman al medir (dependen del alto). */
  function leerXlsx(buf) {
    return B.drive.loadScript(B.drive.XLSX_SRC).then(function () {
      var wb = global.XLSX.read(buf, { type: 'array' });
      var hojas = wb.SheetNames.map(function (n) {
        return { hoja: n, filas: global.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '', blankrows: false }) };
      });
      S.doc = N('lectorXlsx', [hojas]);
      flujo.classList.add('fijo', 'planillas');
    });
  }
  function armarPlanilla() {
    var porPag = Math.max(4, Math.floor((H - 30 - 8 - 36 - 18) / 35)); // título, encabezado y barra de desplazamiento
    var pags = N('lectorXlsxPaginas', [{ bloques: S.caps, filasPorPagina: porPag }]);
    var hojas = {};
    S.doc.hojas.forEach(function (h) { hojas[h.hoja] = h; });
    flujo.innerHTML = '';
    S.els = [];
    var t = document.createElement('template');
    pags.forEach(function (p) {
      var h = hojas[p.hoja] || { desde: p.desde, filas: p.hasta - p.desde + 1, encabezado: '' };
      var div = document.createElement('div');
      div.className = 'l-hoja l-planilla';
      div.innerHTML = '<div class="l-tit-hoja"><b>' + esc(p.hoja) + '</b><span>filas ' + (p.desde - h.desde + 1) + '–' + (p.hasta - h.desde + 1) + ' de ' + h.filas + '</span></div>' +
        '<div class="l-marco" tabindex="0"><table>' + h.encabezado + '</table></div>';
      var tb = div.querySelector('table');
      for (var i = p.desde; i <= p.hasta; i++) {
        t.innerHTML = '<table><tbody>' + S.doc.bloques[i].html + '</tbody></table>';
        var tr = t.content.querySelector('tr');
        tr.dataset.b = i;
        tb.appendChild(tr);
        S.els.push(tr);
      }
      flujo.appendChild(div);
    });
  }

  /* PowerPoint: JSZip abre el archivo; Rust lee los XML y arma cada lámina (rust/src/pptx.rs). */
  var XML_PPTX = /^ppt\/(presentation\.xml|_rels\/presentation\.xml\.rels|(slides|slideLayouts|slideMasters|theme)\/.*\.(xml|rels))$/;
  var TIPOS_IMG = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', bmp: 'image/bmp' };
  function leerPptx(buf) {
    return B.drive.loadScript(B.drive.JSZIP_SRC).then(function () { return global.JSZip.loadAsync(buf); }).then(function (zip) {
      var archivos = {}, medios = {}, tareas = [];
      zip.forEach(function (ruta, f) {
        if (f.dir) return;
        if (XML_PPTX.test(ruta)) tareas.push(f.async('string').then(function (t) { archivos[ruta] = t; }));
        else if (/^ppt\/media\//.test(ruta)) {
          var tipo = TIPOS_IMG[(ruta.split('.').pop() || '').toLowerCase()];
          if (tipo) tareas.push(f.async('uint8array').then(function (b) {
            var u = URL.createObjectURL(new Blob([b], { type: tipo }));
            S.urls.push(u);
            medios[ruta] = u;
          }));
        }
      });
      return Promise.all(tareas).then(function () {
        var d = S.doc = N('lectorPptx', [{ archivos: archivos, medios: medios }]);
        flujo.classList.add('fijo');
        var t = document.createElement('template');
        d.bloques.forEach(function (b) {
          var h = document.createElement('div');
          h.className = 'l-hoja';
          h.dataset.b = b.i;
          h.dataset.ar = d.ar;
          t.innerHTML = b.html;
          h.appendChild(t.content.firstElementChild);
          S.els.push(h);
          flujo.appendChild(h);
        });
        return imagenes();
      });
    });
  }

  /* ---------- páginas ---------- */
  var W = 0, H = 0, G = 48;
  function medir() {
    var r = area.getBoundingClientRect(), movil = global.innerWidth <= 760;
    W = Math.floor(Math.min(r.width - (movil ? 32 : 96), { docx: 680, xlsx: 1100 }[S.fmt] || 980));
    H = Math.floor(r.height - (movil ? 32 : 56));
    G = movil ? 32 : 48;
    vista.style.width = W + 'px'; vista.style.height = H + 'px';
    flujo.style.width = W + 'px'; flujo.style.height = H + 'px';
    flujo.style.columnWidth = W + 'px'; flujo.style.columnGap = G + 'px';
    flujo.style.setProperty('--alto', H + 'px');
    S.medida = W + 'x' + H;
    flujo.querySelectorAll('.l-hoja[data-ar]').forEach(function (h) {
      var ar = +h.dataset.ar || 1 / 1.414, w = Math.floor(Math.min(W, H * ar)), c = h.firstChild;
      c.style.width = w + 'px'; c.style.height = Math.floor(w / ar) + 'px';
      if (c.classList.contains('l-lam')) c.style.fontSize = (w / 100) + 'px'; // las láminas miden su letra en % del ancho
    });
  }
  function paginar(ancla) {
    flujo.classList.add('sin-anim');
    flujo.style.transform = 'none';
    medir();
    if (S.fmt === 'xlsx') armarPlanilla();
    /* una tabla con desplazamiento no se puede partir: si no cabe en una página, se deja partir
       (si no, lo que pasa del alto se perdería) */
    var tablas = flujo.querySelectorAll('.tabla-ancha');
    tablas.forEach(function (t) { t.classList.remove('partida'); });
    tablas.forEach(function (t) { if (t.offsetHeight > H) t.classList.add('partida'); });
    var x0 = flujo.getBoundingClientRect().left;
    S.paginas = S.els.map(function (el) { return Math.max(0, Math.floor((el.getBoundingClientRect().left - x0 + 4) / (W + G))); });
    S.total = Math.max(1, Math.round((flujo.scrollWidth + G) / (W + G)));
    ir(N('lectorPagina', [{ paginas: S.paginas, ancla: ancla || 0 }]), true);
    /* mientras no se pase de página, el ancla sigue siendo este bloque: si no, cambiar la letra
       dos veces seguidas iría corriendo el ancla hacia atrás (al primer bloque de cada página) */
    S.ancla = ancla || 0; S.anclaPag = S.pag;
    requestAnimationFrame(function () { flujo.classList.remove('sin-anim'); });
  }
  function anclaActual() {
    if (!S || !S.paginas.length) return 0;
    if (S.ancla != null && S.anclaPag === S.pag) return S.ancla;
    return N('lectorAncla', [{ paginas: S.paginas, pagina: S.pag }]);
  }

  function ir(p, sinGuardar) {
    if (!listo()) return;
    var e = N('lectorEstado', [{ paginas: S.paginas, pagina: Math.max(0, p), total: S.total, bloques: S.caps, marcas: S.lect.marcas || [] }]);
    S.total = e.total;
    S.pag = Math.max(0, Math.min(e.total - 1, p));
    flujo.style.transform = 'translateX(' + (-S.pag * (W + G)) + 'px)';
    posEl.textContent = 'Página ' + (S.pag + 1) + ' de ' + e.total + ' · ' + e.pct + ' %';
    rango.max = e.total; rango.value = S.pag + 1;
    capEl.textContent = e.cap || titEl.textContent;
    bAnt.style.visibility = S.pag > 0 ? 'visible' : 'hidden';
    bSig.style.visibility = S.pag < e.total - 1 ? 'visible' : 'hidden';
    bMarca.setAttribute('aria-pressed', e.marcada);
    bMarca.classList.toggle('marcado', e.marcada);
    bMarca.setAttribute('aria-label', e.marcada ? 'Quitar marcador de esta página' : 'Poner marcador en esta página');
    pintarPdf();
    if (!sinGuardar) guardarProgreso();
    if (panel.classList.contains('abierto') && tab === 'indice') pintarPanel();
  }

  /* ---------- progreso (US3) ---------- */
  var tGuardar;
  function guardarProgreso(ya) {
    clearTimeout(tGuardar);
    if (!S || !S.paginas.length) return;
    if (!ya) { tGuardar = setTimeout(function () { guardarProgreso(true); }, 2000); return; }
    var n = S.doc.bloques.length;
    /* en la última página se guarda el último bloque: «Leído 100 %» y se vuelve a la misma página */
    var a = S.pag >= S.total - 1 ? n - 1 : anclaActual();
    if (S.lect.ancla === a && S.lect.bloques === n && S.lect.fecha) return;
    S.lect = Object.assign({}, S.lect, { id: S.meta.driveId, doc: S.opts.doc || S.lect.doc || '', ancla: a, bloques: n, marcas: S.lect.marcas || [], fecha: new Date().toISOString() });
    guardarLectura(S.lect);
  }

  /* ---------- preferencias (US2) ---------- */
  function aplicarPref() {
    if (!root) return;
    root.dataset.tema = pref.tema;
    flujo.style.setProperty('--tam', TAMS[pref.tam] + 'px');
    flujo.style.setProperty('--interl', pref.interl);
    flujo.style.setProperty('--fuente', pref.fuente === 'serif' ? "'Source Serif 4', Georgia, serif" : 'Inter, system-ui, sans-serif');
    aa.querySelector('.l-puntos').innerHTML = TAMS.map(function (_, i) { return '<i class="' + (i <= pref.tam ? 'on' : '') + '"></i>'; }).join('');
    aa.querySelector('[data-a="menos"]').disabled = pref.tam === 0;
    aa.querySelector('[data-a="mas"]').disabled = pref.tam === TAMS.length - 1;
    aa.querySelectorAll('[data-k]').forEach(function (g) {
      g.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === String(pref[g.dataset.k])); });
    });
    aa.querySelector('.l-nota').textContent = S && fijo(S.fmt) ? 'Este archivo tiene páginas fijas: la letra no cambia, el fondo sí.' : 'Se aplica a todos los documentos.';
  }
  function cambiarPref(k, v) {
    var a = anclaActual(), p = Object.assign({}, pref);
    p[k] = v;
    pref = N('lectorPref', [p]);
    aplicarPref();
    if (B.db) B.db.setMeta('lectorPref', pref).catch(function () {});
    if (listo() && !fijo(S.fmt) && k !== 'tema') paginar(a);
  }

  /* ---------- menús: panel e «Aa» ---------- */
  var tab = 'indice', busqueda = '';
  function menuAbierto() { return panel.classList.contains('abierto') || aa.classList.contains('abierto'); }
  function cerrarMenus() {
    if (!root) return;
    [panel, aa, velo].forEach(function (x) { x.classList.remove('abierto'); });
    bPanel.setAttribute('aria-expanded', 'false'); bAa.setAttribute('aria-expanded', 'false');
  }
  function abrirMenu(m, b) {
    var ab = !m.classList.contains('abierto');
    cerrarMenus();
    if (!ab) return;
    m.classList.add('abierto'); velo.classList.add('abierto'); b.setAttribute('aria-expanded', 'true');
    if (m === panel) pintarPanel(true);
    else { aplicarPref(); var x = aa.querySelector('button:not(:disabled)'); if (x) x.focus(); }
  }
  function pg(i) { return (S.paginas[i] || 0) + 1; }
  function itemIr(pag) { ir(pag); if (global.innerWidth <= 760) cerrarMenus(); }

  function pintarPanel(foco) {
    if (!S) return;
    root.querySelectorAll('.l-pestanas button').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.tab === tab); });
    if (!listo()) { cuerpo.innerHTML = '<p class="l-vacio">El documento todavía no está abierto.</p>'; return; }
    if (tab === 'indice') {
      var ind = S.doc.indice, actual = -1;
      ind.forEach(function (x, k) { if (S.paginas[x.i] <= S.pag) actual = k; });
      cuerpo.innerHTML = (S.doc.indicePropio === false ? '<p class="l-cuenta">Este PDF no trae índice; se listan sus páginas.</p>' : '') +
        (ind.length ? ind.map(function (x, k) {
          return '<button class="l-item' + (x.nivel > 1 ? ' sub' : '') + (k === actual ? ' actual' : '') + '" data-ir="' + (pg(x.i) - 1) + '"' + (k === actual ? ' aria-current="true"' : '') + '><span class="l-txt">' + esc(x.titulo) + '</span><span class="l-pg">' + pg(x.i) + '</span></button>';
        }).join('') : '<p class="l-vacio">Este documento no tiene títulos para armar un índice.</p>');
      var act = cuerpo.querySelector('.actual');
      if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest' });
    } else if (tab === 'buscar') {
      cuerpo.innerHTML = '<div class="l-buscador"><label class="l-campo">' + ico('buscar') + '<input type="search" placeholder="Buscar en el documento" aria-label="Buscar en el documento" value="' + esc(busqueda) + '"></label></div><div class="l-res" aria-live="polite"></div>';
      var q = cuerpo.querySelector('input'), tq;
      q.oninput = function () { busqueda = q.value; clearTimeout(tq); tq = setTimeout(buscar, 150); };
      buscar();
      if (foco) q.focus();
      return;
    } else {
      var ms = S.lect.marcas || [];
      cuerpo.innerHTML = ms.length ? ms.map(function (m, i) {
        var cap = (S.caps[m.ancla] || {}).cap || '';
        return '<div class="l-marcador"><div class="l-fila-m"><button class="l-item" data-ir="' + (pg(m.ancla) - 1) + '"><span class="l-txt">' + esc(m.texto) + '<small>' + esc(cap) + '</small></span><span class="l-pg">' + pg(m.ancla) + '</span></button>' +
          '<button class="l-ib peq" data-quitar="' + i + '" aria-label="Quitar marcador" title="Quitar marcador">' + ico('borrar') + '</button></div>' +
          '<input data-nota="' + i + '" placeholder="Agregar nota" aria-label="Nota del marcador" value="' + esc(m.nota || '') + '"></div>';
      }).join('') : '<p class="l-vacio">Sin marcadores. Usa el botón de marcador de la barra superior para guardar la página que estás leyendo.</p>';
      cuerpo.querySelectorAll('[data-quitar]').forEach(function (b) {
        b.onclick = function () { ponerMarcas(ms.filter(function (_, k) { return k !== +b.dataset.quitar; })); aviso('Marcador quitado'); pintarPanel(); };
      });
      cuerpo.querySelectorAll('[data-nota]').forEach(function (inp) {
        inp.onchange = function () { var l = ms.slice(); l[+inp.dataset.nota] = Object.assign({}, l[+inp.dataset.nota], { nota: inp.value.trim() }); ponerMarcas(l); aviso('Nota guardada'); };
      });
    }
    cuerpo.querySelectorAll('[data-ir]').forEach(function (b) { b.onclick = function () { itemIr(+b.dataset.ir); }; });
    if (foco) { var f = cuerpo.querySelector('button,input'); if (f) f.focus(); }
  }

  function buscar() {
    var r = cuerpo.querySelector('.l-res');
    if (!r) return;
    if (global.CSS && CSS.highlights) CSS.highlights.delete('lector');
    if (S.doc.sinTexto) { r.innerHTML = '<p class="l-vacio">Este PDF no tiene texto para buscar: es una imagen escaneada.</p>'; return; }
    var q = busqueda.trim();
    if (q.length < 2) { r.innerHTML = '<p class="l-vacio">Escribe al menos 2 letras. No importan mayúsculas ni tildes.</p>'; return; }
    var hall = N('lectorBuscar', [{ bloques: S.caps, q: q }]);
    if (!hall.length) { r.innerHTML = '<p class="l-vacio">No hay coincidencias con «' + esc(q) + '».</p>'; return; }
    var vistos = hall.slice(0, 200);
    r.innerHTML = '<p class="l-cuenta">' + (hall.length >= 500 ? 'Más de 500 coincidencias' : hall.length + ' coincidencia' + (hall.length > 1 ? 's' : '')) + (hall.length > 200 ? ' · se muestran las primeras 200' : '') + '</p>' +
      vistos.map(function (h, k) {
        return '<button class="l-item" data-h="' + k + '"><span class="l-txt">' + esc(h.antes) + '<mark>' + esc(h.coincide) + '</mark>' + esc(h.despues) + '</span><span class="l-pg">' + pg(h.i) + '</span></button>';
      }).join('');
    r.querySelectorAll('[data-h]').forEach(function (b) {
      b.onclick = function () {
        var h = vistos[+b.dataset.h];
        /* la n-ésima vez que aparece en ese bloque (el texto del bloque y el de la página pueden
           diferir en espacios, no en las palabras) */
        var n = hall.filter(function (x) { return x.i === h.i && x.ini < h.ini; }).length;
        itemIr(pg(h.i) - 1);
        resaltar(S.els[h.i], h.coincide, n);
      };
    });
  }
  /* Resalta con la API de resaltado de CSS (Chrome 105+, Safari 17.2+, Firefox 140+). */
  /* una unidad por unidad, así las posiciones sirven en el texto original */
  function plano(s) { return s.split('').map(function (c) { return c.normalize('NFD').charAt(0).toLowerCase().charAt(0); }).join(''); }
  function resaltar(el, coincide, n) {
    if (!el || !global.CSS || !CSS.highlights || !global.Highlight) return;
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodos = [], txt = '', x;
    while ((x = w.nextNode())) { nodos.push([x, txt.length]); txt += plano(x.data); }
    var q = plano(coincide), pos = -1;
    for (var k = 0; k <= n; k++) { pos = txt.indexOf(q, pos + 1); if (pos < 0) return; }
    var rg = new Range(), fin = pos + q.length, ini = false, listoR = false;
    nodos.forEach(function (p) {
      var a = p[1], z = a + p[0].length;
      if (!ini && pos >= a && pos < z) { rg.setStart(p[0], pos - a); ini = true; }
      if (ini && !listoR && fin > a && fin <= z) { rg.setEnd(p[0], fin - a); listoR = true; }
    });
    if (listoR) CSS.highlights.set('lector', new Highlight(rg));
  }

  /* ---------- marcadores (US4) ---------- */
  function ponerMarcas(l) {
    S.lect = Object.assign({}, S.lect, { id: S.meta.driveId, marcas: l, fecha: new Date().toISOString() });
    if (S.lect.bloques == null) { S.lect.bloques = S.doc.bloques.length; S.lect.ancla = anclaActual(); }
    guardarLectura(S.lect);
    ir(S.pag, true);
  }
  function marcar() {
    if (!listo()) return;
    var antes = (S.lect.marcas || []).length;
    var l = N('lectorMarcar', [{ marcas: S.lect.marcas || [], paginas: S.paginas, pagina: S.pag, bloques: S.caps }]);
    ponerMarcas(l);
    aviso(l.length < antes ? 'Marcador quitado' : 'Marcador puesto en la página ' + (S.pag + 1));
    if (panel.classList.contains('abierto') && tab === 'marcas') pintarPanel();
  }

  var L = B.lector = {
    abrir: abrir, cerrar: function () { cerrar(); }, soporta: soporta,
    abierto: function () { return !!S; },
    leido: leido, disponible: disponible, cargar: cargarLecturas,
    cargarDrive: null // el móvil pone aquí cómo cargar drive.js
  };
})(typeof window !== 'undefined' ? window : globalThis);
