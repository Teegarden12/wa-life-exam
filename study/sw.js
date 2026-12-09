// Service worker for the WA Life study guide (scope: /wa-life-exam/study/).
// Pages load from the network when there is signal (so updates show at once)
// and from the saved copy when there is not. Bump CACHE on every release.
const CACHE = 'wa-study-v2';
const ASSETS = ['./', './index.html', './manifest.json', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(
    ASSETS.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))
  )));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    // Also drop the old exam app's saved copy (wa-life-exam-*).
    keys.filter(k => (k.startsWith('wa-study-') && k !== CACHE) || k.startsWith('wa-life-exam-')).map(k => caches.delete(k))
  )));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') {
    const saved = () => caches.match(e.request, { ignoreSearch: true })
      .then(r => r || caches.match('./index.html'));
    const net = fetch(e.request, { cache: 'no-store' }).then(res => {
      if (res && res.status === 200) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put('./index.html', copy));
        return res;
      }
      throw new Error('bad status');
    });
    // Weak signal: wait at most 4 s, then show the saved copy.
    const slow = new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000));
    e.respondWith(Promise.race([net, slow]).catch(() => saved().then(r => r || net)));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
