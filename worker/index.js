/* ==========================================================================
   BPA-Plus — worker/index.js
   El único servidor de la app, y existe por una sola razón: la clave de la
   API de Anthropic no puede vivir en el navegador. Todo lo demás —Firestore,
   Drive, escaneo de documentos, reconocimiento on-device— sigue siendo
   cliente puro.

   Vive en Cloudflare Workers y no en Cloud Functions porque Functions exige
   el plan Blaze de Firebase. El plan gratuito de Workers no pide tarjeta.
   Lo que se paga por mudarse: un callable de Firebase verificaba el token de
   sesión solo, acá hay que verificarlo a mano (`verificarToken`).

   La clave se guarda como secreto de Cloudflare, nunca en el repo:
     npx wrangler secret put ANTHROPIC_API_KEY
   ========================================================================== */
'use strict';
import { sincronizarAvisos, guardarSuscripcion, enviarAvisos } from './avisos.js';
import { conectar, estado, desconectar, pasarAGoogle } from './drive.js';

const PROJECT_ID = 'bpa-db';
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

const ORIGENES = [
  'https://lancaster2995.github.io',
  'https://bpa-db.web.app',
  'https://bpa-db.firebaseapp.com',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
  'http://localhost:5194', // app móvil en desarrollo (movil/, npm run dev)
  'http://localhost:5195'  // app móvil compilada (npm run preview)
];

/* Tope por usuario y día. Una sesión robada no puede vaciar la cuenta: con
   texto, ~$0.06 por evaluación; con un PDF del tope (30 páginas, lo filtra el
   cliente), ~$0.40. El peor día posible cuesta menos de diez dólares. */
const LIMITE_DIARIO = 20;
/* ~10 MB de PDF en base64. Además de costo, el límite de memoria del worker. */
const PDF_MAX_BASE64 = 14000000;

const SISTEMA =
  'Sos especialista en Buenas Prácticas de Almacenamiento (BPA) de productos farmacéuticos en el Perú, ' +
  'con dominio del DS 014-2011-SA y del Manual de Buenas Prácticas de Almacenamiento de la DIGEMID. ' +
  'Redactás evaluaciones para el personal de droguerías: preguntas concretas sobre lo que la persona ' +
  'tiene que hacer en su puesto, nunca definiciones de memoria ni preguntas capciosas. ' +
  'Escribís en español peruano, claro y directo. Las cuatro alternativas deben ser plausibles: ' +
  'las incorrectas son errores que la gente comete de verdad, no rellenos absurdos.';

/* Salida estructurada (`output_config.format`): la respuesta valida exacto contra
   este esquema, así el cliente nunca recibe un JSON a medias. */
const ESQUEMA = {
  type: 'object',
  properties: {
    preguntas: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          enunciado: { type: 'string' },
          opciones: { type: 'array', items: { type: 'string' } },
          correcta: { type: 'integer', enum: [0, 1, 2, 3] },
          justificacion: { type: 'string' }
        },
        required: ['enunciado', 'opciones', 'correcta', 'justificacion'],
        additionalProperties: false
      }
    }
  },
  required: ['preguntas'],
  additionalProperties: false
};

class ErrorHttp extends Error {
  constructor(status, mensaje) { super(mensaje); this.status = status; }
}

/* ------------------------------ CORS ------------------------------ */
function cors(origin) {
  const permitido = ORIGENES.includes(origin) ? origin : ORIGENES[0];
  return {
    'Access-Control-Allow-Origin': permitido,
    // Drive (/g/*) necesita los métodos y cabeceras de la subida reanudable de Google.
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Content-Range, Range, X-Upload-Content-Type, X-Upload-Content-Length',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Expose-Headers': 'Location, Content-Range, Content-Disposition',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  };
}

/* ------------------------------ Token de Firebase ------------------------------ */
/* Las claves públicas de Google rotan cada pocas horas y vienen con su propio
   `max-age`. Se cachean en el isolate hasta que ese plazo vence. */
let jwksCache = { claves: null, vence: 0 };

async function clavesGoogle() {
  if (jwksCache.claves && Date.now() < jwksCache.vence) return jwksCache.claves;
  const res = await fetch(JWKS_URL);
  if (!res.ok) throw new ErrorHttp(503, 'No se pudieron leer las claves públicas de Google.');
  const { keys } = await res.json();
  const control = res.headers.get('cache-control') || '';
  const maxAge = Number((control.match(/max-age=(\d+)/) || [])[1] || 3600);
  jwksCache = { claves: keys || [], vence: Date.now() + maxAge * 1000 };
  return jwksCache.claves;
}

function b64urlABytes(s) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '=='.slice(0, (4 - (s.length % 4)) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* Devuelve el uid, o lanza. Es el límite de confianza del worker: todo lo que
   sigue asume que quien llama es un usuario real de este proyecto de Firebase. */
async function verificarToken(request) {
  const header = request.headers.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) throw new ErrorHttp(401, 'Inicia sesión en BPA Plus.');

  const partes = token.split('.');
  if (partes.length !== 3) throw new ErrorHttp(401, 'La sesión no es válida.');

  let cabecera, cuerpo;
  try {
    cabecera = JSON.parse(new TextDecoder().decode(b64urlABytes(partes[0])));
    cuerpo = JSON.parse(new TextDecoder().decode(b64urlABytes(partes[1])));
  } catch (e) { throw new ErrorHttp(401, 'La sesión no es válida.'); }

  if (cabecera.alg !== 'RS256') throw new ErrorHttp(401, 'La sesión no es válida.');

  const jwk = (await clavesGoogle()).find((k) => k.kid === cabecera.kid);
  if (!jwk) throw new ErrorHttp(401, 'La sesión venció. Vuelve a entrar.');

  /* Se rearma el JWK en vez de pasar el de Google tal cual: es lo que hace el worker de
     Organolépticos, que ya corre en producción con este mismo esquema. El de Google trae
     `use` y `kid` de más y no todos los runtimes los aceptan sin chistar. */
  const clave = await crypto.subtle.importKey(
    'jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const firmado = new TextEncoder().encode(partes[0] + '.' + partes[1]);
  const valida = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', clave, b64urlABytes(partes[2]), firmado);
  if (!valida) throw new ErrorHttp(401, 'La sesión no es válida.');

  const ahora = Math.floor(Date.now() / 1000);
  if (cuerpo.aud !== PROJECT_ID) throw new ErrorHttp(401, 'La sesión no es de esta app.');
  if (cuerpo.iss !== 'https://securetoken.google.com/' + PROJECT_ID) throw new ErrorHttp(401, 'La sesión no es de esta app.');
  if (!(cuerpo.exp > ahora)) throw new ErrorHttp(401, 'La sesión venció. Vuelve a entrar.');
  if (!(cuerpo.iat <= ahora + 60)) throw new ErrorHttp(401, 'La sesión no es válida.');
  if (!cuerpo.sub) throw new ErrorHttp(401, 'La sesión no es válida.');

  return cuerpo.sub;
}

/* ------------------------------ Cupo ------------------------------ */
/* ponytail: lectura-modificación-escritura sin transacción — KV no la tiene. Dos
   pestañas a la vez pueden gastar una evaluación de más; es un tope de costo, no
   dinero. Si alguna vez importa el conteo exacto, un Durable Object lo hace atómico. */
async function consumirCupo(kv, uid) {
  /* Sin KV no hay tope, y un tope de gasto que se desactiva solo no es un tope:
     antes que gastar sin límite, el botón falla. */
  if (!kv) throw new ErrorHttp(500, 'Falta el namespace KV "CUPO" en el worker.');
  const hoy = new Date().toISOString().slice(0, 10);
  const previo = (await kv.get('uso/' + uid, 'json')) || {};
  const n = previo.dia === hoy ? (previo.n || 0) : 0;
  if (n >= LIMITE_DIARIO) {
    throw new ErrorHttp(429, 'Llegaste al límite de ' + LIMITE_DIARIO + ' usos de IA por día (evaluaciones y lecturas de cronograma). Vuelve mañana.');
  }
  /* Se cae solo a los dos días: el contador del día siguiente arranca de cero igual. */
  await kv.put('uso/' + uid, JSON.stringify({ dia: hoy, n: n + 1 }), { expirationTtl: 172800 });
}

/* ------------------------------ Llamada a Claude ------------------------------ */
/* Sin el SDK de Anthropic a propósito: dos llamadas no justifican empaquetar una
   dependencia dentro del worker. Devuelve el JSON ya validado contra `esquema`. */
async function pedirAClaude(env, { sistema, esquema, contenido, que, conPdf }) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      // Si Claude Opus 5.5 rechaza el pedido, la API lo reintenta sola con el modelo que corresponda.
      'anthropic-beta': 'server-side-fallback-2026-07-01',
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      fallbacks: 'default',
      // Explícito: el default de este modelo es 'medium' y estas tareas no lo necesitan.
      output_config: { effort: 'low', format: { type: 'json_schema', schema: esquema } },
      system: sistema,
      messages: [{ role: 'user', content: contenido }]
    })
  });

  if (!res.ok) {
    console.error('Anthropic ' + res.status + ': ' + (await res.text()).slice(0, 500));
    if (res.status === 429) throw new ErrorHttp(429, 'La API está saturada. Probá en un minuto.');
    if (res.status === 401) throw new ErrorHttp(500, 'La clave de API no es válida. Revisa el secreto ANTHROPIC_API_KEY.');
    if (res.status === 400 && conPdf) throw new ErrorHttp(400, 'La API no pudo leer el archivo (¿protegido con contraseña?).');
    throw new ErrorHttp(502, 'No se pudo generar ' + que + ' (Anthropic respondió ' + res.status + ').');
  }

  const respuesta = await res.json();
  if (respuesta.stop_reason === 'refusal') throw new ErrorHttp(422, 'El modelo no quiso procesar ' + que + '.');
  const texto = (respuesta.content || []).find((b) => b.type === 'text');
  let salida = null;
  try { salida = JSON.parse(texto && texto.text); } catch (e) { /* lo ataja quien llama */ }
  if (!salida || typeof salida !== 'object') throw new ErrorHttp(502, 'El modelo devolvió una respuesta vacía. Intentá de nuevo.');
  salida._uso = { entrada: respuesta.usage.input_tokens, salida: respuesta.usage.output_tokens };
  return salida;
}

/* ------------------------------ Evaluación ------------------------------ */
async function generarEvaluacion(datos, uid, env) {
  if (!env.ANTHROPIC_API_KEY) throw new ErrorHttp(500, 'Falta el secreto ANTHROPIC_API_KEY en el worker.');
  const tema = String(datos.tema || '').trim().slice(0, 300);
  if (!tema) throw new ErrorHttp(400, 'Falta el tema de la capacitación.');
  const area = String(datos.area || '').trim().slice(0, 120);
  /* El material lo extrae el cliente (ya sabe leer PDF/Word/Excel para el
     escaneo de documentos); acá solo se recorta. */
  const material = String(datos.material || '').trim().slice(0, 12000);
  /* Un PDF corto llega entero: Claude lo lee con tablas, imágenes y páginas escaneadas,
     que la extracción de texto del cliente pierde. */
  const pdf = typeof datos.pdf === 'string' ? datos.pdf : '';
  if (pdf && (pdf.length > PDF_MAX_BASE64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(pdf))) {
    throw new ErrorHttp(400, 'El PDF del material no es válido o es demasiado grande.');
  }

  await consumirCupo(env.CUPO, uid);

  const entrada =
    'Tema de la capacitación: ' + tema + '\n' +
    (area ? 'Área dirigida: ' + area + '\n' : '') +
    (pdf
      ? '\nEl PDF adjunto es el material que se dictó. Basá las preguntas en este material.'
      : material
        ? '\nMaterial que se dictó (extracto):\n"""\n' + material + '\n"""\n\nBasá las preguntas en este material.'
        : '\nNo hay material adjunto: basá las preguntas en la normativa BPA peruana aplicable al tema.') +
    '\n\nRedactá exactamente 5 preguntas de alternativa múltiple, cada una con 4 opciones y una sola correcta.';

  const salida = await pedirAClaude(env, {
    sistema: SISTEMA, esquema: ESQUEMA, que: 'la evaluación', conPdf: !!pdf,
    contenido: pdf
      ? [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: pdf } }, { type: 'text', text: entrada }]
      : entrada
  });
  const preguntas = ((salida && salida.preguntas) || []).filter((p) =>
    p && typeof p.enunciado === 'string' && Array.isArray(p.opciones) &&
    p.opciones.length === 4 && p.correcta >= 0 && p.correcta <= 3);
  if (preguntas.length < 5) throw new ErrorHttp(502, 'El modelo devolvió una evaluación incompleta. Intentá de nuevo.');

  return {
    preguntas: preguntas.slice(0, 5),
    generadoEl: Date.now(),
    conMaterial: !!(material || pdf),
    uso: salida._uso
  };
}


/* ------------------------------ Cronograma ------------------------------ */
/* El cliente lee la hoja como puede (Excel, Word, PDF, texto, foto) y manda lo que
   tenga: texto, el PDF entero o la imagen. Claude devuelve las actividades con fecha;
   el usuario las revisa antes de guardar, así que acá no se adivina de más. */
const IMAGEN_TIPOS = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const IMAGEN_MAX_BASE64 = 6900000; // ~5 MB, el tope de la API por imagen

const SISTEMA_CRONOGRAMA =
  'Leés programas y cronogramas anuales de droguerías peruanas (capacitaciones al personal y ' +
  'autoinspecciones de Buenas Prácticas de Almacenamiento). Vienen en cualquier forma: tablas con ' +
  'columnas por mes marcadas con X o con el día, listas con fecha, texto corrido, fotos o escaneos. ' +
  'Extraés cada actividad programada con su fecha, sin inventar actividades que no estén.';

const ESQUEMA_CRONOGRAMA = {
  type: 'object',
  properties: {
    capacitaciones: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          tema: { type: 'string' }, area: { type: 'string' },
          frecuencia: { type: 'string' }, fecha: { type: 'string' }
        },
        required: ['tema', 'area', 'frecuencia', 'fecha'],
        additionalProperties: false
      }
    },
    autoinspecciones: {
      type: 'array',
      items: {
        type: 'object',
        properties: { area: { type: 'string' }, fecha: { type: 'string' } },
        required: ['area', 'fecha'],
        additionalProperties: false
      }
    }
  },
  required: ['capacitaciones', 'autoinspecciones'],
  additionalProperties: false
};

function fechaValida(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z'));
}

async function leerCronograma(datos, uid, env) {
  if (!env.ANTHROPIC_API_KEY) throw new ErrorHttp(500, 'Falta el secreto ANTHROPIC_API_KEY en el worker.');
  const texto = String(datos.texto || '').trim().slice(0, 60000);
  const pdf = typeof datos.pdf === 'string' ? datos.pdf : '';
  const imagen = datos.imagen && typeof datos.imagen.data === 'string' ? datos.imagen : null;
  const b64 = /^[A-Za-z0-9+/]+={0,2}$/;
  if (pdf && (pdf.length > PDF_MAX_BASE64 || !b64.test(pdf))) throw new ErrorHttp(400, 'El PDF no es válido o es demasiado grande.');
  if (imagen && (!IMAGEN_TIPOS.includes(imagen.tipo) || imagen.data.length > IMAGEN_MAX_BASE64 || !b64.test(imagen.data))) {
    throw new ErrorHttp(400, 'La imagen no es válida o pesa más de 5 MB.');
  }
  if (!texto && !pdf && !imagen) throw new ErrorHttp(400, 'El archivo no tiene contenido legible.');

  await consumirCupo(env.CUPO, uid);

  const hoy = /^\d{4}-\d{2}-\d{2}$/.test(datos.hoy) ? datos.hoy : new Date().toISOString().slice(0, 10);
  const tipo = datos.tipo === 'inspecciones' ? 'autoinspecciones' : 'capacitaciones';
  const entrada =
    'Archivo: ' + String(datos.nombre || '').slice(0, 200) + '\nHoy es ' + hoy + '.\n' +
    'Si el documento no dice de qué es, tratalo como un cronograma de ' + tipo + '.\n' +
    (texto ? '\nContenido del archivo:\n"""\n' + texto + '\n"""\n' : '\nEl contenido es el archivo adjunto.\n') +
    '\nReglas:\n' +
    '- Una fila por cada fecha programada: si un tema está marcado en marzo y en setiembre, son dos filas.\n' +
    '- fecha en formato AAAA-MM-DD. Si solo se indica el mes (una X, un check, sombreado), usá el día 1; ' +
    'si se indica el día o la semana, usá ese día (semana 2 = día 8, semana 3 = día 15, semana 4 = día 22).\n' +
    '- El año es el del documento; si no figura, el de hoy.\n' +
    '- area: a quién va dirigida la capacitación o qué área se inspecciona; si no figura, "Almacén".\n' +
    '- frecuencia: la que diga el documento (Anual, Semestral, Trimestral, Mensual…); si no dice, "Anual".\n' +
    '- Ignorá encabezados, firmas, leyendas y filas vacías. No inventes actividades.';

  const adjunto = pdf
    ? [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: pdf } }]
    : imagen ? [{ type: 'image', source: { type: 'base64', media_type: imagen.tipo, data: imagen.data } }] : [];

  const salida = await pedirAClaude(env, {
    sistema: SISTEMA_CRONOGRAMA, esquema: ESQUEMA_CRONOGRAMA, que: 'la lectura del cronograma', conPdf: !!(pdf || imagen),
    contenido: adjunto.length ? adjunto.concat([{ type: 'text', text: entrada }]) : entrada
  });

  const limpio = (v, n) => String(v || '').trim().slice(0, n);
  return {
    capacitaciones: (salida.capacitaciones || []).filter((c) => limpio(c.tema, 300) && fechaValida(c.fecha)).slice(0, 300)
      .map((c) => ({ tema: limpio(c.tema, 300), area: limpio(c.area, 120) || 'Almacén', frec: limpio(c.frecuencia, 60) || 'Anual', fecha: c.fecha })),
    inspecciones: (salida.autoinspecciones || []).filter((i) => limpio(i.area, 120) && fechaValida(i.fecha)).slice(0, 300)
      .map((i) => ({ area: limpio(i.area, 120), prog: i.fecha })),
    uso: salida._uso
  };
}

/* ------------------------------ Entrada ------------------------------ */
const RUTAS = {
  '/generarEvaluacion': generarEvaluacion,
  '/leerCronograma': leerCronograma,
  // Avisos push (worker/avisos.js): la app sincroniza sus vencimientos y activa el teléfono.
  '/avisos/sync': (datos, uid, env) => sincronizarAvisos(env, uid, datos),
  '/push/subscribe': (datos, uid, env) => guardarSuscripcion(env, uid, datos),
  // Drive con la sesión de BPA Plus (worker/drive.js, spec 006).
  '/drive/conectar': (datos, uid, env) => conectar(env, uid, datos),
  '/drive/estado': (datos, uid, env) => estado(env, uid),
  '/drive/desconectar': (datos, uid, env) => desconectar(env, uid)
};

export default {
  // Cron diario de wrangler.toml: los avisos de vencimientos de hoy.
  async scheduled(event, env, ctx) {
    ctx.waitUntil(enviarAvisos(env, event.scheduledTime));
  },
  async fetch(request, env) {
    const cabeceras = cors(request.headers.get('Origin') || '');
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabeceras });

    const json = (body, status) => new Response(JSON.stringify(body), {
      status: status || 200,
      headers: Object.assign({ 'Content-Type': 'application/json' }, cabeceras)
    });

    try {
      // Paso a Google Drive: cualquier método, el cuerpo tal cual (no es JSON).
      if (new URL(request.url).pathname.startsWith('/g/')) {
        return await pasarAGoogle(request, env, await verificarToken(request), cabeceras);
      }
      if (request.method !== 'POST') throw new ErrorHttp(405, 'Método no permitido.');
      const ruta = RUTAS[new URL(request.url).pathname];
      if (!ruta) throw new ErrorHttp(404, 'No existe esa función.');

      /* El token primero: sin él nadie tiene por qué enterarse de cómo está configurado
         el worker, ni siquiera de si le falta el secreto. */
      const uid = await verificarToken(request);
      let datos;
      try { datos = await request.json(); } catch (e) { throw new ErrorHttp(400, 'El cuerpo no es JSON.'); }

      return json(await ruta(datos || {}, uid, env));
    } catch (error) {
      const status = error.status || 500; // ErrorHttp, y los de avisos.js que traen su estado
      return json(error.codigo ? { error: error.message, codigo: error.codigo } : { error: error.message || 'Error inesperado.' }, status);
    }
  }
};
