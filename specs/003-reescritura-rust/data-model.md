# Data Model: núcleo de dominio

No hay datos nuevos ni migración: Rust lee y devuelve los mismos registros de Firestore
(`users/{uid}/{store}`). Cada tipo en Rust tiene los campos que usa y guarda el resto en
`extra: serde_json::Map` para devolverlos intactos (FR-003).

| Entidad (store) | Campos que lee Rust | Derivado (nunca se guarda) |
|---|---|---|
| Documento (`documentos`) | `rev` (próxima revisión) y los del código | estado vigente / por vencer / vencido (`edoc`) |
| Capacitación (`capacitaciones`) | `fecha`, `est` | estado pendiente / realizada / vencida (`ecap`) |
| Inspección (`inspecciones`) | los que lee `queHacer` (se fijan al grabar los casos) | lo que toca hacer (`queHacer`) |
| Acta (`actas`) | los que leen `hallazgos` y `leerActa` (se fijan al grabar los casos) | hallazgos por severidad (`hallazgos`) |
| Retiro (`retiros`) | destinatarios con `entregada`, `stock`, `tipo` (`almacen` o cliente); `distribuida` | recuperado, consumido, distribuido, en almacén, numeración de cartas y órdenes |
| Droguería (`droguerias`) | criterios de clasificación y siglas (se fijan al grabar los casos) | clasificación de documentos, siglas para códigos |

Reglas que ya existen en el JS y Rust debe repetir igual (se fijan con los casos grabados):

- `edoc`: vencido si faltan menos de 0 días para `rev`; por vencer dentro de `VENTANA_POR_VENCER`; si no, vigente.
- `ecap`: realizada si `est` lo dice; si no, vencida cuando la fecha pasó, pendiente si no.
- Retiro: consumida = máx(0, entregada − stock); recuperado = suma de stock; distribuida = `distribuida` si se cargó, si no la mayor entregada; en almacén = suma de stock de destinatarios `almacen`.
- Códigos con una sola letra inicial válidos si le sigue otra sigla (`F-ALM-002`).
- `POE ALM N°001 REVISION 07` → código `POE-ALM-001`, revisión `07`.
- El archivo del sub-programa que lee `leerActa` debe aceptar los formatos que generó la versión
  actual (FR-007).
