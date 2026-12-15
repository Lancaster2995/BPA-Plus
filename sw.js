/* ==========================================================================
   BPA-Plus — sw.js
   Service worker stale-while-revalidate: los archivos propios salen al instante
   de la caché y se actualizan por detrás para la próxima apertura. Un despliegue
   cambia CACHE, el SW nuevo precarga todo y recarga las ventanas abiertas.
   ========================================================================== */
var CACHE = 'bpa-plus-v112';
var ASSETS = [
  './', './index.html', './styles.css', './manifest.json',
  './js/config.js', './js/cloud.js', './js/auth.js', './js/domain.js', './js/nucleo.js', './js/rust/bpa_nucleo.wasm', './js/db.js', './js/ui.js', './js/formatos.js', './js/actas.js', './js/retiro.js', './js/calendario.js', './js/calendario-om.js', './js/views.js', './js/drive.js', './js/lector.js', './lector.css', './js/alerts.js', './js/avisos.js', './js/app.js',
  './autoinspecciones/index.html', './autoinspecciones/main.js',
  './icons/icon-44.png?v=6', './icons/icon-192.png?v=6', './icons/icon-512.png?v=6', './icons/icon-maskable-512.png?v=6', './icons/apple-touch-icon.png?v=6'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    // solo las versiones viejas de esta app: «lector» (copias sin conexión) y las del móvil se quedan
    var viejas = keys.filter(function (k) { return k !== CACHE && k.indexOf('bpa-plus-') === 0; });
    return Promise.all(viejas.map(function (k) { return caches.delete(k); }))
      .then(function () { return self.clients.claim(); })
      .then(function () {
        // Primera instalación: la página abierta ya es esta versión, recargarla solo demora.
        if (!viejas.length) return;
        /* Fuera de waitUntil: la recarga pasa por este SW, que no atiende nada hasta terminar
           de activarse. Esperarla adentro dejaba la página y todas sus peticiones colgadas. */
        self.clients.matchAll({ type: 'window' }).then(function (clients) {
          clients.forEach(function (client) { client.navigate(client.url).catch(function () {}); });
        });
      });
  }));
});

/* Avisos push del Worker (worker/avisos.js), como movil-app/public/push-sw.js. Se muestra SIEMPRE:
   un push sin notificación hace que el navegador retire el permiso. */
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data.json(); } catch (err) {}
  e.waitUntil(self.registration.showNotification(d.title || 'BPA Plus', {
    body: d.body || 'Tienes vencimientos por revisar.', tag: d.tag, icon: 'icons/icon-192.png?v=6', data: { url: d.url || '#/' }
  }));
});

/* Tocar el aviso: enfoca la web abierta y le pide abrir las alertas (sin recargar); si no hay ninguna, la abre. Las ventanas de /movil/ son de la app móvil, que tiene su propio SW. */
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var ruta = (e.notification.data && e.notification.data.url) || '#/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (ws) {
    var w = ws.filter(function (c) { return new URL(c.url).pathname.indexOf('/movil/') < 0; })[0];
    if (w) { w.postMessage({ ir: ruta }); return w.focus(); }
    return self.clients.openWindow('./' + ruta);
  }));
});

/* El mismo origen, la letra, el SDK de Firebase y las bibliotecas del lector; Firestore, Auth y Drive van directo, sin pasar por acá. */
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url), o = u.origin;
  /* La letra Inter (Google Fonts) también se guarda: sin ella la app sin conexión cambia de letra.
     Firebase llega por CDN (js/cloud.js): sin guardarlo, la web sin red no abre en cuanto el
     navegador vacía su caché HTTP (lo mismo hace el móvil en movil-app/vite.config.js). */
  var propio = o === self.location.origin || o === 'https://fonts.googleapis.com' || o === 'https://fonts.gstatic.com' ||
    (o === 'https://www.gstatic.com' && u.pathname.indexOf('/firebasejs/') === 0) ||
    /* las bibliotecas del lector (versiones fijas en drive.js): sin ellas, la copia sin conexión de
       un documento no se podría abrir */
    (o === 'https://cdnjs.cloudflare.com' && /^\/ajax\/libs\/(mammoth|pdf\.js|xlsx|jszip)\//.test(u.pathname));
  if (e.request.method !== 'GET' || !propio) return;
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(e.request).then(function (hit) {
      var net = fetch(e.request).then(function (res) {
        // La hoja de Google Fonts se pide sin CORS y llega opaca (status 0): también se guarda.
        if (res.status === 200 || res.type === 'opaque') c.put(e.request, res.clone()).catch(function () {});
        return res;
      });
      if (!hit) return net;
      e.waitUntil(net.catch(function () {}));
      return hit;
    });
  }));
});
