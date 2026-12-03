# Research: Escaneo de documentos flexible

## 1. Por dónde llega Claude con el plan del usuario

- **Decision**: ruta nueva `POST /clasificar` en el runner que ya existe (`runner/diapositivas.mjs`,
  `127.0.0.1:8787`), que lanza `claude -p` con la suscripción de Claude Code de la PC.
- **Rationale**: el navegador no puede usar la suscripción por sí solo; el runner ya resolvió
  CORS, red privada de Chrome (`Access-Control-Allow-Private-Network`), orígenes permitidos y el
  borrado de `ANTHROPIC_API_KEY` del entorno (con esa variable `claude` cobra por token sin avisar).
- **Alternatives considered**: worker de Cloudflare con la API (cobra por token; el usuario lo
  descartó); un runner nuevo aparte (dos ventanas que abrir para lo mismo); Gemini Nano (no es
  Claude; queda como ayuda sin conexión).

## 2. Cómo se llama a `claude` (Claude Code 2.1.327)

- **Decision**: `claude -p <pedido> --output-format json --json-schema <esquema> --tools ""
  --strict-mcp-config --model haiku --no-session-persistence --setting-sources project
  --system-prompt <sistema>`, con `cwd` en una carpeta vacía del runner y sin `ANTHROPIC_API_KEY`
  ni `ANTHROPIC_AUTH_TOKEN` en el entorno.
- **Rationale**: sin herramientas (`--tools ""`) el texto de un documento no puede hacer que el
  agente ejecute nada; `--json-schema` valida la salida; `--setting-sources project` en una carpeta
  vacía evita los hooks y plugins del usuario; Haiku es rápido y gasta poco del límite.
- **Alternatives considered**: `--bare` (rechazado: en ese modo la autenticación es solo
  `ANTHROPIC_API_KEY`, nunca la suscripción); Sonnet u Opus (más lentos y gastan más para una
  tarea de clasificación).
- **Verificado el 2026-12-02**: la invocación corre en ~0,6 s hasta autenticar. El login del CLI de
  esta PC venció («this login reached its time limit»).
- **Verificado el 2026-12-03** con `CLAUDE_CODE_OAUTH_TOKEN` (`claude setup-token`): la salida llega
  en `structured_output` (objeto validado contra el esquema) y también en `result` (el mismo JSON
  como texto). El runner usa `structured_output` y cae a `result`. Una tanda de 2 documentos tardó
  9,4 s.

## 3. Autenticación del runner

- **Decision**: el runner sirve con cualquiera de los dos: el login normal (`claude auth login`)
  o un token largo (`claude setup-token` → variable `CLAUDE_CODE_OAUTH_TOKEN`), que el runner no
  borra del entorno. El quickstart recomienda el token: el runner corre sin nadie al teclado.
- **Rationale**: es lo que indica el propio error del CLI para trabajos desatendidos.
- Si `claude` responde un error de autenticación, el runner devuelve 503 con un mensaje que lo
  dice; la app cae a reglas locales y avisa una vez.

## 4. Tandas, tiempos y cola

- **Decision**: tandas de hasta 15 documentos, extracto de 1.200 caracteres por documento (el
  comienzo: código, título, área y versión van arriba), una tanda a la vez en una cola propia de
  clasificación (las diapositivas tardan minutos y no deben frenarla). Tope de 120 s por tanda en
  el runner; el cliente, si una tanda falla, la clasifica con reglas locales y sigue.
- **Rationale**: 50 documentos = 4 tandas; con Haiku cada una debería rondar 15–30 s → menos de
  3 min (SC-004). Una llamada por documento serían 50 arranques del CLI.
- **Alternatives considered**: tandas en paralelo (más rápido, pero dos procesos gastando el
  límite a la vez; se agrega si las 4 tandas no entran en 3 min).

## 5. Saber si Claude está disponible

- **Decision**: `GET /salud` del runner con 1,5 s de tope al abrir el panel de escaneo. No
  prueba la autenticación (eso gastaría uso en cada apertura): un fallo de login aparece en la
  primera tanda y se informa.
- **Rationale**: SC-005, sin runner el escaneo no espera.

## 6. Reglas locales más flexibles

- **Decision**:
  - Códigos: en el **nombre del archivo y la carpeta** (no en el texto, donde «llenar el formato 3»
    es prosa) se aceptan minúsculas y espacios si la primera sigla es conocida (de la app o de la
    droguería) y el número parece de código (1–3 cifras o con ceros: `12`, `012`, no `2019`).
  - Tipo: sinónimos (procedimiento/PNT/SOP → POE; planilla/ficha/formulario → Formato;
    guía/instrucción → Instructivo; política, programa, plan, protocolo) más los criterios y las
    siglas de tipo de la droguería; se mira el nombre, después la carpeta, después el comienzo
    del texto.
  - Área: si el nombre o la carpeta nombran un área conocida (siglas de área de la app o de la
    droguería), se toma esa.
- **Rationale**: cubre los casos de la spec sin aflojar los que la regresión protege
  (COVID-19, DS-014-2011, año suelto, una letra sola).

## 7. Código asignado

- **Decision**: para un borrador sin código válido: prefijo = el más usado entre los documentos
  guardados del mismo tipo (p. ej. `POE-ALM`); si no hay, sigla de tipo (la que proponga Claude,
  o la de la droguería/app con 2–4 letras, o las 3 primeras letras del tipo; `DOC` para «Otro») +
  sigla del área si se conoce. Número = mayor usado con ese prefijo (guardados y lote) + 1.
  Marca `_asignado`; aparece en «Revisar» pero no bloquea.
- **Rationale**: mantiene un código único por documento sin frenar el lote (aclaración 1).

## 8. Criterio nuevo

- **Decision**: si Claude devuelve una categoría que ningún criterio nombra, se ofrece en el paso
  previo a la revisión (el mismo diálogo de siglas nuevas), con casilla marcada; aceptada, se
  suma a `dg.criterios`; si no, el documento queda en «Otros» (aclaración 2).

## 9. Botón

- **Decision**: «Escanear documentos» en la cabecera de Documentos (`data-action="escanear"`),
  fuera del menú de la cuenta; la paleta de comandos y el aviso «Droguería creada» usan la misma
  etiqueta.
