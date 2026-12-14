/* ==========================================================================
   BPA-Plus — lector.js
   Lector de documentos a pantalla completa (spec 005, boceto aprobado). Reemplaza la vista de
   Drive para .docx y .pdf en la web y en el móvil (movil-app lo importa en legacy.js).
   Rust arma los bloques del documento y decide página, ancla, porcentaje y capítulo
   (rust/src/lector.rs); aquí solo se dibuja y se mide en qué página cae cada bloque con
   columnas CSS.
   ========================================================================== */
(function (global) {
  'use strict';
  var B = global.BPAPLUS = global.BPAPLUS || {};

  var TAMS = [15, 17, 19, 22, 25];
  /* ponytail: preferencias fijas hasta US2 (menú «Aa», guardado en la cuenta). */
  var pref = { tam: 1, fuente: 'serif', interl: '1.6', tema: 'claro' };

  var ICO = {
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    bajar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    izq: '<path d="M15 5l-7 7 7 7"/>',
    der: '<path d="M9 5l7 7-7 7"/>',
    alerta: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
    sinred: '<path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M19 13a10 10 0 0 0-2.2-1.6M2 9.5a15 15 0 0 1 4.3-2.7M22 9.5A15 15 0 0 0 11 5.1M12 20h.01"/>'
  };
  function ico(n) { return '<svg class="l-i" viewBox="0 0 24 24" aria-hidden="true">' + ICO[n] + '</svg>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* Llama al núcleo; si Rust rechaza el pedido, es un error del archivo. */
  function N(f, args) {
    var r = B.nucleo.llamar(f, args);
    if (r === B.nucleo.FALLA) throw new Error(B.nucleo.error);
    return r;
  }

  var MIME = {
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    pdf: 'application/pdf'
  };
  /* Formato que abre el lector, o null (el resto sigue en la vista de Drive). */
  function soporta(meta) {
    if (!meta || !meta.driveId) return null;
    var n = String(meta.name || meta.originalName || '').toLowerCase();
    if (/\.docx$/.test(n) || meta.contentType === MIME.docx) return 'docx';
    if (/\.pdf$/.test(n) || meta.contentType === MIME.pdf) return 'pdf';
    return null;
  }

  /* ---------- pantalla (una sola, se arma la primera vez) ---------- */
  var root, flujo, vista, area, estadoEl, cajaEl, posEl, capEl, rango, bAnt, bSig, titEl, subEl;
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
        '<button class="l-ib" data-l="bajar" aria-label="Descargar archivo" title="Descargar">' + ico('bajar') + '</button>' +
      '</header>' +
      '<div class="l-area">' +
        '<button class="l-borde izq" data-l="ant" aria-label="Página anterior">' + ico('izq') + '</button>' +
        '<div class="l-vista"><div class="l-flujo"></div></div>' +
        '<button class="l-borde der" data-l="sig" aria-label="Página siguiente">' + ico('der') + '</button>' +
        '<div class="l-estado"><div class="l-caja" role="status"></div></div>' +
      '</div>' +
      '<footer class="l-pie"><span class="l-pos"></span>' +
        '<input type="range" class="l-rango" min="1" max="1" value="1" aria-label="Ir a la página">' +
        '<span class="l-cap"></span></footer>';
    document.body.appendChild(root);
    var q = function (s) { return root.querySelector(s); };
    flujo = q('.l-flujo'); vista = q('.l-vista'); area = q('.l-area'); estadoEl = q('.l-estado'); cajaEl = q('.l-caja');
    posEl = q('.l-pos'); capEl = q('.l-cap'); rango = q('.l-rango'); bAnt = q('[data-l="ant"]'); bSig = q('[data-l="sig"]');
    titEl = q('.l-tit b'); subEl = q('.l-tit small');

    q('[data-l="cerrar"]').onclick = function () { cerrar(); };
    q('[data-l="bajar"]').onclick = bajar;
    bAnt.onclick = function () { ir(S.pag - 1); };
    bSig.onclick = function () { ir(S.pag + 1); };
    rango.oninput = function () { ir(+rango.value - 1); };
    cajaEl.onclick = function (e) {
      var b = e.target.closest('[data-e]');
      if (!b) return;
      if (b.dataset.e === 'cerrar') cerrar();
      else if (b.dataset.e === 'bajar') bajar();
      else if (b.dataset.e === 'reintentar' && S) { var s = S; cerrar(true); abrir(s.meta, s.opts); }
    };
    /* en captura: con el lector abierto, las teclas no llegan a los diálogos de abajo */
    document.addEventListener('keydown', teclas, true);
    /* deslizar con el dedo o el ratón (no si hay texto seleccionado ni sobre una tabla que se desplaza) */
    var x0 = null, y0 = 0;
    area.addEventListener('pointerdown', function (e) { x0 = e.target.closest('.tabla-ancha') ? null : e.clientX; y0 = e.clientY; });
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
    if (e.key === 'Escape') { e.preventDefault(); cerrar(); return; }
    if (!listo() || e.altKey || e.ctrlKey || e.metaKey || (e.target.closest && e.target.closest('input,textarea,select'))) return;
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
    var yo = S = { meta: meta, fmt: fmt, opts: opts || {}, els: [], paginas: [], pag: 0, total: 1, foco: document.activeElement };
    var nombre = meta.name || meta.originalName || 'Documento';
    titEl.textContent = nombre.replace(/\.(docx|pdf)$/i, '');
    subEl.textContent = '.' + fmt;
    root.classList.add('abierto');
    document.documentElement.classList.add('con-lector');
    flujo.innerHTML = '';
    flujo.className = 'l-flujo';
    root.dataset.tema = pref.tema;
    flujo.style.setProperty('--tam', TAMS[pref.tam] + 'px');
    flujo.style.setProperty('--interl', pref.interl);
    flujo.style.setProperty('--fuente', pref.fuente === 'serif' ? "'Source Serif 4', Georgia, serif" : "Inter, system-ui, sans-serif");
    root.querySelector('[data-l="cerrar"]').focus();
    if (global.navigator && navigator.onLine === false) { estado('sinred'); return Promise.resolve(); }
    estado('carga');
    var etapa = 'descarga';
    return conDrive()
      .then(function () { return B.drive.downloadBinary(meta.driveId); })
      .then(function (buf) {
        if (S !== yo) return;
        etapa = 'lectura';
        progreso(45);
        return fmt === 'docx' ? leerDocx(buf) : leerPdf(buf);
      })
      .then(function () {
        if (S !== yo) return;
        if (!S.els.length) throw new Error('vacío');
        progreso(100);
        estado(null);
        paginar(0);
      })
      .catch(function (e) {
        if (S !== yo) return;
        if (global.console) console.warn('Lector: ' + (e && e.message || e));
        estado(navigator.onLine === false ? 'sinred' : etapa === 'descarga' ? 'descarga' : 'error', e);
      });
  }

  /* El móvil no carga drive.js al iniciar: lo pide al abrir el primer archivo (legacy.js). */
  function conDrive() {
    if (B.drive && B.drive.downloadBinary) return Promise.resolve();
    return L.cargarDrive ? Promise.resolve(L.cargarDrive()) : Promise.reject(new Error('No se pudo conectar con Google Drive.'));
  }

  function cerrar(sinAviso) {
    if (!S) return;
    var s = S;
    S = null;
    root.classList.remove('abierto');
    document.documentElement.classList.remove('con-lector');
    flujo.innerHTML = '';
    estadoEl.classList.remove('abierto');
    if (s.pdf) s.pdf.destroy();
    if (!sinAviso && s.foco && s.foco.isConnected && s.foco.focus) s.foco.focus();
    if (!sinAviso && s.opts.onCerrar) s.opts.onCerrar();
  }

  function bajar() {
    if (!S) return;
    var meta = S.meta;
    conDrive().then(function () { return B.drive.downloadStored(meta); }).catch(function (e) { if (B.ui) B.ui.note(e.message || e); });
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
    else if (tipo === 'sinred') cajaEl.innerHTML = ico('sinred') + '<b>Necesitas conexión para abrirlo la primera vez</b><p>Después de abrirlo una vez con internet, queda guardado en este dispositivo para leerlo sin conexión.</p>' + cerrarB;
  }
  function progreso(n) { var i = cajaEl.querySelector('.l-carga i'); if (i) i.style.width = n + '%'; }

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
        /* las imágenes cambian el alto al cargar: medir después */
        return Promise.all(Array.prototype.map.call(flujo.querySelectorAll('img'), function (img) {
          return img.decode ? img.decode().catch(function () {}) : null;
        }));
      });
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

  /* ---------- páginas ---------- */
  var W = 0, H = 0, G = 48;
  function medir() {
    var r = area.getBoundingClientRect(), movil = global.innerWidth <= 760;
    W = Math.floor(Math.min(r.width - (movil ? 32 : 96), S.fmt === 'docx' ? 680 : 980));
    H = Math.floor(r.height - (movil ? 32 : 56));
    G = movil ? 32 : 48;
    vista.style.width = W + 'px'; vista.style.height = H + 'px';
    flujo.style.width = W + 'px'; flujo.style.height = H + 'px';
    flujo.style.columnWidth = W + 'px'; flujo.style.columnGap = G + 'px';
    flujo.style.setProperty('--alto', H + 'px');
    S.medida = W + 'x' + H;
    flujo.querySelectorAll('.l-hoja').forEach(function (h) {
      var ar = +h.dataset.ar || 1 / 1.414, w = Math.min(W, H * ar), c = h.firstChild;
      c.style.width = Math.floor(w) + 'px'; c.style.height = Math.floor(w / ar) + 'px';
    });
  }
  function paginar(ancla) {
    flujo.classList.add('sin-anim');
    flujo.style.transform = 'none';
    medir();
    /* una tabla con desplazamiento no se puede partir: si no cabe en una página, se deja partir
       (si no, lo que pasa del alto se perdería) */
    var tablas = flujo.querySelectorAll('.tabla-ancha');
    tablas.forEach(function (t) { t.classList.remove('partida'); });
    tablas.forEach(function (t) { if (t.offsetHeight > H) t.classList.add('partida'); });
    var x0 = flujo.getBoundingClientRect().left;
    S.paginas = S.els.map(function (el) { return Math.max(0, Math.floor((el.getBoundingClientRect().left - x0 + 4) / (W + G))); });
    S.total = Math.max(1, Math.round((flujo.scrollWidth + G) / (W + G)));
    if (!S.caps) S.caps = S.doc.bloques.map(function (b) { return { cap: b.cap }; });
    ir(N('lectorPagina', [{ paginas: S.paginas, ancla: ancla || 0 }]));
    requestAnimationFrame(function () { flujo.classList.remove('sin-anim'); });
  }
  function anclaActual() { return S && S.paginas.length ? N('lectorAncla', [{ paginas: S.paginas, pagina: S.pag }]) : 0; }

  function ir(p) {
    if (!listo()) return;
    var e = N('lectorEstado', [{ paginas: S.paginas, pagina: Math.max(0, p), total: S.total, bloques: S.caps, marcas: [] }]);
    S.total = e.total;
    S.pag = Math.max(0, Math.min(e.total - 1, p));
    flujo.style.transform = 'translateX(' + (-S.pag * (W + G)) + 'px)';
    posEl.textContent = 'Página ' + (S.pag + 1) + ' de ' + e.total + ' · ' + e.pct + ' %';
    rango.max = e.total; rango.value = S.pag + 1;
    capEl.textContent = e.cap || titEl.textContent;
    bAnt.style.visibility = S.pag > 0 ? 'visible' : 'hidden';
    bSig.style.visibility = S.pag < e.total - 1 ? 'visible' : 'hidden';
    pintarPdf();
  }

  var L = B.lector = {
    abrir: abrir, cerrar: function () { cerrar(); }, soporta: soporta,
    abierto: function () { return !!S; },
    cargarDrive: null // el móvil pone aquí cómo cargar drive.js
  };
})(typeof window !== 'undefined' ? window : globalThis);
