/* De luistertafel: hoezen los op tafel naast een draaitafel. Verslepen mag, en wat je op de draaitafel legt gaat spelen. */
'use strict';
(() => {
  if (!window.LIB) return;
  const { IC, soft, get, artists, year, playCtx } = LIB; const { esc, svg, img, X } = AG; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const place = store.get('tafel3', {}); let zTop = 20;
  const rnd = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; }; };
  /* hoeveel plek is er links en rechts van de draaitafel? */
  function room(area) {
    const tt = area.querySelector('.tt'), say = area.querySelector('.tt-say'), w = area.querySelector('.slv')?.offsetWidth || Math.max(96, Math.min(210, innerHeight * 0.2)), x0 = tt.offsetLeft - tt.offsetWidth / 2, y0 = tt.offsetTop - tt.offsetHeight / 2;
    return { W: area.clientWidth, H: area.clientHeight, w, x0, x1: x0 + tt.offsetWidth, y0, y1: Math.max(y0 + tt.offsetHeight, say.offsetTop + Math.min(70, say.offsetHeight)) };
  }
  /* de plek van een hoes: verdeeld over de vrije ruimte, of precies waar jij hem neerlegde; nooit helemaal achter de draaitafel of over de tekst */
  function spot(p, g) {
    const { W, H, w, x0, x1 } = g, y = p.y * H, L = x0 - w * 0.8, R = x1 + 5; let x = p.x * W;
    if (p.s === 'l') x = L > 0 ? p.f * L : L; else if (p.s === 'r') x = R < W - w ? R + p.f * (W - w - R) : R; // links een randje over de draaitafel, rechts vrij: daar zit de knop
    if (y + w < g.y0 + 10 || y > g.y1) return { x, y };
    const seen = Math.max(0, x0 - x) + Math.max(0, x + w - x1); return { x: seen >= w * 0.6 ? x : x + w / 2 < (x0 + x1) / 2 ? L : R, y };
  }
  /* verdeel de hoezen over de tafel: losjes, maar nooit onder de draaitafel */
  function scatter(list, shake, area) {
    const used = [], g = room(area);
    list.forEach((a) => {
      if (place[a.id] && !shake) { const q = spot(place[a.id], g); used.push({ x: q.x / g.W, y: q.y / g.H }); return; } const r = rnd(a.id + (shake || '')); let best = null, bd = -1;
      for (let i = 0; i < 40; i++) { const p = { s: r() < 0.5 ? 'l' : 'r', f: r(), y: 0.01 + r() * Math.max(0.1, 0.97 - g.w / g.H), r: Math.round(r() * 22 - 11) }, q = spot(p, g); const d = Math.min(1, ...used.map((o) => Math.hypot((o.x - q.x / g.W) * 1.7, o.y - p.y))); if (d > bd) { bd = d; best = { ...p, x: q.x / g.W }; } }
      place[a.id] = best; used.push(best);
    }); store.set('tafel3', Object.fromEntries(Object.entries(place).slice(-160)));
  }
  /* losse nummers: als singletjes op tafel */
  const big = (t) => ({ id: t.i, uri: t.u, name: t.n, duration_ms: t.d, artists: t.a, track_number: t.k, album: { id: t.al.i, uri: t.al.u, name: t.al.n, artists: (t.a || []).slice(0, 1), release_date: String(t.al.y || ''), total_tracks: t.al.tt, images: t.al.m ? [{ url: t.al.m, width: 300 }] : [] } });
  const single = (t) => ({ id: 'nr' + t.id, name: t.name, artists: t.artists, images: t.album.images, release_date: t.album.release_date, t });
  const mix = (l) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  async function songs(name) {
    const hearts = (await SMART.pool()).map(big), seen = new Set(), uniq = (l) => l.filter((t) => t?.uri && t.album?.images?.length && !seen.has(t.id) && seen.add(t.id));
    const diary = SMART.log().slice(-120).reverse().filter((e) => /^spotify:track:/.test(e.u) && e.al).map(big);
    if (name === 'bewaard') return uniq(hearts).slice(0, 16).map(single);
    const recent = ((await soft(get('/me/player/recently-played?limit=50', 60000)))?.items || []).map((x) => x.track);
    if (name === 'onlangs') return [...uniq([...recent, ...diary]), ...uniq(hearts)].slice(0, 16).map(single);
    [...recent, ...diary].forEach((t) => t && seen.add(t.id)); return uniq(mix(hearts.filter((t) => GEWOON.nummer(t.name)))).slice(0, 16).map(single); // hartjes die je de laatste tijd niet draaide
  }
  /* playlists: wat je draaide, wat in je kast staat, en voorstellen die niet opraken */
  const lijst = (p) => ({ id: p.id, name: p.name, images: p.images, artists: [{ name: p.owner?.display_name || p.by || 'Playlist' }], uri: p.dz ? null : p.uri || 'spotify:playlist:' + p.id, dz: !!p.dz, pl: true });
  const gedraaid = window.LIJST_GEDRAAID = (p) => store.set('lijstLog', [p, ...store.get('lijstLog', []).filter((x) => x.id !== p.id)].slice(0, 40));
  const play0 = window.playData; window.playData = async (d, ...r) => { const ok = await play0(d, ...r), id = /^spotify:playlist:(\w+)/.exec(d?.context_uri || '')?.[1]; if (ok && id) gedraaid({ id }); return ok; };
  let tips = null; const lijstTips = (n = 16) => (tips ??= window.BRON?.stroom({}))?.meer('playlist', n).then((l) => l.map(lijst)) ?? [];
  async function lijsten(name) {
    if (name === 'voorjou') return lijstTips();
    const seen = new Set(), uniq = (l) => l.filter((p) => p?.id && p.images?.length && !seen.has(p.id) && seen.add(p.id)), eigen = ((await soft(get('/me/playlists?limit=50')))?.items || []).filter(Boolean); let l = [];
    if (name === 'onlangs') {
      const recent = ((await soft(get('/me/player/recently-played?limit=50', 60000)))?.items || []).map((x) => /^spotify:playlist:(\w+)/.exec(x.context?.uri || '')?.[1]).filter(Boolean).map((id) => ({ id }));
      const ids = [...new Map([...store.get('lijstLog', []), ...recent].map((p) => [p.id, p])).values()].slice(0, 16); // onbekende lijsten zoeken we op, eigen lijsten hebben we al
      l = uniq((await Promise.all(ids.map((p) => (p.images ? p : eigen.find((x) => x.id === p.id) || soft(get('/playlists/' + p.id)))))).filter(Boolean).map(lijst));
    }
    l.push(...uniq(eigen.map(lijst))); return l.length ? l : lijstTips();
  }
  /* schudden: andere platen of nummers dan er lagen, en pas weer dezelfde als alles geweest is */
  const geweest = {};
  async function anders(key, nu, src) {
    const [soort, set] = key.split(':'), hearts = (await SMART.pool()).filter((t) => GEWOON.nummer(t.n)).map(big), al = new Map(), voeg = (a) => { if (a?.id && a.images?.length && !al.has(a.id)) al.set(a.id, a); };
    (src || []).forEach(voeg);
    if (soort === 'nummers') { if (set === 'onlangs') SMART.log().slice(-600).reverse().filter((e) => /^spotify:track:/.test(e.u) && e.al).map(big).forEach((t) => voeg(single(t))); mix(hearts).forEach((t) => voeg(single(t))); }
    else if (soort === 'platen' && (set === 'onlangs' || set === 'bewaard')) { const sav = await soft(get('/me/albums?limit=50')); (sav?.items || []).map((x) => x.album).filter(LIB.isLp).forEach(voeg); hearts.map((t) => t.album).filter((a, i) => a.id && (hearts[i].album.total_tracks ?? 9) >= 6).forEach(voeg); }
    const weg = (geweest[key] ??= new Set()); nu.forEach((a) => weg.add(a.id)); let over = [...al.values()].filter((a) => !weg.has(a.id));
    if (over.length < 16) { weg.clear(); nu.forEach((a) => weg.add(a.id)); const erbij = [...al.values()].filter((a) => !weg.has(a.id) && !over.includes(a)); over = [...over, ...mix(erbij).slice(0, 16 - over.length)]; }
    else over = mix(over).slice(0, 16);
    if (over.length < 16) over = [...over, ...mix(nu).slice(0, 16 - over.length)]; // te weinig andere: aanvullen
    return over;
  }
  window.TABLE = async (hero, sets, onSwitch) => {
    let set = 'onlangs', list = [], kind = store.get('tafelSoort', 'platen'); const per = { platen: sets, nummers: {}, playlists: {} };
    hero.className = 'desk'; hero.innerHTML = `<div class="desk-bar"><div class="kind" id="t-kind" role="group" aria-label="Wat ligt er op tafel?"><button data-k="platen">Platen</button><button data-k="nummers">Nummers</button><button data-k="playlists">Playlists</button></div><div class="tabs" id="t-tabs"><button data-s="onlangs" class="on">Onlangs</button><button data-s="bewaard">Bewaard</button><button data-s="voorjou">Voor jou</button><button data-s="nieuw">Nieuw uit</button></div><div class="tabs quiet"><button id="t-shake">Schudden</button><button id="t-back">Platenkist</button></div></div>
      <div class="deskarea" id="desk"><div class="tt" aria-hidden="true"><div class="tt-plate"><div class="tt-lp"><img alt=""></div></div><div class="tt-arm"><i></i><b></b></div><button class="tt-go" aria-label="Afspelen of pauze"></button></div><p class="tt-say" aria-live="polite"></p></div>`;
    const area = hero.querySelector('#desk'), tt = area.querySelector('.tt'), say = area.querySelector('.tt-say'), plate = area.querySelector('.tt-plate');
    const speak = (a) => { say.innerHTML = a ? `<b>${esc(a.name)}</b><span>${esc(artists(a.artists))}${year(a) ? ', ' + year(a) : ''}</span>` : S.track ? `<b>${esc(S.track.name)}</b><span>${NAMEN(S.track.artists)}</span>` : kind === 'nummers' ? '<b>Kies een nummer</b><span>Klik op een single, of sleep hem naar de draaitafel</span>' : kind === 'playlists' ? '<b>Kies een playlist</b><span>Sleep hem naar de draaitafel, of klik om hem te openen</span>' : '<b>Leg een plaat op de draaitafel</b><span>Sleep een hoes erheen, of klik om hem open te klappen</span>'; };
    async function load(name, shake) {
      const sg = kind !== 'platen', pl = kind === 'playlists', src = per[kind]; if (sg && name === 'nieuw') name = 'onlangs'; const was = kind;
      set = name; hero.querySelectorAll('[data-s]').forEach((b) => { b.classList.toggle('on', b.dataset.s === name); if (b.dataset.s === 'nieuw') b.hidden = sg; if (b.dataset.s === 'bewaard') b.textContent = kind === 'nummers' ? 'Hartjes' : 'Bewaard'; });
      hero.querySelectorAll('[data-k]').forEach((b) => { const on = b.dataset.k === kind; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      if (sg && !src[name]?.length) { say.innerHTML = '<b>Even zoeken</b>'; src[name] = await (pl ? lijsten : songs)(name).catch(() => []); }
      if (!sg && !sets[name]) { say.innerHTML = '<b>Even zoeken</b>'; sets[name] = (await (name === 'nieuw' ? SMART.releases() : TIP.list()).catch(() => null)) || []; } if (!sg && !shake && !src[name].length) src[name] = await TIP.meer(16).catch(() => []); if (set !== name || kind !== was || !area.isConnected) return;
      const nieuw = shake && (!sg || pl) && name === 'voorjou' ? await (pl ? lijstTips() : TIP.meer(16)).then((l) => (l.length > 7 ? l : anders(kind + ':voorjou', list, src[name]))) : shake ? await anders(kind + ':' + name, list, src[name]) : src[name].slice(0, 16); if (set !== name || kind !== was || !area.isConnected) return;
      list = nieuw; scatter(list, shake, area); area.querySelectorAll('.slv').forEach((n) => n.remove());
      const doos = document.createDocumentFragment(); list.forEach((a, i) => { const p = place[a.id], n = AG.el(`<button class="slv${a.t ? ' nr' : a.pl ? ' stapel' : ''}" style="--r:${p.r}deg;--i:${i};z-index:${i + 2}" aria-label="${esc(a.name)} van ${esc(artists(a.artists))}"><img src="${esc(img(a.images, 300))}" alt="" draggable="false" decoding="async">${a.t || a.pl ? `<span class="slv-t"><b>${esc(a.name)}</b><small>${esc(artists(a.artists))}</small></span>` : ''}</button>`); doos.append(n); n.dataset.p = a.id; hold(n, a); }); area.append(doos); tidy(); speak(); if (!list.length) say.innerHTML = `<b>Nog niets te leggen</b><span>${Date.now() < backoffUntil ? esc(waitText()) : 'Even geen verbinding. Probeer het zo nog eens.'}</span>`;
    }
    const real = (a) => TIP.echt(a); // platen die via Deezer gevonden zijn, zoeken we pas in Spotify op als je ze kiest
    const put = (n, g) => { const p = place[n.dataset.p]; if (!p) return; const q = spot(p, g?.W ? g : room(area)); n.style.left = q.x + 'px'; n.style.top = q.y + 'px'; };
    const tidy = () => { const g = room(area); area.querySelectorAll('.slv:not(.held)').forEach((n) => put(n, g)); }; // een keer opmeten, dan pas neerleggen
    new ResizeObserver(() => { clearTimeout(area.tidy); area.tidy = setTimeout(tidy, 120); }).observe(area);
    async function view(a, n) { if (a.pl) { location.hash = a.dz ? '#/lijst/' + a.id.slice(1) : '#/playlist/' + a.id; return; } n?.classList.add('zoekt'); const f = await real(a); n?.classList.remove('zoekt'); if (f) LIB.vlieg = n?.querySelector('img'); if (f) location.hash = '#/album/' + f.id; }
    function hold(n, a) {
      let s = null; n.onpointerenter = () => { if (!s) speak(a); }; n.onpointerleave = () => { if (!s) speak(); }; n.onfocus = () => speak(a);
      n.onkeydown = (e) => { if (e.key === 'Enter') a.t ? lay(n, a) : view(a, n); if (e.key.toLowerCase() === 'p') lay(n, a); };
      n.onpointerdown = (e) => { if (e.button) return; const r = area.getBoundingClientRect(); if (body.classList.contains('kast-thuis')) { s = { x: e.clientX, y: e.clientY, k: true, m: false }; if (e.pointerType === 'mouse') n.setPointerCapture(e.pointerId); return; } s = { x: e.clientX, y: e.clientY, l: n.offsetLeft, t: n.offsetTop, w: r.width, h: r.height, m: false }; n.setPointerCapture(e.pointerId); n.style.zIndex = ++zTop; };
      n.onpointermove = (e) => { if (!s) return; const dx = e.clientX - s.x, dy = e.clientY - s.y; if (!s.m && Math.hypot(dx, dy) < 6) return; s.m = true; if (s.k) { s.g ??= document.body.appendChild(Object.assign(new Image(), { className: 'slv-mee', src: n.querySelector('img').src })); s.g.style.translate = `${e.clientX}px ${e.clientY}px`; s.op = window.KAST3D?.boven(e.clientX, e.clientY); return; } n.classList.add('held'); n.style.left = s.l + dx + 'px'; n.style.top = s.t + dy + 'px'; const p = plate.getBoundingClientRect(); tt.classList.toggle('near', Math.hypot(e.clientX - p.x - p.width / 2, e.clientY - p.y - p.height / 2) < p.width * 0.56); };
      const up = (e) => { if (!s) return; const o = s; s = null; if (o.k) { o.g?.remove(); window.KAST3D?.los(); if (e.type === 'pointercancel' || (o.m && !o.op)) return; if (o.m || a.t) lay(n, a); else view(a, n); return; } n.classList.remove('held'); if (!o.m) { if (a.t) lay(n, a); else view(a, n); return; } if (tt.classList.contains('near')) { tt.classList.remove('near'); lay(n, a); return; }
        const p = { x: Math.max(-0.03, Math.min(0.92, n.offsetLeft / o.w)), y: Math.max(-0.04, Math.min(0.82, n.offsetTop / o.h)), r: place[a.id].r }; place[a.id] = p; store.set('tafel3', place); put(n); }; n.onpointerup = up; n.onpointercancel = up;
    }
    /* plaat opleggen: hoes gaat terug naar zijn plek, de plaat begint bij kant A */
    async function lay(n, a) {
      if (a.dz && !a.pl) { const f = await real(a); put(n); if (!f) return; place[f.id] ??= place[a.id]; a = f; }
      tt.classList.add('load'); THEME.page(img(a.images, 300)); lp.src = img(a.images, 300); put(n); speak(a); if (!a.t) toast(a.pl ? a.name : `${a.name}, vanaf kant A`); window.NEEDLE?.();
      if (a.t) { const i = list.indexOf(a), l = [...list.slice(i), ...list.slice(0, i)].map((x) => x.t); l.forEach((t) => window.LOKAAL?.learn(t)); await playData({ uris: l.map((t) => t.uri) }); } // daarna de andere nummers op tafel
      else if (a.pl && a.dz) { gedraaid({ id: a.id, name: a.name, images: a.images, by: a.artists[0].name, dz: true }); await BRON.speelLijst(a.id.slice(1)); }
      else await playCtx(a.uri); await wait(900); tt.classList.remove('load');
    }
    const lp = area.querySelector('.tt-lp img'), arm = area.querySelector('.tt-arm'), go = area.querySelector('.tt-go'); let shown = null, id = null; go.onclick = () => control('toggle');
    /* de naald: begint op de buitenste groef en loopt met het nummer mee naar het label */
    function needle(f) {
      if (!S.track || !tt.classList.contains('full') || tt.classList.contains('load')) return -6;
      const px = arm.offsetLeft, py = arm.offsetTop, L = arm.offsetHeight + 5, D = plate.offsetWidth, cx = plate.offsetLeft + D / 2, cy = tt.clientHeight / 2, R = D * 0.47, d = Math.hypot(cx - px, cy - py);
      const r = R * (0.95 - 0.47 * Math.min(1, f ?? tt._voort?.() ?? pos() / (S.track.duration || 1))), c = (d * d + L * L - r * r) / (2 * d * L);
      return (Math.atan2(px - cx, cy - py) - Math.acos(Math.max(-1, Math.min(1, c)))) * 180 / Math.PI;
    }
    const iv = setInterval(() => {
      if (!area.isConnected) return clearInterval(iv); if (document.hidden || !body.classList.contains('lib-open')) return;
      if (S.track && S.track.id !== id) { id = S.track.id; lp.src = S.track.art; if (!area.querySelector('.slv:hover')) speak(); } tt.classList.toggle('full', !!lp.getAttribute('src')); tt.classList.toggle('spin', S.playing);
      if (shown !== S.playing) { shown = S.playing; go.innerHTML = svg(S.playing ? IC.pause : IC.play); } if (!tt._greep) arm.style.transform = `rotate(${needle()}deg)`;
    }, 400);
    tt._hoek = needle; hero.querySelector('#t-tabs').onclick = (e) => { const s = e.target.dataset?.s; if (s) load(s); }; hero.querySelector('#t-kind').onclick = (e) => { const k = e.target.dataset?.k; if (!k || k === kind) return; kind = k; store.set('tafelSoort', k); load(set); }; hero.querySelector('#t-shake').onclick = () => load(set, String(Date.now())); hero.querySelector('#t-back').onclick = onSwitch; THEME.page(null); load('onlangs');
  };
})();
