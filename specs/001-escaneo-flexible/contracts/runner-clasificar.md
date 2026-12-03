# Contrato: runner local — clasificación

Mismo servidor que «Crear diapositiva» (`http://127.0.0.1:8787`), mismos orígenes permitidos y
cabeceras CORS. Cualquier otro origen recibe 403.

## GET /salud

Respuesta 200: `{ "ok": true }`. Solo dice que el runner está abierto.

## POST /clasificar

Pedido (JSON, máx. 15 documentos):

```json
{
  "drogueria": "Droguería X",
  "criterios": ["POEs", "Formatos", "Instructivos", "Registros", "Manuales"],
  "siglas": { "POE": { "s": "POE", "k": "tipo" }, "ALM": { "s": "Almacén", "k": "area" } },
  "docs": [
    { "i": 0, "archivo": "pg alm 02 programa de limpieza.pdf", "carpeta": "Programas", "texto": "…hasta 1.200 caracteres…" }
  ]
}
```

Respuesta 200:

```json
{
  "docs": [
    { "i": 0, "codigo": "PG-ALM-002", "nombre": "Programa de limpieza", "tipo": "Programa",
      "categoria": "Programas", "sigla": "PG", "area": "Almacén", "version": 1, "duda": "" }
  ]
}
```

- `codigo`: tal como está escrito, o `""` si no aparece. `categoria`: uno de `criterios` o uno
  nuevo en plural. `tipo`: singular de la categoría. `sigla`: sigla de tipo sugerida (para un
  código asignado). `duda`: vacía si está seguro.
- Errores: 400 pedido inválido; 503 `claude` sin sesión o no instalado (mensaje con qué hacer);
  504 pasó el tope de 120 s. El cliente trata cualquier error como «sin Claude» para esa tanda.
