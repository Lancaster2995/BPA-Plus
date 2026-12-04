//! Clasificación por criterio (js/domain.js: normTxt, clasificarPorCriterio, criterioDeDoc,
//! numeroEnNombre). Las expresiones regulares del JS se reescriben a mano con su misma
//! semántica: `\b` y `\d` de JS son ASCII; `\s` es el espacio Unicode de JS.

use crate::js::{campo, js_str_o_vacio};
use crate::nfd_tabla::TABLA;
use serde_json::Value;

const CRITERIOS_DEFAULT: [&str; 5] = ["POEs", "Formatos", "Instructivos", "Registros", "Manuales"];
const MISC_LABEL: &str = "Otros";

struct Sinonimos {
    palabras: &'static [&'static str],
    prefijos: &'static [&'static str],
}
const POE: Sinonimos = Sinonimos { palabras: &["poe", "sop", "pnt", "pno", "procedimiento"], prefijos: &["POE", "SOP", "PNT", "PNO", "PR", "PRO", "PROC"] };
const FORMATO: Sinonimos = Sinonimos { palabras: &["formato", "registro", "planilla", "fmt"], prefijos: &["FOR", "FMT", "FO", "REG", "RG", "FORM"] };
const INSTRUCTIVO: Sinonimos = Sinonimos { palabras: &["instructivo", "instruccion", "it", "manual", "guia"], prefijos: &["INS", "INST", "IT", "INC", "MAN", "GUIA", "GU"] };

/// Quita tildes como `normalize('NFD').replace(/[̀-ͯ]/g, '')`.
fn sin_marcas(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for c in s.chars() {
        let cp = c as u32;
        if (0x300..=0x36f).contains(&cp) {
            continue;
        }
        if (0xAC00..=0xD7A3).contains(&cp) {
            // Sílaba hangul → jamos (descomposición algorítmica de Unicode).
            let si = cp - 0xAC00;
            out.push(char::from_u32(0x1100 + si / 588).unwrap());
            out.push(char::from_u32(0x1161 + (si % 588) / 28).unwrap());
            if si % 28 != 0 {
                out.push(char::from_u32(0x11A7 + si % 28).unwrap());
            }
            continue;
        }
        match TABLA.binary_search_by_key(&cp, |&(k, _)| k) {
            Ok(i) => out.push_str(TABLA[i].1),
            Err(_) => out.push(c),
        }
    }
    out
}

/// Espacio en blanco de JS (`\s`, `trim`).
fn es_blanco(c: char) -> bool {
    c.is_whitespace() || c == '\u{feff}'
}

pub fn norm_txt_str(s: &str) -> String {
    sin_marcas(&s.to_lowercase()).trim_matches(es_blanco).to_string()
}

/// `normTxt(s)`: `(s || '').toString()` en minúsculas, sin tildes y sin espacios a los lados.
pub fn norm_txt(v: Option<&Value>) -> String {
    norm_txt_str(&js_str_o_vacio(v))
}

fn stem_txt(s: &str) -> String {
    let n = norm_txt_str(s);
    match n.strip_suffix('s') {
        Some(r) => r.to_string(),
        None => n,
    }
}

fn grupo_de(crit_stem: &str) -> Option<&'static Sinonimos> {
    let c = crit_stem;
    if c.starts_with("poe") || c.starts_with("sop") || c.contains("procedimiento") {
        Some(&POE)
    } else if c.starts_with("formato") || c.starts_with("registro") {
        Some(&FORMATO)
    } else if c.starts_with("instructivo") || c.starts_with("manual") || c.starts_with("guia") {
        Some(&INSTRUCTIVO)
    } else {
        None
    }
}

/// `[A-Za-zÁÉÍÓÚáéíóúñÑ]`
fn es_letra(c: char) -> bool {
    c.is_ascii_alphabetic() || "ÁÉÍÓÚáéíóúñÑ".contains(c)
}
/// `[\s_-]`
fn es_sep(c: char) -> bool {
    es_blanco(c) || c == '_' || c == '-'
}

/// Intenta `[letras]+[\s_-]?\d+` desde `i`; devuelve dónde termina.
fn token_desde(cs: &[char], i: usize) -> Option<usize> {
    let mut j = i;
    while j < cs.len() && es_letra(cs[j]) {
        j += 1;
    }
    if j == i {
        return None;
    }
    let mut k = j;
    if k < cs.len() && es_sep(cs[k]) {
        k += 1;
    }
    let ini = k;
    while k < cs.len() && cs[k].is_ascii_digit() {
        k += 1;
    }
    if k > ini {
        return Some(k);
    }
    // sin separador, los dígitos tendrían que seguir a las letras: ya se probó
    None
}

fn sin_sep(cs: &[char]) -> String {
    cs.iter().filter(|c| !es_sep(**c)).collect()
}

fn prefijo_exacto(token: &str, prefijos: &[&str]) -> bool {
    let letras: String = token.chars().take_while(|c| es_letra(*c)).collect::<String>().to_uppercase();
    prefijos.iter().any(|p| letras == p.to_uppercase())
}

fn es_palabra(c: char) -> bool {
    c.is_ascii_alphanumeric() || c == '_'
}
fn borde(cs: &[char], i: usize) -> bool {
    let antes = i > 0 && es_palabra(cs[i - 1]);
    let despues = i < cs.len() && es_palabra(cs[i]);
    antes != despues
}

/// `new RegExp('\\b' + lit + (s_opcional ? 's?' : '') + '\\b').test(texto)` con `lit` literal.
fn busca_palabra(texto: &[char], lit: &str, s_opcional: bool) -> bool {
    let l: Vec<char> = lit.chars().collect();
    for i in 0..=texto.len() {
        if !borde(texto, i) || i + l.len() > texto.len() || texto[i..i + l.len()] != l[..] {
            continue;
        }
        let j = i + l.len();
        if s_opcional && j < texto.len() && texto[j] == 's' && borde(texto, j + 1) {
            return true;
        }
        if borde(texto, j) {
            return true;
        }
    }
    false
}

/// `nombre.replace(/\.[^.]+$/, '')`
fn sin_extension(n: &str) -> &str {
    match n.rfind('.') {
        Some(p) if p + 1 < n.len() => &n[..p],
        _ => n,
    }
}

pub fn clasificar_por_criterio(nombre: &str, criterios: &[String]) -> String {
    let def: Vec<String> = CRITERIOS_DEFAULT.iter().map(|s| s.to_string()).collect();
    let criterios = if criterios.is_empty() { &def[..] } else { criterios };
    let original = sin_extension(nombre);
    let oc: Vec<char> = original.chars().collect();
    let clean = norm_txt_str(original);
    let cc: Vec<char> = clean.chars().collect();
    let primer_token = token_desde(&oc, 0).map(|f| sin_sep(&oc[..f])).unwrap_or_default();
    let mut tokens: Vec<String> = Vec::new();
    let mut i = 0;
    while i < oc.len() {
        match token_desde(&oc, i) {
            Some(f) => {
                tokens.push(sin_sep(&oc[i..f]));
                i = f;
            }
            None => i += 1,
        }
    }

    for crit in criterios {
        let (crit_n, crit_stem) = (norm_txt_str(crit), stem_txt(crit));
        if clean.starts_with(&crit_n) || clean.starts_with(&crit_stem) {
            return crit.clone();
        }
        if let Some(g) = grupo_de(&crit_stem) {
            if !primer_token.is_empty() && prefijo_exacto(&primer_token, g.prefijos) {
                return crit.clone();
            }
        }
    }
    for crit in criterios {
        if busca_palabra(&cc, &stem_txt(crit), true) {
            return crit.clone();
        }
    }
    for crit in criterios {
        let Some(g) = grupo_de(&stem_txt(crit)) else { continue };
        if g.palabras.iter().any(|p| busca_palabra(&cc, p, false)) {
            return crit.clone();
        }
        if tokens.iter().any(|t| prefijo_exacto(t, g.prefijos)) {
            return crit.clone();
        }
    }
    MISC_LABEL.to_string()
}

/// `criterioDeDoc(d, crit)`: el tipo manda; si no hay criterio que lo nombre, código y nombre.
pub fn criterio_de_doc(d: &Value, crit: &[String]) -> String {
    let t = norm_txt(campo(d, "tipo"));
    if !t.is_empty() {
        for c in crit {
            let cn = norm_txt_str(c);
            if cn == t || cn.starts_with(&t) || t.starts_with(&cn) {
                return c.clone();
            }
        }
    }
    let nombre = format!("{} {}", js_str_o_vacio(campo(d, "codigo")), js_str_o_vacio(campo(d, "nombre")));
    clasificar_por_criterio(&nombre, crit)
}

/// `numeroEnNombre`: el primer grupo de dígitos, o Infinity.
pub fn numero_en_nombre(nombre: &str) -> f64 {
    let d: String = nombre.chars().skip_while(|c| !c.is_ascii_digit()).take_while(|c| c.is_ascii_digit()).collect();
    if d.is_empty() { f64::INFINITY } else { d.parse().unwrap_or(f64::INFINITY) }
}

#[cfg(test)]
mod t {
    use super::*;
    use serde_json::json;
    fn v(xs: &[&str]) -> Vec<String> {
        xs.iter().map(|s| s.to_string()).collect()
    }
    #[test]
    fn clasifica() {
        assert_eq!(norm_txt_str("  Almacén Ñandú "), "almacen nandu");
        assert_eq!(clasificar_por_criterio("POE-ALM-001 Recepción.docx", &[]), "POEs");
        assert_eq!(clasificar_por_criterio("FOR 12 temperatura", &[]), "Formatos");
        assert_eq!(clasificar_por_criterio("Plano del local", &[]), "Otros");
        assert_eq!(criterio_de_doc(&json!({"tipo": "Programa", "codigo": "X"}), &v(&["Programas", "POEs"])), "Programas");
        assert_eq!(numero_en_nombre("POE 007 v2"), 7.0);
        assert!(numero_en_nombre("sin").is_infinite());
    }
}
