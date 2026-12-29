/* Afterglow extra's: hartje, volume, shuffle/herhalen, apparaten, volgende nummer, zoeken,
   weergaven, statistieken, slaaptimer, album-roulette, lichtdeeltjes en "Nu speelt". */
'use strict';
(() => {
  const NEED = ['user-library-read', 'user-library-modify', 'user-top-read', 'user-read-recently-played', 'playlist-read-private', 'streaming'];
  const X = {
    liked: false, volume: null, shuffle: false, repeat: 'off', device: null, next: null,
    sleepEnd: 0, sleepMin: 0, view: store.get('view2', 'plaat'), kaal: store.get('kaal', false), firstTrack: true,
  };

  /* ---------- hulpjes ---------- */
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = (p, vb = '0 0 24 24') => `<svg viewBox="${vb}">${p}</svg>`;
  const live = () => {
    if (S.demo) { toast('Koppel Spotify om dit te gebruiken'); return false; }
    return !!store.get('token');
  };
  const img = (images, size = 300) => {
    if (!images?.length) return '';
    const fit = [...images].sort((a, b) => (a.width || 0) - (b.width || 0)).find((i) => (i.width || 999) >= size);
    return (fit || images[0]).url;
  };
  async function getJ(path) {
    const r = await api('GET', path);
    if (r.status === 403) { askRescope(); throw new Error('scope'); }
    if (r.status === 429) { const h = await window.LIB?.fromHearts?.(path); if (h) return h; } // Spotify wil even niet: gebruik wat hier al staat
    if (!r.ok) throw new Error(r.status);
    return r.status === 204 ? null : r.json();
  }
  function playErr(r) {
    if (r.status === 404) toast('Geen actief Spotify-apparaat. Open Spotify ergens of kies een apparaat (D).', 3500);
    else if (r.status === 403) toast('Spotify staat dit nu niet toe.');
    else if (r.status === 429) toast(waitText(), 6000);
    else toast('Spotify gaf een fout (' + r.status + '). Probeer het zo nog eens.', 4000);
  }
  async function play(data) {
    if (!live()) return;
    if (window.playData) return window.playData(data);
    const r = await api('PUT', '/me/player/play', data);
    if (!r.ok) playErr(r); else setTimeout(poll, 500);
  }

  const I = {
    heart: '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>',
    shuffle: '<path d="M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z"/>',
    repeat: '<path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/>',
    search: '<path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="4.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8.2" cy="8.2" r="1.6"/><circle cx="15.8" cy="15.8" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="15.8" cy="8.2" r="1.6"/><circle cx="8.2" cy="15.8" r="1.6"/>',
    stats: '<path d="M4 10h3.5v10H4zm6.25-6h3.5v16h-3.5zM16.5 13H20v7h-3.5z"/>',
    devices: '<path d="M17 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm-5 2.2a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zM12 19.5a4.3 4.3 0 1 1 0-8.6 4.3 4.3 0 0 1 0 8.6z"/>',
    view: '<path d="M12 3 2 8l10 5 10-5-10-5zm0 13L4.2 12.1 2 13.2l10 5 10-5-2.2-1.1L12 16z"/>',
    moon: '<path d="M12.3 22A10 10 0 0 1 9.6 2.4a.8.8 0 0 1 .9 1.1 8 8 0 0 0 10 10 .8.8 0 0 1 1.1.9A10 10 0 0 1 12.3 22z"/>',
    queue: '<path d="M3 6h12v2H3zm0 4h12v2H3zm0 4h8v2H3zm14 0v-3h2v3h3v2h-3v3h-2v-3h-3v-2z"/>',
    vol: '<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/>',
    play: '<path d="M7 4v16l14-8z"/>',
  };

  /* =========================================================
     Elementen toevoegen
     ========================================================= */
  const bar = $('bar'), controls = $('controls'), tools = $('tools');
  const likeBtn = el(`<button id="btn-like" title="Opslaan in je bibliotheek (H)">${svg(I.heart)}</button>`);
  $('meta').after(likeBtn);
  const shufBtn = el(`<button id="btn-shuffle" class="mini" title="Shuffle">${svg(I.shuffle)}</button>`);
  const repBtn = el(`<button id="btn-repeat" class="mini" title="Herhalen">${svg(I.repeat)}<i>1</i></button>`);
  controls.prepend(shufBtn); controls.append(repBtn);

  const T = (id, icon, title) => el(`<button id="${id}" title="${title}">${svg(icon)}</button>`);
  tools.prepend(
    T('btn-search', I.search, 'Zoeken (/)'),
    T('btn-dice', I.dice, 'Willekeurig album uit je bibliotheek (R)'),
    T('btn-stats', I.stats, 'Mijn statistieken (S)'),
    T('btn-devices', I.devices, 'Apparaten (D)'),
    T('btn-view', I.view, 'Andere weergave (V)'),
    T('btn-sleep', I.moon, 'Slaaptimer (Z)'),
  );

  const stage = $('stage');
  stage.prepend(el(`<div id="vinyl"><div class="disc"><div class="grooves"></div><img class="label" alt=""><div class="hole"></div><div class="shine"></div></div><div class="arm"><div class="arm-base"></div><div class="arm-stick"></div><div class="arm-head"></div></div></div>`));

  stage.prepend(el('<div id="np-cover"><div class="lp"><img alt=""></div><img class="np-c" alt=""></div>'));
  // klik op de hoes of de plaat: naar het album
  const naarAlbum = async () => {
    const t = S.track; if (!t || t.episode || S.demo) return; let id = t.albumId;
    if (!id && t.album) { const j = await getJ('/search?' + new URLSearchParams({ q: `album:${t.album} artist:${t.artists[0] || ''}`, type: 'album', limit: 5 })).catch(() => null); id = j?.albums?.items?.[0]?.id; }
    if (id) location.hash = '#/album/' + id; else toast('Dit album kan ik nu niet vinden.');
  };
  for (const n of [$('np-cover'), $('vinyl'), $('big-art')]) { n.title = 'Naar het album'; n.style.cursor = 'pointer'; n.setAttribute('role', 'button'); n.setAttribute('aria-label', 'Naar het album'); n.addEventListener('click', (e) => { e.stopPropagation(); naarAlbum(); }); }
  /* klik op een artiestnaam, waar dan ook: naar de artiest */
  const naarArtiest = async (n) => {
    const naam = n.dataset.a, zelfde = (x) => x?.id && x.name?.toLowerCase() === naam.toLowerCase(); let id = n.dataset.i || (X.item?.artists || []).find(zelfde)?.id;
    if (!id) { const l = (await getJ('/search?' + new URLSearchParams({ q: naam, type: 'artist', limit: 5 })).catch(() => null))?.artists?.items || []; id = (l.find(zelfde) || l[0])?.id; }
    if (id) location.hash = '#/artist/' + id; else toast('Deze artiest kan ik nu niet vinden.');
  };
  const opNaam = (e) => { const n = e.target.closest?.('.naar-a'); if (!n || (e.type === 'keydown' && e.key !== 'Enter')) return; e.preventDefault(); e.stopImmediatePropagation(); naarArtiest(n); };
  addEventListener('click', opNaam, true); addEventListener('keydown', opNaam, true);
  const canvas = el('<canvas id="particles"></canvas>');
  $('vignette').before(canvas);

  document.body.append(
    el(`<div id="upnext"><div class="un-label">Hierna</div><div class="un-row"><img alt=""><div><div class="un-title"></div><div class="un-artist"></div></div></div></div>`),
    el(`<div id="nowcard"><img alt=""><div><div class="nc-label">Nu speelt</div><div class="nc-title"></div><div class="nc-artist"></div></div></div>`),
    el(`<div id="volhud">${svg(I.vol)}<div class="vh-track"><div class="vh-fill"></div></div><span class="vh-num"></span></div>`),
    el(`<div id="sleepchip">${svg(I.moon)}<span></span></div>`),
    el(`<div id="rescope"><span>Afterglow heeft nieuwe functies. Geef Spotify nog één keer toestemming om ze te gebruiken.</span><button class="small" id="btn-rescope">Opnieuw koppelen</button></div>`),

    el(`<section id="search-panel" class="panel xpanel"><div class="xcard wide">
      <div class="search-head">${svg(I.search)}<input id="search-input" placeholder="Zoek een nummer, artiest of album…" autocomplete="off" spellcheck="false"></div>
      <div id="search-results"><p class="hint">Typ om te zoeken. <kbd>↑</kbd><kbd>↓</kbd> kiezen, <kbd>Enter</kbd> afspelen, <kbd>Shift</kbd>+<kbd>Enter</kbd> in de wachtrij.</p></div>
    </div></section>`),

    el(`<section id="stats-panel" class="panel xpanel"><div class="xcard wide">
      <div class="stats-head"><h2>Jouw muziek</h2>
        <div class="tabs"><button data-r="short_term" class="on">4 weken</button><button data-r="medium_term">6 maanden</button><button data-r="long_term">Altijd</button></div></div>
      <div class="stats-body"><div><h3>Top nummers</h3><ol id="top-tracks"></ol></div><div><h3>Top artiesten</h3><div id="top-artists"></div></div></div>
    </div></section>`),

    el(`<section id="devices-panel" class="panel xpanel"><div class="xcard"><h2>Speel af op…</h2><div id="device-list"></div>
      <p class="hint">Staat je apparaat er niet tussen? Open Spotify op dat apparaat, dan verschijnt het hier.</p></div></section>`),

    el(`<section id="roulette" class="panel"><div class="rl-wrap">
      <div class="rl-title">Album-roulette</div>
      <div class="rl-window"><div class="rl-strip"></div><div class="rl-pointer"></div></div>
      <div class="rl-result"><div class="rl-album"></div><div class="rl-artist"></div></div>
      <div class="rl-actions"><button class="small" id="rl-again">Nog een keer</button></div>
    </div></section>`),
  );

  /* =========================================================
     Hooks vanuit app.js
     ========================================================= */
  window.onPlayerJSON = (j) => {
    if (j.device && S.device !== j.device.name) { S.device = j.device.name; S.offset = store.get('offsets', {})[S.device] ?? 0; applyPrefs(); } // elk apparaat zijn eigen afstelling
    if (j.device) { X.device = j.device; if (!volDragging()) X.volume = j.device.volume_percent; }
    X.shuffle = !!j.shuffle_state;
    X.repeat = j.repeat_state || 'off';
    shufBtn.classList.toggle('on', X.shuffle);
    repBtn.classList.toggle('on', X.repeat !== 'off');
    repBtn.classList.toggle('one', X.repeat === 'track');
  };

  window.onTrack = (t) => {
    $('vinyl').querySelector('.label').src = t.art || ''; document.querySelectorAll('#np-cover img').forEach((i) => { i.src = t.art || ''; });
    X.next = null; hideUpNext();
    likeBtn.style.display = t.episode ? 'none' : '';
    setLiked(false);
    if (!X.firstTrack) showNowCard(t);
    X.firstTrack = false;
    if (S.demo || !store.get('token')) return;
    if (!t.episode) checkLiked(t);
    const qi = (X.queue || []).findIndex((x) => x?.id === t.id); X.queue = qi >= 0 ? X.queue.slice(qi + 1) : []; window.onQueue?.(); // meteen bijwerken; zo nodig volgt de volledige lijst
    setTimeout(() => fetchQueue(t.id), 900);
  };

  /* =========================================================
     Hartje
     ========================================================= */
  function setLiked(on) { X.liked = on; likeBtn.classList.toggle('on', on); }
  async function checkLiked(t) {
    try {
      const j = await getJ('/me/library/contains?uris=' + encodeURIComponent('spotify:track:' + t.id));
      if (S.track?.id === t.id) setLiked(!!j?.[0]);
    } catch {}
  }
  async function toggleLike() {
    if (!S.track || S.track.episode || !live()) return;
    const on = !X.liked, id = S.track.id;
    setLiked(on);
    if (on) burst(likeBtn);
    toast(on ? 'Opgeslagen in je bibliotheek' : 'Verwijderd uit je bibliotheek');
    const r = await api(on ? 'PUT' : 'DELETE', '/me/library?uris=' + encodeURIComponent('spotify:track:' + id)).catch(() => null);
    if (r?.ok) { window.onLibraryChange?.(id, on); return; }
    if (S.track?.id === id) setLiked(!on);
    if (r?.status === 403) askRescope(); else toast('Lukte niet, probeer het nog eens.');
  }
  function burst(btn) {
    const b = btn.getBoundingClientRect();
    for (let i = 0; i < 14; i++) {
      const p = el('<span class="spark"></span>');
      const a = (i / 14) * Math.PI * 2, d = 38 + Math.random() * 30;
      p.style.left = b.left + b.width / 2 + 'px'; p.style.top = b.top + b.height / 2 + 'px';
      p.style.setProperty('--dx', Math.cos(a) * d + 'px'); p.style.setProperty('--dy', Math.sin(a) * d + 'px');
      document.body.append(p); setTimeout(() => p.remove(), 800);
    }
    btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
  }

  /* =========================================================
     Volume, shuffle, herhalen
     ========================================================= */
  let volTimer = 0, volHudTimer = 0, volLast = -Infinity;
  const volDragging = () => performance.now() - volLast < 2500;
  function changeVolume(d) {
    if (!live()) return;
    if (X.device && X.device.supports_volume === false) { toast('Dit apparaat ondersteunt geen volume-bediening'); return; }
    if (X.volume == null) return; // echte volume nog niet bekend
    X.volume = Math.max(0, Math.min(100, X.volume + d));
    volLast = performance.now();
    const hud = $('volhud');
    hud.querySelector('.vh-fill').style.setProperty('--h', X.volume + '%');
    hud.querySelector('.vh-num').textContent = X.volume;
    hud.classList.add('on');
    clearTimeout(volHudTimer); volHudTimer = setTimeout(() => hud.classList.remove('on'), 1200);
    clearTimeout(volTimer);
    volTimer = setTimeout(() => api('PUT', '/me/player/volume?volume_percent=' + X.volume).then((r) => { if (!r.ok) playErr(r); }), 180);
  }
  addEventListener('wheel', (e) => {
    if (e.target.closest('.panel.on') || body.classList.contains('lib-open')) return;
    changeVolume(e.deltaY < 0 ? 4 : -4);
  }, { passive: true });

  shufBtn.onclick = async () => {
    if (!live()) return;
    X.shuffle = !X.shuffle; shufBtn.classList.toggle('on', X.shuffle);
    toast(X.shuffle ? 'Shuffle aan' : 'Shuffle uit');
    const r = await api('PUT', '/me/player/shuffle?state=' + X.shuffle); if (!r.ok) playErr(r);
    setTimeout(() => fetchQueue(S.track?.id), 700);
  };
  repBtn.onclick = async () => {
    if (!live()) return;
    X.repeat = { off: 'context', context: 'track', track: 'off' }[X.repeat] || 'off';
    repBtn.classList.toggle('on', X.repeat !== 'off'); repBtn.classList.toggle('one', X.repeat === 'track');
    toast({ off: 'Herhalen uit', context: 'Herhaal album/playlist', track: 'Herhaal dit nummer' }[X.repeat]);
    const r = await api('PUT', '/me/player/repeat?state=' + X.repeat); if (!r.ok) playErr(r);
  };

  /* =========================================================
     Apparaten
     ========================================================= */
  const DEV = { Computer: 'Computer', Smartphone: 'Telefoon', Speaker: 'Speaker', TV: 'TV', Tablet: 'Tablet', CastAudio: 'Cast', AVR: 'Versterker', Automobile: 'Auto', GameConsole: 'Console' };
  async function openDevices() {
    if (!live()) return;
    showPanel('devices-panel', true);
    const list = $('device-list');
    list.innerHTML = '<p class="hint">Laden…</p>';
    try {
      const j = await getJ('/me/player/devices');
      const ds = j?.devices || [];
      if (!ds.length) { list.innerHTML = '<p class="hint">Geen apparaten gevonden.</p>'; return; }
      list.innerHTML = '';
      ds.forEach((d) => {
        const eigen = d.id === window.AFTERGLOW_DEVICE, type = eigen ? (window.TELEFOON ? 'Deze iPhone' : 'Deze Mac') : (DEV[d.type] || d.type);
        const b = el(`<button class="dev ${d.is_active ? 'on' : ''}"><span class="dev-type">${esc(type)}</span><span class="dev-name">${esc(d.name)}</span>${d.is_active ? '<span class="dev-live"><i></i><i></i><i></i></span>' : ''}</button>`);
        b.onclick = async () => {
          const r = await api('PUT', '/me/player', { device_ids: [d.id], play: true });
          if (r.ok) { DOEL.zet(d); if (DOEL.elders) window.LOKAAL?.laat(); toast('Speelt nu af op ' + d.name); showPanel('devices-panel', false); setTimeout(poll, 800); } else playErr(r);
        };
        list.append(b);
      });
    } catch { list.innerHTML = '<p class="hint">' + (Date.now() < backoffUntil ? waitText() : 'Kon apparaten niet laden.') + '</p>'; }
  }

  /* =========================================================
     Volgende nummer
     ========================================================= */
  async function fetchQueue(forId) {
    if (S.demo || !forId) return;
    try {
      const j = await getJ('/me/player/queue');
      if (S.track?.id !== forId) return;
      X.queue = j?.queue || [];
      window.onQueue?.();
      const n = X.queue.find((x) => x && x.name);
      X.next = n ? {
        name: n.name,
        artist: n.artists ? n.artists.map((a) => a.name).join(', ') : n.show?.name || '',
        art: img(n.album?.images || n.images || n.show?.images, 120),
      } : null;
      if (X.next) {
        const u = $('upnext');
        u.querySelector('img').src = X.next.art;
        u.querySelector('.un-title').textContent = X.next.name;
        u.querySelector('.un-artist').textContent = X.next.artist;
      }
    } catch {}
  }
  function hideUpNext() { $('upnext').classList.remove('on'); }
  setInterval(() => {
    if (!S.track || !X.next) return hideUpNext();
    const left = S.track.duration - pos();
    $('upnext').classList.toggle('on', left < 22000 && left > 600 && S.playing);
  }, 400);

  /* "Nu speelt"-kaartje bij een nieuw nummer */
  let ncTimer = 0;
  function showNowCard(t) {
    const c = $('nowcard');
    c.querySelector('img').src = t.art || '';
    c.querySelector('.nc-title').textContent = t.name;
    c.querySelector('.nc-artist').textContent = t.artists.join(', ');
    c.classList.add('on');
    clearTimeout(ncTimer); ncTimer = setTimeout(() => c.classList.remove('on'), 3200);
  }

  /* =========================================================
     Zoeken
     ========================================================= */
  let sTimer = 0, sSeq = 0, sItems = [], sSel = -1;
  function openSearch() {
    if (!live()) return;
    if (body.classList.contains('lib-open')) { location.hash = '#/zoeken'; return; }
    showPanel('search-panel', true);
    const inp = $('search-input');
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
  }
  $('search-input').addEventListener('input', (e) => {
    clearTimeout(sTimer);
    const q = e.target.value.trim();
    if (!q) return;
    sTimer = setTimeout(() => runSearch(q), 260);
  });
  $('search-input').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); selectRow(Math.min(sSel + 1, sItems.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); selectRow(Math.max(sSel - 1, 0)); }
    else if (e.key === 'Enter' && sItems[sSel]) { e.preventDefault(); e.shiftKey ? enqueue(sItems[sSel]) : playItem(sItems[sSel]); }
    else if (e.key === 'Escape') showPanel('search-panel', false);
  });
  function selectRow(i) {
    sSel = i;
    document.querySelectorAll('#search-results .row-t').forEach((r, k) => r.classList.toggle('sel', k === i));
    document.querySelector('#search-results .row-t.sel')?.scrollIntoView({ block: 'nearest' });
  }
  async function runSearch(q) {
    const seq = ++sSeq;
    let j;
    try { j = await getJ('/search?' + new URLSearchParams({ q, type: 'track,album', limit: 10 })); } catch { return; }
    if (seq !== sSeq) return;
    const tracks = (j?.tracks?.items || []).filter(Boolean);
    const albums = (j?.albums?.items || []).filter(Boolean).slice(0, 6);
    sItems = tracks; sSel = tracks.length ? 0 : -1;
    const box = $('search-results');
    box.innerHTML = '';
    if (!tracks.length && !albums.length) { box.innerHTML = '<p class="hint">Niets gevonden.</p>'; return; }
    if (albums.length) {
      const grid = el('<div class="albums"></div>');
      albums.forEach((a) => {
        const c = el(`<button class="alb"><img src="${esc(img(a.images, 200))}" alt=""><span class="alb-name">${esc(a.name)}</span><span class="alb-artist">${esc(a.artists?.map((x) => x.name).join(', '))}</span><span class="alb-play">${svg(I.play)}</span></button>`);
        c.onclick = () => { play({ context_uri: a.uri }); toast('Album: ' + a.name); showPanel('search-panel', false); };
        grid.append(c);
      });
      box.append(el('<h3>Albums</h3>'), grid);
    }
    if (tracks.length) {
      box.append(el('<h3>Nummers</h3>'));
      tracks.forEach((t, i) => {
        const r = el(`<div class="row-t ${i === 0 ? 'sel' : ''}"><img src="${esc(img(t.album?.images, 64))}" alt=""><div class="rt-main"><div class="rt-name">${esc(t.name)}</div><div class="rt-artist">${esc(t.artists.map((a) => a.name).join(', '))} · ${esc(t.album?.name)}</div></div><span class="rt-time">${fmt(t.duration_ms)}</span><button class="rt-q" title="In de wachtrij">${svg(I.queue)}</button></div>`);
        r.onclick = (e) => { if (e.target.closest('.rt-q')) enqueue(t); else playItem(t); };
        r.onmouseenter = () => selectRow(i);
        box.append(r);
      });
    }
  }
  function playItem(t) {
    play({ context_uri: t.album.uri, offset: { uri: t.uri } });
    showPanel('search-panel', false);
  }
  async function enqueue(t) {
    const r = await api('POST', '/me/player/queue?uri=' + encodeURIComponent(t.uri));
    if (r.ok) { toast('In de wachtrij: ' + t.name); setTimeout(() => fetchQueue(S.track?.id), 600); } else playErr(r);
  }

  /* =========================================================
     Statistieken
     ========================================================= */
  const statCache = {};
  function openStats() {
    if (!live()) return;
    showPanel('stats-panel', true);
    loadStats(document.querySelector('#stats-panel .tabs .on').dataset.r);
  }
  document.querySelectorAll('#stats-panel .tabs button').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('#stats-panel .tabs button').forEach((x) => x.classList.toggle('on', x === b));
      loadStats(b.dataset.r);
    };
  });
  async function loadStats(range) {
    const tt = $('top-tracks'), ta = $('top-artists');
    try {
      statCache[range] ??= await Promise.all([
        getJ(`/me/top/tracks?time_range=${range}&limit=10`),
        getJ(`/me/top/artists?time_range=${range}&limit=10`),
      ]);
    } catch { tt.innerHTML = '<p class="hint">Kon statistieken niet laden.</p>'; ta.innerHTML = ''; return; }
    const [tr, ar] = statCache[range];
    tt.innerHTML = ''; ta.innerHTML = '';
    (tr?.items || []).forEach((t, i) => {
      const li = el(`<li style="--i:${i}"><span class="rank">${i + 1}</span><img src="${esc(img(t.album?.images, 64))}" alt=""><div class="rt-main"><div class="rt-name">${esc(t.name)}</div><div class="rt-artist">${esc(t.artists.map((a) => a.name).join(', '))}</div></div><span class="rt-play">${svg(I.play)}</span></li>`);
      li.onclick = () => { play({ context_uri: t.album.uri, offset: { uri: t.uri } }); showPanel('stats-panel', false); };
      tt.append(li);
    });
    (ar?.items || []).forEach((a, i) => {
      const c = el(`<button class="artist" style="--i:${i}"><span class="ar-img" style="background-image:url('${esc(img(a.images, 200))}')"><span class="rank">${i + 1}</span></span><span class="ar-name">${esc(a.name)}</span></button>`);
      c.onclick = () => { play({ context_uri: a.uri }); toast('Speelt: ' + a.name); showPanel('stats-panel', false); };
      ta.append(c);
    });
    if (!tr?.items?.length) tt.innerHTML = '<p class="hint">Nog niet genoeg geluisterd in deze periode.</p>';
  }

  /* =========================================================
     Slaaptimer: na afloop zacht uitfaden en pauzeren
     ========================================================= */
  const SLEEP_STEPS = [0, 15, 30, 45, 60, 90];
  function cycleSleep() {
    const i = (SLEEP_STEPS.indexOf(X.sleepMin) + 1) % SLEEP_STEPS.length;
    X.sleepMin = SLEEP_STEPS[i];
    X.sleepEnd = X.sleepMin ? Date.now() + X.sleepMin * 60000 : 0;
    $('btn-sleep').classList.toggle('on', !!X.sleepMin);
    toast(X.sleepMin ? `Slaaptimer: ${X.sleepMin} minuten` : 'Slaaptimer uit');
  }
  let fading = false;
  setInterval(async () => {
    const chip = $('sleepchip');
    if (!X.sleepEnd) { chip.classList.remove('on'); return; }
    const left = X.sleepEnd - Date.now();
    chip.classList.add('on');
    chip.querySelector('span').textContent = fmt(Math.max(0, left));
    if (left > 0 || fading) return;
    fading = true;
    X.sleepEnd = 0; X.sleepMin = 0; $('btn-sleep').classList.remove('on');
    toast('Slaaptimer: welterusten', 4000);
    if (S.demo) { setPlaying(false); fading = false; return; }
    const start = X.volume ?? 60;
    for (let k = 1; k <= 12; k++) {
      await sleep(1500);
      await api('PUT', '/me/player/volume?volume_percent=' + Math.round(start * (1 - k / 12))).catch(() => {});
    }
    let stopped = false;
    for (let k = 0; k < 3 && !stopped; k++) {
      const r = await api('PUT', '/me/player/pause').catch(() => null);
      await sleep(800);
      if (r?.ok) stopped = true;
      else { // geweigerd: misschien stond de muziek al stil
        const p = await api('GET', '/me/player').catch(() => null);
        const st = p?.ok && p.status !== 204 ? await p.json().catch(() => null) : null;
        stopped = p?.status === 204 || st?.is_playing === false;
      }
    }
    if (stopped) await api('PUT', '/me/player/volume?volume_percent=' + start).catch(() => {});
    fading = false;
    setTimeout(poll, 500);
  }, 1000);

  /* =========================================================
     Weergaven
     ========================================================= */
  const VIEWS = ['plaat', 'affiche', 'glow', 'center', 'vinyl'];
  const VIEW_NAME = { plaat: 'Plaat', affiche: 'Affiche', glow: 'Gloed', center: 'Gecentreerd', vinyl: 'Vinyl' };
  function applyView() {
    const kaal = !!X.kaal, nu = kaal ? 'plaat' : X.view; body.classList.toggle('tekst-uit', kaal); // tekst uit: alleen de plaat, groot in het midden
    VIEWS.forEach((v) => body.classList.toggle('view-' + v, nu === v));
    const k = $('btn-kaal'); if (k) { k.setAttribute('aria-pressed', kaal); k.querySelector('span').textContent = kaal ? 'Tekst aan' : 'Tekst uit'; }
    requestAnimationFrame(() => scrollTo(S.active, true));
  }
  function toggleKaal() {
    X.kaal = !X.kaal; store.set('kaal', X.kaal); if (X.kaal && S.lamp) toggleLamp(); applyView();
    toast(X.kaal ? 'Alleen de plaat. Druk op P voor de songtekst.' : 'Songtekst aan');
  }
  function cycleView() {
    if (X.kaal) { X.kaal = false; store.set('kaal', false); }
    X.view = VIEWS[(VIEWS.indexOf(X.view) + 1) % VIEWS.length];
    store.set('view2', X.view); applyView();
    toast('Weergave: ' + VIEW_NAME[X.view]);
  }

  /* =========================================================
     Album-roulette: willekeurig album uit je opgeslagen nummers
     ========================================================= */
  let spinning = false;
  async function roulette() {
    if (spinning || !live()) return;
    spinning = true;
    const panel = $('roulette'), strip = panel.querySelector('.rl-strip');
    panel.classList.remove('done'); panel.querySelector('.rl-album').textContent = ''; panel.querySelector('.rl-artist').textContent = '';
    strip.style.transition = 'none'; strip.style.transform = 'translateX(0)';
    strip.innerHTML = '<div class="rl-loading">Je bibliotheek doorzoeken…</div>';
    showPanel('roulette', true);
    try {
      const head = await getJ('/me/tracks?limit=1');
      const total = head?.total || 0;
      if (!total) { toast('Je hebt nog geen opgeslagen nummers. Druk op het hartje bij nummers die je mooi vindt!', 4500); showPanel('roulette', false); return; }
      // twee willekeurige stukken uit je bibliotheek voor veel verschillende hoesjes
      const offs = [Math.floor(Math.random() * Math.max(1, total - 50)), Math.floor(Math.random() * Math.max(1, total - 50))];
      const pages = await Promise.all([...new Set(offs)].map((o) => getJ(`/me/tracks?limit=50&offset=${o}`)));
      const albums = new Map();
      pages.forEach((p) => (p?.items || []).forEach((it) => {
        const a = it.track?.album;
        if (a?.album_type !== 'single' && a?.uri && !albums.has(a.uri) && a.images?.length) albums.set(a.uri, { uri: a.uri, name: a.name, artist: (a.artists || it.track.artists || []).map((x) => x.name).join(', '), art: img(a.images, 300), big: a.images[0].url, id: a.id });
      }));
      let pool = [...albums.values()];
      if (!pool.length) throw new Error('leeg');
      const recent = store.get('recentAlbums', []);
      const fresh = pool.filter((a) => !recent.includes(a.uri));
      const pick = (fresh.length ? fresh : pool)[Math.floor(Math.random() * (fresh.length || pool.length))];
      store.set('recentAlbums', [pick.uri, ...recent].slice(0, 25));

      // strook met hoesjes bouwen, winnaar op plek 34
      const WIN = 34, cells = [];
      for (let i = 0; i < 40; i++) cells.push(i === WIN ? pick : pool[Math.floor(Math.random() * pool.length)]);
      strip.innerHTML = cells.map((a, i) => `<div class="rl-cell${i === WIN ? ' win' : ''}"><img src="${esc(a.art)}" alt=""></div>`).join('');
      await Promise.race([new Promise((r) => { const im = strip.querySelector('.win img'); im.onload = r; im.onerror = r; }), sleep(1500)]);

      const cell = strip.querySelector('.win');
      const winW = panel.querySelector('.rl-window').clientWidth;
      const jitter = (Math.random() - 0.5) * cell.offsetWidth * 0.5;
      const target = -(cell.offsetLeft + cell.offsetWidth / 2 - winW / 2) + jitter;
      void strip.offsetWidth;
      strip.style.transition = 'transform 4.6s cubic-bezier(.1,.75,.12,1)';
      strip.style.transform = `translateX(${target}px)`;
      loadPalette({ art: pick.big, id: pick.id }); setTimeout(() => window.THEME?.page(pick.art), 3400);
      await sleep(4700);
      strip.style.transition = 'transform .5s cubic-bezier(.3,1.4,.5,1)';
      strip.style.transform = `translateX(${target - jitter}px)`;
      await sleep(450);
      panel.classList.add('done');
      panel.querySelector('.rl-album').textContent = pick.name;
      panel.querySelector('.rl-artist').textContent = pick.artist;
      await play({ context_uri: pick.uri });
      setTimeout(() => { if (panel.classList.contains('done') && panel.classList.contains('on')) { showPanel('roulette', false); if (window.LIB) location.hash = '#/album/' + pick.id; } }, 3600);
    } catch (e) {
      if (String(e.message) !== 'scope') toast('Er ging iets mis bij het kiezen van een album.');
      showPanel('roulette', false);
    } finally { spinning = false; }
  }
  $('rl-again').onclick = () => roulette();

  /* =========================================================
     Lichtdeeltjes in de kleuren van de hoes
     ========================================================= */
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, colors = ['#fff', '#fff', '#fff'];
  const parts = [];
  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = canvas.width = innerWidth * dpr; H = canvas.height = innerHeight * dpr;
  }
  resize(); addEventListener('resize', resize);
  for (let i = 0; i < 70; i++) {
    parts.push({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 2.4, s: 0.2 + Math.random() * 0.8, ph: Math.random() * 6.28, c: i % 3 });
  }
  // zachte gloei-sprites per kleur (geen harde randjes)
  let sprites = [];
  function makeSprite(color) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.35, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return c;
  }
  function refreshColors() {
    const cs = getComputedStyle(body);
    const next = ['--c1', '--c2', '--c3'].map((v) => cs.getPropertyValue(v).trim() || '#fff');
    if (next.join() !== colors.join()) { colors = next; sprites = colors.map(makeSprite); }
  }
  refreshColors(); setInterval(refreshColors, 1000);
  let lastT = performance.now();
  (function draw(t) {
    requestAnimationFrame(draw);
    const dt = Math.min(50, t - lastT); lastT = t;
    if (document.hidden || body.classList.contains('lib-open') || body.classList.contains('view-plaat') || body.classList.contains('mini-mode')) return; // alleen tekenen als je het ziet
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    const speed = S.playing ? 1 : 0.25;
    for (const p of parts) {
      p.y -= p.s * 0.000035 * dt * speed;
      p.x += Math.sin(t * 0.0003 * p.s + p.ph) * 0.00003 * dt;
      if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
      const tw = 0.45 + 0.55 * Math.sin(t * 0.002 * p.s + p.ph);
      const x = p.x * W, y = p.y * H, r = p.r * dpr;
      const g = r * 7;
      ctx.globalAlpha = 0.22 * tw;
      if (sprites[p.c]) ctx.drawImage(sprites[p.c], x - g, y - g, g * 2, g * 2);
      ctx.globalAlpha = 0.6 * tw;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  })(lastT);

  /* =========================================================
     Opnieuw koppelen als er rechten ontbreken
     ========================================================= */
  function askRescope() { if (!S.demo) $('rescope').classList.add('on'); }
  $('btn-rescope').onclick = () => login();
  const tok = store.get('token');
  if (tok && !NEED.every((s) => (tok.scope || '').split(' ').includes(s))) askRescope();

  /* =========================================================
     Knoppen en toetsen
     ========================================================= */
  likeBtn.onclick = toggleLike;
  $('btn-search').onclick = openSearch;
  $('btn-dice').onclick = roulette;
  $('btn-stats').onclick = () => (window.AG?.openStats || openStats)();
  $('btn-devices').onclick = openDevices;
  $('btn-view').onclick = cycleView;
  const kb = el(`<button id="btn-kaal" title="Alleen de plaat, zonder songtekst (P)"><svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 14a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm0-2.700a1.300 1.300 0 1 0 0-2.600 1.300 1.300 0 0 0 0 2.600z"/></svg><span></span></button>`); $('btn-view').after(kb); kb.onclick = toggleKaal;
  $('btn-sleep').onclick = cycleSleep;
  document.querySelectorAll('.xpanel').forEach((p) => p.addEventListener('mousedown', (e) => { if (e.target === p) showPanel(p.id, false); }));
  $('roulette').addEventListener('mousedown', (e) => { if (e.target === $('roulette') && !spinning) showPanel('roulette', false); });

  addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { document.querySelectorAll('.xpanel.on, #roulette.on').forEach((p) => { if (p.id !== 'roulette' || !spinning) showPanel(p.id, false); }); return; }
    if (document.querySelector('.xpanel.on')) return;
    if (k === 'h') toggleLike();
    else if (k === '/') { e.preventDefault(); openSearch(); }
    else if (k === 'r') roulette();
    else if (k === 'v') cycleView();
    else if (k === 'p') toggleKaal();
    else if (k === 's') (window.AG?.openStats || openStats)();
    else if (k === 'd') openDevices();
    else if (k === 'z') cycleSleep();
    else if (k === 'arrowup') { e.preventDefault(); changeVolume(5); }
    else if (k === 'arrowdown') { e.preventDefault(); changeVolume(-5); }
    else return;
    pokeUI();
  });

  X.stopAfter = null; // stoppen na dit nummer of deze plaat
  window.AG = { X, sleepIn(m) { X.sleepMin = m; X.sleepEnd = m ? Date.now() + m * 60000 : 0; $('btn-sleep').classList.toggle('on', !!m); }, enqueue, refreshQueue: () => fetchQueue(S.track?.id), toggleLike, openDevices, openStats, roulette, cycleSleep, playErr, img, esc, el, svg, I,
    setVolume(v) { X.volume = v - 0; changeVolume(0); } };

  applyView();
  if (S.track) { X.firstTrack = true; window.onTrack(S.track); } // nummer dat al liep vóór dit bestand laadde
})();
