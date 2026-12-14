//! Lector de documentos (spec 005). Rust arma los bloques de cada formato y decide página,
//! ancla, porcentaje y capítulo; el navegador solo dibuja y mide en qué página cae cada bloque
//! (contracts/nucleo-lector.md).

use serde_json::{json, Map, Value};

/// Un bloque del documento (data-model.md, Bloque). `nivel` es 1–3 si es título, 0 si no.
pub struct Bloque {
    pub tipo: String,
    pub texto: String,
    pub html: String,
    pub cap: String,
    pub nivel: u8,
}

pub(crate) fn documento(bloques: Vec<Bloque>, indice: Vec<Value>) -> Value {
    let sin_texto = bloques.iter().all(|b| b.texto.trim().is_empty());
    let bloques: Vec<Value> = bloques
        .into_iter()
        .enumerate()
        .map(|(i, b)| json!({ "i": i, "tipo": b.tipo, "texto": b.texto, "html": b.html, "cap": b.cap, "nivel": b.nivel }))
        .collect();
    json!({ "bloques": bloques, "indice": indice, "sinTexto": sin_texto })
}

/* ---------- HTML de mammoth → bloques ---------- */

enum Tok {
    Abre(String, Vec<(String, String)>, bool), // nombre, atributos, se cierra solo
    Cierra(String),
    Texto(String), // ya sin entidades
}

pub(crate) fn sin_entidades(s: &str) -> String {
    if !s.contains('&') {
        return s.into();
    }
    let mut out = String::with_capacity(s.len());
    let mut resto = s;
    while let Some(p) = resto.find('&') {
        out.push_str(&resto[..p]);
        resto = &resto[p..];
        let fin = resto.find(';').filter(|&f| f <= 10);
        let ent = fin.map(|f| &resto[1..f]);
        let c = match ent {
            Some("amp") => Some('&'),
            Some("lt") => Some('<'),
            Some("gt") => Some('>'),
            Some("quot") => Some('"'),
            Some("apos") => Some('\''),
            Some("nbsp") => Some('\u{a0}'),
            Some(e) if e.starts_with("#x") || e.starts_with("#X") => u32::from_str_radix(&e[2..], 16).ok().and_then(char::from_u32),
            Some(e) if e.starts_with('#') => e[1..].parse().ok().and_then(char::from_u32),
            _ => None,
        };
        match (c, fin) {
            (Some(c), Some(f)) => {
                out.push(c);
                resto = &resto[f + 1..];
            }
            _ => {
                out.push('&');
                resto = &resto[1..];
            }
        }
    }
    out.push_str(resto);
    out
}

pub fn esc(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for c in s.chars() {
        match c {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            _ => out.push(c),
        }
    }
    out
}

fn tokens(html: &str) -> Vec<Tok> {
    let mut out = Vec::new();
    let b = html.as_bytes();
    let mut i = 0;
    while i < b.len() {
        if b[i] != b'<' {
            let fin = html[i..].find('<').map_or(b.len(), |p| i + p);
            out.push(Tok::Texto(sin_entidades(&html[i..fin])));
            i = fin;
            continue;
        }
        // fin de la etiqueta: el primer '>' fuera de comillas
        let mut j = i + 1;
        let mut comilla = 0u8;
        while j < b.len() && (comilla != 0 || b[j] != b'>') {
            if comilla != 0 {
                if b[j] == comilla {
                    comilla = 0;
                }
            } else if b[j] == b'"' || b[j] == b'\'' {
                comilla = b[j];
            }
            j += 1;
        }
        let dentro = &html[i + 1..j.min(b.len())];
        i = j + 1;
        if dentro.starts_with('!') || dentro.starts_with('?') {
            continue; // comentarios y declaraciones
        }
        if let Some(n) = dentro.strip_prefix('/') {
            out.push(Tok::Cierra(n.trim().to_ascii_lowercase()));
            continue;
        }
        let solo = dentro.trim_end().ends_with('/');
        let dentro = dentro.trim_end().trim_end_matches('/');
        let fin_nombre = dentro.find(|c: char| c.is_whitespace()).unwrap_or(dentro.len());
        let nombre = dentro[..fin_nombre].to_ascii_lowercase();
        let solo = solo || matches!(nombre.as_str(), "br" | "img" | "hr");
        out.push(Tok::Abre(nombre, atributos(&dentro[fin_nombre..]), solo));
    }
    out
}

fn atributos(s: &str) -> Vec<(String, String)> {
    let mut out = Vec::new();
    let mut r = s.trim_start();
    while !r.is_empty() {
        let fin = r.find(|c: char| c == '=' || c.is_whitespace()).unwrap_or(r.len());
        let k = r[..fin].to_ascii_lowercase();
        r = r[fin..].trim_start();
        let mut val = String::new();
        if let Some(x) = r.strip_prefix('=') {
            let x = x.trim_start();
            let (v, resto) = match x.chars().next() {
                Some(q @ ('"' | '\'')) => {
                    let f = x[1..].find(q).map_or(x.len(), |p| p + 1);
                    (&x[1..f], x.get(f + 1..).unwrap_or(""))
                }
                _ => {
                    let f = x.find(char::is_whitespace).unwrap_or(x.len());
                    (&x[..f], &x[f..])
                }
            };
            val = sin_entidades(v);
            r = resto.trim_start();
        }
        if !k.is_empty() {
            out.push((k, val));
        }
    }
    out
}

/// Etiquetas que pasan al lector; el resto se quita y queda su texto.
fn permitida(n: &str) -> bool {
    matches!(
        n,
        "p" | "strong" | "b" | "em" | "i" | "u" | "s" | "sub" | "sup" | "br" | "ul" | "ol" | "li" | "table" | "thead" | "tbody" | "tr" | "th" | "td" | "img"
    )
}
fn de_bloque(n: &str) -> bool {
    matches!(n, "p" | "li" | "tr" | "td" | "th" | "br" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "table" | "ul" | "ol")
}

/// HTML limpio y texto plano de una lista de tokens.
fn limpiar(toks: &[Tok]) -> (String, String) {
    let mut html = String::new();
    let mut texto = String::new();
    for t in toks {
        match t {
            Tok::Texto(s) => {
                html.push_str(&esc(s));
                texto.push_str(s);
            }
            Tok::Abre(n, attrs, solo) => {
                if de_bloque(n) {
                    texto.push(' ');
                }
                let src_ok = |v: &str| v.starts_with("data:image/") || v.starts_with("https://");
                if !permitida(n) || (n == "img" && !attrs.iter().any(|(k, v)| k == "src" && src_ok(v))) {
                    continue;
                }
                html.push('<');
                html.push_str(n);
                for (k, v) in attrs {
                    let ok = match (n.as_str(), k.as_str()) {
                        ("img", "src") => src_ok(v),
                        ("img", "alt") => true,
                        ("td" | "th", "colspan" | "rowspan") => !v.is_empty() && v.len() < 4 && v.bytes().all(|c| c.is_ascii_digit()),
                        ("ol", "start") => !v.is_empty() && v.len() < 6 && v.bytes().all(|c| c.is_ascii_digit()),
                        _ => false,
                    };
                    if ok {
                        html.push_str(&format!(" {k}=\"{}\"", esc(v)));
                    }
                }
                if n == "img" {
                    if let Some((_, alt)) = attrs.iter().find(|(k, _)| k == "alt") {
                        texto.push_str(alt);
                    }
                }
                html.push('>');
                let _ = solo;
            }
            Tok::Cierra(n) => {
                if de_bloque(n) {
                    texto.push(' ');
                }
                if permitida(n) && !matches!(n.as_str(), "br" | "img") {
                    html.push_str(&format!("</{n}>"));
                }
            }
        }
    }
    (html, texto.split_whitespace().collect::<Vec<_>>().join(" "))
}

/// Título por formato cuando el Word no usa estilos de título: párrafo corto todo en negrita.
/// «5.1 Llegada» → nivel 2; «1. Objetivo», «OBJETIVO» → nivel 1.
fn titulo_en_negrita(toks: &[Tok], texto: &str) -> u8 {
    let largo = texto.chars().count();
    if largo == 0 || largo > 90 {
        return 0;
    }
    // todo el texto visible tiene que estar dentro de <strong>/<b>
    let mut negrita = 0i32;
    for t in toks {
        match t {
            Tok::Abre(n, _, false) if n == "strong" || n == "b" => negrita += 1,
            Tok::Cierra(n) if n == "strong" || n == "b" => negrita -= 1,
            Tok::Texto(s) if negrita <= 0 && !s.trim().is_empty() => return 0,
            Tok::Abre(n, _, _) if n == "img" => return 0,
            _ => {}
        }
    }
    let num: String = texto.chars().take_while(|c| c.is_ascii_digit() || *c == '.').collect();
    let partes = num.trim_end_matches('.').split('.').filter(|x| !x.is_empty()).count();
    if partes >= 2 { 2 } else { 1 }
}

/// Posición del cierre que corresponde a la etiqueta abierta en `toks[i]`.
fn cierre(toks: &[Tok], i: usize) -> usize {
    let Tok::Abre(n, _, false) = &toks[i] else { return i };
    let mut prof = 0;
    for (j, t) in toks.iter().enumerate().skip(i) {
        match t {
            Tok::Abre(m, _, false) if m == n => prof += 1,
            Tok::Cierra(m) if m == n => {
                prof -= 1;
                if prof == 0 {
                    return j;
                }
            }
            _ => {}
        }
    }
    toks.len()
}

/// Una lista (contenido de `<ul>`/`<ol>`) → un bloque por ítem con texto propio. Las listas
/// anidadas se aplanan con su sangría (`n2`, `n3`…) y la numerada conserva su número.
fn lista(toks: &[Tok], ol: bool, start: u32, prof: usize) -> Vec<(String, String)> {
    let mut out = Vec::new();
    let mut num = start;
    let mut k = 0;
    while k < toks.len() {
        let es_li = matches!(&toks[k], Tok::Abre(m, _, false) if m == "li");
        if !es_li {
            k += 1;
            continue;
        }
        let fin = cierre(toks, k);
        let dentro = &toks[k + 1..fin.min(toks.len())];
        // lo propio del ítem y sus sublistas, por separado
        let mut propio: Vec<&[Tok]> = Vec::new();
        let mut subs = Vec::new();
        let mut j = 0;
        let mut desde = 0;
        while j < dentro.len() {
            if let Tok::Abre(m, attrs, false) = &dentro[j] {
                if m == "ul" || m == "ol" {
                    propio.push(&dentro[desde..j]);
                    let f = cierre(dentro, j);
                    let st = attrs.iter().find(|(k, _)| k == "start").and_then(|(_, v)| v.parse::<u32>().ok()).unwrap_or(1);
                    subs.push(lista(&dentro[j + 1..f.min(dentro.len())], m == "ol", st, prof + 1));
                    j = f + 1;
                    desde = j;
                    continue;
                }
            }
            j += 1;
        }
        propio.push(&dentro[desde.min(dentro.len())..]);
        let (mut h, mut t) = (String::new(), String::new());
        for p in propio {
            let (a, b) = limpiar(p);
            h.push_str(&a);
            if !b.is_empty() {
                if !t.is_empty() {
                    t.push(' ');
                }
                t.push_str(&b);
            }
        }
        if !t.is_empty() || h.contains("<img") {
            let clase = if prof > 1 { format!(" class=\"n{}\"", prof.min(4)) } else { String::new() };
            out.push((
                if ol { format!("<ol start=\"{num}\"{clase}><li>{h}</li></ol>") } else { format!("<ul{clase}><li>{h}</li></ul>") },
                t,
            ));
        }
        for s in subs {
            out.extend(s);
        }
        num += 1;
        k = fin + 1;
    }
    out
}

/// `lectorDocx(html)` → `{bloques, indice, sinTexto}`.
pub fn docx(html: &str) -> Value {
    let toks = tokens(html);
    // elementos de primer nivel: (nombre, tokens de adentro sin la etiqueta externa)
    let mut elems: Vec<(String, Vec<(String, String)>, &[Tok])> = Vec::new();
    let mut i = 0;
    while i < toks.len() {
        match &toks[i] {
            Tok::Abre(n, attrs, false) => {
                let j = cierre(&toks, i);
                elems.push((n.clone(), attrs.clone(), &toks[i + 1..j.min(toks.len())]));
                i = j + 1;
            }
            Tok::Abre(n, _, true) if n == "img" => {
                elems.push(("p".into(), vec![], &toks[i..i + 1]));
                i += 1;
            }
            Tok::Texto(s) if !s.trim().is_empty() => {
                elems.push(("p".into(), vec![], &toks[i..i + 1]));
                i += 1;
            }
            _ => i += 1,
        }
    }
    let hay_titulos = elems.iter().any(|(n, _, _)| matches!(n.as_str(), "h1" | "h2" | "h3" | "h4" | "h5" | "h6"));

    let mut bloques = Vec::new();
    let mut indice = Vec::new();
    let mut cap = String::new();
    let poner = |bloques: &mut Vec<Bloque>, tipo: &str, html: String, texto: String, nivel: u8, cap: &str| {
        bloques.push(Bloque { tipo: tipo.into(), texto, html, cap: cap.into(), nivel });
    };
    for (n, attrs, dentro) in elems {
        match n.as_str() {
            "ul" | "ol" => {
                let start = attrs.iter().find(|(k, _)| k == "start").and_then(|(_, v)| v.parse::<u32>().ok()).unwrap_or(1);
                for (h, t) in lista(dentro, n == "ol", start, 1) {
                    poner(&mut bloques, "li", h, t, 0, &cap);
                }
            }
            "table" => {
                let (h, t) = limpiar(dentro);
                if !t.is_empty() || h.contains("<img") {
                    poner(&mut bloques, "tabla", format!("<div class=\"tabla-ancha\"><table>{h}</table></div>"), t, 0, &cap);
                }
            }
            _ => {
                let (h, t) = limpiar(dentro);
                let con_img = h.contains("<img");
                // solo imagen (su texto es el «alt», para buscar)
                let solo_img = con_img && dentro.iter().all(|t| !matches!(t, Tok::Texto(x) if !x.trim().is_empty()));
                if t.is_empty() && !con_img {
                    continue;
                }
                let nivel = match n.as_str() {
                    "h1" => 1,
                    "h2" => 2,
                    "h3" | "h4" | "h5" | "h6" => 3,
                    _ if !hay_titulos => titulo_en_negrita(dentro, &t),
                    _ => 0,
                };
                if nivel > 0 {
                    cap = t.clone();
                    indice.push(json!({ "titulo": t, "i": bloques.len(), "nivel": nivel }));
                    let tag = ["h2", "h3", "h4"][nivel as usize - 1];
                    poner(&mut bloques, &format!("h{nivel}"), format!("<{tag}>{h}</{tag}>"), t, nivel, &cap);
                } else if solo_img {
                    poner(&mut bloques, "img", format!("<p class=\"img\">{h}</p>"), t, 0, &cap);
                } else {
                    poner(&mut bloques, "p", format!("<p>{h}</p>"), t, 0, &cap);
                }
            }
        }
    }
    documento(bloques, indice)
}

/* ---------- PDF ---------- */

/// `lectorPdf(paginas, indice)`: `paginas` = `[{texto}]`; `indice` = `[{titulo, pagina (1…), hijos}]` o null.
pub fn pdf(paginas: &Value, indice: Option<&Value>) -> Result<Value, String> {
    let paginas = paginas.as_array().ok_or("lectorPdf: las páginas no son una lista")?;
    let mut entradas = Vec::new();
    fn aplanar(lista: &[Value], nivel: u8, n: usize, out: &mut Vec<(String, usize, u8)>) {
        for e in lista {
            let titulo = e["titulo"].as_str().unwrap_or("").trim().to_string();
            if let Some(p) = e["pagina"].as_u64().filter(|&p| p >= 1 && (p as usize) <= n) {
                if !titulo.is_empty() {
                    out.push((titulo, p as usize - 1, nivel));
                }
            }
            if let Some(h) = e["hijos"].as_array() {
                aplanar(h, (nivel + 1).min(3), n, out);
            }
        }
    }
    if let Some(l) = indice.and_then(Value::as_array) {
        aplanar(l, 1, paginas.len(), &mut entradas);
    }
    let propio = !entradas.is_empty();
    if !propio {
        entradas = (0..paginas.len()).map(|i| (format!("Página {}", i + 1), i, 1)).collect();
    }
    let bloques: Vec<Bloque> = paginas
        .iter()
        .enumerate()
        .map(|(i, p)| {
            let texto = p["texto"].as_str().unwrap_or("").split_whitespace().collect::<Vec<_>>().join(" ");
            // capítulo: la última entrada del índice que empieza en esta página o antes
            let cap = entradas.iter().filter(|e| e.1 <= i).last().map(|e| e.0.clone()).unwrap_or_else(|| format!("Página {}", i + 1));
            Bloque { tipo: "hojaPdf".into(), texto, html: String::new(), cap, nivel: 0 }
        })
        .collect();
    let indice: Vec<Value> = entradas.into_iter().map(|(t, i, n)| json!({ "titulo": t, "i": i, "nivel": n })).collect();
    let mut doc = documento(bloques, indice);
    doc["indicePropio"] = json!(propio);
    Ok(doc)
}

/* ---------- paginación ---------- */

fn paginas_de(o: &Value, f: &str) -> Result<Vec<i64>, String> {
    o["paginas"]
        .as_array()
        .ok_or(format!("{f}: falta paginas"))?
        .iter()
        .map(|p| p.as_i64().ok_or(format!("{f}: una página no es número")))
        .collect()
}

/// Página donde está el bloque `ancla`.
pub fn pagina(o: &Value) -> Result<Value, String> {
    let p = paginas_de(o, "lectorPagina")?;
    if p.is_empty() {
        return Ok(json!(0));
    }
    let a = o["ancla"].as_i64().unwrap_or(0).clamp(0, p.len() as i64 - 1) as usize;
    Ok(json!(p[a]))
}

pub(crate) fn ancla_de(p: &[i64], pag: i64) -> usize {
    // primer bloque que empieza en la página; si ninguno empieza ahí (un bloque que viene de la
    // anterior), ese bloque partido
    p.iter().position(|&x| x == pag).or_else(|| p.iter().rposition(|&x| x < pag)).unwrap_or(0)
}

/// Primer bloque de la página `pagina`.
pub fn ancla(o: &Value) -> Result<Value, String> {
    let p = paginas_de(o, "lectorAncla")?;
    let pag = o["pagina"].as_i64().ok_or("lectorAncla: falta pagina")?;
    Ok(json!(ancla_de(&p, pag)))
}

/// `{total, pct, cap, marcada}` para la barra inferior y el botón de marcador.
/// `total` (páginas medidas) puede venir de la web: el último bloque puede ocupar varias.
pub fn estado(o: &Value) -> Result<Value, String> {
    let p = paginas_de(o, "lectorEstado")?;
    let ultima = p.iter().copied().max().unwrap_or(0);
    let total = o["total"].as_i64().unwrap_or(0).max(ultima + 1).max(1);
    let pag = o["pagina"].as_i64().ok_or("lectorEstado: falta pagina")?.clamp(0, total - 1);
    let pct = if total > 1 { ((pag as f64) / ((total - 1) as f64) * 100.0).round() as i64 } else { 100 };
    let cap = o["bloques"].as_array().and_then(|b| b.get(ancla_de(&p, pag))).and_then(|b| b["cap"].as_str()).unwrap_or("");
    let marcada = o["marcas"].as_array().is_some_and(|m| {
        m.iter().any(|x| x["ancla"].as_u64().and_then(|a| p.get(a as usize)).is_some_and(|&q| q == pag))
    });
    let mut r = Map::new();
    r.insert("total".into(), json!(total));
    r.insert("pct".into(), json!(pct));
    r.insert("cap".into(), json!(cap));
    r.insert("marcada".into(), json!(marcada));
    Ok(Value::Object(r))
}

/* ---------- Excel ---------- */

fn celda(v: &Value) -> String {
    match v {
        Value::String(s) => s.trim().to_string(),
        Value::Null => String::new(),
        otro => otro.to_string(),
    }
}
fn es_numero(c: &str) -> bool {
    let c = c.trim();
    c.bytes().any(|b| b.is_ascii_digit()) && c.chars().all(|x| x.is_ascii_digit() || " .,-+%/".contains(x))
}

/// `lectorXlsx(hojas)`: `[{hoja, filas: [[celda…]]}]` → `{bloques, indice, hojas}`. Una fila = un
/// bloque; si la hoja tiene más de una fila, la primera es el encabezado (va en `hojas`, se repite
/// en cada página y no es un bloque).
pub fn xlsx(hojas: &Value) -> Result<Value, String> {
    let hojas = hojas.as_array().ok_or("lectorXlsx: las hojas no son una lista")?;
    let (mut bloques, mut indice, mut info) = (Vec::new(), Vec::new(), Vec::new());
    for h in hojas {
        let nombre = h["hoja"].as_str().map(str::trim).filter(|s| !s.is_empty()).unwrap_or("Hoja").to_string();
        let filas: Vec<Vec<String>> = h["filas"]
            .as_array()
            .map(|f| f.iter().map(|r| r.as_array().map(|c| c.iter().map(celda).collect()).unwrap_or_default()).collect())
            .unwrap_or_default();
        let filas: Vec<Vec<String>> = filas
            .into_iter()
            .map(|mut f: Vec<String>| {
                while f.last().is_some_and(|c| c.is_empty()) {
                    f.pop();
                }
                f
            })
            .filter(|f| !f.is_empty())
            .collect();
        if filas.is_empty() {
            continue;
        }
        let cols = filas.iter().map(Vec::len).max().unwrap_or(0);
        let (enc, datos) = if filas.len() > 1 { (Some(&filas[0]), &filas[1..]) } else { (None, &filas[..]) };
        let desde = bloques.len();
        indice.push(json!({ "titulo": nombre, "i": desde, "nivel": 1 }));
        for f in datos {
            let tds: String = (0..cols)
                .map(|k| {
                    let c = f.get(k).map(String::as_str).unwrap_or("");
                    format!("<td{}>{}</td>", if es_numero(c) { " class=\"n\"" } else { "" }, esc(c))
                })
                .collect();
            let texto = f.iter().filter(|c| !c.is_empty()).cloned().collect::<Vec<_>>().join(" · ");
            bloques.push(Bloque { tipo: "fila".into(), texto, html: format!("<tr>{tds}</tr>"), cap: nombre.clone(), nivel: 0 });
        }
        let ths: String = enc.map(|e| (0..cols).map(|k| format!("<th>{}</th>", esc(e.get(k).map(String::as_str).unwrap_or("")))).collect()).unwrap_or_default();
        info.push(json!({ "hoja": nombre, "encabezado": if ths.is_empty() { String::new() } else { format!("<tr>{ths}</tr>") }, "desde": desde, "filas": datos.len() }));
    }
    let mut doc = documento(bloques, indice);
    doc["hojas"] = Value::Array(info);
    Ok(doc)
}

/// `lectorXlsxPaginas({bloques, filasPorPagina})` → `[{hoja, desde, hasta}]`: páginas de filas
/// seguidas de la misma hoja (`cap`), sin mezclar hojas.
pub fn xlsx_paginas(o: &Value) -> Result<Value, String> {
    let b = o["bloques"].as_array().ok_or("lectorXlsxPaginas: falta bloques")?;
    let n = o["filasPorPagina"].as_u64().unwrap_or(1).max(1) as usize;
    let mut out = Vec::new();
    let mut i = 0;
    while i < b.len() {
        let hoja = b[i]["cap"].as_str().unwrap_or("");
        let mut j = i;
        while j + 1 < b.len() && j + 1 - i < n && b[j + 1]["cap"].as_str().unwrap_or("") == hoja {
            j += 1;
        }
        out.push(json!({ "hoja": hoja, "desde": i, "hasta": j }));
        i = j + 1;
    }
    Ok(Value::Array(out))
}

/* ---------- preferencias, progreso, marcadores, copias ---------- */

/// `lectorPref(o)`: preferencias válidas; lo que falta o está fuera de rango va por defecto.
pub fn pref(o: &Value) -> Value {
    let tam = o["tam"].as_i64().filter(|t| (0..=4).contains(t)).unwrap_or(1);
    let fuente = o["fuente"].as_str().filter(|f| matches!(*f, "serif" | "sans")).unwrap_or("serif");
    let interl = match &o["interl"] {
        Value::String(s) => s.clone(),
        Value::Number(n) => n.to_string(),
        _ => String::new(),
    };
    let interl = if matches!(interl.as_str(), "1.4" | "1.6" | "1.85") { interl } else { "1.6".into() };
    let tema = o["tema"].as_str().filter(|t| matches!(*t, "claro" | "sepia" | "oscuro")).unwrap_or("claro");
    json!({ "tam": tam, "fuente": fuente, "interl": interl, "tema": tema })
}

/// `lectorLeido({ancla, bloques})`: «Leído n %». La web guarda como ancla el último bloque cuando
/// se llegó a la última página, así terminar de leer da 100.
pub fn leido(o: &Value) -> Value {
    let b = o["bloques"].as_i64().unwrap_or(0);
    if b <= 1 {
        return json!(if b == 1 { 100 } else { 0 });
    }
    let a = o["ancla"].as_i64().unwrap_or(0).clamp(0, b - 1);
    json!(((a as f64) * 100.0 / ((b - 1) as f64)).round() as i64)
}

/// `lectorMarcar({marcas, paginas, pagina, bloques})`: quita las marcas de esa página o agrega una
/// con el comienzo del primer bloque; ordenadas por ancla.
pub fn marcar(o: &Value, hoy: &str) -> Result<Value, String> {
    let p = paginas_de(o, "lectorMarcar")?;
    let pag = o["pagina"].as_i64().ok_or("lectorMarcar: falta pagina")?;
    let marcas = o["marcas"].as_array().cloned().unwrap_or_default();
    let en_pag = |m: &Value| m["ancla"].as_u64().and_then(|a| p.get(a as usize)).is_some_and(|&q| q == pag);
    if marcas.iter().any(en_pag) {
        return Ok(Value::Array(marcas.into_iter().filter(|m| !en_pag(m)).collect()));
    }
    let a = ancla_de(&p, pag);
    let t = o["bloques"].get(a).and_then(|b| b["texto"].as_str()).unwrap_or("").trim();
    let texto = if t.is_empty() {
        format!("Página {}", pag + 1)
    } else if t.chars().count() > 90 {
        format!("{}…", t.chars().take(89).collect::<String>().trim_end())
    } else {
        t.to_string()
    };
    let mut marcas = marcas;
    marcas.push(json!({ "ancla": a, "texto": texto, "nota": "", "fecha": hoy }));
    marcas.sort_by_key(|m| m["ancla"].as_u64().unwrap_or(0));
    Ok(Value::Array(marcas))
}

/// `lectorPurgar({copias: [{id, bytes, uso}], limite})`: ids a borrar, el de uso más antiguo
/// primero, hasta quedar bajo el límite. La más reciente (la que se acaba de abrir) no se borra.
pub fn purgar(o: &Value) -> Result<Value, String> {
    let mut c: Vec<(&str, f64, &str)> = o["copias"]
        .as_array()
        .ok_or("lectorPurgar: falta copias")?
        .iter()
        .map(|x| (x["id"].as_str().unwrap_or(""), x["bytes"].as_f64().unwrap_or(0.0), x["uso"].as_str().unwrap_or("")))
        .collect();
    let limite = o["limite"].as_f64().ok_or("lectorPurgar: falta limite")?;
    c.sort_by(|a, b| a.2.cmp(b.2));
    let mut total: f64 = c.iter().map(|x| x.1).sum();
    let mut out = Vec::new();
    for (id, bytes, _) in c.iter().take(c.len().saturating_sub(1)) {
        if total <= limite {
            break;
        }
        out.push(json!(id));
        total -= bytes;
    }
    Ok(Value::Array(out))
}

/* ---------- búsqueda ---------- */

/// `lectorBuscar({bloques: [{texto}], q})` → `[{i, ini, largo, antes, coincide, despues}]`. Sin
/// mayúsculas ni tildes; `ini` y `largo` en unidades de JS (UTF-16) sobre el texto original.
pub fn buscar(o: &Value) -> Result<Value, String> {
    let q = crate::clasificar::norm_txt_str(o["q"].as_str().unwrap_or(""));
    let bloques = o["bloques"].as_array().ok_or("lectorBuscar: falta bloques")?;
    let mut out = Vec::new();
    if q.chars().count() < 2 {
        return Ok(json!([]));
    }
    for (i, b) in bloques.iter().enumerate() {
        let chars: Vec<char> = b["texto"].as_str().unwrap_or("").chars().collect();
        let (mut n, mut mapa) = (String::new(), Vec::new()); // byte de `n` → carácter original
        for (k, c) in chars.iter().enumerate() {
            let s = crate::clasificar::sin_marcas(&c.to_lowercase().collect::<String>());
            mapa.extend(std::iter::repeat_n(k, s.len()));
            n.push_str(&s);
        }
        let u16 = |a: usize, z: usize| chars[a..z].iter().map(|c| c.len_utf16()).sum::<usize>();
        let trozo = |a: usize, z: usize| chars[a..z].iter().collect::<String>();
        for (pos, _) in n.match_indices(&q) {
            let (ci, cf) = (mapa[pos], mapa[pos + q.len() - 1] + 1);
            let (a, z) = (ci.saturating_sub(40), (cf + 50).min(chars.len()));
            out.push(json!({
                "i": i, "ini": u16(0, ci), "largo": u16(ci, cf),
                "antes": format!("{}{}", if a > 0 { "…" } else { "" }, trozo(a, ci)),
                "coincide": trozo(ci, cf),
                "despues": format!("{}{}", trozo(cf, z), if z < chars.len() { "…" } else { "" }),
            }));
            if out.len() >= 500 {
                return Ok(Value::Array(out));
            }
        }
    }
    Ok(Value::Array(out))
}

#[cfg(test)]
mod pruebas {
    use super::*;
    #[test]
    fn docx_lista_y_titulos() {
        let d = docx("<h1>1. Objetivo</h1><p>Hola &amp; chau <script>x</script></p><ol><li>uno<ol><li>a</li></ol></li><li>dos</li></ol>");
        let b = d["bloques"].as_array().unwrap();
        assert_eq!(b.len(), 5);
        assert_eq!(b[1]["html"], "<p>Hola &amp; chau x</p>");
        assert_eq!(b[2]["texto"], "uno");
        assert_eq!(b[3]["html"], "<ol start=\"1\" class=\"n2\"><li>a</li></ol>");
        assert_eq!(b[4]["html"], "<ol start=\"2\"><li>dos</li></ol>");
        assert_eq!(b[4]["cap"], "1. Objetivo");
    }
}
