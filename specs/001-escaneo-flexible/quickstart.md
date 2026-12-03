# Quickstart: validar el escaneo flexible

## Preparar

1. Sesión del CLI con el plan (una vez; el token dura un año):
   `claude setup-token` y guardar el token en la variable de usuario `CLAUDE_CODE_OAUTH_TOKEN`
   (o `claude auth login`).
2. Runner: doble clic en `runner/iniciar.cmd` (o `node runner/diapositivas.mjs`).
3. App local: servidor de `.claude/launch.json` en `http://localhost:8080`.
4. Carpeta de prueba (20 archivos) con nombres irregulares: `poe 12 recepcion.pdf`,
   `pg alm 02 programa de limpieza.pdf`, `Formatos/limpieza.docx`, `procedimiento recepcion v3.docx`
   (con «Código: POE-ALM-004» adentro), uno sin código en ningún lado, `Protocolo COVID-19.pdf`.

## Escenarios

| # | Paso | Esperado |
|---|---|---|
| 1 | Documentos a 1920 px y a 375 px | «Escanear documentos» visible junto a Criterios y Nuevo; abre el panel |
| 2 | Menú de la cuenta | ya no ofrece el escaneo |
| 3 | Panel con runner abierto | dice que clasifica con Claude |
| 4 | Escanear la carpeta | avance n/N; fichas «clasificado por Claude»; POE-ALM-004 tomado del texto |
| 5 | Documento sin código | código asignado (siguiente libre), en Revisar, se guarda sin tocarlo |
| 6 | «Programa» sin criterio | se ofrece «Programas» como criterio nuevo; aceptado, aparece en Documentos |
| 7 | Cerrar el runner y repetir | aviso de reglas locales; `poe 12` → POE-012; `Formatos/limpieza` → Formato; COVID-19 sin código |
| 8 | Cerrar el runner a mitad del lote | lo que falta sale por reglas locales; nada se cuelga |

## Regresión

`cd ../bpa-plus-test && node regression.js` imprime `OK`.
