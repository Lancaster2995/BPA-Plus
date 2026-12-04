/* ==========================================================================
   BPA-Plus — nucleo.js
   Puente con el núcleo en Rust (rust/ → js/rust/bpa_nucleo.wasm). Las funciones de
   domain.js lo usan cuando ya cargó y caen a su versión JS si no cargó o si un valor no
   se puede pasar tal cual (fechas como objeto, NaN, funciones): el resultado es el mismo,
   lo comprueban rust/casos con `cargo test`. La app no espera a que cargue.
   ========================================================================== */
(function (global) {
  'use strict';

  var FALLA = {};                 // «usa el JS»: nunca es un resultado válido
  var wasm = null, avisado = false;
  var cod = new TextEncoder(), dec = new TextDecoder();

  function raro() { throw FALLA; }
  /* JSON.stringify con guardia: lo que JSON cambiaría o perdería no se manda. */
  function guarda(k, v) {
    var x = this[k], t = typeof x;
    if (t === 'number' && !isFinite(x)) raro();
    if (t === 'function' || t === 'symbol' || t === 'bigint') raro();
    if (x === undefined && Array.isArray(this)) raro();
    if (x && t === 'object' && !Array.isArray(x)) {
      var p = Object.getPrototypeOf(x);
      if (p !== Object.prototype && p !== null) raro();
    }
    return v;
  }
  function arg(x) { return x === undefined ? 'undefined' : JSON.stringify(x, guarda); }
  function revivir(k, v) {
    if (v && typeof v === 'object' && typeof v.$js === 'string' && Object.keys(v).length === 1) return Number(v.$js);
    return v;
  }

  /* Llama a la función `f` de Rust. Devuelve nucleo.FALLA si hay que usar el JS. */
  function llamar(f, args, hoy) {
    if (!wasm) return FALLA;
    var pedido;
    try { pedido = JSON.stringify({ f: f, a: args.map(arg), hoy: hoy || '' }); } catch (e) { if (e === FALLA) return FALLA; throw e; }
    var bytes = cod.encode(pedido);
    var ptr = wasm.alloc(bytes.length);
    new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes);
    var error = wasm.llamar(ptr, bytes.length);
    var txt = dec.decode(new Uint8Array(wasm.memory.buffer, wasm.salida_ptr(), wasm.salida_len()));
    if (error) {
      if (!avisado) { avisado = true; console.warn('Núcleo Rust: ' + txt + ' — se usa el JS'); }
      return FALLA;
    }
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
      console.warn('Núcleo Rust no cargó (' + (e && e.message || e) + '); se usa el JS');
      return false;
    });
    return N.cargando;
  }

  global.BPAPLUS = global.BPAPLUS || {};
  var N = global.BPAPLUS.nucleo = { listo: false, version: null, cargando: null, cargar: cargar, llamar: llamar, FALLA: FALLA };
})(typeof window !== 'undefined' ? window : globalThis);
