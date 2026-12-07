// BPA Plus móvil (boceto aprobado el 2026-11-02, ../boceto-movil-bpaplus.html).
// No es la web en pequeño: es el acta REGISTRO_004 en la mano para recorrer el almacén, el
// panorama de la droguería activa y la consulta de documentos. Lo administrativo queda en la web.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alerts, Avisos, Cal, Cloud, D, DB, R, UI } from "./legacy.js";
import {
  archivos, clave, contexto, dondeQuedo, mover, nombreCorto, pendiente, primeroDe, respondidos, responder, ruta, textoItem, urlDrive,
} from "./data.js";

const WEB_URL = "https://bpa-db.web.app/";
const THEME_KEY = "bpa-plus-theme-v2"; // la misma clave que la web: mismo tema en el mismo sitio
// calendario/calendarioMarcas: también aquí, porque el teléfono manda al Worker la misma lista de avisos que la web.
const KINDS = ["droguerias", "documentos", "documentosInspeccion", "capacitaciones", "inspecciones", "actas", "retiros", "calendario", "calendarioMarcas"];
const NIVEL = { urgente: "Urgente", pronto: "Pronto", agenda: "Agenda" };
const DIAS_CLS = { late: "urgente", soon: "pronto", ok: "ok", muted: "agenda" };
const KIND_LABEL = { doc: "Documento", cap: "Capacitación", insp: "Autoinspección", cal: "Calendario", sem: "Calendario" };

/* ---------- Rutas #/… con pushState: el botón atrás del teléfono cierra hojas y vuelve del ítem al mapa ---------- */
let emitir = () => {};
const nav = {
  push(p) { history.pushState({ d: (history.state?.d || 0) + 1 }, "", "#" + p); emitir(); },
  replace(p) { history.replaceState({ d: history.state?.d || 0 }, "", "#" + p); emitir(); },
  // Atrás dentro de la app; si se entró directo por la URL, a `fallback` sin salir de la app.
  back(fallback = "/") { if ((history.state?.d || 0) > 0) history.back(); else nav.replace(fallback); },
};

/* ---------- Avisos: también los de cloud.js (un rechazo de Firestore llega por UI.note) ---------- */
let avisar = () => {};
UI.note = (msg) => avisar(msg);

const Ico = ({ n, s = 20 }) => <span className="ico" aria-hidden="true" dangerouslySetInnerHTML={{ __html: UI.icon(n, s) }} />;
const Logo = ({ s = 22 }) => (
  <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
    <rect x="10" y="10" width="6" height="44" rx="2" fill="#173B58" />
    <path d="M16 32a16 16 0 0 1 32 0h-8a8 8 0 0 0-16 0z" fill="#2370A1" />
    <path d="M16 32a16 16 0 0 0 32 0h-8a8 8 0 0 1-16 0z" fill="#173B58" />
  </svg>
);
const plural = (n, uno, varios) => n + " " + (n === 1 ? uno : varios);
const pct = (n, t) => (t ? Math.round((n / t) * 100) : 0) + "%";
const porFecha = (a, b) => String(b.fecha || "").localeCompare(String(a.fecha || ""));
const normalizar = (a) => ({ ...a, checklist: a.checklist || D.checklistOficial(), respuestas: a.respuestas || {} });
const enCurso = (actas) => actas.filter((a) => !a.completada).sort(porFecha);
const urlItem = (id, p) => (p ? `/acta/${id}/${p.s + 1}/${p.i + 1}` : `/acta/${id}/cierre`);

const esOscuro = () => document.documentElement.classList.contains("dark");
function pintarTema() { document.getElementById("themeColor")?.setAttribute("content", esOscuro() ? "#0B1726" : "#173B58"); }
function cambiarTema() {
  const t = esOscuro() ? "light" : "dark";
  document.documentElement.classList.toggle("dark", t === "dark");
  try { localStorage.setItem(THEME_KEY, t); } catch { /* sin almacenamiento: solo esta vez */ }
  pintarTema();
}

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = cargando Firebase, null = sin sesión
  const [errArranque, setErrArranque] = useState("");
  const [data, setData] = useState(null);
  const [errDatos, setErrDatos] = useState("");
  const [dgId, setDgId] = useState("");
  const [r, setR] = useState(() => ruta(location.hash));
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    pintarTema();
    emitir = () => setR(ruta(location.hash));
    const red = () => setOnline(navigator.onLine);
    // Tocar un aviso push con la app abierta: el SW (public/push-sw.js) pide ir a su ruta sin recargar.
    const aviso = (e) => e.data && e.data.ir && nav.push(String(e.data.ir).replace(/^#/, ""));
    addEventListener("popstate", emitir); addEventListener("hashchange", emitir);
    addEventListener("online", red); addEventListener("offline", red);
    navigator.serviceWorker?.addEventListener("message", aviso);
    return () => {
      removeEventListener("popstate", emitir); removeEventListener("hashchange", emitir);
      removeEventListener("online", red); removeEventListener("offline", red);
      navigator.serviceWorker?.removeEventListener("message", aviso);
    };
  }, []);

  // La misma cuenta de Firebase que la web (js/cloud.js).
  useEffect(() => {
    if (!Cloud) { setUser({ demo: true }); return; } // modo demo: sin cuenta, datos en este navegador
    let vivo = true, quitar = () => {}, empezado = false;
    Cloud.init().then(() => {
      if (!vivo) return;
      quitar = Cloud.api().onAuthStateChanged(Cloud.getAuth(), (u) => {
        Cloud.setUid(u && u.uid);
        // Volvió a entrar sin recargar (quizá otra cuenta): lo que hay en memoria es de la anterior.
        if (empezado && u) return location.reload();
        if (u) empezado = true;
        setUser(u || null);
      });
    }).catch((err) => vivo && setErrArranque(err?.message || String(err)));
    return () => { vivo = false; quitar(); };
  }, []);

  const cargar = (cached) =>
    Promise.all(KINDS.map((k) => DB.getAll(k, cached)).concat(DB.getMeta("dgActiva", "", cached)))
      .then((rs) => ({ d: Object.fromEntries(KINDS.map((k, i) => [k, rs[i]])), dg: rs[KINDS.length] }));
  const refrescar = () => cargar(false)
    .then((y) => setData((prev) => (JSON.stringify(prev) === JSON.stringify(y.d) ? prev : y.d)))
    .catch(() => { /* sin red: queda la caché, que Firestore sincroniza sola */ });

  // Primero la caché de Firestore (al instante y sin señal); después el servidor, como loadData/refresh en app.js.
  useEffect(() => {
    if (!user) return;
    let vivo = true;
    // En el modo demo se siembra el ejemplo de la web (db.ensureSeed, que también siembra un retiro).
    const sembrar = Cloud ? Promise.resolve() : Promise.resolve().then(() => DB.ensureSeed());
    sembrar.then(() => cargar(true)).catch(() => null)
      .then((x) => (x && x.d.droguerias.length ? x : cargar(false)))
      .then((x) => { if (!vivo) return; setData(x.d); setDgId((v) => v || x.dg || ""); refrescar(); })
      .catch((err) => vivo && setErrDatos(err?.message || String(err)));
    return () => { vivo = false; };
  }, [user]);
  useEffect(() => { if (online && data) refrescar(); }, [online]);

  /* Guardar: la pantalla cambia al instante (ninguna acción espera al servidor, regla de la web).
     Lo que se tipea (observaciones, cierre) se junta 600 ms antes de escribir.
     ponytail: cada escritura manda el acta entera (~40 KB), igual que la web; si la cola sin señal
     pesa demasiado, escribir solo la respuesta tocada con setDoc + merge. */
  const pendientes = useRef(new Map());
  const escribir = (kind, obj) => Promise.resolve().then(() => DB.put(kind, obj))
    .catch((err) => avisar("No se pudo guardar: " + (err?.message || err)));
  const guardar = useCallback((kind, obj, diferido) => {
    setData((d) => ({ ...d, [kind]: d[kind].some((x) => x.id === obj.id) ? d[kind].map((x) => (x.id === obj.id ? obj : x)) : d[kind].concat(obj) }));
    const p = pendientes.current.get(obj.id);
    if (p) clearTimeout(p.t);
    if (!diferido) { pendientes.current.delete(obj.id); return escribir(kind, obj); }
    pendientes.current.set(obj.id, { kind, obj, t: setTimeout(() => { pendientes.current.delete(obj.id); escribir(kind, obj); }, 600) });
  }, []);
  useEffect(() => {
    const vaciar = () => { pendientes.current.forEach((p) => { clearTimeout(p.t); escribir(p.kind, p.obj); }); pendientes.current.clear(); };
    const oculto = () => document.visibilityState === "hidden" && vaciar();
    addEventListener("pagehide", vaciar); document.addEventListener("visibilitychange", oculto);
    return () => { removeEventListener("pagehide", vaciar); document.removeEventListener("visibilitychange", oculto); };
  }, []);

  // Eliminar con «Deshacer», como removeWithUndo de la web: deshacer vuelve a escribir el mismo registro.
  const borrar = useCallback((kind, obj, msg) => {
    setData((d) => ({ ...d, [kind]: d[kind].filter((x) => x.id !== obj.id) }));
    Promise.resolve().then(() => DB.del(kind, obj.id)).catch((err) => avisar("No se pudo eliminar: " + (err?.message || err)));
    avisar(msg, { label: "Deshacer", fn: () => guardar(kind, obj) });
  }, [guardar]);

  const setDg = (id) => { setDgId(id); Promise.resolve().then(() => DB.setMeta("dgActiva", id)).catch(() => {}); };
  const dg = data && (data.droguerias.find((x) => x.id === dgId) || data.droguerias[0]);
  const byDg = (k) => (data && dg ? data[k].filter((x) => x.e === dg.id) : []);
  // Las alertas de la web (alerts.js): 30 días, todas las droguerías.
  const alertas = useMemo(() => { if (!data) return []; Alerts.setStore({ data }); return Alerts.collect(); }, [data]);
  // Los vencimientos van al Worker para los avisos push (js/avisos.js); solo manda si algo cambió.
  useEffect(() => { if (data && Cloud) Avisos.programar(); }, [data]);

  // Las fichas son hojas sobre la lista: abrirlas no vuelve arriba; los formularios sí.
  const llave = r.acta ? r.acta + r.pantalla + r.s + "." + r.i : r.tab + (r.vista || "") + (r.nueva ? "n" : "") + (r.modo && r.modo !== "ficha" ? r.modo + r.id : "");
  useEffect(() => { window.scrollTo(0, 0); }, [llave]);

  if (errArranque) return <Aviso titulo="No se pudo abrir BPA Plus" texto={(online ? errArranque : "Sin conexión.") + " La primera vez hace falta señal para cargar Firebase."} />;
  if (user === null) return <><Login /><Toasts /></>;
  if (errDatos) return <Aviso titulo="No se pudieron cargar tus datos" texto={errDatos + (online ? "" : " · Sin conexión: ábrela una vez con señal.")} />;
  if (!user || !data) return <Cargando />;
  if (!dg) return <Aviso titulo="Todavía no hay droguerías" texto="Créalas en la versión web; aparecen aquí solas." web />;

  const ctx = { data, dg, byDg, guardar, borrar, setDg, alertas, online };
  const formu = r.modo && r.modo !== "ficha"; // los formularios ocupan la pantalla, sin barra inferior
  let pantalla, tabs = true, hoja = null;
  if (r.acta) {
    tabs = false;
    const crudo = data.actas.find((a) => a.id === r.acta);
    const a = crudo && normalizar(crudo);
    const insp = byDg("inspecciones");
    if (!a) pantalla = <Aviso titulo="Esa acta ya no está" texto="Quizá se eliminó desde la web." volver />;
    else if (r.pantalla === "item" && a.checklist[r.s]?.items[r.i]) pantalla = <Item a={a} s={r.s} i={r.i} guardar={guardar} online={online} />;
    else if (r.pantalla === "datos") pantalla = <DatosActa acta={a} dg={dg} inspecciones={insp} titulo="Datos generales" boton="Guardar"
      onGuardar={(f) => { guardar("actas", { ...a, ...f }); nav.back(`/acta/${a.id}`); }} />;
    else if (r.pantalla === "cierre") pantalla = <Cierre a={a} insp={insp} guardar={guardar} />;
    else pantalla = <Mapa a={a} insp={insp} />;
  } else if (r.tab === "actas") {
    if (r.nueva) { tabs = false; pantalla = <NuevaActa dg={dg} byDg={byDg} guardar={guardar} insp={r.insp} />; }
    else if (r.vista === "programa") { tabs = !formu; pantalla = <Programa {...ctx} r={r} />; }
    else pantalla = <Actas dg={dg} byDg={byDg} />;
  } else if (r.tab === "retiro") {
    tabs = !formu;
    pantalla = <Retiros {...ctx} r={r} />;
  } else if (r.tab === "mas") {
    if (r.vista === "capacitaciones") { tabs = !formu; pantalla = <Capacitaciones {...ctx} r={r} />; }
    else if (r.vista === "almacen") { tabs = false; pantalla = <InfoAlmacen dg={dg} guardar={guardar} />; }
    else if (r.vista === "calendario") pantalla = <Calendario {...ctx} />;
    else pantalla = <Mas dg={dg} byDg={byDg} />;
  } else if (r.tab === "documentos") {
    pantalla = <Documentos dg={dg} byDg={byDg} vista={r.vista} ficha={r.ficha} />;
  } else {
    pantalla = <Panorama {...ctx} />;
    if (r.hoja === "droguerias") hoja = <HojaDroguerias {...ctx} />;
    if (r.hoja === "alertas") hoja = <HojaAlertas {...ctx} />;
  }

  return (
    <div className={"app" + (tabs ? " con-tabs" : "")}>
      {pantalla}
      {tabs && <Tabs tab={r.tab} />}
      {hoja}
      <Toasts />
    </div>
  );
}

/* =============================== Panorama =============================== */
function Panorama({ dg, byDg, guardar, alertas, online }) {
  const docs = byDg("documentos"), caps = byDg("capacitaciones"), insp = byDg("inspecciones"), actas = byDg("actas").map(normalizar);
  const sc = D.scoreCumplimiento(docs, caps, insp);
  const todo = D.queHacer(docs, caps, insp);
  const abiertas = enCurso(actas);
  const actual = abiertas[0];

  const iniciar = (i) => {
    const a = abiertas.find((x) => x.inspeccionId === i.id);
    if (a) seguir(a); else nav.push("/actas/nueva/" + i.id);
  };
  const realizada = (c) => {
    guardar("capacitaciones", { ...c, est: "realizada" });
    UI.haptic(10);
    avisar("Capacitación marcada como realizada", { label: "Deshacer", fn: () => guardar("capacitaciones", c) });
  };
  const fila = (t, k) => {
    const o = t.obj;
    let lado = <span className={"tag " + t.nivel}>{NIVEL[t.nivel]}</span>, abrir = null;
    if (t.kind === "doc") abrir = () => nav.push("/documentos/ficha/" + o.id);
    if (t.kind === "cap") lado = <button className="act" onClick={() => realizada(o)}>Realizada</button>;
    if (t.kind === "insp" && !o.real) lado = <button className="act" onClick={() => iniciar(o)}>{abiertas.some((a) => a.inspeccionId === o.id) ? "Seguir acta" : "Iniciar acta"}</button>;
    if (t.kind === "insp" && o.real) {
      const a = actas.filter((x) => x.inspeccionId === o.id).sort(porFecha)[0];
      if (a) abrir = () => nav.push("/acta/" + a.id);
    }
    const txt = <span className="tx"><b>{t.titulo}</b><span className="sub">{t.sub}</span></span>;
    return (
      <div className="todo-row" key={k}>
        {abrir ? <button className="todo-btn" onClick={abrir}>{txt}</button> : txt}
        {lado}
      </div>
    );
  };

  return (
    <>
      <header className="dghead">
        <span className="logo"><Logo /></span>
        <button className="dgname" onClick={() => nav.push("/droguerias")} aria-label="Cambiar droguería">
          <b>{dg.nombre}</b>
          <small><span className={"dot-sync" + (online ? "" : " off")} /><span className="mono">{dg.ruc ? "RUC " + dg.ruc : "Sin RUC"}</span> · {!Cloud ? "Demo local" : online ? "Conectado" : "Sin conexión"} ▾</small>
        </button>
        <button className="bell" onClick={() => nav.push("/alertas")} aria-label={"Alertas" + (alertas.length ? " (" + alertas.length + ")" : "")}>
          <Ico n="bell" />{alertas.length > 0 && <span className="badge">{alertas.length}</span>}
        </button>
      </header>
      <main className="pad cuerpo">
        {actual ? <ActaCta a={actual} insp={insp} /> : (
          <section className="card acta-cta">
            <div className="k">Autoinspección</div>
            <div className="t">Sin acta en curso</div>
            <div className="s">Empieza una desde la autoinspección programada o en blanco.</div>
            <button className="btn pri" onClick={() => nav.push("/actas/nueva")}><Ico n="plus" />Nueva acta</button>
          </section>
        )}
        <section className="card score" aria-label="Cumplimiento">
          <div className="ring">
            <svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.9" className="r-bg" /><circle cx="18" cy="18" r="15.9" className="r-fg" strokeDasharray={sc.score + " 100"} /></svg>
            <b>{sc.score}%</b>
          </div>
          <div className="meters">
            <Medidor l="Documentos al día" n={sc.docsOK} t={sc.docsTot} />
            <Medidor l="Capacitaciones al día" n={sc.capsOK} t={sc.capsTot} />
            <Medidor l="Autoinspecciones" n={sc.inspOK} t={sc.inspTot} />
          </div>
        </section>
        <h2 className="sec-t">Qué hacer ahora</h2>
        {todo.length ? <section className="card todo">{todo.map(fila)}</section>
          : <section className="card vacio"><Ico n="check" /> Nada vencido ni atrasado en esta droguería.</section>}
      </main>
    </>
  );
}

const Medidor = ({ l, n, t }) => (
  <div><span>{l}</span><span className="mono">{n}/{t}</span><em><i style={{ width: pct(n, t) }} /></em></div>
);

function seguir(a) {
  nav.push("/acta/" + a.id);
  nav.push(urlItem(a.id, dondeQuedo(a)));
}

function ActaCta({ a, insp }) {
  const h = D.hallazgos(a), dq = dondeQuedo(a), L = a.checklist.length;
  const destino = insp.find((i) => i.id === a.inspeccionId);
  return (
    <section className="card acta-cta">
      <div className="k">Acta en curso</div>
      <div className="t">Acta N.° <span className="mono">{a.numActa || "—"}</span> · {destino ? destino.area : a.almacen}</div>
      <div className="s">Sección {dq ? dq.s + 1 : L} de {L} · <span className="mono">{h.evaluados} / {h.total}</span> ítems · {plural(h.critico, "crítico", "críticos")}, {plural(h.mayor, "mayor", "mayores")}</div>
      <div className="bar"><i style={{ width: pct(h.evaluados, h.total) }} /></div>
      <button className="btn pri" onClick={() => seguir(a)}>Seguir el recorrido</button>
    </section>
  );
}

function Tabs({ tab }) {
  const T = [["panorama", "/", "dashboard", "Panorama"], ["actas", "/actas", "clipboard", "Acta"], ["documentos", "/documentos", "doc", "Documentos"],
    ["retiro", "/retiro", "flag", "Retiro"], ["mas", "/mas", "menu", "Más"]];
  return (
    <nav className="tabs" aria-label="Secciones">
      {T.map(([id, p, ic, l]) => (
        <button key={id} className={"tab" + (tab === id ? " on" : "")} aria-current={tab === id ? "page" : undefined} onClick={() => tab !== id && nav.replace(p)}>
          <span className="ic"><Ico n={ic} /></span>{l}
        </button>
      ))}
    </nav>
  );
}

/* =============================== Actas =============================== */
function Actas({ dg, byDg }) {
  const insp = byDg("inspecciones");
  const actas = byDg("actas").map(normalizar).sort((x, y) => (x.completada ? 1 : 0) - (y.completada ? 1 : 0) || porFecha(x, y));
  return (
    <>
      <header className="ptop"><h1>Actas de inspección</h1><p>REGISTRO_004 · {dg.nombre}</p><SegActa vista="actas" /></header>
      <main className="pad cuerpo">
        <button className="btn pri" onClick={() => nav.push("/actas/nueva")}><Ico n="plus" />Nueva acta</button>
        {actas.length ? (
          <section className="card lista" style={{ marginTop: 14 }}>
            {actas.map((a) => {
              const h = D.hallazgos(a), destino = insp.find((i) => i.id === a.inspeccionId);
              return (
                <button key={a.id} className="arow" onClick={() => nav.push("/acta/" + a.id)}>
                  <span className="tx">
                    <b>Acta N.° <span className="mono">{a.numActa || "—"}</span></b>
                    <span className="sub">{D.fLocal(a.fecha)}{a.auditor ? " · " + a.auditor : ""}{destino ? " · " + destino.area : ""}{h.abiertos ? " · " + plural(h.abiertos, "hallazgo", "hallazgos") : ""}</span>
                    <small className="mini"><i style={{ width: pct(h.evaluados, h.total) }} /></small>
                  </span>
                  <span className={"tag " + (a.completada ? "ok" : "pronto")}>{a.completada ? "Completada" : pct(h.evaluados, h.total)}</span>
                </button>
              );
            })}
          </section>
        ) : <p className="vacio-txt">Todavía no hay actas en esta droguería.</p>}
      </main>
    </>
  );
}

const CAMPOS_MAS = [
  ["ruc", "R.U.C.", "mono"], ["rdAutorizacion", "R.D. autorización sanitaria"], ["planos", "Planos de distribución de las áreas del almacén"],
  ["clientesProveedores", "Relación de clientes y proveedores"], ["productos", "Relación de productos que comercializa"],
  ["poeVerificados", "Lista de procedimientos operativos estándar verificados"],
];

// Los datos generales del acta: los mismos campos que el primer paso del asistente de la web.
function DatosActa({ acta, dg, inspecciones, titulo, boton, onGuardar }) {
  const [f, setF] = useState(() => {
    const o = {};
    ["numActa", "inspeccionId", "fecha", "auditor", "almacen", "resultadosPrevios"].concat(CAMPOS_MAS.map((c) => c[0])).forEach((k) => { o[k] = acta[k] || ""; });
    return o;
  });
  const campo = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const destinos = inspecciones.slice().sort((x, y) => String(y.prog || "").localeCompare(String(x.prog || "")));
  const enviar = (e) => {
    e.preventDefault();
    const o = {};
    Object.keys(f).forEach((k) => { o[k] = String(f[k]).trim(); });
    o.fecha = o.fecha || D.isoHoy();
    o.almacen = o.almacen || dg.nombre;
    const destino = destinos.find((i) => i.id === o.inspeccionId);
    if (destino) o.area = destino.area;
    onGuardar(o);
  };
  return (
    <div className="pantalla">
      <header className="ahead compacto">
        <button className="back" onClick={() => nav.back("/actas")}>‹ Volver</button>
        <h3>{titulo}</h3>
        <div className="meta">REGISTRO_004 · {dg.nombre}</div>
      </header>
      <form className="form pad" onSubmit={enviar}>
        <label>Acta N.°<input className="inp mono" {...campo("numActa")} placeholder="001-2026" /></label>
        <label>Autoinspección destino
          <select className="inp" {...campo("inspeccionId")}>
            <option value="">Sin asignar</option>
            {destinos.map((i) => <option key={i.id} value={i.id}>{i.area} · {D.fLocal(i.prog)} · {i.real ? "Realizada" : "Pendiente"}</option>)}
          </select>
        </label>
        <div className="dos">
          <label>Fecha<input className="inp" type="date" {...campo("fecha")} /></label>
          <label>Auditor<input className="inp" {...campo("auditor")} /></label>
        </div>
        <label>Almacén inspeccionado<input className="inp" {...campo("almacen")} /></label>
        <details className="mas">
          <summary>Más datos del acta (opcional)</summary>
          {CAMPOS_MAS.map(([k, l, m]) => <label key={k}>{l}<input className={"inp" + (m ? " mono" : "")} {...campo(k)} /></label>)}
          <label>Resultados de inspecciones anteriores<textarea className="inp" rows={3} {...campo("resultadosPrevios")} placeholder="Plan de acciones realizadas y su eficacia…" /></label>
        </details>
        <button className="btn pri" type="submit">{boton}</button>
      </form>
    </div>
  );
}

function NuevaActa({ dg, byDg, guardar, insp }) {
  const base = useMemo(() => ({ ...D.actaNueva(dg), inspeccionId: insp || "" }), [dg.id, insp]);
  return (
    <DatosActa acta={base} dg={dg} inspecciones={byDg("inspecciones")} titulo="Nueva acta" boton="Comenzar el recorrido"
      onGuardar={(f) => {
        const a = { ...base, ...f };
        guardar("actas", a);
        nav.replace("/acta/" + a.id);
        nav.push(`/acta/${a.id}/1/1`);
      }} />
  );
}

/* =============================== Acta: mapa de secciones =============================== */
function Mapa({ a, insp }) {
  const h = D.hallazgos(a), L = a.checklist, dq = dondeQuedo(a);
  const destino = insp.find((i) => i.id === a.inspeccionId);
  const ir = (s, i) => nav.push(`/acta/${a.id}/${s + 1}/${i + 1}`);
  return (
    <div className="pantalla">
      <header className="ahead">
        <button className="back" onClick={() => nav.back("/actas")}>‹ Volver</button>
        <h3>Acta N.° <span className="mono">{a.numActa || "—"}</span></h3>
        <div className="meta">REGISTRO_004 · {destino ? destino.area : a.almacen} · {D.fLocal(a.fecha)}{a.auditor ? " · " + a.auditor : ""}</div>
        <div className="bar"><i style={{ width: pct(h.evaluados, h.total) }} /></div>
        <div className="hall">
          <span className="c"><b>{h.critico}</b>Críticos</span><span className="m"><b>{h.mayor}</b>Mayores</span>
          <span><b>{h.menor}</b>Menores</span><span><b>{h.evaluados}</b>de {h.total}</span>
        </div>
      </header>
      <main className="pad cuerpo mapa">
        <section className="card secs">
          <button className="srow" onClick={() => nav.push(`/acta/${a.id}/datos`)}>
            <span className="n"><Ico n="edit" s={14} /></span><span className="tx">Datos generales del acta</span><span className="cnt">›</span>
          </button>
          {L.map((sec, s) => {
            const d = respondidos(a, s), t = sec.items.length;
            return (
              <button key={s} className={"srow" + (d === t ? " done" : dq && dq.s === s ? " cur" : "")} onClick={() => ir(s, primeroDe(a, s))}>
                <span className="n">{d === t ? "✓" : s + 1}</span>
                <span className="tx">{nombreCorto(sec.seccion)}<small><i style={{ width: pct(d, t) }} /></small></span>
                <span className="cnt">{d}/{t}</span>
              </button>
            );
          })}
          <button className="srow" onClick={() => nav.push(`/acta/${a.id}/cierre`)}>
            <span className="n"><Ico n="check" s={14} /></span><span className="tx">Cierre y resultado</span><span className="cnt">›</span>
          </button>
        </section>
      </main>
      <div className="sticky">
        <button className="btn pri" onClick={() => (dq ? ir(dq.s, dq.i) : nav.push(`/acta/${a.id}/cierre`))}>
          {dq ? `Seguir donde quedé · ${nombreCorto(L[dq.s].seccion)}, ítem ${dq.i + 1}` : "Ir al cierre"}
        </button>
      </div>
    </div>
  );
}

/* =============================== Acta: un ítem a la vez =============================== */
function Item({ a, s, i, guardar, online }) {
  const sec = a.checklist[s], it = sec.items[i], key = clave(sec, i), r = a.respuestas[key] || {};
  const ctx = contexto(sec, i);
  const obsRef = useRef(null);
  const ir = (p) => nav.replace(urlItem(a.id, p));
  const marcar = (v) => {
    const b = responder(a, s, i, v);
    guardar("actas", b);
    UI.haptic(10);
    const quedo = b.respuestas[key]?.v;
    if (quedo === "si") setTimeout(() => ir(mover(b, s, i, 1)), 180); // Sí pasa solo al siguiente
    if (quedo === "no") setTimeout(() => obsRef.current?.focus(), 60); // No espera la observación
  };
  const obs = (e) => guardar("actas", { ...a, respuestas: { ...a.respuestas, [key]: { ...r, obs: e.target.value } } }, true);
  const antes = mover(a, s, i, -1);

  return (
    <div className="pantalla item">
      <header className="itop">
        <button className="back" onClick={() => nav.back(`/acta/${a.id}`)}>‹ {nombreCorto(sec.seccion)}</button>
        <span className="pos">ítem {i + 1} / {sec.items.length}</span>
      </header>
      <div className={"ticks" + (sec.items.length > 40 ? " muchos" : "")} aria-hidden="true">
        {sec.items.map((_, k) => <i key={k} className={k === i ? "cur" : a.respuestas[clave(sec, k)]?.v || ""} />)}
      </div>
      {!online && <div className="offline">● Sin conexión · se guarda en el teléfono y se envía al volver</div>}
      <section className="card qcard">
        <div className="qsec">Sección {s + 1} · {nombreCorto(sec.seccion)}</div>
        {ctx && <div className="ctx">{ctx.ref && <b>{ctx.ref}) </b>}{ctx.texto}</div>}
        <h2 className="q">{!ctx && it.ref && <span className="ref">{it.ref}) </span>}{textoItem(it)}</h2>
        {it.severidad && <span className={"sev " + it.severidad}>{D.SEV_LABEL[it.severidad]}</span>}
      </section>
      {r.v === "no" && (
        <div className="obs">
          <label htmlFor="obs">Observación del hallazgo</label>
          <textarea id="obs" ref={obsRef} className="ta" rows={3} value={r.obs || ""} onChange={obs} placeholder="Qué se encontró y dónde…" />
          <div className="hint">🎤 Dicta con el micrófono del teclado · se guarda mientras escribes</div>
        </div>
      )}
      <footer className="ifoot">
        <div className="yn">
          <button className={"si" + (r.v === "si" ? " sel" : "")} aria-pressed={r.v === "si"} onClick={() => marcar("si")}><Ico n="check" s={22} />Sí</button>
          <button className={"no" + (r.v === "no" ? " sel" : "")} aria-pressed={r.v === "no"} onClick={() => marcar("no")}><Ico n="x" s={22} />No</button>
        </div>
        <div className="nav2">
          <button disabled={!antes} onClick={() => ir(antes)}>‹ Anterior</button>
          <button onClick={() => ir(pendiente(a, s, i))}>Saltar</button>
          <button className="next" onClick={() => ir(mover(a, s, i, 1))}>Siguiente ›</button>
        </div>
      </footer>
    </div>
  );
}

/* =============================== Acta: cierre y resultado =============================== */
function Cierre({ a, insp, guardar }) {
  const h = D.hallazgos(a), destino = insp.find((i) => i.id === a.inspeccionId);
  const faltan = a.checklist.map((sec, s) => ({ sec, s, f: sec.items.length - respondidos(a, s) })).filter((x) => x.f > 0);
  const texto = (k) => ({ value: a[k] || "", onChange: (e) => guardar("actas", { ...a, [k]: e.target.value }, true) });
  // Lo que en la web es «Registrar resultado» de la autoinspección, con los datos del acta.
  const registrar = () => {
    guardar("inspecciones", {
      ...destino, real: a.fecha || D.isoHoy(), hall: h.abiertos,
      result: (a.conclusiones || "").trim() || `Acta N.° ${a.numActa || "—"}: ${h.evaluados} de ${h.total} ítems evaluados; ${plural(h.critico, "hallazgo crítico", "hallazgos críticos")}, ${h.mayor} mayor(es), ${h.menor} menor(es).`,
    });
    avisar("Resultado registrado en la autoinspección", { label: "Deshacer", fn: () => guardar("inspecciones", destino) });
  };
  return (
    <div className="pantalla">
      <header className="ahead compacto">
        <button className="back" onClick={() => nav.back(`/acta/${a.id}`)}>‹ Secciones</button>
        <h3>Cierre del acta</h3>
        <div className="meta">Acta N.° {a.numActa || "—"} · {D.fLocal(a.fecha)}</div>
      </header>
      <main className="pad cuerpo form">
        <section className="card resumen">
          <div className="fila-res"><span>Ítems evaluados</span><b className="mono">{h.evaluados} / {h.total} ({pct(h.evaluados, h.total)})</b></div>
          <div className="bar"><i style={{ width: pct(h.evaluados, h.total) }} /></div>
          <div className="chips">
            <span className="sev critico">{plural(h.critico, "crítico", "críticos")}</span>
            <span className="sev mayor">{plural(h.mayor, "mayor", "mayores")}</span>
            <span className="sev menor">{plural(h.menor, "menor", "menores")}</span>
          </div>
          {faltan.length > 4 && <p className="faltan">Faltan {faltan.length} secciones por terminar: sigue el recorrido desde el mapa.</p>}
          {faltan.length > 0 && faltan.length <= 4 && (
            <div className="faltan">
              <span>Secciones sin terminar:</span>
              {faltan.map((x) => <button key={x.s} className="link" onClick={() => nav.push(`/acta/${a.id}/${x.s + 1}/${primeroDe(a, x.s) + 1}`)}>{nombreCorto(x.sec.seccion)} ({x.f})</button>)}
            </div>
          )}
        </section>
        <label>Observaciones adicionales<textarea className="inp" rows={3} {...texto("observAdicionales")} /></label>
        <label>Evaluación y conclusiones<textarea className="inp" rows={3} {...texto("conclusiones")} /></label>
        <label>Propuestas de medidas correctivas<textarea className="inp" rows={3} {...texto("medidas")} /></label>
        <section className="card resultado">
          <h4>Resultado de la autoinspección</h4>
          {!destino && <p>Vincula el acta a una autoinspección en <button className="link" onClick={() => nav.push(`/acta/${a.id}/datos`)}>Datos generales</button> para registrar su resultado.</p>}
          {destino && destino.real && <p><b>{destino.area}</b>: registrado el {D.fLocal(destino.real)} · {plural(destino.hall || 0, "hallazgo abierto", "hallazgos abiertos")}.</p>}
          {destino && !destino.real && (
            <>
              <p><b>{destino.area}</b> · programada el {D.fLocal(destino.prog)}. Se registra con la fecha del acta y {plural(h.abiertos, "hallazgo abierto", "hallazgos abiertos")} (críticos + mayores).{a.completada ? "" : " El acta todavía no está completa."}</p>
              <button className="btn pri" onClick={registrar}><Ico n="check" />Registrar resultado</button>
            </>
          )}
        </section>
        <p className="nota">El acta impresa y el formato propio de la droguería salen desde la versión web.</p>
      </main>
    </div>
  );
}

/* =============================== Documentos y expediente =============================== */
function Documentos({ dg, byDg, vista, ficha }) {
  const [q, setQ] = useState("");
  const docs = byDg("documentos"), ins = byDg("documentosInspeccion");
  const nq = D.normTxt(q);
  const base = vista === "exp" ? "/documentos/expediente" : "/documentos";
  const abrir = (id) => nav.push(base + "/ficha/" + id);

  // Agrupados por criterio y ordenados como en la vista Documentos de la web.
  const crit = dg.criterios && dg.criterios.length ? dg.criterios : D.CRITERIOS_DEFAULT;
  const grupos = new Map(crit.concat(D.MISC_LABEL).map((c) => [c, []]));
  docs.filter((d) => !nq || D.normTxt(d.codigo + " " + d.nombre + " " + d.area).includes(nq)).forEach((d) => {
    const c = D.criterioDeDoc(d, crit);
    if (!grupos.has(c)) grupos.set(c, []);
    grupos.get(c).push(d);
  });
  grupos.forEach((l) => l.sort((x, y) => {
    const nx = D.numeroEnNombre(x.codigo || x.nombre), ny = D.numeroEnNombre(y.codigo || y.nombre);
    return nx !== ny ? nx - ny : (x.codigo || "").localeCompare(y.codigo || "");
  }));

  const secciones = D.SECCIONES_INSPECCION.map((s) => ({ s, filas: D.docsSeccion(s, ins) }));
  const requeridos = secciones.flatMap((x) => x.filas.filter((f) => f.tipo));
  const cargados = requeridos.filter((f) => archivos(f.d).length).length;

  let cuerpo;
  if (vista === "exp") {
    let grupoPrevio = null;
    cuerpo = (
      <>
        <p className="avance">{cargados} de {requeridos.length} requeridos cargados</p>
        {secciones.map(({ s, filas }) => {
          const vis = filas.filter((x) => !nq || D.normTxt(x.titulo).includes(nq));
          const cab = s.grupo && s.grupo !== grupoPrevio ? <h2 className="sec-t">{s.grupo}</h2> : null;
          grupoPrevio = s.grupo || null;
          if (!vis.length && nq) return null;
          return (
            <React.Fragment key={s.id}>
              {cab}
              <h3 className={s.grupo ? "sub-t" : "sec-t"}>{s.titulo}</h3>
              <section className="card dlist">
                {vis.length ? vis.map((x, k) => {
                  const n = archivos(x.d).length;
                  return (
                    <button key={k} className="drow" disabled={!n} onClick={() => abrir(x.d.id)}>
                      <span className="tx"><span className="nm">{x.titulo}</span><span className="sub">{n ? plural(n, "archivo", "archivos") : "Se carga desde la web"}</span></span>
                      <span className={"tag " + (n ? "ok" : "pronto")}>{n ? "Cargado" : "Pendiente"}</span>
                    </button>
                  );
                }) : <p className="vacio-txt">Aún no hay documentos.</p>}
              </section>
            </React.Fragment>
          );
        })}
      </>
    );
  } else {
    const llenos = [...grupos].filter(([, l]) => l.length);
    cuerpo = llenos.length ? llenos.map(([c, l]) => (
      <React.Fragment key={c}>
        <h2 className="sec-t">{c} <span className="cuenta">· {l.length}</span></h2>
        <section className="card dlist">
          {l.map((d) => (
            <button key={d.id} className="drow" onClick={() => abrir(d.id)}>
              <span className="tx"><code>{d.codigo}</code><span className="nm">{d.nombre}</span></span>
              <span className={"tag " + D.edoc(d)}>{D.EST_LABEL[D.edoc(d)]}</span>
            </button>
          ))}
        </section>
      </React.Fragment>
    )) : <p className="vacio-txt">{docs.length ? "Ningún documento coincide con la búsqueda." : "Todavía no hay documentos en esta droguería."}</p>;
  }

  const d = ficha && (vista === "exp" ? ins : docs).find((x) => x.id === ficha);
  return (
    <>
      <header className="ptop">
        <h1>Documentos</h1>
        <label className="search"><Ico n="search" s={18} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={vista === "exp" ? "Buscar en el expediente…" : "Código o nombre…"} aria-label="Buscar" /></label>
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={vista !== "exp"} className={vista !== "exp" ? "on" : ""} onClick={() => nav.replace("/documentos")}>Documentos · {docs.length}</button>
          <button role="tab" aria-selected={vista === "exp"} className={vista === "exp" ? "on" : ""} onClick={() => nav.replace("/documentos/expediente")}>Expediente de inspección</button>
        </div>
      </header>
      <main className="pad cuerpo">{cuerpo}</main>
      {d && (vista === "exp" ? <FichaExpediente d={d} onClose={() => nav.back(base)} /> : <FichaDoc d={d} onClose={() => nav.back(base)} />)}
    </>
  );
}

function FichaDoc({ d, onClose }) {
  const f = D.fDias(D.dias(d.rev));
  return (
    <Hoja onClose={onClose} titulo={d.codigo}>
      <div className="fhead"><code>{d.codigo}</code><span className={"tag " + DIAS_CLS[f.cls]}>{f.txt}</span></div>
      <h4>{d.nombre}</h4>
      <dl className="kv">
        <dt>Tipo</dt><dd>{d.tipo || "—"}</dd>
        <dt>Área</dt><dd>{d.area || "—"}</dd>
        <dt>Versión</dt><dd className="mono">V{String(d.version || 1).padStart(2, "0")}</dd>
        <dt>Próxima revisión</dt><dd>{d.rev ? D.fLocal(d.rev) : "Sin fecha"}</dd>
      </dl>
      <ArchivosDrive lista={archivos(d)} enlace={d.driveUrl} />
    </Hoja>
  );
}

function FichaExpediente({ d, onClose }) {
  return (
    <Hoja onClose={onClose} titulo={d.nombre}>
      <div className="fhead"><span className="tag ok">Expediente de inspección</span></div>
      <h4>{d.nombre}</h4>
      <ArchivosDrive lista={archivos(d)} />
    </Hoja>
  );
}

// Se abren en Google Drive: desde la app de Drive se envían o descargan.
function ArchivosDrive({ lista, enlace }) {
  const ok = lista.filter(urlDrive);
  if (!ok.length && enlace) return <a className="btn pri" href={enlace} target="_blank" rel="noopener noreferrer">Abrir en Drive</a>;
  if (!ok.length) return <p className="nota">Sin archivo cargado. Se carga desde la versión web.</p>;
  return (
    <>
      {ok.map((f, k) => (
        <a key={k} className="file" href={urlDrive(f)} target="_blank" rel="noopener noreferrer">
          <Ico n="doc" s={18} /><span>{f.name || f.originalName || "Archivo"}</span>{k === 0 && ok.length > 1 && <small>vigente</small>}
        </a>
      ))}
      <a className="btn pri" href={urlDrive(ok[0])} target="_blank" rel="noopener noreferrer">Abrir en Drive</a>
    </>
  );
}

/* =============================== Formularios: un campo por línea, error debajo =============================== */
function useForm(init) {
  const [f, setF] = useState(init);
  const [err, setErr] = useState({});
  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setErr((e) => (e[k] ? { ...e, [k]: "" } : e)); };
  const t = (k) => String(f[k] ?? "").trim();
  // o: { type, mono, area, rows, ph, attrs }
  const inp = (k, l, o = {}) => (
    <label key={k}>{l}
      {o.area
        ? <textarea id={"f_" + k} className="inp" rows={o.rows || 3} value={f[k] ?? ""} placeholder={o.ph} onChange={(e) => set(k, e.target.value)} />
        : <input id={"f_" + k} className={"inp" + (o.mono ? " mono" : "") + (err[k] ? " bad" : "")} type={o.type || "text"} value={f[k] ?? ""}
            placeholder={o.ph} aria-invalid={err[k] ? true : undefined} onChange={(e) => set(k, e.target.value)} {...o.attrs} />}
      {err[k] && <span className="err" role="alert">{err[k]}</span>}
    </label>
  );
  const sel = (k, l, opciones) => (
    <label key={k}>{l}
      <select className="inp" value={f[k] ?? ""} onChange={(e) => set(k, e.target.value)}>
        {opciones.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>))}
      </select>
    </label>
  );
  const falla = (k, msg) => { setErr({ [k]: msg }); setTimeout(() => document.getElementById("f_" + k)?.focus(), 0); return false; };
  return { f, set, setF, t, inp, sel, falla };
}

function Cabecera({ titulo, sub, volver, fallback }) {
  return (
    <header className="ahead compacto">
      <button className="back" onClick={() => nav.back(fallback)}>‹ {volver}</button>
      <h3>{titulo}</h3>
      {sub && <div className="meta">{sub}</div>}
    </header>
  );
}

const num = (v) => +v || 0;
const ArchivoLink = ({ a }) => {
  const u = urlDrive(a), nombre = a.name || a.originalName || "Archivo";
  return u
    ? <a className="file" href={u} target="_blank" rel="noopener noreferrer"><Ico n="doc" s={18} /><span>{nombre}</span></a>
    : <span className="file"><Ico n="doc" s={18} /><span>{nombre}</span></span>;
};

/* =============================== Retiro de mercado (js/retiro.js) =============================== */
const esSim = (x) => x.simulacro !== false;
const TagRetiro = ({ x }) => <span className={"tag " + (esSim(x) ? "pronto" : "urgente")}>{esSim(x) ? "Simulacro" : "Retiro real"}</span>;

function Retiros({ dg, byDg, guardar, r }) {
  const rs = byDg("retiros").slice().sort((a, b) => String(b.cartaFabFecha || "").localeCompare(String(a.cartaFabFecha || "")));
  const x = r.id && rs.find((y) => y.id === r.id);
  if (r.modo === "nueva" || (r.modo === "editar" && x)) return <FormRetiro dg={dg} x={r.modo === "editar" ? x : null} guardar={guardar} />;
  if (r.modo && r.modo !== "nueva" && !x) return <Aviso titulo="Ese retiro ya no está" texto="Quizá se eliminó desde la web." volver />;
  return (
    <>
      <header className="ptop"><h1>Retiro de mercado</h1><p>{plural(rs.length, "simulacro", "simulacros")} · {dg.nombre}</p></header>
      <main className="pad cuerpo">
        <button className="btn pri" onClick={() => nav.push("/retiro/nueva")}><Ico n="plus" />Nuevo simulacro</button>
        {rs.length ? (
          <section className="card lista" style={{ marginTop: 14 }}>
            {rs.map((y) => (
              <button key={y.id} className="arow" onClick={() => nav.push("/retiro/ficha/" + y.id)}>
                <span className="tx">
                  <b>{y.producto}</b>
                  <span className="sub">Lote <span className="mono">{y.lote}</span> · {D.fLocal(y.cartaFabFecha)}</span>
                  <span className="sub">{y.manual ? "Expediente cargado" : `Recuperado ${R.recuperado(y)} de ${R.distribuida(y)} · ${plural((y.dests || []).length, "destinatario", "destinatarios")}`}</span>
                </span>
                <TagRetiro x={y} />
              </button>
            ))}
          </section>
        ) : <p className="vacio-txt">Sin simulacros de retiro. Carga el producto, el lote y a quién se le distribuyó: BPA Plus arma los documentos del expediente.</p>}
      </main>
      {x && r.modo === "ficha" && <FichaRetiro x={x} dg={dg} onClose={() => nav.back("/retiro")} />}
    </>
  );
}

function FichaRetiro({ x, dg, onClose }) {
  const docs = x.manual ? [] : R.documentos(dg, x), arch = x.archivos || [];
  const keys = docs.map((d) => d.key);
  const otros = arch.filter((a) => !keys.includes(a.doc));
  return (
    <Hoja onClose={onClose} titulo={x.producto}>
      <div className="fhead"><code>Lote {x.lote}</code><TagRetiro x={x} /></div>
      <h4>{x.producto}</h4>
      <dl className="kv">
        {x.manual ? <><dt>Fecha del retiro</dt><dd>{D.fLocal(x.cartaFabFecha)}</dd></> : <>
          <dt>Fabricante</dt><dd>{x.fabricante || "—"}</dd>
          <dt>Carta</dt><dd><span className="mono">{x.cartaFabNum || "—"}</span> · {D.fLocal(x.cartaFabFecha)}</dd>
          <dt>Motivo</dt><dd>{x.motivo || "—"}</dd>
          <dt>Reg. sanitario</dt><dd className="mono">{x.rs || "—"}</dd>
          <dt>Recuperado</dt><dd>{R.recuperado(x)} de {R.distribuida(x)} unidad(es) distribuida(s)</dd>
        </>}
      </dl>
      {!x.manual && (
        <>
          <h5 className="sub-t">Expediente · {docs.length} documentos</h5>
          <ol className="docs-ret">
            {docs.map((d) => (
              <li key={d.key}>{d.label}{arch.filter((a) => a.doc === d.key).map((a, k) => <ArchivoLink key={k} a={a} />)}</li>
            ))}
          </ol>
        </>
      )}
      <h5 className="sub-t">{x.manual ? `Archivos del expediente (${arch.length})` : "Otros archivos"}</h5>
      {otros.length ? otros.map((a, k) => <ArchivoLink key={k} a={a} />) : <p className="nota">Sin archivos. Se cargan desde la versión web.</p>}
      <div className="dos acciones">
        {!x.manual && <button className="btn ghost" onClick={() => nav.push("/retiro/editar/" + x.id)}><Ico n="edit" />Editar</button>}
        <a className="btn ghost" href={WEB_URL + "#/retiros"} target="_blank" rel="noopener noreferrer"><Ico n="print" />Imprimir (web)</a>
      </div>
    </Hoja>
  );
}

const DEST_NUEVO = () => ({ tipo: "cliente", cargo: "Gerente General", fechaCarta: D.isoHoy() });

// Los mismos campos que el formulario de la web (retiro.js `form`); las cifras derivadas salen de retiro.js.
function FormRetiro({ dg, x, guardar }) {
  const { f, set, t, inp, falla } = useForm(() => {
    const b = x || R.nuevo(dg.id);
    return { ...b, distribuida: R.distribuida(b), dests: (b.dests || []).map((d) => ({ ...d })) };
  });
  const setDest = (i, k, v) => set("dests", f.dests.map((d, j) => (j === i ? { ...d, [k]: v } : d)));
  const di = (i, k, l, o = {}) => (
    <label>{l}<input className={"inp" + (o.mono ? " mono" : "")} type={o.type || "text"} value={f.dests[i][k] ?? ""} onChange={(e) => setDest(i, k, e.target.value)} {...o.attrs} /></label>
  );
  const enviar = (e) => {
    e.preventDefault();
    if (!t("producto")) return falla("producto", "Ingresa el producto.");
    if (!t("lote")) return falla("lote", "Ingresa el lote.");
    const ds = f.dests.map((d) => ({
      tipo: d.tipo, nombre: String(d.nombre || "").trim(), ruc: String(d.ruc || "").trim(), direccion: String(d.direccion || "").trim(),
      firmante: String(d.firmante || "").trim(), cargo: String(d.cargo || "").trim(), guia: String(d.guia || "").trim(),
      entregada: num(d.entregada), stock: num(d.stock), fechaCarta: d.fechaCarta || "", fechaResp: d.fechaResp || "",
    })).filter((d) => d.nombre);
    if (!ds.length) { avisar("Agrega al menos un destinatario con razón social: sin él no hay carta de inmovilización ni orden de retiro."); return; }
    const obj = {
      ...(x || {}), id: x ? x.id : D.nextId(), e: dg.id, simulacro: f.simulacro !== false,
      producto: t("producto"), codigo: t("codigo"), lote: t("lote"), presentacion: t("presentacion"), venc: t("venc"),
      rs: t("rs"), factura: t("factura"), facturaFecha: t("facturaFecha"), distribuida: num(f.distribuida),
      fabricante: t("fabricante"), cartaFabNum: t("cartaFabNum"), cartaFabFecha: t("cartaFabFecha") || D.isoHoy(),
      fabFirmante: t("fabFirmante"), fabCargo: t("fabCargo"), motivo: t("motivo") || "un problema de calidad",
      dests: ds, repLegal: t("repLegal"), comunicacion: t("comunicacion"),
      fSolicitud: t("fSolicitud"), fIngreso: t("fIngreso"), fIngresoUlt: t("fIngresoUlt"), fDestruccion: t("fDestruccion"), digemidFecha: t("digemidFecha"),
      costoComercial: num(f.costoComercial), costoProceso: num(f.costoProceso), vencidas: num(f.vencidas),
      conclusiones: t("conclusiones"), fCierre: t("digemidFecha") || D.isoHoy(), createdAt: (x && x.createdAt) || Date.now(),
    };
    guardar("retiros", obj);
    avisar(x ? "Simulacro actualizado" : "Simulacro creado");
    nav.back("/retiro");
  };
  const n = { type: "number", mono: true, attrs: { min: 0, inputMode: "numeric" } };
  return (
    <div className="pantalla">
      <Cabecera titulo={x ? "Editar simulacro" : "Nuevo simulacro de retiro"} sub={dg.nombre} volver="Retiro" fallback="/retiro" />
      <form className="form pad" onSubmit={enviar} noValidate>
        <label className="check"><input type="checkbox" checked={f.simulacro !== false} onChange={(e) => set("simulacro", e.target.checked)} />Es un simulacro (se marca en todos los documentos)</label>
        <h2 className="sec-t">Producto</h2>
        {inp("producto", "Producto")}
        <div className="dos">{inp("lote", "Lote / serie", { mono: true })}{inp("rs", "Registro sanitario", { mono: true })}</div>
        {inp("distribuida", "Unidades del lote (importación)", n)}
        <details className="mas">
          <summary>Más datos del producto</summary>
          <div className="dos">{inp("codigo", "Código", { mono: true })}{inp("venc", "Vencimiento", { ph: "N/A" })}</div>
          {inp("presentacion", "Presentación comercial")}
          {inp("factura", "Factura / invoice del ingreso")}
          {inp("facturaFecha", "Fecha de la factura", { type: "date" })}
        </details>
        <h2 className="sec-t">Carta del fabricante</h2>
        {inp("fabricante", "Fabricante")}
        <div className="dos">{inp("cartaFabNum", "N° de carta", { mono: true })}{inp("cartaFabFecha", "Fecha de la carta", { type: "date" })}</div>
        <div className="dos">{inp("fabFirmante", "Quien firma")}{inp("fabCargo", "Cargo")}</div>
        {inp("motivo", "Motivo del retiro")}
        <h2 className="sec-t">Destinatarios · {f.dests.length}</h2>
        {f.dests.map((d, i) => (
          <section className="card dest" key={i}>
            <div className="dest-top">
              <b>Destinatario {i + 1}</b>
              <button type="button" className="link peligro" onClick={() => set("dests", f.dests.filter((_, j) => j !== i))}>Quitar</button>
            </div>
            <label>Tipo
              <select className="inp" value={d.tipo} onChange={(e) => setDest(i, "tipo", e.target.value)}>
                <option value="almacen">Almacén</option><option value="cliente">Cliente</option>
              </select>
            </label>
            {di(i, "nombre", "Razón social")}
            <div className="dos">{di(i, "ruc", "RUC", { mono: true, attrs: { inputMode: "numeric" } })}{di(i, "guia", "Guía o factura")}</div>
            {di(i, "direccion", "Dirección")}
            <div className="dos">{di(i, "firmante", "Quien firma la respuesta")}{di(i, "cargo", "Cargo")}</div>
            <div className="dos">{di(i, "entregada", "Unidades entregadas", n)}{di(i, "stock", "Stock recuperado", n)}</div>
            <div className="dos">{di(i, "fechaCarta", "Fecha de la carta", { type: "date" })}{di(i, "fechaResp", "Fecha de la respuesta", { type: "date" })}</div>
          </section>
        ))}
        <button type="button" className="btn ghost" onClick={() => set("dests", f.dests.concat(DEST_NUEVO()))}><Ico n="plus" />Agregar destinatario</button>
        <p className="nota">Recuperado: <b>{R.recuperado(f)}</b> de <b>{num(f.distribuida)}</b> unidad(es).</p>
        <details className="mas">
          <summary>Cierre y eficacia</summary>
          <div className="dos">{inp("repLegal", "Representante legal")}{inp("comunicacion", "Comunicación usada")}</div>
          <div className="dos">{inp("fSolicitud", "Primera solicitud", { type: "date" })}{inp("fIngreso", "Ingreso del primero", { type: "date" })}</div>
          <div className="dos">{inp("fIngresoUlt", "Ingreso del último", { type: "date" })}{inp("fDestruccion", "Destrucción", { type: "date" })}</div>
          <div className="dos">{inp("costoComercial", "Costo de comercialización", { ...n, attrs: { min: 0, step: "0.01", inputMode: "decimal" } })}{inp("costoProceso", "Costo del retiro", { ...n, attrs: { min: 0, step: "0.01", inputMode: "decimal" } })}</div>
          <div className="dos">{inp("vencidas", "Unidades vencidas", n)}{inp("digemidFecha", "Comunicación a DIGEMID", { type: "date" })}</div>
          {inp("conclusiones", "Conclusiones", { area: true })}
        </details>
        <button className="btn pri" type="submit">Guardar</button>
      </form>
    </div>
  );
}

/* =============================== Más =============================== */
function Mas({ dg, byDg }) {
  const caps = byDg("capacitaciones"), real = caps.filter((c) => D.ecap(c) === "realizada").length;
  return (
    <>
      <header className="ptop"><h1>Más</h1><p>{dg.nombre}</p></header>
      <main className="pad cuerpo">
        <section className="card lista">
          <button className="arow" onClick={() => nav.push("/calendario")}>
            <Ico n="calendar" /><span className="tx"><b>Calendario</b><span className="sub">Lo que mandan los POE, con su fecha</span></span><span className="cnt">›</span>
          </button>
          <button className="arow" onClick={() => nav.push("/capacitaciones")}>
            <Ico n="cap" /><span className="tx"><b>Capacitaciones</b><span className="sub">{real} de {caps.length} realizadas</span></span><span className="cnt">›</span>
          </button>
          <button className="arow" onClick={() => nav.push("/actas/programa")}>
            <Ico n="calendar" /><span className="tx"><b>Programa de autoinspecciones</b><span className="sub">{plural(byDg("inspecciones").filter((i) => !i.real).length, "pendiente", "pendientes")}</span></span><span className="cnt">›</span>
          </button>
          <button className="arow" onClick={() => nav.push("/almacen")}>
            <Ico n="building" /><span className="tx"><b>Información del almacén</b><span className="sub">{dg.ruc ? "RUC " + dg.ruc : "Sin RUC"}{dg.registroDigemid ? " · Reg. " + dg.registroDigemid : ""}</span></span><span className="cnt">›</span>
          </button>
          <a className="arow" href={WEB_URL} target="_blank" rel="noopener noreferrer">
            <Ico n="dashboard" /><span className="tx"><b>Abrir la versión web</b><span className="sub">Imprimir, cargar archivos y formatos propios</span></span><span className="cnt">›</span>
          </a>
        </section>
      </main>
    </>
  );
}

/* =============================== Calendario =============================== */
/* Lo mismo que la vista web (calendario.js): pendientes por grupo y las rutinas del día y de la
   semana. Reprogramar y editar actividades quedan en la web. */
const CAL_GRUPOS = [["venc", "Vencido"], ["hoy", "Hoy"], ["sem", "Esta semana"], ["mes", "Este mes"], ["prox", "Próximos meses"]];
function Calendario({ data, dg, byDg, guardar, borrar }) {
  const hoy = D.isoHoy(), acts = byDg("calendario");
  const g = Cal.agrupar(Cal.todas(data, dg.id, Cal.sumaDias(hoy, -400), Cal.sumaDias(hoy, 100), hoy), hoy);
  const marcas = Cal.mapaMarcas(data.calendarioMarcas);
  const hecha = (o) => { guardar("calendarioMarcas", { id: o.id, e: o.act.e, act: o.act.id, estado: "hecha", fecha: hoy, en: Date.now() }); UI.haptic(10); avisar("Marcada hecha · deja de avisar"); };
  const rut = (a, clave) => {
    const id = a.id + "@" + clave, m = marcas[id];
    if (m) borrar("calendarioMarcas", m, "Vuelve a pendiente");
    else guardar("calendarioMarcas", { id, e: a.e, act: a.id, estado: "hecha", fecha: hoy, en: Date.now() });
  };
  const rutinas = [["diaria", hoy, "Hoy, todos los días"], ["semanal", Cal.lunes(hoy), "Esta semana"]]
    .map(([f, clave, t]) => [acts.filter((a) => a.frec === f), clave, t]).filter(([xs]) => xs.length);
  const hay = CAL_GRUPOS.some(([k]) => g[k].length);
  return (
    <>
      <header className="ptop">
        <button className="back" onClick={() => nav.back("/mas")}>‹ Más</button>
        <h1>Calendario</h1><p>{dg.nombre}</p>
      </header>
      <main className="pad cuerpo">
        {!acts.length && <p className="vacio-txt">Esta droguería no tiene calendario todavía. Se arma desde la versión web.</p>}
        {rutinas.map(([xs, clave, t]) => (
          <section key={t} className="card lista" style={{ marginBottom: 14 }}>
            <h3 className="sheet-t" style={{ padding: "12px 16px 0" }}>{t}</h3>
            {xs.map((a) => (
              <label key={a.id} className="arow" style={{ cursor: "pointer" }}>
                <input type="checkbox" checked={!!marcas[a.id + "@" + clave]} onChange={() => rut(a, clave)} style={{ width: 20, height: 20, flex: "none" }} />
                <span className="tx"><b style={marcas[a.id + "@" + clave] ? { textDecoration: "line-through", opacity: 0.6 } : null}>{a.nombre}</b><span className="sub">{[a.registro, a.nota].filter(Boolean).join(" · ")}</span></span>
              </label>
            ))}
          </section>
        ))}
        {CAL_GRUPOS.filter(([k]) => g[k].length).map(([k, t]) => (
          <section key={k} className="card lista" style={{ marginBottom: 14 }}>
            <h3 className="sheet-t" style={{ padding: "12px 16px 0", color: k === "venc" ? "var(--bad)" : undefined }}>{t}</h3>
            {g[k].map((o) => (
              <div key={o.id} className="arow">
                <span className="tx"><b style={o.estado === "hecha" ? { textDecoration: "line-through", opacity: 0.6 } : null}>{o.act.nombre}</b>
                  <span className="sub">{D.fLocal(o.fecha)}{o.estado === "reprog" ? " · reprogramada" : ""} · {Cal.frecTexto(o.act)}{o.act.registro ? " · " + o.act.registro : ""}</span></span>
                {o.estado === "hecha"
                  ? (o.marca ? <button className="act" onClick={() => borrar("calendarioMarcas", o.marca, "Vuelve a pendiente")}>Deshacer</button> : <span className="tag realizada">Hecha</span>)
                  : <button className="act" onClick={() => hecha(o)}>Hecha</button>}
              </div>
            ))}
          </section>
        ))}
        {acts.length > 0 && !hay && <p className="vacio-txt">Nada pendiente con fecha.</p>}
      </main>
    </>
  );
}

/* =============================== Capacitaciones =============================== */
const AREAS = ["Almacén", "Calidad", "Aseguramiento de la calidad", "Dirección Técnica", "Administración", "Otra"]; // las de views.js
const FRECS = ["Única", "Trimestral", "Semestral", "Anual", "Según necesidad"];
const FILT_CAP = [["todos", "Todas"], ["pendiente", "Pendientes"], ["realizada", "Realizadas"], ["vencida", "Vencidas"]];

function Filtros({ opciones, valor, cuenta, onChange }) {
  return (
    <div className={"seg n" + opciones.length} role="tablist">
      {opciones.map(([v, l]) => (
        <button key={v} role="tab" aria-selected={valor === v} className={valor === v ? "on" : ""} onClick={() => onChange(v)}>{l}<small>{cuenta(v)}</small></button>
      ))}
    </div>
  );
}

function Capacitaciones({ dg, byDg, guardar, borrar, r }) {
  const [filt, setFilt] = useState("todos");
  const all = byDg("capacitaciones");
  const c = r.id && all.find((y) => y.id === r.id);
  if (r.modo === "nueva" || (r.modo === "editar" && c)) return <FormCap dg={dg} c={r.modo === "editar" ? c : null} todas={all} guardar={guardar} />;
  if (r.modo && r.modo !== "nueva" && !c) return <Aviso titulo="Esa capacitación ya no está" texto="Quizá se eliminó desde la web." volver />;
  const cuenta = (v) => (v === "todos" ? all.length : all.filter((y) => D.ecap(y) === v).length);
  const caps = all.filter((y) => filt === "todos" || D.ecap(y) === filt).sort((a, b) => D.dias(a.fecha) - D.dias(b.fecha));
  return (
    <>
      <header className="ptop">
        <button className="back" onClick={() => nav.back("/mas")}>‹ Más</button>
        <h1>Capacitaciones</h1><p>{cuenta("realizada")} de {all.length} realizadas · {dg.nombre}</p>
        <Filtros opciones={FILT_CAP} valor={filt} cuenta={cuenta} onChange={setFilt} />
      </header>
      <main className="pad cuerpo">
        <button className="btn pri" onClick={() => nav.push("/capacitaciones/nueva")}><Ico n="plus" />Programar capacitación</button>
        {caps.length ? (
          <section className="card lista" style={{ marginTop: 14 }}>
            {caps.map((y) => {
              const e = D.ecap(y), n = (y.capacitados || []).length;
              return (
                <button key={y.id} className="arow" onClick={() => nav.push("/capacitaciones/ficha/" + y.id)}>
                  <span className="tx"><b>{y.tema}</b><span className="sub">{D.fLocal(y.fecha)} · {y.area}{n ? " · " + plural(n, "participante", "participantes") : ""}</span></span>
                  <span className={"tag " + e}>{D.EST_LABEL[e]}</span>
                </button>
              );
            })}
          </section>
        ) : <p className="vacio-txt">{all.length ? "Ninguna capacitación coincide con el filtro." : "Programa tu primera capacitación del año."}</p>}
      </main>
      {c && r.modo === "ficha" && <FichaCap c={c} guardar={guardar} borrar={borrar} onClose={() => nav.back("/capacitaciones")} />}
    </>
  );
}

function FichaCap({ c, guardar, borrar, onClose }) {
  const e = D.ecap(c), att = c.capacitados || [];
  const cambiar = () => {
    const est = e === "realizada" ? "pendiente" : "realizada";
    guardar("capacitaciones", { ...c, est });
    UI.haptic(10);
    avisar(est === "realizada" ? "Capacitación marcada como realizada" : "Capacitación vuelta a pendiente", { label: "Deshacer", fn: () => guardar("capacitaciones", c) });
  };
  return (
    <Hoja onClose={onClose} titulo={c.tema}>
      <div className="fhead"><span className={"tag " + e}>{D.EST_LABEL[e]}</span></div>
      <h4>{c.tema}</h4>
      <dl className="kv">
        <dt>Fecha</dt><dd>{D.fLocal(c.fecha)}</dd>
        <dt>Área</dt><dd>{c.area || "—"}</dd>
        <dt>Frecuencia</dt><dd>{c.frec || "—"}</dd>
      </dl>
      <h5 className="sub-t">Participantes · {att.length}</h5>
      {att.length ? (
        <ul className="att">{att.map((p, k) => <li key={k}><span>{p.nombre}{p.cargo ? <small>{p.cargo}</small> : null}</span><b className="mono">{p.nota === "" || p.nota == null ? "—" : p.nota + "/20"}</b></li>)}</ul>
      ) : <p className="nota">Sin participantes registrados.</p>}
      {(c.materiales || []).length > 0 && <><h5 className="sub-t">Material</h5>{c.materiales.map((a, k) => <ArchivoLink key={k} a={a} />)}</>}
      <button className="btn pri" onClick={cambiar}><Ico n={e === "realizada" ? "undo" : "check"} />{e === "realizada" ? "Volver a pendiente" : "Marcar realizada"}</button>
      <div className="dos acciones">
        <button className="btn ghost" onClick={() => nav.push("/capacitaciones/editar/" + c.id)}><Ico n="edit" />Editar</button>
        <button className="btn ghost peligro" onClick={() => { nav.back("/capacitaciones"); borrar("capacitaciones", c, "Capacitación eliminada"); }}><Ico n="trash" />Eliminar</button>
      </div>
      <p className="nota">El acta de asistencia y el material se imprimen y cargan desde la versión web.</p>
    </Hoja>
  );
}

function FormCap({ dg, c, todas, guardar }) {
  const { f, set, t, inp, sel, falla } = useForm(() => ({
    tema: "", area: "Almacén", frec: "Anual", fecha: D.isoDesdeHoy(30), ...(c || {}),
    capacitados: ((c && c.capacitados) || []).map((p) => ({ ...p, nota: p.nota == null ? "" : String(p.nota) })),
  }));
  const [err, setErr] = useState("");
  // Participantes ya cargados en otras capacitaciones de la droguería, para no volver a tipearlos.
  const conocidos = useMemo(() => {
    const m = new Map();
    todas.forEach((y) => (y.capacitados || []).forEach((p) => { const k = D.normTxt(p.nombre); if (k) m.set(k, { nombre: p.nombre, cargo: p.cargo || "" }); }));
    return [...m.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }, [todas]);
  const setP = (i, k, v) => set("capacitados", f.capacitados.map((p, j) => (j === i ? { ...p, [k]: v } : p)));
  const agregar = (p) => {
    if (p.nombre && f.capacitados.some((x) => D.normTxt(x.nombre) === D.normTxt(p.nombre))) { avisar("Ese participante ya está agregado."); return; }
    set("capacitados", f.capacitados.concat({ nota: "", ...p }));
  };
  const enviar = (e) => {
    e.preventDefault();
    if (!t("tema")) return falla("tema", "Ingresa un tema.");
    const att = f.capacitados.map((p) => ({ nombre: String(p.nombre || "").trim(), cargo: String(p.cargo || "").trim(), nota: p.nota === "" ? "" : +p.nota })).filter((p) => p.nombre);
    if (att.some((p) => p.nota !== "" && (!Number.isInteger(p.nota) || p.nota < 0 || p.nota > 20))) { setErr("Cada nota debe ser un número entero de 0 a 20."); return; }
    guardar("capacitaciones", {
      ...(c || {}), id: c ? c.id : D.nextId(), e: dg.id, tema: t("tema"), area: f.area, frec: f.frec, fecha: f.fecha || D.isoHoy(),
      est: c ? c.est : "pendiente", capacitados: att, materiales: (c && c.materiales) || [], datosFormato: (c && c.datosFormato) || {},
    });
    avisar(c ? "Capacitación actualizada" : "Capacitación agregada");
    nav.back("/capacitaciones");
  };
  return (
    <div className="pantalla">
      <Cabecera titulo={c ? "Editar capacitación" : "Nueva capacitación"} sub={dg.nombre} volver="Capacitaciones" fallback="/capacitaciones" />
      <form className="form pad" onSubmit={enviar} noValidate>
        {inp("tema", "Tema", { ph: "Inducción en BPA" })}
        <div className="dos">{sel("area", "Área", AREAS)}{sel("frec", "Frecuencia", FRECS)}</div>
        {inp("fecha", "Fecha programada", { type: "date" })}
        <h2 className="sec-t">Participantes · {f.capacitados.length}</h2>
        {conocidos.length > 0 && (
          <label>Agregar un participante guardado
            <select className="inp" value="" onChange={(e) => e.target.value !== "" && agregar(conocidos[+e.target.value])}>
              <option value="">Seleccionar…</option>
              {conocidos.map((p, k) => <option key={k} value={k}>{p.nombre}{p.cargo ? " · " + p.cargo : ""}</option>)}
            </select>
          </label>
        )}
        {f.capacitados.map((p, i) => (
          <section className="card dest" key={i}>
            <div className="dest-top"><b>Participante {i + 1}</b><button type="button" className="link peligro" onClick={() => set("capacitados", f.capacitados.filter((_, j) => j !== i))}>Quitar</button></div>
            <label>Nombre y apellidos<input className="inp" value={p.nombre || ""} onChange={(e) => setP(i, "nombre", e.target.value)} /></label>
            <div className="dos">
              <label>Cargo<input className="inp" value={p.cargo || ""} onChange={(e) => setP(i, "cargo", e.target.value)} /></label>
              <label>Nota / 20<input className="inp mono" type="number" min="0" max="20" step="1" inputMode="numeric" value={p.nota} onChange={(e) => { setP(i, "nota", e.target.value); setErr(""); }} /></label>
            </div>
          </section>
        ))}
        <button type="button" className="btn ghost" onClick={() => agregar({ nombre: "", cargo: "" })}><Ico n="plus" />Agregar participante nuevo</button>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn pri" type="submit">Guardar</button>
        <p className="nota">El material y los datos del formato de asistencia se cargan desde la versión web.</p>
      </form>
    </div>
  );
}

/* =============================== Programa de autoinspecciones =============================== */
function SegActa({ vista }) {
  return (
    <div className="seg" role="tablist">
      <button role="tab" aria-selected={vista === "actas"} className={vista === "actas" ? "on" : ""} onClick={() => vista !== "actas" && nav.replace("/actas")}>Actas</button>
      <button role="tab" aria-selected={vista === "programa"} className={vista === "programa" ? "on" : ""} onClick={() => vista !== "programa" && nav.replace("/actas/programa")}>Programa</button>
    </div>
  );
}

const FILT_INSP = [["todos", "Todas"], ["pendientes", "Pendientes"], ["realizadas", "Realizadas"]];
const estadoInsp = (i) => (i.real ? ["realizada", "Realizada"] : D.dias(i.prog) < 0 ? ["vencido", "Atrasada"] : ["agenda", "Programada"]);

function Programa({ dg, byDg, guardar, borrar, r }) {
  const [filt, setFilt] = useState("pendientes");
  const all = byDg("inspecciones");
  const i = r.id && all.find((y) => y.id === r.id);
  if (r.modo === "nueva" || (r.modo === "editar" && i)) return <FormInsp dg={dg} i={r.modo === "editar" ? i : null} guardar={guardar} />;
  if (r.modo === "resultado" && i) return <FormResultado dg={dg} i={i} guardar={guardar} />;
  if (r.modo && r.modo !== "nueva" && !i) return <Aviso titulo="Esa autoinspección ya no está" texto="Quizá se eliminó desde la web." volver />;
  const pasa = (y, v) => v === "todos" || (v === "realizadas" ? !!y.real : !y.real);
  const insp = all.filter((y) => pasa(y, filt)).sort((a, b) => D.dias(a.prog) - D.dias(b.prog));
  return (
    <>
      <header className="ptop"><h1>Autoinspecciones</h1><p>Programa · {dg.nombre}</p><SegActa vista="programa" /></header>
      <main className="pad cuerpo">
        <Filtros opciones={FILT_INSP} valor={filt} cuenta={(v) => all.filter((y) => pasa(y, v)).length} onChange={setFilt} />
        <button className="btn pri" style={{ marginTop: 12 }} onClick={() => nav.push("/actas/programa/nueva")}><Ico n="plus" />Programar autoinspección</button>
        {insp.length ? (
          <section className="card lista" style={{ marginTop: 14 }}>
            {insp.map((y) => {
              const [cls, l] = estadoInsp(y);
              return (
                <button key={y.id} className="arow" onClick={() => nav.push("/actas/programa/ficha/" + y.id)}>
                  <span className="tx"><b>{y.area}</b>
                    <span className="sub">{y.real ? `Realizada el ${D.fLocal(y.real)} · ${plural(y.hall || 0, "hallazgo", "hallazgos")}` : `${D.fLocal(y.prog)} · ${D.fDias(D.dias(y.prog)).txt}`}</span>
                  </span>
                  <span className={"tag " + cls}>{l}</span>
                </button>
              );
            })}
          </section>
        ) : <p className="vacio-txt">{all.length ? "Ninguna coincide con el filtro." : "Programa tu primera autoinspección."}</p>}
      </main>
      {i && r.modo === "ficha" && <FichaInsp i={i} actas={byDg("actas").filter((a) => a.inspeccionId === i.id).map(normalizar).sort(porFecha)} borrar={borrar} onClose={() => nav.back("/actas/programa")} />}
    </>
  );
}

function FichaInsp({ i, actas, borrar, onClose }) {
  const [cls, l] = estadoInsp(i);
  const abierta = actas.find((a) => !a.completada);
  return (
    <Hoja onClose={onClose} titulo={i.area}>
      <div className="fhead"><span className={"tag " + cls}>{l}</span></div>
      <h4>{i.area}</h4>
      <dl className="kv">
        <dt>Programada</dt><dd>{D.fLocal(i.prog)}</dd>
        {i.real && <><dt>Realizada</dt><dd>{D.fLocal(i.real)}</dd><dt>Hallazgos abiertos</dt><dd>{i.hall || 0}</dd></>}
      </dl>
      {i.real && i.result && <><h5 className="sub-t">Resultado</h5><p className="texto">{i.result}</p></>}
      <h5 className="sub-t">Actas vinculadas · {actas.length}</h5>
      {actas.length ? actas.map((a) => (
        <button key={a.id} className="file" onClick={() => nav.replace("/acta/" + a.id)}>
          <Ico n="clipboard" s={18} /><span>Acta N.° {a.numActa || "—"} · {D.fLocal(a.fecha)}</span><small>{a.completada ? "completa" : pct(D.hallazgos(a).evaluados, D.hallazgos(a).total)}</small>
        </button>
      )) : <p className="nota">Sin actas vinculadas.</p>}
      {!i.real && (
        <>
          <button className="btn pri" onClick={() => (abierta ? (nav.replace("/acta/" + abierta.id), nav.push(urlItem(abierta.id, dondeQuedo(abierta)))) : nav.replace("/actas/nueva/" + i.id))}>
            <Ico n="clipboard" />{abierta ? "Seguir acta" : "Iniciar acta"}
          </button>
          <button className="btn ghost" onClick={() => nav.push("/actas/programa/resultado/" + i.id)}><Ico n="check" />Registrar resultado</button>
        </>
      )}
      <div className="dos acciones">
        <button className="btn ghost" onClick={() => nav.push("/actas/programa/editar/" + i.id)}><Ico n="edit" />Editar</button>
        <button className="btn ghost peligro" onClick={() => { nav.back("/actas/programa"); borrar("inspecciones", i, "Autoinspección eliminada"); }}><Ico n="trash" />Eliminar</button>
      </div>
    </Hoja>
  );
}

function FormInsp({ dg, i, guardar }) {
  const { t, inp } = useForm(() => ({ area: "Almacén general", prog: D.isoDesdeHoy(30), ...(i || {}) }));
  const enviar = (e) => {
    e.preventDefault();
    guardar("inspecciones", {
      ...(i || {}), id: i ? i.id : D.nextId(), e: dg.id, area: t("area") || "Almacén general", prog: t("prog") || D.isoHoy(),
      real: i ? i.real : null, result: i ? i.result : "", hall: i ? i.hall : 0,
    });
    avisar(i ? "Autoinspección actualizada" : "Autoinspección programada");
    nav.back("/actas/programa");
  };
  return (
    <div className="pantalla">
      <Cabecera titulo={i ? "Editar autoinspección" : "Programar autoinspección"} sub={dg.nombre} volver="Programa" fallback="/actas/programa" />
      <form className="form pad" onSubmit={enviar} noValidate>
        {inp("area", "Área a inspeccionar")}
        {inp("prog", "Fecha programada", { type: "date" })}
        <button className="btn pri" type="submit">Guardar</button>
      </form>
    </div>
  );
}

function FormResultado({ dg, i, guardar }) {
  const { f, t, inp } = useForm(() => ({ real: D.isoHoy(), hall: "0", result: "" }));
  const enviar = (e) => {
    e.preventDefault();
    guardar("inspecciones", { ...i, real: t("real") || D.isoHoy(), hall: Math.max(0, Math.round(num(f.hall))), result: t("result") });
    avisar("Resultado registrado", { label: "Deshacer", fn: () => guardar("inspecciones", i) });
    nav.back("/actas/programa");
  };
  return (
    <div className="pantalla">
      <Cabecera titulo="Registrar resultado" sub={i.area + " · programada el " + D.fLocal(i.prog)} volver="Programa" fallback="/actas/programa" />
      <form className="form pad" onSubmit={enviar} noValidate>
        {inp("real", "Fecha de realización", { type: "date" })}
        {inp("hall", "Hallazgos abiertos", { type: "number", mono: true, attrs: { min: 0, inputMode: "numeric" } })}
        {inp("result", "Resultado / observaciones", { area: true, ph: "Resumen de la inspección…" })}
        <button className="btn pri" type="submit"><Ico n="check" />Registrar</button>
        <p className="nota">Si la hiciste con un acta en el teléfono, regístrala desde «Cierre y resultado» del acta: toma los hallazgos solos.</p>
      </form>
    </div>
  );
}

/* =============================== Información del almacén (vInformacionAlmacen de la web) =============================== */
const CAMPOS_DG = ["nombre", "nombreComercial", "ruc", "dt", "registroDigemid", "fechaInicio", "actividad", "horario", "representantes", "gruposProducto",
  "direccion", "direccionAlmacen", "areaAlmacen", "tipoCuarentena", "tipoAlmacenamiento"];

function InfoAlmacen({ dg, guardar }) {
  const { f, t, inp, sel, falla } = useForm(() => Object.fromEntries(CAMPOS_DG.map((k) => [k, k === "tipoAlmacenamiento" ? (dg[k] === "Tercerizado" ? "Tercerizado" : "Propio") : dg[k] ?? ""])));
  const enviar = (e) => {
    e.preventDefault();
    const razon = t("nombre"), ruc = t("ruc");
    if (!razon) return falla("nombre", "Ingresa la razón social.");
    if (ruc && !/^\d{11}$/.test(ruc)) return falla("ruc", "Ingresa un RUC de 11 dígitos.");
    const o = Object.fromEntries(CAMPOS_DG.map((k) => [k, t(k)]));
    o.areaAlmacen = f.areaAlmacen;
    guardar("droguerias", { ...dg, ...o, init: razon.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase() });
    avisar("Información del almacén guardada");
    nav.back("/mas");
  };
  return (
    <div className="pantalla">
      <Cabecera titulo="Información del almacén" sub="Ficha de la droguería · se usa en actas y formatos" volver="Más" fallback="/mas" />
      <form className="form pad" onSubmit={enviar} noValidate>
        <h2 className="sec-t">Empresa</h2>
        {inp("nombre", "Razón social")}
        {inp("nombreComercial", "Nombre comercial")}
        <div className="dos">{inp("ruc", "RUC", { mono: true, attrs: { inputMode: "numeric", maxLength: 11 } })}{inp("dt", "Director técnico")}</div>
        <h2 className="sec-t">Registro DIGEMID</h2>
        <div className="dos">{inp("registroDigemid", "N° de registro", { mono: true })}{inp("fechaInicio", "Fecha de inicio", { type: "date" })}</div>
        {inp("actividad", "Actividad")}
        {inp("horario", "Horario de funcionamiento")}
        {inp("representantes", "Representantes legales (uno por línea)", { area: true })}
        {inp("gruposProducto", "Grupos de producto (uno por línea)", { area: true })}
        <h2 className="sec-t">Almacén</h2>
        {inp("direccion", "Dirección")}
        {inp("direccionAlmacen", "Dirección del almacén")}
        <div className="dos">{inp("areaAlmacen", "Área declarada (m²)", { type: "number", mono: true, attrs: { min: 0, step: "0.01", inputMode: "decimal" } })}{sel("tipoAlmacenamiento", "Almacenamiento", ["Propio", "Tercerizado"])}</div>
        {inp("tipoCuarentena", "Tipo de cuarentena")}
        <button className="btn pri" type="submit"><Ico n="check" />Guardar información</button>
      </form>
    </div>
  );
}

/* =============================== Hojas =============================== */
function Hoja({ onClose, titulo, children }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="hoja">
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="grab" />
        {children}
      </div>
    </div>
  );
}

function HojaDroguerias({ data, dg, setDg, alertas }) {
  const [oscuro, setOscuro] = useState(esOscuro);
  const salir = () => Promise.resolve().then(() => Cloud && Cloud.api().signOut(Cloud.getAuth())).finally(() => location.reload());
  return (
    <Hoja onClose={() => nav.back("/")} titulo="Droguerías">
      <h3 className="sheet-t">Droguerías</h3>
      <div className="dglist">
        {data.droguerias.map((e) => {
          const n = alertas.filter((x) => x.dg.id === e.id).length;
          return (
            <button key={e.id} className={"dgrow" + (e.id === dg.id ? " on" : "")} onClick={() => { setDg(e.id); nav.back("/"); }}>
              <span className="ini">{(e.init || e.nombre || "?").slice(0, 3)}</span>
              <span className="tx"><b>{e.nombre}</b><small className="mono">{e.ruc ? "RUC " + e.ruc : "Sin RUC"}</small></span>
              {n > 0 && <span className="tag pronto" title="Alertas en 30 días">{n}</span>}
              {e.id === dg.id && <Ico n="check" />}
            </button>
          );
        })}
      </div>
      <div className="sheet-acc">
        <AvisosFila />
        <button onClick={() => { cambiarTema(); setOscuro(esOscuro()); }}><Ico n={oscuro ? "sun" : "moon"} />{oscuro ? "Tema claro" : "Tema oscuro"}</button>
        <a href={WEB_URL} target="_blank" rel="noopener noreferrer"><Ico n="dashboard" />Abrir la versión web</a>
        <button className="peligro" onClick={salir}><Ico n="logout" />Cerrar sesión</button>
      </div>
    </Hoja>
  );
}

/* Avisos push en este teléfono (js/avisos.js, como en LogisticS): el Worker manda a las 8:00 lo que
   vence en 7 días o vence hoy, de todas las droguerías. Activar = el aviso de prueba llegó. */
function AvisosFila() {
  const [estado, setEstado] = useState(() => (!Cloud ? "demo" : Avisos.soportado() ? "" : "no-soporta"));
  useEffect(() => { if (estado === "") Avisos.activo().then((a) => setEstado(a ? "activo" : "apagado")); }, []);
  const activar = () => {
    setEstado("activando");
    Avisos.activar()
      .then(() => { setEstado("activo"); avisar("Avisos activados en este teléfono"); })
      .catch((err) => { setEstado("apagado"); avisar(err?.message || String(err)); });
  };
  if (estado === "demo") return <p className="nota">Los avisos push necesitan la sesión de BPA Plus (no hay en el modo demo).</p>;
  if (estado === "no-soporta") return <p className="nota">Este navegador no recibe avisos push. En el iPhone, agrega BPA Plus a la pantalla de inicio y actívalos desde ahí.</p>;
  return (
    <button onClick={activar} disabled={estado !== "apagado"}>
      <Ico n="bell" />{estado === "activo" ? "Avisos activados en este teléfono" : estado === "activando" ? "Activando avisos…" : "Activar avisos en este teléfono"}
    </button>
  );
}

function HojaAlertas({ dg, setDg, alertas }) {
  const abrir = (it) => {
    if (it.dg.id !== dg.id) setDg(it.dg.id);
    if (it.kind === "doc") nav.replace("/documentos/ficha/" + it.obj.id);
    else if (it.kind === "cal" || it.kind === "sem") nav.replace("/calendario");
    else nav.back("/");
  };
  return (
    <Hoja onClose={() => nav.back("/")} titulo="Alertas">
      <h3 className="sheet-t">Alertas · todas las droguerías</h3>
      {alertas.length ? (
        <div className="alist">
          {alertas.map((it, k) => {
            const f = D.fDias(it.dias);
            return (
              <button key={k} className="alrow" onClick={() => abrir(it)}>
                <span className="tx"><small className="mono">{it.dg.nombre}</small><b>{it.titulo}</b><small>{KIND_LABEL[it.kind]}</small></span>
                <span className={"tag " + DIAS_CLS[f.cls]}>{f.txt}</span>
              </button>
            );
          })}
        </div>
      ) : <p className="vacio-txt">Nada vence en los próximos 30 días en ninguna droguería.</p>}
    </Hoja>
  );
}

/* =============================== Acceso =============================== */
function Login() {
  const mensaje = Cloud.authMessage;
  const [email, setEmail] = useState(""), [clave, setClave] = useState("");
  const [msg, setMsg] = useState(""), [ok, setOk] = useState(false), [ocupado, setOcupado] = useState(false);
  const entrar = (e) => {
    e.preventDefault(); setMsg(""); setOk(false); setOcupado(true);
    Cloud.api().signInWithEmailAndPassword(Cloud.getAuth(), email.trim(), clave).catch((err) => { setMsg(mensaje(err)); setOcupado(false); });
  };
  const olvido = () => {
    if (!email.trim()) { setOk(false); setMsg("Escribe primero tu correo."); return; }
    setOcupado(true);
    Cloud.api().sendPasswordResetEmail(Cloud.getAuth(), email.trim())
      .then(() => { setOk(true); setMsg("Te enviamos un enlace para restablecerla."); })
      .catch((err) => { setOk(false); setMsg(mensaje(err)); })
      .finally(() => setOcupado(false));
  };
  return (
    <div className="acceso">
      <form className="acceso-card" onSubmit={entrar}>
        <span className="logo grande"><Logo s={40} /></span>
        <h1>BPA Plus</h1>
        <p className="lead">El acta y los documentos BPA de tus droguerías, en el teléfono.</p>
        <label>Correo electrónico<input className="inp" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Contraseña<input className="inp" type="password" autoComplete="current-password" required minLength={6} value={clave} onChange={(e) => setClave(e.target.value)} /></label>
        {msg && <div className={"acceso-msg" + (ok ? " ok" : "")} role="alert">{msg}</div>}
        <button className="btn pri" disabled={ocupado}>Iniciar sesión</button>
        <button type="button" className="link" onClick={olvido} disabled={ocupado}>Olvidé mi contraseña</button>
        <p className="nota">Es la misma cuenta de BPA Plus en la web.</p>
      </form>
    </div>
  );
}

/* =============================== Estados =============================== */
const Cargando = () => (
  <div className="splash"><span className="logo grande"><Logo s={40} /></span><p>Cargando…</p></div>
);

function Aviso({ titulo, texto, web, volver }) {
  return (
    <div className="splash">
      <span className="logo grande"><Logo s={40} /></span>
      <h2>{titulo}</h2>
      <p>{texto}</p>
      {web && <a className="btn pri" href={WEB_URL} target="_blank" rel="noopener noreferrer">Abrir la versión web</a>}
      {volver ? <button className="btn ghost" onClick={() => nav.replace("/")}>Ir al panorama</button>
        : <button className="btn ghost" onClick={() => location.reload()}>Reintentar</button>}
    </div>
  );
}

function Toasts() {
  const [t, setT] = useState(null);
  useEffect(() => {
    let timer;
    avisar = (msg, accion) => {
      clearTimeout(timer);
      setT({ msg, accion, k: Date.now() });
      timer = setTimeout(() => setT(null), accion ? 6000 : 3500);
    };
    return () => clearTimeout(timer);
  }, []);
  if (!t) return null;
  return (
    <div className="toast" role="status" key={t.k}>
      <span>{t.msg}</span>
      {t.accion && <button onClick={() => { t.accion.fn(); setT(null); }}>{t.accion.label}</button>}
    </div>
  );
}
