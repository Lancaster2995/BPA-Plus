/* ==========================================================================
   BPA-Plus — ui.js
   Kit de componentes sin dependencias externas: iconos, notas (toasts),
   diálogos, panel lateral, hoja de acciones (móvil), confirmaciones.
   ========================================================================== */
(function (global) {
  'use strict';
  var D = global.BPAPLUS.domain;

  /* ------------------------------ Iconos (trazo, 2px) ------------------------------ */
  var DESKTOP = '(min-width: 761px)'; // mismo corte que el CSS (barra lateral / barra inferior)
  var ICONS = {
    beacon: '<path d="M12 2v4"/><path d="M8 6h8l2 6H6l2-6z"/><path d="M5 22h14l-1.5-8h-11L5 22z"/><path d="M9.5 14h5"/>',
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h8"/>',
    cap: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1 2.5 3 6 3s6-2 6-3v-5"/>',
    insp: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 8l5-5 5 5"/><path d="M12 3v12"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    building: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18"/><path d="M2 22h20M9 6h1M14 6h1M9 10h1M14 10h1M9 14h1M14 14h1"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    print: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 8 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H2a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 3.6 8a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H8a1.65 1.65 0 0 0 1-1.51V2a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V8a1.65 1.65 0 0 0 1.51 1H22a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    undo: '<path d="M3 7v6h6"/><path d="M3 13a9 9 0 1 0 3-7.7L3 8"/>',
    filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
    flag: '<path d="M5 22V4"/><path d="M5 4h13l-3 5 3 5H5"/>',
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    folder: '<path d="M4 20h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1h-8l-2-3H4a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="m9 13 2 2 4-4"/>',
    checkbox: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="m8.5 12.2 2.4 2.4 4.6-4.9"/>',
    warehouse: '<path d="M3 21V9.5L12 4l9 5.5V21"/><path d="M2 21h20"/><path d="M7 21v-8h10v8"/><path d="M7 17h10M10 13v8M14 13v8"/>',
    updown: '<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    cloud: '<path d="M17.5 19H7a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 11 4 4 0 0 1 17.5 19z"/><path d="m9.5 13.5 2 2 3.5-3.5"/>',
    cloudoff: '<path d="M17.5 19H7a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 11 4 4 0 0 1 17.5 19z"/><path d="M3 3l18 18"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    left: '<path d="m15 6-6 6 6 6"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    /* Los del boceto (specs/003-reescritura-rust/boceto.html), trazo 1.7. */
    pan: '<path d="M3 12l9-8 9 8"/><path d="M5 10v10h14V10"/>',
    carp: '<path d="M3 6h6l2 2h10v11H3z"/>',
    alm: '<path d="M3 21V8l9-5 9 5v13"/><path d="M7 21v-8h10v8M7 17h10"/>',
    gente: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5"/><path d="M16 5a3 3 0 010 6M21 20c0-2-1.5-4-4-4.7"/>',
    ins: '<path d="M9 4h6v3H9z"/><path d="M7 5H5v16h14V5h-2"/><path d="M9 13l2 2 4-4"/>',
    ret: '<path d="M4 7h11l5 5-5 5H4z"/><path d="M8 12h6"/>',
    mas: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    scan: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16"/>',
    sub: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 15v5h16v-5"/>',
    baj: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 15v5h16v-5"/>',
    sal: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
    drive: '<path d="M8 4h8l6 10-4 6H6l-4-6z"/><path d="M2 14h20"/>',
    pres: '<path d="M3 4h18v12H3z"/><path d="M12 16v4M8 20h8"/>'
  };
  function icon(name, size, cls) {
    var p = ICONS[name] || ''; size = size || 20;
    return '<svg class="' + (cls || '') + '" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }

  function esc(s) {
    return (s == null ? '' : String(s)).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* Etiqueta de estado en forma de banderín (pennant tag) */
  function tag(est, label) {
    var l = label || D.EST_LABEL[est] || est;
    return '<span class="tag ' + est + '"><i></i>' + esc(l) + '</span>';
  }

  function haptic(ms) { if (navigator.vibrate) { try { navigator.vibrate(ms || 8); } catch (e) {} } }

  /* ------------------------------ Nota (toast) ------------------------------ */
  var noteWrap;
  function ensureNoteWrap() {
    if (!noteWrap) { noteWrap = document.createElement('div'); noteWrap.className = 'note-stack'; document.body.appendChild(noteWrap); }
    return noteWrap;
  }
  function note(msg, opts) {
    opts = opts || {};
    var w = ensureNoteWrap();
    var el = document.createElement('div'); el.className = 'note';
    el.innerHTML = '<span>' + esc(msg) + '</span>';
    if (opts.actionLabel) {
      var b = document.createElement('button'); b.className = 'note-act'; b.textContent = opts.actionLabel;
      b.onclick = function () { clearTimeout(t); el.remove(); if (opts.onAction) opts.onAction(); };
      el.appendChild(b);
    }
    w.appendChild(el);
    var t = setTimeout(function () { el.style.opacity = '0'; el.style.transition = 'opacity .2s'; setTimeout(function () { el.remove(); }, 200); }, opts.duration || (opts.actionLabel ? 5000 : 2600));
    return el;
  }

  /* ------------------------------ Focus trap ------------------------------ */
  function trap(container) {
    function onKey(e) {
      if (e.key !== 'Tab') return;
      var f = container.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      f = Array.prototype.filter.call(f, function (el) { return !el.disabled && el.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    container.addEventListener('keydown', onKey);
    return function () { container.removeEventListener('keydown', onKey); };
  }

  /* ------------------------------ Diálogo (modal) ------------------------------ */
  var openStack = [];
  function dialog(opts) {
    var bd = document.createElement('div'); bd.className = 'scrim';
    /* `pagina`: tareas que se navegan (acta, formato propio, revisar cronograma) ocupan el área de
       contenido entera, sin modal chico (feedback/gusto.md). */
    var wrap = document.createElement('div'); wrap.className = 'dialog' + (opts.pagina ? ' es-pagina' : ''); wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true');
    var foot = opts.footer != null ? opts.footer : '';
    wrap.innerHTML =
      '<div class="dialog-card ' + (opts.wide ? 'wide' : '') + (opts.pagina ? ' pagina' : '') + '">' +
        '<div class="dialog-head"><div class="dialog-title">' + esc(opts.title || '') + '</div>' +
          '<button class="icon-btn" data-close aria-label="Cerrar">' + icon('x', 18) + '</button></div>' +
        '<div class="dialog-body">' + (opts.body || '') + '</div>' +
        (foot ? '<div class="dialog-foot">' + foot + '</div>' : '') +
      '</div>';
    document.body.appendChild(bd); document.body.appendChild(wrap);
    var release = trap(wrap);
    function close(result) {
      release();
      bd.remove(); wrap.remove();
      openStack = openStack.filter(function (x) { return x !== api; });
      if (opts.onClose) opts.onClose(result);
    }
    var api = { root: wrap, close: close, el: wrap.querySelector('.dialog-card') };
    openStack.push(api);
    wrap.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) { close(); return; }
      if (e.target === wrap) {
        var card = wrap.querySelector('.dialog-card');
        card.classList.add('shake');
        setTimeout(function () { card.classList.remove('shake'); }, 320);
      }
    });
    requestAnimationFrame(function () {
      bd.classList.add('show'); wrap.classList.add('show');
      var first = wrap.querySelector('input, select, textarea, button:not([data-close])');
      if (first) first.focus();
    });
    if (opts.onMount) opts.onMount(wrap);
    return api;
  }

  /* ------------------------------ Panel lateral (drawer) ------------------------------ */
  /* Ficha a la derecha (boceto): en escritorio es una tarjeta junto al contenido, sin oscurecerlo. */
  function panel(opts) {
    var bd = document.createElement('div'); bd.className = 'scrim' + (global.matchMedia && global.matchMedia(DESKTOP).matches ? ' clear' : '');
    var dw = document.createElement('div'); dw.className = 'panel'; dw.setAttribute('role', 'dialog'); dw.setAttribute('aria-modal', 'true');
    dw.innerHTML =
      '<div class="panel-head"><div class="dialog-title">' + esc(opts.title || '') + '</div>' +
        '<button class="icon-btn" data-close aria-label="Cerrar">' + icon('x', 18) + '</button></div>' +
      '<div class="panel-body">' + (opts.body || '') + '</div>' +
      (opts.footer ? '<div class="panel-foot">' + opts.footer + '</div>' : '');
    document.body.appendChild(bd); document.body.appendChild(dw);
    var release = trap(dw);
    function close(ya) {
      release(); bd.classList.remove('show'); dw.classList.remove('show');
      if (ya === true) { bd.remove(); dw.remove(); } else setTimeout(function () { bd.remove(); dw.remove(); }, 180);
      openStack = openStack.filter(function (x) { return x !== api; });
      if (opts.onClose) opts.onClose();
    }
    var api = { root: dw, close: close, reabrir: opts.reabrir };
    openStack.push(api);
    /* En escritorio el velo es transparente: la lista se ve libre, así que el clic sobre ella cierra
       la ficha y además llega a lo que hay debajo (otra fila abre su ficha al primer clic). */
    bd.addEventListener('click', function (e) {
      var debajo = null;
      if (bd.classList.contains('clear')) { bd.style.pointerEvents = 'none'; debajo = document.elementFromPoint(e.clientX, e.clientY); }
      close();
      if (debajo && debajo.click) debajo.click();
    });
    dw.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) close(); });
    if (opts.sinAnim) { bd.classList.add('show'); dw.classList.add('show'); }
    else requestAnimationFrame(function () { bd.classList.add('show'); dw.classList.add('show'); });
    if (opts.onMount) opts.onMount(dw);
    return api;
  }

  /* ------------------------------ Hoja de acciones / menú ------------------------------
     En el celular es una hoja que sube desde abajo. En escritorio, con `anchor`, es un menú
     flotante pegado al botón que lo abrió: una hoja de medio ancho de pantalla para elegir
     entre tres opciones era lo más «de celular» que tenía la versión de escritorio. */
  /* Llegaron cambios de otro equipo: los paneles que muestran un registro se vuelven a abrir con el
     registro nuevo (si no, guardar desde ellos devolvería los valores viejos). No se toca un panel
     con algo a medio escribir. Devuelve cuántos quedaron sin poner al día. */
  function refrescarPaneles() {
    var sinTocar = 0;
    openStack.slice().forEach(function (api) {
      if (!api.reabrir) return;
      var escrito = Array.prototype.some.call(api.root.querySelectorAll('input,textarea,select'), function (el) {
        if (el.type === 'file') return false;
        if (el.tagName === 'SELECT') return Array.prototype.some.call(el.options, function (o) { return o.selected !== o.defaultSelected; });
        if (el.type === 'checkbox' || el.type === 'radio') return el.checked !== el.defaultChecked;
        return el.value !== el.defaultValue;
      });
      if (escrito) { sinTocar++; return; }
      var cuerpo = api.root.querySelector('.panel-body'), arriba = cuerpo ? cuerpo.scrollTop : 0;
      api.close(true);
      var nuevo = api.reabrir();
      var c2 = nuevo && nuevo.root && nuevo.root.querySelector('.panel-body');
      if (c2) c2.scrollTop = arriba;
    });
    return sinTocar;
  }

  function actionsheet(options, anchor) {
    var menu = !!(anchor && global.matchMedia && global.matchMedia(DESKTOP).matches);
    var bd = document.createElement('div'); bd.className = 'scrim' + (menu ? ' clear' : '');
    var sh = document.createElement('div'); sh.className = 'picker' + (menu ? ' menu' : ''); sh.setAttribute('role', 'menu');
    sh.innerHTML = (menu ? '' : '<div class="picker-grip"></div>') + options.map(function (o, i) {
      if (o.sep) return '<div class="picker-sep" role="separator"></div>';
      return '<button class="picker-opt ' + (o.danger ? 'danger' : '') + '" data-i="' + i + '" role="menuitem">' +
        (o.icon ? icon(o.icon, menu ? 17 : 20) : '') + '<span>' + esc(o.label) + '</span>' +
        (o.hint ? '<small>' + esc(o.hint) + '</small>' : '') + '</button>';
    }).join('');
    document.body.appendChild(bd); document.body.appendChild(sh);
    if (menu) {
      var r = anchor.getBoundingClientRect(), h = sh.offsetHeight, w = sh.offsetWidth;
      var below = r.bottom + 6 + h <= global.innerHeight;
      sh.style.top = Math.max(8, below ? r.bottom + 6 : r.top - 6 - h) + 'px';
      sh.style.left = Math.max(8, r.left + w > global.innerWidth - 8 ? r.right - w : r.left) + 'px';
    }
    var api = { close: close };
    function close() {
      openStack = openStack.filter(function (x) { return x !== api; });
      bd.classList.remove('show'); sh.classList.remove('show'); setTimeout(function () { bd.remove(); sh.remove(); }, 180);
      if (anchor && anchor.focus) anchor.focus();
    }
    openStack.push(api);
    bd.addEventListener('click', close);
    sh.addEventListener('click', function (e) {
      var b = e.target.closest('[data-i]'); if (!b) return;
      close(); var o = options[+b.dataset.i]; if (o.onClick) o.onClick();
    });
    requestAnimationFrame(function () {
      bd.classList.add('show'); sh.classList.add('show');
      var first = sh.querySelector('[data-i]'); if (first) first.focus();
    });
  }

  /* ------------------------------ Confirmación ------------------------------ */
  function confirm(opts) {
    return new Promise(function (resolve) {
      var m = dialog({
        title: opts.title || 'Confirmar',
        body: '<p style="margin:0;color:var(--ink-2);font-size:14px;line-height:1.55">' + esc(opts.message || '') + '</p>',
        footer: '<button class="btn btn-ghost" data-no>' + esc(opts.cancelLabel || 'Cancelar') + '</button>' +
                '<button class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-yes>' + esc(opts.okLabel || 'Aceptar') + '</button>',
        onMount: function (root) {
          root.querySelector('[data-yes]').onclick = function () { m.close(true); };
          root.querySelector('[data-no]').onclick = function () { m.close(false); };
        },
        onClose: function (result) { resolve(result === true); }
      });
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && openStack.length) { openStack[openStack.length - 1].close(); }
  });

  // Campos repetidos por fila (sin id): tocar el título enfoca la caja que tiene debajo.
  document.addEventListener('click', function (e) {
    var l = e.target.closest && e.target.closest('label:not([for])');
    var c = l && l.nextElementSibling;
    if (c && /^(INPUT|SELECT|TEXTAREA)$/.test(c.tagName) && !l.contains(c)) c.focus();
  });

  global.BPAPLUS = global.BPAPLUS || {};
  /* ------------------------------ Descarga de un JSON ------------------------------ */
  function download(nombre, obj) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
    a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* Lee un .json elegido por el usuario. `onOk` recibe el objeto ya parseado. */
  function pickJSON(onOk, onErr) {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'application/json,.json';
    inp.onchange = function () {
      var f = inp.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        var data; try { data = JSON.parse(rd.result); } catch (e) { return (onErr || note)('El archivo no es un JSON válido.'); }
        onOk(data, f);
      };
      rd.onerror = function () { (onErr || note)('No se pudo leer el archivo.'); };
      rd.readAsText(f);
    };
    inp.click();
  }

  global.BPAPLUS.ui = {
    icon: icon, esc: esc, tag: tag, haptic: haptic,
    note: note, dialog: dialog, panel: panel, refrescarPaneles: refrescarPaneles, actionsheet: actionsheet, confirm: confirm,
    download: download, pickJSON: pickJSON
  };
})(window);
