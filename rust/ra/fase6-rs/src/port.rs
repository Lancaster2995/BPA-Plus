//! Port de `rust/ra/fase6/`: cada función le pregunta al núcleo (`bpa_nucleo::despachar`, el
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

fn uno(hoy: &str, f: &str, x: &Value) -> Result<Value, String> {
    llamar(hoy, f, &[x])
}
/// Objeto simple (no lista, no null, no un valor especial de JS).
fn simple(x: &Value) -> bool {
    x.as_object()
        .is_some_and(|o| !(o.len() == 1 && o.keys().any(|k| k.starts_with('$'))))
}
fn exige(ok: bool) -> Result<(), String> {
    if ok { Ok(()) } else { Err(FALLA.into()) }
}

pub fn normalize_code(hoy: String, value: Value) -> Result<Value, String> {
    uno(&hoy, "normalizeCode", &value)
}
pub fn is_standard_code(hoy: String, value: Value) -> Result<Value, String> {
    uno(&hoy, "isStandardCode", &value)
}
pub fn codigo_from_name(hoy: String, name: Value) -> Result<Value, String> {
    uno(&hoy, "codigoFromName", &name)
}
pub fn codigo_flexible(hoy: String, name: Value, siglas: Value) -> Result<Value, String> {
    llamar(&hoy, "codigoFlexible", &[&name, &siglas])
}
/// drive.js manda siempre las siglas.
pub fn leer_codigo(hoy: String, codigo: Value, siglas: Value) -> Result<Value, String> {
    hoy_valido(&hoy)?;
    exige(!js::is_undefined(&siglas) && bpa_nucleo::js::truthy(Some(&siglas)))?;
    llamar(&hoy, "leerCodigo", &[&codigo, &siglas])
}
pub fn version_from_name(hoy: String, name: Value) -> Result<Value, String> {
    uno(&hoy, "versionFromName", &name)
}
pub fn version_en_texto(hoy: String, text: Value, codigo: Value) -> Result<Value, String> {
    llamar(&hoy, "versionEnTexto", &[&text, &codigo])
}
pub fn fin_vigencia(hoy: String, text: Value) -> Result<Value, String> {
    uno(&hoy, "finVigencia", &text)
}
pub fn parse_fecha_texto(hoy: String, s: Value) -> Result<Value, String> {
    uno(&hoy, "parseFechaTexto", &s)
}
pub fn tipo_from_name(
    hoy: String,
    name: Value,
    siglas: Value,
    criterios: Value,
) -> Result<Value, String> {
    llamar(&hoy, "tipoFromName", &[&name, &siglas, &criterios])
}
pub fn area_from_name(hoy: String, name: Value, siglas: Value) -> Result<Value, String> {
    llamar(&hoy, "areaFromName", &[&name, &siglas])
}
/// drive.js manda el nombre del archivo y `Date.now()`.
pub fn standard_name(
    hoy: String,
    ahora: Value,
    doc: Value,
    file_name: Value,
    role: Value,
    version: Value,
) -> Result<Value, String> {
    hoy_valido(&hoy)?;
    exige(ahora.is_number() || ahora.get("$num").is_some())?;
    viaja(&ahora).ok_or(FALLA)?;
    llamar(
        &hoy,
        "standardName",
        &[&doc, &file_name, &role, &version, &ahora],
    )
}
/// drive.js manda los borradores y los guardados como objetos y las siglas de la droguería.
pub fn asignar_codigos(
    hoy: String,
    drafts: Value,
    existentes: Value,
    siglas: Value,
) -> Result<Value, String> {
    hoy_valido(&hoy)?;
    let lista = |x: &Value| x.as_array().is_some_and(|a| a.iter().all(simple));
    exige(lista(&drafts) && lista(&existentes) && simple(&siglas))?;
    llamar(&hoy, "asignarCodigos", &[&drafts, &existentes, &siglas])
}
/// drive.js manda las filas (listas, o vacías) y el archivo con su id.
pub fn analizar_filas_cronograma(
    hoy: String,
    rows: Value,
    file: Value,
    kind_hint: Value,
) -> Result<Value, String> {
    hoy_valido(&hoy)?;
    let filas = rows.as_array().is_some_and(|a| {
        a.iter()
            .all(|r| r.is_array() || !bpa_nucleo::js::truthy(Some(r)) || js::is_undefined(r))
    });
    exige(filas && simple(&file) && file.get("id").is_some_and(Value::is_string))?;
    llamar(&hoy, "analizarFilasCronograma", &[&rows, &file, &kind_hint])
}

#[cfg(test)]
mod t {
    use super::*;
    use serde_json::json;
    #[test]
    fn guardas() {
        let h = || "2026-12-03".to_string();
        assert_eq!(
            leer_codigo(h(), json!("POE-1"), json!(null)).unwrap_err(),
            FALLA
        );
        assert_eq!(
            asignar_codigos(h(), json!([1]), json!([]), json!({})).unwrap_err(),
            FALLA
        );
        assert_eq!(
            analizar_filas_cronograma(h(), json!([]), json!({ "id": 3 }), json!(null)).unwrap_err(),
            FALLA
        );
        assert!(simple(&json!({ "a": 1 })) && !simple(&json!({ "$undefined": true })));
        assert_eq!(
            codigo_from_name(h(), json!("F-ALM-002")).unwrap(),
            json!("F-ALM-002")
        );
    }
}
