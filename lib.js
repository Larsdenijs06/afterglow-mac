/* Afterglow — de schermen: platenruggen als navigatie, platenkist, klaphoezen en de zwevende speler. */
'use strict';
(() => {
  if (S.demo || location.hash === '#demo' || !store.get('token')) return;
  const { X, img, esc, el, svg, I } = AG;
  const IC = {
    search: I.search, heart: I.heart, dice: I.dice, stats: I.stats, play: I.play, devices: I.devices, vol: I.vol,
    lib: '<path d="M4 3h2.5v18H4zm5 0h2.5v18H9zm5.2.6 2.4-.7 4.9 17.3-2.4.7z"/>',
    pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>', prev: '<path d="M6 5h2v14H6zM20 5v14L9 12z"/>', next: '<path d="M16 5h2v14h-2zM4 5v14l11-7z"/>',
    lyrics: '<path d="M4 5h16v2H4zm0 4h16v2H4zm0 4h10v2H4zm0 4h7v2H4zm13-3.5a3 3 0 1 0 2 5.2V14h2v-2h-4z"/>',
    gear: '<path d="M4 7h9.2a3 3 0 0 0 5.6 0H20V5h-1.2a3 3 0 0 0-5.6 0H4zm0 12h1.2a3 3 0 0 0 5.6 0H20v-2h-9.2a3 3 0 0 0-5.6 0H4zm0-6h16v-2H4z"/>',
    mini: '<path d="M3 5h18v14H3zm2 2v10h14V7zm6 4h7v5h-7z" fill-rule="evenodd"/>', back: '<path d="M15.4 4.6 14 3.2 5.2 12l8.8 8.8 1.4-1.4L8 12z"/>',
  };
  const NAV = [['', 'Vandaag'], ['kast', 'Platenkast'], ['kies', 'Kies voor mij'], ['mixen', 'Mixen'], ['spelletjes', 'Spelletjes'], ['zoeken', 'Zoeken']];

  const NI = { '': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 6.2a5.8 5.8 0 0 1 5.8 5.8"/>', kast: '<rect x="3.5" y="4" width="4.6" height="16" rx="1.6"/><rect x="8.1" y="4" width="4.6" height="16" rx="1.6"/><path d="m15 5.6 2.6-.7a1 1 0 0 1 1.2.7l3 12.2a1 1 0 0 1-.7 1.2l-2.2.6a1 1 0 0 1-1.2-.7L14.3 6.8a1 1 0 0 1 .7-1.2z"/>',
    kies: '<path d="M12 3.5 13.9 9l5.6 2-5.6 2L12 18.500 10.100 13 4.500 11l5.600-2z"/><path d="M19 16.500v4M17 18.500h4"/>', mixen: '<path d="M4 7h3.200c4.800 0 4.800 10 9.600 10H20M4 17h3.200c1.700 0 2.800-1.200 3.700-2.800M13.200 9.700C14.100 8.200 15.100 7 16.800 7H20"/><path d="m17.500 4.500 2.700 2.500-2.700 2.500M17.500 14.500l2.700 2.500-2.700 2.500"/>',
    spelletjes: '<rect x="2.500" y="7" width="19" height="11.500" rx="5.700"/><path d="M8 10.800v4M6 12.800h4M15 11.500h.010M17.500 14.200h.010"/>', zoeken: '<circle cx="10.800" cy="10.800" r="6.800"/><path d="m16 16 4.500 4.500"/>' };

  /* ---------- opbouw ---------- */
  const lib = el(`<div id="lib">
    <nav id="spines" aria-label="Hoofdmenu">${NAV.map(([k, n]) => `<a href="#/${k}" data-nav="${k}">${svg(NI[k])}<span>${n}</span></a>`).join('')}
      <button id="sp-set" title="Instellingen en sneltoetsen">${svg(IC.gear)}</button></nav>
    <main id="main"><div id="page"></div></main>
    <footer id="mini" aria-label="Speler">
      <div class="mp-bar"><div class="mp-fill"></div></div>
      <button class="mp-art" title="Nu speelt: songtekst en licht (N)"><img alt=""></button>
      <div class="mp-left"><div class="mp-meta"><a class="mp-title" href="#/nu"></a><div class="mp-artist"></div></div></div>
      <button class="mp-here" hidden><b></b><span>Speel hier</span></button>
      <div class="mp-prog"><span class="mp-now">0:00</span><i>/</i><span class="mp-total">0:00</span></div>
      <div class="mp-btns">
        <div class="mp-more"><button class="mp-like" title="Opslaan (H)">${svg(IC.heart)}</button><button class="mp-shuf mini" title="Shuffle">${svg(I.shuffle)}</button><button class="mp-rep mini" title="Herhalen">${svg(I.repeat)}<i>1</i></button>
          <button class="mp-dev" title="Apparaten (D)">${svg(IC.devices)}</button><label class="mp-vol" title="Volume">${svg(IC.vol)}<input type="range" min="0" max="100" value="50" class="mp-volr" aria-label="Volume"></label></div>
        <button class="mp-prev" title="Vorige">${svg(IC.prev)}</button><button class="mp-play" title="Afspelen of pauze (spatie)">${svg(IC.play)}</button><button class="mp-next" title="Volgende">${svg(IC.next)}</button>
      </div>
    </footer></div>`);
  document.body.append(lib);
  const backBtn = el(`<button id="btn-lib" title="Terug (Esc)">${svg(IC.back)}</button>`);
  $('tools').prepend(backBtn);
  backBtn.onclick = () => { location.hash = lastLibHash || '#/'; };
  // pijltje terug op elke pagina: eigen spoor in plaats van history.back, want daar zit het afspeelscherm ook tussen
  const terugBtn = el(`<button id="btn-terug" title="Vorige pagina" aria-label="Terug naar de vorige pagina">${svg(IC.back)}</button>`); lib.append(terugBtn);
  const spoor = []; let gaTerug = false;
  const volgSpoor = (h) => { if (!spoor.length && h !== '#/') spoor.push('#/'); if (spoor.at(-2) === h) spoor.pop(); else if (spoor.at(-1) !== h) spoor.push(h); if (spoor.length > 60) spoor.shift(); body.classList.toggle('kan-terug', spoor.length > 1); };
  terugBtn.onclick = () => { if (spoor.length < 2) return; gaTerug = true; location.hash = spoor.at(-2); };
  $('sp-set').onclick = () => showPanel('settings', true);
  const page = $('page'), main = $('main');

  /* ---------- data ---------- */
  const cache = new Map();
  // Bewaarde gegevens op schijf: zo vraagt een nieuwe start niet weer je hele kast op, en blijft alles zichtbaar als Spotify even niet wil.
  const disk = { open: () => (window.caches ? caches.open('afterglow-data') : Promise.reject()), key: (p) => 'https://bewaard.local' + p,
    async read(p) { try { const r = await (await disk.open()).match(disk.key(p)); return r ? { j: await r.json(), t: +r.headers.get('x-t') } : null; } catch { return null; } },
    async write(p, j) { try { await (await disk.open()).put(disk.key(p), new Response(JSON.stringify(j), { headers: { 'x-t': String(Date.now()) } })); } catch {} } };
  // Nog niets bewaard en Spotify wil even niet? Dan bouwen we de kast uit je hartjes, die staan al op deze Mac.
  let told = false;
  async function fromHearts(path) {
    const l = window.LOKAAL?.pool() || []; if (!l.length) return null; const u = new URL('https://x' + path), o = +(u.searchParams.get('offset') || 0), m = path.match(/^\/albums\/(\w+)$/);
    const tell = () => { if (!told) { told = true; if (store.get('toldDay') === new Date().toDateString()) return; store.set('toldDay', new Date().toDateString()); toast('Spotify geeft je kast nu niet door. Je ziet zolang de platen van je hartjes.', 6000); } };
    if (u.pathname === '/me/albums') { const by = new Map(); l.forEach((t) => { if (t.album.id && (t.album.total_tracks || 0) >= 6 && !by.has(t.album.id)) by.set(t.album.id, { ...t.album, album_type: 'album', type: 'album', artists: t.artists.slice(0, 1) }); }); tell(); const a = [...by.values()]; return { total: a.length, items: a.slice(o, o + 50).map((album) => ({ added_at: '', album })) }; }
    if (m) { const t = l.filter((x) => x.album.id === m[1]).sort((a, b) => (a.track_number || 0) - (b.track_number || 0)); if (!t.length) return null; const full = await window.LOKAAL.fullAlbum(t); if (full) return full; tell(); return { ...t[0].album, album_type: 'album', type: 'album', artists: t[0].artists.slice(0, 1), copyrights: [], tracks: { items: t, total: t.length } }; }
    /* zoeken, artiesten, cijfers en geschiedenis: uit je hartjes en je dagboek */
    const p = u.pathname, lim = +(u.searchParams.get('limit') || 20), uniq = (a) => [...new Map(a.filter((x) => x?.id).map((x) => [x.id, x])).values()], log = (window.SMART?.log() || []).filter((e) => e.u && e.al).map((e) => ({ ...window.LOKAAL.big(e), t: e.t }));
    const alb = (t) => ({ ...t.album, album_type: (t.album.total_tracks || 0) >= 6 ? 'album' : 'single', type: 'album', artists: t.artists.slice(0, 1) }), face = (id) => l.find((t) => t.artists?.some((a) => a.id === id))?.album.images || [], part = (a) => ({ items: a.slice(o, o + lim), total: a.length, offset: o, limit: lim, next: null }), all = uniq([...l, ...log]);
    if (p === '/search') {
      const N = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), w = N(u.searchParams.get('q')).replace(/\b(artist|album|track|year):/g, ' ').replace(/["“”]/g, ' ').split(/\s+/).filter(Boolean), hit = (s) => w.every((x) => N(s).includes(x)); if (!w.length) return null;
      const pl = (await disk.read('/me/playlists?limit=50'))?.j?.items || [], names = (t) => t.artists.map((a) => a.name).join(' ');
      return { tracks: part(all.filter((t) => hit(`${t.name} ${names(t)} ${t.album.name}`)).sort((a, b) => hit(b.name) - hit(a.name))), albums: part(uniq(all.map(alb)).filter((a) => hit(`${a.name} ${a.artists[0]?.name}`))), artists: part(uniq(all.flatMap((t) => t.artists)).filter((a) => hit(a.name)).map((a) => ({ ...a, images: face(a.id) }))), playlists: part(pl.filter((x) => hit(x?.name))) };
    }
    const am = p.match(/^\/artists\/(\w+)(\/albums)?$/); if (am) { const t = all.filter((x) => x.artists?.some((a) => a.id === am[1])); if (!t.length) return null; tell(); return am[2] ? part(uniq(t.filter((x) => x.artists[0].id === am[1]).map(alb)).filter((a) => a.album_type === 'album')) : { ...t[0].artists.find((a) => a.id === am[1]), type: 'artist', images: face(am[1]), genres: [] }; }
    if (p === '/me/player/recently-played') return { items: [...log].reverse().slice(0, 50).map((t) => ({ track: t, played_at: new Date(t.t).toISOString() })) };
    if (/^\/me\/top\/(artists|tracks)$/.test(p)) {
      const days = { short_term: 30, medium_term: 182 }[u.searchParams.get('time_range')] || 9999, from = Date.now() - days * 86400000, src = log.filter((t) => t.t > from), use = src.length >= 5 ? src : days === 9999 ? l : src, n = {}, tr = p.endsWith('tracks'); // eigen telling
      use.forEach((t) => (tr ? [t] : t.artists).forEach((x) => { if (x.id) (n[x.id] ??= { x, c: 0 }).c++; })); return part(Object.values(n).sort((a, b) => b.c - a.c).map(({ x }) => (tr ? x : { ...x, images: face(x.id) })));
    }
    if (p === '/me/library/contains') { const ids = decodeURIComponent(u.searchParams.get('uris') || '').split(','), have = new Set(l.map((t) => t.uri)); return ids.every((x) => /^spotify:track:/.test(x)) ? ids.map((x) => have.has(x)) : null; }
    if (u.pathname === '/me/tracks') return { total: l.length, items: l.slice(o, o + 50).map((track) => ({ added_at: new Date(track.at || 0).toISOString(), track })) };
    return null;
  }
  const keep = (p) => (/^\/(albums|artists)\//.test(p) ? 7 * 86400000 : /^\/me\/top\//.test(p) ? 12 * 3600000 : p === '/me' ? 86400000 : 0);
  function get(path, ttl = 300000) {
    const c = cache.get(path);
    if (c && Date.now() - c.t < ttl) return c.p;
    const store1 = !/^\/(me\/player|me\/library|search)/.test(path);
    const p = (store1 ? disk.read(path) : Promise.resolve(null)).then(async (old) => {
      if (old && Date.now() - old.t < keep(path)) return old.j;
      const r = await api('GET', path);
      if (old && (r.status === 429 || r.status >= 500)) return old.j;
      if (r.status === 429) { const h = await fromHearts(path); if (h) { setTimeout(() => cache.delete(path), 60000); return h; } }
      const plaat = !r.ok && /^\/albums\/(\w+)$/.exec(path)?.[1], uit = plaat && await window.TIP?.reserve(plaat); if (uit) { setTimeout(() => cache.delete(path), 60000); return uit; }
      if (r.status === 403) { $('rescope')?.classList.add('on'); throw new Error('403'); }
      if (!r.ok) throw new Error(String(r.status));
      const j = r.status === 204 ? null : await r.json(); if (store1 && j) disk.write(path, j);
      return j;
    });
    cache.set(path, { p, t: Date.now() }); p.catch(() => cache.delete(path));
    return p;
  }
  const soft = (p) => p.catch(() => null);
  window.onLibraryChange = (id, on) => {
    for (const k of cache.keys()) if (k.startsWith('/me/tracks') || k.startsWith('/me/library/contains')) cache.delete(k);
    document.querySelectorAll('#lib .tr').forEach((r) => { if (r.dataset.id === id) r.classList.toggle('liked', on); });
    if (lastLibHash === '#/liked') stale = true;
    window.SMART?.changed(id, on);
  };
  const artists = (a) => (a || []).map((x) => x.name).join(', ');
  const artistLinks = (a) => (a || []).map((x) => (x.id ? `<a href="#/artist/${x.id}">${esc(x.name)}</a>` : esc(x.name))).join(', ');
  const plainText = (h) => new DOMParser().parseFromString(h || '', 'text/html').body.textContent || '';
  const fmtLong = (ms) => { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} u ${m % 60} min` : `${m} min`; };
  const year = (a) => (a?.release_date || '').slice(0, 4);
  const isLp = (a) => a && a.album_type !== 'single'; // singles en EP's horen niet tussen de platen
  let me = null; const meP = soft(get('/me', 3600000)).then((j) => { me = j; });

  /* ---------- afspelen ---------- */
  let webDevice = null, webPlayer = null;
  window.playData = async (data, quiet = false) => {
    activateAudio(); const { mixed, ...rest } = data; data = rest; if (window.LOKAAL) LOKAAL.mix = !!mixed;
    // een LP begint bij het begin en in de goede volgorde, tenzij je zelf 'Door elkaar' kiest
    const lp = /^spotify:album:/.test(data.context_uri || ''); if (lp && !data.offset && !mixed) data = { ...data, offset: { position: 0 }, position_ms: 0 };
    const order = (on) => api('PUT', '/me/player/shuffle?state=' + on).then((r) => r.ok).catch(() => false); let set = lp || mixed ? await order(!!mixed) : true;
    // speelt het al ergens, dan blijft het daar; op de iPhone nooit blind, anders kiest Spotify zelf een apparaat
    const waar = await DOEL.vers(); let r = window.TELEFOON && !waar?.id ? { status: 404 } : await api('PUT', '/me/player/play', data);
    if (!r.ok && DOEL.elders) { if (!quiet) DOEL.meld(r.status); setTimeout(poll, 450); return false; }
    if (r.status === 404 || r.status === 502) {
      // op de iPhone eerst de Spotify-app (die speelt door als het scherm uit is), slaapt die dan speelt Afterglow zelf; nooit blind, anders kiest Spotify zelf de pc
      let dev = window.TELEFOON ? null : webDevice;
      if (!dev) { const d = await soft(api('GET', '/me/player/devices').then((x) => (x.ok ? x.json() : null))); const l = (d?.devices || []).filter((x) => x.id !== webDevice); const loopt = (d?.devices || []).find((x) => x.is_active); dev = loopt?.id || (window.TELEFOON ? l.find((x) => x.type === 'Smartphone')?.id || webDevice : l.find((x) => x.type === 'Computer')?.id); if (loopt) DOEL.zet(loopt); }
      if (!dev && window.WEK && !quiet) { WEK(data); return false; } // niets wakker: vraag om Spotify even te openen
      if (dev) r = await api('PUT', '/me/player/play?device_id=' + dev, data);
      if (!r.ok && window.TELEFOON && webDevice && dev !== webDevice) r = await api('PUT', '/me/player/play?device_id=' + webDevice, data);
    }
    if (!r.ok && !quiet) { if (r.status === 404) toast('Geen apparaat gevonden. Open Spotify op je pc of telefoon.', 4500); else AG.playErr(r); }
    if (r.ok && !set) setTimeout(() => order(!!mixed), 700); // het apparaat was net nog niet wakker
    setTimeout(poll, 450);
    return r.ok;
  };
  // Op afspelen drukken terwijl Spotify slaapt: verder met dit nummer, op dezelfde plek
  window.speelHier = async () => {
    if (!window.TELEFOON || DOEL.elders || !/^\w{22}$/.test(S.track?.id || '')) return false;
    const uri = 'spotify:track:' + S.track.id, at = { position_ms: Math.round(pos()) };
    return (!!X.ctx && await playData({ context_uri: X.ctx, offset: { uri }, ...at }, true)) || playData({ uris: [uri], ...at }, true);
  };
  const playCtx = (uri, trackUri) => playData(trackUri ? { context_uri: uri, offset: { uri: trackUri } } : { context_uri: uri });
  const playUris = (uris, i = 0) => playData({ uris: uris.slice(Math.max(0, i), Math.max(0, i) + 100) });
  const mixCtx = (uri) => () => playData({ context_uri: uri, mixed: true });
  // Pauze, volgende en vorige rechtstreeks via de speler in de app, als die aan de beurt is.
  window.ownControl = async (action) => {
    if (!webPlayer || !webDevice || (DOEL.nu && DOEL.nu.id !== webDevice)) return false; const st = await webPlayer.getCurrentState().catch(() => null); if (!st) return false;
    const f = { play: 'resume', pause: 'pause', next: 'nextTrack', prev: 'previousTrack' }[action]; if (!f) return false;
    try { await webPlayer[f](); return true; } catch { return false; }
  };
  function activateAudio() { try { webPlayer?.activateElement?.(); } catch {} }
  addEventListener('pointerdown', activateAudio); // de iPhone wil bij elke speler eerst een tik zien
  (async function loadSDK() {
    if (!(store.get('token')?.scope || '').includes('streaming')) return;
    const ok = window.TELEFOON || await navigator.requestMediaKeySystemAccess?.('com.widevine.alpha', [{ initDataTypes: ['cenc'], audioCapabilities: [{ contentType: 'audio/mp4;codecs="mp4a.40.2"' }] }]).then(() => true).catch(() => false);
    if (!ok) return;
    let vers = false; // na een weigering vragen we een nieuwe sleutel, maar maar een keer
    window.onSpotifyWebPlaybackSDKReady = () => {
      webPlayer = new Spotify.Player({ name: window.TELEFOON ? 'Afterglow (deze iPhone)' : 'Afterglow (deze Mac)', getOAuthToken: (cb) => accessToken(vers).then(cb).catch(() => {}), volume: store.get('vol', 0.6) });
      webPlayer.addListener('ready', async ({ device_id }) => {
        vers = false;
        webDevice = window.AFTERGLOW_DEVICE = device_id;
        const r = await api('GET', '/me/player').catch(() => null);
        if (!window.TELEFOON && r && r.status === 204) await api('PUT', '/me/player', { device_ids: [device_id], play: false }).catch(() => {});
      });
      webPlayer.addListener('not_ready', () => { webDevice = null; });
      let t = 0; webPlayer.addListener('player_state_changed', () => { clearTimeout(t); t = setTimeout(poll, 150); });
      webPlayer.addListener('autoplay_failed', () => { toast('Klik ergens in de app om het geluid te starten'); addEventListener('click', () => webPlayer.resume(), { once: true }); });
      webPlayer.addListener('initialization_error', ({ message }) => console.warn('SDK', message));
      webPlayer.addListener('authentication_error', ({ message }) => { console.warn('SDK aanmelden', message); webDevice = window.AFTERGLOW_DEVICE = null; webPlayer.disconnect(); if (!vers) { vers = true; setTimeout(() => webPlayer.connect(), 1500); } });
      webPlayer.addListener('playback_error', ({ message }) => { console.warn('SDK afspelen', message); toast('Dit nummer wil niet afspelen. Probeer het nog eens.', 3500); });
      webPlayer.addListener('account_error', () => toast('Afspelen in de app vraagt Spotify Premium'));
      webPlayer.connect();
    };
    const s = document.createElement('script'); s.src = 'https://sdk.scdn.co/spotify-player.js'; document.head.append(s);
  })();

  /* ---------- bouwstenen ---------- */
  const acts = new Map(), meta = new Map(); let actN = 0;
  const act = (fn) => { const id = 'a' + (++actN); acts.set(id, fn); return id; };
  const pic = (src, cls = '') => (src ? `<img class="${cls}" src="${esc(src)}" alt="" loading="lazy" decoding="async" onload="this.classList.add('in')">` : `<span class="noimg ${cls}">${svg(IC.heart)}</span>`);
  const btn = (label, fn, cls = '', icon = '') => `<button class="btn ${cls}" data-act="${act(fn)}">${icon ? svg(icon) : ''}<span>${label}</span></button>`;

  /* tracklijst als hoestekst: de lijn onder een nummer is zo lang als het nummer duurt */
  function trackList(tracks, ctx, o = {}) {
    const max = Math.max(1, ...tracks.map((t) => t?.duration_ms || 0));
    return `<div class="tracks ${o.art ? 'art' : ''} ${o.cls || ''}">${tracks.map((t, i) => {
      if (!t) return '';
      meta.set(t.id, t);
      const fn = () => (ctx.uri ? playCtx(ctx.uri, t.uri) : playUris(ctx.uris, ctx.uris.indexOf(t.uri)));
      return `<div class="tr" data-id="${esc(t.id)}" data-act="${act(fn)}" style="--len:${((t.duration_ms || 0) / max * 100).toFixed(1)}%">
        <span class="tr-n">${(o.from || 0) + i + 1}</span>${o.art ? pic(img(t.album?.images, 64)) : ''}
        <span class="tr-name">${esc(t.name)}</span><span class="tr-artist">${o.hideArtist && (t.artists || []).length < 2 ? '' : artistLinks(t.artists)}</span>
        <span class="tr-heart">${svg(IC.heart)}</span><span class="tr-time">${fmt(t.duration_ms || 0)}</span><button class="tr-plus" aria-label="Wachtrij, playlist en meer voor ${esc(t.name)}" aria-haspopup="menu" title="Wachtrij, playlist en meer">${window.PLUS}</button></div>`;
    }).join('')}</div>`;
  }
  /* kleine rij hoezen, altijd een regel hoog */
  const strip = (title, list, more = '') => (list.length ? `<section class="sec"><h2>${esc(title)}${more}</h2><div class="strip">${list.map((a) => `<a href="#/${a.kind || 'album'}/${a.id}" class="sl ${a.kind === 'artist' ? 'round' : ''}" data-cover="${esc(img(a.images, 300))}">${pic(img(a.images, 300))}<b>${esc(a.name)}</b><small>${esc(a.note ?? [year(a), a.artists && artists(a.artists)].filter(Boolean).join(', '))}</small></a>`).join('')}</div></section>` : '');

  async function markLiked(max = 120) {
    const ids = [...new Set([...page.querySelectorAll('.tr[data-id]')].slice(0, max).map((r) => r.dataset.id).filter(Boolean))]; let n = 0;
    for (let i = 0; i < ids.length; i += 40) {
      const part = ids.slice(i, i + 40);
      const res = await soft(get('/me/library/contains?uris=' + encodeURIComponent(part.map((x) => 'spotify:track:' + x).join(',')), 60000));
      if (!Array.isArray(res)) return n;
      part.forEach((id, k) => { if (res[k]) { n++; page.querySelectorAll(`.tr[data-id="${id}"]`).forEach((r) => r.classList.add('liked')); } });
    }
    return n;
  }
  const kijkers = new Set(); // opruimen bij een paginawissel, anders blijft de oude pagina in het geheugen
  function pager(list, loadMore, los) { // los: een wand met voorstellen hoort niet bij de lijst zelf
    const sent = el('<div class="sentinel"></div>'); list.after(sent); let busy = null;
    const step = () => (busy ??= loadMore().then((more) => { busy = null; if (!more) { io.disconnect(); sent.remove(); if (pageMore === step) pageMore = null; } else { io.unobserve(sent); io.observe(sent); } return more; }));
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) step(); }, { root: main, rootMargin: '900px' });
    io.observe(sent); kijkers.add(io); if (!los) pageMore = step;
  }
  const append = (list, html) => { const t = document.createElement('template'); t.innerHTML = html; list.append(...t.content.firstElementChild.children); markPlaying(); };

  /* de opengeklapte hoes: links de hoes met de plaat, rechts de tekst */
  function gatefold(o) {
    return `<article class="gate" ${o.uri ? `data-uri="${esc(o.uri)}"` : ''}><div class="sleeve"><div class="platter"><div class="lp" aria-hidden="true">${o.art ? `<img src="${esc(o.art)}" alt="">` : ''}</div>
        <div class="cover ${o.round ? 'round' : ''}">${o.art ? `<img class="in" src="${esc(o.art)}" alt="Hoes van ${esc(o.title)}">` : `<span class="noimg">${svg(o.icon || IC.heart)}</span>`}</div></div>
        <div class="facts">${(o.facts || []).filter(Boolean).map((f) => `<span>${f}</span>`).join('')}</div></div>
      <div class="liner"><h1 class="${o.title.length > 34 ? 'long' : o.title.length > 16 ? 'mid' : ''}">${esc(o.title)}</h1>${o.by ? `<p class="by">${o.by}</p>` : ''}${o.desc ? `<p class="desc">${esc(o.desc)}</p>` : ''}
        <div class="acts">${o.play ? btn('Speel', o.play, 'main', IC.play) : ''}${o.shuffle ? btn('Door elkaar', o.shuffle, '', I.shuffle) : ''}${o.extra || ''}</div>${o.body}</div></article>${o.after || ''}`;
  }

  /* ---------- pagina's ---------- */
  const greet = () => { const h = new Date().getHours(); return h < 6 ? 'Goedenacht' : h < 12 ? 'Goedemorgen' : h < 18 ? 'Goedemiddag' : 'Goedenavond'; };

  async function pageHome(later) {
    const [recent, saved] = await Promise.all([soft(get('/me/player/recently-played?limit=50', 60000)), soft(get('/me/albums?limit=50')), meP]);
    const seen = new Set(), take = (l) => l.filter((a) => a && !seen.has(a.id) && a.images?.length && seen.add(a.id));
    const rec = take((recent?.items || []).map((i) => i.track?.album).filter(isLp)).slice(0, 16);
    window.SMART?.seed(recent?.items || []);
    const sav = (saved?.items || []).map((x) => x.album).filter(isLp);
    if (rec.length < 8) rec.push(...take([...sav]).slice(0, 12 - rec.length)); // weinig platen gedraaid: aanvullen uit je kast
    const sets = { onlangs: rec, bewaard: sav.slice(0, 30) };
    later(() => crate(sets));
    return `<section class="home"><div class="hero"><div class="crate-txt"><button class="btn to-desk" id="to-desk">${svg(IC.back)}<span>Terug naar de platenspeler</span></button><h1 id="c-title"></h1><p class="by" id="c-by"></p>
        <div class="acts"><button class="btn main" id="c-play">${svg(IC.play)}<span>Speel</span></button><button class="btn" id="c-open"><span>Klap open</span></button></div>
        <div class="tabs" id="c-tabs"><button data-s="onlangs" class="on">Onlangs</button><button data-s="bewaard">Bewaard</button><button data-s="nieuw">Nieuw uit</button><button data-s="voorjou">Voor jou</button><button data-s="onbekend">Nog niet gehoord</button></div></div>
        <div class="crate" id="crate" tabindex="0" aria-label="Platenkist. Blader met de pijltjes of het muiswiel."></div></div>
      <div id="smart-home"></div></section>`;
  }

  /* platenkist: bladeren met muiswiel, slepen of pijltjes. De kamer krijgt de kleur van de voorste hoes. */
  let atCrate = false; // de platenkist is een uitstapje: Vandaag begint altijd bij de platenspeler
  document.addEventListener('click', (e) => { if (!atCrate || !e.target.closest('a[href="#/"]')) return; atCrate = false; if (/^#?\/?$/.test(location.hash)) route(true); }, true);
  const straks = (fn) => (herstel ? fn() : setTimeout(fn, 380)); // wat onder het scherm staat, komt pas na de overgang
  let crateKeep = { set: 'onlangs', i: 0 };
  function crate(sets) {
    const box = $('crate'); if (!box) return;
    if (!atCrate && window.TABLE) { TABLE(page.querySelector('.home .hero'), sets, () => { atCrate = true; route(true); }); straks(() => window.SMART?.home($('smart-home'))); return; }
    $('to-desk').onclick = () => { atCrate = false; route(true); };
    let set = crateKeep.set, i = crateKeep.i, list = [], nodes = [], settle = 0;
    function draw(anim = true) {
      nodes.forEach((n, k) => {
        const d = k - i, on = d >= -2 && d <= 7;
        n.style.display = on ? '' : 'none'; if (!on) return;
        n.classList.toggle('front', d === 0); n.style.zIndex = 50 - d;
        n.style.transition = anim ? '' : 'none';
        n.style.transform = d < 0 ? `translate3d(0, ${58 + d * 6}%, 140px) rotateX(${-84}deg)` : `translate3d(0, ${-d * 9.5}%, ${-d * 74}px) rotateX(${d ? -7 : 0}deg)`;
        n.style.opacity = d < 0 ? 0 : d > 6 ? 0 : 1; n.style.pointerEvents = d < 0 ? 'none' : '';
        n.style.setProperty('--shade', Math.min(0.62, d * 0.12));
      });
      const a = list[i]; if (!a) return;
      $('c-title').textContent = a.name; $('c-title').className = a.name.length > 34 ? 'long' : a.name.length > 16 ? 'mid' : '';
      $('c-by').innerHTML = artistLinks(a.artists) + (year(a) ? `, ${year(a)}` : '');
      crateKeep = { set, i };
      clearTimeout(settle); settle = setTimeout(() => { if ($('crate') !== box) return; THEME.page(img(a.images, 300)); if (!a.dz) soft(get('/albums/' + a.id)); }, 170);
    }
    async function load(name) {
      set = name; document.querySelectorAll('#c-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.s === name));
      if (!sets[name]) { $('c-title').textContent = 'Even zoeken'; $('c-title').className = 'mid'; $('c-by').textContent = { nieuw: 'Wat brachten je artiesten uit?', voorjou: 'Nieuwe artiesten die bij je passen' }[name] || 'Welke platen ken je nog niet?'; box.innerHTML = '<div class="wait"><span></span></div>'; sets[name] = (await (name === 'nieuw' ? SMART.releases() : name === 'voorjou' ? TIP.list() : SMART.unheard()).catch(() => null)) || []; }
      list = name === 'voorjou' ? sets[name] : [...sets[name]];
      if (set !== name || $('crate') !== box) return;
      i = Math.min(i, Math.max(0, list.length - 1));
      box.innerHTML = list.map((a) => `<div class="rec"><img src="${esc(img(a.images, 640))}" alt="${esc(a.name)}" draggable="false"></div>`).join('') || '<div class="wait"><span></span></div>';
      nodes = [...box.querySelectorAll('.rec')];
      nodes.forEach(klik);
      if (!list.length) { $('c-title').textContent = 'Even zoeken'; $('c-title').className = 'mid'; $('c-by').textContent = 'Platen die bij je passen'; } draw(false); if (list.length < 8) aanvul();
    }
    const flip = (k) => { i = Math.max(0, Math.min(list.length - 1, k)); draw(); if (i > list.length - 7) aanvul(); };
    let vult = false; async function aanvul() { // geen enkele bak raakt op: na je eigen platen komen voorstellen
      if (vult) return; vult = true; const van = set, l = await TIP.meer(8).catch(() => []); vult = false; if (set !== van || $('crate') !== box) return; if (!list.length) box.innerHTML = l.length ? '' : `<p class="empty">${Date.now() < backoffUntil ? waitText() : 'Even geen verbinding. Probeer het zo nog eens.'}</p>`; list.push(...l.filter((a) => !list.includes(a)));
      l.forEach((a) => { const n = el(`<div class="rec"><img src="${esc(img(a.images, 640))}" alt="${esc(a.name)}" draggable="false"></div>`); box.append(n); nodes.push(n); klik(n, nodes.length - 1); }); draw(false);
    }
    const klik = (n, k) => { n.onclick = () => { if (moved) return; if (k === i) open(); else flip(k); }; };
    const open = async () => { const a = await TIP.echt(list[i]); if (a) location.hash = '#/album/' + a.id; };
    let acc = 0, lock = 0;
    box.addEventListener('wheel', (e) => {
      const dir = Math.sign(e.deltaY); if ((dir > 0 && i >= list.length - 1) || (dir < 0 && i <= 0)) return;
      e.preventDefault(); acc += e.deltaY; if (Math.abs(acc) < 40 || Date.now() - lock < 90) return;
      lock = Date.now(); acc = 0; flip(i + dir);
    }, { passive: false });
    let y0 = null, i0 = 0, moved = false;
    box.addEventListener('pointerdown', (e) => { y0 = e.clientY; i0 = i; moved = false; });
    box.addEventListener('pointermove', (e) => { if (y0 === null || !e.buttons) return; const s = Math.round((e.clientY - y0) / 46); if (s) moved = true; if (i0 + s !== i) flip(i0 + s); });
    addEventListener('pointerup', () => { y0 = null; });
    box.onkeydown = (e) => { const k = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); flip(i + k); } else if (e.key === 'Enter') open(); };
    $('c-play').onclick = async () => { const a = list[i] && await TIP.echt(list[i]); if (a) playCtx(a.uri); }; $('c-open').onclick = open;
    $('c-tabs').onclick = (e) => { const s = e.target.dataset?.s; if (s) { i = 0; load(s); } };
    load(set); straks(() => window.SMART?.home($('smart-home')));
  }

  /* platenkast: alle hoezen, met de plaat die je aanwijst groot ernaast */
  const SHELF = { albums: 'Albums', singles: 'Singles', playlists: 'Playlists', artiesten: 'Artiesten' };
  const shelfTabs = (tab) => `<div class="tabs">${Object.entries(SHELF).map(([k, v]) => `<a href="#/kast/${k}" class="${k === tab ? 'on' : ''}">${v}</a>`).join('')}<a href="#/liked">Hartjes</a><a href="#/mijnkast">In 3D</a>${window.VORM ? `<a href="#/lps" class="${tab === 'lps' ? 'on' : ''}">Echte lp’s</a>` : ''}<a href="#/kast/gerate" class="${tab === 'gerate' ? 'on' : ''} los">Beoordeeld</a><a href="#/tier" class="${tab === 'tier' ? 'on' : ''}">Tierlist</a><a href="#/dagboek">Dagboek</a></div>`;
  async function pageShelf(later, tab = 'albums') {
    if (tab === 'gerate' && window.RATED) return RATED(later, shelfTabs(tab)); const T = SHELF; if (!T[tab]) tab = 'albums';
    let items;
    const alb = tab === 'albums' || tab === 'singles';
    if (alb) {
      const a = await soft(get('/me/albums?limit=50')); items = (a?.items || []).map((x) => ({ ...x.album, kind: 'album', note: artists(x.album.artists) }));
      for (let o = 50; o < Math.min(a?.total || 0, 300); o += 50) items.push(...((await soft(get('/me/albums?limit=50&offset=' + o)))?.items || []).map((x) => ({ ...x.album, kind: 'album', note: artists(x.album.artists) })));
      items = items.filter((x) => isLp(x) === (tab === 'albums'));
    } else if (tab === 'playlists') items = ((await soft(get('/me/playlists?limit=50')))?.items || []).filter(Boolean).map((p) => ({ ...p, kind: 'playlist', note: (p.items || p.tracks)?.total != null ? `${(p.items || p.tracks).total} nummers` : 'Playlist' }));
    else { const f = await soft(get('/me/following?type=artist&limit=50')); items = (f?.artists?.items?.length ? f.artists.items : (await soft(get('/me/top/artists?time_range=long_term&limit=50')))?.items || []).map((a) => ({ ...a, kind: 'artist', note: 'Artiest' })); }
    later(async () => {
      const box = page.querySelector('.shelf'); const peek = page.querySelector('.peek'); let pt = 0, pid = null;
      const look = (a) => { if (!a || a.id === pid) return; pid = a.id; const l = a.tracks?.items || [], g = window.GRADE?.(a.id); peek.hidden = false; THEME.color(img(a.images, 300)).then((c) => { if (c && pid === a.id) { const t = THEME.build(c); for (const [k, v] of [['--paper', t.paper], ['--ink', t.ink], ['--pop', t.accent], ['--on-pop', t.onAccent]]) peek.style.setProperty(k, v); } });
        peek.innerHTML = `<img class="in" src="${esc(img(a.images, 640))}" alt=""><h2>${esc(a.name)}</h2><p>${esc(a.note)}${year(a) ? `, ${year(a)}` : ''}${l.length ? `<br>${l.length} nummers, ${fmtLong(l.reduce((s, t) => s + t.duration_ms, 0))}` : ''}${g ? `<br>Jouw cijfer: ${String(g).replace('.', ',')}` : ''}</p><div class="pk-b"><button class="btn main" data-act="${act(() => playCtx(a.uri))}">${svg(IC.play)}<span>Speel</span></button>${a.kind === 'album' ? `<a class="btn" href="#/tier/${a.id}"><span>Tierlist</span></a>` : ''}</div>${l.length ? `<ol>${l.slice(0, 14).map((t) => `<li data-act="${act(() => playCtx(a.uri, t.uri))}">${esc(t.name)}</li>`).join('')}</ol>` : ''}`; };
      box.addEventListener('mouseover', (e) => { const s = e.target.closest('.spine'); clearTimeout(pt); if (s) pt = setTimeout(() => look(items.find((a) => s.getAttribute('href').endsWith(a.id))), 130); });
      box.addEventListener('mouseover', (e) => { const n = e.target.closest('.spine'); if (n) n.classList.toggle('r', n.getBoundingClientRect().left + 246 > main.getBoundingClientRect().right); }); let sort = store.get('shelfSort', 'kleur');
      const sp = store.get('shelfPick'); store.del('shelfPick'); let gen = sp?.gen || '', vib = sp?.lv ?? null; const cols = new Map(), sq = $('shelf-q'), nrm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      sq.oninput = () => draw(); sq.onkeydown = (e) => { if (e.key === 'Enter') box.querySelector('.spine')?.click(); if (e.key === 'Escape') { sq.value = ''; draw(); sq.blur(); } };
      
      const draw = () => {
        if (!pid && items[0]) setTimeout(() => look(items.find((a) => box.querySelector('.spine')?.getAttribute('href').endsWith(a.id))), 60);
        const f = nrm(sq.value.trim()), l = items.filter((a) => (!f || nrm(a.name + ' ' + a.note).includes(f)) && (!gen || gof(a).includes(gen)) && (vib == null || VIBE.ofAlbum(a) === vib));
        if (sort === 'vibe') l.sort((a, b) => (VIBE.raw(a) ?? 9) - (VIBE.raw(b) ?? 9));
        if (sort === 'naam') l.sort((a, b) => a.name.localeCompare(b.name, 'nl'));
        if (sort === 'jaar') l.sort((a, b) => (year(a) || '9').localeCompare(year(b) || '9'));
        if (sort === 'cijfer') l.sort((a, b) => (window.GRADE?.(b.id) || 0) - (window.GRADE?.(a.id) || 0));
        if (sort === 'kleur') { const v = (a) => { const c = cols.get(a.id); return !c ? 9999 : c[1] < 0.13 ? 1000 + c[2] * 100 : Math.round(((c[0] + 20) % 360) / 18) * 10 + c[2]; }; l.sort((a, b) => v(a) - v(b)); }
        box.innerHTML = l.map((a) => { const c = cols.get(a.id), w = 40 + (parseInt(a.id.slice(-3), 36) % 22 || 0);
          return `<a class="spine" href="#/${a.kind}/${a.id}" style="--w:${w}px;${c ? THEME.css(c) : ''}" title="${esc(a.name)}"><span class="sp-t"><b>${esc(a.name)}</b>${a.kind === 'album' ? `<i>${esc(a.note)}</i>` : ''}</span><span class="sp-c">${a.images?.length ? `<img loading="lazy" src="${esc(img(a.images, 300))}" alt="">` : ''}<b>${esc(a.name)}</b><i>${esc(a.note)}</i></span></a>`; }).join('') || `<p class="empty">${Date.now() < backoffUntil ? waitText() : f ? 'Niets in je kast met die naam.' : gen || vib != null ? 'Zo een staat nog niet in je kast. Hieronder vind je er genoeg.' : 'Je kast is hier nog leeg. Hieronder vind je platen die bij je passen.'}</p>`;
        const ss = $('s-sort'); if (ss) { if (![...ss.options].some((o) => o.value === sort)) sort = 'kleur'; ss.value = sort; }
        const fb = page.querySelector('#fresh'), fk = gen + '|' + vib; if (fb && tab !== 'albums' && !fb.dataset.k) { fb.dataset.k = '-'; fb.innerHTML = '<i hidden></i>'; window.BRON?.onder(fb.firstElementChild, { titel: 'Nog niet in je kast', soorten: tab === 'playlists' ? ['playlist', 'nummer', 'album'] : ['album', 'nummer', 'playlist'] }); } if (tab === 'albums' && fb && fb.dataset.k !== fk) { fb.dataset.k = fk; fb.innerHTML = '<i hidden></i>'; window.BRON?.onder(fb.firstElementChild, { gen, lv: vib, titel: gen || vib != null ? `Nog niet in je kast: ${VIBE.title(gen, vib).toLowerCase()}` : 'Nog niet in je kast' }); }
      };
      $('s-sort').onchange = (e) => { sort = e.target.value; store.set('shelfSort', sort); if (document.startViewTransition) document.startViewTransition(draw).ready.catch(() => {}); else draw(); };
      // genres: teller per genre, en een mix van alles wat overblijft
      const gname = (a) => (a.kind === 'artist' ? a.name : a.artists?.[0]?.name), gof = (a) => (gname(a) && window.GENRE?.known(gname(a))) || [], gbox = page.querySelector('#genres');
      const fbtn = $('s-filter'); if (fbtn) fbtn.onclick = () => { gbox.hidden = !gbox.hidden; fbtn.setAttribute('aria-expanded', !gbox.hidden); };
      const gdraw = (left) => { if (fbtn) { const aan = gen || vib != null; fbtn.classList.toggle('on', !!aan); fbtn.textContent = aan ? (window.VIBE ? VIBE.title(gen, vib) : gen) : alb ? 'Genre en vibe' : 'Genre'; } const n = {}; items.forEach((a) => gof(a).forEach((g) => { n[g] = (n[g] || 0) + 1; })); const l = Object.entries(n).sort((a, b) => b[1] - a[1]); gbox.innerHTML = l.length || left ? `<button data-g="" class="${gen ? '' : 'on'}">Alle genres</button>${l.map(([g, c]) => `<button data-g="${esc(g)}" class="${g === gen ? 'on' : ''}">${esc(g)}<i>${c}</i></button>`).join('')}${left ? `<span>Nog ${left} artiesten uitzoeken…</span>` : ''}` : ''; if (alb && window.VIBE) { const c = [0, 0, 0]; items.forEach((a) => { const v = VIBE.ofAlbum(a); if (v >= 0 && (!gen || gof(a).includes(gen))) c[v]++; }); gbox.insertAdjacentHTML('beforeend', `<div class="vibes"><b>Vibe</b>${VIBE.NAMES.map((n, i) => `<button data-v="${i}" class="${vib === i ? 'on' : ''}">${n}<i>${c[i]}</i></button>`).join('')}${vleft ? `<span>Nog ${vleft} platen beluisteren…</span>` : ''}${gen || vib != null ? `<button class="go" data-mix>${svg(IC.play)}Speel ${esc(VIBE.title(gen, vib).toLowerCase())} uit je hartjes</button>` : ''}</div>`); } };
      gbox.onclick = (e) => { if (e.target.closest('[data-mix]')) return VIBE.play(gen, vib); const v = e.target.closest('[data-v]'); if (v) { vib = vib === +v.dataset.v ? null : +v.dataset.v; gdraw(gleft); draw(); return; } const b = e.target.closest('[data-g]'); if (!b) return; gen = b.dataset.g === gen ? '' : b.dataset.g; gdraw(gleft); draw(); }; let gleft = 0, vleft = 0;
      if (alb && window.VIBE) { const t = items.filter((a) => !VIBE.has(a.id)); vleft = t.length; (async () => { for (const a of t) { if (!box.isConnected) return; await VIBE.album(a); vleft--; if (box.isConnected) { gdraw(gleft); if (vib != null || sort === 'vibe') draw(); } } })(); }
      if (alb) gdraw(0); if (tab !== 'playlists' && window.GENRE) { const todoG = [...new Set(items.map(gname).filter((n) => n && !GENRE.known(n)))]; gleft = todoG.length; gdraw(gleft); todoG.forEach((n) => GENRE.of(n).then(() => { gleft--; if (box.isConnected) { gdraw(gleft); if (gen) draw(); } })); }
      items.forEach((a) => { const c = THEME.known(img(a.images, 64)); if (c) cols.set(a.id, c); }); draw();
      const todo = items.filter((a) => !cols.has(a.id) && a.images?.length); let n = 0;
      await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length && box.isConnected) { const a = todo.shift(), c = await THEME.color(img(a.images, 64)); if (c) { cols.set(a.id, c); if (++n % 14 === 0) draw(); } } }));
      if (n && box.isConnected) draw();
    });
    return `<section class="shelfpage"><header class="top"><h1>Platenkast</h1>${shelfTabs(tab)}
      <input id="shelf-q" placeholder="Zoek in je kast" aria-label="Zoek in je kast" autocomplete="off" spellcheck="false"><div class="kastbalk"><label class="srt"><span>Volgorde</span><select id="s-sort"><option value="kleur">Op kleur</option><option value="naam">Op naam</option>${alb ? '<option value="jaar">Op jaar</option><option value="vibe">Van rustig naar druk</option><option value="cijfer">Op jouw cijfer</option>' : ''}<option value="nieuw">Zoals bewaard</option></select></label>${tab === 'playlists' ? '' : '<button class="btn" id="s-filter" aria-expanded="false" aria-controls="genres">Genre en vibe</button>'}</div><div class="genres" id="genres" hidden></div></header><div class="shelf-wrap wide"><div class="shelf wall"></div><aside class="peek" hidden></aside></div><div id="fresh"></div></section>`;
  }

  async function pageLiked(later) {
    await meP; const first = await get('/me/tracks?limit=50'), total = first?.total || 0;
    const tracks = (first?.items || []).map((x) => x.track).filter(Boolean);
    const ctx = me?.id ? { uri: `spotify:user:${me.id}:collection` } : { uris: tracks.map((t) => t.uri) };
    const play = () => (ctx.uri ? playCtx(ctx.uri) : playUris(ctx.uris));
    later(() => {
      const list = page.querySelector('.tracks'); let off = 50; window.LIST_EXTRA?.(page); const heart = () => page.querySelectorAll('.gate .tr').forEach((r) => r.classList.add('liked')); heart(); SMART.pool().catch(() => {}); const verder = () => window.BRON?.onder(page.querySelector('.gate'), { titel: 'Past bij je hartjes', soorten: ['nummer', 'album', 'playlist'] });
      if (list && off < total) pager(list, async () => { const j = await soft(get(`/me/tracks?limit=50&offset=${off}`)); const m = (j?.items || []).map((x) => x.track).filter(Boolean); if (!m.length) { verder(); return false; } append(list, trackList(m, ctx, { art: true, from: off })); off += 50; heart(); if (off >= total) verder(); return off < total; }); else verder();
    });
    return gatefold({ title: 'Hartjes', uri: ctx.uri, facts: [`${total} nummers`, tracks[0] && `Laatst: ${esc(tracks[0].name)}`], play, shuffle: ctx.uri ? mixCtx(ctx.uri) : () => playUris([...ctx.uris].sort(() => Math.random() - 0.5)), body: trackList(tracks, ctx, { art: true }) });
  }

  async function pagePlaylist(id, later) {
    const p = await get(`/playlists/${id}`); const pickT = (x) => x?.item || x?.track, ok = (t) => t && t.type !== 'episode';
    const more = async (o) => (await soft(get(`/playlists/${id}/items?limit=100&offset=${o}`))) || soft(get(`/playlists/${id}/tracks?limit=100&offset=${o}`));
    const items = await more(0), total = items?.total ?? (p.items || p.tracks)?.total ?? 0; const tracks = (items?.items || []).map(pickT).filter(ok), ctx = { uri: p.uri };
    const cnt = {}; tracks.forEach((t) => (t.artists || []).forEach((x) => { cnt[x.name] = (cnt[x.name] || 0) + 1; })); const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);
    later(() => {
      THEME.page(img(p.images, 300)); markLiked(); window.LIST_EXTRA?.(page, p); const list = page.querySelector('.tracks'); let off = 100; const verder = () => window.BRON?.onder(page.querySelector('.gate'), { titel: 'Past bij deze playlist', soorten: ['nummer', 'album', 'playlist'], zaad: Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 8).map((x) => x[0]) });
      if (list && off < total) pager(list, async () => { const j = await more(off); if (!j?.items?.length) { verder(); return false; } append(list, trackList(j.items.map(pickT).filter(ok), ctx, { art: true, from: off })); off += 100; if (off >= total) verder(); return off < total; }); else verder();
    });
    return gatefold({ title: p.name, uri: p.uri, art: img(p.images, 640), by: top.length ? 'Met vooral ' + esc(top.join(', ')) : '', desc: plainText(p.description), facts: [`${total} nummers`, total <= 100 && fmtLong(tracks.reduce((s, t) => s + (t.duration_ms || 0), 0)), p.owner?.display_name && 'Van ' + esc(p.owner.display_name)],
      play: () => playCtx(p.uri), shuffle: mixCtx(p.uri), body: trackList(tracks, ctx, { art: true }) });
  }

  /* waar kant B begint; 0 als de plaat geen kanten heeft */
  function cutOf(a, l) { const total = l.reduce((s, t) => s + t.duration_ms, 0); if (a.album_type !== 'album' || l.length < 7 || total >= 100 * 60000) return 0; let s = 0; const c = l.findIndex((t) => (s += t.duration_ms) >= total / 2) + 1; return Math.min(Math.max(1, c), l.length - 1); }
  async function pageAlbum(id, later) {
    const a = await get(`/albums/${id}`); const tracks = (a.tracks?.items || []).map((t) => ({ ...t, album: a })), total = tracks.reduce((s, t) => s + t.duration_ms, 0);
    // kant A en B, verdeeld zoals op een echte plaat
    let body; const o = { hideArtist: true };
    const cut = cutOf(a, tracks); if (cut) {
      body = `<h3 class="side">Kant A</h3>${trackList(tracks.slice(0, cut), { uri: a.uri }, o)}<h3 class="side">Kant B</h3>${trackList(tracks.slice(cut), { uri: a.uri }, { ...o, from: cut })}`; } else body = trackList(tracks, { uri: a.uri }, o);
    const artist = a.artists?.[0];
    later(async () => {
      THEME.page(img(a.images, 300)); window.ALBUM_EXTRA?.(a, page); const n = await markLiked(); if (n) page.querySelector('.facts')?.append(el(`<span>${n} met een hartje</span>`));
      if (artist?.name) window.BRON?.onder(page.querySelector('.gate'), { titel: 'In dezelfde sfeer', zaad: [artist.name] });
      if (!artist?.id) return; const more = await soft(get(`/artists/${artist.id}/albums?include_groups=album&limit=10`)); const l = (more?.items || []).filter((x) => x.id !== a.id && GEWOON.nummer(x.name));
      if (l.length && page.querySelector(`.gate[data-uri="${a.uri}"]`)) { const s = el(strip('Meer van ' + artist.name, l.map((x) => ({ ...x, note: year(x) })))); s.querySelector('h2').innerHTML = `<a class="kop-a" href="#/artist/${artist.id}" title="Naar ${esc(artist.name)}">Meer van ${esc(artist.name)}</a>`; page.querySelector('.gate').after(s); }
    });
    return gatefold({ title: a.name, uri: a.uri, art: img(a.images, 640), by: artistLinks(a.artists), facts: [a.release_date && new Date(a.release_date).toLocaleDateString('nl', a.release_date.length > 7 ? { day: 'numeric', month: 'long', year: 'numeric' } : { year: 'numeric' }), `${tracks.length} nummers, ${fmtLong(total)}`, a.label && esc(a.label)],
      play: () => playCtx(a.uri), shuffle: mixCtx(a.uri), body });
  }

  async function pageArtist(id, later) {
    const R = [['short_term', 'deze maand'], ['medium_term', 'dit halfjaar'], ['long_term', 'aller tijden']]; const a = await get(`/artists/${id}`);
    const [al, al2, found, ...tops] = await Promise.all([soft(get(`/artists/${id}/albums?include_groups=album&limit=10`)), soft(get(`/artists/${id}/albums?include_groups=album&limit=10&offset=10`)), soft(get('/search?' + new URLSearchParams({ q: `artist:"${a.name}"`, type: 'track', limit: 10 }))),
      ...R.map(([r]) => soft(get(`/me/top/artists?time_range=${r}&limit=50`))), ...R.map(([r]) => soft(get(`/me/top/tracks?time_range=${r}&limit=50`)))]);
    const popular = (found?.tracks?.items || []).filter((t, i, l) => t?.artists?.some((x) => x.id === id) && GEWOON.nummer(t.name) && l.findIndex((y) => y?.name === t.name) === i).slice(0, 10);
    const names = new Set(), disc = [...(al?.items || []), ...(al2?.items || [])].filter((x) => GEWOON.nummer(x.name)).sort((x, y) => x.name.length - y.name.length).filter((x) => { const n = x.name.toLowerCase().replace(/\s*[([-].*?(deluxe|remaster|anniversary|edition|expanded|version|bonus).*$/, '').trim(); return !names.has(n) && names.add(n); }).sort((x, y) => (x.release_date || '').localeCompare(y.release_date || ''));
    let rank = null; tops.slice(0, 3).forEach((t, k) => { const i = (t?.items || []).findIndex((x) => x.id === id); if (i >= 0 && (!rank || i < rank.i)) rank = { i, l: R[k][1] }; });
    const favs = []; tops.slice(3).forEach((t) => (t?.items || []).forEach((x) => { if (x.artists?.some((y) => y.id === id) && !favs.some((f) => f.id === x.id)) favs.push(x); }));
    const mine = window.SMART ? (await SMART.pool()).filter((t) => t.a.some((x) => x.id === id)) : [];
    later(() => { THEME.page(img(a.images, 300)); markLiked(); window.ARTIST_EXTRA?.(a, page); window.BRON?.onder(page.querySelector('.artpage'), { titel: `Klinkt als ${a.name}`, zaad: [a.name] }); });
    return `<section class="artpage"><header><div class="a-photo">${a.images?.length ? `<img src="${esc(a.images[0].url)}" alt="${esc(a.name)}">` : ''}</div><div class="a-txt">${rank ? `<p class="hello">Nummer ${rank.i + 1} in jouw top van ${rank.l}</p>` : ''}<h1 class="${a.name.length > 16 ? 'mid' : ''}">${esc(a.name)}</h1>
        <div class="acts">${btn('Speel', () => playCtx(a.uri), 'main', IC.play)}${mine.length > 2 ? btn(`Jouw ${mine.length} hartjes`, () => SMART.play(mine, a.name), '', IC.heart) : ''}</div></div></header>
      ${popular.length ? `<section class="sec populair"><h2>Populair</h2>${trackList(popular, { uris: popular.map((t) => t.uri) }, { art: true, hideArtist: true })}</section>` : ''}
      <section class="sec ditis" id="ditis" hidden></section>
      ${favs.length ? `<section class="sec"><h2>Jij draait vooral</h2>${trackList(favs.slice(0, 8), { uris: favs.map((t) => t.uri) }, { art: true, hideArtist: true })}</section>` : ''}
      ${disc.length ? `<section class="sec"><h2>Door de jaren heen</h2><div class="years">${disc.map((x) => `<a href="#/album/${x.id}"><time>${year(x)}</time>${pic(img(x.images, 300))}<b>${esc(x.name)}</b></a>`).join('')}</div></section>` : ''}</section>`;
  }

  let lastQuery = '', sSeq = 0, keepT = 0;
  async function pageSearch(later) {
    later(() => { const q = $('q'); let t = 0; q.focus(); q.select(); q.oninput = () => { clearTimeout(t); t = setTimeout(() => runSearch(q.value.trim()), 230); }; runSearch(q.value.trim()); });
    return `<section class="find"><input id="q" placeholder="Wat wil je horen?" value="${esc(lastQuery)}" autocomplete="off" spellcheck="false" aria-label="Zoeken"><div id="sres"></div></section>`;
  }
  async function runSearch(q) {
    lastQuery = q; store.set('lastQuery', q); const seq = ++sSeq, box = $('sres'); if (!box) return; if (!q) { window.ZOEK_START?.(box); const r = store.get('searches', []); const tips = ['rustige rock', 'drukke metal', '40 minuten', 'blauw', 'een LP die ik nog niet ken']; box.innerHTML = `<div class="zoektips">${tips.map((x) => `<button class="btn" data-act="${act(() => { const o = window.PAL_SAY?.(x === tips[4] ? 'nieuw' : x)[0]; o?.run(); })}">${esc(x[0].toUpperCase() + x.slice(1))}</button>`).join('')}</div>` + (r.length ? `<section class="sec"><h2>Laatst gezocht</h2><div class="names">${r.map((x) => `<button data-act="${act(() => { $('q').value = x; runSearch(x); })}">${esc(x)}</button>`).join('')}</div></section>` : ''); return; }
    const j = await soft(get('/search?' + new URLSearchParams({ q, type: 'track,artist,album,playlist', limit: 10 }), 60000)); if (seq !== sSeq || !box.isConnected) return;
    const f = (k) => (j?.[k]?.items || []).filter(Boolean), eerst = (l) => (/mix|karaoke/i.test(q) ? l : [...l.filter((x) => GEWOON.nummer(x.name)), ...l.filter((x) => !GEWOON.nummer(x.name))]), tr = eerst(f('tracks')), ar = f('artists'), al = eerst(f('albums')), // remixes onderaan, tenzij je erom vraagt
      pl = f('playlists');
    if (!tr.length && !ar.length && !al.length) { box.innerHTML = `<p class="empty">Niets gevonden voor “${esc(q)}”. Dit past wel bij je.</p><i hidden></i>`; window.BRON?.onder(box.lastElementChild, { titel: 'Blijf ontdekken' }); return; }
    acts.clear(); clearTimeout(keepT); keepT = setTimeout(() => store.set('searches', [q, ...store.get('searches', []).filter((x) => !q.toLowerCase().startsWith(x.toLowerCase()) && x !== q)].slice(0, 8)), 2500);
    box.innerHTML = `<div class="cols"><section class="sec"><h2>Nummers</h2>${trackList(tr, { uris: tr.map((t) => t.uri) }, { art: true })}</section>
      <section class="sec"><h2>Artiesten</h2><div class="names">${ar.slice(0, 7).map((a) => `<a href="#/artist/${a.id}">${pic(img(a.images, 64), 'round')}${esc(a.name)}</a>`).join('')}</div></section></div>${strip('Albums', al)}${strip('Playlists', pl.map((p) => ({ ...p, kind: 'playlist', note: p.owner?.display_name || '' })))}`;
    box.insertAdjacentHTML('beforeend', '<i hidden></i>'); window.BRON?.onder(box.lastElementChild, { titel: `Meer bij “${q}”`, soorten: ['nummer', 'album', 'playlist'], q }); markPlaying(); markLiked(10); const c = ar[0]?.images?.length ? ar[0] : tr[0]?.album; if (c) THEME.page(img(c.images, 300));
  }

  /* ---------- router ---------- */
  let herstel = false; let lastLibHash = '#/', renderSeq = 0, renderedHash = null, wasNp = false, traversed = false, stale = false, pageMore = null; const scrollMemo = new Map();
  window.navigation?.addEventListener('navigate', (e) => { traversed = e.navigationType === 'traverse'; });
  const PAGES = { '': pageHome, kast: (l, p) => pageShelf(l, p[1]), bibliotheek: (l, p) => pageShelf(l, p[1]), liked: pageLiked, zoeken: pageSearch, playlist: (l, p) => pagePlaylist(p[1], l), album: (l, p) => pageAlbum(p[1], l), artist: (l, p) => pageArtist(p[1], l) };
  async function route(again) {
    const h = location.hash || '#/'; if (h === '#demo') return;
    const parts = h.replace(/^#\/?/, '').split('/'), np = parts[0] === 'nu'; body.classList.toggle('lib-open', !np); THEME.follow(np);
    const fromNp = wasNp; wasNp = np; if (np) { pokeUI(); requestAnimationFrame(() => scrollTo(S.active, true)); return; }
    if (renderedHash === h && fromNp && !stale && again !== true) return;
    const restore = traversed || fromNp || gaTerug; gaTerug = false; volgSpoor(h); if (renderedHash === lastLibHash) scrollMemo.set(lastLibHash, main.scrollTop);
    lastLibHash = h; renderedHash = null; stale = false; pageMore = null;
    const nav = { album: 'kast', playlist: 'kast', artist: 'kast', liked: 'kast', bibliotheek: 'kast', mix: 'mixen', raad: 'spelletjes', toernooi: 'spelletjes', krillion: 'spelletjes', tier: 'kast', dagboek: 'kast', cijfers: 'kast', timer: 'mixen', jaar: 'kast', terugblik: 'kast', prestaties: 'kast', blad: 'kast', zinnen: 'kast', lps: 'kast', regels: 'mixen', stemming: 'mixen', route: 'mixen', tijdmachine: 'mixen', blind: 'mixen', week: 'mixen', stamboom: 'mixen', smaak: 'mixen', mixtape: 'mixen', wereld: 'mixen', speel: 'spelletjes' }[parts[0]] ?? parts[0];
    document.querySelectorAll('#spines a').forEach((a) => a.classList.toggle('on', a.dataset.nav === nav));
    const seq = ++renderSeq, fns = [], later = (fn) => fns.push(fn);
    // de vorige pagina blijft staan tot de nieuwe er is; alleen bij traag laden een rustig wachtscherm
    const wait = setTimeout(() => { if (seq === renderSeq) { page.className = 'loading'; page.innerHTML = '<div class="wait"><span></span></div>'; main.scrollTop = 0; } }, 450);
    let html; const fn = PAGES[parts[0]] || window.SMART?.pages[parts[0]] || pageHome;
    try { html = await fn(later, parts); } catch (e) { console.warn(e); html = `<p class="empty">Dit kon niet geladen worden.${e.message === '403' ? ' Koppel Spotify opnieuw via de melding onderaan.' : ' Controleer je verbinding en probeer het opnieuw.'}</p>`; }
    clearTimeout(wait); if (seq !== renderSeq) return;
    let swapped = false; const swap = () => {
      if (swapped || seq !== renderSeq) return; swapped = true;
      kijkers.forEach((io) => io.disconnect()); kijkers.clear(); page.className = 'page-in'; page.innerHTML = html; page.dataset.p = parts[0] || 'home'; main.scrollTop = 0; markPlaying(); renderedHash = h;
      if (!['album', 'playlist', 'artist', '', 'zoeken', 'mix', 'kies', 'tier'].includes(parts[0])) THEME.page(null);
      herstel = restore && scrollMemo.has(h) && scrollMemo.get(h) > 0; fns.forEach((f) => { try { f(); } catch (e) { console.warn(e); } }); if (herstel) return restoreScroll(scrollMemo.get(h), seq);
    };
    // de hoes waar je op tikte vliegt naar zijn plek op de albumpagina
    const vl = parts[0] === 'album' ? LIB.vlieg || page.querySelector('.rec.front') : null; LIB.vlieg = null;
    THEME.wissel(swap, vl); // ook als het venster niet getekend wordt
  }
  async function restoreScroll(to, seq) {
    main.scrollTop = to; let touched = false; const stop = () => { touched = true; };
    main.addEventListener('wheel', stop, { passive: true, once: true }); main.addEventListener('pointerdown', stop, { once: true });
    for (let k = 0; k < 50 && !touched && seq === renderSeq && !pageMore && main.scrollHeight - main.clientHeight < to; k++) await new Promise((r) => setTimeout(r, 40)); // onderdelen die nog binnenkomen
    while (!touched && seq === renderSeq && pageMore && main.scrollHeight - main.clientHeight < to) if (!await pageMore()) break;
    if (!touched && seq === renderSeq) main.scrollTop = to; main.removeEventListener('wheel', stop); main.removeEventListener('pointerdown', stop);
  }
  addEventListener('hashchange', route);
  document.addEventListener('click', (e) => { const n = e.target.closest?.('a[href^="#/album/"]'); LIB.vlieg = n && page.contains(n) ? n.querySelector('img') : null; }, true);
  document.addEventListener('click', (e) => {
    if (!lib.contains(e.target)) return; const a = e.target.closest('[data-act]'), link = e.target.closest('a[href]');
    if (link && (!a || a.contains(link))) return; if (a) acts.get(a.dataset.act)?.();
  });

  /* ---------- speler ---------- */
  const mini = $('mini'), q = (s) => mini.querySelector(s);
  q('.mp-art').onclick = () => { location.hash = '#/nu'; };
  q('.mp-play').onclick = () => { activateAudio(); control('toggle'); }; q('.mp-prev').onclick = () => control('prev'); q('.mp-next').onclick = () => control('next');
  q('.mp-like').onclick = () => AG.toggleLike(); q('.mp-dev').onclick = () => AG.openDevices(); q('.mp-shuf').onclick = () => $('btn-shuffle').click(); q('.mp-rep').onclick = () => $('btn-repeat').click();
  q('.mp-volr').oninput = (e) => { AG.setVolume(+e.target.value); store.set('vol', e.target.value / 100); }; q('.mp-volr').onchange = (e) => e.target.blur();
  // speelt de muziek ergens anders? Dan met een klik naar deze Mac halen, op dezelfde plek in het nummer
  const here = q('.mp-here'); here.onclick = async () => { here.disabled = true; const r = await api('PUT', '/me/player', { device_ids: [window.AFTERGLOW_DEVICE], play: true }).catch(() => null); toast(r?.ok ? 'Speelt nu op deze Mac' : 'Overnemen lukte niet, probeer het nog eens'); setTimeout(() => { here.disabled = false; poll(); }, 1200); };
  const barEl = q('.mp-bar'); let drag = null, greep = null; const at = (x) => { const r = barEl.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - r.left) / r.width)); };
  // de hele capsule is de voortgangsbalk: klik of sleep ergens op het lege deel
  mini.addEventListener('pointerdown', (e) => { if (!S.track || e.button || e.target.closest('button, a, input, label')) return; drag = at(e.clientX); greep = { x: e.clientX, echt: !!e.target.closest('.mp-prog') }; mini.setPointerCapture(e.pointerId); mini.classList.add('drag'); });
  mini.addEventListener('pointermove', (e) => { if (drag !== null) { greep.echt ||= Math.abs(e.clientX - greep.x) > 24; drag = at(e.clientX); tick(); } });
  mini.addEventListener('pointerup', (e) => { if (drag === null) return; if (greep.echt) seek(at(e.clientX) * S.track.duration); drag = null; mini.classList.remove('drag'); });
  const prevTrack = window.onTrack;
  window.onTrack = (t) => {
    prevTrack?.(t); delete mini.dataset.last; const im = q('.mp-art img'); im.classList.remove('in'); im.onload = () => im.classList.add('in'); im.src = t.art || '';
    q('.mp-title').textContent = t.name; q('.mp-artist').innerHTML = NAMEN(t.artists); q('.mp-total').textContent = fmt(t.duration);
    mini.classList.add('has'); mini.classList.remove('swap'); void mini.offsetWidth; mini.classList.add('swap'); markPlaying(); THEME.refresh();
  };
  if (S.track) window.onTrack(S.track);
  function markPlaying() {
    const id = S.track?.id; document.querySelectorAll('#lib .tr').forEach((r) => r.classList.toggle('now', !!id && r.dataset.id === id));
    const g = page.querySelector('.gate'); g?.classList.toggle('spinning', !!X.ctx && X.ctx === g.dataset.uri);
  }
  let shownPlay = null, shownCtx;
  function tick() {
    if (!body.classList.contains('lib-open') || document.hidden || body.classList.contains('mini-mode')) return;
    if (shownPlay !== S.playing) { shownPlay = S.playing; q('.mp-play').innerHTML = svg(S.playing ? IC.pause : IC.play); mini.classList.toggle('playing', S.playing); }
    if (shownCtx !== X.ctx) { shownCtx = X.ctx; markPlaying(); }
    if (!S.track) { mini.classList.toggle('has', !!window.showLast?.()); return; }
    const p = drag !== null ? drag * S.track.duration : pos(), f = Math.min(1, p / S.track.duration); q('.mp-fill').style.transform = `scaleX(${f.toFixed(4)})`;
    page.querySelectorAll('.tr.now').forEach((n) => n.style.setProperty('--prog', f.toFixed(4))); const now = fmt(p); if (q('.mp-now').textContent !== now) q('.mp-now').textContent = now;
    q('.mp-like').classList.toggle('on', X.liked); q('.mp-like').style.display = S.track.episode ? 'none' : ''; q('.mp-shuf').classList.toggle('on', X.shuffle); q('.mp-rep').classList.toggle('on', X.repeat !== 'off'); q('.mp-rep').classList.toggle('one', X.repeat === 'track');
    const away = !!(!window.TELEFOON && window.AFTERGLOW_DEVICE && X.device?.id && X.device.id !== window.AFTERGLOW_DEVICE && S.playing); if (here.hidden === away) here.hidden = !away; if (away && here.firstChild.textContent !== X.device.name) here.firstChild.textContent = X.device.name;
    const vr = q('.mp-volr'); if (document.activeElement !== vr && X.volume != null && +vr.value !== X.volume) vr.value = X.volume;
  }
  setInterval(tick, 250); setTimeout(tick, 60);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !body.classList.contains('lib-open') && !document.querySelector('.panel.on')) location.hash = lastLibHash;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.ctrlKey || e.metaKey || !body.classList.contains('lib-open') || document.querySelector('.panel.on')) return;
    if (e.key === 'n' || e.key === 'N') location.hash = '#/nu'; if (/^[1-6]$/.test(e.key)) location.hash = '#/' + NAV[e.key - 1][0]; if (e.altKey && e.key === 'ArrowLeft') history.back();
  });
  window.LIB = { pager, shelfTabs, fromHearts, get, soft, meta, IC, act, btn, pic, strip, trackList, gatefold, artistLinks, artists, fmtLong, year, playCtx, playUris, page, route, markLiked, greet, cut: cutOf, isLp, loaded: () => !pageMore, loadAll: async () => { while (pageMore) if (!await pageMore()) break; }, forget: (p) => { for (const k of cache.keys()) if (k.startsWith(p)) cache.delete(k); } };
  window.LIB.start = () => { THEME.refresh(); route(); };
})();
