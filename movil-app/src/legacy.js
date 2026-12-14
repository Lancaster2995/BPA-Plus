// Los scripts clásicos de la web (window.BPAPLUS.*), en el orden de ../index.html.
// Se importan tal cual: las reglas y el acceso a Firebase son los mismos; el móvil
// solo dibuja otra interfaz encima. Firebase llega por CDN desde cloud.js (sin paquete npm).
import "../../js/config.js";
import "../../js/cloud.js";
import "../../js/domain.js";
import "../../js/nucleo.js"; // núcleo en Rust: calcula las reglas de domain.js, retiro.js y actas
import urlNucleo from "../../js/rust/bpa_nucleo.wasm?url";
import "../../js/ui.js";
import "../../js/db.js";
import "../../js/alerts.js";
import "../../js/avisos.js";
import "../../js/actas.js"; // membrete de los documentos del retiro
import "../../js/calendario.js"; // fechas del calendario: las mismas reglas y avisos que la web
import "../../js/retiro.js"; // simulacros de retiro: las mismas cifras y documentos que la web
import "../../js/lector.js"; // lector de documentos (spec 005): el mismo de la web
import "../../lector.css";

const B = window.BPAPLUS;
export const nucleoListo = B.nucleo.cargar(urlNucleo); // main.jsx espera a esto antes de pintar
// Modo demo (npm run demo): sin Firebase, como la web abierta sin cloud.js. db.js cae solo en
// IndexedDB con los datos de ejemplo de ITC. Sirve para probarla sin una cuenta real.
if (import.meta.env.VITE_DEMO === "1") delete B.cloud;
export const D = B.domain;
export const Cloud = B.cloud;
export const DB = B.db;
export const UI = B.ui;
export const Alerts = B.alerts;
export const Avisos = B.avisos;
export const R = B.retiro;
export const Cal = B.calendario;
export const Lector = B.lector;
// drive.js (descarga con la sesión de Google) solo se carga al abrir el primer archivo.
B.lector.cargarDrive = () => import("../../js/drive.js");
