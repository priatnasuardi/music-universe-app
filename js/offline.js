/* Offline FLAC downloads for owned tracks (window.MUOffline).
   Owned tracks play the lossless FLAC (track.flac); everything else streams the MP3 (track.src).
   FLAC files for owned tracks are kept in the Cache Storage bucket below, which sw.js serves
   (with Range support) and never deletes on app updates. Load after catalog.js and cart.js. */
(function () {
  const AUDIO_CACHE = 'mu-owned-audio';
  const supported = 'caches' in window;
  const tracks = window.MU_CATALOG.albums.flatMap(a => a.tracks);
  const abs = p => new URL(p, location.href).href;
  const mp3For = new Map(tracks.filter(t => t.flac).map(t => [abs(t.flac), t.src]));
  const missing = new Set();
  const listeners = new Set();
  let state = { total: 0, cached: 0, bytes: 0, busy: false, failed: 0 };
  let cachedSet = new Set();
  let running = null, queued = null;
  const enabled = () => localStorage.getItem('mu.offline') !== 'off';

  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});

  const owned = () => tracks.filter(t => t.kind === 'own' && t.flac);
  const emit = () => listeners.forEach(f => f(state));
  const srcFor = t => (t.kind === 'own' && t.flac && !missing.has(abs(t.flac)) ? t.flac : t.src);
  const isOffline = t => cachedSet.has(abs(t.flac || ''));

  async function refresh() {
    if (!supported) return state;
    const c = await caches.open(AUDIO_CACHE);
    const keys = await c.keys();
    cachedSet = new Set(keys.map(r => r.url));
    let bytes = 0;
    for (const r of keys) bytes += Number((await c.match(r))?.headers.get('content-length')) || 0;
    const list = owned();
    state = { ...state, total: list.length, cached: list.filter(isOffline).length, bytes };
    emit();
    return state;
  }

  // Download every owned track that isn't cached yet (2 at a time). force=true re-enables after clear().
  function sync(force) {
    if (force) localStorage.setItem('mu.offline', 'on');
    if (!supported || !enabled()) return refresh();
    // A pass is already running with an older owned list: queue one more pass after it.
    if (running) return (queued ||= running.then(() => { queued = null; return sync(); }));
    running = (async () => {
      await refresh();
      const todo = owned().filter(t => !isOffline(t));
      if (!todo.length || !navigator.onLine) return state;
      navigator.storage?.persist?.().catch(() => {});
      state = { ...state, busy: true, failed: 0 }; emit();
      const c = await caches.open(AUDIO_CACHE);
      const worker = async () => {
        for (let t; (t = todo.shift());) {
          try {
            const res = await fetch(t.flac, { cache: 'no-store' });
            if (!res.ok) throw new Error(res.status);
            await c.put(abs(t.flac), new Response(await res.blob(), { headers: { 'Content-Type': 'audio/flac', 'Content-Length': res.headers.get('content-length') || '' } }));
            cachedSet.add(abs(t.flac));
            state = { ...state, cached: state.cached + 1, bytes: state.bytes + (Number(res.headers.get('content-length')) || 0) };
          } catch { state = { ...state, failed: state.failed + 1 }; }
          emit();
        }
      };
      await Promise.all([worker(), worker()]);
      state = { ...state, busy: false }; emit();
      return state;
    })().finally(() => { running = null; });
    return running;
  }

  async function clear() {
    if (!supported) return;
    localStorage.setItem('mu.offline', 'off');
    await caches.delete(AUDIO_CACHE);
    await refresh();
  }

  // If a FLAC can't be loaded (not generated, or offline and not downloaded), fall back to the MP3.
  function attach(audio) {
    audio.addEventListener('error', () => {
      const mp3 = mp3For.get(audio.currentSrc || audio.src);
      if (!mp3) return;
      missing.add(audio.currentSrc || audio.src);
      const t = audio.currentTime;
      audio.src = mp3;
      if (t) audio.currentTime = t;
      if (audio.dataset.wantPlay === '1') audio.play().catch(() => {});
    });
    audio.addEventListener('play', () => { audio.dataset.wantPlay = '1'; });
    audio.addEventListener('pause', () => { if (!audio.error) audio.dataset.wantPlay = '0'; });
  }

  const onChange = f => { listeners.add(f); return () => listeners.delete(f); };
  const mb = b => (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + ' MB';

  window.MUOffline = { supported, enabled, srcFor, isOffline, refresh, sync, clear, attach, onChange, mb, get state() { return state; } };

  // Keep owned music available offline: top up the download in the background.
  const start = () => setTimeout(() => sync(), 1500);
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
  addEventListener('online', () => sync());
})();
