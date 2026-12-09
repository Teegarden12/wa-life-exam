// The old exam app is gone. This replacement service worker exists only to
// clean up phones that still run the old one: it deletes the old offline
// copy, removes itself, and sends any open page to the study guide.
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys())
      if (k.startsWith('wa-life-exam-')) await caches.delete(k);
    await self.registration.unregister();
    for (const c of await self.clients.matchAll({ type: 'window' }))
      if (!c.url.includes('/study/')) c.navigate(new URL('study/', self.registration.scope).href);
  })());
});

// Until it is gone, always go to the network (never serve the old copy).
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request));
});
