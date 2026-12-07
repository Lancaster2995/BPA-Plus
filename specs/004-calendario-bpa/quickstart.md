# Quickstart: probar el Calendario de punta a punta

1. `cd ../bpa-plus-test && timeout 240 node regression.js` → `OK`.
2. `node worker/test-avisos.mjs` y `cd movil-app && npm run check`.
3. Web local (`bpa-plus` en `.claude/launch.json`), sesión del usuario, Open Medic:
   - Calendario a 1920 px y a 375 px: Vencido · Hoy · Esta semana · Este mes · Próximos meses; nada cortado.
   - Marcar hecha «Inspección al personal · dic 2026» con clic → sale de pendientes; aparece la de enero 2027. Deshacer → vuelve.
   - Reprogramar el inventario anual → se ve en la fecha nueva con «R».
   - Descargar REG-028 2027 → P en los meses de la fumigación; el resto del DOCX idéntico.
4. Avisos: en la PC del usuario, Calendario › «Activar avisos en este equipo» → llega la prueba. Repetir en su teléfono (app móvil). Al día siguiente 08:00 llega el resumen; tocarlo abre Calendario.
5. Publicar al cerrar la ronda: Hosting + `wrangler deploy` del Worker.
