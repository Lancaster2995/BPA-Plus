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
