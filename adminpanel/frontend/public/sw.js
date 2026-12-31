const CACHE_NAME = 'hipro-pwa-shell-v12';
const PRECACHE_URLS = [
  '/',
  '/manifest.webmanifest',
  '/pwa-192.png',
  '/pwa-512.png',
  '/hipro-logo.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS).then(async () => {
      const html=await (await cache.match('/')).text();
      const assets=Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g),m=>m[1]);
      await cache.addAll(assets);
    }))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key.startsWith('hipro-pwa-shell-') && key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Never intercept cross-origin requests, live APIs, uploads, or Socket.IO
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/socket.io') ||
    url.pathname.startsWith('/uploads/')
  ) {
    return;
  }

  // Navigation requests: network-first with cached shell fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/', copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('/')))
    );
    return;
  }

  // Static Vite assets & icons: cache-first with background refresh
  if (
    url.pathname.startsWith('/assets/') ||
    /\.(png|jpg|jpeg|webp|svg|ico|woff2?|css|js|webmanifest)$/i.test(url.pathname)
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return response;
          })
          .catch(() => cached);
        return networkFetch.then((res) => res || cached);
      })
    );
  }
});

const vendorTab = tab => ['assigned','rfqs'].includes(tab) ? tab : 'requests';
self.addEventListener('push',event=>{
  const tab=vendorTab(event.data?.json()?.tab);
  event.waitUntil(self.registration.showNotification('HiPro',{
    body:tab==='assigned'?'New work assigned · नया काम मिला':'New quotation request · नया कोटेशन अनुरोध',
    icon:'/pwa-192.png',tag:'hipro-'+tab,data:{tab}
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const tab=vendorTab(event.notification.data?.tab);
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const target=windows.find(client=>['/','/vendor'].includes(new URL(client.url).pathname));
    if(target){
      await target.focus();
      target.postMessage({type:'vendor-open',tab});
    } else await self.clients.openWindow('/?work='+tab);
  })());
});
