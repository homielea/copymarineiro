// Service worker — offline cache for the Estuda multi-course study app.
// Bump CACHE version whenever assets or course data change to force an update.
const CACHE = 'estuda-v1';
const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './manifest.webmanifest',
  './data/courses.json',
  './data/courses/marineiro-pescador/course.json',
  './data/courses/marineiro-pescador/questions.json',
  './data/courses/marineiro-pescador/knots.json',
  './data/courses/seguridade-demo/course.json',
  './data/courses/seguridade-demo/questions.json',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/knots/as_de_guia.png',
  './assets/knots/as_de_guia_dobre.png',
  './assets/knots/ballestrinque.png',
  './assets/knots/ballestrinque_dobre.png',
  './assets/knots/chairo_llano.png',
  './assets/knots/dobre_lasca.png',
  './assets/knots/malla_cote.png',
  './assets/knots/margarita.png',
  './assets/knots/pescador.png',
  './assets/knots/tecedor.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Cache-first: works fully offline once installed.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((hit) =>
      hit || fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match('./index.html'))
    )
  );
});
