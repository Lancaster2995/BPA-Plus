//! Compara cada función de Rust con lo que dio el JS original (rust/casos/*.json, grabados con
//! `node rust/grabar-casos.mjs`). Llama a las mismas exportaciones que usa js/nucleo.js.

use bpa_nucleo as n;
use serde_json::Value;
use std::fs;

/// Argumento como lo manda js/nucleo.js: JSON en texto, o "undefined".
fn arg(v: &Value) -> String {
    if v.get("$js").and_then(Value::as_str) == Some("undefined") { "undefined".into() } else { v.to_string() }
}
fn num(x: f64) -> Value {
    if x.is_finite() { serde_json::json!(x) } else { serde_json::json!({ "$js": n::js::num_str(x) }) }
}
fn mismo_num(a: &Value, b: &Value) -> bool {
    match (a.as_f64(), b.as_f64()) {
        (Some(x), Some(y)) => x == y,
        _ => a == b,
    }
}

#[test]
fn igual_que_el_js() {
    let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/casos");
    let mut total = 0;
    let mut fallas = Vec::new();
    for e in fs::read_dir(dir).expect("falta rust/casos: corre node rust/grabar-casos.mjs") {
        let p = e.unwrap().path();
        let fun = p.file_stem().unwrap().to_string_lossy().to_string();
        let doc: Value = serde_json::from_str(&fs::read_to_string(&p).unwrap()).unwrap();
        let hoy = doc["hoy"].as_str().unwrap();
        for c in doc["casos"].as_array().unwrap() {
            let a: Vec<String> = c["args"].as_array().unwrap().iter().map(arg).collect();
            let esperado = &c["out"];
            let obtenido: Value = match fun.as_str() {
                "dias" => num(n::dias(&a[0], hoy)),
                "edoc" => n::edoc(&a[0], hoy).into(),
                "ecap" => n::ecap(&a[0], hoy).into(),
                "normTxt" => n::norm_txt(&a[0]).into(),
                "numeroEnNombre" => num(n::numero_en_nombre(c["args"][0].as_str().unwrap_or(""))),
                "criterioDeDoc" => n::criterio_de_doc(&a[0], &a[1]).into(),
                "scoreCumplimiento" => serde_json::from_str(&n::score_cumplimiento(&a[0], &a[1], &a[2], hoy)).unwrap(),
                "queHacer" => serde_json::from_str(&n::que_hacer(&a[0], &a[1], &a[2], hoy)).unwrap(),
                "recuperado" | "distribuida" | "enAlmacen" | "consumida" | "anio" | "nroDoc" | "clave" | "hallazgos"
                | "checklistOficial" | "actaNueva" | "aplicarHallazgos" | "formatoActa" | "leerActa" | "lectorDocx" | "lectorPdf"
                | "lectorPagina" | "lectorAncla" | "lectorEstado" | "lectorXlsx" | "lectorXlsxPaginas" | "lectorPptx" | "lectorBuscar"
                | "lectorLeido" | "lectorMarcar" | "lectorPref" | "lectorPurgar" => {
                    let pedido = serde_json::json!({ "f": fun, "a": a, "hoy": hoy }).to_string();
                    let t = n::despachar(&pedido).unwrap_or_else(|e| format!("{{\"error\":{}}}", Value::from(e)));
                    let r: Value = serde_json::from_str(&t).unwrap();
                    if let Some(x) = r.get("$js").and_then(Value::as_str) { serde_json::json!({ "$js": x }) } else { r }
                }
                otro => panic!("sin función para {otro}"),
            };
            total += 1;
            let ok = if matches!(fun.as_str(), "dias" | "numeroEnNombre" | "recuperado" | "distribuida" | "enAlmacen" | "consumida") { mismo_num(&obtenido, esperado) } else { &obtenido == esperado };
            if !ok {
                fallas.push(format!("{fun}({}) → Rust {obtenido} · JS {esperado}", a.join(", ")));
            }
        }
    }
    assert!(total > 0, "no hay casos");
    assert!(fallas.is_empty(), "{} de {total} casos distintos:\n{}", fallas.len(), fallas.join("\n"));
    println!("{total} casos iguales");
}
