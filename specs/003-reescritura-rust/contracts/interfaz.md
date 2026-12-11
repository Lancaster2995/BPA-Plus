# Contrato: dónde queda cada función en la interfaz del boceto

Referencia visual: [`boceto.html`](../boceto.html). La app es una calca en apariencia (tokens de
color, Inter, radios, espaciado, estados) y en organización. Esta tabla manda para todo lo que el
boceto no dibuja. Cada fila se comprueba con clics a 1920 y 375 px (US6).

Abreviaturas: **Lateral** = barra lateral (en 375 px: barra superior, barra inferior y hoja
«Más»). **Pie** = pie de la barra lateral. **Cab.** = acciones de la cabecera de la sección.
**Ficha** = panel derecho de un elemento (en 375 px, a pantalla completa).

## Global

| Función actual | Dónde va | Estado |
|---|---|---|
| Siete secciones | Lateral (boceto) | En boceto |
| Cambiar droguería | Selector de droguería del lateral (boceto) | En boceto |
| Nueva droguería | Menú del selector de droguería (boceto) | En boceto |
| Editar droguería actual, Eliminar droguería | Menú del selector de droguería | Se adapta |
| Editar criterios de clasificación | Menú del selector de droguería | Se adapta |
| Siglas de los códigos | Menú del selector de droguería | Se adapta |
| Alertas de todas las droguerías (campana con número) | Pie, botón «Alertas» con el número de pendientes; abre panel a la derecha | Se adapta |
| Tema claro / oscuro | Pie, botón «Tema» (el oscuro usa la paleta oscura de `gusto.md`) | Se adapta |
| Mi cuenta (estado de sincronización, sin conexión) | Pie, línea «Sincronizado / Sin conexión» (boceto), y al tocarla, menú de cuenta | En boceto + se adapta |
| Activar avisos en este equipo | Menú de cuenta | Se adapta |
| Exportar respaldo, Importar respaldo | Pie, «Respaldo» abre menú con las dos | En boceto + se adapta |
| Importar cronograma | Pie (boceto) y cabecera de Capacitaciones y Autoinspecciones | En boceto |
| Buscador de comandos (Ctrl+K) | Sin botón visible, como hoy; con el estilo de menú del boceto | Se adapta |
| Cerrar sesión | Pie (boceto) | En boceto |
| Vincular a Google Drive | Se pide al tocar «Escanear carpeta BPA» si no hay vínculo | Se adapta |
| Botón «Nuevo» de la barra superior | — | **Se quita: redundante** con la acción primaria de cada cabecera y con Ctrl+K |

## Panorama

| Función actual | Dónde va | Estado |
|---|---|---|
| Vencimientos próximos | Listas «Vencido / Este mes / Próximo» con «Abrir» (boceto) | En boceto |
| Qué hacer ahora | Mismas listas (boceto) | En boceto |
| Puntaje de cumplimiento (faro, %) | — | **Se quita: redundante** con las listas, que dicen qué falta y dónde; `scoreCumplimiento` sigue en el núcleo por si se pide de vuelta |
| Indicadores clave | — | **Se quita: redundante** con las listas (mismos datos) |

## Documentos

| Función actual | Dónde va | Estado |
|---|---|---|
| Lista agrupada por criterio, buscar, filtrar por estado | Tabla con buscador y filtro (boceto); el grupo por criterio va como fila de título dentro de la tabla | En boceto + se adapta |
| Nuevo documento | Cab. (boceto) | En boceto |
| Escanear carpeta BPA (y clasificar con Claude) | Cab. y propuesta en panel (boceto) | En boceto |
| Biblioteca documental (plantillas / registros) | Sección «Biblioteca documental» dentro de la ficha de cada documento (no es filtro) | Se adapta |
| Ficha: datos, abrir en Drive, editar, eliminar | Ficha (boceto) | En boceto |
| Anexos, versiones anteriores (descargar, eliminar) | Ficha, secciones «Anexos» y «Versiones anteriores» | Se adapta |

## Documentos de inspección

| Función actual | Dónde va | Estado |
|---|---|---|
| Listados, Resoluciones BPA, Documentos del almacén; subir, abrir, agregar otro | Como en el boceto | En boceto |
| Descargar, eliminar archivo | Menú de cada fila | Se adapta |

## Información del almacén

| Función actual | Dónde va | Estado |
|---|---|---|
| Todos los campos de la ficha actual | Formulario por secciones (boceto); los campos que el boceto no muestra entran en la sección que les toca | En boceto + se adapta |

## Capacitaciones

| Función actual | Dónde va | Estado |
|---|---|---|
| Cronograma por mes con estado | Listas por mes (boceto) | En boceto |
| Nueva capacitación, Importar cronograma, Formato de asistencia | Cab. (boceto) | En boceto |
| Editar, participantes y notas, Marcar realizada, Evaluación | Ficha de la capacitación (clic en la fila) | Se adapta |
| Material (subir, agregar), Crear diapositiva | Ficha, sección «Material» | Se adapta |
| Acta de asistencia, Formatos llenados | Ficha, sección «Actas» con «Imprimir» | Se adapta |

## Autoinspecciones

| Función actual | Dónde va | Estado |
|---|---|---|
| Acta REGISTRO_004 por secciones con Sí/No y observación, imprimir | Vista del acta (boceto) | En boceto |
| Formato para sub-programa, Cargar acta llenada | Cab. del acta (boceto) y pestaña «Sub-programa» | En boceto |
| Cronograma, Programar autoinspección, Registrar resultado, Realizadas | Pestaña «Programa» (filtro arriba como en Documentos) | Se adapta |
| Actas de inspección, Nueva acta, actas vinculadas | Pestaña «Actas» | Se adapta |
| Archivos de la autoinspección, Descargar todo (ZIP) | Ficha de la autoinspección | Se adapta |
| Formato propio | Cab., botón «Formato propio» | Se adapta |
| Importar cronograma de autoinspecciones | Cab. de la pestaña «Programa» | Se adapta |

## Retiro de mercado

| Función actual | Dónde va | Estado |
|---|---|---|
| Lista de simulacros y retiros | Tabla (boceto) | En boceto |
| Simulacro de retiro (nuevo) | Cab. (boceto) | En boceto |
| Detalle: destinatarios, recuperado, diez documentos, imprimir uno o los diez | Detalle (boceto) | En boceto |
| Editar simulacro, agregar destinatario | Cab. del detalle «Editar» (boceto) | En boceto |
| Traer lote de LogisticS | Dentro del formulario de simulacro, junto a producto y lote | Se adapta |
| Cargar expediente (retiro cargado a mano), editarlo | Cab. de la lista, botón secundario «Cargar expediente» | Se adapta |
| Archivo por documento (cargar, quitar), Descargar todos (ZIP) | Ficha «Expediente · 10 documentos»: menú por fila y botón al pie | Se adapta |

## Formularios y diálogos

Todos los formularios (documento, capacitación, droguería, simulacro, formato propio, revisar
cronograma) toman el estilo de campos del boceto: etiqueta visible, altura igual, error junto al
campo. Los que hoy son modales grandes y requieren navegar (formato propio, revisar cronograma)
pasan a página completa (`gusto.md`: sin modales para tareas que requieren navegación).
