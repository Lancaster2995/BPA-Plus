# Research: núcleo de dominio en Rust

## R1. Cómo llega Rust al navegador sin bundler

- **Decision** (revisada al implementar, 2026-12-03): sin wasm-bindgen. El crate exporta cuatro
  funciones `extern "C"` (`alloc`, `llamar`, `salida_ptr`, `salida_len`) y `js/nucleo.js`, un script
  clásico de 70 líneas, escribe el pedido JSON en la memoria del módulo y lee la respuesta. El
  `.wasm` se versiona en `js/rust/bpa_nucleo.wasm`; se compila con `rust/compilar.cmd`.
- **Rationale**: la interfaz entre JS y Rust es una sola función de texto a texto, para lo que
  wasm-bindgen sobra. Además su CLI no se pudo instalar en este equipo (falló la compilación con
  la toolchain GNU y la copia del binario oficial a `~/.cargo/bin` quedó bloqueada). Sin él no hay
  herramienta extra ni versión que mantener a la par: basta `rustup target add wasm32-unknown-unknown`.
- **Alternatives considered**: *wasm-bindgen + CLI* (plan original; descartado por lo de arriba).
  *wasm-pack* y *Trunk* (envoltorios sobre lo mismo).

## R2. Firebase desde Rust

- **Decision**: no. Firestore sigue en `js/cloud.js`.
- **Rationale**: no hay SDK oficial de Firebase para Rust en el navegador; hablar con Firestore a
  mano pierde la caché sin conexión (FR-004).
- **Alternatives considered**: REST de Firestore desde Rust (sin caché offline); crates de
  servidor por gRPC (no corren en wasm).

## R3. Cómo pasar datos entre JS y Rust

- **Decision**: texto JSON (`JSON.stringify` → `serde_json` → `JSON.parse`), envuelto en
  `js/nucleo.js` para que las firmas JS no cambien.
- **Rationale**: los registros ya son objetos JSON de Firestore; los campos desconocidos se
  conservan con `serde_json::Value` (FR-003). Única dependencia: `serde_json` (versión exacta).
  `js/nucleo.js` no manda a Rust lo que JSON cambiaría (fechas como objeto, NaN, funciones):
  en esos casos la función usa su versión JS. Números no finitos vuelven como `{"$js":"NaN"}`.
- **Alternatives considered**: `serde-wasm-bindgen` (requiere wasm-bindgen).

## R4. Fechas

- **Decision**: fechas como texto ISO `AAAA-MM-DD`; «hoy» lo pasa el JS (`isoHoy()`); la diferencia
  en días se calcula en Rust con aritmética de días civiles.
- **Rationale**: es lo que ya hace `domain.js` (`parseISOLocal`, `dias`); no hay zonas horarias en
  juego. Evita `chrono`.
- **Alternatives considered**: `chrono` / `time` (dependencia para una resta de días).

## R5. Cómo se comprueba que Rust hace lo mismo que el JS

- **Decision**: por cada función, grabar casos entrada → salida corriendo el JS actual en Node
  (casos a mano + todos los registros del respaldo real) en `rust/casos/`; `cargo test` los
  compara. Se usa el MCP `rust-anything` (ya instalado) para grabar y comparar (`record` / `diff` /
  `gate`); si no encaja con los scripts clásicos `window.BPAPLUS`, un script Node de 30 líneas hace
  lo mismo.
- **Rationale**: FR-011 pide comparar con los mismos datos; los casos quedan como prueba permanente.

## R6. Si el `.wasm` no carga

- **Decision**: cada función migrada hace `return N.listo ? N.edoc(...) : edocJs(...)`. El JS viejo
  se queda hasta el visto bueno final (FR-012).
- **Rationale**: un navegador viejo o un fallo de red en el primer acceso no deja la app inútil.

## R7. Qué no se migra

Impresión (`actas.js`, HTML de los diez documentos de `retiro.js`), formatos propios
(`formatos.js`, lee Excel/Word/PDF con librerías JS), Drive, Firebase, pantallas, Worker y runner.
Son E/S o HTML: Rust no aporta y el riesgo de romper la salida impresa (constitución IV) es alto.

Fuentes: [Sunsetting the rustwasm GitHub org](https://blog.rust-lang.org/inside-rust/2025/07/21/sunsetting-the-rustwasm-github-org),
[Future of Rust WASM](https://users.rust-lang.org/t/future-of-rust-wasm/133089),
[Deploying Rust and WebAssembly](https://wasm-bindgen.github.io/wasm-bindgen/reference/deployment.html),
[wasm-bindgen en Arch Linux](https://archlinux.org/packages/extra-staging/x86_64/wasm-bindgen/).
