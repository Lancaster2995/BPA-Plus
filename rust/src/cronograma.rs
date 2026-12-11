//! Lector local del cronograma (js/drive.js: parseFechaTexto, analizarFilasCronograma): filas
//! de una hoja o de las tablas de un Word → capacitaciones y autoinspecciones con su fecha.

use crate::clasificar::{norm_txt, norm_txt_str};
use crate::codigos::{captura, grupo, re, tiene_palabra, B};
use crate::js::{self, identico, js_str, js_str_o_vacio, largo, num_str, pad0, prop, to_num, truthy};
use fancy_regex::Regex;
use serde_json::{json, Map, Value};
use std::collections::HashMap;
use std::sync::LazyLock;

/// `MESES_IDX[x]`
fn mes(x: &str) -> Option<u32> {
    let m = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
    if x == "sep" {
        return Some(9);
    }
    m.iter().position(|&y| y == x).map(|i| i as u32 + 1)
}
fn dos(n: f64) -> String {
    pad0(&num_str(n), 2)
}
fn n(s: &str) -> f64 {
    js::str_num(s)
}

pub fn parse_fecha_texto(v: Option<&Value>) -> Option<String> {
    static ISO: LazyLock<Regex> = LazyLock::new(|| re(&format!("{B}(20[0-9]{{2}})-([0-9]{{1,2}})-([0-9]{{1,2}}){B}")));
    static DMA: LazyLock<Regex> = LazyLock::new(|| re(r"([0-9]{1,2})[./-]([0-9]{1,2})[./-]([0-9]{2,4})"));
    static DE: LazyLock<Regex> = LazyLock::new(|| {
        let s = js::S;
        re(&format!(r"([0-9]{{1,2}})[{s}]+de[{s}]+([a-záéíóú]+)[{s}]+de[{s}]+([0-9]{{4}})"))
    });
    static ABREV: LazyLock<Regex> = LazyLock::new(|| {
        let s = js::S;
        re(&format!(r"([0-9]{{1,2}})[{s}]+(ene|feb|mar|abr|may|jun|jul|ago|set|sep|oct|nov|dic)[a-z]*[{s}]+(20[0-9]{{2}})"))
    });
    if !truthy(v) {
        return None;
    }
    let s = js_str(v);
    let s = js::trim(&s);
    if let Some(m) = captura(&ISO, s) {
        return Some(format!("{}-{}-{}", grupo(&m, 1), dos(n(grupo(&m, 2))), dos(n(grupo(&m, 3)))));
    }
    if let Some(m) = captura(&DMA, s) {
        let (d, mo, mut y) = (n(grupo(&m, 1)), n(grupo(&m, 2)), n(grupo(&m, 3)));
        if y < 100.0 {
            y += 2000.0;
        }
        if (1.0..=12.0).contains(&mo) && (1.0..=31.0).contains(&d) {
            return Some(format!("{}-{}-{}", num_str(y), dos(mo), dos(d)));
        }
    }
    let bajo = s.to_lowercase();
    if let Some(m) = captura(&DE, &bajo) {
        if let Some(i) = mes(&js::slice(grupo(&m, 2), 0, Some(3))) {
            return Some(format!("{}-{}-{}", grupo(&m, 3), dos(f64::from(i)), dos(n(grupo(&m, 1)))));
        }
    }
    let norm = norm_txt_str(s);
    let m = captura(&ABREV, &norm)?;
    Some(format!("{}-{}-{}", grupo(&m, 3), dos(f64::from(mes(grupo(&m, 2))?)), dos(n(grupo(&m, 1)))))
}

const ENCABEZADO: &[&str] = &["tema", "curso", "area", "frecuencia", "periodicidad", "fecha", "actividad", "capacitacion", "responsable", "dirigido", "personal", "sector", "proceso"];

/// `(row || []).join(' ')`
fn unir(fila: &[Value]) -> String {
    fila.iter().map(|x| if x.is_null() { String::new() } else { js_str(Some(x)) }).collect::<Vec<_>>().join(" ")
}

struct Lector {
    headers: Vec<Option<Value>>,
    months: HashMap<usize, u32>,
    year: f64,
}

impl Lector {
    /// `cell(row, re)`: la celda de la primera columna cuyo encabezado nombra una de las palabras.
    fn cell(&self, fila: &[Value], palabras: &[&str]) -> Option<Value> {
        for (i, h) in self.headers.iter().enumerate() {
            if tiene_palabra(&norm_txt(h.as_ref().filter(|x| truthy(Some(x)))), palabras) {
                return fila.get(i).cloned();
            }
        }
        Some(json!(""))
    }
    /// Todas las fechas de la fila: una explícita, o una por cada mes marcado (X, ✓ o el día).
    fn dates_for(&self, fila: &[Value]) -> Vec<String> {
        if let Some(f) = parse_fecha_texto(self.cell(fila, &["fecha"]).as_ref()) {
            return vec![f];
        }
        let mut out = Vec::new();
        for (i, v) in fila.iter().enumerate() {
            if let Some(f) = parse_fecha_texto(Some(v)) {
                return vec![f];
            }
            let Some(&m) = self.months.get(&i) else { continue };
            let t = js_str(Some(v));
            let t = js::trim(&t);
            if v.is_null() || t.is_empty() {
                continue;
            }
            let mut dia = if (1..=2).contains(&t.len()) && t.bytes().all(|b| b.is_ascii_digit()) { to_num(Some(v)) } else { 1.0 };
            if !(1.0..=31.0).contains(&dia) {
                dia = 1.0;
            }
            out.push(format!("{}-{}-{}", num_str(self.year), dos(f64::from(m)), dos(dia)));
        }
        out
    }
}

/// `kindHint`: qué es el cronograma cuando ni el nombre ni el contenido lo dicen.
pub fn analizar_filas_cronograma(rows: &[Value], file: Option<&Value>, kind_hint: Option<&Value>, hoy: &str) -> Result<Value, String> {
    static ANIO: LazyLock<Regex> = LazyLock::new(|| re(&format!("{B}(20[0-9]{{2}}){B}")));
    static AUTO_I: LazyLock<Regex> = LazyLock::new(|| re(&format!("{}[{}]*{}", crate::codigos::ci("auto"), js::S, crate::codigos::ci("inspe"))));
    static AUTO: LazyLock<Regex> = LazyLock::new(|| re(&format!("auto[{}]*inspeccion", js::S)));
    static CAPACIT: LazyLock<Regex> = LazyLock::new(|| re(r"cronograma[^\n\r\x{2028}\x{2029}]*capacit|capacitacion"));
    let vacia: Vec<Value> = Vec::new();
    let filas: Vec<&[Value]> = rows.iter().map(|r| r.as_array().map_or(vacia.as_slice(), Vec::as_slice)).collect();
    let all_text = filas.iter().take(20).map(|f| unir(f)).collect::<Vec<_>>().join(" ");
    let nombre = js_str_o_vacio(prop(file, "name")?.as_ref());
    let year = captura(&ANIO, &nombre).or_else(|| captura(&ANIO, &all_text)).map(|m| n(grupo(&m, 1))).filter(|y| *y != 0.0);
    let year = year.unwrap_or_else(|| n(&hoy[..4]));
    let mut kind = if AUTO_I.is_match(&nombre).unwrap_or(false) {
        json!("inspecciones")
    } else if truthy(kind_hint) {
        kind_hint.cloned().unwrap_or(Value::Null)
    } else {
        json!("capacitaciones")
    };
    let id = prop(file, "id")?;
    let enlace = prop(file, "webViewLink")?.filter(|x| truthy(Some(x)));
    let url = enlace.unwrap_or_else(|| json!(format!("https://drive.google.com/file/d/{}/view", js_str(id.as_ref()))));
    let fuente = |o: &mut Map<String, Value>| {
        if let Some(id) = &id {
            o.insert("driveFileId".into(), id.clone());
        }
        o.insert("driveUrl".into(), url.clone());
    };
    let mut lec = Lector { headers: Vec::new(), months: HashMap::new(), year };
    let (mut caps, mut insp) = (Vec::new(), Vec::new());
    for fila in filas {
        let line = norm_txt_str(&unir(fila));
        let es_auto = AUTO.is_match(&line).unwrap_or(false);
        if es_auto {
            kind = json!("inspecciones");
        } else if CAPACIT.is_match(&line).unwrap_or(false) {
            kind = json!("capacitaciones");
        }
        let mut meses_fila = 0;
        for (i, v) in fila.iter().enumerate() {
            let t = norm_txt(Some(v).filter(|x| truthy(Some(x))));
            if let Some(m) = mes(&js::slice(&t, 0, Some(3))).filter(|_| largo(&t) <= 10) {
                lec.months.insert(i, m);
                meses_fila += 1;
            }
        }
        let fechas = if !lec.headers.is_empty() && meses_fila == 0 { lec.dates_for(fila) } else { Vec::new() };
        if meses_fila >= 3 || (fechas.is_empty() && tiene_palabra(&line, ENCABEZADO)) {
            for (i, v) in fila.iter().enumerate() {
                if !js::trim(&js_str_o_vacio(Some(v))).is_empty() {
                    if lec.headers.len() <= i {
                        lec.headers.resize(i + 1, None);
                    }
                    lec.headers[i] = Some(v.clone());
                }
            }
            continue;
        }
        if lec.headers.is_empty() || fechas.is_empty() {
            continue;
        }
        let texto = |x: Option<Value>| js::trim(&js_str_o_vacio(x.as_ref())).to_string();
        for fecha in fechas {
            if identico(Some(&kind), Some(&json!("inspecciones"))) {
                let mut area = texto(lec.cell(fila, &["area", "sector", "proceso", "unidad", "zona"]));
                if area.is_empty() {
                    let primera = fila.iter().find(|v| largo(js::trim(&js_str_o_vacio(Some(v)))) > 2);
                    area = primera.map_or(String::new(), |v| js::trim(&js_str(Some(v))).to_string());
                }
                if !area.is_empty() {
                    let mut o = Map::new();
                    o.insert("area".into(), json!(area));
                    o.insert("prog".into(), json!(fecha));
                    fuente(&mut o);
                    insp.push(Value::Object(o));
                }
            } else {
                let o_bien = |x: Option<Value>, si_no: &str| x.filter(|v| truthy(Some(v))).unwrap_or_else(|| json!(si_no));
                let tema = texto(lec.cell(fila, &["tema", "curso", "actividad", "capacitacion", "nombre"]));
                let area = texto(Some(o_bien(lec.cell(fila, &["area", "dirigido", "personal", "publico", "unidad"]), "Almacén")));
                let frec = texto(Some(o_bien(lec.cell(fila, &["frecuencia", "periodicidad"]), "Anual")));
                if !tema.is_empty() {
                    let mut o = Map::new();
                    o.insert("tema".into(), json!(tema));
                    o.insert("area".into(), json!(if area.is_empty() { "Almacén".into() } else { area }));
                    o.insert("frec".into(), json!(if frec.is_empty() { "Anual".into() } else { frec }));
                    o.insert("fecha".into(), json!(fecha));
                    fuente(&mut o);
                    caps.push(Value::Object(o));
                }
            }
        }
    }
    Ok(json!({ "capacitaciones": caps, "inspecciones": insp }))
}

#[cfg(test)]
mod t {
    use super::*;
    #[test]
    fn fechas_y_filas() {
        assert_eq!(parse_fecha_texto(Some(&json!("15 de marzo de 2026"))).as_deref(), Some("2026-03-15"));
        assert_eq!(parse_fecha_texto(Some(&json!("3/12/26"))).as_deref(), Some("2026-12-03"));
        assert_eq!(parse_fecha_texto(Some(&json!("5 dic 2026"))).as_deref(), Some("2026-12-05"));
        assert_eq!(parse_fecha_texto(Some(&json!("ENERO"))), None);
        let filas = json!([["TEMA", "ÁREA", "FRECUENCIA", "ENERO", "ENERO"], ["BPA", "Almacén", "Anual", "", "15"]]);
        let r = analizar_filas_cronograma(filas.as_array().unwrap(), Some(&json!({ "id": "F", "name": "Crono 2026.xlsx" })), None, "2026-12-03").unwrap();
        assert_eq!(r["capacitaciones"][0]["fecha"], "2026-01-15");
    }
}
