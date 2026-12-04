//! Fechas, estados y «qué hacer ahora» (js/domain.js: dias, fLocal, edoc, ecap,
//! scoreCumplimiento, queHacer). «Hoy» siempre llega desde el JS como AAAA-MM-DD.

use crate::js::{campo, js_str, num_str, str_num, to_num, truthy};
use serde_json::{json, Value};
use std::cmp::Ordering;

const VENTANA_POR_VENCER: f64 = 60.0;
const MESES: [&str; 12] = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/// Días desde 1970-01-01 de una fecha civil (algoritmo de H. Hinnant). Acepta mes y día fuera de
/// rango y los corre, como `new Date(a, m, d)`.
fn dias_civiles(a: i64, m0: i64, d: i64) -> i64 {
    let a = a + m0.div_euclid(12);
    let m = m0.rem_euclid(12) + 1; // 1..=12
    let (y, mm) = if m <= 2 { (a - 1, m + 9) } else { (a, m - 3) };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let doy = (153 * mm + 2) / 5;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146097 + doe - 719468 + (d - 1)
}

/// `parseISOLocal`: `String(iso).slice(0,10).split('-')` → (año, mes0, día); `None` = null;
/// `Some(None)` = fecha inválida (NaN).
fn parse_iso(v: Option<&Value>) -> Option<Option<i64>> {
    if !truthy(v) {
        return None;
    }
    let s: String = js_str(v).encode_utf16().take(10).map(|u| char::from_u32(u as u32).unwrap_or('\u{fffd}')).collect();
    let p: Vec<&str> = s.split('-').collect();
    if p.len() != 3 {
        return None;
    }
    let (a, m, d) = (str_num(p[0]), str_num(p[1]), str_num(p[2]));
    if !(a.is_finite() && m.is_finite() && d.is_finite()) {
        return Some(None);
    }
    let mut a = a.trunc() as i64;
    if (0..=99).contains(&a) {
        a += 1900; // new Date(a, …) con 0 <= a <= 99 es 19aa
    }
    Some(Some(dias_civiles(a, m.trunc() as i64 - 1, d.trunc() as i64)))
}

fn hoy_n(hoy: &str) -> i64 {
    parse_iso(Some(&Value::String(hoy.into()))).flatten().expect("hoy AAAA-MM-DD")
}

/// `dias(iso)`: Infinity sin fecha, NaN si es inválida.
pub fn dias(v: Option<&Value>, hoy: &str) -> f64 {
    match parse_iso(v) {
        None => f64::INFINITY,
        Some(None) => f64::NAN,
        Some(Some(n)) => (n - hoy_n(hoy)) as f64,
    }
}

/// `fLocal(iso)`: «20 nov 2026».
pub fn f_local(v: Option<&Value>) -> String {
    if !truthy(v) {
        return String::new();
    }
    let s: String = js_str(v).encode_utf16().take(10).map(|u| char::from_u32(u as u32).unwrap_or('\u{fffd}')).collect();
    let p: Vec<&str> = s.split('-').collect();
    let parte = |i: usize| p.get(i).copied();
    let dia = parte(2).map_or(f64::NAN, str_num);
    let mes = parte(1).map_or(f64::NAN, str_num) - 1.0;
    let mes_txt = if mes >= 0.0 && mes < 12.0 && mes == mes.trunc() { MESES[mes as usize] } else { "undefined" };
    format!("{} {} {}", num_str(dia), mes_txt, parte(0).unwrap_or("undefined"))
}

pub fn edoc(d: &Value, hoy: &str) -> &'static str {
    let n = dias(campo(d, "rev"), hoy);
    if n < 0.0 {
        "vencido"
    } else if n <= VENTANA_POR_VENCER {
        "por_vencer"
    } else {
        "vigente"
    }
}

pub fn ecap(c: &Value, hoy: &str) -> &'static str {
    if campo(c, "est").and_then(Value::as_str) == Some("realizada") {
        return "realizada";
    }
    if dias(campo(c, "fecha"), hoy) < 0.0 { "vencida" } else { "pendiente" }
}

fn lista(v: &Value) -> &[Value] {
    v.as_array().map(Vec::as_slice).unwrap_or(&[])
}

/// `(i.hall || 0) > 0`
fn con_hallazgos(i: &Value) -> bool {
    let h = campo(i, "hall");
    (if truthy(h) { to_num(h) } else { 0.0 }) > 0.0
}

/// Devuelve el JSON ya escrito, con las claves en el orden del JS (serde_json las ordenaría).
pub fn score_cumplimiento(docs: &Value, caps: &Value, insp: &Value, hoy: &str) -> String {
    let (docs, caps, insp) = (lista(docs), lista(caps), lista(insp));
    let d_v = docs.iter().filter(|d| edoc(d, hoy) == "vencido").count() as i64;
    let c_v = caps.iter().filter(|c| ecap(c, hoy) == "vencida").count() as i64;
    let i_venc = insp.iter().filter(|i| !truthy(campo(i, "real")) && dias(campo(i, "prog"), hoy) < 0.0).count() as i64;
    let i_hall = insp.iter().filter(|i| truthy(campo(i, "real")) && con_hallazgos(i)).count() as i64;
    let (dt, ct, it) = (docs.len() as i64, caps.len() as i64, insp.len() as i64);
    let (docs_ok, caps_ok, insp_ok) = (dt - d_v, ct - c_v, it - i_venc - i_hall);
    let total = dt + ct + it;
    let mut score = if total > 0 {
        // Math.round: redondea .5 hacia arriba
        (((docs_ok + caps_ok + insp_ok) as f64 / total as f64) * 100.0 + 0.5).floor() as i64
    } else {
        100
    };
    score = score.clamp(0, 100);
    let (cls, msg) = if score >= 85 {
        ("good", "Cumplimiento sólido")
    } else if score >= 60 {
        ("warn", "Atención requerida")
    } else {
        ("bad", "Riesgo alto de incumplimiento")
    };
    format!(
        r#"{{"score":{score},"cls":"{cls}","msg":"{msg}","docsOK":{docs_ok},"capsOK":{caps_ok},"inspOK":{insp_ok},"docsTot":{dt},"capsTot":{ct},"inspTot":{it}}}"#
    )
}

/// Comparador de `porFecha`: `dias(a) - dias(b)`; NaN cuenta como empate (así lo trata el sort de V8).
fn por_fecha<'a>(campo_f: &'a str, hoy: &'a str) -> impl Fn(&(usize, &Value), &(usize, &Value)) -> Ordering + 'a {
    move |a, b| {
        let x = dias(campo(a.1, campo_f), hoy) - dias(campo(b.1, campo_f), hoy);
        x.partial_cmp(&0.0).unwrap_or(Ordering::Equal)
    }
}

fn fila(kind: &str, i: usize, titulo: String, sub: String, nivel: &str) -> Value {
    json!({ "kind": kind, "i": i, "titulo": titulo, "sub": sub, "nivel": nivel })
}

/// `queHacer`: mismas filas que el JS, con `i` (posición en su lista) en vez del objeto;
/// el JS vuelve a poner el objeto original.
pub fn que_hacer(docs: &Value, caps: &Value, insp: &Value, hoy: &str) -> Value {
    fn refs(v: &Value) -> Vec<(usize, &Value)> {
        lista(v).iter().enumerate().collect()
    }
    let s = |o: &Value, k: &str| js_str(campo(o, k));
    let mut out: Vec<Value> = Vec::new();

    let mut dv: Vec<_> = refs(docs).into_iter().filter(|(_, d)| edoc(d, hoy) == "vencido").collect();
    dv.sort_by(por_fecha("rev", hoy));
    for (i, d) in dv {
        out.push(fila("doc", i, format!("{} vencido", s(d, "codigo")),
            format!("{} · revisión vencida el {}", s(d, "nombre"), f_local(campo(d, "rev"))), "urgente"));
    }
    let mut cv: Vec<_> = refs(caps).into_iter().filter(|(_, c)| ecap(c, hoy) == "vencida").collect();
    cv.sort_by(por_fecha("fecha", hoy));
    for (i, c) in cv {
        out.push(fila("cap", i, format!("Capacitación «{}»", s(c, "tema")),
            format!("Fecha pasada sin realizar · {}", f_local(campo(c, "fecha"))), "urgente"));
    }
    let mut ia: Vec<_> = refs(insp).into_iter()
        .filter(|(_, x)| !truthy(campo(x, "real")) && dias(campo(x, "prog"), hoy) < 0.0).collect();
    ia.sort_by(por_fecha("prog", hoy));
    for (i, x) in ia {
        out.push(fila("insp", i, format!("Autoinspección atrasada · {}", s(x, "area")),
            format!("Programada para el {}", f_local(campo(x, "prog"))), "urgente"));
    }
    for (i, x) in refs(insp).into_iter().filter(|(_, x)| truthy(campo(x, "real")) && con_hallazgos(x)) {
        let plural = if to_num(campo(x, "hall")) > 1.0 { "s" } else { "" };
        out.push(fila("insp", i, format!("{} hallazgo{} sin cerrar", s(x, "hall"), plural),
            format!("{} · inspección del {}", s(x, "area"), f_local(campo(x, "real"))), "urgente"));
    }
    let mut pv: Vec<_> = refs(docs).into_iter().filter(|(_, d)| edoc(d, hoy) == "por_vencer").collect();
    pv.sort_by(por_fecha("rev", hoy));
    for (i, d) in pv {
        out.push(fila("doc", i, format!("{} por vencer", s(d, "codigo")),
            format!("Revisión el {}", f_local(campo(d, "rev"))), "pronto"));
    }
    let mut pi: Vec<_> = refs(insp).into_iter()
        .filter(|(_, x)| !truthy(campo(x, "real")) && dias(campo(x, "prog"), hoy) >= 0.0).collect();
    pi.sort_by(por_fecha("prog", hoy));
    if let Some((i, x)) = pi.first() {
        out.push(fila("insp", *i, "Autoinspección programada".into(),
            format!("{} · {}", s(x, "area"), f_local(campo(x, "prog"))), "agenda"));
    }
    let mut pc: Vec<_> = refs(caps).into_iter().filter(|(_, c)| ecap(c, hoy) == "pendiente").collect();
    pc.sort_by(por_fecha("fecha", hoy));
    if let Some((i, c)) = pc.first() {
        out.push(fila("cap", *i, format!("Capacitación «{}»", s(c, "tema")), f_local(campo(c, "fecha")), "agenda"));
    }
    Value::Array(out)
}

#[cfg(test)]
mod t {
    use super::*;
    use serde_json::json;
    #[test]
    fn fechas() {
        let h = "2026-12-03";
        assert_eq!(dias(Some(&json!("2026-12-03")), h), 0.0);
        assert_eq!(dias(Some(&json!("2026-11-30")), h), -3.0);
        assert_eq!(dias(Some(&json!("2027-01-01")), h), 29.0);
        assert!(dias(None, h).is_infinite());
        assert!(dias(Some(&json!("2026-xx-01")), h).is_nan());
        assert_eq!(f_local(Some(&json!("2026-11-05"))), "5 nov 2026");
        assert_eq!(edoc(&json!({"rev": "2027-02-01"}), h), "por_vencer");
        assert_eq!(edoc(&json!({"rev": "2027-02-02"}), h), "vigente");
        assert_eq!(edoc(&json!({}), h), "vigente");
        assert_eq!(ecap(&json!({"fecha": "2026-12-02"}), h), "vencida");
    }
}
