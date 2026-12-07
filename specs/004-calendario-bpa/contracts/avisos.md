# Contrato: ítems de calendario en `POST /avisos/sync`

La forma de la lista no cambia: `{ items: [{ id, kind, fecha, titulo, dg }] }`. Se agregan:

| kind | id | fecha | titulo | extra |
|---|---|---|---|---|
| `cal` | `cal:<actId>@<fechaOriginal>` | fecha vigente (reprogramada o la original) | `<nombre> · <registro>` | — |
| `sem` | `sem:<droguería>@<lunes>` | lunes `AAAA-MM-DD` | `Esta semana: N tareas diarias y semanales` | `solo0: true` |

Worker (`worker/avisos.js`):
- `KINDS` = `['doc','cap','insp','cal','sem']`.
- `pendientesDeHoy`: si `it.solo0`, solo el hito `'0'` (nada a 7 días).
- `resumenPush`: `url` = `'#/calendario'` si todos los ítems del día son `cal`/`sem`; si no, `'#/alertas'`.
- `llave` no cambia: reprogramar cambia `fecha` y arma el aviso de nuevo.

Casos en `test-avisos.mjs`: `sem` no avisa a 7 días; `cal` sí; url según tipos; ítem marcado hecho deja de llegar (la app ya no lo manda).
