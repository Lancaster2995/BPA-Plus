# Quickstart: probar el lector

## Núcleo
```
cargo test --manifest-path rust/Cargo.toml
rust\compilar.cmd
cd ../bpa-plus-test && node regression.js      # imprime OK (constitución VI)
```

## Web (1920 px y 375 px), con la cuenta y archivos reales en Drive
1. Documentos → un POE .docx: abre en el lector, no en Drive. Recorrer todo con → y con clic en
   los bordes: el texto completo aparece una vez, sin cortes ni repeticiones (SC-005).
2. «Aa»: subir letra dos pasos y pasar a oscuro: el párrafo sigue en pantalla (SC-003).
3. Buscar «recepcion»: encuentra «recepción», resalta y salta. Marcador con nota; cerrar y abrir.
4. Un PDF, un PDF escaneado (aviso sin texto), un Excel (hojas en el índice, filas completas) y un
   PowerPoint de capacitación (láminas en orden, texto en su lugar).
5. Cerrar al 40 % → abrir el mismo archivo en el celular: mismo párrafo (SC-004).
6. Subir una versión nueva del POE: abre desde el principio.
7. Sin red (DevTools → Offline): el POE ya abierto se lee; uno nunca abierto pide conexión.

## Móvil (`movil-app`, teléfono real y 375 px)
8. Ficha de documento → archivo: abre el lector; deslizar con el dedo; atrás del teléfono lo cierra.
9. Primera apertura: la ventana de permiso de Google Drive aparece y funciona en la PWA instalada
   (Android y iPhone) — riesgo R6 de research.md.

## Tiempos (SC-001, SC-002)
POE de 20 páginas: primera página < 2 s con red, < 1 s desde la copia; pasar página < 100 ms
(Performance de DevTools).
