// 화면 파일을 태블릿에 저장해 두어 인터넷이 잠깐 끊겨도 열리게 한다. 큰 파일은 저장본 우선, 나머지는 새 파일 우선.
const BOX = 'face-att-26.12.30v16';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== BOX).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const box = await caches.open(BOX), old = await box.match(e.request, { ignoreSearch: true });
    if (old && /\/models\/|face-api\.js$/.test(u.pathname)) return old;
    try { const r = await fetch(e.request, { cache: 'no-cache' }); if (r.ok) box.put(e.request, r.clone()); return r; } catch (x) { if (old) return old; throw x; }
  })());
});
