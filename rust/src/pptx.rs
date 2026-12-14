//! PowerPoint (.pptx) → láminas para el lector (spec 005, research R3, opción A).
//! JSZip abre el archivo en el navegador y manda los XML (`archivos`: ruta → texto) y las imágenes
//! (`medios`: ruta → URL `blob:` o `data:image/`). Aquí se leen con `quick-xml` y se arma el HTML
//! de cada lámina con posiciones en % del tamaño de la presentación, así se escala con la pantalla.
//! Dibuja cuadros de texto (con herencia de la diapositiva patrón y el diseño), imágenes, rellenos
//! sólidos, tablas y grupos. Gráficos y SmartArt quedan como un recuadro «Gráfico: …».

use crate::lector::{documento, esc, sin_entidades, Bloque};
use quick_xml::events::{BytesStart, Event};
use quick_xml::Reader;
use serde_json::{json, Map, Value};
use std::collections::HashMap;

/* ---------- árbol XML mínimo ---------- */

#[derive(Default)]
pub struct Nodo {
    n: String,                // nombre sin prefijo (sp, xfrm…)
    a: Vec<(String, String)>, // atributos con prefijo (r:embed, val…)
    h: Vec<Nodo>,
    t: String,
}

impl Nodo {
    fn de(e: &BytesStart) -> Nodo {
        let n = e.local_name().as_ref().to_string();
        let a = e
            .attributes()
            .with_checks(false)
            .flatten()
            .map(|x| (x.key.as_ref().to_string(), sin_entidades(&x.value)))
            .collect();
        Nodo { n, a, ..Default::default() }
    }
    fn h(&self, n: &str) -> Option<&Nodo> {
        self.h.iter().find(|x| x.n == n)
    }
    fn hs<'a>(&'a self, n: &'a str) -> impl Iterator<Item = &'a Nodo> + 'a {
        self.h.iter().filter(move |x| x.n == n)
    }
    fn ruta(&self, r: &[&str]) -> Option<&Nodo> {
        r.iter().try_fold(self, |n, p| n.h(p))
    }
    fn at(&self, k: &str) -> Option<&str> {
        self.a.iter().find(|(x, _)| x == k).map(|(_, v)| v.as_str())
    }
    fn num(&self, k: &str) -> Option<f64> {
        self.at(k)?.parse().ok()
    }
    /// Raíz del documento (el árbol empieza en un nodo vacío).
    fn doc(&self) -> &Nodo {
        self.h.iter().find(|x| !x.n.is_empty()).unwrap_or(self)
    }
}

pub fn arbol(xml: &str) -> Nodo {
    let mut r = Reader::from_str(xml);
    r.config_mut().check_end_names = false;
    let mut pila = vec![Nodo::default()];
    fn cerrar(pila: &mut Vec<Nodo>) {
        if pila.len() > 1 {
            let n = pila.pop().unwrap();
            pila.last_mut().unwrap().h.push(n);
        }
    }
    loop {
        match r.read_event() {
            Ok(Event::Start(e)) => pila.push(Nodo::de(&e)),
            Ok(Event::Empty(e)) => {
                let n = Nodo::de(&e);
                pila.last_mut().unwrap().h.push(n);
            }
            Ok(Event::End(_)) => cerrar(&mut pila),
            Ok(Event::Text(t)) => pila.last_mut().unwrap().t.push_str(&sin_entidades(&t)),
            Ok(Event::GeneralRef(g)) => pila.last_mut().unwrap().t.push_str(&sin_entidades(&format!("&{};", &*g))),
            Ok(Event::CData(c)) => pila.last_mut().unwrap().t.push_str(&c),
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    while pila.len() > 1 {
        cerrar(&mut pila);
    }
    pila.pop().unwrap()
}

/* ---------- rutas y relaciones ---------- */

fn junta(base: &str, destino: &str) -> String {
    if let Some(t) = destino.strip_prefix('/') {
        return t.into();
    }
    let mut partes: Vec<&str> = base.split('/').collect();
    partes.pop();
    for p in destino.split('/') {
        match p {
            ".." => {
                partes.pop();
            }
            "." | "" => {}
            x => partes.push(x),
        }
    }
    partes.join("/")
}

/// Id → ruta completa, de `<carpeta>/_rels/<archivo>.rels`.
fn rels(archivos: &Map<String, Value>, ruta: &str) -> HashMap<String, String> {
    let (dir, f) = ruta.rsplit_once('/').unwrap_or(("", ruta));
    let Some(xml) = archivos.get(&format!("{dir}/_rels/{f}.rels")).and_then(Value::as_str) else { return HashMap::new() };
    let a = arbol(xml);
    a.doc()
        .hs("Relationship")
        .filter(|r| r.at("TargetMode") != Some("External"))
        .filter_map(|r| Some((r.at("Id")?.to_string(), junta(ruta, r.at("Target")?))))
        .collect()
}

/* ---------- colores ---------- */

struct Ctx<'a> {
    cx: f64,
    tema: HashMap<String, String>,
    medios: &'a Map<String, Value>,
}

fn a_hsl([r, g, b]: [f64; 3]) -> (f64, f64, f64) {
    let (mx, mn) = (r.max(g).max(b), r.min(g).min(b));
    let l = (mx + mn) / 2.0;
    if mx == mn {
        return (0.0, 0.0, l);
    }
    let d = mx - mn;
    let s = if l > 0.5 { d / (2.0 - mx - mn) } else { d / (mx + mn) };
    let h = if mx == r {
        (g - b) / d + if g < b { 6.0 } else { 0.0 }
    } else if mx == g {
        (b - r) / d + 2.0
    } else {
        (r - g) / d + 4.0
    };
    (h / 6.0, s, l)
}
fn de_hsl(h: f64, s: f64, l: f64) -> [f64; 3] {
    if s == 0.0 {
        return [l, l, l];
    }
    let q = if l < 0.5 { l * (1.0 + s) } else { l + s - l * s };
    let p = 2.0 * l - q;
    let f = |mut t: f64| {
        if t < 0.0 {
            t += 1.0
        }
        if t > 1.0 {
            t -= 1.0
        }
        if t < 1.0 / 6.0 {
            p + (q - p) * 6.0 * t
        } else if t < 0.5 {
            q
        } else if t < 2.0 / 3.0 {
            p + (q - p) * (2.0 / 3.0 - t) * 6.0
        } else {
            p
        }
    };
    [f(h + 1.0 / 3.0), f(h), f(h - 1.0 / 3.0)]
}

fn modificar(hex: &str, n: &Nodo) -> String {
    let v = u32::from_str_radix(hex.get(..6).unwrap_or("000000"), 16).unwrap_or(0);
    let mut rgb = [((v >> 16) & 255) as f64 / 255.0, ((v >> 8) & 255) as f64 / 255.0, (v & 255) as f64 / 255.0];
    for m in &n.h {
        let x = m.num("val").unwrap_or(100000.0) / 100000.0;
        match m.n.as_str() {
            "lumMod" | "lumOff" => {
                let (h, s, l) = a_hsl(rgb);
                let l = if m.n == "lumMod" { l * x } else { l + x };
                rgb = de_hsl(h, s, l.clamp(0.0, 1.0));
            }
            "tint" => rgb.iter_mut().for_each(|c| *c += (1.0 - *c) * (1.0 - x)),
            "shade" => rgb.iter_mut().for_each(|c| *c *= x),
            _ => {}
        }
    }
    let b = |c: f64| (c.clamp(0.0, 1.0) * 255.0).round() as u8;
    format!("#{:02X}{:02X}{:02X}", b(rgb[0]), b(rgb[1]), b(rgb[2]))
}

/// Color de un nodo que contiene `srgbClr`, `schemeClr`, `sysClr` o `prstClr` (p. ej. `solidFill`).
fn color(c: &Ctx, n: &Nodo) -> Option<String> {
    for h in &n.h {
        let base = match h.n.as_str() {
            "srgbClr" => h.at("val").map(String::from),
            "sysClr" => h.at("lastClr").map(String::from),
            "schemeClr" => {
                let k = match h.at("val")? {
                    "tx1" => "dk1",
                    "bg1" => "lt1",
                    "tx2" => "dk2",
                    "bg2" => "lt2",
                    x => x,
                };
                c.tema.get(k).cloned()
            }
            "prstClr" => match h.at("val") {
                Some("white") => Some("FFFFFF".into()),
                Some("black") => Some("000000".into()),
                _ => None,
            },
            _ => continue,
        };
        return base.map(|b| modificar(&b, h));
    }
    None
}

fn tema(xml: Option<&str>) -> HashMap<String, String> {
    let mut t: HashMap<String, String> = [("dk1", "000000"), ("lt1", "FFFFFF"), ("dk2", "44546A"), ("lt2", "E7E6E6"), ("accent1", "4472C4"), ("accent2", "ED7D31"), ("accent3", "A5A5A5"), ("accent4", "FFC000"), ("accent5", "5B9BD5"), ("accent6", "70AD47")]
        .iter()
        .map(|(k, v)| (k.to_string(), v.to_string()))
        .collect();
    if let Some(a) = xml.map(arbol) {
        if let Some(cs) = a.doc().ruta(&["themeElements", "clrScheme"]) {
            for h in &cs.h {
                if let Some(v) = h.h("srgbClr").and_then(|x| x.at("val")).or_else(|| h.h("sysClr").and_then(|x| x.at("lastClr"))) {
                    t.insert(h.n.clone(), v.to_string());
                }
            }
        }
    }
    t
}

/* ---------- capas: diapositiva, diseño, patrón ---------- */

struct Capa {
    a: Nodo,
    rels: HashMap<String, String>,
}
impl Capa {
    fn arbol_sp(&self) -> Option<&Nodo> {
        self.a.doc().ruta(&["cSld", "spTree"])
    }
    fn url(&self, c: &Ctx, rid: &str) -> Option<String> {
        let u = c.medios.get(self.rels.get(rid)?)?.as_str()?;
        (u.starts_with("blob:") || u.starts_with("data:image/")).then(|| u.to_string())
    }
}

/// `(tipo, idx)` del marcador de posición de una forma, si lo es.
fn ph(sp: &Nodo) -> Option<(String, Option<String>)> {
    let nv = sp.h.iter().find(|x| x.n.starts_with("nv"))?;
    let p = nv.ruta(&["nvPr", "ph"])?;
    Some((p.at("type").unwrap_or("body").to_string(), p.at("idx").map(String::from)))
}
fn familia(t: &str) -> &str {
    match t {
        "ctrTitle" | "title" => "title",
        "subTitle" | "body" | "obj" => "body",
        x => x,
    }
}
/// Forma equivalente en el diseño o el patrón: primero por `idx`, luego por tipo.
fn par<'a>(capa: &'a Capa, tipo: &str, idx: &Option<String>) -> Option<&'a Nodo> {
    let t = capa.arbol_sp()?;
    let sps: Vec<&Nodo> = t.hs("sp").collect();
    idx.as_ref()
        .and_then(|i| sps.iter().find(|s| ph(s).is_some_and(|p| p.1.as_deref() == Some(i.as_str()))))
        .or_else(|| sps.iter().find(|s| ph(s).is_some_and(|p| p.0 == tipo)))
        .or_else(|| sps.iter().find(|s| ph(s).is_some_and(|p| familia(&p.0) == familia(tipo))))
        .copied()
}

/* ---------- posición ---------- */

#[derive(Clone, Copy)]
struct Xf {
    ox: f64,
    oy: f64,
    sx: f64,
    sy: f64,
    chx: f64,
    chy: f64,
}
const IDENT: Xf = Xf { ox: 0.0, oy: 0.0, sx: 1.0, sy: 1.0, chx: 0.0, chy: 0.0 };

/// `(x, y, w, h, giro)` en EMU de un `xfrm`.
fn caja(x: &Nodo) -> Option<(f64, f64, f64, f64, f64)> {
    let off = x.h("off")?;
    let ext = x.h("ext")?;
    Some((off.num("x")?, off.num("y")?, ext.num("cx")?, ext.num("cy")?, x.num("rot").unwrap_or(0.0) / 60000.0))
}

fn pct(v: f64) -> String {
    let s = format!("{v:.2}");
    s.trim_end_matches('0').trim_end_matches('.').to_string()
}

/* ---------- texto ---------- */

#[derive(Clone, Default)]
struct Estilo {
    sz: Option<f64>,
    b: bool,
    i: bool,
    u: bool,
    color: Option<String>,
    algn: Option<String>,
    bu: Option<Option<String>>, // Some(None) = sin viñeta; Some(Some("#")) = numerada
    marl: f64,
    indent: f64,
}

fn rpr(c: &Ctx, e: &mut Estilo, r: &Nodo) {
    if let Some(s) = r.num("sz") {
        e.sz = Some(s / 100.0);
    }
    if let Some(b) = r.at("b") {
        e.b = b == "1" || b == "true";
    }
    if let Some(i) = r.at("i") {
        e.i = i == "1" || i == "true";
    }
    if let Some(u) = r.at("u") {
        e.u = u != "none";
    }
    if let Some(col) = r.h("solidFill").and_then(|f| color(c, f)) {
        e.color = Some(col);
    }
}
fn ppr(c: &Ctx, e: &mut Estilo, p: &Nodo) {
    if let Some(a) = p.at("algn") {
        e.algn = Some(a.into());
    }
    if let Some(m) = p.num("marL") {
        e.marl = m;
    }
    if let Some(m) = p.num("indent") {
        e.indent = m;
    }
    if p.h("buNone").is_some() {
        e.bu = Some(None);
    } else if p.h("buAutoNum").is_some() {
        e.bu = Some(Some("#".into()));
    } else if let Some(ch) = p.h("buChar").and_then(|b| b.at("char")) {
        let ok = ['•', '-', '–', '—', '·', '*', '>', '»', '○', '■', '▪', '►', '✓', '◦'];
        e.bu = Some(Some(if ch.chars().count() == 1 && ok.contains(&ch.chars().next().unwrap()) { ch.into() } else { "•".into() }));
    }
    if let Some(d) = p.h("defRPr") {
        rpr(c, e, d);
    }
}

/// Párrafos de un `txBody` como HTML; `bases` = listas de estilo heredadas (lstStyle) de menor a
/// mayor prioridad; devuelve (html, texto plano).
fn parrafos(c: &Ctx, tx: &Nodo, bases: &[&Nodo], inicial: &Estilo, forzado: Option<&String>, escala: f64) -> (String, String) {
    let mut html = String::new();
    let mut texto = Vec::new();
    let mut num = [0u32; 9];
    let em = |pt: f64| pct(pt * escala * 1_270_000.0 / c.cx);
    let lst = tx.h("lstStyle");
    for p in tx.hs("p") {
        let pp = p.h("pPr");
        let lvl = pp.and_then(|x| x.num("lvl")).unwrap_or(0.0).clamp(0.0, 8.0) as usize;
        let clave = format!("lvl{}pPr", lvl + 1);
        let mut e = inicial.clone();
        for b in bases {
            if let Some(x) = b.h(&clave) {
                ppr(c, &mut e, x);
            }
        }
        // el color del estilo de la forma (p. ej. texto blanco sobre un círculo de color) pesa más
        // que lo heredado del patrón; lo propio de la forma, más que ambos
        if let Some(col) = forzado {
            e.color = Some(col.clone());
        }
        if let Some(x) = lst.and_then(|l| l.h(&clave)) {
            ppr(c, &mut e, x);
        }
        if let Some(x) = pp {
            ppr(c, &mut e, x);
        }
        let mut runs = String::new();
        let mut plano = String::new();
        let mut primero: Option<f64> = None;
        for r in &p.h {
            match r.n.as_str() {
                "r" | "fld" => {
                    let t = r.h("t").map(|t| t.t.as_str()).unwrap_or("");
                    if t.is_empty() {
                        continue;
                    }
                    let mut re = e.clone();
                    if let Some(x) = r.h("rPr") {
                        rpr(c, &mut re, x);
                    }
                    let sz = re.sz.unwrap_or(18.0);
                    primero.get_or_insert(sz);
                    let mut st = format!("font-size:{}em", em(sz));
                    if re.b {
                        st.push_str(";font-weight:700");
                    }
                    if re.i {
                        st.push_str(";font-style:italic");
                    }
                    if re.u {
                        st.push_str(";text-decoration:underline");
                    }
                    if let Some(col) = &re.color {
                        st.push_str(&format!(";color:{col}"));
                    }
                    runs.push_str(&format!("<span style=\"{st}\">{}</span>", esc(t)));
                    plano.push_str(t);
                }
                "br" => {
                    runs.push_str("<br>");
                    plano.push(' ');
                }
                _ => {}
            }
        }
        let mut st = String::new();
        if let Some(a) = e.algn.as_deref() {
            st.push_str(match a {
                "ctr" => "text-align:center;",
                "r" => "text-align:right;",
                "just" | "dist" => "text-align:justify;",
                _ => "",
            });
        }
        let emu = |v: f64| pct(v * 100.0 / c.cx);
        if e.marl != 0.0 {
            st.push_str(&format!("margin-left:{}em;", emu(e.marl)));
        }
        if e.indent != 0.0 {
            st.push_str(&format!("text-indent:{}em;", emu(e.indent)));
        }
        if plano.trim().is_empty() {
            // renglón vacío: conserva su alto
            let sz = p.h("endParaRPr").and_then(|x| x.num("sz")).map(|s| s / 100.0).or(e.sz).unwrap_or(18.0);
            html.push_str(&format!("<p style=\"{st}\"><span style=\"font-size:{}em\">\u{a0}</span></p>", em(sz)));
            num[lvl] = 0;
            continue;
        }
        let vineta = match &e.bu {
            Some(Some(b)) if b == "#" => {
                num[lvl] += 1;
                format!("{}.", num[lvl])
            }
            Some(Some(b)) => b.clone(),
            _ => String::new(),
        };
        if !vineta.is_empty() {
            // la viñeta ocupa la sangría francesa: el texto empieza justo en marL, como en PowerPoint
            let ancho = if e.indent < 0.0 { format!(" style=\"width:{}em\"", emu(-e.indent)) } else { String::new() };
            runs = format!("<span class=\"l-bu\"{ancho}><span style=\"font-size:{}em\">{}</span></span>{runs}", em(primero.unwrap_or(18.0)), esc(&vineta));
        }
        html.push_str(&format!("<p style=\"{st}\">{runs}</p>"));
        texto.push(plano.split_whitespace().collect::<Vec<_>>().join(" "));
    }
    (html, texto.join(" "))
}

/* ---------- formas ---------- */

struct Lamina<'a> {
    c: &'a Ctx<'a>,
    capas: Vec<&'a Capa>, // [diapositiva, diseño, patrón]
    html: String,
    texto: Vec<String>,
    titulo: String,
}

impl Lamina<'_> {
    fn pos(&self, xf: &Xf, (x, y, w, h, giro): (f64, f64, f64, f64, f64), cy: f64) -> String {
        let c = self.c;
        let mut s = format!(
            "left:{}%;top:{}%;width:{}%;height:{}%",
            pct((xf.ox + (x - xf.chx) * xf.sx) * 100.0 / c.cx),
            pct((xf.oy + (y - xf.chy) * xf.sy) * 100.0 / cy),
            pct(w * xf.sx * 100.0 / c.cx),
            pct(h * xf.sy * 100.0 / cy)
        );
        if giro != 0.0 {
            s.push_str(&format!(";transform:rotate({}deg)", pct(giro)));
        }
        s
    }

    /// Recorre un `spTree` o `grpSp`. `capa` = 0 diapositiva, 1 diseño, 2 patrón (de esas solo se
    /// dibujan las formas que no son marcadores de posición).
    fn arbol(&mut self, t: &Nodo, xf: Xf, capa: usize, cy: f64) {
        for f in &t.h {
            if f.h.iter().find(|x| x.n.starts_with("nv")).and_then(|nv| nv.h("cNvPr")).and_then(|x| x.at("hidden")) == Some("1") {
                continue;
            }
            if capa > 0 && ph(f).is_some() {
                continue;
            }
            match f.n.as_str() {
                "sp" | "cxnSp" => self.forma(f, xf, capa, cy),
                "pic" => self.imagen(f, xf, capa, cy),
                "graphicFrame" => self.marco(f, xf, cy),
                "grpSp" => {
                    let Some(g) = f.ruta(&["grpSpPr", "xfrm"]) else { continue };
                    let (Some((x, y, w, h, _)), Some(co), Some(ce)) = (caja(g), g.h("chOff"), g.h("chExt")) else { continue };
                    let (cw, ch) = (ce.num("cx").unwrap_or(w), ce.num("cy").unwrap_or(h));
                    let nuevo = Xf {
                        ox: xf.ox + (x - xf.chx) * xf.sx,
                        oy: xf.oy + (y - xf.chy) * xf.sy,
                        sx: xf.sx * if cw > 0.0 { w / cw } else { 1.0 },
                        sy: xf.sy * if ch > 0.0 { h / ch } else { 1.0 },
                        chx: co.num("x").unwrap_or(0.0),
                        chy: co.num("y").unwrap_or(0.0),
                    };
                    self.arbol(f, nuevo, capa, cy);
                }
                _ => {}
            }
        }
    }

    fn forma(&mut self, sp: &Nodo, xf: Xf, capa: usize, cy: f64) {
        let c = self.c;
        let marca = ph(sp);
        // pares en el diseño y el patrón (para heredar posición y estilo de texto)
        let pares: Vec<&Nodo> = match &marca {
            Some((t, i)) if capa == 0 => self.capas[1..].iter().filter_map(|k| par(k, t, i)).collect(),
            _ => vec![],
        };
        let sppr = sp.h("spPr");
        let xfrm = sppr.and_then(|s| s.h("xfrm")).or_else(|| pares.iter().find_map(|p| p.ruta(&["spPr", "xfrm"])));
        let estilo = sp.h("style");
        let mut css = String::new();
        // relleno
        let relleno = sppr.and_then(|s| s.h.iter().find(|x| matches!(x.n.as_str(), "solidFill" | "gradFill" | "noFill" | "blipFill")));
        match relleno {
            Some(r) if r.n == "solidFill" => {
                if let Some(col) = color(c, r) {
                    css.push_str(&format!(";background:{col}"));
                }
            }
            Some(r) if r.n == "gradFill" => {
                if let Some(col) = r.ruta(&["gsLst", "gs"]).and_then(|g| color(c, g)) {
                    css.push_str(&format!(";background:{col}"));
                }
            }
            None => {
                if let Some(f) = estilo.and_then(|s| s.h("fillRef")).filter(|f| f.at("idx").is_some_and(|i| i != "0")) {
                    if let Some(col) = color(c, f) {
                        css.push_str(&format!(";background:{col}"));
                    }
                }
            }
            _ => {}
        }
        // borde
        let ln = sppr.and_then(|s| s.h("ln"));
        let linea = match ln {
            Some(l) if l.h("noFill").is_some() => None,
            Some(l) if l.h("solidFill").is_some() => l.h("solidFill").and_then(|f| color(c, f)),
            _ => estilo.and_then(|s| s.h("lnRef")).filter(|f| f.at("idx").is_some_and(|i| i != "0")).and_then(|f| color(c, f)),
        };
        if let Some(col) = linea {
            let w = ln.and_then(|l| l.num("w")).unwrap_or(12700.0);
            css.push_str(&format!(";border:max(1px,{}em) solid {col}", pct(w * 100.0 / c.cx)));
        }
        match sppr.and_then(|s| s.h("prstGeom")).and_then(|g| g.at("prst")) {
            Some("ellipse") => css.push_str(";border-radius:50%"),
            Some("roundRect") => css.push_str(";border-radius:8%"),
            _ => {}
        }
        // texto
        let (mut ptxt, mut plano) = (String::new(), String::new());
        if let Some(tx) = sp.h("txBody") {
            let clase = match &marca {
                Some((t, _)) if familia(t) == "title" => "titleStyle",
                Some(_) => "bodyStyle",
                None => "otherStyle",
            };
            let patron = self.capas.last().map(|k| &k.a);
            let mut bases: Vec<&Nodo> = patron.and_then(|p| p.doc().ruta(&["txStyles", clase])).into_iter().collect();
            for p in pares.iter().rev() {
                if let Some(l) = p.ruta(&["txBody", "lstStyle"]) {
                    bases.push(l);
                }
            }
            let inicial = Estilo { color: c.tema.get("dk1").map(|v| format!("#{v}")), ..Default::default() };
            let forzado = estilo.and_then(|s| s.h("fontRef")).and_then(|f| color(c, f));
            let bp = tx.h("bodyPr").or_else(|| pares.iter().find_map(|p| p.ruta(&["txBody", "bodyPr"])));
            let escala = bp.and_then(|b| b.h("normAutofit")).and_then(|a| a.num("fontScale")).map(|f| f / 100000.0).unwrap_or(1.0);
            (ptxt, plano) = parrafos(c, tx, &bases, &inicial, forzado.as_ref(), escala);
            if !plano.is_empty() {
                let ins = |k: &str, d: f64| pct(bp.and_then(|b| b.num(k)).unwrap_or(d) * 100.0 / c.cx);
                css.push_str(&format!(";padding:{}em {}em {}em {}em", ins("tIns", 45720.0), ins("rIns", 91440.0), ins("bIns", 45720.0), ins("lIns", 91440.0)));
                match bp.and_then(|b| b.at("anchor")) {
                    Some("ctr") => css.push_str(";justify-content:center"),
                    Some("b") => css.push_str(";justify-content:flex-end"),
                    _ => {}
                }
            }
        }
        if plano.is_empty() {
            ptxt.clear();
        }
        if ptxt.is_empty() && !css.contains("background") && !css.contains("border:") {
            return;
        }
        let pos = match xfrm.and_then(caja) {
            Some(b) => self.pos(&xf, b, cy),
            None if plano.is_empty() => return,
            None => "left:5%;top:5%;width:90%;height:90%".into(),
        };
        if !plano.is_empty() {
            if matches!(&marca, Some((t, _)) if familia(t) == "title") && self.titulo.is_empty() {
                self.titulo = plano.clone();
            }
            self.texto.push(plano);
        }
        self.html.push_str(&format!("<div class=\"l-f\" style=\"{pos}{css}\">{ptxt}</div>"));
    }

    fn imagen(&mut self, pic: &Nodo, xf: Xf, capa: usize, cy: f64) {
        let Some(b) = pic.ruta(&["spPr", "xfrm"]).and_then(caja) else { return };
        let Some(rid) = pic.ruta(&["blipFill", "blip"]).and_then(|b| b.at("r:embed")) else { return };
        let Some(url) = self.capas[capa].url(self.c, rid) else { return };
        let alt = pic.ruta(&["nvPicPr", "cNvPr"]).and_then(|x| x.at("descr")).unwrap_or("");
        self.html.push_str(&format!("<img class=\"l-f\" src=\"{}\" alt=\"{}\" style=\"{}\">", esc(&url), esc(alt), self.pos(&xf, b, cy)));
    }

    /// Tablas; gráficos y SmartArt → aviso.
    fn marco(&mut self, g: &Nodo, xf: Xf, cy: f64) {
        let c = self.c;
        let Some(b) = g.h("xfrm").and_then(caja) else { return };
        let pos = self.pos(&xf, b, cy);
        let Some(tbl) = g.ruta(&["graphic", "graphicData", "tbl"]) else {
            self.html.push_str(&format!("<div class=\"l-f l-aviso\" style=\"{pos}\"><span>Gráfico: descarga el archivo para verlo</span></div>"));
            return;
        };
        let mut filas = String::new();
        let inicial = Estilo { color: c.tema.get("dk1").map(|v| format!("#{v}")), ..Default::default() };
        for tr in tbl.hs("tr") {
            filas.push_str("<tr>");
            for tc in tr.hs("tc") {
                if tc.at("hMerge").is_some() || tc.at("vMerge").is_some() {
                    continue;
                }
                let mut at = String::new();
                for (k, n) in [("gridSpan", "colspan"), ("rowSpan", "rowspan")] {
                    if let Some(v) = tc.num(k).filter(|v| *v > 1.0 && *v < 100.0) {
                        at.push_str(&format!(" {n}=\"{v}\""));
                    }
                }
                if let Some(col) = tc.ruta(&["tcPr", "solidFill"]).and_then(|f| color(c, f)) {
                    at.push_str(&format!(" style=\"background:{col}\""));
                }
                let (h, t) = tc.h("txBody").map(|x| parrafos(c, x, &[], &inicial, None, 1.0)).unwrap_or_default();
                if !t.is_empty() {
                    self.texto.push(t);
                }
                filas.push_str(&format!("<td{at}>{h}</td>"));
            }
            filas.push_str("</tr>");
        }
        self.html.push_str(&format!("<div class=\"l-f\" style=\"{pos}\"><table class=\"l-tab\">{filas}</table></div>"));
    }
}

/// Fondo de la lámina: el de la diapositiva, si no el del diseño, si no el del patrón.
fn fondo(c: &Ctx, capas: &[&Capa]) -> String {
    for k in capas {
        let Some(bg) = k.a.doc().ruta(&["cSld", "bg"]) else { continue };
        if let Some(p) = bg.h("bgPr") {
            if let Some(col) = p.h("solidFill").and_then(|f| color(c, f)) {
                return format!("background:{col}");
            }
            if let Some(col) = p.ruta(&["gradFill", "gsLst", "gs"]).and_then(|g| color(c, g)) {
                return format!("background:{col}");
            }
            if let Some(u) = p.ruta(&["blipFill", "blip"]).and_then(|b| b.at("r:embed")).and_then(|r| k.url(c, r)) {
                return format!("background:#fff url('{}') center/cover", esc(&u));
            }
        }
        if let Some(col) = bg.h("bgRef").and_then(|r| color(c, r)) {
            return format!("background:{col}");
        }
    }
    "background:#fff".into()
}

/// `lectorPptx({archivos, medios})` → `{bloques, indice, sinTexto, ar}`; un bloque por lámina.
pub fn pptx(o: &Value) -> Result<Value, String> {
    let archivos = o["archivos"].as_object().ok_or("lectorPptx: faltan los archivos")?;
    let vacio = Map::new();
    let medios = o["medios"].as_object().unwrap_or(&vacio);
    let pres = arbol(archivos.get("ppt/presentation.xml").and_then(Value::as_str).ok_or("lectorPptx: no es una presentación")?);
    let p = pres.doc();
    let tam = p.h("sldSz");
    let cx = tam.and_then(|t| t.num("cx")).filter(|v| *v > 0.0).unwrap_or(12_192_000.0);
    let cy = tam.and_then(|t| t.num("cy")).filter(|v| *v > 0.0).unwrap_or(6_858_000.0);
    let prels = rels(archivos, "ppt/presentation.xml");
    let rutas: Vec<String> = p
        .ruta(&["sldIdLst"])
        .map(|l| l.hs("sldId").filter_map(|s| prels.get(s.at("r:id")?).cloned()).collect())
        .unwrap_or_default();
    let ctx = Ctx { cx, tema: tema(archivos.get("ppt/theme/theme1.xml").and_then(Value::as_str)), medios };
    let mut cache: HashMap<String, Capa> = HashMap::new();
    fn cargar(cache: &mut HashMap<String, Capa>, archivos: &Map<String, Value>, ruta: &str) -> Option<()> {
        if !cache.contains_key(ruta) {
            let a = arbol(archivos.get(ruta)?.as_str()?);
            cache.insert(ruta.to_string(), Capa { a, rels: rels(archivos, ruta) });
        }
        Some(())
    }
    // diseño y patrón de cada lámina
    let mut cadena: Vec<Vec<String>> = Vec::new();
    for r in &rutas {
        let mut c = vec![];
        if cargar(&mut cache, archivos, r).is_some() {
            c.push(r.clone());
            let rel = |k: &Capa, tipo: &str| k.rels.values().find(|v| v.contains(tipo)).cloned();
            if let Some(l) = rel(&cache[r], "slideLayouts/") {
                if cargar(&mut cache, archivos, &l).is_some() {
                    c.push(l.clone());
                    if let Some(m) = rel(&cache[&l], "slideMasters/") {
                        if cargar(&mut cache, archivos, &m).is_some() {
                            c.push(m);
                        }
                    }
                }
            }
        }
        cadena.push(c);
    }
    let mut bloques = Vec::new();
    let mut indice = Vec::new();
    for (n, c) in cadena.iter().enumerate() {
        if c.is_empty() {
            continue;
        }
        let capas: Vec<&Capa> = c.iter().map(|r| &cache[r]).collect();
        let mut l = Lamina { c: &ctx, capas: capas.clone(), html: String::new(), texto: vec![], titulo: String::new() };
        // patrón y diseño primero (debajo), salvo que el diseño o la lámina digan que no
        let muestra = |k: &Capa| k.a.doc().at("showMasterSp") != Some("0");
        if capas.len() == 3 && muestra(capas[0]) && muestra(capas[1]) {
            if let Some(t) = capas[2].arbol_sp() {
                l.arbol(t, IDENT, 2, cy);
            }
        }
        if capas.len() >= 2 && muestra(capas[0]) {
            if let Some(t) = capas[1].arbol_sp() {
                l.arbol(t, IDENT, 1, cy);
            }
        }
        if let Some(t) = capas[0].arbol_sp() {
            l.arbol(t, IDENT, 0, cy);
        }
        let titulo = if l.titulo.is_empty() { format!("Lámina {}", n + 1) } else { l.titulo.clone() };
        indice.push(json!({ "titulo": titulo, "i": bloques.len(), "nivel": 1 }));
        bloques.push(Bloque {
            tipo: "lamina".into(),
            texto: l.texto.join(" "),
            html: format!("<div class=\"l-lam\" style=\"{}\">{}</div>", fondo(&ctx, &capas), l.html),
            cap: titulo,
            nivel: 0,
        });
    }
    if bloques.is_empty() {
        return Err("lectorPptx: la presentación no tiene láminas".into());
    }
    let mut doc = documento(bloques, indice);
    doc["ar"] = json!(cx / cy);
    Ok(doc)
}
