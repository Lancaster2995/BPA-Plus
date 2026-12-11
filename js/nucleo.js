/* ==========================================================================
   BPA-Plus — nucleo.js
   Puente con el núcleo en Rust (rust/ → js/rust/bpa_nucleo.wasm). Las reglas de domain.js,
   drive.js y retiro.js se calculan solo aquí (las versiones JS se retiraron el 11/12/2026,
   tras la paridad con el respaldo real): la app espera a que cargue antes de pintar.
   ========================================================================== */
(function (global) {
  'use strict';

  var FALLA = {};                 // Rust no aceptó el pedido: el motivo queda en nucleo.error
  var wasm = null;
  var cod = new TextEncoder(), dec = new TextDecoder();

  function raro() { throw FALLA; }
  /* JSON.stringify con guardia: lo que JSON cambiaría o perdería no se manda. */
  function guarda(k, v) {
    var x = this[k], t = typeof x;
    if (t === 'number' && !isFinite(x)) raro();
    if (t === 'function' || t === 'symbol' || t === 'bigint') raro();
    if (x === undefined && Array.isArray(this)) raro();
    if (x && t === 'object' && !Array.isArray(x)) {
      /* Objeto simple de cualquier contexto (iframe, IndexedDB, vm): su prototipo es la raíz. */
      var p = Object.getPrototypeOf(x);
      if (p !== null && Object.getPrototypeOf(p) !== null) raro();
    }
    return v;
  }
  function arg(x) { return x === undefined ? 'undefined' : JSON.stringify(x, guarda); }
  function revivir(k, v) {
    if (v && typeof v === 'object' && typeof v.$js === 'string' && Object.keys(v).length === 1) return Number(v.$js);
    return v;
  }

  /* Llama a la función `f` de Rust. Devuelve nucleo.FALLA (con el motivo en nucleo.error)
     si no cargó, si un valor no viaja tal cual (NaN, funciones, fechas como objeto) o si Rust
     lo rechaza. */
  function llamar(f, args, hoy) {
    if (!wasm) { N.error = SIN_NUCLEO; return FALLA; }
    var pedido;
    try { pedido = JSON.stringify({ f: f, a: args.map(arg), hoy: hoy || '' }); } catch (e) {
      if (e === FALLA) { N.error = f + ': un dato no se puede pasar al núcleo'; return FALLA; }
      throw e;
    }
    var bytes = cod.encode(pedido);
    var ptr = wasm.alloc(bytes.length);
    new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes);
    var error = wasm.llamar(ptr, bytes.length);
    var txt = dec.decode(new Uint8Array(wasm.memory.buffer, wasm.salida_ptr(), wasm.salida_len()));
    if (error) { N.error = txt; return FALLA; }
    return JSON.parse(txt, revivir);
  }

  function cargar(url) {
    if (N.cargando) return N.cargando;
    if (typeof WebAssembly !== 'object' || typeof fetch !== 'function') return (N.cargando = Promise.resolve(false));
    var pedir = function () { return fetch(url).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r; }); };
    var inst = WebAssembly.instantiateStreaming
      ? pedir().then(function (r) { return WebAssembly.instantiateStreaming(r, {}); })
          .catch(function () { return pedir().then(function (r) { return r.arrayBuffer(); }).then(function (b) { return WebAssembly.instantiate(b, {}); }); })
      : pedir().then(function (r) { return r.arrayBuffer(); }).then(function (b) { return WebAssembly.instantiate(b, {}); });
    N.cargando = inst.then(function (res) {
      wasm = res.instance.exports;
      N.version = llamar('version', []);
      N.listo = true;
      return true;
    }).catch(function (e) {
      console.error('Núcleo Rust no cargó: ' + (e && e.message || e));
      return false;
    });
    return N.cargando;
  }

  global.BPAPLUS = global.BPAPLUS || {};
  var SIN_NUCLEO = 'No cargó el núcleo de cálculo de BPA Plus. Recarga la página; si sigue, revisa la conexión.';
  var N = global.BPAPLUS.nucleo = { listo: false, version: null, cargando: null, error: '', cargar: cargar, llamar: llamar, FALLA: FALLA, SIN_NUCLEO: SIN_NUCLEO };
})(typeof window !== 'undefined' ? window : globalThis);
