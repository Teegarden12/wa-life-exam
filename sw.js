// Service Worker — WA Life Insurance Exam Prep
// Bump CACHE whenever the asset version strings below change.
const CACHE = 'wa-life-exam-v12';
const VER = '20261208b';
const ASSETS = [
  './',
  './index.html',
  './guide.html',
  './guide-manifest.json',
  './css/style.css?v=' + VER,
  './js/storage.js?v=' + VER,
  './js/questions.js?v=' + VER,
  './js/questions-supplement.js?v=' + VER,
  './js/areas.js?v=' + VER,
  './js/app.js?v=' + VER,
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(cache =>
      Promise.all(
        ASSETS.map(url =>
          // cache:'reload' skips the browser's HTTP cache so an update never re-saves an old copy.
          cache.add(new Request(url, { cache: 'reload' })).catch(err => console.warn('SW: failed to cache', url, err))
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // Pages (index.html, guide.html): network first, so with signal you always
  // get the newest version; the saved copy is used only when offline.
  if (e.request.mode === 'navigate') {
    // Offline: the guide falls back to the guide, never to the exam app.
    const isGuide = new URL(e.request.url).pathname.endsWith('/guide.html');
    const saved = () => caches.match(e.request, { ignoreSearch: true })
      .then(r => r || caches.match(isGuide ? './guide.html' : './index.html'));
    const net = fetch(e.request, { cache: 'no-store' }).then(res => {
      if (res && res.status === 200) {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
        return res;
      }
      throw new Error('bad status');
    });
    // Weak signal: wait at most 4 s for the network, then show the saved copy
    // (the download keeps going and refreshes the saved copy for next time).
    const slow = new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000));
    e.respondWith(Promise.race([net, slow]).catch(() => saved().then(r => r || net)));
    return;
  }
  e.respondWith(
    // 1. Exact cache hit — the normal offline path.
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      // 2. Same file, different ?v= string. Serving a slightly stale copy beats
      //    a blank app when the version was bumped but the network is gone.
      return caches.match(e.request, { ignoreSearch: true }).then(loose => {
        if (loose) return loose;
        // 3. Not cached at all — go to the network and cache what comes back.
        return fetch(e.request).then(res => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE).then(c => c.put(e.request, clone));
          }
          return res;
        }).catch(() => {
          // Offline and uncached: navigations still get the app shell.
          if (e.request.mode === 'navigate') return caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html'));
          return Response.error();
        });
      });
    })
  );
});
