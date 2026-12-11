//! Códigos del escaneo (js/drive.js: normalizeCode, isStandardCode, codigoFromName,
//! codigoFlexible, leerCodigo, versionFromName, versionEnTexto, finVigencia, tipoFromName,
//! areaFromName, standardName, asignarCodigos). Las expresiones de JS se copian a fancy-regex con
//! su semántica: `\d`, `\b` y `/i` de JS son ASCII; `\s` es el espacio de JS (`js::S`).

use crate::clasificar::{norm_txt, norm_txt_str};
use crate::cronograma::parse_fecha_texto;
use crate::js::{self, claves, identico, js_str, js_str_o_vacio, largo, num_str, pad0, prop, truthy};
use fancy_regex::{Captures, Regex};
use serde_json::{json, Map, Value};
use std::collections::HashMap;
use std::sync::LazyLock;

/// Compila una expresión fija del código.
pub(crate) fn re(p: &str) -> Regex {
    // INFALLIBLE: solo expresiones escritas aquí, que compilan (las prueban los tests).
    Regex::new(p).expect("expresión fija")
}
/// Primer resultado, como `s.match(re)` (fancy-regex solo falla si se pasa del límite de vuelta atrás).
pub(crate) fn captura<'a>(r: &Regex, s: &'a str) -> Option<Captures<'a, str>> {
    r.captures(s).ok().flatten()
}
pub(crate) fn grupo<'a>(c: &Captures<'a, str>, i: usize) -> &'a str {
    c.get(i).map_or("", |m| m.as_str())
}
/// Letras ASCII sin distinguir mayúsculas, como `/i` de JS: `poe` → `[Pp][Oo][Ee]`.
pub(crate) fn ci(w: &str) -> String {
    w.chars()
        .map(|c| if c.is_ascii_alphabetic() { format!("[{}{}]", c.to_ascii_uppercase(), c.to_ascii_lowercase()) } else { fancy_regex::escape(&c.to_string()).into_owned() })
        .collect()
}
/// `\b` de JS (ASCII).
pub(crate) const B: &str = r"(?:(?<=[A-Za-z0-9_])(?![A-Za-z0-9_])|(?<![A-Za-z0-9_])(?=[A-Za-z0-9_]))";

/// Hay en `s` una palabra (`\b(a|b)\b` de JS) de la lista.
pub(crate) fn tiene_palabra(s: &str, palabras: &[&str]) -> bool {
    s.split(|c: char| !(c.is_ascii_alphanumeric() || c == '_')).any(|t| palabras.contains(&t))
}
/// `.replace(/[^a-z0-9]+/g, sep)`
fn solo_az09(s: &str, sep: char) -> String {
    let mut out = String::with_capacity(s.len());
    let mut en_corrida = false;
    for c in s.chars() {
        if c.is_ascii_lowercase() || c.is_ascii_digit() {
            out.push(c);
            en_corrida = false;
        } else if !en_corrida {
            out.push(sep);
            en_corrida = true;
        }
    }
    out
}

/* ---------- normalizeCode, isStandardCode ---------- */

pub fn normalize_code(v: Option<&Value>) -> String {
    let up = js_str_o_vacio(v).to_uppercase();
    let mut s = String::new();
    let mut en_corrida = false;
    for c in js::trim(&up).chars() {
        if c.is_ascii_uppercase() || c.is_ascii_digit() {
            s.push(c);
            en_corrida = false;
        } else if !en_corrida {
            s.push('-');
            en_corrida = true;
        }
    }
    let s = s.strip_prefix('-').unwrap_or(&s);
    let s = s.strip_suffix('-').unwrap_or(s);
    let mut partes: Vec<String> = s.split('-').map(String::from).collect();
    if let Some(u) = partes.last_mut() {
        if !u.is_empty() && u.bytes().all(|b| b.is_ascii_digit()) {
            *u = pad0(u, 3);
        }
    }
    partes.join("-")
}
fn es_codigo_str(s: &str) -> bool {
    static R: LazyLock<Regex> = LazyLock::new(|| re(r"^(?:[A-Z]{2,12}|[A-Z](?=-[A-Z]))(?:-[A-Z]{1,12}){0,4}-[0-9]{3,4}$"));
    R.is_match(&normalize_code(Some(&Value::String(s.into())))).unwrap_or(false)
}
pub fn is_standard_code(v: Option<&Value>) -> bool {
    es_codigo_str(&normalize_code(v))
}
fn prefijo(v: Option<&Value>) -> String {
    let n = normalize_code(v);
    match n.rfind('-') {
        Some(i) if i + 1 < n.len() && n[i + 1..].bytes().all(|b| b.is_ascii_digit()) => n[..i].to_string(),
        _ => n,
    }
}

/* ---------- codigoFromName ---------- */

static CONOCIDO: LazyLock<Regex> = LazyLock::new(|| {
    let s = js::S;
    let siglas = ["POE", "REGISTRO", "FORMATO", "FOR", "MANUAL", "INSTRUCTIVO", "INS"].map(ci).join("|");
    re(&format!(r"(?<![A-Za-z0-9])({siglas})(?:[{s}._-]+([A-Za-z]{{2,8}}))?[{s}._-]+(?:[Nn][{s}]*[°º.]?[{s}]*)?0*([0-9]{{1,4}})(?![A-Za-z0-9])"))
});
static LIBRE: LazyLock<Regex> = LazyLock::new(|| {
    re(r"(?<![A-Za-z0-9])((?:[A-Z]{2,12}|[A-Z](?=[-_][A-Z]{2}))((?:[-_][A-Z]{2,12}){0,3}))[-_]([0-9]{1,4})(?![A-Za-z0-9]|-[0-9])")
});

pub fn codigo_from_name(name: Option<&Value>) -> String {
    let s = js_str_o_vacio(name);
    let k = captura(&CONOCIDO, &s);
    let libre = LIBRE.captures_iter(s.as_str()).filter_map(Result::ok).find(|m| {
        let n = grupo(m, 3);
        !grupo(m, 2).is_empty() || n.len() == 3 || (n.len() == 4 && n.starts_with('0'))
    });
    if let Some(l) = libre {
        let ini = l.get(0).map_or(0, |m| m.start());
        if k.as_ref().is_none_or(|k| ini <= k.get(0).map_or(0, |m| m.start())) {
            let n = grupo(&l, 3);
            let n = n.trim_start_matches('0');
            let n = if n.is_empty() { "0" } else { n };
            return normalize_code(Some(&Value::String(format!("{}-{}", grupo(&l, 1), n))));
        }
    }
    let Some(k) = k else { return String::new() };
    let area = grupo(&k, 2);
    let area = if area.is_empty() { String::new() } else { format!("-{}", area.to_uppercase()) };
    format!("{}{}-{}", grupo(&k, 1).to_uppercase(), area, pad0(grupo(&k, 3), 3))
}

/* ---------- codigoFlexible ---------- */

/// `.replace(/\.[^.]+$/, '')`
fn sin_extension(s: &str) -> &str {
    match s.rfind('.') {
        Some(i) if i + 1 < s.len() => &s[..i],
        _ => s,
    }
}
fn es_num(s: &str, min: usize, max: usize) -> bool {
    (min..=max).contains(&s.len()) && s.bytes().all(|b| b.is_ascii_digit())
}

pub fn codigo_flexible(name: Option<&Value>, siglas: Option<&Value>) -> Result<String, String> {
    let base = js_str_o_vacio(name);
    let up = norm_txt_str(sin_extension(&base)).to_uppercase();
    let w: Vec<&str> = up.split(|c: char| !(c.is_ascii_uppercase() || c.is_ascii_digit())).filter(|x| !x.is_empty()).collect();
    let en = |j: usize| w.get(j).copied().unwrap_or("");
    for i in 0..w.len() {
        let mut partes = Vec::new();
        let mut j = i;
        while j < w.len() && partes.len() < 4 && truthy(prop(siglas, w[j])?.as_ref()) {
            partes.push(w[j]);
            j += 1;
        }
        if partes.is_empty() {
            continue;
        }
        let antes = if i == 0 { "" } else { w[i - 1] };
        let corta = (2..=4).contains(&antes.len()) && antes.bytes().all(|b| b.is_ascii_uppercase());
        if corta && !["DE", "DEL", "LA", "EL", "EN", "LOS", "LAS", "CON", "SIN", "POR", "PARA"].contains(&antes) {
            continue;
        }
        if ["N", "NO", "NRO"].contains(&en(j)) && en(j + 1).starts_with(|c: char| c.is_ascii_digit()) {
            j += 1; // «SGC N° 001»
        }
        let n = en(j);
        if es_num(n, 1, 3) || (es_num(n, 2, 4) && n.starts_with('0')) {
            let c = normalize_code(Some(&Value::String(format!("{}-{}", partes.join("-"), n))));
            if es_codigo_str(&c) {
                return Ok(c);
            }
        }
    }
    Ok(String::new())
}

/* ---------- leerCodigo ---------- */

pub fn leer_codigo(codigo: Option<&Value>, siglas: Option<&Value>) -> Result<Value, String> {
    let mut out = Map::new();
    out.insert("tipo".into(), json!(""));
    out.insert("area".into(), json!(""));
    let mut nuevas: Vec<Value> = Vec::new();
    if is_standard_code(codigo) {
        for sg in normalize_code(codigo).split('-') {
            if !sg.is_empty() && sg.bytes().all(|b| b.is_ascii_digit()) {
                continue;
            }
            let def = prop(siglas, sg)?;
            if !truthy(def.as_ref()) {
                nuevas.push(json!({ "sigla": sg }));
                continue;
            }
            let k = js_str(prop(def.as_ref(), "k")?.as_ref());
            let ya = if k == "nuevas" { true } else { truthy(out.get(&k)) };
            if !ya {
                // out[k] = def.s (si es undefined la clave no viaja en JSON)
                if let Some(s) = prop(def.as_ref(), "s")? {
                    out.insert(k, s);
                }
            }
        }
    }
    let sin_tipo = !truthy(out.get("tipo"));
    for (j, n) in nuevas.iter_mut().enumerate() {
        n["k"] = json!(if j == 0 && sin_tipo { "tipo" } else { "area" });
    }
    // «nuevas» va tercera, como en el objeto de JS
    let mut o = Map::new();
    for (k, v) in out {
        if o.len() == 2 {
            o.insert("nuevas".into(), Value::Null);
        }
        o.insert(k, v);
    }
    o.insert("nuevas".into(), Value::Array(nuevas));
    Ok(Value::Object(o))
}

/* ---------- versionFromName, versionEnTexto, finVigencia ---------- */

static VERSION: LazyLock<[Regex; 3]> = LazyLock::new(|| {
    let s = js::S;
    [
        re(&format!(r"(?:^|[^A-Za-z])(?:[Rr][Ee][Vv][Ii][SsCc][Ii][OoÓó][Nn]|[Vv][Ee][Rr][Ss][Ii][OoÓó][Nn]|[Rr][Ee][Vv]\.?)[{s}]*[Nn]?[°º]?[{s}]*0*([0-9]{{1,3}})(?![0-9])")),
        re(r"(?<![A-Za-z0-9])[A-Z]{2,12}(?:[-_][A-Z]{2,12}){0,3}[-_][0-9]{3}[-.]([0-9]{1,2})(?![0-9])"),
        re(r"_[Vv]([0-9]{1,3})(?=\.[A-Za-z0-9]+$|$)"),
    ]
});
fn entero(s: &str) -> f64 {
    s.parse::<f64>().unwrap_or(0.0)
}

pub fn version_from_name(name: Option<&Value>) -> f64 {
    let s = js_str_o_vacio(name);
    VERSION.iter().find_map(|r| captura(r, &s)).map_or(0.0, |m| entero(grupo(&m, 1)))
}

/// El carácter con `/i` de JS (sin `u`): mayúscula de una letra salvo que pase de no ASCII a ASCII.
fn canon(c: char) -> char {
    let mut u = c.to_uppercase();
    match (u.next(), u.next()) {
        (Some(x), None) if !(c as u32 >= 128 && (x as u32) < 128) && (c as u32) < 0x10000 => x,
        _ => c,
    }
}
/// Un carácter del código dentro de la expresión, sin distinguir mayúsculas como `/i` de JS.
fn literal_ci(c: char) -> String {
    let mut v: Vec<char> = vec![c];
    for x in c.to_lowercase().chain(c.to_uppercase()) {
        if !v.contains(&x) && canon(x) == canon(c) && c.to_lowercase().count() == 1 && c.to_uppercase().count() == 1 {
            v.push(x);
        }
    }
    if v.len() == 1 {
        fancy_regex::escape(&c.to_string()).into_owned()
    } else {
        format!("[{}]", v.iter().map(|x| fancy_regex::escape(&x.to_string()).into_owned()).collect::<String>())
    }
}

pub fn version_en_texto(text: Option<&Value>, codigo: Option<&Value>) -> f64 {
    if !truthy(codigo) {
        return 0.0;
    }
    let cod = js_str(codigo);
    // .split(/[-_ ]+/)
    let mut partes = vec![String::new()];
    let mut sep = false;
    for c in cod.chars() {
        if matches!(c, '-' | '_' | ' ') {
            if !sep {
                partes.push(String::new());
            }
            sep = true;
        } else {
            sep = false;
            if let Some(p) = partes.last_mut() {
                p.push(c);
            }
        }
    }
    let patron = partes.iter().map(|p| p.chars().map(literal_ci).collect::<String>()).collect::<Vec<_>>().join("[-_ ]?");
    let Ok(r) = Regex::new(&format!(r"{patron}[-.]([0-9]{{1,2}})(?![0-9])")) else { return 0.0 };
    captura(&r, &js_str_o_vacio(text)).map_or(0.0, |m| entero(grupo(&m, 1)))
}

pub fn fin_vigencia(text: Option<&Value>) -> Option<String> {
    static VIG: LazyLock<Regex> = LazyLock::new(|| {
        let s = js::S;
        let (f, p, pi) = (ci("Fecha"), ci("Periodo"), format!("{}[Íí]{}", ci("Per"), ci("odo")));
        re(&format!(r"(?:{f}|{p}|{pi}) {} {}[{s}]*:?[{s}]*", ci("de"), ci("vigencia")))
    });
    static FECHA: LazyLock<Regex> = LazyLock::new(|| re(r"[0-9]{1,2}[./-][0-9]{1,2}[./-][0-9]{2,4}|20[0-9]{2}-[0-9]{1,2}-[0-9]{1,2}"));
    let s = js_str_o_vacio(text);
    let fin = VIG.find(&s).ok().flatten()?.end();
    // [\s\S]{0,60}: 60 unidades UTF-16
    let mut n = 0;
    let resto: String = s[fin..].chars().take_while(|c| {
        n += c.len_utf16();
        n <= 60
    }).collect();
    let fechas: Vec<&str> = FECHA.find_iter(&resto).filter_map(Result::ok).take(2).map(|m| m.as_str()).collect();
    fechas.last().and_then(|f| parse_fecha_texto(Some(&json!(f))))
}

/* ---------- tipoFromName, areaFromName ---------- */

const SINONIMOS: [(&str, &[&str]); 9] = [
    ("POE", &["poe", "pnt", "pno", "sop", "procedimiento", "procedimientos"]),
    ("Registro", &["registro", "registros"]),
    ("Formato", &["formato", "formatos", "for", "fmt", "planilla", "planillas", "ficha", "fichas", "formulario", "formularios"]),
    ("Instructivo", &["instructivo", "instructivos", "ins", "instruccion", "instrucciones", "guia", "guias"]),
    ("Manual", &["manual", "manuales"]),
    ("Política", &["politica", "politicas"]),
    ("Programa", &["programa", "programas"]),
    ("Plan", &["plan", "planes"]),
    ("Protocolo", &["protocolo", "protocolos"]),
];

/// `palabra(n, w)`: `w` normalizado aparece en `n` como palabras enteras.
fn palabra(n: &str, w: Option<&Value>) -> bool {
    let w = solo_az09(&norm_txt(w), ' ');
    let w = w.trim_matches(' ');
    !w.is_empty() && format!(" {n} ").contains(&format!(" {w} "))
}
/// `singular(c)`: «Manuales» → «Manual», «POEs» → «POE».
fn singular(c: Option<&Value>) -> Result<Option<Value>, String> {
    let s = js_str(c);
    let b: Vec<u8> = s.bytes().rev().take(3).collect();
    let corta = match b.as_slice() {
        [s1, e, l, ..] if s1.eq_ignore_ascii_case(&b's') && e.eq_ignore_ascii_case(&b'e') && b"lnrdLNRD".contains(l) => 2,
        [s1, ..] if s1.eq_ignore_ascii_case(&b's') => 1,
        _ => return Ok(c.cloned()),
    };
    match c {
        Some(Value::String(x)) => Ok(Some(Value::String(js::slice(x, 0, Some(-corta))))),
        Some(Value::Array(a)) => Ok(Some(Value::Array(a[..a.len().saturating_sub(corta as usize)].to_vec()))),
        _ => Err("TypeError: c.slice is not a function".into()),
    }
}

pub fn tipo_from_name(name: Option<&Value>, siglas: Option<&Value>, criterios: Option<&Value>) -> Result<Value, String> {
    let n = solo_az09(&norm_txt(name), ' ');
    for (tipo, palabras) in SINONIMOS {
        if tiene_palabra(&n, palabras) {
            return Ok(json!(tipo));
        }
    }
    let crit: &[Value] = match criterios {
        c if !truthy(c) => &[],
        Some(Value::Array(a)) => a,
        _ => return Err("TypeError: (criterios || []).filter is not a function".into()),
    };
    let mut elegidos = Vec::new();
    for c in crit {
        if palabra(&n, Some(c)) || palabra(&n, singular(Some(c))?.as_ref()) {
            elegidos.push(c);
        }
    }
    let mut singulares = Vec::new();
    for c in elegidos {
        singulares.push(singular(Some(c))?);
    }
    if let Some(x) = singulares.into_iter().next().flatten().filter(|x| truthy(Some(x))) {
        return Ok(x);
    }
    let vacio = json!({});
    let siglas = if truthy(siglas) { siglas } else { Some(&vacio) };
    let mut primero = None;
    for sg in claves(siglas)? {
        let def = prop(siglas, &sg)?;
        let x = if identico(prop(def.as_ref(), "k")?.as_ref(), Some(&json!("tipo"))) && palabra(&n, prop(def.as_ref(), "s")?.as_ref()) {
            prop(def.as_ref(), "s")?
        } else {
            None
        };
        if primero.is_none() && truthy(x.as_ref()) {
            primero = x;
        }
    }
    Ok(primero.unwrap_or_else(|| json!("Otro")))
}

pub fn area_from_name(name: Option<&Value>, siglas: Option<&Value>) -> Result<Value, String> {
    let n = solo_az09(&norm_txt(name), ' ');
    let mut primero = None;
    for sg in claves(siglas)? {
        let def = prop(siglas, &sg)?;
        let es_area = identico(prop(def.as_ref(), "k")?.as_ref(), Some(&json!("area")));
        let x = if es_area && (palabra(&n, Some(&json!(sg))) || palabra(&n, prop(def.as_ref(), "s")?.as_ref())) { prop(def.as_ref(), "s")? } else { None };
        if primero.is_none() && truthy(x.as_ref()) {
            primero = x;
        }
    }
    Ok(primero.unwrap_or_else(|| json!("")))
}

/* ---------- standardName ---------- */

fn safe_part(v: Option<&Value>) -> String {
    let s = solo_az09(&norm_txt(v), '-');
    let s = s.strip_prefix('-').unwrap_or(&s);
    let s = s.strip_suffix('-').unwrap_or(s);
    let s = js::slice(s, 0, Some(70));
    if s.is_empty() { "documento".into() } else { s }
}

/// `standardName(doc, {name}, role, version)` con «hoy» y `Date.now()` que manda el JS.
pub fn standard_name(doc: Option<&Value>, nombre: Option<&Value>, role: Option<&Value>, version: Option<&Value>, ahora: f64, hoy: &str) -> Result<String, String> {
    let Some(Value::String(nombre)) = nombre else {
        return Err(match nombre {
            None | Some(Value::Null) => "TypeError: Cannot read properties of undefined (reading 'split')".into(),
            _ => "TypeError: file.name.split is not a function".into(),
        });
    };
    let ext = nombre.rsplit('.').next().filter(|e| !e.is_empty()).unwrap_or("pdf").to_lowercase();
    let code = normalize_code(prop(doc, "codigo")?.as_ref());
    let fecha = prop(doc, "fecha")?;
    let date = match fecha {
        Some(Value::String(f)) if !f.is_empty() => f.replace('-', ""),
        f if truthy(f.as_ref()) => return Err("TypeError: (doc.fecha || D.isoHoy()).replace is not a function".into()),
        _ => hoy.replace('-', ""),
    };
    if identico(role, Some(&json!("registro"))) {
        return Ok(format!("{code}_{date}_{}.{ext}", num_str(ahora)));
    }
    let v = if truthy(version) { version.cloned() } else { prop(doc, "version")?.filter(|x| truthy(Some(x))) };
    let v = js_str(Some(&v.unwrap_or_else(|| json!(1))));
    Ok(format!("{code}_{}_V{}.{ext}", safe_part(prop(doc, "nombre")?.as_ref()), pad0(&v, 2)))
}

/* ---------- asignarCodigos ---------- */

fn sigla_para(siglas: Option<&Value>, k: &str, valor: Option<&Value>) -> Result<String, String> {
    let v = norm_txt(valor);
    let peso = |sg: &str| (if (2..=4).contains(&largo(sg)) { 0 } else { 10 }) + largo(sg);
    let mut mejor = String::new();
    for sg in claves(siglas)? {
        let def = prop(siglas, &sg)?;
        if identico(prop(def.as_ref(), "k")?.as_ref(), Some(&json!(k)))
            && norm_txt(prop(def.as_ref(), "s")?.as_ref()) == v
            && (mejor.is_empty() || peso(&sg) < peso(&mejor))
        {
            mejor = sg;
        }
    }
    Ok(mejor)
}
type Usadas = HashMap<String, Option<Value>>;
fn libre_en_usadas(usadas: &Usadas, s: &str, tipo: Option<&Value>) -> bool {
    match usadas.get(s) {
        Some(u) if truthy(u.as_ref()) => identico(u.as_ref(), tipo),
        _ => true,
    }
}
fn sigla_nueva(tipo: Option<&Value>, siglas: Option<&Value>, usadas: &Usadas) -> Result<String, String> {
    let letras: String = norm_txt(tipo).chars().filter(char::is_ascii_lowercase).collect::<String>().to_uppercase();
    let letras = if letras.is_empty() { "DOC".to_string() } else { letras };
    for n in 3..=letras.len().min(6) {
        let s = &letras[..n];
        if !truthy(prop(siglas, s)?.as_ref()) && libre_en_usadas(usadas, s, tipo) {
            return Ok(s.into());
        }
    }
    Ok(letras[..letras.len().min(6)].into())
}
fn aplicar_siglas(d: &mut Map<String, Value>, siglas: Option<&Value>) -> Result<(), String> {
    let c = leer_codigo(d.get("codigo"), siglas)?;
    for k in ["tipo", "area"] {
        if truthy(c.get(k)) {
            d.insert(k.into(), c[k].clone());
        }
    }
    let role = if identico(d.get("tipo"), Some(&json!("Formato"))) {
        if truthy(d.get("_lleno")) { "registro" } else { "plantilla" }
    } else {
        "controlado"
    };
    d.insert("role".into(), json!(role));
    d.insert("_nuevas".into(), c["nuevas"].clone());
    Ok(())
}
fn sin_nuevas_si_otro(d: &mut Map<String, Value>) {
    if identico(d.get("tipo"), Some(&json!("Otro"))) {
        d.shift_remove("_nuevas");
    }
}

/// Recibe borradores y guardados como objetos y devuelve los borradores con su código.
pub fn asignar_codigos(drafts: &[Value], existentes: &[Value], siglas: Option<&Value>) -> Result<Value, String> {
    let obj = |v: &Value| v.as_object().cloned().ok_or_else(|| "TypeError: se esperaba un objeto".to_string());
    let mut ds: Vec<Map<String, Value>> = drafts.iter().map(obj).collect::<Result<_, _>>()?;
    let ex: Vec<Map<String, Value>> = existentes.iter().map(obj).collect::<Result<_, _>>()?;
    let mut max: HashMap<String, f64> = HashMap::new();
    let mut anotar = |c: Option<&Value>| {
        if is_standard_code(c) {
            let n = normalize_code(c);
            let num = n.rsplit('-').next().map_or(0.0, entero);
            let m = max.entry(prefijo(c)).or_insert(0.0);
            *m = m.max(num);
        }
    };
    let mut por_fuente: HashMap<String, usize> = HashMap::new();
    for (i, e) in ex.iter().enumerate() {
        anotar(e.get("codigo"));
        if truthy(e.get("sourceId")) {
            por_fuente.insert(js_str(e.get("sourceId")), i);
        }
    }
    for d in &ds {
        anotar(d.get("codigo"));
    }
    let mut usadas: Usadas = HashMap::new();
    for d in ds.iter_mut() {
        if is_standard_code(d.get("codigo")) {
            continue;
        }
        if let Some(previo) = por_fuente.get(&js_str(d.get("sourceId"))).map(|&i| &ex[i]) {
            if is_standard_code(previo.get("codigo")) {
                d.insert("codigo".into(), previo["codigo"].clone());
                aplicar_siglas(d, siglas)?;
                sin_nuevas_si_otro(d);
                continue;
            }
        }
        let mut cuenta: HashMap<String, u32> = HashMap::new();
        let mut p = String::new();
        let tipo_d = norm_txt(d.get("tipo"));
        for e in &ex {
            if !is_standard_code(e.get("codigo")) || norm_txt(e.get("tipo")) != tipo_d {
                continue;
            }
            let q = prefijo(e.get("codigo"));
            *cuenta.entry(q.clone()).or_insert(0) += 1;
            if p.is_empty() || cuenta[&q] > cuenta[&p] {
                p = q;
            }
        }
        let es_otro = identico(d.get("tipo"), Some(&json!("Otro")));
        if p.is_empty() || es_otro {
            let tipo = if es_otro { Some(json!("Documento")) } else { d.get("tipo").cloned() };
            let mut t = sigla_para(siglas, "tipo", tipo.as_ref())?;
            if t.is_empty() {
                let sig = d.get("_sigla");
                let propia = truthy(sig) && !truthy(prop(siglas, &js_str(sig))?.as_ref()) && libre_en_usadas(&usadas, &js_str(sig), tipo.as_ref());
                t = if propia { js_str(sig) } else { sigla_nueva(tipo.as_ref(), siglas, &usadas)? };
            }
            usadas.insert(t.clone(), tipo);
            let a = sigla_para(siglas, "area", d.get("area"))?;
            p = if a.is_empty() { t } else { format!("{t}-{a}") };
        }
        let m = max.entry(p.clone()).or_insert(0.0);
        *m += 1.0;
        let codigo = format!("{p}-{}", pad0(&num_str(*m), 3));
        d.insert("codigo".into(), json!(codigo));
        d.insert("_asignado".into(), json!(true));
        aplicar_siglas(d, siglas)?;
        sin_nuevas_si_otro(d);
    }
    Ok(Value::Array(ds.into_iter().map(Value::Object).collect()))
}

#[cfg(test)]
mod t {
    use super::*;
    fn s(x: &str) -> Value {
        json!(x)
    }
    #[test]
    fn codigos() {
        assert_eq!(codigo_from_name(Some(&s("POE ALM N°001 REVISION 07"))), "POE-ALM-001");
        assert_eq!(codigo_from_name(Some(&s("F-ALM-002 -Inspeccion de Calidad.xlsx"))), "F-ALM-002");
        assert_eq!(codigo_from_name(Some(&s("Protocolo COVID-19.pdf"))), "");
        assert_eq!(normalize_code(Some(&s("poe alm 1"))), "POE-ALM-001");
        assert_eq!(version_from_name(Some(&s("POE ALM N°001 REVISION 07"))), 7.0);
        assert_eq!(version_from_name(Some(&s("REG-030-04 PROGRAMA"))), 4.0);
        assert_eq!(version_en_texto(Some(&s("Vigencia: 05-06-2028REG-030-04")), Some(&s("REG-030"))), 4.0);
        assert_eq!(fin_vigencia(Some(&s("Periodo de vigencia: 13.06.2026 - 13.06.2028"))).as_deref(), Some("2028-06-13"));
        let sg = json!({ "PG": { "s": "Programa", "k": "tipo" }, "ALM": { "s": "Almacén", "k": "area" } });
        assert_eq!(codigo_flexible(Some(&s("pg alm 02 limpieza.pdf")), Some(&sg)).unwrap(), "PG-ALM-002");
        assert_eq!(tipo_from_name(Some(&s("planilla de temperatura")), Some(&sg), None).unwrap(), s("Formato"));
        assert_eq!(area_from_name(Some(&s("poe alm recepcion")), Some(&sg)).unwrap(), s("Almacén"));
    }
}
