//! JS bindings for `rust/ra/fase4/`: generated from the signatures in `port.rs` by rust-anything.
//! Regenerate with `rust-anything refresh` after changing them.

use wasm_bindgen::prelude::*;

pub mod js;
pub mod port;
pub mod wire;

#[allow(unused_imports)]
use serde_json::Value;
pub mod utf16;

/// `recuperado`.
fn recuperado_inner(hoy: String, retiro: String) -> Result<String, String> {
    let retiro = crate::js::from_json(&retiro)?;
    let out = port::recuperado(hoy, retiro)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "recuperado")]
pub fn recuperado(hoy: String, retiro: String) -> Result<String, JsError> {
    recuperado_inner(hoy, retiro).map_err(|e| JsError::new(&e))
}

/// `distribuida`.
fn distribuida_inner(hoy: String, retiro: String) -> Result<String, String> {
    let retiro = crate::js::from_json(&retiro)?;
    let out = port::distribuida(hoy, retiro)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "distribuida")]
pub fn distribuida(hoy: String, retiro: String) -> Result<String, JsError> {
    distribuida_inner(hoy, retiro).map_err(|e| JsError::new(&e))
}

/// `enAlmacen`.
fn en_almacen_inner(hoy: String, retiro: String) -> Result<String, String> {
    let retiro = crate::js::from_json(&retiro)?;
    let out = port::en_almacen(hoy, retiro)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "enAlmacen")]
pub fn en_almacen(hoy: String, retiro: String) -> Result<String, JsError> {
    en_almacen_inner(hoy, retiro).map_err(|e| JsError::new(&e))
}

/// `consumida`.
fn consumida_inner(hoy: String, d: String) -> Result<String, String> {
    let d = crate::js::from_json(&d)?;
    let out = port::consumida(hoy, d)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "consumida")]
pub fn consumida(hoy: String, d: String) -> Result<String, JsError> {
    consumida_inner(hoy, d).map_err(|e| JsError::new(&e))
}

/// `anio`.
fn anio_inner(hoy: String, retiro: String) -> Result<String, String> {
    let retiro = crate::js::from_json(&retiro)?;
    let out = port::anio(hoy, retiro)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "anio")]
pub fn anio(hoy: String, retiro: String) -> Result<String, JsError> {
    anio_inner(hoy, retiro).map_err(|e| JsError::new(&e))
}

/// `nroDoc`.
fn nro_doc_inner(hoy: String, retiro: String, i: String) -> Result<String, String> {
    let retiro = crate::js::from_json(&retiro)?;
    let i = crate::js::from_json(&i)?;
    let out = port::nro_doc(hoy, retiro, i)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "nroDoc")]
pub fn nro_doc(hoy: String, retiro: String, i: String) -> Result<String, JsError> {
    nro_doc_inner(hoy, retiro, i).map_err(|e| JsError::new(&e))
}

/// `clave`.
fn clave_inner(hoy: String, sec: String, i: String) -> Result<String, String> {
    let sec = crate::js::from_json(&sec)?;
    let i = crate::js::from_json(&i)?;
    let out = port::clave(hoy, sec, i)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "clave")]
pub fn clave(hoy: String, sec: String, i: String) -> Result<String, JsError> {
    clave_inner(hoy, sec, i).map_err(|e| JsError::new(&e))
}

/// `hallazgos`.
fn hallazgos_inner(hoy: String, checklist: String, respuestas: String) -> Result<String, String> {
    let checklist = crate::js::from_json(&checklist)?;
    let respuestas = crate::js::from_json(&respuestas)?;
    let out = port::hallazgos(hoy, checklist, respuestas)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "hallazgos")]
pub fn hallazgos(hoy: String, checklist: String, respuestas: String) -> Result<String, JsError> {
    hallazgos_inner(hoy, checklist, respuestas).map_err(|e| JsError::new(&e))
}

// ---- the binary wire ------------------------------------------------------------------------

thread_local! {
    static WIRE_IN: std::cell::RefCell<Vec<u8>> = const { std::cell::RefCell::new(Vec::new()) };
    static WIRE_OUT: std::cell::RefCell<Vec<u8>> = const { std::cell::RefCell::new(Vec::new()) };
}

/// This module's memory, where `index.cjs` reads and writes the wire buffers.
#[wasm_bindgen(js_name = "rustAnythingWireMemory")]
pub fn rust_anything_wire_memory() -> JsValue {
    wasm_bindgen::memory()
}

/// The address of an argument buffer of `len` bytes.
#[wasm_bindgen(js_name = "rustAnythingWireIn")]
pub fn rust_anything_wire_in(len: u32) -> u32 {
    WIRE_IN.with(|b| {
        let mut b = b.borrow_mut();
        b.resize(len as usize, 0);
        b.as_mut_ptr() as usize as u32
    })
}

/// The address of the last result.
#[wasm_bindgen(js_name = "rustAnythingWireOut")]
pub fn rust_anything_wire_out() -> u32 {
    WIRE_OUT.with(|b| b.borrow().as_ptr() as usize as u32)
}

/// Reads `len` argument bytes, runs `f`, and keeps its result for `rustAnythingWireOut`.
fn wire_io(
    len: u32,
    f: impl FnOnce(&mut wire::Reader, &mut wire::Writer) -> Result<(), String>,
) -> Result<u32, JsError> {
    let input = WIRE_IN.with(|b| std::mem::take(&mut *b.borrow_mut()));
    let mut w = wire::Writer::default();
    let result = f(
        &mut wire::Reader::new(&input[..(len as usize).min(input.len())]),
        &mut w,
    );
    WIRE_IN.with(|b| *b.borrow_mut() = input);
    match result {
        // A result of another shape than the TS type: JS runs the call through JSON.
        Err(e) if e.starts_with(wire::MISMATCH) => return Ok(u32::MAX),
        other => other.map_err(|e| JsError::new(&e))?,
    }
    let n = w.0.len();
    WIRE_OUT.with(|b| *b.borrow_mut() = w.0);
    Ok(u32::try_from(n).unwrap_or(u32::MAX))
}

static S_RECUPERADO_1: wire::Schema = wire::Schema::Dyn;
static S_RECUPERADO_OUT: wire::Schema = wire::Schema::Dyn;

/// `recuperado` over the binary wire.
#[wasm_bindgen(js_name = "recuperadoWire")]
pub fn recuperado_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let retiro: serde_json::Value = wire::read_value(r, &S_RECUPERADO_1)?;
        let out = &port::recuperado(hoy, retiro)?;
        wire::write_value(w, out, &S_RECUPERADO_OUT)?;
        Ok(())
    })
}

static S_DISTRIBUIDA_1: wire::Schema = wire::Schema::Dyn;
static S_DISTRIBUIDA_OUT: wire::Schema = wire::Schema::Dyn;

/// `distribuida` over the binary wire.
#[wasm_bindgen(js_name = "distribuidaWire")]
pub fn distribuida_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let retiro: serde_json::Value = wire::read_value(r, &S_DISTRIBUIDA_1)?;
        let out = &port::distribuida(hoy, retiro)?;
        wire::write_value(w, out, &S_DISTRIBUIDA_OUT)?;
        Ok(())
    })
}

static S_EN_ALMACEN_1: wire::Schema = wire::Schema::Dyn;
static S_EN_ALMACEN_OUT: wire::Schema = wire::Schema::Dyn;

/// `enAlmacen` over the binary wire.
#[wasm_bindgen(js_name = "enAlmacenWire")]
pub fn en_almacen_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let retiro: serde_json::Value = wire::read_value(r, &S_EN_ALMACEN_1)?;
        let out = &port::en_almacen(hoy, retiro)?;
        wire::write_value(w, out, &S_EN_ALMACEN_OUT)?;
        Ok(())
    })
}

static S_CONSUMIDA_1: wire::Schema = wire::Schema::Dyn;
static S_CONSUMIDA_OUT: wire::Schema = wire::Schema::Dyn;

/// `consumida` over the binary wire.
#[wasm_bindgen(js_name = "consumidaWire")]
pub fn consumida_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let d: serde_json::Value = wire::read_value(r, &S_CONSUMIDA_1)?;
        let out = &port::consumida(hoy, d)?;
        wire::write_value(w, out, &S_CONSUMIDA_OUT)?;
        Ok(())
    })
}

static S_ANIO_1: wire::Schema = wire::Schema::Dyn;
static S_ANIO_OUT: wire::Schema = wire::Schema::Dyn;

/// `anio` over the binary wire.
#[wasm_bindgen(js_name = "anioWire")]
pub fn anio_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let retiro: serde_json::Value = wire::read_value(r, &S_ANIO_1)?;
        let out = &port::anio(hoy, retiro)?;
        wire::write_value(w, out, &S_ANIO_OUT)?;
        Ok(())
    })
}

static S_NRO_DOC_1: wire::Schema = wire::Schema::Dyn;
static S_NRO_DOC_2: wire::Schema = wire::Schema::Dyn;
static S_NRO_DOC_OUT: wire::Schema = wire::Schema::Dyn;

/// `nroDoc` over the binary wire.
#[wasm_bindgen(js_name = "nroDocWire")]
pub fn nro_doc_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let retiro: serde_json::Value = wire::read_value(r, &S_NRO_DOC_1)?;
        let i: serde_json::Value = wire::read_value(r, &S_NRO_DOC_2)?;
        let out = &port::nro_doc(hoy, retiro, i)?;
        wire::write_value(w, out, &S_NRO_DOC_OUT)?;
        Ok(())
    })
}

static S_CLAVE_1: wire::Schema = wire::Schema::Dyn;
static S_CLAVE_2: wire::Schema = wire::Schema::Dyn;
static S_CLAVE_OUT: wire::Schema = wire::Schema::Dyn;

/// `clave` over the binary wire.
#[wasm_bindgen(js_name = "claveWire")]
pub fn clave_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let sec: serde_json::Value = wire::read_value(r, &S_CLAVE_1)?;
        let i: serde_json::Value = wire::read_value(r, &S_CLAVE_2)?;
        let out = &port::clave(hoy, sec, i)?;
        wire::write_value(w, out, &S_CLAVE_OUT)?;
        Ok(())
    })
}

static S_HALLAZGOS_1: wire::Schema = wire::Schema::Dyn;
static S_HALLAZGOS_2: wire::Schema = wire::Schema::Dyn;
static S_HALLAZGOS_OUT: wire::Schema = wire::Schema::Dyn;

/// `hallazgos` over the binary wire.
#[wasm_bindgen(js_name = "hallazgosWire")]
pub fn hallazgos_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let checklist: serde_json::Value = wire::read_value(r, &S_HALLAZGOS_1)?;
        let respuestas: serde_json::Value = wire::read_value(r, &S_HALLAZGOS_2)?;
        let out = &port::hallazgos(hoy, checklist, respuestas)?;
        wire::write_value(w, out, &S_HALLAZGOS_OUT)?;
        Ok(())
    })
}
