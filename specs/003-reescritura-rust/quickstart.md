# Quickstart: comprobar el núcleo en Rust

## Requisitos (aprobados por el usuario el 2026-12-03)

```powershell
rustup target add wasm32-unknown-unknown
```

## Compilar

```powershell
& rust\compilar.cmd     # deja js/rust/bpa_nucleo.wasm
```

## Comprobar

| Paso | Comando / acción | Resultado esperado |
|---|---|---|
| Casos grabados | `node rust/grabar-casos.mjs [--respaldo <archivo>]` y `cargo test --manifest-path rust/Cargo.toml` | todos pasan |
| Puente | `node rust/probar-puente.mjs` (domain.js → nucleo.js → .wasm con los mismos casos) | imprime `OK` |
| Regresión | `cd ../bpa-plus-test` y `timeout 240 node regression.js` | imprime `OK` |
| Paridad real | exportar respaldo de la cuenta → correr la comparación de la fase 7 | 0 diferencias |
| Web | servidor `web` de `.claude/launch.json`; recorrer las 7 secciones con clics a 1920 y 375 px | mismos estados, cifras y PDF que hoy |
| Móvil | servidor `movil-demo`; recorrer las mismas secciones a 375 px | igual que la web |
| Sin conexión | cargar, cortar la red, recargar | abre y muestra estados |
| Sin wasm | renombrar `js/rust/bpa_nucleo.wasm` y recargar | la app funciona con el JS (aviso en consola) |
