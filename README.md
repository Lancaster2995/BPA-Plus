# BPA-Plus — Gestión de Buenas Prácticas de Almacenamiento

Aplicación personal para llevar el control de documentos, capacitaciones y
autoinspecciones bajo Buenas Prácticas de Almacenamiento (BPA) en una o
varias droguerías. Pensada para una sola persona: vos.

Usa **Firebase Authentication + Firestore** para proteger y sincronizar la
información entre dispositivos. Firestore mantiene caché local, por lo que
la app sigue funcionando sin conexión después del primer acceso.

## Qué hace

- **Panorama** — puntaje de cumplimiento (el "faro"), vencimientos próximos
  e indicadores clave de un vistazo.
- **Documentos** — POE, formatos, instructivos, registros y manuales, con
  código, versión, área y fecha de próxima revisión. El estado
  (vigente / por vencer / vencido) se calcula solo. Se agrupan por criterio
  de clasificación, editable por droguería.
- **Documentos de inspección** — expediente por droguería organizado en
  Listados, Resoluciones BPA y Documentos del almacén, con documentos requeridos
  y espacio para agregar otros con título propio.
- **Información del almacén** — ficha editable por droguería con razón social,
  nombre comercial, RUC, direcciones, área, cuarentena, director técnico y tipo
  de almacenamiento propio o tercerizado.
- **Capacitaciones** — cronograma anual con participantes, nota individual de
  evaluación, estado pendiente / realizada / vencida y acta de asistencia imprimible.
- **Autoinspecciones** — cronograma, registro de resultados y hallazgos, y
  actas de inspección con el checklist oficial **REGISTRO_004 (DIGEMID)**:
  15 secciones, 291 ítems, cada uno con su severidad (crítico / mayor /
  menor / informativo) tal como en el formato original, respuesta Sí/No
  con observación, y acta imprimible o exportable a PDF desde el diálogo
  de impresión del navegador.
- **Retiro de mercado** — el simulacro completo desde un solo registro:
  cargás el producto, el lote, el ingreso del que salió y a quién se le
  distribuyó, y BPA-Plus arma los **diez documentos del expediente** —
  carta del fabricante, carta de inmovilización y respuesta por cada
  destinatario, orden de retiro (Registro 009) por cada uno, conciliación
  de productos retirados (Registro 010), comunicación a DIGEMID y revisión
  de la eficacia (Registro 011). Se imprimen de a uno o los diez juntos, y
  todos llevan la marca **SIMULACRO** mientras el registro esté marcado
  como tal. La cantidad recuperada, la consumida y la numeración de cartas
  y órdenes se derivan del stock declarado por cada destinatario: la orden
  de retiro y la conciliación no pueden contradecirse.
- **Sub-programa Autoinspecciones** (`autoinspecciones/`) — una página aparte,
  sin cuenta, sin nube y sin PIN, para llenar el acta donde la app completa no
  entra (una tablet prestada, el almacén del cliente, alguien que no es vos).
  Desde Autoinspecciones → *Sub-programa* se descarga el **formato** de la
  droguería (sus datos, su checklist y su formato propio si cargó uno); el
  sub-programa lo abre, lo deja llenar y devuelve **el mismo formato ya
  llenado**, que se carga de vuelta con "Cargar acta llenada" y aparece como
  un acta más de esa droguería. El archivo es el único puente: el sub-programa
  no ve la base de datos.
- **Formatos propios por droguería** — cargá el formato de asistencia (o el
  de autoinspección) en blanco que ya usa la droguería, en Excel, Word o PDF.
  BPA-Plus lee su título, sus campos de encabezado y las columnas de su tabla,
  te deja elegir qué dato de la app llena cada uno (incluidas las notas), y desde entonces las actas
  se imprimen **con ese formato ya llenado** en vez del genérico. La
  configuración queda guardada en la droguería, así que viaja con ella. Se
  administra desde el botón "Formato de asistencia" de Capacitaciones y "Formato propio" de
  Autoinspecciones.
- **Varias droguerías** — cambiá entre ellas desde la barra lateral; cada
  una tiene sus propios documentos, capacitaciones e inspecciones.
- **Buscador de comandos** — `Ctrl K` (o `⌘K`) para saltar a cualquier
  vista o documento sin usar el mouse.
- **Alertas de todas las droguerías** — la campanita en la barra lateral
  (o arriba en el celular) junta lo que vence en los próximos 30 días de
  **todas** las droguerías a la vez, no solo la que tenés abierta, para
  que no se te pase nada por estar mirando otro cliente.
- **Google Drive** — importá documentos directo desde tu Drive (recorre
  subcarpetas, lee el código, tipo y fecha de revisión del archivo cuando
  puede, y fusiona automáticamente el mismo código si aparece repetido en
  carpetas distintas) o vinculá un documento existente a su archivo
  original para abrirlo con un clic. Ver la sección de abajo para conectarlo.
- **Escanear documentos** (cabecera de Documentos) — seleccioná una carpeta local
  con PDF, Word o Excel, o la carpeta «BPA Plus» de Sentinel. Con el runner de la
  PC (arranca solo y oculto al iniciar sesión; en una PC nueva, correr una vez
  `runner/instalar-inicio.cmd`), Claude clasifica el lote con tu suscripción de
  Claude Code (no la API): código, nombre, categoría, área y versión. Sin runner,
  clasifican las reglas de la app (códigos del nombre en minúsculas o con espacios,
  sinónimos de tipo, la carpeta como pista). Un documento sin código recibe el
  siguiente libre. Todo pasa por una revisión antes de guardar, y cada ficha dice
  quién la clasificó.
- **Control documental** — exige códigos estándar (`POE-ALM-001`,
  `FOR-ALM-011`), renombra el archivo guardado, permite descargarlo o
  reemplazarlo y conserva las versiones anteriores. Las plantillas vacías y
  los formatos llenados se archivan por separado; un registro nunca reemplaza
  la plantilla oficial.
- **Cronogramas Excel** — interpreta encabezados y fechas aunque usen nombres
  como tema/curso, frecuencia/periodicidad o área/unidad; permite revisar cada
  capacitación y autoinspección antes de incorporarla.
- **Cuenta** — se inicia sesión con correo y contraseña y Firebase la recuerda
  en el equipo, sin PIN. “Cerrar sesión” la cierra.
- **Tema claro / oscuro**, atajos de teclado, deshacer al eliminar.

## Cómo usarla

No requiere un servidor propio:

- **Rápido:** abrí `index.html` directamente en el navegador.
- **Como app instalada (recomendado):** serví la carpeta por HTTP y
  agregala a la pantalla de inicio (Android) o instalala desde la barra de
  direcciones (Windows/Chrome/Edge). Servida por HTTP se activa el
  *service worker* y la app queda disponible sin conexión.

  ```bash
  python3 -m http.server 8080
  # abrí http://localhost:8080
  ```

### Ponerla en línea gratis (para usarla desde el celular)

El frontend es estático y el backend administrado vive en Firebase. La
instancia oficial se publica en **Firebase Hosting**:

- **Aplicación:** `https://bpa-db.web.app/` · **en el teléfono:** `https://bpa-db.web.app/movil/` (ver ESTADO.md § App móvil)
- **Despliegue:** `firebase deploy --only hosting --project bpa-db`
- **GitHub** conserva el código fuente y el historial; no almacena los datos
  de la aplicación.

Una vez publicada, instalala como app — te queda un ícono en la pantalla
de inicio, abre sin la barra de Chrome, funciona sin conexión, y a
diferencia de un APK envuelto, el login de Google Drive funciona sin
problema porque por dentro sigue siendo Chrome real.

**En el celular (Android + Chrome):**
1. Abrí la URL publicada en Chrome.
2. Tocá los tres puntos (⋮) arriba a la derecha.
3. Tocá **"Instalar aplicación"** (o "Agregar a pantalla de inicio").
4. Confirmá. Queda un ícono de BPA-Plus como cualquier otra app.

**En la laptop (Windows + Chrome o Edge):**
1. Abrí la URL publicada.
2. En la barra de direcciones aparece un ícono de instalar (⊕ o pantalla
   con flecha) — hacé clic.
3. "Instalar". Queda como programa en el menú de inicio, en su propia
   ventana.

Abrir el enlace no expone los datos: cada usuario solo puede leer y escribir
su espacio, según las reglas de Firestore.

## Conectar Google Drive

**Desde el 17/12/2026 (spec 006) basta la sesión de BPA Plus.** El navegador ya no habla con
Google: cada pedido de archivos va al worker (`<workerUrl>/g/<ruta de la API de Drive>`) con el
token de la sesión de Firebase, y el worker lo reenvía a Google con el permiso de la cuenta dueña.
Ese permiso se da **una sola vez**: «Mi cuenta → Google Drive → Conectar Google Drive» (o el aviso
que sale al abrir un archivo si no está conectado). Desde ahí ningún equipo pide Google. Solo la
cuenta de BPA Plus que conectó puede usar ese Drive.

Requisitos, una vez:
- El proyecto de Google del Client ID de Sentinel en **In production** (en *Testing* Google corta
  el permiso a los 7 días).
- Una clave secreta de ese Client ID como secreto del worker:
  `cd worker && npx wrangler secret put GOOGLE_CLIENT_SECRET`.

Lo de abajo es la historia previa del Client ID. **Desde el 10/11/2026 usa el Client ID de Sentinel** (conector
universal: todas las apps comparten uno, ver `MAPA.md`). En ese Client ID hay que agregar
`https://bpa-db.web.app` a los orígenes autorizados. **Desde el 24/11/2026 viene puesto en
`js/drive.js` (`SENTINEL_CLIENT_ID`)**: la app ya no lo pide. Los pasos de abajo son para crear
uno, si algún día hiciera falta.

> Esto funciona instalando BPA-Plus como PWA (ver arriba). Un APK nativo que
> envuelva la página en un WebView **no** puede usar este login — Google
> bloquea el inicio de sesión dentro de WebViews embebidos por seguridad.
> Por eso la app se instala como PWA y no como APK.

1. Andá a [Google Cloud Console](https://console.cloud.google.com/) y
   creá un proyecto nuevo (o usá uno que ya tengas).
2. **APIs y servicios → Biblioteca** → buscá "Google Drive API" → **Habilitar**.
3. **APIs y servicios → Pantalla de consentimiento OAuth** → tipo
   "Externo" → completá nombre de la app y tu correo → en "Usuarios de
   prueba" agregá tu propia cuenta de Gmail (así solo vos podés conectarte).
4. **APIs y servicios → Credenciales → Crear credenciales → ID de cliente
   de OAuth** → tipo "Aplicación web" → en "Orígenes de JavaScript
   autorizados" agregá la URL oficial de la app,
   `https://bpa-db.web.app` — y `http://localhost:8080` si la
   probás en tu máquina.
5. Copiá el Client ID (termina en `.apps.googleusercontent.com`) y ponelo en
   `SENTINEL_CLIENT_ID` de `js/drive.js`.

El navegador no guarda ningún token de Google: el permiso largo vive en el KV del worker
(`drive/conexion`) y el de una hora, en `drive/acceso`.

Drive no es solo de lectura: los archivos que cargues (documentos, formatos,
material de capacitación) también se guardan ahí, en una carpeta `BPA-Plus`
que la app crea sola. Pide un solo permiso, `drive.file`: con el Client ID de
Sentinel ve lo que crearon Sentinel y ella misma, nunca el resto de tu Drive.
«Escanear documentos» lee la carpeta «BPA Plus» del cliente que prepara Sentinel
(«Preparar para BPA Plus»). Lo que subiste a mano a Drive entra primero a Sentinel
(«Traer de Drive», que lo mueve sin cambiarle el id).

## Datos y respaldo

Los datos viven en Firestore y se sincronizan automáticamente. La primera vez
se migran los datos locales de la versión anterior, si existen; si no, se
cargan datos de ejemplo para explorar la app.

- **Exportar respaldo** — genera un `.json` con toda la información.
- **Importar respaldo** — reemplaza los datos actuales por los del archivo.

El respaldo JSON sigue disponible como copia adicional o exportación manual.
Los PDF, DOCX y XLSX de hasta 25 MB se guardan en **tu propio Google Drive**,
en una carpeta `BPA-Plus` que la app crea sola. El JSON contiene sus
referencias (el id de Drive de cada archivo), no una copia binaria.

## Estructura

```
BPA-Plus/
├─ index.html            Shell de la app
├─ styles.css             Sistema de diseño (tokens, claro/oscuro, impresión)
├─ manifest.json          Manifiesto PWA
├─ sw.js                  Service worker (cache-first, offline)
├─ icons/                 Iconos de la app
├─ autoinspecciones/       Sub-programa independiente para llenar el acta fuera de la app
├─ worker/                Worker de Cloudflare: genera las evaluaciones (guarda la clave de Anthropic)
└─ js/
   ├─ domain.js           Lógica de negocio pura (estados, fechas, clasificación, puntaje)
   ├─ config.js           Configuración pública de Firebase y URL del worker
   ├─ cloud.js            Firebase Auth, Firestore y caché offline
   ├─ auth.js             Pantalla de cuenta y recuperación de contraseña
   ├─ db.js               Datos, migración local y exportar/importar
   ├─ ui.js                Componentes (notas, diálogos, panel, hoja de acciones, buscador)
   ├─ formatos.js         Formatos propios de cada droguería (lectura, configuración, llenado)
   ├─ actas.js             Generación de actas imprimibles
   ├─ retiro.js           Simulacro de retiro de mercado: los diez documentos del expediente
   ├─ drive.js            Google Drive: escaneo, importación y guardado de archivos
   ├─ views.js             Vistas y formularios
   ├─ app.js               Estado, enrutado, chrome, arranque
   ├─ nucleo.js            Puente con el núcleo en Rust (si no carga, se usa el JS)
   └─ rust/bpa_nucleo.wasm Núcleo compilado (no editar: sale de rust/)
rust/                     Núcleo en Rust: fechas, estados, códigos, cronograma, retiro y actas
movil-app/ → movil/       App móvil (Svelte + Vite) y su compilado
```

### Núcleo en Rust

Las reglas de `domain.js`, `retiro.js`, `actas` y `drive.js` (códigos y cronograma) se calculan solo
en `js/rust/bpa_nucleo.wasm`, en la web, el sub-programa y el móvil. Las versiones JS se retiraron el
11/12/2026, después de dar lo mismo con el respaldo real (2302 casos). La app espera al wasm antes
de pintar; si no carga, avisa que hay que recargar.

Para cambiar una función del núcleo: ajustar o agregar sus casos en `rust/casos/<función>.json`
(entrada → salida esperada), cambiar `rust/src/` y comprobar:

```powershell
cargo test --manifest-path rust\Cargo.toml
& rust\compilar.cmd
node rust\probar-puente.mjs
node test_drive_codigos.js
```

`compilar.cmd` deja el wasm en `js/rust/`. Al publicar hay que subir el `CACHE` de `sw.js`
y compilar `movil/` (`npm --prefix movil-app run build`).

Los scripts se cargan con `<script>` clásicos (sin módulos ES), así que
funciona igual abriendo el archivo local o servida como PWA.

## Privacidad

Los registros se almacenan en el proyecto Firebase `bpa-db`, aislados por el
UID de la cuenta. La configuración web de Firebase es pública por diseño; la
protección real está en Authentication y `firestore.rules`. Los archivos pasan
por el worker de BPA Plus (Cloudflare) camino a tu Drive: el worker exige la sesión
de la cuenta que conectó Drive y no guarda los archivos, solo el permiso de Google.

La lectura de archivos carga Mammoth, SheetJS y PDF.js desde CDN la primera vez
que los necesita.
