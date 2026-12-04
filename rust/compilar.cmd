@echo off
rem Compila el núcleo y lo copia a js\rust\ (Hosting sirve los archivos tal cual, no compila).
rem Antes: node rust\grabar-casos.mjs  y  cargo test --manifest-path rust\Cargo.toml
cd /d "%~dp0"
cargo build --target wasm32-unknown-unknown --release || exit /b 1
if not exist ..\js\rust mkdir ..\js\rust
copy /y target\wasm32-unknown-unknown\release\bpa_nucleo.wasm ..\js\rust\bpa_nucleo.wasm >nul
echo listo: js\rust\bpa_nucleo.wasm
