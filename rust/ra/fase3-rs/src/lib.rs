//! JS bindings for `rust/ra/fase3/`: generated from the signatures in `port.rs` by rust-anything.
//! Regenerate with `rust-anything refresh` after changing them.

use wasm_bindgen::prelude::*;

pub mod js;
pub mod port;
pub mod wire;

#[allow(unused_imports)]
use serde_json::Value;
pub mod utf16;

/// `dias`.
fn dias_inner(hoy: String, iso: String) -> Result<String, String> {
    let iso = crate::js::from_json(&iso)?;
    let out = port::dias(hoy, iso)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "dias")]
pub fn dias(hoy: String, iso: String) -> Result<String, JsError> {
    dias_inner(hoy, iso).map_err(|e| JsError::new(&e))
}

/// `edoc`.
fn edoc_inner(hoy: String, doc: String) -> Result<String, String> {
    let doc = crate::js::from_json(&doc)?;
    let out = port::edoc(hoy, doc)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "edoc")]
pub fn edoc(hoy: String, doc: String) -> Result<String, JsError> {
    edoc_inner(hoy, doc).map_err(|e| JsError::new(&e))
}

/// `ecap`.
fn ecap_inner(hoy: String, cap: String) -> Result<String, String> {
    let cap = crate::js::from_json(&cap)?;
    let out = port::ecap(hoy, cap)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "ecap")]
pub fn ecap(hoy: String, cap: String) -> Result<String, JsError> {
    ecap_inner(hoy, cap).map_err(|e| JsError::new(&e))
}

/// `normTxt`.
fn norm_txt_inner(hoy: String, s: String) -> Result<String, String> {
    let s = crate::js::from_json(&s)?;
    let out = port::norm_txt(hoy, s)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "normTxt")]
pub fn norm_txt(hoy: String, s: String) -> Result<String, JsError> {
    norm_txt_inner(hoy, s).map_err(|e| JsError::new(&e))
}

/// `numeroEnNombre`.
fn numero_en_nombre_inner(hoy: String, nombre: String) -> Result<String, String> {
    let nombre = crate::js::from_json(&nombre)?;
    let out = port::numero_en_nombre(hoy, nombre)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "numeroEnNombre")]
pub fn numero_en_nombre(hoy: String, nombre: String) -> Result<String, JsError> {
    numero_en_nombre_inner(hoy, nombre).map_err(|e| JsError::new(&e))
}

/// `criterioDeDoc`.
fn criterio_de_doc_inner(hoy: String, doc: String, crit: String) -> Result<String, String> {
    let doc = crate::js::from_json(&doc)?;
    let crit = crate::js::from_json(&crit)?;
    let out = port::criterio_de_doc(hoy, doc, crit)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "criterioDeDoc")]
pub fn criterio_de_doc(hoy: String, doc: String, crit: String) -> Result<String, JsError> {
    criterio_de_doc_inner(hoy, doc, crit).map_err(|e| JsError::new(&e))
}

/// `scoreCumplimiento`.
fn score_cumplimiento_inner(
    hoy: String,
    docs: String,
    caps: String,
    insp: String,
) -> Result<String, String> {
    let docs = crate::js::from_json(&docs)?;
    let caps = crate::js::from_json(&caps)?;
    let insp = crate::js::from_json(&insp)?;
    let out = port::score_cumplimiento(hoy, docs, caps, insp)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "scoreCumplimiento")]
pub fn score_cumplimiento(
    hoy: String,
    docs: String,
    caps: String,
    insp: String,
) -> Result<String, JsError> {
    score_cumplimiento_inner(hoy, docs, caps, insp).map_err(|e| JsError::new(&e))
}

/// `queHacer`.
fn que_hacer_inner(
    hoy: String,
    docs: String,
    caps: String,
    insp: String,
) -> Result<String, String> {
    let docs = crate::js::from_json(&docs)?;
    let caps = crate::js::from_json(&caps)?;
    let insp = crate::js::from_json(&insp)?;
    let out = port::que_hacer(hoy, docs, caps, insp)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "queHacer")]
pub fn que_hacer(hoy: String, docs: String, caps: String, insp: String) -> Result<String, JsError> {
    que_hacer_inner(hoy, docs, caps, insp).map_err(|e| JsError::new(&e))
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

static S_DIAS_1: wire::Schema = wire::Schema::Dyn;
static S_DIAS_OUT: wire::Schema = wire::Schema::Dyn;

/// `dias` over the binary wire.
#[wasm_bindgen(js_name = "diasWire")]
pub fn dias_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let iso: serde_json::Value = wire::read_value(r, &S_DIAS_1)?;
        let out = &port::dias(hoy, iso)?;
        wire::write_value(w, out, &S_DIAS_OUT)?;
        Ok(())
    })
}

static S_EDOC_1: wire::Schema = wire::Schema::Dyn;
static S_EDOC_OUT: wire::Schema = wire::Schema::Dyn;

/// `edoc` over the binary wire.
#[wasm_bindgen(js_name = "edocWire")]
pub fn edoc_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let doc: serde_json::Value = wire::read_value(r, &S_EDOC_1)?;
        let out = &port::edoc(hoy, doc)?;
        wire::write_value(w, out, &S_EDOC_OUT)?;
        Ok(())
    })
}

static S_ECAP_1: wire::Schema = wire::Schema::Dyn;
static S_ECAP_OUT: wire::Schema = wire::Schema::Dyn;

/// `ecap` over the binary wire.
#[wasm_bindgen(js_name = "ecapWire")]
pub fn ecap_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let cap: serde_json::Value = wire::read_value(r, &S_ECAP_1)?;
        let out = &port::ecap(hoy, cap)?;
        wire::write_value(w, out, &S_ECAP_OUT)?;
        Ok(())
    })
}

static S_NORM_TXT_1: wire::Schema = wire::Schema::Dyn;
static S_NORM_TXT_OUT: wire::Schema = wire::Schema::Dyn;

/// `normTxt` over the binary wire.
#[wasm_bindgen(js_name = "normTxtWire")]
pub fn norm_txt_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let s: serde_json::Value = wire::read_value(r, &S_NORM_TXT_1)?;
        let out = &port::norm_txt(hoy, s)?;
        wire::write_value(w, out, &S_NORM_TXT_OUT)?;
        Ok(())
    })
}

static S_NUMERO_EN_NOMBRE_1: wire::Schema = wire::Schema::Dyn;
static S_NUMERO_EN_NOMBRE_OUT: wire::Schema = wire::Schema::Dyn;

/// `numeroEnNombre` over the binary wire.
#[wasm_bindgen(js_name = "numeroEnNombreWire")]
pub fn numero_en_nombre_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let nombre: serde_json::Value = wire::read_value(r, &S_NUMERO_EN_NOMBRE_1)?;
        let out = &port::numero_en_nombre(hoy, nombre)?;
        wire::write_value(w, out, &S_NUMERO_EN_NOMBRE_OUT)?;
        Ok(())
    })
}

static S_CRITERIO_DE_DOC_1: wire::Schema = wire::Schema::Dyn;
static S_CRITERIO_DE_DOC_2: wire::Schema = wire::Schema::Dyn;
static S_CRITERIO_DE_DOC_OUT: wire::Schema = wire::Schema::Dyn;

/// `criterioDeDoc` over the binary wire.
#[wasm_bindgen(js_name = "criterioDeDocWire")]
pub fn criterio_de_doc_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let doc: serde_json::Value = wire::read_value(r, &S_CRITERIO_DE_DOC_1)?;
        let crit: serde_json::Value = wire::read_value(r, &S_CRITERIO_DE_DOC_2)?;
        let out = &port::criterio_de_doc(hoy, doc, crit)?;
        wire::write_value(w, out, &S_CRITERIO_DE_DOC_OUT)?;
        Ok(())
    })
}

static S_SCORE_CUMPLIMIENTO_1: wire::Schema = wire::Schema::Dyn;
static S_SCORE_CUMPLIMIENTO_2: wire::Schema = wire::Schema::Dyn;
static S_SCORE_CUMPLIMIENTO_3: wire::Schema = wire::Schema::Dyn;
static S_SCORE_CUMPLIMIENTO_OUT: wire::Schema = wire::Schema::Dyn;

/// `scoreCumplimiento` over the binary wire.
#[wasm_bindgen(js_name = "scoreCumplimientoWire")]
pub fn score_cumplimiento_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let docs: serde_json::Value = wire::read_value(r, &S_SCORE_CUMPLIMIENTO_1)?;
        let caps: serde_json::Value = wire::read_value(r, &S_SCORE_CUMPLIMIENTO_2)?;
        let insp: serde_json::Value = wire::read_value(r, &S_SCORE_CUMPLIMIENTO_3)?;
        let out = &port::score_cumplimiento(hoy, docs, caps, insp)?;
        wire::write_value(w, out, &S_SCORE_CUMPLIMIENTO_OUT)?;
        Ok(())
    })
}

static S_QUE_HACER_1: wire::Schema = wire::Schema::Dyn;
static S_QUE_HACER_2: wire::Schema = wire::Schema::Dyn;
static S_QUE_HACER_3: wire::Schema = wire::Schema::Dyn;
static S_QUE_HACER_OUT: wire::Schema = wire::Schema::Dyn;

/// `queHacer` over the binary wire.
#[wasm_bindgen(js_name = "queHacerWire")]
pub fn que_hacer_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let docs: serde_json::Value = wire::read_value(r, &S_QUE_HACER_1)?;
        let caps: serde_json::Value = wire::read_value(r, &S_QUE_HACER_2)?;
        let insp: serde_json::Value = wire::read_value(r, &S_QUE_HACER_3)?;
        let out = &port::que_hacer(hoy, docs, caps, insp)?;
        wire::write_value(w, out, &S_QUE_HACER_OUT)?;
        Ok(())
    })
}
