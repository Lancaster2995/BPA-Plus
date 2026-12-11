//! Port de `rust/ra/fase4/`: cada función le pregunta al núcleo (`bpa_nucleo::despachar`, el
//! mismo código que corre en `js/rust/bpa_nucleo.wasm`) como lo hace `js/nucleo.js`. Lo que
//! nucleo.js no manda a Rust (FALLA) vuelve como el error `FALLA`, igual que en el shim.

#![forbid(unsafe_code)]

use crate::js;
use serde_json::{Map, Value};

/// Error de `nucleo.js` para un valor que no viaja: la app lo resuelve con el JS.
const FALLA: &str = "Error: FALLA";

/// `JSON.stringify(x, guarda)` de nucleo.js: `None` si el valor no viaja.
fn viaja(v: &Value) -> Option<Value> {
    match v {
        Value::Array(a) => a
            .iter()
            .map(|x| if js::is_undefined(x) { None } else { viaja(x) })
            .collect::<Option<Vec<_>>>()
            .map(Value::Array),
        Value::Object(o) if o.len() == 1 && o.keys().any(|k| k.starts_with('$')) => {
            if js::is_undefined(v) {
                Some(v.clone())
            } else {
                None
            }
        }
        Value::Object(o) => {
            let mut m = Map::new();
            for (k, x) in o {
                // JSON.stringify quita las claves con undefined
                if !js::is_undefined(x) {
                    m.insert(k.clone(), viaja(x)?);
                }
            }
            Some(Value::Object(m))
        }
        _ => Some(v.clone()),
    }
}

/// `fijarHoy` del shim: el JS manda un día real AAAA-MM-DD; otro valor no viaja.
fn hoy_valido(hoy: &str) -> Result<(), String> {
    let b = hoy.as_bytes();
    let forma = b.len() == 10
        && b[4] == b'-'
        && b[7] == b'-'
        && b[0] != b'0'
        && b.iter()
            .enumerate()
            .all(|(i, c)| i == 4 || i == 7 || c.is_ascii_digit());
    if !forma {
        return Err(FALLA.into());
    }
    let n = |r: std::ops::Range<usize>| hoy[r].parse::<u32>().unwrap_or(0);
    let (y, m, d) = (n(0..4), n(5..7), n(8..10));
    let bisiesto = y % 4 == 0 && (y % 100 != 0 || y % 400 == 0);
    let dim = match m {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if bisiesto => 29,
        2 => 28,
        _ => 0,
    };
    if d == 0 || d > dim {
        Err(FALLA.into())
    } else {
        Ok(())
    }
}

/// Números del núcleo (`{"$js":"Infinity"}`) como los entiende el puente de rust-anything.
fn numeros(v: Value) -> Value {
    match v {
        Value::Number(n) => js::number(n.as_f64().unwrap_or(f64::NAN)),
        Value::Array(a) => Value::Array(a.into_iter().map(numeros).collect()),
        Value::Object(o) => match o.get("$js").and_then(Value::as_str) {
            Some(x) if o.len() == 1 => js::number(bpa_nucleo::js::str_num(x)),
            _ => Value::Object(o.into_iter().map(|(k, x)| (k, numeros(x))).collect()),
        },
        otro => otro,
    }
}

/// Lo que hace `nucleo.llamar(f, args, hoy)`.
fn llamar(hoy: &str, f: &str, args: &[&Value]) -> Result<Value, String> {
    hoy_valido(hoy)?;
    let mut a = Vec::new();
    for x in args {
        a.push(if js::is_undefined(x) {
            "undefined".to_string()
        } else {
            viaja(x).ok_or(FALLA)?.to_string()
        });
    }
    let pedido = serde_json::json!({ "f": f, "a": a, "hoy": hoy }).to_string();
    let t = bpa_nucleo::despachar(&pedido)?;
    serde_json::from_str(&t)
        .map(numeros)
        .map_err(|e| e.to_string())
}

pub fn recuperado(hoy: String, retiro: Value) -> Result<Value, String> {
    llamar(&hoy, "recuperado", &[&retiro])
}
pub fn distribuida(hoy: String, retiro: Value) -> Result<Value, String> {
    llamar(&hoy, "distribuida", &[&retiro])
}
pub fn en_almacen(hoy: String, retiro: Value) -> Result<Value, String> {
    llamar(&hoy, "enAlmacen", &[&retiro])
}
pub fn consumida(hoy: String, d: Value) -> Result<Value, String> {
    llamar(&hoy, "consumida", &[&d])
}
pub fn anio(hoy: String, retiro: Value) -> Result<Value, String> {
    llamar(&hoy, "anio", &[&retiro])
}
/// retiro.js manda a Rust solo un índice numérico.
pub fn nro_doc(hoy: String, retiro: Value, i: Value) -> Result<Value, String> {
    hoy_valido(&hoy)?;
    if !i.is_number() {
        return Err(FALLA.into());
    }
    llamar(&hoy, "nroDoc", &[&retiro, &i])
}
/// domain.js manda a Rust solo `{seccion}` y un índice numérico.
pub fn clave(hoy: String, sec: Value, i: Value) -> Result<Value, String> {
    hoy_valido(&hoy)?;
    if !i.is_number() {
        return Err(FALLA.into());
    }
    if sec.is_null() || js::is_undefined(&sec) {
        return Err("TypeError: Cannot read properties of null (reading 'seccion')".into());
    }
    let mut s = Map::new();
    if let Some(x) = sec.get("seccion").filter(|x| !js::is_undefined(x)) {
        s.insert("seccion".into(), x.clone());
    }
    llamar(&hoy, "clave", &[&Value::Object(s), &i])
}
/// domain.js manda el checklist del acta (o el oficial, que arma el JS) y las respuestas.
pub fn hallazgos(hoy: String, checklist: Value, respuestas: Value) -> Result<Value, String> {
    hoy_valido(&hoy)?;
    if !bpa_nucleo::js::truthy(Some(&checklist)) || js::is_undefined(&checklist) {
        return Err(FALLA.into());
    }
    llamar(&hoy, "hallazgos", &[&checklist, &respuestas])
}

#[cfg(test)]
mod t {
    use super::*;
    #[test]
    fn guardas() {
        let h = || "2026-12-03".to_string();
        assert!(
            clave(h(), Value::Null, serde_json::json!(1))
                .unwrap_err()
                .starts_with("TypeError")
        );
        assert_eq!(
            nro_doc(h(), serde_json::json!({}), serde_json::json!("1")).unwrap_err(),
            FALLA
        );
        assert_eq!(
            hallazgos(h(), serde_json::json!(""), Value::Null).unwrap_err(),
            FALLA
        );
        assert!(viaja(&serde_json::json!([1, { "$undefined": true }])).is_none());
    }
}
