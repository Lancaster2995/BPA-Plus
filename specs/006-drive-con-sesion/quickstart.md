# Quickstart: validar «Drive con solo la sesión de BPA Plus»

## Una sola vez (lo hace el usuario, no Claude)

1. Consola de Google → proyecto del Client ID de Sentinel → **Pantalla de consentimiento**:
   estado **In production** (R3). Si estaba en Testing, pasarla antes de conectar.
2. **Credenciales** → el Client ID de Sentinel → **Agregar clave secreta** → copiarla.
3. En una terminal, dentro de `worker/`:
   ```powershell
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   ```
   y pegar la clave cuando la pida. No se escribe en el chat ni en ningún archivo.
4. Comprobar que `http://localhost:8080` y `https://bpa-db.web.app` están en «Orígenes de
   JavaScript autorizados» del Client ID (ya deberían, porque hoy se usan).

## Local

- Worker: `npx wrangler dev` en `worker/` (puerto 8787) y `workerUrl` apuntando ahí solo en la
  prueba local.
- Web: servidor local de siempre en `:8080`; móvil en `:5194`.

## Escenarios (con clics y teclado reales, a 1920 px y a 375 px)

| # | Pasos | Resultado esperado |
|---|---|---|
| 1 | Sin conexión guardada, abrir un documento con archivo | Aviso «Drive no está conectado» + botón «Conectar Google Drive»; nada falla en silencio |
| 2 | Pulsar «Conectar Google Drive», elegir la cuenta dueña, aceptar | Ajustes muestra el correo conectado |
| 3 | Ventana de incógnito (sin Google), iniciar sesión en BPA Plus, abrir PDF, DOCX, XLSX e imagen | Todos se ven; 0 ventanas de Google |
| 4 | Incógnito: «Escanear carpeta BPA», elegir cliente | Lista de clientes y documentos, igual que hoy |
| 5 | Incógnito: subir un archivo de ~20 MB a un documento; reemplazar la versión vigente; renombrar; borrar | Cada acción termina; en el Drive dueño queda en la carpeta `BPA-Plus` |
| 6 | Incógnito: «Descargar» y «Descargar ZIP» | Archivos completos |
| 7 | Móvil (`/movil/`) a 375 px: escenarios 3 y 5 | Igual que en web |
| 8 | Pedido a `/g/drive/v3/files` sin token o con token de otra cuenta | 401 / 403; nunca el archivo |
| 9 | Ajustes → «Desconectar» y abrir un archivo | Vuelve el aviso del escenario 1 |
| 10 | Sentinel → ver la carpeta «BPA Plus» del cliente | Ve lo subido en el escenario 5 |

## Regresión

```powershell
cd ..\bpa-plus-test; node regression.js
```
Debe imprimir `OK` (principio VI). La prueba de la línea 207 (vista de Drive en `iframe`) se
actualiza a la imagen servida por el worker (R5).
