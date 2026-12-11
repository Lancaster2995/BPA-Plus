//! JS bindings for `rust/ra/fase6/`: generated from the signatures in `port.rs` by rust-anything.
//! Regenerate with `rust-anything refresh` after changing them.

use wasm_bindgen::prelude::*;

pub mod js;
pub mod port;
pub mod wire;

#[allow(unused_imports)]
use serde_json::Value;
pub mod utf16;

/// `normalizeCode`.
fn normalize_code_inner(hoy: String, value: String) -> Result<String, String> {
    let value = crate::js::from_json(&value)?;
    let out = port::normalize_code(hoy, value)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "normalizeCode")]
pub fn normalize_code(hoy: String, value: String) -> Result<String, JsError> {
    normalize_code_inner(hoy, value).map_err(|e| JsError::new(&e))
}

/// `isStandardCode`.
fn is_standard_code_inner(hoy: String, value: String) -> Result<String, String> {
    let value = crate::js::from_json(&value)?;
    let out = port::is_standard_code(hoy, value)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "isStandardCode")]
pub fn is_standard_code(hoy: String, value: String) -> Result<String, JsError> {
    is_standard_code_inner(hoy, value).map_err(|e| JsError::new(&e))
}

/// `codigoFromName`.
fn codigo_from_name_inner(hoy: String, name: String) -> Result<String, String> {
    let name = crate::js::from_json(&name)?;
    let out = port::codigo_from_name(hoy, name)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "codigoFromName")]
pub fn codigo_from_name(hoy: String, name: String) -> Result<String, JsError> {
    codigo_from_name_inner(hoy, name).map_err(|e| JsError::new(&e))
}

/// `codigoFlexible`.
fn codigo_flexible_inner(hoy: String, name: String, siglas: String) -> Result<String, String> {
    let name = crate::js::from_json(&name)?;
    let siglas = crate::js::from_json(&siglas)?;
    let out = port::codigo_flexible(hoy, name, siglas)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "codigoFlexible")]
pub fn codigo_flexible(hoy: String, name: String, siglas: String) -> Result<String, JsError> {
    codigo_flexible_inner(hoy, name, siglas).map_err(|e| JsError::new(&e))
}

/// `leerCodigo`.
fn leer_codigo_inner(hoy: String, codigo: String, siglas: String) -> Result<String, String> {
    let codigo = crate::js::from_json(&codigo)?;
    let siglas = crate::js::from_json(&siglas)?;
    let out = port::leer_codigo(hoy, codigo, siglas)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "leerCodigo")]
pub fn leer_codigo(hoy: String, codigo: String, siglas: String) -> Result<String, JsError> {
    leer_codigo_inner(hoy, codigo, siglas).map_err(|e| JsError::new(&e))
}

/// `versionFromName`.
fn version_from_name_inner(hoy: String, name: String) -> Result<String, String> {
    let name = crate::js::from_json(&name)?;
    let out = port::version_from_name(hoy, name)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "versionFromName")]
pub fn version_from_name(hoy: String, name: String) -> Result<String, JsError> {
    version_from_name_inner(hoy, name).map_err(|e| JsError::new(&e))
}

/// `versionEnTexto`.
fn version_en_texto_inner(hoy: String, text: String, codigo: String) -> Result<String, String> {
    let text = crate::js::from_json(&text)?;
    let codigo = crate::js::from_json(&codigo)?;
    let out = port::version_en_texto(hoy, text, codigo)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "versionEnTexto")]
pub fn version_en_texto(hoy: String, text: String, codigo: String) -> Result<String, JsError> {
    version_en_texto_inner(hoy, text, codigo).map_err(|e| JsError::new(&e))
}

/// `finVigencia`.
fn fin_vigencia_inner(hoy: String, text: String) -> Result<String, String> {
    let text = crate::js::from_json(&text)?;
    let out = port::fin_vigencia(hoy, text)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "finVigencia")]
pub fn fin_vigencia(hoy: String, text: String) -> Result<String, JsError> {
    fin_vigencia_inner(hoy, text).map_err(|e| JsError::new(&e))
}

/// `parseFechaTexto`.
fn parse_fecha_texto_inner(hoy: String, s: String) -> Result<String, String> {
    let s = crate::js::from_json(&s)?;
    let out = port::parse_fecha_texto(hoy, s)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "parseFechaTexto")]
pub fn parse_fecha_texto(hoy: String, s: String) -> Result<String, JsError> {
    parse_fecha_texto_inner(hoy, s).map_err(|e| JsError::new(&e))
}

/// `tipoFromName`.
fn tipo_from_name_inner(
    hoy: String,
    name: String,
    siglas: String,
    criterios: String,
) -> Result<String, String> {
    let name = crate::js::from_json(&name)?;
    let siglas = crate::js::from_json(&siglas)?;
    let criterios = crate::js::from_json(&criterios)?;
    let out = port::tipo_from_name(hoy, name, siglas, criterios)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "tipoFromName")]
pub fn tipo_from_name(
    hoy: String,
    name: String,
    siglas: String,
    criterios: String,
) -> Result<String, JsError> {
    tipo_from_name_inner(hoy, name, siglas, criterios).map_err(|e| JsError::new(&e))
}

/// `areaFromName`.
fn area_from_name_inner(hoy: String, name: String, siglas: String) -> Result<String, String> {
    let name = crate::js::from_json(&name)?;
    let siglas = crate::js::from_json(&siglas)?;
    let out = port::area_from_name(hoy, name, siglas)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "areaFromName")]
pub fn area_from_name(hoy: String, name: String, siglas: String) -> Result<String, JsError> {
    area_from_name_inner(hoy, name, siglas).map_err(|e| JsError::new(&e))
}

/// `standardName`.
fn standard_name_inner(
    hoy: String,
    ahora: String,
    doc: String,
    file_name: String,
    role: String,
    version: String,
) -> Result<String, String> {
    let ahora = crate::js::from_json(&ahora)?;
    let doc = crate::js::from_json(&doc)?;
    let file_name = crate::js::from_json(&file_name)?;
    let role = crate::js::from_json(&role)?;
    let version = crate::js::from_json(&version)?;
    let out = port::standard_name(hoy, ahora, doc, file_name, role, version)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "standardName")]
pub fn standard_name(
    hoy: String,
    ahora: String,
    doc: String,
    file_name: String,
    role: String,
    version: String,
) -> Result<String, JsError> {
    standard_name_inner(hoy, ahora, doc, file_name, role, version).map_err(|e| JsError::new(&e))
}

/// `asignarCodigos`.
fn asignar_codigos_inner(
    hoy: String,
    drafts: String,
    existentes: String,
    siglas: String,
) -> Result<String, String> {
    let drafts = crate::js::from_json(&drafts)?;
    let existentes = crate::js::from_json(&existentes)?;
    let siglas = crate::js::from_json(&siglas)?;
    let out = port::asignar_codigos(hoy, drafts, existentes, siglas)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "asignarCodigos")]
pub fn asignar_codigos(
    hoy: String,
    drafts: String,
    existentes: String,
    siglas: String,
) -> Result<String, JsError> {
    asignar_codigos_inner(hoy, drafts, existentes, siglas).map_err(|e| JsError::new(&e))
}

/// `analizarFilasCronograma`.
fn analizar_filas_cronograma_inner(
    hoy: String,
    rows: String,
    file: String,
    kind_hint: String,
) -> Result<String, String> {
    let rows = crate::js::from_json(&rows)?;
    let file = crate::js::from_json(&file)?;
    let kind_hint = crate::js::from_json(&kind_hint)?;
    let out = port::analizar_filas_cronograma(hoy, rows, file, kind_hint)?;
    crate::js::to_json(&out)
}

#[wasm_bindgen(js_name = "analizarFilasCronograma")]
pub fn analizar_filas_cronograma(
    hoy: String,
    rows: String,
    file: String,
    kind_hint: String,
) -> Result<String, JsError> {
    analizar_filas_cronograma_inner(hoy, rows, file, kind_hint).map_err(|e| JsError::new(&e))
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

static S_NORMALIZE_CODE_1: wire::Schema = wire::Schema::Dyn;
static S_NORMALIZE_CODE_OUT: wire::Schema = wire::Schema::Dyn;

/// `normalizeCode` over the binary wire.
#[wasm_bindgen(js_name = "normalizeCodeWire")]
pub fn normalize_code_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let value: serde_json::Value = wire::read_value(r, &S_NORMALIZE_CODE_1)?;
        let out = &port::normalize_code(hoy, value)?;
        wire::write_value(w, out, &S_NORMALIZE_CODE_OUT)?;
        Ok(())
    })
}

static S_IS_STANDARD_CODE_1: wire::Schema = wire::Schema::Dyn;
static S_IS_STANDARD_CODE_OUT: wire::Schema = wire::Schema::Dyn;

/// `isStandardCode` over the binary wire.
#[wasm_bindgen(js_name = "isStandardCodeWire")]
pub fn is_standard_code_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let value: serde_json::Value = wire::read_value(r, &S_IS_STANDARD_CODE_1)?;
        let out = &port::is_standard_code(hoy, value)?;
        wire::write_value(w, out, &S_IS_STANDARD_CODE_OUT)?;
        Ok(())
    })
}

static S_CODIGO_FROM_NAME_1: wire::Schema = wire::Schema::Dyn;
static S_CODIGO_FROM_NAME_OUT: wire::Schema = wire::Schema::Dyn;

/// `codigoFromName` over the binary wire.
#[wasm_bindgen(js_name = "codigoFromNameWire")]
pub fn codigo_from_name_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let name: serde_json::Value = wire::read_value(r, &S_CODIGO_FROM_NAME_1)?;
        let out = &port::codigo_from_name(hoy, name)?;
        wire::write_value(w, out, &S_CODIGO_FROM_NAME_OUT)?;
        Ok(())
    })
}

static S_CODIGO_FLEXIBLE_1: wire::Schema = wire::Schema::Dyn;
static S_CODIGO_FLEXIBLE_2: wire::Schema = wire::Schema::Dyn;
static S_CODIGO_FLEXIBLE_OUT: wire::Schema = wire::Schema::Dyn;

/// `codigoFlexible` over the binary wire.
#[wasm_bindgen(js_name = "codigoFlexibleWire")]
pub fn codigo_flexible_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let name: serde_json::Value = wire::read_value(r, &S_CODIGO_FLEXIBLE_1)?;
        let siglas: serde_json::Value = wire::read_value(r, &S_CODIGO_FLEXIBLE_2)?;
        let out = &port::codigo_flexible(hoy, name, siglas)?;
        wire::write_value(w, out, &S_CODIGO_FLEXIBLE_OUT)?;
        Ok(())
    })
}

static S_LEER_CODIGO_1: wire::Schema = wire::Schema::Dyn;
static S_LEER_CODIGO_2: wire::Schema = wire::Schema::Dyn;
static S_LEER_CODIGO_OUT: wire::Schema = wire::Schema::Dyn;

/// `leerCodigo` over the binary wire.
#[wasm_bindgen(js_name = "leerCodigoWire")]
pub fn leer_codigo_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let codigo: serde_json::Value = wire::read_value(r, &S_LEER_CODIGO_1)?;
        let siglas: serde_json::Value = wire::read_value(r, &S_LEER_CODIGO_2)?;
        let out = &port::leer_codigo(hoy, codigo, siglas)?;
        wire::write_value(w, out, &S_LEER_CODIGO_OUT)?;
        Ok(())
    })
}

static S_VERSION_FROM_NAME_1: wire::Schema = wire::Schema::Dyn;
static S_VERSION_FROM_NAME_OUT: wire::Schema = wire::Schema::Dyn;

/// `versionFromName` over the binary wire.
#[wasm_bindgen(js_name = "versionFromNameWire")]
pub fn version_from_name_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let name: serde_json::Value = wire::read_value(r, &S_VERSION_FROM_NAME_1)?;
        let out = &port::version_from_name(hoy, name)?;
        wire::write_value(w, out, &S_VERSION_FROM_NAME_OUT)?;
        Ok(())
    })
}

static S_VERSION_EN_TEXTO_1: wire::Schema = wire::Schema::Dyn;
static S_VERSION_EN_TEXTO_2: wire::Schema = wire::Schema::Dyn;
static S_VERSION_EN_TEXTO_OUT: wire::Schema = wire::Schema::Dyn;

/// `versionEnTexto` over the binary wire.
#[wasm_bindgen(js_name = "versionEnTextoWire")]
pub fn version_en_texto_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let text: serde_json::Value = wire::read_value(r, &S_VERSION_EN_TEXTO_1)?;
        let codigo: serde_json::Value = wire::read_value(r, &S_VERSION_EN_TEXTO_2)?;
        let out = &port::version_en_texto(hoy, text, codigo)?;
        wire::write_value(w, out, &S_VERSION_EN_TEXTO_OUT)?;
        Ok(())
    })
}

static S_FIN_VIGENCIA_1: wire::Schema = wire::Schema::Dyn;
static S_FIN_VIGENCIA_OUT: wire::Schema = wire::Schema::Dyn;

/// `finVigencia` over the binary wire.
#[wasm_bindgen(js_name = "finVigenciaWire")]
pub fn fin_vigencia_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let text: serde_json::Value = wire::read_value(r, &S_FIN_VIGENCIA_1)?;
        let out = &port::fin_vigencia(hoy, text)?;
        wire::write_value(w, out, &S_FIN_VIGENCIA_OUT)?;
        Ok(())
    })
}

static S_PARSE_FECHA_TEXTO_1: wire::Schema = wire::Schema::Dyn;
static S_PARSE_FECHA_TEXTO_OUT: wire::Schema = wire::Schema::Dyn;

/// `parseFechaTexto` over the binary wire.
#[wasm_bindgen(js_name = "parseFechaTextoWire")]
pub fn parse_fecha_texto_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let s: serde_json::Value = wire::read_value(r, &S_PARSE_FECHA_TEXTO_1)?;
        let out = &port::parse_fecha_texto(hoy, s)?;
        wire::write_value(w, out, &S_PARSE_FECHA_TEXTO_OUT)?;
        Ok(())
    })
}

static S_TIPO_FROM_NAME_1: wire::Schema = wire::Schema::Dyn;
static S_TIPO_FROM_NAME_2: wire::Schema = wire::Schema::Dyn;
static S_TIPO_FROM_NAME_3: wire::Schema = wire::Schema::Dyn;
static S_TIPO_FROM_NAME_OUT: wire::Schema = wire::Schema::Dyn;

/// `tipoFromName` over the binary wire.
#[wasm_bindgen(js_name = "tipoFromNameWire")]
pub fn tipo_from_name_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let name: serde_json::Value = wire::read_value(r, &S_TIPO_FROM_NAME_1)?;
        let siglas: serde_json::Value = wire::read_value(r, &S_TIPO_FROM_NAME_2)?;
        let criterios: serde_json::Value = wire::read_value(r, &S_TIPO_FROM_NAME_3)?;
        let out = &port::tipo_from_name(hoy, name, siglas, criterios)?;
        wire::write_value(w, out, &S_TIPO_FROM_NAME_OUT)?;
        Ok(())
    })
}

static S_AREA_FROM_NAME_1: wire::Schema = wire::Schema::Dyn;
static S_AREA_FROM_NAME_2: wire::Schema = wire::Schema::Dyn;
static S_AREA_FROM_NAME_OUT: wire::Schema = wire::Schema::Dyn;

/// `areaFromName` over the binary wire.
#[wasm_bindgen(js_name = "areaFromNameWire")]
pub fn area_from_name_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let name: serde_json::Value = wire::read_value(r, &S_AREA_FROM_NAME_1)?;
        let siglas: serde_json::Value = wire::read_value(r, &S_AREA_FROM_NAME_2)?;
        let out = &port::area_from_name(hoy, name, siglas)?;
        wire::write_value(w, out, &S_AREA_FROM_NAME_OUT)?;
        Ok(())
    })
}

static S_STANDARD_NAME_1: wire::Schema = wire::Schema::Dyn;
static S_STANDARD_NAME_2: wire::Schema = wire::Schema::Dyn;
static S_STANDARD_NAME_3: wire::Schema = wire::Schema::Dyn;
static S_STANDARD_NAME_4: wire::Schema = wire::Schema::Dyn;
static S_STANDARD_NAME_5: wire::Schema = wire::Schema::Dyn;
static S_STANDARD_NAME_OUT: wire::Schema = wire::Schema::Dyn;

/// `standardName` over the binary wire.
#[wasm_bindgen(js_name = "standardNameWire")]
pub fn standard_name_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let ahora: serde_json::Value = wire::read_value(r, &S_STANDARD_NAME_1)?;
        let doc: serde_json::Value = wire::read_value(r, &S_STANDARD_NAME_2)?;
        let file_name: serde_json::Value = wire::read_value(r, &S_STANDARD_NAME_3)?;
        let role: serde_json::Value = wire::read_value(r, &S_STANDARD_NAME_4)?;
        let version: serde_json::Value = wire::read_value(r, &S_STANDARD_NAME_5)?;
        let out = &port::standard_name(hoy, ahora, doc, file_name, role, version)?;
        wire::write_value(w, out, &S_STANDARD_NAME_OUT)?;
        Ok(())
    })
}

static S_ASIGNAR_CODIGOS_1: wire::Schema = wire::Schema::Dyn;
static S_ASIGNAR_CODIGOS_2: wire::Schema = wire::Schema::Dyn;
static S_ASIGNAR_CODIGOS_3: wire::Schema = wire::Schema::Dyn;
static S_ASIGNAR_CODIGOS_OUT: wire::Schema = wire::Schema::Dyn;

/// `asignarCodigos` over the binary wire.
#[wasm_bindgen(js_name = "asignarCodigosWire")]
pub fn asignar_codigos_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let drafts: serde_json::Value = wire::read_value(r, &S_ASIGNAR_CODIGOS_1)?;
        let existentes: serde_json::Value = wire::read_value(r, &S_ASIGNAR_CODIGOS_2)?;
        let siglas: serde_json::Value = wire::read_value(r, &S_ASIGNAR_CODIGOS_3)?;
        let out = &port::asignar_codigos(hoy, drafts, existentes, siglas)?;
        wire::write_value(w, out, &S_ASIGNAR_CODIGOS_OUT)?;
        Ok(())
    })
}

static S_ANALIZAR_FILAS_CRONOGRAMA_1: wire::Schema = wire::Schema::Dyn;
static S_ANALIZAR_FILAS_CRONOGRAMA_2: wire::Schema = wire::Schema::Dyn;
static S_ANALIZAR_FILAS_CRONOGRAMA_3: wire::Schema = wire::Schema::Dyn;
static S_ANALIZAR_FILAS_CRONOGRAMA_OUT: wire::Schema = wire::Schema::Dyn;

/// `analizarFilasCronograma` over the binary wire.
#[wasm_bindgen(js_name = "analizarFilasCronogramaWire")]
pub fn analizar_filas_cronograma_wire(len: u32) -> Result<u32, JsError> {
    wire_io(len, |r, w| {
        let hoy: String = r.string16()?;
        let rows: serde_json::Value = wire::read_value(r, &S_ANALIZAR_FILAS_CRONOGRAMA_1)?;
        let file: serde_json::Value = wire::read_value(r, &S_ANALIZAR_FILAS_CRONOGRAMA_2)?;
        let kind_hint: serde_json::Value = wire::read_value(r, &S_ANALIZAR_FILAS_CRONOGRAMA_3)?;
        let out = &port::analizar_filas_cronograma(hoy, rows, file, kind_hint)?;
        wire::write_value(w, out, &S_ANALIZAR_FILAS_CRONOGRAMA_OUT)?;
        Ok(())
    })
}
