# Feature Specification: Archivos de Drive con solo la sesión de BPA Plus

**Feature Branch**: `006-drive-con-sesion` (la spec no crea rama)

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "me es imposible acceder a los archivos de bpa plus, sin colocar mi correo en una pc, pero se supone que al logear al programa ya debo tener esa autorizacion sin necesidad de solicitar a drive"

## Alcance de hoy

Iniciar sesión en BPA Plus (correo y contraseña) no da acceso a los archivos. Los archivos viven
en el Google Drive de la cuenta dueña (la carpeta de BPA Plus y la carpeta «BPA Plus» que prepara
Sentinel), y cada navegador tiene que pedirle a Google su propio permiso: en una PC o un teléfono
nuevo aparece la ventana de Google y hay que escribir el correo. Ese permiso dura una hora y solo
vale en ese navegador. Así, el usuario ya inició sesión en BPA Plus y todavía no puede abrir un
POE.

Con este cambio, BPA Plus guarda **una sola vez** la autorización de la cuenta de Google dueña de
los archivos, y desde entonces toda acción con archivos (ver, leer, escanear, importar, subir,
reemplazar, renombrar, borrar, descargar) funciona con la sesión de BPA Plus, en web y en móvil,
en cualquier equipo, sin volver a pedir Google.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Abrir un documento en una PC nueva sin Google (Priority: P1)

El usuario entra a BPA Plus desde una PC donde nunca usó Google (otra oficina, una PC prestada) o
desde su teléfono, inicia sesión con su correo y contraseña de BPA Plus y abre un POE, un anexo o
un material de capacitación. El archivo se abre en el lector como siempre, sin ninguna ventana de
Google.

**Why this priority**: es el problema que hoy lo bloquea: no puede ver sus propios documentos.

**Independent Test**: en una ventana de incógnito (sin sesión de Google), iniciar sesión en BPA
Plus y abrir un documento con archivo: se ve su contenido y no aparece ninguna ventana ni aviso de
Google.

**Acceptance Scenarios**:

1. **Given** una PC sin sesión de Google y la autorización ya guardada, **When** el usuario inicia
   sesión en BPA Plus y abre un documento, **Then** el archivo se muestra sin pedir correo de
   Google.
2. **Given** la misma situación en el teléfono (`/movil/`), **When** abre un archivo, **Then** se
   muestra igual, sin pedir Google.
3. **Given** que pasaron más de una hora o varios días desde la última vez, **When** abre un
   archivo, **Then** se abre sin pedir nada (no hay permiso que «venza» para el usuario).
4. **Given** el usuario pulsa «Descargar», **When** termina, **Then** recibe el archivo sin pasar
   por Google.

---

### User Story 2 - Escanear, importar y subir sin Google (Priority: P1)

Desde cualquier equipo, con solo la sesión de BPA Plus, el usuario escanea la carpeta «BPA Plus»
que preparó Sentinel (eligiendo el cliente), importa documentos y cronogramas, sube un archivo
nuevo, reemplaza la versión vigente, renombra y borra archivos. Todo queda en el mismo Drive de
siempre, y Sentinel y las demás apps lo siguen viendo igual.

**Why this priority**: sin esto, la PC nueva sirve solo para mirar; el trabajo diario (cargar
documentos) sigue atado a un navegador con Google.

**Independent Test**: en incógnito, escanear la carpeta BPA de un cliente y subir un archivo a un
documento; luego verificar en el Drive de la cuenta dueña que el archivo está en la carpeta de
siempre.

**Acceptance Scenarios**:

1. **Given** la autorización guardada, **When** el usuario pulsa «Escanear carpeta BPA»,
   **Then** ve la lista de clientes y los documentos de la carpeta elegida, sin Google.
2. **Given** un documento, **When** sube o reemplaza su archivo, **Then** el archivo queda en la
   carpeta de BPA Plus del Drive dueño, con el mismo nombre y ubicación que hoy.
3. **Given** un archivo que Sentinel movió a la carpeta «BPA Plus», **When** BPA Plus lo escanea,
   **Then** lo encuentra igual que hoy (el conector universal no cambia).

---

### User Story 3 - Autorizar la cuenta de Drive una sola vez (Priority: P2)

La primera vez (o si la autorización se pierde), el usuario ve en BPA Plus un aviso claro «Drive
no está conectado» con un botón «Conectar Google Drive». Lo pulsa, elige la cuenta dueña de los
archivos y acepta en Google. Desde ese momento, ningún equipo vuelve a pedirlo. En Ajustes ve con
qué cuenta de Google está conectado Drive y puede desconectarlo o cambiarla.

**Why this priority**: es un paso único y del dueño; sin él nada de lo anterior funciona, pero se
hace una vez.

**Independent Test**: sin autorización guardada, abrir un archivo muestra el aviso y el botón;
tras conectar, en otro navegador en incógnito el archivo se abre sin aviso.

**Acceptance Scenarios**:

1. **Given** que no hay autorización guardada, **When** el usuario intenta usar un archivo,
   **Then** ve «Drive no está conectado» y el botón «Conectar Google Drive», y nada falla en
   silencio.
2. **Given** que el usuario conecta la cuenta, **When** vuelve a intentar, **Then** funciona, y
   Ajustes muestra la cuenta conectada.
3. **Given** que el usuario pulsa «Desconectar» en Ajustes, **When** intenta abrir un archivo,
   **Then** vuelve a ver el aviso de la historia 3.1.
4. **Given** que la cuenta de Google retiró el permiso desde su lado, **When** el usuario usa un
   archivo, **Then** ve el mismo aviso para reconectar, no un error técnico.

---

### Edge Cases

- Sin internet: lo que el lector ya guardó para leer sin conexión sigue abriéndose; lo demás
  muestra «Sin conexión», no un pedido de Google.
- Sesión de BPA Plus vencida o cerrada: ningún archivo se entrega; se pide iniciar sesión en BPA
  Plus, no en Google.
- Archivo borrado o movido fuera del alcance de BPA Plus en Drive: aviso «El archivo ya no está en
  Drive» en esa ficha, sin romper la pantalla.
- Archivo grande (hasta el tope actual de 25 MB): se sube y se descarga completo.
- Varias acciones a la vez (escaneo con decenas de archivos): ninguna pide Google ni se cuelga
  por permisos.
- Equipos que ya tenían el permiso viejo de Google en el navegador: dejan de usarlo; no aparecen
  dos formas de conectar.
- El botón «Abrir en Drive» (abre drive.google.com) sigue dependiendo de la sesión de Google de
  ese navegador, porque es la página de Google, no BPA Plus.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Toda acción con archivos de BPA Plus (ver en el lector, descargar, descargar ZIP,
  escanear carpeta BPA, listar clientes de Sentinel, importar, leer cronogramas y formatos, subir,
  reemplazar, renombrar, borrar, exportar) MUST funcionar con solo la sesión de BPA Plus, sin
  ninguna ventana ni pedido de Google en el equipo del usuario.
- **FR-002**: El sistema MUST entregar o aceptar archivos solo a pedidos con una sesión de BPA
  Plus válida; sin sesión válida, rechaza el pedido.
- **FR-003**: La autorización de la cuenta de Google dueña MUST guardarse una sola vez, fuera del
  navegador del usuario y fuera del repositorio, y servir para todos sus equipos sin vencer para
  el usuario.
- **FR-004**: El alcance sobre Drive MUST seguir siendo el mismo de hoy: solo lo que crearon BPA
  Plus y Sentinel (la carpeta de BPA Plus y la carpeta «BPA Plus» de cada cliente), nunca el resto
  del Drive.
- **FR-005**: Los archivos MUST quedar en las mismas carpetas, con los mismos nombres y
  propiedades que hoy, de modo que Sentinel, Elyseum, DataX y las demás apps del conector
  universal no noten diferencia.
- **FR-006**: Si no hay autorización guardada o dejó de valer, el sistema MUST mostrar «Drive no
  está conectado» con el botón «Conectar Google Drive», en web y móvil.
- **FR-007**: Ajustes MUST mostrar la cuenta de Google conectada y dejar desconectarla o
  cambiarla.
- **FR-008**: El navegador del usuario MUST dejar de guardar permisos de Google para archivos;
  los permisos viejos guardados se descartan.
- **FR-009**: Web y móvil MUST comportarse igual (el móvil usa el mismo módulo de archivos).
- **FR-010**: Todo debe seguir en costo cero (principio I de la constitución): sin servicios de
  pago nuevos.
- **FR-011**: Los errores de Drive MUST llegar al usuario como mensajes claros en español
  («Drive no está conectado», «El archivo ya no está en Drive», «Sin conexión»), nunca como
  códigos técnicos.

### Key Entities

- **Autorización de Drive**: el permiso único de la cuenta de Google dueña de los archivos. Tiene
  la cuenta (correo) y el momento en que se conectó. Hay una sola para BPA Plus.
- **Sesión de BPA Plus**: la sesión de correo y contraseña de siempre; es la llave para usar la
  autorización.
- **Archivo**: el archivo de Drive referido por cada documento, anexo, registro o material (su id
  de Drive), igual que hoy.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En un equipo sin sesión de Google, el usuario abre un documento en menos de 10
  segundos desde que inicia sesión en BPA Plus, con 0 ventanas de Google.
- **SC-002**: En una semana de uso normal en 3 equipos distintos (PC, otra PC, teléfono), el
  usuario no ve ninguna vez la ventana de Google para archivos.
- **SC-003**: El 100 % de las acciones con archivos de hoy (lista de FR-001) funcionan en
  incógnito, en web y en móvil.
- **SC-004**: Un pedido de archivo sin sesión de BPA Plus no recibe nunca el archivo.
- **SC-005**: Sentinel encuentra y lee los archivos que subió BPA Plus igual que antes del cambio
  (0 archivos «perdidos» entre apps).
- **SC-006**: La regresión (`node regression.js`) imprime `OK` en web y móvil.

## Assumptions

- Una sola persona usa BPA Plus con una sola cuenta (constitución, principio II), así que «quien
  tenga sesión de BPA Plus puede ver los archivos» es exactamente el dueño; es un riesgo aceptado
  por el usuario el 2026-12-17.
- Los archivos están en el Drive de **una** cuenta de Google (la que usa Sentinel); no hay un
  Drive distinto por droguería.
- El servidor que ya tiene BPA Plus (el de la IA y los avisos, en el plan gratuito) puede hacer de
  intermediario y guardar la autorización como secreto; no se agrega un servicio nuevo.
- La autorización se pide con el mismo permiso angosto y la misma identidad de Google del conector
  universal (la de Sentinel); si hiciera falta una identidad nueva, se pregunta antes (MAPA.md,
  «Recepcion y envio universal de documentos»).
- Fuera de alcance: las otras apps (Sentinel, DataX, Elyseum, LogisticS, Cosmic) siguen pidiendo
  Google como hoy; si se quiere lo mismo en ellas, es otra spec por app.
- Fuera de alcance: «Abrir en Drive» en la página de Google.
