# Research

- **Decision**: reutilizar `js/retiro.js` importándolo en el móvil y exportar `recuperado`/`distribuida`.
  **Rationale**: Constitución III; el móvil ya importa así `domain.js`. **Alternatives**: copiar las
  fórmulas en `data.js` (descartado: dos reglas que pueden divergir).
- **Decision**: 5 destinos con «Más». **Rationale**: 5 es el máximo de la guía de Material para barras
  inferiores y cabe a 375 px (75 px por botón). **Alternatives**: 7 pestañas (no caben), menú
  hamburguesa (esconde Retiro, que es lo que pidió el usuario).
- **Decision**: imprimir y subir archivos quedan en la web. **Rationale**: dependen de `printArea` y del
  flujo de Drive de escritorio. Sin investigación externa: no hay funciones nuevas para el proyecto.
