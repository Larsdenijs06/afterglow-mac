/* Afterglow plus: zijpaneel (wachtrij en songtekst), rechtermuismenu, snelzoeker (Ctrl+K)
   en verdergaan waar je gebleven was. Laadt na lib.js. */
'use strict';
(() => {
  if (!window.LIB) return;
  const { X, img, esc, el, svg, I } = AG;
  const { get, soft, meta, IC } = LIB;
  const lib = $('lib'), mini = $('mini');
  const names = (t) => (t.artists || []).map((a) => a.name).join(', ') || t.show?.name || '';
  const pic = (t, size = 64) => img(t.album?.images || t.images || t.show?.images, size);
  const IQ = '<path d="M4 5h16v2H4zm0 6h16v2H4zm0 6h10v2H4zm13-1.5v6l5-3z"/>';

  /* =========================================================
     Zijpaneel
     ========================================================= */
  const side = el(`<aside id="rpanel"><div class="rp-in">
    <div class="rp-tabs"><button data-t="queue">Wachtrij</button><button data-t="lyrics">Songtekst</button><button data-t="hist">Geweest</button><button class="rp-x" title="Sluiten (Q)">×</button></div>
    <div id="rp-queue" class="rp-body"></div><div id="rp-lyrics" class="rp-body"></div><div id="rp-hist" class="rp-body"></div></div></aside>`);
  lib.append(side);
  const btn = el(`<button class="mp-queue" title="Wachtrij en songtekst (Q)">${svg(IQ)}</button>`);
  mini.querySelector('.mp-dev').before(btn);
  const P = { open: store.get('panel', false), tab: store.get('panelTab', 'queue') };

  function drawPanel() {
    lib.classList.toggle('panel-open', P.open);
    btn.classList.toggle('on', P.open);
    side.inert = !P.open;
    side.querySelectorAll('[data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === P.tab));
    $('rp-queue').hidden = P.tab !== 'queue';
    $('rp-lyrics').hidden = P.tab !== 'lyrics'; $('rp-hist').hidden = P.tab !== 'hist'; if (P.open && P.tab === 'hist') window.DRAW_HIST?.($('rp-hist'));
    store.set('panel', P.open); store.set('panelTab', P.tab);
    if (P.open && P.tab === 'queue') { drawQueue(); AG.refreshQueue(); }
    lyrIdx = -2;
  }
  function togglePanel(tab) {
    if (tab && (!P.open || P.tab !== tab)) { P.open = true; P.tab = tab; } else P.open = !P.open;
    drawPanel();
  }
  btn.onclick = () => togglePanel();
  side.querySelector('.rp-x').onclick = () => togglePanel();
  side.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => { P.tab = b.dataset.t; drawPanel(); }; });

  /* ---------- wachtrij ---------- */
  let queue = [];
  function drawQueue() {
    const box = $('rp-queue');
    if (body.classList.contains('quiz-on')) { box.innerHTML = '<p class="hint">Even niet spieken. Na het spel staat je wachtrij hier weer.</p>'; return; }
    const now = S.track;
    // Spotify vult een korte wachtrij op met herhalingen; die laten we weg
    queue = (X.queue || []).filter((t, i, a) => t?.name && t.id !== a[i - 1]?.id && !(i === 0 && t.id === now?.id)).slice(0, 30);
    queue.forEach((t) => { if (t.type !== 'episode') meta.set(t.id, t); });
    box.innerHTML = `${now ? `<h3>Nu</h3><div class="q-row now" data-id="${esc(now.id)}"><img class="in" src="${esc(now.art)}" alt=""><div><div class="q-name">${esc(now.name)}</div><div class="q-art">${NAMEN(now.artists)}</div></div></div>` : ''}
      <h3>Hierna</h3>${queue.map((t, i) => `<div class="q-row" data-i="${i}" data-id="${esc(t.id)}"><img class="in" src="${esc(pic(t))}" alt="" loading="lazy"><div><div class="q-name">${esc(t.name)}</div><div class="q-art">${NAMEN(t.artists)}</div></div><span class="q-t">${fmt(t.duration_ms || 0)}</span></div>`).join('') || '<p class="hint">Er staat niets klaar. Klik met rechts op een nummer om het toe te voegen.</p>'}`;
  }
  window.onQueue = () => { if (P.open && P.tab === 'queue') drawQueue(); };

  let jumping = false;
  async function jumpTo(i) {
    const t = queue[i];
    if (!t || jumping) return;
    jumping = true;
    try {
      if (i === 0) { await control('next'); return; }
      if (X.ctx) { // springen binnen dezelfde playlist of hetzelfde album
        const r = await api('PUT', '/me/player/play', { context_uri: X.ctx, offset: { uri: t.uri } }).catch(() => null);
        if (r?.ok) { setTimeout(poll, 400); return; }
      }
      await playData({ uris: queue.slice(i).map((x) => x.uri) });
    } finally { setTimeout(() => { jumping = false; }, 600); }
  }
  $('rp-queue').addEventListener('click', (e) => { const r = e.target.closest('[data-i]'); if (r) jumpTo(+r.dataset.i); });

  /* ---------- songtekst die meeloopt ---------- */
  let lyrFor = null, lyrIdx = -2, lyrTouched = 0;
  const lyrBox = $('rp-lyrics');
  lyrBox.addEventListener('wheel', () => { lyrTouched = Date.now(); }, { passive: true });
  lyrBox.addEventListener('click', (e) => { const l = e.target.closest('[data-ms]'); if (l) { lyrTouched = 0; naarRegel(+l.dataset.ms); } });
  function drawLyrics() {
    lyrFor = S.lyrics; lyrIdx = -2;
    const L = S.lyrics;
    if (!S.track || !L?.lines?.length) {
      lyrBox.innerHTML = `<p class="hint">${!S.track ? 'Er speelt niets.' : L?.kind === 'instrumental' ? 'Instrumentaal, gewoon genieten.' : L ? 'Geen songtekst gevonden voor dit nummer.' : 'Songtekst laden…'}</p>`;
      return;
    }
    lyrBox.innerHTML = L.lines.map((l) => (l.gap ? '<div class="pl gap">• • •</div>' : `<div class="pl ${L.kind === 'plain' ? 'flat' : ''}" ${l.t != null ? `data-ms="${l.t}"` : ''}>${esc(l.text) || '&nbsp;'}</div>`)).join('');
    lyrBox.scrollTop = 0;
  }
  let hadTrack = null;
  setInterval(() => {
    if (!P.open || P.tab !== 'lyrics' || !body.classList.contains('lib-open')) return;
    if (S.lyrics !== lyrFor || !!S.track !== hadTrack) { hadTrack = !!S.track; drawLyrics(); }
    if (S.lyrics?.kind !== 'synced' || S.active === lyrIdx) return;
    lyrIdx = S.active;
    [...lyrBox.children].forEach((n, i) => { n.classList.toggle('on', i === lyrIdx); n.classList.toggle('past', i < lyrIdx); });
    const n = lyrBox.children[lyrIdx];
    if (n && Date.now() - lyrTouched > 4000) lyrBox.scrollTo({ top: n.offsetTop - lyrBox.clientHeight * 0.38, behavior: 'smooth' });
  }, 120);

  /* =========================================================
     Rechtermuismenu op nummers
     ========================================================= */
  const menu = el('<div id="ctx" role="menu"></div>');
  document.body.append(menu);
  const closeMenu = () => menu.classList.remove('on');
  const uriOf = (t) => t.uri || 'spotify:track:' + t.id;

  async function setSaved(t, on) {
    if (S.track?.id === t.id) { if (X.liked !== on) AG.toggleLike(); return; }
    const r = await api(on ? 'PUT' : 'DELETE', '/me/library?uris=' + encodeURIComponent('spotify:track:' + t.id)).catch(() => null);
    if (r?.ok) { window.onLibraryChange?.(t.id, on); toast(on ? 'Opgeslagen in je bibliotheek' : 'Verwijderd uit je bibliotheek'); }
    else toast('Lukte niet, probeer het nog eens.');
  }
  function openMenu(t, x, y, row) {
    const items = [];
    if (row) items.push(['play', 'Afspelen', () => row.click()]);
    // een nummer dat alleen van deze Mac bekend is, zoeken we eerst op bij Spotify
    const echt = (doe) => async () => { const f = /^\w{22}$/.test(t.id) ? t : await window.BRON?.echtNummer?.({ name: t.name, by: t.artists?.[0]?.name || '', duur: t.duration_ms || 0 }).catch(() => null); if (!f) return toast(Date.now() < backoffUntil ? waitText() : `${t.name} kon ik nu niet vinden op Spotify.`, 4000); doe(f); };
    items.push(['queue', 'In de wachtrij', echt((f) => AG.enqueue({ uri: uriOf(f), name: f.name }))]);
    items.push(['lijst', 'Toevoegen aan playlist…', echt((f) => window.NAAR_LIJST?.(f))]);
    const saveIx = items.push(['heart', 'Opslaan in bibliotheek', () => setSaved(t, true)]) - 1;
    items.push(null);
    (t.artists || []).filter((a) => a.id).slice(0, 3).forEach((a) => items.push(['lib', 'Naar ' + a.name, () => { location.hash = '#/artist/' + a.id; }]));
    if (t.album?.id) items.push(['view', 'Naar het album', () => { location.hash = '#/album/' + t.album.id; }]);
    items.push(null, ...(window.MENU_EXTRA?.(t) || []), ['link', 'Link kopiëren', async () => {
      try { await navigator.clipboard.writeText('https://open.spotify.com/track/' + t.id); toast('Link gekopieerd'); } catch { toast('Kopiëren lukte niet'); }
    }]);
    const icons = { ...I, lib: IC.lib, lijst: '<path d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z"/>', link: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.4 1.4 1.4 1.4 1.4-1.4a2 2 0 0 1 2.9 2.9l-3 3a2 2 0 0 1-3-.2zm4-4a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.4-1.4-1.4-1.4-1.4 1.4a2 2 0 0 1-2.9-2.9l3-3a2 2 0 0 1 3 .2z"/>' };
    menu.innerHTML = items.map((it, i) => (it ? `<button role="menuitem" data-m="${i}">${svg(icons[it[0]] || '')}<span>${esc(it[1])}</span></button>` : '<hr>')).join('');
    menu.onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; closeMenu(); items[+b.dataset.m][2](); };
    menu.classList.add('on');
    menu.style.left = Math.max(8, Math.min(x, innerWidth - menu.offsetWidth - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(y, innerHeight - menu.offsetHeight - 8)) + 'px';
    const mine = menu.dataset.id = t.id;
    soft(get('/me/library/contains?uris=' + encodeURIComponent('spotify:track:' + t.id), 60000)).then((r) => {
      if (!r?.[0] || menu.dataset.id !== mine) return;
      items[saveIx] = ['heart', '', () => setSaved(t, false)];
      const s = menu.querySelector(`[data-m="${saveIx}"] span`);
      if (s) s.textContent = 'Verwijderen uit bibliotheek';
    });
  }
  lib.addEventListener('contextmenu', (e) => {
    const row = e.target.closest('.tr[data-id], .q-row[data-id]');
    const t = row ? meta.get(row.dataset.id) : e.target.closest('.mp-left') ? X.item : null;
    if (!t || t.type === 'episode') return;
    e.preventDefault();
    openMenu(t, e.clientX, e.clientY, row && !row.classList.contains('now') ? row : null);
  });
  /* de plusknop opent hetzelfde menu, zichtbaar bij elk nummer, in de speler en op het afspeelscherm */
  const bijKnop = (b) => { const r = b.getBoundingClientRect(); return [r.right - 220, r.bottom + 6]; };
  addEventListener('click', (e) => { const b = e.target.closest?.('.tr-plus'); if (!b) return; e.stopPropagation(); e.preventDefault(); const [clientX, clientY] = bijKnop(b); b.closest('.tr').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX, clientY })); }, true);
  addEventListener('keydown', (e) => { if (e.target.closest?.('.tr-plus') && (e.key === 'Enter' || e.key === ' ')) e.stopPropagation(); if (e.key === 'Escape' && menu.classList.contains('on')) { e.preventDefault(); e.stopImmediatePropagation(); closeMenu(); } }, true);
  const nuPlus = (b) => { b.onclick = (e) => { e.stopPropagation(); const t = X.item; if (!t || t.type === 'episode') return toast('Zet eerst een nummer op.'); openMenu(t, ...bijKnop(b)); }; return b; };
  const plusKnop = (attr) => nuPlus(el(`<button ${attr} aria-haspopup="menu" aria-label="Dit nummer toevoegen aan wachtrij of playlist" title="Toevoegen aan wachtrij of playlist">${window.PLUS}</button>`));
  $('btn-like').after(plusKnop('id="btn-plus"')); document.querySelector('#mini .mp-more').after(plusKnop('class="mp-plus"'));
  addEventListener('pointerdown', (e) => { if (!e.target.closest('#ctx')) closeMenu(); });
  addEventListener('blur', closeMenu);
  addEventListener('hashchange', closeMenu);
  $('main').addEventListener('scroll', closeMenu, { passive: true });

  /* =========================================================
     Snelzoeker (Ctrl+K)
     ========================================================= */
  const pal = el(`<section id="palette" class="panel xpanel"><div class="xcard"><div class="search-head">${svg(I.search)}<input id="pal-q" placeholder="Zoek muziek, of vraag iets" autocomplete="off" spellcheck="false"></div><div id="pal-list"></div>
    <div class="pal-foot"><kbd>↑</kbd><kbd>↓</kbd> kiezen <kbd>Enter</kbd> doen <kbd>Shift</kbd>+<kbd>Enter</kbd> nummer in de wachtrij</div></div></section>`);
  document.body.append(pal);
  const inp = $('pal-q'), list = $('pal-list');
  const go = (h) => () => { location.hash = h; };
  const ACTIONS = [
    ['Nu speelt openen', 'songtekst licht volledig', I.view, go('#/nu')],
    ['Willekeurig album', 'roulette verras', I.dice, () => AG.roulette()],
    ['Wachtrij', 'hierna volgende', IQ, () => togglePanel('queue')],
    ['Songtekst naast je muziek', 'lyrics tekst paneel', IC.lyrics, () => togglePanel('lyrics')],
    ['Nummer opslaan of verwijderen', 'hartje like', I.heart, () => AG.toggleLike()],
    ['Shuffle aan of uit', 'willekeurig door elkaar', I.shuffle, () => $('btn-shuffle').click()],
    ['Apparaat kiezen', 'speaker telefoon', I.devices, () => AG.openDevices()],
    ['Statistieken', 'top nummers artiesten', I.stats, () => { location.hash = '#/cijfers'; }],
    ['Slaaptimer', 'timer slapen', I.moon, () => AG.cycleSleep()],
    ['Gelikete nummers', 'favorieten', I.heart, go('#/liked')],
    ['Platenkast', 'bibliotheek playlists albums artiesten', IC.lib, go('#/kast')],
  ].map(([title, words, icon, run]) => ({ title, words, icon, run, sub: 'Actie' }));
  let items = [], sel = 0, palSeq = 0, palTimer = 0, mineItems = [];
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const hit = (it, q) => q.split(/\s+/).every((w) => norm(it.title + ' ' + (it.words || '')).includes(w));

  function drawPal(next) {
    items = next; sel = Math.min(sel, Math.max(0, items.length - 1));
    list.innerHTML = items.map((it, i) => `<div class="pal-i ${i === sel ? 'sel' : ''}" data-p="${i}">${it.art ? `<img class="${it.round ? 'round' : ''}" src="${esc(it.art)}" alt="">` : `<span class="pal-ic">${svg(it.icon || I.search)}</span>`}<span class="pal-t">${esc(it.title)}</span><span class="pal-s">${esc(it.sub)}</span></div>`).join('') || '<p class="hint">Niets gevonden.</p>';
  }
  function openPal() {
    if (!pal.classList.contains('on')) document.querySelectorAll('.xpanel.on').forEach((p) => showPanel(p.id, false));
    showPanel('palette', true);
    inp.value = ''; sel = 0; palSeq++; drawPal(ACTIONS);
    setTimeout(() => inp.focus(), 20);
    Promise.all([soft(get('/me/playlists?limit=50')), soft(get('/me/albums?limit=50')), window.PAL_EXTRA?.()]).then(([p, a, mix]) => {
      mineItems = [
        ...(mix || []),
        ...(p?.items || []).filter(Boolean).map((x) => ({ title: x.name, sub: 'Playlist', art: img(x.images, 64), run: go('#/playlist/' + x.id) })),
        ...(a?.items || []).map((x) => ({ title: x.album.name, words: names(x.album), sub: 'Album', art: img(x.album.images, 64), run: go('#/album/' + x.album.id) })),
      ];
    });
  }
  const closePal = () => { palSeq++; clearTimeout(palTimer); showPanel('palette', false); inp.blur(); };
  inp.addEventListener('input', () => {
    const raw = inp.value.trim(), q = norm(raw), seq = ++palSeq;
    clearTimeout(palTimer); sel = 0;
    if (!q) return drawPal(ACTIONS);
    const local = [...(window.PAL_SAY?.(q) || []), ...ACTIONS.filter((a) => hit(a, q)).slice(0, 3), ...mineItems.filter((m) => hit(m, q)).slice(0, 4)];
    drawPal(local);
    palTimer = setTimeout(async () => {
      const j = await soft(get('/search?' + new URLSearchParams({ q: raw, type: 'track,artist,album', limit: 5 }), 60000));
      if (seq !== palSeq || !j) return;
      drawPal([...local,
        ...(j.artists?.items || []).filter(Boolean).slice(0, 2).map((a) => ({ title: a.name, sub: 'Artiest', round: true, art: img(a.images, 64), run: go('#/artist/' + a.id) })),
        ...(j.tracks?.items || []).filter(Boolean).slice(0, 5).map((t) => ({ title: t.name, sub: names(t), art: pic(t), track: t, run: () => playData({ context_uri: t.album.uri, offset: { uri: t.uri } }) })),
        ...(j.albums?.items || []).filter(Boolean).slice(0, 2).map((a) => ({ title: a.name, sub: 'Album · ' + names(a), art: img(a.images, 64), run: go('#/album/' + a.id) }))]);
    }, 220);
  });
  function runPal(i, queueIt) {
    const it = items[i];
    if (!it) return;
    closePal();
    if (queueIt && it.track) AG.enqueue(it.track); else it.run();
  }
  const mark = (i) => { sel = i; list.querySelectorAll('.pal-i').forEach((n, k) => n.classList.toggle('sel', k === i)); };
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closePal(); e.stopPropagation(); }
    else if (e.key === 'Enter') { e.preventDefault(); runPal(sel, e.shiftKey); }
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && items.length) {
      e.preventDefault();
      mark((sel + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length);
      list.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
    }
  });
  list.addEventListener('mousemove', (e) => { const n = e.target.closest('[data-p]'); if (n && +n.dataset.p !== sel) mark(+n.dataset.p); });
  list.addEventListener('click', (e) => { const n = e.target.closest('[data-p]'); if (n) runPal(+n.dataset.p, e.shiftKey); });
  pal.addEventListener('mousedown', (e) => { if (e.target === pal) closePal(); });

  addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (pal.classList.contains('on')) closePal(); else openPal(); return; }
    if (e.key === 'Escape') closeMenu();
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.panel.on')) return;
    if (e.key.toLowerCase() === 'q' && body.classList.contains('lib-open')) togglePanel();
  });

  /* =========================================================
     Verdergaan waar je gebleven was
     ========================================================= */
  let last = store.get('last'), savedAt = 0;
  const prevJSON = window.onPlayerJSON;
  window.onPlayerJSON = (j) => {
    prevJSON?.(j);
    X.ctx = j.context?.uri || null;
    X.item = j.item || null;
    if (!j.item?.uri || (Date.now() - savedAt < 5000 && last?.uri === j.item.uri)) return;
    savedAt = Date.now();
    last = { uri: j.item.uri, ctx: X.ctx, progress: j.progress_ms || 0, track: normalize(j).track };
    store.set('last', last);
  };
  /* miniplayer vullen met het laatste nummer als er niets speelt */
  window.showLast = () => {
    if (window.LOKAAL?.adopt()) return true; // Spotify staat hier al open: toon wat daar klaarstaat
    if (!last?.track || !S.polled) return false;
    if (mini.dataset.last !== last.uri) {
      mini.dataset.last = last.uri;
      const t = last.track, m = (s) => mini.querySelector(s);
      const im = m('.mp-art img'); im.onload = () => im.classList.add('in'); im.src = t.art || '';
      m('.mp-title').textContent = t.name;
      m('.mp-artist').innerHTML = 'Verder waar je was · ' + NAMEN(t.artists);
      m('.mp-total').textContent = fmt(t.duration); m('.mp-now').textContent = fmt(last.progress);
      m('.mp-fill').style.transform = `scaleX(${Math.min(1, last.progress / t.duration)})`;
      m('.mp-like').style.display = 'none';
    }
    return true;
  };
  let resuming = false;
  window.resumeLast = async () => {
    if (!last || resuming) return;
    resuming = true;
    try {
      const at = { position_ms: last.progress > (last.track?.duration || 1e9) - 10000 ? 0 : Math.max(0, last.progress - 1500) }; // was het bijna afgelopen? Dan van voren af aan
      const ok = last.ctx && await playData({ context_uri: last.ctx, offset: { uri: last.uri }, ...at }, true);
      if (!ok) await playData({ uris: [last.uri], ...at }); // ook de melding als het niet lukt
    } finally { resuming = false; }
  };

  drawPanel();
})();
