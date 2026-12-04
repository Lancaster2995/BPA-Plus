# Feature Specification: BPA Plus reescrita en Rust

**Feature Branch**: `003-reescritura-rust` (la spec no crea rama)

**Created**: 2026-12-03

**Status**: Draft (aclarada)

**Input**: User description: "reescribe la app en rust y spec kit, dame el html boceto"

## Alcance de hoy (inventario del 2026-12-03)

La app actual es web estática (`index.html` + `js/*.js`, ~580 KB), móvil en `movil-app/` (React),
sub-programa `autoinspecciones/`, un Worker de Cloudflare (lectura con IA y avisos push) y un
runner local (`runner/diapositivas.mjs`, diapositivas y clasificación con Claude Code). Los datos
viven en Firestore bajo `users/{uid}/{store}` con los stores `droguerias`, `documentos`,
`documentosInspeccion`, `capacitaciones`, `inspecciones`, `actas`, `retiros` y `meta`.

| Parte | Qué hace | Entra en la reescritura |
|---|---|---|
| Web (`js/`) | Las siete secciones, escaneo de carpeta BPA, formatos propios, impresión | La lógica de dominio sí; las pantallas siguen en la web actual |
| Móvil (`movil-app/`) | Consulta y operación en el teléfono | Se queda en React y usa la misma lógica que la web |
| Sub-programa `autoinspecciones/` | Acta sin cuenta ni nube, por archivo | Sí |
| Worker (Cloudflare) | Lectura con IA, avisos push | Sí, mismo servicio gratuito |
| Runner local | Diapositivas y clasificación con Claude Code | Sí |

## Clarifications

### Session 2026-12-03

- Q: ¿Cómo se entrega la versión en Rust? → A: Solo la lógica pesada pasa a Rust; la app sigue siendo la web de `bpa-db.web.app` con Firebase y caché sin conexión (no hay SDK oficial de Firebase para Rust en el navegador).
- Q: ¿Qué pasa con el móvil? → A: Se queda en React y usa la misma lógica en Rust que la web.
- Q: ¿Interfaz igual o rediseñada? → A: (corregido el 2026-12-03) Calca del boceto en apariencia y organización, en web y móvil, sin perder ni ocultar funciones; las que el boceto no muestra se adaptan a su estilo. Solo se quita lo redundante, listado en `contracts/interfaz.md`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Mismo trabajo diario, sin notar la mudanza (Priority: P1)

La persona responsable abre BPA Plus en su PC, inicia sesión con la misma cuenta y encuentra sus
droguerías, documentos, capacitaciones, actas y retiros exactamente como los dejó. Recorre las
siete secciones (Panorama, Documentos, Documentos de inspección, Información del almacén,
Capacitaciones, Autoinspecciones, Retiro de mercado) y cada botón que usaba sigue ahí y hace lo
mismo.

**Why this priority**: una reescritura que pierde datos o funciones es un retroceso; esto es lo
mínimo para poder reemplazar la versión actual.

**Independent Test**: con la cuenta real (en una copia de los datos), abrir la versión nueva y la
actual lado a lado y comparar sección por sección: mismos registros, mismos estados calculados
(vigente / por vencer / vencido), mismas fechas.

**Acceptance Scenarios**:

1. **Given** una cuenta con datos de la versión actual, **When** inicio sesión en la nueva,
   **Then** veo las mismas droguerías y, en cada una, los mismos registros sin migrar nada a mano.
2. **Given** un documento con próxima revisión en 20 días, **When** abro Documentos, **Then** su
   estado es «Por vencer», igual que en la versión actual.
3. **Given** que edito una capacitación en la versión nueva, **When** abro la actual (o el móvil),
   **Then** veo el cambio: las dos leen y escriben los mismos datos durante la transición.
4. **Given** que estoy sin conexión después del primer acceso, **When** abro la app, **Then** sigo
   viendo y editando, y los cambios se sincronizan al volver la red.

---

### User Story 2 - Documentos impresos idénticos (Priority: P1)

Las actas REGISTRO_004 (15 secciones, 291 ítems con su severidad), las actas de asistencia, los
diez documentos del retiro de mercado y los formatos propios de cada droguería salen igual que hoy.

**Why this priority**: es lo que se entrega a DIGEMID (constitución IV); un cambio de formato es un
riesgo de observación.

**Independent Test**: imprimir a PDF los mismos registros en ambas versiones y comparar página por
página.

**Acceptance Scenarios**:

1. **Given** un acta REGISTRO_004 llenada, **When** la imprimo, **Then** el PDF tiene las mismas
   secciones, ítems, severidades, respuestas y observaciones que el de la versión actual.
2. **Given** un simulacro con dos destinatarios, **When** imprimo los diez documentos, **Then**
   orden de retiro y conciliación muestran las mismas cantidades, derivadas del stock declarado
   (constitución III), y todos llevan la marca SIMULACRO.
3. **Given** una droguería con formato propio de asistencia, **When** imprimo un acta de
   capacitación, **Then** sale con ese formato llenado como hoy.

---

### User Story 3 - Escanear la carpeta BPA de Drive (Priority: P2)

Desde Documentos, «Escanear carpeta BPA» lee la carpeta que preparó Sentinel y propone los
documentos con código, revisión, versión y vigencia, como hoy (incluidos códigos tipo
«POE ALM N°001 REVISION 07» y `F-ALM-002`), con la opción de clasificar con Claude por el runner.

**Why this priority**: es la entrada principal de documentos (constitución V), pero se puede
seguir usando la versión actual mientras tanto.

**Independent Test**: escanear la misma carpeta con ambas versiones y comparar la lista propuesta.

**Acceptance Scenarios**:

1. **Given** una carpeta BPA con DOCX, DOC y PDF, **When** la escaneo, **Then** la lista propuesta
   coincide con la de la versión actual en códigos, revisiones y vigencias.
2. **Given** que el runner local no está encendido, **When** pido clasificar con Claude, **Then**
   veo el aviso de cómo iniciarlo, como hoy, y el escaneo normal sigue funcionando.

---

### User Story 4 - Sub-programa de autoinspecciones (Priority: P3)

El formato de la droguería se descarga, se llena sin cuenta en otro equipo y vuelve como acta.

**Independent Test**: descargar un formato desde la versión nueva, llenarlo en el sub-programa
nuevo, cargarlo de vuelta y ver el acta en la droguería. Un formato descargado de la versión actual
también se puede abrir.

**Acceptance Scenarios**:

1. **Given** un formato descargado de la versión actual, **When** lo abro en el sub-programa
   nuevo, **Then** se llena y se carga de vuelta sin errores.

---

### User Story 5 - En el teléfono (Priority: P3)

Las funciones que hoy tiene el móvil (spec 002) siguen disponibles en el teléfono, en una columna
y con navegación táctil.

**Acceptance Scenarios**:

1. **Given** el teléfono a 375 px, **When** abro cualquier sección, **Then** nada se corta ni
   desborda y cada acción está al alcance.

---

### User Story 6 - Interfaz del boceto (Priority: P2)

La persona abre la web y el móvil y los ve como el boceto aprobado: barra lateral azul marino, siete
secciones, «qué hacer ahora» en Panorama, fichas a la derecha, acta por secciones y barra inferior
en el celular. Cada botón que usaba sigue existiendo, en el lugar que indica el mapa de funciones.

**Independent Test**: recorrer `contracts/interfaz.md` fila por fila con clics a 1920 y 375 px:
cada función se encuentra donde dice y hace lo mismo que hoy.

**Acceptance Scenarios**:

1. **Given** la web a 1920 px, **When** comparo cada sección con `boceto.html`, **Then** coinciden
   colores, letra, espaciado, orden de bloques y ubicación de acciones.
2. **Given** una función que el boceto no muestra (p. ej. «Traer lote de LogisticS»), **When** la
   busco, **Then** está donde lo dice el mapa y con el estilo del boceto.
3. **Given** el teléfono a 375 px, **When** uso la web o el móvil, **Then** veo la barra inferior
   con cuatro secciones y «Más», sin cortes ni desbordes.

---

### Edge Cases

- Registros guardados por versiones viejas con campos que ya no existen o faltan: se muestran y se
  pueden editar sin perder el campo desconocido.
- Respaldos exportados por la versión actual («Exportar respaldo»): se importan en la nueva.
- Dos pestañas o dos equipos editando el mismo registro: gana el último guardado, como hoy.
- Cronogramas XLSX con meses fusionados y filas duplicadas: se importan igual que hoy.
- Navegador sin soporte para la versión nueva: aviso claro y enlace a la versión actual mientras
  dure la transición.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: La versión nueva DEBE ofrecer todas las funciones de la web actual listadas en el
  README (las siete secciones, importar cronograma, exportar/importar respaldo, formatos propios,
  escaneo de carpeta BPA, impresión) con el mismo resultado.
- **FR-002**: DEBE leer y escribir los mismos datos en el mismo lugar que la versión actual, sin
  migración y sin pérdida, para que ambas convivan durante la transición.
- **FR-003**: DEBE conservar campos desconocidos de los registros al guardarlos.
- **FR-004**: DEBE seguir funcionando sin conexión después del primer acceso.
- **FR-005**: Los documentos impresos DEBEN coincidir con los de la versión actual (contenido y
  orden); ningún número calculable se guarda (constitución III).
- **FR-006**: DEBE seguir en costo cero: sin servicios pagos ni planes que pidan tarjeta
  (constitución I).
- **FR-007**: El sub-programa DEBE abrir formatos de la versión actual y producir actas que la
  versión actual también pueda cargar.
- **FR-008**: La app DEBE seguir siendo la web de `bpa-db.web.app` (y su móvil). Lo que pasa a
  Rust es la lógica de dominio: lectura de códigos, revisiones y vigencias del escaneo; estados
  vigente / por vencer / vencido; cálculo del retiro y la conciliación; armado de actas. Firebase,
  la caché sin conexión y las pantallas siguen como están.
- **FR-009**: La interfaz DEBE ser una calca de `boceto.html` en apariencia y organización (barra
  lateral, cabeceras, listas, fichas a la derecha, acta por secciones, barra inferior con «Más» a
  375 px). Toda función actual DEBE seguir disponible: las que el boceto no muestra se ubican según
  `contracts/interfaz.md`. Solo se quitan las redundantes que ese archivo nombra.
- **FR-015**: El móvil (`movil-app/`) DEBE tomar la misma apariencia que la vista de 375 px del
  boceto, sin perder sus funciones actuales.
- **FR-013**: Web y móvil DEBEN usar la misma lógica en Rust, de modo que den el mismo resultado
  con los mismos datos.
- **FR-014**: Cada pieza se reemplaza por separado y solo después de que su comprobación de
  paridad pase; mientras tanto la versión JS de esa pieza sigue activa.
- **FR-010**: Cada sección DEBE tener sus estados vacío, cargando, error y éxito.
- **FR-011**: DEBE existir una comprobación de paridad que compare, con los mismos datos, la
  salida de la versión actual y la nueva (estados calculados, retiro, escaneo, impresión).
- **FR-012**: La versión actual NO se retira hasta que la paridad pase y el usuario lo apruebe.

### Key Entities

- **Droguería**: razón social, nombre comercial, RUC, direcciones, director técnico, tipo de
  almacenamiento, criterio de clasificación y formatos propios.
- **Documento**: código, título, tipo (POE, formato, instructivo, registro, manual), versión,
  área, próxima revisión; estado calculado.
- **Documento de inspección**: requerido u otro, en Listados, Resoluciones BPA o Documentos del
  almacén.
- **Capacitación**: fecha, tema, participantes con nota, estado calculado.
- **Inspección / Acta**: programa de autoinspección y acta REGISTRO_004 con respuestas por ítem.
- **Retiro**: producto, lote, ingreso, destinatarios con entregado y stock; los diez documentos se
  derivan de él.
- **Meta**: preferencias y datos de la cuenta.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100 % de los registros de la cuenta real aparecen en la versión nueva con los
  mismos datos y estados calculados.
- **SC-002**: Los PDF de actas, asistencia y los diez documentos de retiro coinciden con los de la
  versión actual en 10 de 10 casos de prueba.
- **SC-003**: El escaneo de la carpeta BPA de prueba propone la misma lista que la versión actual.
- **SC-004**: La app abre y muestra Panorama en menos de 2 s en la PC del usuario (hoy: medir
  antes de empezar) y cada sección cambia en menos de 300 ms.
- **SC-005**: Costo mensual de servicios: 0.
- **SC-006**: Todas las pantallas se usan sin cortes a ≈1920 px y a 375 px.

## Assumptions

- «Reescribir en Rust» se hace por partes, verificando cada una contra la versión actual antes de
  la siguiente; las dos versiones conviven hasta el visto bueno.
- Se mantiene Firebase Auth y Firestore (plan Spark): no se cambia de servicio sin preguntar.
- El Worker y el runner siguen siendo necesarios por las mismas razones (clave de la API fuera del
  navegador; Claude Code en la PC).
- La regresión `../bpa-plus-test/regression.js` sigue valiendo para la versión actual y se usa
  como referencia de comportamiento.
- El boceto (y por tanto la app) respeta la identidad de BPA Plus (barra lateral azul marino, acento `#2370A1`) y las
  reglas de `feedback/gusto.md`.
