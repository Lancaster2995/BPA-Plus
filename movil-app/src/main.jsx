import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { nucleoListo } from "./legacy.js";
import "./app.css";

// Las reglas las calcula el núcleo en Rust: sin él no se pinta la app.
const raiz = createRoot(document.getElementById("root"));
nucleoListo.then((ok) => raiz.render(ok
  ? <React.StrictMode><App /></React.StrictMode>
  : <p style={{ padding: 24 }}>{window.BPAPLUS.nucleo.SIN_NUCLEO}</p>));
