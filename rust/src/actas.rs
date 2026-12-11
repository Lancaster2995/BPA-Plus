//! Acta de inspección (js/domain.js): checklist oficial, acta en blanco, clave de cada respuesta,
//! recuento de hallazgos y el formato de intercambio con autoinspecciones/.
//! Lo que en JS tiraría error devuelve Err y decide el JS.

use crate::js::{campo, js_str, str_num, truthy};
use serde_json::{json, Map, Value};

/// `sec.seccion + '::' + i`
pub fn clave(sec: &Value, i: &Value) -> Result<String, String> {
    if sec.is_null() {
        return Err("sección null".into());
    }
    Ok(format!("{}::{}", js_str(campo(sec, "seccion")), js_str(Some(i))))
}

/// Severidad del ítem que nombra la clave `seccion::índice` (vacía si no existe).
fn sev_of<'a>(checklist: &'a [Value], key: &str) -> Option<&'a str> {
    let mut p = key.split("::");
    let (s0, s1) = (p.next().unwrap_or(""), p.next());
    let sec = checklist.iter().find(|s| campo(s, "seccion").and_then(Value::as_str) == Some(s0))?;
    let idx = s1.map_or(f64::NAN, str_num);
    if !(idx >= 0.0 && idx.fract() == 0.0) {
        return None;
    }
    let it = campo(sec, "items")?.as_array()?.get(idx as usize)?;
    if !truthy(Some(it)) {
        return None;
    }
    campo(it, "severidad").and_then(Value::as_str)
}

/// `hallazgos(acta)` con el checklist ya resuelto (el del acta o el oficial) y sus respuestas.
pub fn hallazgos(checklist: &Value, resp: Option<&Value>) -> Result<Value, String> {
    let chk = checklist.as_array().ok_or("checklist no es lista")?;
    let mut total = 0usize;
    for s in chk {
        total += campo(s, "items").and_then(Value::as_array).ok_or("sección sin lista de ítems")?.len();
    }
    let vacio = Map::new();
    let resp = if truthy(resp) { resp.and_then(Value::as_object).ok_or("respuestas no es objeto")? } else { &vacio };
    let (mut si, mut no, mut c, mut m, mut n) = (0u64, 0u64, 0u64, 0u64, 0u64);
    for (k, r) in resp {
        if r.is_null() {
            return Err("respuesta null".into());
        }
        match campo(r, "v").and_then(Value::as_str) {
            Some("si") => si += 1,
            Some("no") => {
                no += 1;
                match sev_of(chk, k) {
                    Some("critico") => c += 1,
                    Some("mayor") => m += 1,
                    Some("menor") => n += 1,
                    _ => {}
                }
            }
            _ => {}
        }
    }
    let ev = si + no;
    // Math.round de un positivo: piso de x + 0.5 salvo el borde de precisión
    let pct = if ev > 0 {
        let x = si as f64 / ev as f64 * 100.0;
        let f = x.floor();
        (if x - f >= 0.5 { f + 1.0 } else { f }) as u64
    } else {
        0
    };
    Ok(json!({
        "critico": c, "mayor": m, "menor": n, "abiertos": c + m,
        "si": si, "no": no, "evaluados": ev, "total": total,
        "pct": pct, "completada": total > 0 && ev as usize >= total
    }))
}

/* ----- Checklist oficial, acta en blanco, formato de intercambio (js/domain.js) ----- */

/// `checklistOficial()`: REGISTRO_004 de DIGEMID tal como lo devuelve el JS (constitución IV:
/// copiado sin editar en `checklist_oficial.rs`, que sale de `JSON.stringify(D.checklistOficial())`).
pub fn checklist_oficial() -> Value {
    serde_json::from_str(crate::checklist_oficial::JSON).expect("checklist_oficial.rs")
}

/// `x || ''` / `x || []`: el valor tal cual si es «truthy».
fn o(v: Option<Value>, si_no: Value) -> Value {
    if truthy(v.as_ref()) { v.unwrap_or(si_no) } else { si_no }
}
/// `dg.k` con `dg` ya resuelto (`dg || {}`): un primitivo no tiene esas claves.
fn de(dg: &Value, k: &str) -> Option<Value> {
    campo(dg, k).cloned()
}
fn dg_o_vacio(dg: Option<&Value>) -> Value {
    o(dg.cloned(), json!({}))
}

/// `actaNueva(dg)`; el `id` (nextId, al azar) lo pone el JS.
pub fn acta_nueva(dg: Option<&Value>, id: &Value, hoy: &str) -> Value {
    let dg = dg_o_vacio(dg);
    json!({
        "id": id, "e": o(de(&dg, "id"), json!("")), "numActa": "", "fecha": hoy,
        "auditor": o(de(&dg, "dt"), json!("")), "almacen": o(de(&dg, "nombre"), json!("")),
        "ruc": o(de(&dg, "ruc"), json!("")), "rdAutorizacion": "", "planos": "",
        "clientesProveedores": "", "productos": "", "poeVerificados": "", "resultadosPrevios": "",
        "area": "Almacén general", "checklist": checklist_oficial(), "respuestas": {},
        "observAdicionales": "", "conclusiones": "", "medidas": "", "completada": false, "paso": 0
    })
}

/// `aplicarHallazgos(acta)`: el recuento (`h`) y los campos que el JS escribe en el acta.
pub fn aplicar_hallazgos(acta: Option<&Value>) -> Result<Value, String> {
    let acta = match acta {
        // en modo estricto JS no puede escribir los campos en un primitivo: TypeError
        Some(a @ (Value::Object(_) | Value::Array(_))) => a,
        _ => return Err("acta no es objeto".into()),
    };
    let chk = campo(acta, "checklist").filter(|c| truthy(Some(c))).cloned().unwrap_or_else(checklist_oficial);
    let h = hallazgos(&chk, campo(acta, "respuestas"))?;
    Ok(json!({ "h": h, "campos": {
        "hallCritico": h["critico"], "hallMayor": h["mayor"], "hallMenor": h["menor"],
        "hall": h["abiertos"], "completada": h["completada"]
    } }))
}

const ACTA_CAMPOS: [&str; 23] = ["numActa", "fecha", "auditor", "almacen", "ruc", "rdAutorizacion", "planos",
    "clientesProveedores", "productos", "poeVerificados", "resultadosPrevios", "area",
    "checklist", "respuestas", "observAdicionales", "conclusiones", "medidas", "completada", "paso",
    "hall", "hallCritico", "hallMayor", "hallMenor"];

/// `formatoActa(dg, acta)`. Sin acta sale una en blanco (su `id` no entra en el formato).
pub fn formato_acta(dg: Option<&Value>, acta: Option<&Value>, hoy: &str) -> Value {
    let dgv = dg_o_vacio(dg);
    let a = if truthy(acta) { acta.cloned().unwrap_or_default() } else { acta_nueva(Some(&dgv), &Value::Null, hoy) };
    let mut out = Map::new();
    for k in ACTA_CAMPOS {
        if let Some(x) = campo(&a, k) {
            out.insert(k.into(), x.clone());
        }
    }
    json!({
        "app": "bpa-plus", "tipo": "acta-inspeccion", "v": 1, "generado": hoy,
        "drogueria": {
            "id": o(de(&dgv, "id"), json!("")), "nombre": o(de(&dgv, "nombre"), json!("")),
            "ruc": o(de(&dgv, "ruc"), json!("")), "direccion": o(de(&dgv, "direccion"), json!("")),
            "dt": o(de(&dgv, "dt"), json!("")), "formatos": o(de(&dgv, "formatos"), json!([]))
        },
        "acta": out
    })
}

/// Índice de arreglo como clave de objeto: JS los pone primero y en orden.
fn es_indice(k: &str) -> bool {
    k == "0" || (!k.starts_with('0') && !k.is_empty() && k.len() < 10 && k.bytes().all(|b| b.is_ascii_digit()))
}
/// Orden de claves de un objeto de JS: primero los índices de menor a mayor, luego el resto.
fn orden_js(m: Map<String, Value>) -> Map<String, Value> {
    let (mut idx, resto): (Vec<_>, Vec<_>) = m.into_iter().partition(|(k, _)| es_indice(k));
    idx.sort_by_key(|(k, _)| k.parse::<u64>().unwrap_or(0));
    idx.into_iter().chain(resto).collect()
}

/// `leerActa(obj)`: valida y limpia el formato que vuelve lleno. `Err` con el mensaje del JS.
/// `id` (nextId) lo pone el JS. `__proto__` como clave cambia el prototipo en JS: decide el JS.
pub fn leer_acta(obj: Option<&Value>, id: &Value, hoy: &str) -> Result<Value, String> {
    let obj = obj.filter(|x| truthy(Some(x)));
    let es = |k: &str, v: &str| obj.and_then(|x| campo(x, k)).and_then(Value::as_str) == Some(v);
    if !(es("app", "bpa-plus") && es("tipo", "acta-inspeccion")) {
        return Err("No es un formato de acta de BPA Plus.".into());
    }
    let obj = obj.unwrap_or(&Value::Null);
    let fuente = campo(obj, "acta").filter(|a| truthy(Some(a)));
    let chk_ok = fuente.and_then(|a| campo(a, "checklist")).and_then(Value::as_array).is_some_and(|c| !c.is_empty());
    let fuente = match fuente.and_then(Value::as_object) {
        Some(f) if chk_ok => f,
        _ => return Err("El archivo no trae el checklist del acta.".into()),
    };
    if fuente.contains_key("__proto__") {
        return Err("__proto__ en el acta".into());
    }
    let dg = dg_o_vacio(campo(obj, "drogueria"));
    let mut acta = match acta_nueva(Some(&dg), id, hoy) {
        Value::Object(m) => m,
        _ => unreachable!(),
    };
    for (k, x) in fuente {
        acta.insert(k.clone(), x.clone());
    }
    acta.insert("id".into(), id.clone());
    acta.insert("e".into(), o(de(&dg, "id"), json!("")));
    let resp = acta.get("respuestas").filter(|r| truthy(Some(r))).cloned().unwrap_or(json!({}));
    let mut limpio = Map::new();
    for k in crate::js::claves(Some(&resp))? {
        let r = crate::js::prop(Some(&resp), &k)?;
        let v = r.as_ref().filter(|r| truthy(Some(r))).and_then(|r| campo(r, "v")).and_then(Value::as_str);
        if let Some(v @ ("si" | "no")) = v {
            if k == "__proto__" {
                return Err("__proto__ en las respuestas".into());
            }
            let obs = crate::js::js_str_o_vacio(r.as_ref().and_then(|r| campo(r, "obs")));
            limpio.insert(k, json!({ "v": v, "obs": obs }));
        }
    }
    acta.insert("respuestas".into(), Value::Object(limpio));
    let mut acta = Value::Object(acta);
    let r = aplicar_hallazgos(Some(&acta))?;
    if let (Value::Object(m), Value::Object(c)) = (&mut acta, &r["campos"]) {
        for (k, x) in c {
            m.insert(k.clone(), x.clone());
        }
    }
    let acta = match acta {
        Value::Object(m) => Value::Object(orden_js(m)),
        x => x,
    };
    Ok(json!({ "drogueria": dg, "acta": acta }))
}
