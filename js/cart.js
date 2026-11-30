/* Cart + purchases shared by every page. Load right after js/catalog.js:
   purchased tracks are marked as owned in MU_CATALOG before any page reads it.
   Storage is localStorage only — checkout is mocked until a payment gateway is integrated. */
window.MUCart = (() => {
  const CART_KEY = 'mu.cart', OWNED_KEY = 'mu.owned', ORDERS_KEY = 'mu.orders';
  const TRACK_PRICE = 1.29, ALBUM_DISCOUNT = .15;
  const albums = window.MU_CATALOG.albums;

  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const key = (album, track) => album + '\u241F' + track;

  const owned = new Set(read(OWNED_KEY, []));
  for (const a of albums) for (const t of a.tracks) if (owned.has(key(a.title, t.name))) t.kind = 'own';

  let cart = read(CART_KEY, []);
  const listeners = new Set();
  const save = () => { write(CART_KEY, cart); listeners.forEach(f => f()); };
  addEventListener('storage', e => { if (e.key === CART_KEY) { cart = read(CART_KEY, []); listeners.forEach(f => f()); } });

  const album = title => albums.find(a => a.title === title);
  const track = (title, name) => album(title)?.tracks.find(t => t.name === name);
  const unowned = a => a.tracks.filter(t => t.kind !== 'own');
  // Album price: unowned tracks at a 15% discount, rounded down to .49 / .99
  const albumPrice = a => { a = typeof a === 'string' ? album(a) : a; const n = unowned(a).length; return n ? Math.max(.99, Math.floor(n * TRACK_PRICE * (1 - ALBUM_DISCOUNT) * 2) / 2 - .01) : 0; };
  const money = v => '$' + v.toFixed(2);

  const hasAlbum = title => cart.some(i => i.type === 'album' && i.album === title);
  const hasTrack = (title, name) => hasAlbum(title) || cart.some(i => i.type === 'track' && i.album === title && i.track === name);

  function add(item) {
    const a = album(item.album);
    if (!a) return { ok: false, msg: 'Album not found' };
    if (item.type === 'album') {
      if (!unowned(a).length) return { ok: false, msg: `You already own ${a.title}` };
      if (hasAlbum(a.title)) return { ok: false, msg: `${a.title} is already in your cart` };
      const before = cart.length;
      cart = cart.filter(i => i.album !== a.title);   // album replaces its single tracks
      const replaced = before - cart.length;
      cart.push({ type: 'album', album: a.title });
      save();
      return { ok: true, msg: `${a.title} added to cart` + (replaced ? ' (replaces its single tracks)' : '') };
    }
    const t = track(a.title, item.track);
    if (!t) return { ok: false, msg: 'Track not found' };
    if (t.kind === 'own') return { ok: false, msg: `You already own ${t.name}` };
    if (hasTrack(a.title, t.name)) return { ok: false, msg: `${t.name} is already in your cart` };
    cart.push({ type: 'track', album: a.title, track: t.name });
    save();
    return { ok: true, msg: `${t.name} added to cart` };
  }
  function remove(index) { cart.splice(index, 1); save(); }

  // Priced lines; items that became owned (or vanished from the catalog) are dropped
  function lines() {
    return cart.map((i, index) => {
      const a = album(i.album);
      if (!a) return null;
      if (i.type === 'album') {
        const n = unowned(a).length;
        return n ? { ...i, index, art: a.art, title: a.title, sub: `Album · ${a.artist} · ${n} track${n > 1 ? 's' : ''}`, price: albumPrice(a) } : null;
      }
      const t = track(a.title, i.track);
      return t && t.kind !== 'own' ? { ...i, index, art: a.art, title: t.name, sub: `Track · ${a.title} · ${a.artist}`, price: TRACK_PRICE } : null;
    }).filter(Boolean);
  }
  const total = () => Math.round(lines().reduce((s, l) => s + l.price, 0) * 100) / 100;
  const count = () => lines().length;

  // Mock order: marks everything as owned and empties the cart. Swap for the payment gateway later.
  function checkout(customer) {
    const ls = lines();
    if (!ls.length) throw new Error('Your cart is empty');
    for (const l of ls) {
      const a = album(l.album);
      const tracks = l.type === 'album' ? unowned(a) : [track(a.title, l.track)];
      for (const t of tracks) { t.kind = 'own'; owned.add(key(a.title, t.name)); }
    }
    write(OWNED_KEY, [...owned]);
    const order = { id: 'MU-' + Date.now().toString(36).toUpperCase(), date: new Date().toISOString(), email: customer.email, lines: ls, total: Math.round(ls.reduce((s, l) => s + l.price, 0) * 100) / 100 };
    write(ORDERS_KEY, [...read(ORDERS_KEY, []), order]);
    cart = []; save();
    return order;
  }

  const onChange = f => { listeners.add(f); return () => listeners.delete(f); };

  return { TRACK_PRICE, albums, album, albumPrice, money, hasAlbum, hasTrack, add, remove, lines, total, count, checkout, onChange };
})();
