//! Cifras del simulacro de retiro (js/retiro.js): recuperado, consumido, distribuido, en almacén
//! y la numeración de cartas y órdenes. Lo que en JS tiraría error devuelve Err y decide el JS.

use crate::js::{campo, js_str, num_str, to_num, truthy};
use serde_json::Value;

/// `+v || 0`
fn num(v: Option<&Value>) -> f64 {
    let x = to_num(v);
    if x.is_nan() || x == 0.0 { 0.0 } else { x }
}

/// `Math.max(a, b)`: NaN si alguno lo es; +0 gana a −0.
fn jsmax(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a == 0.0 && b == 0.0 {
        if a.is_sign_positive() { a } else { b }
    } else {
        a.max(b)
    }
}

/// `r.dests || []`; `r` null o un destinatario null harían tirar al JS.
fn dests(r: &Value) -> Result<Vec<&Value>, String> {
    if r.is_null() {
        return Err("retiro null".into());
    }
    let d = campo(r, "dests");
    if !truthy(d) {
        return Ok(Vec::new());
    }
    let a = d.and_then(Value::as_array).ok_or("dests no es lista")?;
    if a.iter().any(Value::is_null) {
        return Err("destinatario null".into());
    }
    Ok(a.iter().collect())
}

pub fn consumida(d: &Value) -> Result<f64, String> {
    if d.is_null() {
        return Err("destinatario null".into());
    }
    Ok(jsmax(0.0, num(campo(d, "entregada")) - num(campo(d, "stock"))))
}

pub fn recuperado(r: &Value) -> Result<f64, String> {
    Ok(dests(r)?.iter().fold(0.0, |a, d| a + num(campo(d, "stock"))))
}

pub fn distribuida(r: &Value) -> Result<f64, String> {
    let ds = dests(r)?;
    match campo(r, "distribuida") {
        Some(v) if !v.is_null() && v != "" => Ok(num(Some(v))),
        _ => Ok(ds.iter().fold(0.0, |a, d| jsmax(a, num(campo(d, "entregada"))))),
    }
}

pub fn en_almacen(r: &Value) -> Result<f64, String> {
    Ok(dests(r)?.iter().fold(0.0, |a, d| {
        a + if campo(d, "tipo").and_then(Value::as_str) == Some("almacen") { num(campo(d, "stock")) } else { 0.0 }
    }))
}

/// `String(r.cartaFabFecha || hoy).slice(0, 4)` (unidades UTF-16, como JS).
pub fn anio(r: &Value, hoy: &str) -> Result<String, String> {
    if r.is_null() {
        return Err("retiro null".into());
    }
    let f = campo(r, "cartaFabFecha");
    let s = if truthy(f) { js_str(f) } else { hoy.to_string() };
    let u: Vec<u16> = s.encode_utf16().take(4).collect();
    String::from_utf16(&u).map_err(|_| "corta un carácter".into())
}

/// `('00' + (i + 1)).slice(-3) + '-' + anio(r)`
pub fn nro_doc(r: &Value, i: f64, hoy: &str) -> Result<String, String> {
    let s: Vec<char> = format!("00{}", num_str(i + 1.0)).chars().collect();
    let cola: String = s[s.len().saturating_sub(3)..].iter().collect();
    Ok(format!("{cola}-{}", anio(r, hoy)?))
}
