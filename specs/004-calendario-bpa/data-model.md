# Data Model: Calendario BPA

## Actividad (`calendario`)

| Campo | Tipo | Notas |
|---|---|---|
| id | string | id de la app (`uid()`) |
| e | string | droguería |
| nombre | string | «Inspección al personal» |
| frec | `diaria` \| `semanal` \| `mensual` \| `meses` \| `cadaN` \| `evento` | |
| dia | number? | semanal: 1=lunes…7; mensual: día del mes (0 = último día hábil) |
| meses | number[]? | `meses`: 1–12 (trimestral `[3,6,9,12]`, semestral `[6,12]`, mapeo `[2,8]`) |
| cada | `{ n, unidad: 'mes' \| 'anio' }`? | `cadaN`: se cuenta desde la última marca hecha, o desde `inicio` |
| inicio | `AAAA-MM-DD` | desde cuándo cuenta |
| responsable | string | «Director técnico», «Asistente de almacén»… |
| poe | string | «POE-DTE-004» |
| registro | string | «REG-020» (también enlaza con el programa) |
| filaPrograma | string? | texto de la fila en el programa DOCX, si difiere del nombre |
| modulo | `capacitaciones` \| `inspecciones`? | marca automática (research §6) |
| avisa | boolean | por defecto true salvo `evento` |
| nota | string? | |

Validación: `nombre` obligatorio; `meses` con al menos un mes si `frec = meses`; `cada.n ≥ 1`.

## Marca (`calendarioMarcas`)

| Campo | Tipo | Notas |
|---|---|---|
| id | string | `actividadId@AAAA-MM-DD` (fecha original de la ocurrencia) |
| e | string | droguería |
| act | string | id de la actividad |
| estado | `hecha` \| `reprog` | |
| fecha | `AAAA-MM-DD` | hecha: el día que se hizo; reprog: la fecha nueva |
| por | string | correo de quien marcó |
| en | number | timestamp |

Deshacer = borrar la marca.

## Ocurrencia (calculada, no se guarda)

`{ act, fechaOriginal, fecha (reprog o original), estado: 'pendiente' | 'hecha' | 'reprog' | 'vencida', marca? }`

- `vencida` = pendiente con fecha < hoy. En el grupo Vencido solo aparece la **última** ocurrencia vencida de cada actividad (caso borde de la spec).
- Diarias y semanales no generan una ocurrencia por día en las vistas de mes: se muestran como lista fija de «Todos los días» y «Esta semana».

## Ítems de aviso nuevos (ver contracts/avisos.md)

- `cal`: id `cal:<actId>@<fechaOriginal>`, fecha = fecha vigente.
- `sem`: id `sem:<e>@<lunes>`, fecha = lunes, `solo0: true`.
