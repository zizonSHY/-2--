const CACHE_NAME = 'korean2-offline-v1';
const CORE_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE_FILES.map(path => new Request(new URL(path, self.registration.scope), {cache:'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('korean2-offline-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'PRECACHE_AND_VERIFY') {
    event.waitUntil((async () => {
      try {
        const cache = await caches.open(CACHE_NAME);
        await cache.addAll(CORE_FILES.map(path => new Request(new URL(path, self.registration.scope), {cache:'reload'})));
        const missing = [];
        for (const path of CORE_FILES) {
          const req = new Request(new URL(path, self.registration.scope));
          if (!(await cache.match(req))) missing.push(path);
        }
        event.ports?.[0]?.postMessage({ok:missing.length===0, missing});
      } catch (error) {
        event.ports?.[0]?.postMessage({ok:false, reason:String(error)});
      }
    })());
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request, {ignoreSearch:true});
    if (cached) return cached;

    try {
      const response = await fetch(request);
      if (response && response.ok && (url.pathname === new URL(self.registration.scope).pathname || url.pathname.endsWith('/index.html'))) {
        await cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      if (request.mode === 'navigate') {
        const fallback = await cache.match(new URL('./index.html', self.registration.scope).toString());
        if (fallback) return fallback;
      }
      return new Response('오프라인 상태입니다. 저장된 학습 자료를 다시 열어 주세요.', {
        status: 503, headers:{'Content-Type':'text/plain; charset=utf-8'}
      });
    }
  })());
});
