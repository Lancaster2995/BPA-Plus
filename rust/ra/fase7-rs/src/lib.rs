//! JS bindings for `rust/ra/fase7/`: generated from the signatures in `port.rs` by rust-anything.
//! Regenerate with `rust-anything refresh` after changing them.

use wasm_bindgen::prelude::*;

pub mod js;
pub mod port;
pub mod wire;

#[allow(unused_imports)]
use serde_json::Value;
pub mod utf16;

/// `checklistOficial`.
fn checklist_oficial_inner(hoy: String) -> Result<String, String> {
    let out = port::checklist_oficial(hoy)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "checklistOficial")]
pub fn checklist_oficial(hoy: String) -> Result<String, JsError> {
    checklist_oficial_inner(hoy).map_err(|e| JsError::new(&e))
}

/// `actaNueva`.
fn acta_nueva_inner(hoy: String, dg: String, id_acta: String) -> Result<String, String> {
    let dg = crate::js::from_json(&dg)?;
    let id_acta = crate::js::from_json(&id_acta)?;
    let out = port::acta_nueva(hoy, dg, id_acta)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "actaNueva")]
pub fn acta_nueva(hoy: String, dg: String, id_acta: String) -> Result<String, JsError> {
    acta_nueva_inner(hoy, dg, id_acta).map_err(|e| JsError::new(&e))
}

/// `aplicarHallazgos`.
fn aplicar_hallazgos_inner(hoy: String, acta: String) -> Result<String, String> {
    let acta = crate::js::from_json(&acta)?;
    let out = port::aplicar_hallazgos(hoy, acta)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "aplicarHallazgos")]
pub fn aplicar_hallazgos(hoy: String, acta: String) -> Result<String, JsError> {
    aplicar_hallazgos_inner(hoy, acta).map_err(|e| JsError::new(&e))
}

/// `formatoActa`.
fn formato_acta_inner(hoy: String, dg: String, acta: String) -> Result<String, String> {
    let dg = crate::js::from_json(&dg)?;
    let acta = crate::js::from_json(&acta)?;
    let out = port::formato_acta(hoy, dg, acta)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "formatoActa")]
pub fn formato_acta(hoy: String, dg: String, acta: String) -> Result<String, JsError> {
    formato_acta_inner(hoy, dg, acta).map_err(|e| JsError::new(&e))
}

/// `leerActa`.
fn leer_acta_inner(hoy: String, obj: String, id_acta: String) -> Result<String, String> {
    let obj = crate::js::from_json(&obj)?;
    let id_acta = crate::js::from_json(&id_acta)?;
    let out = port::leer_acta(hoy, obj, id_acta)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "leerActa")]
pub fn leer_acta(hoy: String, obj: String, id_acta: String) -> Result<String, JsError> {
    leer_acta_inner(hoy, obj, id_acta).map_err(|e| JsError::new(&e))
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

static S_CHECKLIST_OFICIAL_OUT: wire::Schema = wire::Schema::Dyn;

/// `checklistOficial` over the binary wire.
#[wasm_bindgen(js_name = "checklistOficialWire")]
pub fn checklist_oficial_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let out = &port::checklist_oficial(hoy)?;
        wire::write_value(w, out, &S_CHECKLIST_OFICIAL_OUT)?;
        Ok(())
    })
}

static S_ACTA_NUEVA_1: wire::Schema = wire::Schema::Dyn;
static S_ACTA_NUEVA_2: wire::Schema = wire::Schema::Dyn;
static S_ACTA_NUEVA_OUT: wire::Schema = wire::Schema::Dyn;

/// `actaNueva` over the binary wire.
#[wasm_bindgen(js_name = "actaNuevaWire")]
pub fn acta_nueva_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let dg: serde_json::Value = wire::read_value(r, &S_ACTA_NUEVA_1)?;
        let id_acta: serde_json::Value = wire::read_value(r, &S_ACTA_NUEVA_2)?;
        let out = &port::acta_nueva(hoy, dg, id_acta)?;
        wire::write_value(w, out, &S_ACTA_NUEVA_OUT)?;
        Ok(())
    })
}

static S_APLICAR_HALLAZGOS_1: wire::Schema = wire::Schema::Dyn;
static S_APLICAR_HALLAZGOS_OUT: wire::Schema = wire::Schema::Dyn;

/// `aplicarHallazgos` over the binary wire.
#[wasm_bindgen(js_name = "aplicarHallazgosWire")]
pub fn aplicar_hallazgos_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let acta: serde_json::Value = wire::read_value(r, &S_APLICAR_HALLAZGOS_1)?;
        let out = &port::aplicar_hallazgos(hoy, acta)?;
        wire::write_value(w, out, &S_APLICAR_HALLAZGOS_OUT)?;
        Ok(())
    })
}

static S_FORMATO_ACTA_1: wire::Schema = wire::Schema::Dyn;
static S_FORMATO_ACTA_2: wire::Schema = wire::Schema::Dyn;
static S_FORMATO_ACTA_OUT: wire::Schema = wire::Schema::Dyn;

/// `formatoActa` over the binary wire.
#[wasm_bindgen(js_name = "formatoActaWire")]
pub fn formato_acta_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let dg: serde_json::Value = wire::read_value(r, &S_FORMATO_ACTA_1)?;
        let acta: serde_json::Value = wire::read_value(r, &S_FORMATO_ACTA_2)?;
        let out = &port::formato_acta(hoy, dg, acta)?;
        wire::write_value(w, out, &S_FORMATO_ACTA_OUT)?;
        Ok(())
    })
}

static S_LEER_ACTA_1: wire::Schema = wire::Schema::Dyn;
static S_LEER_ACTA_2: wire::Schema = wire::Schema::Dyn;
static S_LEER_ACTA_OUT: wire::Schema = wire::Schema::Dyn;

/// `leerActa` over the binary wire.
#[wasm_bindgen(js_name = "leerActaWire")]
pub fn leer_acta_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let obj: serde_json::Value = wire::read_value(r, &S_LEER_ACTA_1)?;
        let id_acta: serde_json::Value = wire::read_value(r, &S_LEER_ACTA_2)?;
        let out = &port::leer_acta(hoy, obj, id_acta)?;
        wire::write_value(w, out, &S_LEER_ACTA_OUT)?;
        Ok(())
    })
}
