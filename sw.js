const CACHE = 'music-universe-v5';
const CORE = [
  './', './index.html', './universe.html', './owned.html', './manifest.webmanifest', './icon.svg',
  './css/app.css', './js/icons.js', './js/catalog.js', './js/data.js', './js/app.js',
  './images/eLH1L.jpeg', './images/KMwz0.jpeg', './images/d7qH58.jpeg',
  './images/Lcviu.jpeg', './images/SdI2o.jpeg', './images/iafAj.jpeg',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first (so edits show up while developing), cache as offline fallback
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // Let the browser stream audio directly (range requests / 206 responses can't be cached)
  if (e.request.headers.has('range') || new URL(e.request.url).pathname.includes('/audio/')) return;
  const url = new URL(e.request.url);
  // Revalidate same-origin files so edits aren't hidden behind the browser's HTTP cache
  const req = url.origin === location.origin ? new Request(url, { cache: 'no-cache' }) : e.request;
  e.respondWith(fetch(req).then(res => {
    if (res.ok && (url.origin === location.origin || url.host.endsWith('fonts.googleapis.com') || url.host.endsWith('fonts.gstatic.com'))) {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy));
    }
    return res;
  }).catch(() => caches.match(e.request).then(hit => hit || caches.match('./index.html'))));
});
