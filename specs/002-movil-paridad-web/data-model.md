# Data model

Sin cambios de esquema: el móvil escribe los mismos documentos que la web.

- `retiros`: ver `form()` en `js/retiro.js` (producto, codigo, lote, presentacion, venc, rs, factura,
  facturaFecha, distribuida, fabricante, cartaFabNum, cartaFabFecha, fabFirmante, fabCargo, motivo,
  dests[], repLegal, comunicacion, fSolicitud, fIngreso, fIngresoUlt, fDestruccion, digemidFecha,
  costoComercial, costoProceso, vencidas, conclusiones, fCierre, simulacro, archivos[], manual).
  Validación: producto, lote y al menos un destinatario con nombre.
- `dests[]`: tipo (almacen|cliente), nombre, ruc, direccion, firmante, cargo, guia, entregada, stock, fechaCarta, fechaResp.
- `capacitaciones`: tema (obligatorio), area, frec, fecha, est (pendiente|realizada), capacitados[{nombre, cargo, nota 0–20}], materiales, datosFormato.
- `inspecciones`: area, prog, real (fecha o null), result, hall.
- `droguerias`: nombre (obligatorio), nombreComercial, ruc (11 dígitos o vacío), dt, registroDigemid, fechaInicio,
  actividad, horario, representantes, gruposProducto, direccion, direccionAlmacen, areaAlmacen,
  tipoCuarentena, tipoAlmacenamiento (Propio|Tercerizado), init.
