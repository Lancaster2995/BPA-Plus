# Estado del proyecto — BPA-Plus

Qué hace y cómo se usa: [README.md](README.md). Este archivo es el estado para quien
continúe el trabajo (Claude Code, Codex o quien sea).

Repo privado: https://github.com/Lancaster2995/BPA-Plus (rama `main`). GitHub Pages está
desactivado; producción se publica únicamente en https://bpa-db.web.app/ con Firebase Hosting.

El proyecto de Firebase (`bpa-db`) está en el plan **Spark** y así se queda: eso descarta
Cloud Functions y Cloud Storage, y es la razón de la forma que tiene el backend.
El harness de regresión vive **fuera** del repo, en `../bpa-plus-test/`.

**Sin PIN (25/11/2026, pedido del usuario).** Se quitó el bloqueo con PIN de la web y del móvil
(`js/lock.js` borrado): basta la sesión de la cuenta, que Firebase recuerda en el equipo. Lo que
abajo habla del PIN es historia. Los códigos aceptan una sola letra inicial si le sigue otra sigla
(`F-ALM-002`, sigla `F` = Formato) en `isStandardCode` de `js/drive.js`.

---


## Drive con solo la sesión de BPA Plus (2026-12-17, spec 006)

En una PC o un teléfono nuevo había que escribir el correo de Google para ver los archivos: el
permiso de Drive vivía en cada navegador y duraba una hora. Ahora el worker guarda una vez el
permiso de la cuenta dueña (code model de GIS, Client ID de Sentinel + `GOOGLE_CLIENT_SECRET`) y
reenvía a Google todo lo de `drive.js` por `/g/` (`worker/drive.js`). El cliente cambió en un solo
punto, `driveFetch`; `ensureAuth` y el token en `localStorage` se fueron. Las imágenes ya no usan
el `iframe` de `drive.google.com` (pedía la sesión de Google): se bajan por el worker. Prueba sin
red del worker: `node worker/test-drive.mjs`.

## Verificación

```bash
cd ../bpa-plus-test && node regression.js
```

Una sola corrida: arranque, PIN, las cuatro vistas, CRUD de droguería, comportamiento de
los diálogos, cronograma XLSX con meses fusionados y dedupe, y separación
plantilla/registro en la biblioteca. Sin frameworks; imprime `OK: …` o revienta.

Ojo: después del `OK` el proceso **no termina solo** (algún timer de la app sigue vivo en
jsdom). No está colgado; `node regression.js | tail` espera para siempre. Correrlo sin pipe
o con `timeout 240 node regression.js` (sale con 124 después de haber impreso el `OK`).

**Si falla una vez, es un fallo de verdad.** El harness espera con `sleep` fijos, y el del
panel de evaluación (250 ms) perdía la carrera con la máquina cargada: fallaba 6 de 6 y
pasaba con 3000 ms. El 31/08 ese punto pasó a `hasta(cond)`, que espera a que la condición
se cumpla en vez de adivinar cuánto tarda. Los otros 30 `sleep` siguen ahí: si alguno
empieza a fallar de a ratos, es el mismo problema y se arregla igual.

Lo que el harness **no** puede ver: es jsdom con `fake-indexeddb`, así que no hay Firestore
ni red. Todo lo que dependa de la nube se prueba sustituyendo `BPAPLUS.cloud`, o se
comprueba leyendo el fuente (hay una aserción así, y dice por qué).

---

## Los tres problemas reportados en Chrome el 2026-08-04

El antiguo `../RESUME.md` los describía como abiertos. Contrastados con el código el
**2026-08-21**:

1. **No se podía eliminar una droguería.** La causa que se sospechaba —el diálogo de
   Editar seguía en el DOM ~200 ms mientras se abría el de confirmar— **ya no existe**:
   `dialog().close()` en [js/ui.js](js/ui.js) quita los nodos de forma síncrona; el
   `setTimeout(…, 220)` sólo quedó en `panel()` y `actionsheet()`, que no participan en
   este flujo. El harness lo cubre («solo un diálogo al confirmar» + la droguería
   desaparece).
2. **No se podía editar.** Nunca se reprodujo, y era la misma causa raíz. Cubierto por el
   harness.
3. **Importar cronograma desde Drive.** **Construido**: `analizarCronograma` /
   `analizarFilasCronograma` en [js/drive.js](js/drive.js), con su panel de revisión,
   encabezados flexibles (tema/curso, frecuencia/periodicidad, área/unidad), meses en
   celdas fusionadas y dedupe al reimportar.

También estaba pendiente el escaneo de Drive que sólo reconocía archivos que **empezaran**
con `POE`/`REGISTRO`/…: `codigoFromName` perdió el ancla `^` y ahora acepta el código en
cualquier parte del nombre, con abreviatura de área (`POE-ALM-001`).

**2026-09-28:** no leía los nombres que pone su propio `standardName`
(`POE-ALM-001_recepcion-de-productos_V01.pdf`, `FOR-ALM-012_20260928_….xlsx`): el `\b` final
fallaba porque el `_` es carácter de palabra. Los bordes pasaron a
`(?<![A-Za-z0-9])` / `(?![A-Za-z0-9])` —solo el `_` cambia de lado—, así que
«Manual de usuario 2019.pdf» sigue sin dar código. Aserciones en el harness, incluida la
vuelta completa `codigoFromName(standardName(…))`.

---

## Arreglado el 2026-08-21 — el mismo síntoma, causa nueva

Con sesión iniciada, `DB.del`/`DB.put` no van a IndexedDB sino a **Firestore**, y una
escritura de Firestore **resuelve su promesa cuando el servidor la confirma**. Sin red la
promesa queda pendiente para siempre, aunque la caché persistente ya aplicó el cambio y lo
reenviará sola al reconectar. La app esperaba esa promesa antes de tocar su estado, así
que eliminar o guardar sin conexión **volvía a no hacer nada visible** — el síntoma
original, con otra causa, y uno que el harness jamás iba a reproducir porque ahí no hay
nube.

- [js/cloud.js](js/cloud.js): las escrituras (`put`, `del`, `clear`) se resuelven **al
  quedar encoladas**, no al confirmarlas el servidor. Un rechazo real (permisos, reglas)
  se avisa con una nota cuando llega. Es el único sitio por donde pasan todas.
- [js/app.js](js/app.js): `deleteDg` tenía un `Promise.all(...).then(...)` **sin `.catch`**,
  al revés que sus hermanos `save` y `remove`: un borrado rechazado se perdía en silencio.

Ambos con su aserción en el harness. **No está verificado en Chrome real con sesión
iniciada**: eso exige las credenciales de Firebase del usuario.

---

## Backend (2026-08-31) — `worker/`, no `functions/`

Hasta acá la app no tenía servidor propio. Ahora tiene **uno solo**, y existe por una sola
razón: la clave de la API de Anthropic no puede vivir en el navegador. Todo lo demás
—Firestore, Drive, escaneo de documentos, reconocimiento on-device— sigue siendo cliente
puro.

Empezó siendo una Cloud Function *callable* y **no llegó a desplegarse nunca**: Cloud
Functions exige el plan Blaze de Firebase. Se mudó a **Cloudflare Workers**, cuyo plan
gratuito no pide tarjeta (100k pedidos por día, uso comercial permitido).

[worker/index.js](worker/index.js) expone `POST /generarEvaluacion`: recibe tema, área y
(opcional) el texto del material, y devuelve 5 preguntas de alternativa múltiple.

Lo que costó la mudanza, y es lo único delicado del archivo: **un callable verificaba el
token de sesión gratis; el worker lo verifica a mano**. `verificarToken` baja las claves
públicas de Google (JWKS, cacheadas según su propio `max-age`), valida la firma RS256 con
WebCrypto y exige `aud`, `iss` y `exp`. Eso es todo lo que separa la clave de Anthropic de
cualquiera que tenga la URL, así que ahí no se afloja nada.

Tres cosas más que no conviene aflojar:

- **La clave va en los secretos de Cloudflare**, nunca en el repo:
  `npx wrangler secret put ANTHROPIC_API_KEY`.
- **Cupo diario por usuario** (`LIMITE_DIARIO = 20`) en KV. A ~$0.08 por evaluación, el
  peor día posible de una sesión robada cuesta menos de dos dólares. Si falta el namespace
  KV el worker **falla**: un tope de gasto que se desactiva solo no es un tope.
- **La salida está forzada por esquema** (`strict: true` + `tool_choice`), y además se
  valida en el servidor: si no llegan 5 preguntas con 4 opciones cada una, se rechaza en
  vez de guardar una evaluación a medias.

Modelo: `claude-opus-5` con `output_config.effort: 'low'`. Se llama con `fetch` y no con el
SDK: una sola llamada no justifica empaquetar una dependencia en el worker. La evaluación
queda guardada en la capacitación (`cap.evaluacion`), así que solo se paga al *Regenerar*.

El harness cubre el contrato del cliente (qué se manda, qué se guarda, que la clave de
respuestas se marque) sustituyendo `cloud.callFn`, y lee el fuente del worker para las
cuatro cosas que no puede ejecutar (firma, `aud`/`iss`/`exp`, cupo sin KV, clave desde el
entorno). El **01/09** se verificó el Worker real: KV y `ANTHROPIC_API_KEY` están
configurados y sus cinco respuestas de entrada (401 sin token, 401 con token inválido,
404, OPTIONS/CORS 204 y GET 405) cumplen el contrato. Falta una generación con una sesión
real para comprobar la respuesta de Anthropic, el contador KV y el guardado en Firestore.

## Archivos: del bucket al Drive del usuario (2026-08-31)

Firebase Storage quedó fuera de alcance por lo mismo: desde el **01/10/2025** un proyecto
en Spark no accede a **ningún** bucket, ni siquiera a los que ya existían. En `bpa-db` el
bucket nunca llegó a crearse, así que la biblioteca de documentos no funcionó nunca en
producción y **no hay nada que migrar** — es la única razón por la que este cambio sale
gratis.

Los archivos ahora van al Drive de la droguería, que es de donde salieron. `drive.js` ya
tenía el OAuth y la lectura; se le agregó `drive.file` al scope (el angosto: solo ve lo que
la app creó), una carpeta `BPA-Plus` y una subida *resumable* en un solo PUT —
`uploadType=multipart` corta en 5 MB y acá se admiten 25.

`cloud.uploadFile` y `cloud.fileBlob` desaparecieron, y con ellos `storage.rules`. El
límite de 25 MB y los tipos permitidos que vivían en esas reglas ya estaban validados en
el cliente en los tres puntos de carga; ahora el destino es el Drive del propio usuario,
así que dejaron de ser un límite de confianza y pasaron a ser lo que siempre aparentaron
ser en pantalla: un aviso.

`drive.subirArchivo` es el **único punto de subida**, y se llega a él por el export
(`BPAPLUS.drive`) incluso desde adentro de `drive.js`. No es ceremonia: `formatos.js`
llamaba a `cloud.uploadFile` por su cuenta y se habría quedado subiendo a un bucket
inexistente mientras `downloadStored` buscaba en Drive.

## Escaneo de documentos (2026-08-30)

El panel de revisión era una planilla de 8 inputs por fila dentro de un modal de 620 px —
con 46 documentos no se leía nada. Ahora es triage: fichas por documento, las dudosas
abiertas con el motivo escrito, las reconocidas plegadas bajo un `<details>`, y una línea
de procedencia por ficha ("código del nombre del archivo", "sugerido por el modelo local").

`analizarArchivo` sigue resolviendo con regex; donde falla entra la **Prompt API del
navegador** (Gemini Nano) con salida por esquema. Solo si el modelo ya está descargado —
nunca dispara la descarga. Sin Chrome compatible, todo funciona igual que antes.

**2026-10-02 — siglas propias.** El escaneo solo aceptaba códigos con POE/FOR/REG/INS/MAN…
y obligaba a recodificar como `POE-…` un `PG-ALM-001`. Ahora un código es *siglas y número*
(`isStandardCode` ya no tiene lista de prefijos) y lo que significa cada sigla vive en la
droguería: `dg.siglas = { PG: { s: 'Programa', k: 'tipo' }, DT: { s: 'Dirección Técnica', k: 'area' } }`,
encima de `SIGLAS_BASE` en [js/drive.js](js/drive.js). Si el lote trae siglas que nadie
definió, antes de la revisión aparece `siglasPanel`: significado (sugerido por los nombres
de los documentos) y si es categoría o área. Una sigla de tipo que ningún criterio nombra se
agrega como criterio. Se ven y corrigen en *Criterios de clasificación*, y el detalle de cada
documento muestra qué dice su código.

Lo que no conviene aflojar: una sigla desconocida solo se toma como código si va en
mayúsculas y unida con `-`/`_` (`CODIGO_LIBRE`), y sin área necesita un número de código
(`001`, no `19` ni `2019`): así «COVID-19», «DS-014-2011» o «Manual de usuario 2019» siguen
sin dar código. Cambiar el significado de una sigla **no** reescribe los documentos ya
guardados: solo afecta a los próximos escaneos.

---

**2026-12-02 — escaneo flexible** ([specs/001-escaneo-flexible](specs/001-escaneo-flexible/spec.md)).
El botón vive en la cabecera de Documentos («Escanear documentos»), no en el menú de la cuenta.
Con el runner de la PC abierto (`runner/iniciar.cmd`), **Claude con la suscripción de Claude Code**
(nunca la API) clasifica el lote en tandas de 15: código, nombre, categoría dentro de los criterios,
área, versión y una duda. Corre `claude -p` con Haiku, sin herramientas y con `--json-schema`
(`POST /clasificar` del runner). Un código que Claude dé y no esté escrito en el nombre, la
carpeta o el texto no se toma. Sin runner, o si una tanda falla, las reglas locales: códigos
en minúsculas y con espacios **solo en el nombre del archivo** y con siglas conocidas
(`poe 12` → POE-012), sinónimos de tipo, criterios y siglas de la droguería, la carpeta como
pista de tipo y área. Un documento sin código recibe el siguiente libre (`asignarCodigos`,
«código asignado»: va a Revisar pero no frena el lote). Una categoría de Claude que ningún
criterio nombra se ofrece en el paso de siglas nuevas. El runner necesita la sesión del CLI:
`claude setup-token` (token de un año en `CLAUDE_CODE_OAUTH_TOKEN`) o `claude auth login`.

## Sub-programa Autoinspecciones (2026-08-30) — `autoinspecciones/`

Página aparte (`autoinspecciones/index.html` + `main.js`) para llenar el acta de
inspección **fuera** de la app: sin cuenta, sin Firestore, sin PIN y sin IndexedDB.
Carga `js/domain.js`, `js/ui.js`, `js/formatos.js` y `js/actas.js`, nada más.

El único puente entre los dos es un archivo. `domain.formatoActa(dg, acta)` arma el
sobre `{app, tipo, v, drogueria, acta}` — sale vacío como *formato predeterminado* de
la droguería (con su checklist y su formato propio, si cargó uno) y vuelve con la misma
forma, ya llenado. `domain.leerActa(obj)` lo valida al entrar: es un límite de
confianza, así que descarta toda respuesta que no sea `si`/`no` antes de tocar nada.
En la app: Autoinspecciones → *Sub-programa* → Abrir / Formato / Cargar acta llenada.

Lo que se compartió en vez de duplicarse, porque duplicarlo rompía el puente:
`actas.itemsHtml` (la clave `seccion::índice` se genera en un solo lugar; si no, un
acta llenada afuera no encajaría al volver) y `domain.hallazgos` / `aplicarHallazgos`
(el recuento vivía copiado en `views.js` y en `actas.js`).

Lo que **no** hace: el sub-programa no sincroniza ni ve la base; el archivo se descarga
y se carga a mano. El borrador a medio llenar vive en `localStorage` de ese dispositivo.

## Retiro de mercado (2026-09-04) — `js/retiro.js`

Un simulacro es **un registro** (`retiros`) del que salen **diez documentos**: carta del
fabricante, carta de inmovilización y respuesta por cada destinatario, orden de retiro
(Registro 009) por cada uno, conciliación (Registro 010), comunicación a DIGEMID y
revisión de la eficacia (Registro 011). Con dos destinatarios —un almacén y un cliente—
son exactamente los diez del expediente en papel que se tomó como modelo.

Todo el módulo entra por un archivo. Lo que se tocó afuera es cableado y una sola cosa
que no lo es: `actas.js` ahora **exporta `membrete` y `print`**, porque duplicar el
membrete era garantizar que las hojas del expediente y las actas se separaran solas.

Dos decisiones que no conviene aflojar:

- **Nada se tipea dos veces.** En los formatos llenados a mano la cantidad se escribe en
  la orden de retiro y otra vez en la conciliación, y no coinciden (en el expediente que
  sirvió de modelo, tampoco). Acá la recuperada es el stock declarado, la consumida es
  `entregada − stock`, y el N° de carta y de orden salen de la posición del destinatario:
  un solo lugar cada uno. El harness lo prueba subiendo el stock y mirando las dos hojas.
- **Un simulacro dice que lo es en los diez documentos**, en el título, no solo en el
  asunto. Una comunicación a DIGEMID de un simulacro que no lo diga es un problema, no
  un detalle de formato. Se apaga con el check «Es un simulacro» del formulario, que es
  lo que convierte el mismo registro en un retiro real.

La papelería sale de la droguería, no del código: **logo** del membrete (data URI, así se
imprime sin conexión y viaja con ella), **sello del D.T.** (nombre, cargo y colegiatura) y
**pie de página** (dirección, teléfono, correo, web). Todo se carga desde el formulario de
droguería. El sello reemplaza la línea de firma en las seis hojas donde antes decía
«Director Técnico»; donde firma otro —el fabricante, el destinatario, el representante
legal— sigue siendo una línea. De paso, el membrete tenía una `V` escrita a mano que salía
en el encabezado de cualquier droguería: ahora, sin logo, cae en su inicial.

Los datos de ejemplo (`retiro.ejemplo`, sembrados en `db.ensureSeed`) son reales de punta a
punta: la droguería del seed pasó a ser **ITC** (INTELLIGENCE TECHNOLOGY COMPANY S.A.C.,
RUC 20608966405) y el caso sale de la ficha exportada de **`IMP-0004`** en LogisticS —
proveedor AMPRONIX, monitor médico LG `32HR734S`, serie `409NTHMB2561`, RS `CRS_DB9783E`,
invoice `462079`, guía `T001-27673`, ingreso del 26/08/2026 y salida del 27/08. La causa del
retiro no está inventada: es el evento que trae su propio kardex, la revisión organoléptica
del 01/09 que devolvió el lote a cuarentena.

Esa importación destapó un error de modelo: sumar la columna «entregada» de la conciliación
cuenta **dos veces la misma unidad** —el almacén la recibió por la importación y el cliente
la recibió del almacén—, y la carta a DIGEMID decía «1 de 2». Lo distribuido ahora es un
campo (`distribuida`, las unidades de la importación) y el pie de la conciliación es el del
formato: subtotal de clientes, stock inmovilizado en el almacén, total recuperado.

**2026-10-02 — archivos cargados a mano.** En el panel del simulacro, cada hoja del
expediente tiene un botón para cargar su versión firmada o escaneada (PDF, Word, Excel,
JPG, PNG o ZIP, < 25 MB), y hay una sección «Otros archivos» para guías, fotos o el acta de
destrucción. Suben por `drive.subirArchivo` y el registro guarda `archivos: [{doc, …meta}]`,
donde `doc` es la `key` del documento (`fab`, `inm-0`, `resp-1`, `conc`…); la de los
destinatarios va por posición, igual que su N° de carta. Si se quita un destinatario, sus
archivos no se esconden: caen en «Otros». «Quitar» solo saca la referencia; el archivo sigue
en Drive. Como el resto de las subidas, no está probado contra Google de verdad.

**Cargar expediente** (botón en el encabezado de la vista) es para uno ya armado afuera: pide
producto, lote, fecha y los archivos, y crea un registro con `manual: true` que no genera los
diez documentos — su panel muestra solo los archivos y «Editar» abre ese mismo diálogo. Uno
nuevo solo se guarda si sube al menos un archivo, para que no queden expedientes vacíos.

El formulario ahora ofrece **Traer de LogisticS**. Abre la app, empareja la droguería por
RUC, sigla o razón social normalizada y deja elegir un lote; completa producto, fabricante,
importación, factura, stock y clientes despachados. El intercambio ocurre entre pestañas,
solo en memoria, y LogisticS responde exclusivamente al origen `https://bpa-db.web.app`.

## Scroll y fluidez (2026-09-29)

Reporte: «el scroll con la rueda no funciona, la navegación se siente lenta y floja». El render
en JS mide ~1 ms por vista; lo lento eran los efectos, no el cálculo:

- `.content > *` tenía una animación de entrada de 320 ms que se repetía en **cada** render
  (filtro, tecla del buscador, guardado), no solo al navegar. Quitada.
- `.row`/`.stat`/botones se levantaban con `transform` al pasar el mouse: al hacer scroll con la
  rueda, cada fila bajo el cursor saltaba. Quedan borde y sombra, sin movimiento.
- `.bell-badge` se posicionaba contra la barra superior (a `.icon-btn` le faltaba
  `position: relative`) y desbordaba 4 px en horizontal por debajo de 920 px.
- `overscroll-behavior: contain` en barra lateral, diálogos, paneles y menús: al llegar al final
  ya no arrastran la página de atrás.
- `lock.js` ya no pone `overflow: hidden` en el body (era el único código capaz de dejar la
  página sin scroll) y no arranca la app dos veces si el mismo PIN se valida dos veces.

En local (sin nube) el scroll con rueda ya funcionaba antes del cambio: **no se reprodujo la
falla total**. Si persiste en producción, falta saber en qué pantalla.

~~Latente: si la sesión de Firebase se cierra y se vuelve a abrir sin recargar, `start()`
corre otra vez (listeners duplicados).~~ Cerrado el 03/10: ahora `auth.js` recarga la página.

## Arranque y transiciones (2026-10-03)

Reporte: «el inicio tarda demasiado; la transición entre secciones debe ser fluida». El
arranque era una cadena de esperas, cada una detrás de la anterior:

- **Service worker colgado tras cada despliegue.** `activate` esperaba dentro de `waitUntil`
  a `client.navigate()`, pero esa recarga pasa por el mismo SW, que no atiende nada hasta
  terminar de activarse: la página y **todas** sus peticiones quedaban colgadas (reproducido
  en Chrome: más de 5 min sin una sola petición). Como el SW interceptaba también Firestore y
  gstatic, la nube se congelaba con ella. La recarga va ahora fuera de `waitUntil`, y en la
  primera instalación no se recarga.
- **SW network-first** → *stale-while-revalidate*: los archivos propios salen de la caché y se
  actualizan por detrás. El SW ya no toca otros orígenes (Firestore, Auth, Drive, CDN).
  Al desplegar se sube `CACHE` (desde el 27/11 los scripts no llevan `?v=`); si se olvida `CACHE`, la
  versión nueva llega una apertura más tarde en vez de nunca.
- **Fuentes con `@import`** en `styles.css`: ni la página ni los scripts arrancaban hasta que
  respondiera Google Fonts. Pasaron a un `<link>` que no bloquea en `index.html` (y en el
  sub-programa).
- **El PIN esperaba a Firebase y los datos al PIN.** Con PIN ya creado, la pantalla sale al
  instante y Firebase (módulos, sesión y datos) carga mientras se escribe; si falta la sesión,
  el login sale encima. En un equipo sin PIN sigue el orden cuenta → PIN. El teclado del PIN
  ignora lo que se tipea en campos de texto.
- **Un PIN correcto de 4–5 dígitos esperaba 550 ms**; ahora entra apenas se completa. El
  temporizador solo sigue para marcar el error.
- **Datos desde la caché de Firestore** (`getDocsFromCache`) y el servidor confirma después
  (`refresh` en `app.js`, que solo repinta si algo cambió). `getDocs` a secas espera al servidor,
  y sin red a que se rinda. Si la caché no tiene droguerías (equipo nuevo, otra cuenta) se
  va al servidor como antes: `ensureSeed` necesita la verdad antes de sembrar el ejemplo.

Transiciones: `route` cambia de sección con `document.startViewTransition` (fundido de 160 ms,
nativo; lo que no cambia, como la barra lateral, queda quieto). Sin soporte, cambio directo;
con `prefers-reduced-motion`, sin animación. Solo al navegar, no en cada render.

**Sin verificar con sesión real**: la lectura desde la caché de Firestore y el `refresh`. El
harness no tiene nube; el resto (SW, fuentes, orden PIN/login, PIN inmediato, transición) se
probó en Chrome y tiene aserciones.

## Rediseño de la interfaz (2026-09-29)

Aprobado a partir de un lienzo con tres pantallas (escritorio Inicio y Documentos, móvil). Lo que
cambió y dónde:

- **Estructura** ([js/app.js](js/app.js) `renderChrome`): barra lateral clara agrupada
  (Cumplimiento / Almacén / Herramientas) con buscador Ctrl K arriba y, abajo, el estado de
  conexión y «Mi cuenta» (tema, PIN, respaldo, salir). Los ocho botones sueltos del pie se fueron
  a ese menú y al buscador. El contenido va en un panel blanco con la ruta arriba.
- **«Nuevo»** en la barra superior reemplaza al botón flotante (`#fab` → `#newBtn`), que tapaba el
  final de las listas. En escritorio solo aparece en Inicio; en móvil, en todas las vistas, y ahí
  se oculta el botón de alta de cada vista porque hace lo mismo.
- **Móvil**: la barra inferior sigue con cinco destinos; Retiro, Información del almacén y
  Documentos de inspección pasan al menú «Más».
- **Menús** ([js/ui.js](js/ui.js) `actionsheet(options, anchor)`): con `anchor`, en escritorio es
  un menú flotante junto al botón; en el celular sigue siendo la hoja inferior. Acepta `{sep:true}`.
- **Inicio** ([js/views.js](js/views.js) `vDashboard`): anillo de cumplimiento con un medidor por
  módulo, «Requiere atención» (vencidos, atrasadas y hallazgos, cada uno con su botón) y próximos
  vencimientos. Reemplaza al faro + tarjetas + línea de tiempo, que repetían las mismas cifras.
- **Estilo** ([styles.css](styles.css)): Geist / Geist Mono, navy para la acción principal
  (dorado en modo oscuro), estados como píldoras, filtros como control segmentado, listas como
  una sola superficie con filas.

El documento sigue siendo el que hace scroll: no se agregaron contenedores con scroll propio.

**Vista dividida de Documentos** ([js/views.js](js/views.js)): desde 1200 px de ancho, abrir un
documento lo muestra en una columna a la derecha que queda fija bajo la barra superior mientras
la lista hace scroll; la fila abierta queda marcada y Escape o la X cierran la columna. Por
debajo de 1200 px abre el panel lateral de siempre. El detalle es uno solo (`docDetailHtml` +
`docDetailClick`) montado en uno u otro contenedor. `V.panels.docPanel` ahora es `abrirDoc`:
desde Inicio, alertas o el buscador lleva a Documentos con ese documento seleccionado
(`store.state.selDoc`, que se limpia al cambiar de droguería). En la columna, editar o cargar un
archivo no la cierra: el render del guardado la muestra actualizada. Las filas de documento
ahora se enfocan con Tab y se abren con Enter.

## App móvil (2026-11-03) — `movil-app/` → bpa-db.web.app/movil/

PWA aparte en React + Vite (React 18.3.1, Vite 8.2.0, `vite-plugin-pwa` 1.3.0), hecha a partir del
boceto aprobado `boceto-movil-bpaplus.html` (borrado el 27/11; queda en el historial de git). No es la web en pequeño:
es el acta REGISTRO_004 en la mano para recorrer el almacén, más el Panorama de la droguería activa
y la consulta de documentos. Cuatro pantallas: **Panorama** (acta en curso, anillo de cumplimiento,
«Qué hacer ahora» con «Iniciar acta» y «Realizada»), **Acta** (mapa de las 16 secciones, datos
generales, cierre con «Registrar resultado» en la autoinspección vinculada), **Recorrido** (un ítem
por pantalla; Sí pasa solo al siguiente, No abre la observación) y **Documentos** (búsqueda, ficha y
expediente de inspección; los archivos se abren en Drive). Imprimir, cargar archivos, retiro,
formatos propios y todo lo administrativo siguen en la web.

**Paridad con la web (02/12/2026, spec `specs/002-movil-paridad-web/`).** La barra inferior pasa a cinco
destinos: Panorama · Acta · Documentos · **Retiro** · **Más**. Retiro: lista, ficha (datos, recuperado,
documentos del expediente por nombre, archivos a Drive) y formulario de simulacro con destinatarios;
importa `js/actas.js` y `js/retiro.js`, que ahora exporta `recuperado` y `distribuida` (las cifras son
las de la web). Más: **Capacitaciones** (filtros, realizada/pendiente con deshacer, alta, edición con
participantes y nota 0–20, eliminar con deshacer), **Información del almacén** (mismos campos y
validaciones que la web) y enlace a la web. Acta gana el segmento **Programa** (autoinspecciones:
programar, editar, iniciar/seguir acta, registrar resultado, eliminar). Siguen solo en la web: imprimir,
cargar archivos, «Cargar expediente», LogisticS, eliminar retiros, material y formato de asistencia.

Lo que no conviene aflojar:

- **No copia reglas.** [movil-app/src/legacy.js](movil-app/src/legacy.js) importa tal cual `config.js`,
  `cloud.js`, `domain.js`, `ui.js`, `db.js`, `lock.js` y `alerts.js`. Mismo Firebase (por CDN, sin
  paquete npm), mismo PIN (`bpa-plus-lock`), mismo tema, mismos registros. El acta que se llena en el
  teléfono es el mismo documento `actas` (claves `sección::ítem`, `paso` = sección): se ve, se sigue
  y se imprime en la web.
- Para eso salieron de las vistas tres piezas puras que ahora viven en `domain.js`: `queHacer`
  (el «Qué hacer ahora» del Panorama), `SECCIONES_INSPECCION` y `docsSeccion` (el expediente). Y
  `alerts.js` exporta `collect`. `views.js` las usa desde ahí; el harness siguió en OK.
- **Sin señal.** Lo que se marca va a la caché de Firestore y se envía al volver. El SW de la app
  guarda también los módulos de Firebase de gstatic (`CacheFirst`): sin eso no abriría sin conexión.
  Cada toque reescribe el acta entera, igual que la web (marcado `ponytail:` en `App.jsx`).
- **Rutas `#/…` con `pushState`:** el botón atrás cierra hojas y vuelve del ítem al mapa; pasar de un
  ítem a otro reemplaza la entrada, así atrás no recorre 291 ítems.

Prueba: `cd movil-app && npm run check` (navegación del acta contra el checklist real, rutas, `queHacer`
y `docsSeccion`). Para verla sin cuenta: `npm run demo` (sin Firebase, datos de ejemplo de ITC en
IndexedDB, como la web abierta sin `cloud.js`); el build de producción no trae ese modo.

**Publicación:** el código está en `movil-app/` y `npm run build` compila en `movil/`, que Hosting
sirve como **https://bpa-db.web.app/movil/** (mismo sitio que la web: misma sesión, caché de
Firestore y Client ID de Drive). `movil/` se versiona a propósito: un despliegue de la web hecho
desde un clon sin compilar sigue publicando la app móvil. `firebase.json` ignora `movil-app/**`,
redirige `/movil` a `/movil/` (sin la barra las rutas relativas se rompen) y sirve sin caché su
`index.html` y su manifiesto. **Antes de `firebase deploy`, si cambió algo en `movil-app/`:**
`npm --prefix movil-app run build`. El SW de la app móvil tiene alcance `/movil/`; el de la web no
recarga esas ventanas.

**Verificado** en Chrome a 375 px con el modo demo (PIN, Panorama, nueva acta desde la autoinspección,
Sí/No/observación, recarga, mapa, cierre y resultado, documentos, expediente, alertas, droguerías,
tema oscuro) y el build de producción hasta el acceso de Firebase, con el SW activo. **Sin verificar:**
con sesión real (Firestore de verdad) y en un teléfono.

## Avisos push (2026-11-03) — `worker/avisos.js`, `js/avisos.js`

Copiado del enfoque de LogisticS (`LogisticS/worker/src/web-push.js` y `test-reminders.js`), no
diseñado de cero. [worker/web-push.js](worker/web-push.js) es el de LogisticS tal cual: Web Push sin
dependencias (aes128gcm, RFC 8291, y firma VAPID, RFC 8292, con Web Crypto); solo cambia el contacto.

- **Qué avisa:** los vencimientos de `alerts.js` (documentos, capacitaciones, autoinspecciones) de
  **todas** las droguerías. Un aviso por hito, como LogisticS (uno por recordatorio): a 7 días y el día
  que vence (o el primero en que se ve vencido). Lo que toca un mismo día va en **una** notificación
  a las **08:00 de Lima** (cron `0 13 * * *`). Tocarla abre las alertas en la app móvil.
- **Quién sabe qué:** la lista la arma la app con sus propias reglas y la manda al Worker
  (`POST /avisos/sync`) al abrir y tras cada cambio, en la web y en el teléfono, solo si cambió. El
  Worker no duplica reglas ni lee Firestore. Sin teléfonos activados no guarda nada. Renovar un
  documento le cambia la fecha, y eso vuelve a armar sus avisos.
- **Activar** (Droguerías › «Activar avisos en este teléfono», en la app móvil): permiso dentro del
  toque (iOS lo exige), suscripción con la clave VAPID pública y `POST /push/subscribe`; el Worker
  guarda el teléfono **solo si le llega el aviso de prueba**. Un 404/410 lo borra.
- **Dónde vive:** KV `avisos/<uid>` (`{ subs, items, enviados }`), en el mismo namespace que el cupo
  (binding `AVISOS`, otra clave): no hubo que crear nada nuevo en Cloudflare.
- **iPhone:** iOS 16.4+ y la app abierta desde la pantalla de inicio; en una pestaña de Safari no hay push.
- **En la PC (18/11):** el panel de Alertas de la web tiene al pie «Activar avisos en este equipo» (mismo
  `avisos.activar()`; no sale sin sesión ni sin soporte). `sw.js` muestra el push y, al tocarlo, abre las
  alertas en la web abierta (mensaje `{ ir }`) o abre `#/alertas`, que la web resuelve abriendo el panel.
  Probado en Chrome headless: suscripción real, push simulado por CDP, `#/alertas`, 1920 y 375.
  Ojo: con `python -m http.server` el SW de la web no instala (`addAll: Entry already exists`); en
  producción sí.

Claves: la **pública** está en `js/avisos.js` (`VAPID_KEY`); la **privada** en `worker/.dev.vars`
(fuera de git) y va como secreto `VAPID_PRIVATE_KEY`. Cambiar una obliga a cambiar la otra y a
reactivar cada teléfono.

Prueba: `node worker/test-avisos.mjs` (vector del RFC 8291, VAPID, hitos, un push por día, prueba
al activar, 410, renovados) y `npm run check` en `movil-app/` (el manejador de push del SW). El
Worker está **desplegado** (03/11) con el secreto y el cron; sin sesión responde 401 en las dos rutas
nuevas. **Sin probar contra Apple/Google de verdad**: falta activar un teléfono.

## Calendario (2026-12-07) — `js/calendario.js`, spec `specs/004-calendario-bpa/`

Lo que mandan los POE con su fecha, por droguería. Se guardan solo las **actividades**
(`calendario`) y las **marcas** (`calendarioMarcas`, id `actividad@fechaOriginal`, hecha o
reprogramada); las fechas se calculan (diaria, semanal, mensual con «último día hábil», meses fijos,
cada N meses/años desde la última hecha, por evento). Una capacitación realizada o una
autoinspección con fecha real en el período cuenta sola como hecha.

- **Open Medic** (RUC 20524232104) se carga una vez desde `js/calendario-om.js` (50 actividades
  sacadas de sus POE y programas; ver `DataBase/OPEN MEDIC/calendario-BPA-OPENMEDIC.md`). Otra
  droguería empieza vacía y se arma con «Actividad».
- **Vistas:** Pendientes (vencido / hoy / esta semana / este mes / próximos 3 meses, una por
  actividad) con los checks de «todos los días» y «esta semana»; Año y programas (P/X/R por mes,
  filtro por REG; en diciembre abre en el año siguiente); Cuando ocurre (tareas por evento). El
  nombre de una actividad abre su editor.
- **Programa oficial lleno:** con un REG elegido y su archivo en Documentos, «Descargar REG-0xx AAAA»
  baja el DOCX original con P/X/R en sus 12 columnas de meses (fila elegida por `filaPrograma`) y el
  año cambiado (`drive.programaAnual` / `llenarPrograma`).
- **Avisos:** las de un mes o más entran a Alertas y al push (`cal`, 7 días antes y el día); diarias y
  semanales solo en un resumen push del lunes (`sem`, `solo0`). Tocar el push abre `#/calendario`.
  El teléfono carga `calendario.js` y las dos colecciones: si no, al sincronizar borraría estos avisos.
- **Móvil:** Más › Calendario (pendientes, checks, Hecha/Deshacer). Reprogramar y editar, en la web.

Probado: `calendario.demo()` (node), `node worker/test-avisos.mjs`, `regression.js` (agregar, Hecha,
Deshacer, check diario, resumen del lunes, año, editar y quitar), `npm run check`, y con clics a 1920 y
375 (web `?demo` con el RUC de Open Medic, y móvil en modo demo). **Sin probar:** el push real (hay que
activar con sesión en cada equipo) y la descarga del programa desde Drive con sesión.

## Núcleo en Rust (2026-12-03 → 12-11) — `rust/`, spec `specs/003-reescritura-rust/`

- `rust/src/` → `js/rust/bpa_nucleo.wasm`, cargado por `js/nucleo.js` (web, `autoinspecciones/` y
  `movil-app/src/legacy.js`). Lleva fechas y estados (`dias`, `edoc`, `ecap`, `queHacer`,
  `scoreCumplimiento`…), las cifras del retiro (`retiro.rs`), las actas (`actas.rs`, checklist de
  291 ítems y 16 secciones), y los códigos y el cronograma del escaneo (`codigos.rs`, `cronograma.rs`;
  `drive.js` delega 14 funciones).
- **11/12: versiones JS retiradas** (T073), tras dar lo mismo con el respaldo real (2302 casos) y 0
  rechazos en 3198 llamadas en producción. La web, el sub-programa y el móvil esperan al wasm antes de
  pintar; si no carga muestran «No cargó el núcleo de cálculo… Recarga la página». `nucleo.js` deja el
  motivo de un rechazo en `nucleo.error` y `D.rust` lo lanza como Error (p. ej. «No es un formato de
  acta de BPA Plus.»). `rust/grabar-casos.mjs` se borró: `rust/casos/` queda como la referencia fija y
  un cambio de regla se hace editando esos casos. Las gates de `rust/ra/` quedan como historia (grababan
  desde el JS). Pruebas: `cargo test`, `node rust/probar-puente.mjs`, `node test_drive_codigos.js`,
  `npm --prefix movil-app run check` y `regression.js`, que ahora carga el wasm en jsdom.
- Peso: 973 KB crudo, unos 273 KB con brotli, como lo manda Firebase. La medición del 11/12 que daba
  «Chrome lo recibe sin comprimir» leía archivos de la caché del service worker (`transferSize 0`),
  no de la red: sin el service worker llega comprimido. Desde el 11/12 el wasm se pide al parsear el HTML
  (antes, en `load`), porque la app lo necesita para pintar.
- La versión JS de cada función sigue como respaldo hasta que el usuario dé el visto bueno (T073).

## Pendiente

Lo que queda está encargado en **[ENCARGO-CODEX-1.md](ENCARGO-CODEX-1.md)**, con criterios
de aceptación sobre valores reales. Lo de abajo es el resumen.

- **Verificación en Chrome real** del borrado y el guardado sin conexión (modo avión con
  sesión iniciada). Es lo único que cierra del todo el reporte del 04/08.
- **Formatos propios por droguería** ([js/formatos.js](js/formatos.js)): la lectura del
  archivo en blanco está probada contra filas armadas a mano, no contra un XLSX ni un DOCX
  real — el harness es jsdom sin red y las librerías (SheetJS, Mammoth, PDF.js) vienen de
  CDN. Falta cargar un formato real de una droguería y ver qué tan bien salen el título,
  los campos y las columnas. Lo que salga mal se corrige en el diálogo de configuración,
  así que el peor caso es tipear, no romperse.
- **Generar una evaluación real** con sesión iniciada: el Worker ya está desplegado,
  conectado en `workerUrl`, con KV y secreto configurados. Falta comprobar las 5 preguntas,
  el contador KV y el guardado en Firestore.
- **Probar la subida a Drive de verdad.** El harness sustituye `subirArchivo`: la subida
  resumable, la creación de la carpeta y el permiso `drive.file` nunca se ejercitaron
  contra Google. Ojo con un detalle: el Client ID de OAuth existente pide consentimiento
  otra vez, porque el scope cambió.
- **Verificar en Chrome real** el reconocimiento on-device (pide Chrome 138+ con el modelo
  ya descargado).

## Reglas que no conviene romper

1. **Ninguna acción del usuario puede esperar al servidor para verse en pantalla.** La app
   es offline-first: Firestore ya garantiza que la escritura encolada llega.
2. **Un fallo se avisa.** `save`, `remove` y `deleteDg` reportan con `UI.note`; lo que se
   agregue al lado, también.
3. **Cada cambio no trivial deja una aserción en `regression.js`.** Sin frameworks.
4. El PIN local (SHA-256 salteado) es por dispositivo y nunca sale de él; la cuenta de
   Firebase es la que sincroniza.

## Lector de documentos (spec 005, 14/12/2026)

`.docx`, `.pdf`, `.xlsx` y `.pptx` se abren en el lector a pantalla completa ([js/lector.js](js/lector.js),
[lector.css](lector.css)), en la web y en el móvil (que importa los mismos dos archivos). La lógica
va en Rust ([rust/src/lector.rs](rust/src/lector.rs) y [rust/src/pptx.rs](rust/src/pptx.rs)); el
contrato está en `specs/005-lector-documentos/contracts/nucleo-lector.md`.

- **Excel**: SheetJS lee las hojas; una fila por bloque y cada página repite el encabezado.
  **PowerPoint**: JSZip abre el archivo y Rust arma el HTML de cada lámina con herencia de
  layout y máster, tema, viñetas, tablas, grupos e imágenes. Gráficos y SmartArt salen como
  «descarga el archivo para verlo».
- **Aa** (letra, tipo, interlineado, fondo) se guarda en `meta.lectorPref`. Al cambiar, se
  vuelve a paginar sin perder el párrafo.
- **Avance**: `lectura` (IndexedDB y `users/{uid}/lectura`) guarda ancla, bloques y marcadores.
  Las listas de archivos muestran «Leído n %» o «Leer».
- **Panel**: Índice, Buscar (sin tildes ni mayúsculas, resalta con la Custom Highlight API) y
  Marcadores con nota.
- **Sin conexión**: cada archivo abierto queda en la Cache API `lector` (máx. 200 MB, se borra
  lo menos usado). La copia se usa también con red, así que un archivo cambiado en Drive se ve
  viejo hasta que se borre la copia. Las cuatro bibliotecas de cdnjs se guardan en el SW de la
  web (`sw.js`) y del móvil (caché `lector-libs`).
- `sw.js` ya no borra todas las cachés al activar, solo las `bpa-plus-*`: antes se llevaba la
  del lector y las del móvil (mismo origen).
- El wasm pasó de 1.036.408 a 1.146.192 bytes (+110 KB).
- **Cómo se prueba**: `cargo test` (casos `rust/casos/lector*.json`), `node regression.js`
  (docx, Excel y PowerPoint) y la demo del móvil (`npm run demo`) con archivos reales.

