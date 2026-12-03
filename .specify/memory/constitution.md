# Constitución de BPA Plus

Gestión de Buenas Prácticas de Almacenamiento en una o varias droguerías, para una sola persona:
documentos, inspección, capacitaciones, autoinspecciones (REGISTRO_004) y retiro de mercado.
Producción: `bpa-db.web.app` (web) y `bpa-db.web.app/movil/`. Referencia: `README.md` y
`ESTADO.md`.

## Principios

### I. Costo cero: Firebase Spark (NO NEGOCIABLE)
El proyecto `bpa-db` se queda en plan Spark: sin Cloud Functions ni Cloud Storage. Una spec que
los necesite propone otra forma o se le pregunta al usuario.

### II. Una persona, varias droguerías
Una sola cuenta; los datos se separan por droguería. Las droguerías no son usuarios. Sin PIN desde
el 25/11/2026: basta la sesión de Firebase.

### III. Documentos derivados no se contradicen
Lo que se imprime sale de un solo registro (p. ej. el retiro de mercado arma sus diez documentos
desde un registro, y orden y conciliación salen del mismo stock). Ningún documento guarda un
número que pueda calcularse.

### IV. Formatos oficiales tal cual
Los checklists y registros DIGEMID se reproducen como el formato original (secciones, ítems,
severidades). Los formatos propios de cada droguería se respetan.

### V. Entrada desde Sentinel por Drive
Sentinel solo prepara la carpeta «BPA Plus» del cliente; BPA Plus la escanea («Escanear carpeta
BPA»). No hay API entre las dos.

### VI. Regresión antes de dar por hecho
`cd ../bpa-plus-test && node regression.js` (sin pipe, o con `timeout 240`) imprime `OK`. Si falla
una vez, es un fallo de verdad. Web y móvil se prueban las dos cuando el cambio toca a ambas.

## Stack y restricciones

Web estática (`index.html`, `js/*.js`) + Firebase Auth + Firestore con caché offline;
sub-programa `autoinspecciones/` sin cuenta ni nube; móvil en `movil-app/`. Se publica solo en
Firebase Hosting (GitHub Pages desactivado). Repo privado `Lancaster2995/BPA-Plus`, rama `main`.

## Reglas comunes del portafolio

- **Probado como lo usaría el usuario.** Nada se entrega sin probarlo de punta a punta con clics y
  teclado reales, al ancho de su PC (≈1920 px) y a 375 px. Lo que no se pudo probar se dice.
- **Función desconocida: buscar antes de escribir.** Se comparan 2 o 3 proyectos que ya la
  resolvieron (activos, licencia permisiva, uso real). Una dependencia nueva se pregunta antes.
- **Reusar el portafolio.** Antes de construir algo se mira si otra app (DataX, Elyseum, BPA Plus,
  LogisticS, Cosmic, Sentinel) ya lo resolvió.
- **No elegir servicios sin preguntar** (Supabase, Firebase, Fly, etc.): se proponen opciones.
- **Concepto entre apps**: manda `Desktop/Claude Core/MAPA.md` y la skill `/cambio`; un cambio de
  concepto se aplica en todas las versiones que lista (web, móvil, otras apps).
- **Interfaz**: la spec va antes del boceto; el boceto tiene la identidad de esta app y, una vez
  aprobado, se aplica completo. Cada función tiene su botón, su estado y su salida.
- **Publicar por ronda**, no por cambio: se trabaja y verifica en local, y se publica al cerrar la
  ronda o cuando el usuario dice «publica».

## Gobierno

Esta constitución manda sobre specs, planes y tareas de Spec Kit en este repo. Si un plan la
contradice, se corrige el plan o se pide al usuario que cambie la constitución. Los detalles de
operación viven en los documentos que cita cada principio; esta página no los repite.
Enmiendas: las aprueba el usuario; se sube la versión (MAJOR si se quita o cambia un principio,
MINOR si se agrega, PATCH si solo se aclara).

**Version**: 1.0.0 | **Ratified**: 2026-11-27 | **Last Amended**: 2026-11-27
