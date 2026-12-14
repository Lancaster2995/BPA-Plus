//! Núcleo de dominio de BPA Plus. Cada función repite una de js/ y se llama desde ella
//! (contracts/nucleo.md). Sin wasm-bindgen: el .wasm exporta `alloc`, `llamar` y el resultado,
//! y js/nucleo.js hace de puente. Entra y sale texto JSON. «Hoy» siempre llega desde el JS.

pub mod actas;
mod checklist_oficial;
pub mod clasificar;
pub mod codigos;
pub mod cronograma;
pub mod fechas;
pub mod js;
pub mod lector;
pub mod pptx;
pub mod retiro;
mod nfd_tabla;

use serde_json::{json, Value};
use std::cell::RefCell;

fn v(s: &str) -> Value {
    serde_json::from_str(s).unwrap_or(Value::Null)
}
fn opt(s: &str) -> Option<Value> {
    // "undefined" lo manda el JS cuando el valor no existe
    if s == "undefined" { None } else { Some(v(s)) }
}

/* ---------- funciones (las usa `llamar` y las pruebas) ---------- */

pub fn dias(iso: &str, hoy: &str) -> f64 {
    fechas::dias(opt(iso).as_ref(), hoy)
}
pub fn edoc(doc: &str, hoy: &str) -> String {
    fechas::edoc(&v(doc), hoy).into()
}
pub fn ecap(cap: &str, hoy: &str) -> String {
    fechas::ecap(&v(cap), hoy).into()
}
pub fn score_cumplimiento(docs: &str, caps: &str, insp: &str, hoy: &str) -> String {
    fechas::score_cumplimiento(&v(docs), &v(caps), &v(insp), hoy)
}
pub fn que_hacer(docs: &str, caps: &str, insp: &str, hoy: &str) -> String {
    fechas::que_hacer(&v(docs), &v(caps), &v(insp), hoy).to_string()
}
pub fn norm_txt(s: &str) -> String {
    clasificar::norm_txt(opt(s).as_ref())
}
pub fn criterio_de_doc(doc: &str, crit: &str) -> String {
    let crit: Vec<String> = serde_json::from_str(crit).unwrap_or_default();
    clasificar::criterio_de_doc(&v(doc), &crit)
}
pub fn numero_en_nombre(nombre: &str) -> f64 {
    clasificar::numero_en_nombre(nombre)
}

/// Número como lo entiende js/nucleo.js: JSON, o {"$js":"Infinity"|"NaN"|…}.
fn num(x: f64) -> Value {
    if x.is_finite() { json!(x) } else { json!({ "$js": js::num_str(x) }) }
}

/// Despacho: `{"f": nombre, "a": [argumentos en texto], "hoy": "AAAA-MM-DD"}` → resultado en texto JSON.
pub fn despachar(pedido: &str) -> Result<String, String> {
    let p: Value = serde_json::from_str(pedido).map_err(|e| e.to_string())?;
    let f = p["f"].as_str().ok_or("falta f")?;
    let hoy = p["hoy"].as_str().unwrap_or("");
    let a: Vec<&str> = p["a"].as_array().ok_or("falta a")?.iter().map(|x| x.as_str().unwrap_or("undefined")).collect();
    let arg = |i: usize| a.get(i).copied().ok_or_else(|| format!("{f}: falta el argumento {i}"));
    let texto = |s: String| -> Result<Value, String> { serde_json::from_str(&s).map_err(|e| e.to_string()) };
    let v: Value = match f {
        "version" => json!(env!("CARGO_PKG_VERSION")),
        "dias" => num(dias(arg(0)?, hoy)),
        "edoc" => json!(edoc(arg(0)?, hoy)),
        "ecap" => json!(ecap(arg(0)?, hoy)),
        "normTxt" => json!(norm_txt(arg(0)?)),
        "numeroEnNombre" => num(numero_en_nombre(arg(0)?)),
        "criterioDeDoc" => json!(criterio_de_doc(arg(0)?, arg(1)?)),
        "scoreCumplimiento" => return Ok(score_cumplimiento(arg(0)?, arg(1)?, arg(2)?, hoy)),
        "queHacer" => texto(que_hacer(arg(0)?, arg(1)?, arg(2)?, hoy))?,
        "recuperado" => num(retiro::recuperado(&v(arg(0)?))?),
        "distribuida" => num(retiro::distribuida(&v(arg(0)?))?),
        "enAlmacen" => num(retiro::en_almacen(&v(arg(0)?))?),
        "consumida" => num(retiro::consumida(&v(arg(0)?))?),
        "anio" => json!(retiro::anio(&v(arg(0)?), hoy)?),
        "nroDoc" => json!(retiro::nro_doc(&v(arg(0)?), v(arg(1)?).as_f64().ok_or("nroDoc: i no es número")?, hoy)?),
        "clave" => json!(actas::clave(&v(arg(0)?), &v(arg(1)?))?),
        "hallazgos" => actas::hallazgos(&v(arg(0)?), opt(arg(1)?).as_ref())?,
        "checklistOficial" => actas::checklist_oficial(),
        // el id (nextId, al azar) lo manda el JS
        "actaNueva" => actas::acta_nueva(opt(arg(0)?).as_ref(), &v(arg(1)?), hoy),
        "aplicarHallazgos" => actas::aplicar_hallazgos(opt(arg(0)?).as_ref())?,
        "formatoActa" => actas::formato_acta(opt(arg(0)?).as_ref(), opt(arg(1)?).as_ref(), hoy),
        "leerActa" => actas::leer_acta(opt(arg(0)?).as_ref(), &v(arg(1)?), hoy)?,
        "normalizeCode" => json!(codigos::normalize_code(opt(arg(0)?).as_ref())),
        "isStandardCode" => json!(codigos::is_standard_code(opt(arg(0)?).as_ref())),
        "codigoFromName" => json!(codigos::codigo_from_name(opt(arg(0)?).as_ref())),
        "codigoFlexible" => json!(codigos::codigo_flexible(opt(arg(0)?).as_ref(), opt(arg(1)?).as_ref())?),
        "leerCodigo" => codigos::leer_codigo(opt(arg(0)?).as_ref(), opt(arg(1)?).as_ref())?,
        "versionFromName" => num(codigos::version_from_name(opt(arg(0)?).as_ref())),
        "versionEnTexto" => num(codigos::version_en_texto(opt(arg(0)?).as_ref(), opt(arg(1)?).as_ref())),
        "finVigencia" => json!(codigos::fin_vigencia(opt(arg(0)?).as_ref())),
        "parseFechaTexto" => json!(cronograma::parse_fecha_texto(opt(arg(0)?).as_ref())),
        "tipoFromName" => codigos::tipo_from_name(opt(arg(0)?).as_ref(), opt(arg(1)?).as_ref(), opt(arg(2)?).as_ref())?,
        "areaFromName" => codigos::area_from_name(opt(arg(0)?).as_ref(), opt(arg(1)?).as_ref())?,
        // (doc, nombre del archivo, role, version, Date.now())
        "standardName" => {
            let ahora = v(arg(4)?).as_f64().ok_or("standardName: ahora no es número")?;
            json!(codigos::standard_name(opt(arg(0)?).as_ref(), opt(arg(1)?).as_ref(), opt(arg(2)?).as_ref(), opt(arg(3)?).as_ref(), ahora, hoy)?)
        }
        "asignarCodigos" => {
            let lista = |i| v(arg(i)?).as_array().cloned().ok_or_else(|| format!("asignarCodigos: el argumento {i} no es una lista"));
            codigos::asignar_codigos(&lista(0)?, &lista(1)?, opt(arg(2)?).as_ref())?
        }
        "analizarFilasCronograma" => {
            let filas = v(arg(0)?).as_array().cloned().ok_or("analizarFilasCronograma: las filas no son una lista")?;
            cronograma::analizar_filas_cronograma(&filas, opt(arg(1)?).as_ref(), opt(arg(2)?).as_ref(), hoy)?
        }
        // lector de documentos (spec 005)
        "lectorDocx" => lector::docx(v(arg(0)?).as_str().ok_or("lectorDocx: el HTML no es texto")?),
        "lectorPdf" => lector::pdf(&v(arg(0)?), opt(arg(1)?).as_ref())?,
        "lectorPagina" => lector::pagina(&v(arg(0)?))?,
        "lectorAncla" => lector::ancla(&v(arg(0)?))?,
        "lectorEstado" => lector::estado(&v(arg(0)?))?,
        "lectorXlsx" => lector::xlsx(&v(arg(0)?))?,
        "lectorXlsxPaginas" => lector::xlsx_paginas(&v(arg(0)?))?,
        "lectorPptx" => pptx::pptx(&v(arg(0)?))?,
        "lectorBuscar" => lector::buscar(&v(arg(0)?))?,
        "lectorLeido" => lector::leido(&v(arg(0)?)),
        "lectorMarcar" => lector::marcar(&v(arg(0)?), hoy)?,
        "lectorPref" => lector::pref(&v(arg(0)?)),
        "lectorPurgar" => lector::purgar(&v(arg(0)?))?,
        otro => return Err(format!("función desconocida: {otro}")),
    };
    Ok(v.to_string())
}

/* ---------- puente con JS (solo en el .wasm) ---------- */

thread_local! {
    static SALIDA: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

/// Reserva `n` bytes para que el JS escriba el pedido.
#[no_mangle]
pub extern "C" fn alloc(n: usize) -> *mut u8 {
    let mut b = Vec::<u8>::with_capacity(n);
    let p = b.as_mut_ptr();
    std::mem::forget(b);
    p
}

/// Lee el pedido (y libera su memoria), lo despacha y deja la respuesta en SALIDA.
/// Devuelve 0 si salió bien y 1 si hubo error (la respuesta es entonces el mensaje).
#[no_mangle]
pub extern "C" fn llamar(ptr: *mut u8, len: usize) -> u32 {
    // SAFETY: ptr viene de `alloc(len)` y el JS escribió exactamente len bytes.
    let bytes = unsafe { Vec::from_raw_parts(ptr, len, len) };
    let (codigo, texto) = match std::str::from_utf8(&bytes).map_err(|e| e.to_string()).and_then(despachar) {
        Ok(t) => (0, t),
        Err(e) => (1, e),
    };
    SALIDA.with(|s| *s.borrow_mut() = texto.into_bytes());
    codigo
}

#[no_mangle]
pub extern "C" fn salida_ptr() -> *const u8 {
    SALIDA.with(|s| s.borrow().as_ptr())
}

#[no_mangle]
pub extern "C" fn salida_len() -> usize {
    SALIDA.with(|s| s.borrow().len())
}
