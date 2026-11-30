/* Music Universe – app screens: Explore, Album Orbit, Now Playing.
   Orbit artwork is laid out in the design's 390px coordinate space inside a `.stage`
   and scaled to fit the available space. */
(() => {
  const { ALBUM, NEIGHBOURS, PAPER_SUN } = window.MU;
  const T = ALBUM.tracks;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, cls, parent, attrs = {}) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    Object.assign(n, attrs);
    parent && parent.appendChild(n);
    return n;
  };
  const SVG = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs, parent) => {
    const n = document.createElementNS(SVG, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    parent && parent.appendChild(n);
    return n;
  };
  const place = (n, x, y, w, h) => {
    n.style.left = x + 'px'; n.style.top = y + 'px';
    if (w != null) n.style.width = w + 'px';
    if (h != null) n.style.height = (h ?? w) + 'px';
  };
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const pad2 = n => String(n).padStart(2, '0');
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const smooth = v => { v = clamp01(v); return v * v * (3 - 2 * v); };
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- State ---------------- */
  const QUOTA_TOTAL = 20 * 3600;       // monthly streaming time
  const state = {
    now: 1,            // Undertow
    pos: 0,
    playing: false,    // browsers block autoplay; the first tap on play starts audio
    selected: 2,       // Glasshouse
    quota: 6 * 3600 + 18 * 60,
    shuffle: false,
    repeat: false,
  };
  const playable = i => T[i].kind !== 'buy';

  /* ---------------- Toast ---------------- */
  const toastEl = $('#toast');
  let toastT;
  const toast = m => { toastEl.textContent = m; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 1800); };

  /* ---------------- Stars ---------------- */
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const addStars = (stage, h, n) => {
    for (let i = 0; i < n; i++) {
      const s = el('i', 'star', stage), big = rnd() > .9 ? 2.5 : 1.2;
      place(s, rnd() * 390, rnd() * h, big, big);
      s.style.opacity = (.15 + rnd() * .5).toFixed(2);
    }
  };

  /* ---------------- Drag-to-spin helper ---------------- */
  function spinnable(target, onSpin) {
    let down = null, moved = 0;
    target.addEventListener('pointerdown', e => { down = e.clientX; moved = 0; });
    addEventListener('pointermove', e => {
      if (down == null) return;
      const dx = e.clientX - down; down = e.clientX; moved += Math.abs(dx);
      onSpin(dx);
    });
    addEventListener('pointerup', () => { down = null; });
    // swallow the click that ends a drag
    target.addEventListener('click', e => { if (moved > 6) { e.stopPropagation(); e.preventDefault(); } moved = 0; }, true);
  }

  /* ======================================================================
     EXPLORE
     ====================================================================== */
  const ex = { stage: $('#explore-stage'), rot: 0, vel: 0, oy: 100 };
  {
    const S = ex.stage, oy = ex.oy;
    S.style.height = '580px';
    addStars(S, 580, 70);
    const layer = svgEl('svg', { class: 'layer', width: 390, height: 580, viewBox: `0 ${oy} 390 580` }, S);
    // constellation lines from the hero planet to its neighbours
    svgEl('path', { d: 'M195 400l-125-220m125 220l123-204m-123 204l127 212m-127-212l-131 230m131-230l13-272m-13 272m-125-220l138-52 110 68m4 416l-258 18', stroke: '#FFFFFF2E', fill: 'none' }, layer);
    svgEl('ellipse', { cx: 195, cy: 400, rx: 180, ry: 60, stroke: '#FFFFFF14', fill: 'none' }, layer);
    svgEl('ellipse', { cx: 195, cy: 400, rx: 150, ry: 45, stroke: '#FFFFFF33', fill: 'none' }, layer);

    const sun = el('a', 'planet small dim-sun', S, { href: 'universe.html', ariaLabel: 'Paper Sun — album of the month' });
    place(sun, PAPER_SUN.x, PAPER_SUN.y - oy, PAPER_SUN.size, PAPER_SUN.size);
    sun.style.backgroundImage = `url("${PAPER_SUN.art}")`; sun.style.opacity = PAPER_SUN.opacity;

    for (const n of NEIGHBOURS) {
      const p = el('a', 'planet small', S, { href: 'universe.html', ariaLabel: `${n.name} by ${n.artist} — open in the 3D universe` });
      place(p, n.x, n.y - oy, n.size, n.size);
      p.style.backgroundImage = `url("${n.art}")`; p.style.opacity = n.opacity;
      const l = el('div', 'planet-label', S);
      place(l, n.x, n.y + n.size / 2 + 6 - oy);
      l.style.opacity = n.opacity;
      l.innerHTML = `<b>${n.name}</b><span class="mono">${n.artist}</span>`;
    }

    const hero = el('button', 'planet hero', S, { ariaLabel: `Open ${ALBUM.title}` });
    place(hero, 195, 400 - oy, 140, 140);
    hero.style.backgroundImage = `url("${ALBUM.art}")`; hero.style.zIndex = 2;
    hero.dataset.go = 'album-orbit';

    ex.tracks = T.map((t, i) => {
      const b = el('button', 'track', S, { ariaLabel: `${t.name} — ${t.kind === 'own' ? 'owned' : t.kind === 'buy' ? 'buy to play' : 'streams'}` });
      b.addEventListener('click', () => { state.selected = i; renderCard(); go('album-orbit'); });
      return b;
    });
    ex.nowLabel = el('div', 'now-label', S);
    ex.nowLabel.style.zIndex = 4;
    ex.nowLabel.innerHTML = '<b></b><span class="mono"></span>';

    const cl = el('div', 'center-label', S);
    place(cl, 195, 470 - oy);
    cl.style.zIndex = 3;
    cl.innerHTML = `<b>${ALBUM.title}</b><span class="mono" data-album-meta></span>`;

    spinnable(S.parentElement, dx => { ex.rot += dx * .008; ex.vel = dx * .0006; });
  }

  function frameExplore(dt) {
    ex.rot += ex.vel + (reduceMotion ? 0 : dt * .06);
    ex.vel *= .94;
    const base = 22.9 * Math.PI / 180;
    T.forEach((t, i) => {
      const a = base + ex.rot + i * Math.PI / 5;
      const cx = 195 + 150 * Math.cos(a), cy = 400 + 45 * Math.sin(a) - ex.oy;
      const f = smooth((Math.sin(a) + .15) / .3);                // 0 = behind planet, 1 = in front
      const isNow = i === state.now;
      const size = (isNow ? 7 + 11 * f : 7 + 5 * f);
      const b = ex.tracks[i];
      b.className = 'track ' + (isNow ? 'now' : t.kind);
      place(b, cx, cy, size, size);
      b.style.opacity = (.45 + .55 * f).toFixed(3);
      b.style.zIndex = f > .5 ? 3 : 1;
      if (isNow) {
        place(ex.nowLabel, cx + 14, cy - 8);
        ex.nowLabel.style.opacity = f.toFixed(3);
      }
    });
  }

  /* ======================================================================
     ALBUM ORBIT
     ====================================================================== */
  const al = { stage: $('#album-stage'), rot: 0, vel: 0, oy: 100 };
  {
    const S = al.stage, oy = al.oy;
    S.style.height = '452px';
    addStars(S, 452, 55);
    const layer = svgEl('svg', { class: 'layer', width: 390, height: 452, viewBox: `0 ${oy} 390 452` }, S);
    svgEl('ellipse', { cx: 195, cy: 330, rx: 198, ry: 76, stroke: '#FFFFFF10', fill: 'none' }, layer);
    svgEl('ellipse', { cx: 195, cy: 330, rx: 168, ry: 62, stroke: '#FFFFFF33', fill: 'none' }, layer);
    al.spokes = svgEl('path', { stroke: '#FFFFFF1F', 'stroke-dasharray': '3 4', fill: 'none' }, layer);
    const top = svgEl('svg', { class: 'layer', width: 390, height: 452, viewBox: `0 ${oy} 390 452` }, S);
    top.style.zIndex = 3;
    al.focus = svgEl('path', { stroke: '#FFFFFF66', fill: 'none' }, top);

    const planet = el('div', 'planet hero', S);
    place(planet, 195, 330 - oy, 160, 160);
    planet.style.backgroundImage = `url("${ALBUM.art}")`; planet.style.zIndex = 2; planet.style.cursor = 'default';

    al.tracks = T.map((t, i) => {
      const b = el('button', 'track', S, { ariaLabel: `Select ${t.name}` });
      b.addEventListener('click', () => { state.selected = i; renderCard(); });
      const l = el('div', 'track-label mono', S, { textContent: t.name });
      l.style.zIndex = 3;
      return { b, l };
    });
    spinnable(S.parentElement, dx => { al.rot += dx * .008; al.vel = dx * .0006; });
  }

  function frameAlbum() {
    al.rot += al.vel; al.vel *= .94;
    const base = 43 * Math.PI / 180;
    let d = '', sel = null;
    T.forEach((t, i) => {
      const a = base + al.rot + i * Math.PI / 5;
      const cx = 195 + 168 * Math.cos(a), cy = 330 + 62 * Math.sin(a);
      d += `M195 330L${cx.toFixed(1)} ${cy.toFixed(1)}`;
      const f = smooth((Math.sin(a) + .3) / .3);
      const isNow = i === state.now, isSel = i === state.selected;
      const size = 7 + ((isNow || isSel) ? 11 : 5) * f;
      const { b, l } = al.tracks[i];
      b.className = 'track ' + (isSel ? 'selected' : isNow ? 'now' : t.kind);
      place(b, cx, cy - al.oy, size, size);
      b.style.opacity = (.45 + .55 * f).toFixed(3);
      b.style.zIndex = f > .5 ? 3 : 1;
      l.className = 'track-label mono' + (isSel ? ' on' : isNow ? ' now' : '');
      place(l, cx, cy + 12 - al.oy);
      l.style.opacity = f.toFixed(3);
      if (isSel) sel = { cx, cy, f };
    });
    al.spokes.setAttribute('d', d);
    if (sel) {
      const y0 = sel.cy + 28;
      const yb = al.bottom || 552;   // card top, in design coordinates
      al.focus.setAttribute('d', `M${sel.cx.toFixed(1)} ${y0.toFixed(1)}V${(yb - 32).toFixed(1)}H195V${yb.toFixed(1)}`);
      al.focus.style.opacity = sel.f.toFixed(3);
    }
  }

  function renderCard() {
    const i = state.selected, t = T[i];
    $('[data-card-no]').textContent = `Track ${pad2(i + 1)} · ${fmt(t.dur)}`;
    $('[data-card-title]').textContent = t.name;
    const tag = $('[data-card-tag]');
    tag.querySelector('.sw').className = 'sw' + (t.kind === 'own' ? ' own' : t.kind === 'buy' ? ' buy' : '');
    tag.querySelector('span').textContent = t.kind === 'own' ? 'Owned' : t.kind === 'buy' ? 'Buy' : 'Streams';
    $('[data-card-cost]').textContent =
      t.kind === 'own' ? 'Free · you own this' : t.kind === 'buy' ? 'Buy to play · not streamable' : `Costs ${fmt(t.dur)} of your time`;
    const play = $('[data-card-play]'), own = $('[data-card-own]');
    if (t.kind === 'buy') {
      play.innerHTML = `<span>${inCart(i) ? 'In cart · View' : `Buy · $${ALBUM.trackPrice}`}</span>`;
      own.hidden = true;
    } else {
      play.innerHTML = '<svg class="icon solid"></svg><span></span>';
      setIcon(play.querySelector('svg'), 'play');
      play.querySelector('span').textContent = t.kind === 'own' ? 'Play' : 'Stream';
      own.hidden = t.kind === 'own';
      own.textContent = inCart(i) ? 'In cart · View' : `Own · $${ALBUM.trackPrice}`;
    }
  }

  $('[data-card-play]').addEventListener('click', () => {
    const i = state.selected;
    if (T[i].kind === 'buy') return buy(i);
    playTrack(i);
    go('now-playing');
  });
  $('[data-card-own]').addEventListener('click', () => ownTrack(state.selected));
  $('[data-own-all]').addEventListener('click', () => {
    if (MUCart.hasAlbum(ALBUM.title)) { location.href = 'cart.html'; return; }
    const r = MUCart.add({ type: 'album', album: ALBUM.title });
    toast(r.msg);
  });

  /* ======================================================================
     NOW PLAYING
     ====================================================================== */
  const np = { stage: $('#np-stage'), oy: 100 };
  {
    const S = np.stage, oy = np.oy;
    S.style.height = '560px';
    addStars(S, 560, 60);
    const layer = svgEl('svg', { class: 'layer', width: 390, height: 560, viewBox: `0 ${oy} 390 560` }, S);
    svgEl('circle', { cx: 195, cy: 300, r: 148.9, stroke: '#FFFFFF14', 'stroke-width': 2.25, fill: 'none' }, layer);
    np.ring = svgEl('circle', { cx: 195, cy: 300, r: 148.5, stroke: '#FF6A3D', 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round', transform: 'rotate(-90 195 300)', style: 'filter:drop-shadow(0 0 6px #FF6A3D)' }, layer);
    np.ringLen = 2 * Math.PI * 148.5;
    np.ring.setAttribute('stroke-dasharray', np.ringLen);
    svgEl('ellipse', { cx: 195, cy: 300, rx: 185, ry: 40, stroke: '#FFFFFF26', fill: 'none', transform: 'rotate(14 10 260)' }, layer);
    np.nextLine = svgEl('path', { d: 'M287 412l31 58 32 90-50 80', stroke: '#FFFFFF33', fill: 'none' }, layer);

    const planet = el('div', 'planet hero', S);
    place(planet, 195, 300 - oy, 240, 240);
    planet.style.backgroundImage = `url("${ALBUM.art}")`;
    planet.style.boxShadow = '0 0 70px #FF6A3D33, 0 24px 40px #000000CC';
    planet.style.cursor = 'default';
    np.head = el('i', 'track now', S);
    np.head.style.zIndex = 3;

    np.next = [[318, 470, 12, 1], [350, 560, 9, .75], [300, 640, 7, .5]].map(([x, y, s, o], k) => {
      const b = el('button', 'track', S);
      place(b, x, y - oy, s, s); b.style.opacity = o;
      const l = el('div', 'next-label mono', S);
      place(l, x - s / 2 - 6 - 108, y - 6 - oy); l.style.opacity = o;
      if (k === 0) l.style.color = '#fff';
      b.addEventListener('click', () => playTrack(+b.dataset.i));
      return { b, l };
    });

    const title = el('div', 'np-title', S);
    title.innerHTML = '<div class="np-tag"><span class="dot"></span><span class="mono" data-np-tag></span></div><h2 id="np-title" data-now-title></h2><p>' + ALBUM.artist + '</p>';
    el('div', 'np-time mono', S, { id: 'np-time' });
  }

  const upcoming = () => {
    const out = [];
    for (let k = 1; out.length < 3 && k < T.length; k++) { const i = (state.now + k) % T.length; if (playable(i)) out.push(i); }
    return out;
  };

  function frameNow() {
    const t = T[state.now], p = clamp01(state.pos / t.dur);
    np.ring.setAttribute('stroke-dashoffset', np.ringLen * (1 - p));
    const a = -Math.PI / 2 + p * Math.PI * 2;
    place(np.head, 195 + 148.5 * Math.cos(a), 300 + 148.5 * Math.sin(a) - np.oy, 12, 12);
    $('#np-time').textContent = `${fmt(state.pos)} / ${fmt(t.dur)}`;
  }

  function renderNow() {
    const t = T[state.now];
    $$('[data-now-title]').forEach(n => n.textContent = t.name);
    const tag = $('.np-tag');
    tag.classList.toggle('owned', t.kind === 'own');
    $('[data-np-tag]').textContent = t.kind === 'own' ? 'Owned · free' : `Streaming · −${fmt(t.dur)}`;
    const own = $('[data-np-own]');
    own.disabled = t.kind === 'own';
    own.textContent = t.kind === 'own' ? 'Owned' : inCart(state.now) ? 'In cart · View' : `Own · $${ALBUM.trackPrice}`;
    upcoming().forEach((i, k) => {
      const { b, l } = np.next[k];
      b.className = 'track ' + T[i].kind;
      b.dataset.i = i;
      b.ariaLabel = `Play ${T[i].name}`;
      l.textContent = (k === 0 ? 'Next  ' : '') + T[i].name;
    });
  }

  /* ---------------- Playback ---------------- */
  const audio = new Audio();
  audio.preload = 'auto';
  MUOffline.attach(audio);
  let loaded = -1;
  function syncAudio() {
    if (loaded !== state.now) { audio.src = MUOffline.srcFor(T[state.now]); loaded = state.now; }
    if (state.playing) {
      audio.play().catch(() => { state.playing = false; renderPlay(); });
    } else {
      audio.pause();
    }
  }
  audio.addEventListener('timeupdate', () => { state.pos = audio.currentTime; renderMini(); });
  audio.addEventListener('ended', () => {
    if (state.repeat) { audio.currentTime = 0; audio.play(); } else step(1);
  });
  audio.addEventListener('error', () => toast(`Couldn't load audio for ${T[state.now].name}`));

  function playTrack(i) {
    if (!playable(i)) return buy(i);
    if (T[i].kind === 'stream' && state.quota <= 0) return toast('Out of streaming time — own it to keep listening');
    if (i === state.now) audio.currentTime = 0;
    state.now = i; state.pos = 0; state.playing = true;
    renderAll();
    syncAudio();
  }
  function step(dir) {
    let i = state.now;
    if (state.shuffle && dir > 0) {
      const opts = T.map((_, k) => k).filter(k => k !== state.now && playable(k));
      i = opts[Math.floor(Math.random() * opts.length)];
    } else {
      do { i = (i + dir + T.length) % T.length; } while (!playable(i));
    }
    playTrack(i);
  }
  /* ---------- cart (js/cart.js) — buying happens at checkout on cart.html ---------- */
  const inCart = i => MUCart.hasTrack(ALBUM.title, T[i].name);
  function ownTrack(i) {
    if (inCart(i)) { location.href = 'cart.html'; return; }
    toast(MUCart.add({ type: 'track', album: ALBUM.title, track: T[i].name }).msg);
  }
  const buy = ownTrack;
  function renderCart() {
    $$('[data-cart-count]').forEach(n => n.textContent = MUCart.count() || '');
    const all = $('[data-own-all]'), price = MUCart.albumPrice(ALBUM.title);
    all.hidden = !price;
    all.textContent = MUCart.hasAlbum(ALBUM.title) ? 'Album in cart' : `Own all $${price.toFixed(2)}`;
  }
  MUCart.onChange(() => renderAll());

  $$('[data-toggle-play]').forEach(b => b.addEventListener('click', () => { state.playing = !state.playing; renderPlay(); syncAudio(); }));
  $('[data-next]').addEventListener('click', () => step(1));
  $('[data-prev]').addEventListener('click', () => audio.currentTime > 3 ? (audio.currentTime = 0) : step(-1));
  $('[data-np-own]').addEventListener('click', () => ownTrack(state.now));
  $('[data-more]').addEventListener('click', () => toast('More options coming soon'));
  for (const k of ['shuffle', 'repeat']) {
    $(`[data-${k}]`).addEventListener('click', e => {
      state[k] = !state[k];
      e.currentTarget.classList.toggle('on', state[k]);
      e.currentTarget.setAttribute('aria-pressed', state[k]);
    });
  }

  function renderPlay() {
    $$('[data-toggle-play]').forEach(b => {
      setIcon(b.querySelector('svg'), state.playing ? 'pause' : 'play');
      b.ariaLabel = state.playing ? 'Pause' : 'Play';
    });
  }

  function renderQuota() {
    const h = Math.floor(state.quota / 3600), m = Math.floor(state.quota % 3600 / 60);
    $$('[data-quota]').forEach(n => n.textContent = `${h}H ${pad2(m)}M LEFT`);
    $('[data-quota-long]').textContent = `${h}h ${pad2(m)}m left`;
    $('[data-quota-songs]').textContent = `≈ ${Math.floor(state.quota / 240)} songs · resets Jun 1`;
    $('[data-quota-bar]').style.width = (state.quota / QUOTA_TOTAL * 100).toFixed(1) + '%';
  }

  function renderMini() {
    const t = T[state.now];
    $$('[data-art]').forEach(n => n.style.backgroundImage = `url("${ALBUM.art}")`);
    const libraryUrl = `owned.html?${new URLSearchParams({ album: ALBUM.title, track: t.name })}`;
    $$('[data-go-library]').forEach(n => n.href = libraryUrl);
    const miniThumb = $('.mini .thumb');
    const miniTitle = $('.mini .t');
    if (miniThumb) miniThumb.setAttribute('href', libraryUrl);
    if (miniTitle) miniTitle.setAttribute('href', libraryUrl);
    $$('[data-now-title]').forEach(n => n.textContent = t.name);
    const sub = $('[data-mini-sub]');
    sub.textContent = `${fmt(state.pos)} / ${fmt(t.dur)} · ${t.kind === 'own' ? 'Owned · FLAC' : 'Streaming'}`;
    sub.classList.toggle('muted', t.kind === 'own');
    ex.nowLabel.querySelector('b').textContent = t.name;
    ex.nowLabel.querySelector('.mono').textContent = t.kind === 'own' ? 'FREE' : `−${fmt(t.dur)}`;
    $('[data-album-meta]').textContent = `${ALBUM.artist} · ${T.length} tracks · own ${T.filter(x => x.kind === 'own').length}`;
  }

  function renderAll() { renderCard(); renderNow(); renderPlay(); renderQuota(); renderMini(); renderCart(); }

  // Streaming quota is charged per second of actual audio playback
  setInterval(() => {
    if (audio.paused) return;
    const t = T[state.now];
    if (t.kind === 'stream') {
      if (state.quota <= 0) { state.playing = false; renderPlay(); syncAudio(); return toast('Out of streaming time'); }
      state.quota--; renderQuota();
    }
  }, 1000);

  /* ======================================================================
     Routing + stage scaling
     ====================================================================== */
  const SCREENS = ['explore', 'album-orbit', 'now-playing'];
  let current = null;
  function go(id) { if (location.hash !== '#/' + id) location.hash = '#/' + id; else route(); }
  function route() {
    const id = SCREENS.includes(location.hash.slice(2)) ? location.hash.slice(2) : 'explore';
    current = id;
    $$('.screen').forEach(s => s.classList.toggle('is-active', s.id === id));
    fit();
  }
  function fit() {
    const stage = $('.screen.is-active .stage');
    if (!stage) return;
    const scene = stage.parentElement, h = +stage.dataset.height;
    const s = Math.min(scene.clientWidth / 390, scene.clientHeight / h, 1.15);
    const left = (scene.clientWidth - 390 * s) / 2;
    const top = stage.dataset.align === 'end' ? scene.clientHeight - h * s : (scene.clientHeight - h * s) / 2;
    stage.style.transform = `translate(${left}px, ${top}px) scale(${s})`;
    if (stage === al.stage) al.bottom = al.oy + (scene.clientHeight - top) / s;
  }
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); go(g.dataset.go); }
    const library = e.target.closest('[data-go-library]');
    if (library) {
      e.preventDefault();
      const params = new URLSearchParams({
        album: ALBUM.title,
        track: T[state.now].name,
      });
      location.href = `owned.html?${params}`;
    }
  });
  addEventListener('hashchange', route);
  addEventListener('resize', fit);

  let last = performance.now();
  (function loop(t) {
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    if (current === 'explore') frameExplore(dt);
    else if (current === 'album-orbit') frameAlbum();
    else if (current === 'now-playing') frameNow();
    requestAnimationFrame(loop);
  })(last);

  renderAll();
  syncAudio();
  route();
  frameExplore(0); frameAlbum(); frameNow();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
})();
