//! Semántica de JavaScript que el núcleo necesita para dar lo mismo que el JS original:
//! `String(x)`, `+x`, «truthy» y cómo JS escribe un número.

use serde_json::Value;

/// `String(x)` / `x + ''`. `None` es `undefined` (la clave no estaba).
pub fn js_str(v: Option<&Value>) -> String {
    match v {
        None => "undefined".into(),
        Some(Value::Null) => "null".into(),
        Some(Value::Bool(b)) => b.to_string(),
        Some(Value::Number(n)) => num_str(n.as_f64().unwrap_or(f64::NAN)),
        Some(Value::String(s)) => s.clone(),
        Some(Value::Array(a)) => a
            .iter()
            .map(|x| if x.is_null() { String::new() } else { js_str(Some(x)) })
            .collect::<Vec<_>>()
            .join(","),
        Some(Value::Object(_)) => "[object Object]".into(),
    }
}

/// `(x || '').toString()`: lo falso se vuelve cadena vacía.
pub fn js_str_o_vacio(v: Option<&Value>) -> String {
    if truthy(v) { js_str(v) } else { String::new() }
}

pub fn truthy(v: Option<&Value>) -> bool {
    match v {
        None | Some(Value::Null) => false,
        Some(Value::Bool(b)) => *b,
        Some(Value::Number(n)) => n.as_f64().map_or(false, |f| f != 0.0 && !f.is_nan()),
        Some(Value::String(s)) => !s.is_empty(),
        Some(_) => true,
    }
}

/// `+x` (ToNumber).
pub fn to_num(v: Option<&Value>) -> f64 {
    match v {
        None => f64::NAN,
        Some(Value::Null) => 0.0,
        Some(Value::Bool(b)) => if *b { 1.0 } else { 0.0 },
        Some(Value::Number(n)) => n.as_f64().unwrap_or(f64::NAN),
        Some(Value::String(s)) => str_num(s),
        Some(Value::Array(a)) if a.is_empty() => 0.0,
        Some(Value::Array(a)) if a.len() == 1 => to_num(Some(&Value::String(js_str(Some(&a[0]))))),
        Some(_) => f64::NAN,
    }
}

/// `+s` para una cadena: decimal con signo y exponente, `Infinity`; vacío → 0; lo demás → NaN.
// ponytail: no reconoce 0x/0o/0b; ninguna fecha ni cantidad de la app los usa.
pub fn str_num(s: &str) -> f64 {
    let t = s.trim_matches(|c: char| c.is_whitespace() || c == '\u{feff}');
    if t.is_empty() {
        return 0.0;
    }
    let (signo, resto) = match t.as_bytes()[0] {
        b'+' => (1.0, &t[1..]),
        b'-' => (-1.0, &t[1..]),
        _ => (1.0, t),
    };
    if resto == "Infinity" {
        return signo * f64::INFINITY;
    }
    let ok = !resto.is_empty()
        && resto.bytes().all(|b| b.is_ascii_digit() || matches!(b, b'.' | b'e' | b'E' | b'+' | b'-'))
        && resto.bytes().any(|b| b.is_ascii_digit());
    if !ok {
        return f64::NAN;
    }
    resto.parse::<f64>().map(|x| signo * x).unwrap_or(f64::NAN)
}

/// Cómo escribe JS un número (`String(n)`).
// ponytail: los no enteros usan el formato de Rust; difiere de JS solo con exponentes (>=1e21).
pub fn num_str(n: f64) -> String {
    if n.is_nan() {
        "NaN".into()
    } else if n.is_infinite() {
        if n > 0.0 { "Infinity".into() } else { "-Infinity".into() }
    } else if n == n.trunc() && n.abs() < 1e21 {
        format!("{}", n as i128)
    } else {
        format!("{}", n)
    }
}

/// Clave de un objeto JSON, como `obj.clave` (sin la clave → `None` = undefined).
pub fn campo<'a>(o: &'a Value, clave: &str) -> Option<&'a Value> {
    o.as_object().and_then(|m| m.get(clave))
}

/// Espacio en blanco de JS (`\s`, `trim`): no es el de Rust (U+0085 no, U+FEFF sí).
pub fn blanco(c: char) -> bool {
    matches!(c, '\t' | '\n' | '\u{b}' | '\u{c}' | '\r' | ' ' | '\u{a0}' | '\u{1680}' | '\u{2000}'..='\u{200a}' | '\u{2028}' | '\u{2029}' | '\u{202f}' | '\u{205f}' | '\u{3000}' | '\u{feff}')
}
/// `\s` de JS dentro de una clase de fancy-regex.
pub const S: &str = r"\t\n\x0B\x0C\r \x{A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}\x{FEFF}";
/// `s.trim()`
pub fn trim(s: &str) -> &str {
    s.trim_matches(blanco)
}
/// `s.length` (unidades UTF-16).
pub fn largo(s: &str) -> usize {
    s.encode_utf16().count()
}
/// `s.slice(a, b)` en unidades UTF-16 (`b` = `None` hasta el final; negativos desde el final).
pub fn slice(s: &str, a: isize, b: Option<isize>) -> String {
    let u: Vec<u16> = s.encode_utf16().collect();
    let n = u.len() as isize;
    let fija = |x: isize| if x < 0 { (n + x).max(0) } else { x.min(n) } as usize;
    let (a, b) = (fija(a), fija(b.unwrap_or(n)));
    if a >= b { String::new() } else { String::from_utf16_lossy(&u[a..b]) }
}
/// `s.padStart(n, '0')`
pub fn pad0(s: &str, n: usize) -> String {
    let l = largo(s);
    if l >= n { s.to_string() } else { "0".repeat(n - l) + s }
}

fn indice(k: &str) -> Option<usize> {
    if k == "0" || (!k.starts_with('0') && !k.is_empty() && k.bytes().all(|b| b.is_ascii_digit())) {
        k.parse::<u32>().ok().filter(|&n| n != u32::MAX).map(|n| n as usize)
    } else {
        None
    }
}
/// `v[k]`: lanza el TypeError de JS si `v` es null o undefined.
pub fn prop(v: Option<&Value>, k: &str) -> Result<Option<Value>, String> {
    Ok(match v {
        None | Some(Value::Null) => {
            let que = if v.is_none() { "undefined" } else { "null" };
            return Err(format!("TypeError: Cannot read properties of {que} (reading '{k}')"));
        }
        Some(Value::Object(m)) => m.get(k).cloned(),
        Some(Value::Array(a)) if k == "length" => Some(Value::from(a.len())),
        Some(Value::Array(a)) => indice(k).and_then(|i| a.get(i).cloned()),
        Some(Value::String(s)) if k == "length" => Some(Value::from(largo(s))),
        Some(Value::String(s)) => indice(k).filter(|&i| i < largo(s)).map(|i| Value::from(slice(s, i as isize, Some(i as isize + 1)))),
        Some(_) => None,
    })
}
/// `Object.keys(v)`, en el orden de JS: primero los índices de menor a mayor, luego el resto.
pub fn claves(v: Option<&Value>) -> Result<Vec<String>, String> {
    Ok(match v {
        None | Some(Value::Null) => return Err("TypeError: Cannot convert undefined or null to object".into()),
        Some(Value::Object(m)) => {
            let mut ks: Vec<String> = m.keys().cloned().collect();
            ks.sort_by_key(|k| indice(k).map_or((1, 0), |i| (0, i)));
            ks
        }
        Some(Value::Array(a)) => (0..a.len()).map(|i| i.to_string()).collect(),
        Some(Value::String(s)) => (0..largo(s)).map(|i| i.to_string()).collect(),
        Some(_) => vec![],
    })
}
/// `a === b` para lo que sale de JSON (dos objetos nunca son el mismo).
pub fn identico(a: Option<&Value>, b: Option<&Value>) -> bool {
    match (a, b) {
        (None, None) => true,
        (Some(Value::Number(x)), Some(Value::Number(y))) => x.as_f64() == y.as_f64(),
        (Some(x @ (Value::Null | Value::Bool(_) | Value::String(_))), Some(y)) => x == y,
        _ => false,
    }
}

#[cfg(test)]
mod t {
    use super::*;
    use serde_json::json;
    #[test]
    fn basicos() {
        assert_eq!(js_str(None), "undefined");
        assert_eq!(js_str(Some(&json!(3))), "3");
        assert_eq!(js_str(Some(&json!(1.5))), "1.5");
        assert!(str_num("abc").is_nan());
        assert_eq!(str_num(" 12 "), 12.0);
        assert_eq!(str_num(""), 0.0);
        assert!(!truthy(Some(&json!(0))));
        assert!(truthy(Some(&json!("0"))));
    }
}
