const CACHE = 'music-universe-v7';
// Owned FLAC downloads (filled by js/offline.js) — kept across app updates
const AUDIO_CACHE = 'mu-owned-audio';
const CORE = [
  './', './index.html', './universe.html', './owned.html', './cart.html', './manifest.webmanifest', './icon.svg',
  './css/app.css', './js/icons.js', './js/catalog.js', './js/cart.js', './js/offline.js', './js/data.js', './js/app.js',
  './images/eLH1L.jpeg', './images/KMwz0.jpeg', './images/d7qH58.jpeg',
  './images/Lcviu.jpeg', './images/SdI2o.jpeg', './images/iafAj.jpeg',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== AUDIO_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first (so edits show up while developing), cache as offline fallback
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // Owned FLACs play from the offline cache; everything else streams from the network
  if (url.pathname.includes('/audio-flac/')) {
    e.respondWith(caches.open(AUDIO_CACHE).then(c => c.match(url.href)).then(hit => hit ? ranged(hit, e.request) : fetch(e.request)));
    return;
  }
  if (e.request.headers.has('range') || url.pathname.includes('/audio/')) return;
  // Revalidate same-origin files so edits aren't hidden behind the browser's HTTP cache
  const req = url.origin === location.origin ? new Request(url, { cache: 'no-cache' }) : e.request;
  e.respondWith(fetch(req).then(res => {
    if (res.ok && (url.origin === location.origin || url.host.endsWith('fonts.googleapis.com') || url.host.endsWith('fonts.gstatic.com'))) {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy));
    }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match('./index.html'))));
});

// Answer media Range requests from a cached full response (Safari requires 206s for audio)
async function ranged(res, req) {
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!range) return res;
  const blob = await res.blob(), size = blob.size;
  let start = range[1] === '' ? size - Number(range[2]) : Number(range[1]);
  let end = range[1] !== '' && range[2] !== '' ? Number(range[2]) : size - 1;
  start = Math.max(0, start); end = Math.min(end, size - 1);
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(blob.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': res.headers.get('content-type') || 'audio/flac', 'Content-Length': String(end - start + 1),
    'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes' } });
}
