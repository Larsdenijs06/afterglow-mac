/* Voorgestelde LP: niet uit je eigen muziek, wel in jouw straatje. Verwante artiesten komen van Deezer (alleen artiestennamen
   gaan daarheen, niets over jou); hoe meer van jouw favorieten naar dezelfde artiest wijzen, hoe hoger hij scoort. */
'use strict';
(() => {
  if (!window.SMART) return;
  const { get, soft, IC, playCtx, year } = LIB; const { esc, svg, img, el, I } = AG; const DAY = 86400000; const nrm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^the /, '').replace(/[^a-z0-9]+/g, '');
  const dz = (p) => fetch('/dz/' + p).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const pmap = async (l, n, f) => { const o = [], q = l.map((x, i) => [x, i]); await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const [x, i] = q.shift(); o[i] = await f(x, i); } })); return o; };

  /* De bron raakt niet op: van elke artiest die je te zien krijgt, komen de verwante artiesten er weer bij. Alles loopt via Deezer;
     Spotify zoeken we pas op als je een plaat kiest. Zo blijven de voorstellen komen, ook als Spotify even op slot zit. */
  const slaap = (ms) => new Promise((r) => setTimeout(r, ms));
  const vraag = async (p) => { for (let i = 0; i < 3; i++) { const j = await dz(p); if (!j?.error) return j; await slaap(1300 * (i + 1)); } return null; };
  const slecht = /\blive\b|best of|greatest|collection|anthology|deluxe|unplugged|essential|the very best|hits\b|christmas|kerst/i;
  let b = store.get('tipBron', null), start = null, rij = Promise.resolve(); const gezien = new Set(store.get('tipGezien', [])); b ??= { t: 0, c: [], w: [], known: [], klaar: [] };
  let bw = 0; const bewaar = () => { bw ||= setTimeout(() => { bw = 0; opslaan(); }, 500); }; addEventListener('pagehide', () => opslaan());
  const opslaan = () => { store.set('tipBron', { ...b, c: b.c.slice(0, 260), klaar: b.klaar.slice(0, 24) }); store.set('tipGezien', [...gezien].slice(-2500)); };
  const erbij = (r, s, by) => { const k = nrm(r.name); if (!k || b.known.includes(k) || gezien.has(k)) return; const e = b.c.find((x) => x.k === k); if (!e) { b.c.push({ k, id: r.id, name: r.name, s, by: by.slice(0, 3) }); return; } e.s += s; by.forEach((x) => { if (!e.by.includes(x) && e.by.length < 3) e.by.push(x); }); };

  /* begin bij de artiesten waar je het meest naar luistert */
  async function begin() {
    const [m, l, s, pool] = await Promise.all([...['medium_term', 'long_term', 'short_term'].map((r) => soft(get(`/me/top/artists?time_range=${r}&limit=50`))), SMART.pool()]);
    const w = new Map(); [[m, 1], [l, 0.8], [s, 0.9]].forEach(([x, f]) => (x?.items || []).slice(0, 14).forEach((a, i) => w.set(a.name, (w.get(a.name) || 0) + f * (1 - i / 20))));
    const c = {}; pool.forEach((t) => t.a.forEach((a) => { c[a.name] = (c[a.name] || 0) + 1; })); const top = Object.entries(c).sort((x, y) => y[1] - x[1]);
    if (!w.size) top.slice(0, 16).forEach(([n], i) => w.set(n, 1 - i / 20)); // Spotify geeft niets: ga uit van je hartjes
    if (!w.size) return;
    b.known = [...new Set([...[m, l, s].flatMap((x) => (x?.items || []).map((a) => nrm(a.name))), ...top.filter((x) => x[1] >= 2).map((x) => nrm(x[0]))])]; b.c = b.c.filter((e) => !b.known.includes(e.k)); 
    await pmap([...w].sort((x, y) => y[1] - x[1]).slice(0, 16), 4, async ([name, weight]) => {
      const a = (await vraag('search/artist?limit=3&q=' + encodeURIComponent(name)))?.data?.find((x) => nrm(x.name) === nrm(name)); if (!a) return;
      ((await vraag(`artist/${a.id}/related?limit=25`))?.data || []).forEach((r, i) => erbij(r, weight * (1 - i / 32), [name]));
    });
    if (b.c.length) b.t = Date.now(); bewaar();
  }
  async function plaat(e) {
    const [al, rel] = await Promise.all([vraag(`artist/${e.id}/albums?limit=60`), b.c.length < 140 ? vraag(`artist/${e.id}/related?limit=20`) : null]);
    (rel?.data || []).forEach((r, i) => erbij(r, e.s * 0.45 * (1 - i / 26), e.by));
    const a = (al?.data || []).filter((x) => x.record_type === 'album' && GEWOON.plaat(x.title) && !slecht.test(x.title) && x.cover_big).sort((x, y) => (y.fans || 0) - (x.fans || 0))[0]; if (!a) return null;
    return { id: 'dz' + a.id, dz: true, name: a.title, images: [{ url: a.cover_big, width: 500 }, { url: a.cover_medium || a.cover_big, width: 250 }], release_date: a.release_date || '', artists: [{ name: e.name }], by: e.by };
  }
  async function vul(n) {
    if (Date.now() - b.t > 7 * DAY) await (start ??= begin().finally(() => { start = null; }));
    for (let g = 0; b.klaar.length < n && b.c.length && g < 14; g++) {
      const nee = new Set(store.get('tipNo', [])); b.c = b.c.filter((e) => !nee.has(e.k) && !gezien.has(e.k)).sort((x, y) => y.s - x.s); const nu = b.c.splice(0, Math.min(6, Math.max(3, n - b.klaar.length))); nu.forEach((e) => gezien.add(e.k));
      b.klaar.push(...(await pmap(nu, 3, plaat)).filter(Boolean));
    }
    if (!b.c.length && gezien.size) { gezien.clear(); b.t = 0; } // alles gehad: volgende keer opnieuw
    bewaar();
  }
  /* de volgende n voorstellen, nooit twee keer dezelfde artiest */
  const vulOp = (n) => (rij = rij.then(() => (b.klaar.length < n ? vul(n) : 0)).catch(() => {}));
  const meer = async (n = 12) => {
    for (let i = 0; i < 3 && b.klaar.length < n; i++) await vulOp(n);
    const l = b.klaar.splice(0, n); bewaar(); if (l.length) vulOp(12).then(() => { b.klaar.slice(0, 2).forEach((a) => { new Image().src = img(a.images, 640); }); }); return l; // voorraad op de achtergrond aanvullen
  };
  let eerste = null; const list = () => (eerste ??= meer(16).then((l) => { if (!l.length) eerste = null; return l; }));

  /* van een gevonden plaat naar dezelfde plaat in Spotify */
  // Eerst Spotify's zoekfunctie, op drie manieren. Weet die het niet of ligt hij eruit, dan kent MusicBrainz vaak de goede link. Wat gevonden is, blijft bewaard.
  const echtMemo = new Map(Object.entries(store.get('echtPlaat', {}))), nz = (s) => String(s || '').replace(/[Яя]/g, 'r').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/^the /, '').replace(/[^\p{L}\p{N}]+/gu, '');
  const kaalP = (s) => String(s || '').replace(/\s*[([].*$/, '').replace(/\s+-\s+.*(remaster|edition|version|anniversary).*$/i, '').trim() || String(s || ''), zelfde = (x, y) => { x = nz(x); y = nz(y); return !!x && !!y && (x === y || (Math.min(x.length, y.length) > 3 && (x.startsWith(y) || y.startsWith(x)))); };
  const onthoud = (k, f) => {
    const m = { id: f.id, uri: f.uri || 'spotify:album:' + f.id, name: f.name, album_type: f.album_type || 'album', release_date: f.release_date || '', artists: (f.artists || []).map((x) => ({ id: x.id, name: x.name })), images: (f.images || []).slice(0, 2) };
    echtMemo.delete(k); echtMemo.set(k, m); while (echtMemo.size > 400) echtMemo.delete(echtMemo.keys().next().value); store.set('echtPlaat', Object.fromEntries(echtMemo)); return m;
  };
  async function viaMB(a, wie, kaal) {
    const z = (await MB.vraag(`release-group?limit=5&query=${encodeURIComponent(`releasegroup:"${kaal.replace(/["\\]/g, ' ')}" AND artist:"${wie.replace(/[Яя]/g, 'r').replace(/["\\]/g, ' ')}"`)}`, { eerst: true }))['release-groups'] || [];
    const g = z.filter((x) => nz(kaalP(x.title)) === nz(kaal) && x['artist-credit']?.some((c) => zelfde(c.name, wie) || zelfde(c.artist?.name, wie))).sort((x, y) => (y['primary-type'] === 'Album') - (x['primary-type'] === 'Album'))[0]; if (!g) return null;
    const l = ((await MB.vraag(`release?release-group=${g.id}&inc=url-rels&limit=100`, { eerst: true })).releases || []).flatMap((r) => (r.relations || []).map((x) => ({ r, id: /open\.spotify\.com\/album\/(\w{22})/.exec(x.url?.resource || '')?.[1] }))).filter((x) => x.id);
    const land = (x) => ['XW', 'NL', 'XE'].includes(x.r.country), f = l.sort((x, y) => land(y) - land(x) || (x.r.disambiguation || '').length - (y.r.disambiguation || '').length || x.r.title.length - y.r.title.length)[0];
    return f ? { id: f.id, name: a.name, artists: [{ name: wie }], images: a.images, release_date: a.release_date } : null;
  }
  async function zoekEcht(a) {
    const wie = a.artists[0].name, kaal = kaalP(a.name), vraag = async (q, type) => { const j = await soft(get('/search?' + new URLSearchParams({ q, type, limit: 10 }))); return [...(j?.albums?.items || []), ...(j?.tracks?.items || []).map((t) => t?.album)].filter((x) => x?.id && x.name && (x.artists || []).some((y) => zelfde(y.name, wie))); };
    const past = (l) => l.filter((x) => nz(kaalP(x.name)) === nz(kaal)).sort((x, y) => (y.album_type === 'album') - (x.album_type === 'album') || x.name.length - y.name.length)[0]; let l = [];
    for (const [q, type] of [[`album:${kaal} artist:${wie}`, 'album'], [`${wie} ${kaal}`, 'album'], [`${wie} ${kaal}`, 'track,artist,album,playlist']]) { const n = await vraag(q, type), f = past(n); if (f) return f; l = [...l, ...n]; }
    return l.find((x) => nz(x.name).startsWith(nz(kaal))) || await viaMB(a, wie, kaal).catch(() => null);
  }
  const echtBezig = new Map();
  async function echt(a) {
    if (!a?.dz) return a; if (echtMemo.has(a.id)) return echtMemo.get(a.id);
    if (!echtBezig.has(a.id)) echtBezig.set(a.id, zoekEcht(a).finally(() => echtBezig.delete(a.id)));
    const f = await echtBezig.get(a.id); if (f) return onthoud(a.id, f);
    toast(Date.now() < backoffUntil ? waitText() : `${a.name} kan ik nu niet op Spotify vinden. Probeer het zo nog eens.`, 5000); return null;
  }
  // geeft Spotify een gevonden plaat niet door, dan komt de tracklijst van Deezer; afspelen gaat dan via de plaat zelf
  async function reserve(id) {
    const [k, m] = [...echtMemo].find(([k, x]) => x.id === id && /^dz\d+$/.test(k)) || []; if (!m) return null;
    const l = (await fetch(`/dz/album/${k.slice(2)}/tracks?limit=100`).then((r) => r.json()).catch(() => null))?.data || []; if (!l.length) return null;
    const album = { ...m, type: 'album', total_tracks: l.length }; return { ...album, copyrights: [], tracks: { total: l.length, items: l.map((t, i) => ({ id: `lokaal-${id}-${i + 1}`, uri: `afterglow:${id}:${i + 1}`, type: 'track', name: t.title, duration_ms: t.duration * 1000, track_number: i + 1, disc_number: 1, artists: m.artists, album })) } };
  }
  const naar = async (a, n) => { n?.classList.add('zoekt'); const f = await echt(a); n?.classList.remove('zoekt'); if (f) { LIB.vlieg = n?.querySelector('img') || n; location.hash = '#/album/' + f.id; } };

  const day = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / DAY), laad = (u) => new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = u; setTimeout(r, 1500); });
  const volgende = async () => { const a = (await meer(1))[0]; if (a) store.set('tipDag', { d: day(), a }); return a; };
  const nu = async () => { const c = store.get('tipDag'); return c?.d === day() && c.a ? c.a : volgende(); };
  async function draw(box, a0, zacht) {
    const a = a0 || await nu().catch(() => null); if (!box.isConnected) return; if (!a) { box.innerHTML = ''; box.hidden = true; return; }
    const w = a.by || [], why = w.length > 1 ? `${w.slice(0, -1).join(', ')} en ${w.at(-1)}` : w[0], src = img(a.images, 640), [c] = await Promise.all([THEME.color(img(a.images, 300)), laad(src)]); if (!box.isConnected) return;
    const teken = () => {
      box.innerHTML = `<button class="tip-c" data-t="open" aria-label="Open ${esc(a.name)}"><img class="in" src="${esc(src)}" alt="Hoes van ${esc(a.name)}"></button><div><h2>Een LP voor jou</h2><p class="tip-t ${a.name.length > 20 ? 'long' : ''}">${esc(a.name)}</p><p class="by">${LIB.artistLinks(a.artists)}${year(a) ? ', ' + year(a) : ''}</p><p class="tip-w">${why ? `Omdat je ${esc(why)} draait. ` : ''}Deze artiest staat nog niet in je kast.</p>
      <div class="acts"><button class="btn main" data-t="play">${svg(IC.play)}<span>Speel vanaf kant A</span></button><button class="btn" data-t="next"><span>Laat een andere zien</span></button><button class="btn" data-t="no"><span>Niks voor mij</span></button></div></div>`;
      if (c) { const t = THEME.build(c); for (const [k, v] of [['--paper', t.paper], ['--ink', t.ink], ['--pop', t.accent], ['--on-pop', t.onAccent], ['--deep', t.deep]]) box.style.setProperty(k, v); }
    };
    if (zacht) THEME.zacht(teken); else teken();
    let bezig = false; box.onclick = async (e) => {
      const t = e.target.closest('[data-t]')?.dataset.t; if (!t || bezig) return; bezig = true;
      try {
        if (t === 'open') return await naar(a, box.querySelector('.tip-c'));
        if (t === 'play') { const f = await echt(a); if (f) { playCtx(f.uri); toast(`${f.name}, vanaf het begin`); } return; }
        if (t === 'no') { store.set('tipNo', [...store.get('tipNo', []), nrm(a.artists[0].name)]); toast(`${a.artists[0].name} stel ik niet meer voor`); }
        const v = await volgende(); if (v) await draw(box, v, true); else toast('Even geen nieuw voorstel gevonden. Probeer het zo nog eens.');
      } finally { bezig = false; }
    };
  }

  /* onderaan Vandaag: een wand met platen die blijft doorgaan zolang je scrolt */
  const wandL = [];
  function wand(na) {
    const sec = el('<section class="sec ont"><h2>Blijf ontdekken</h2><div class="ont-g"></div></section>'), g = sec.firstElementChild.nextElementSibling; na.after(sec);
    const tegel = (a, i) => { const n = el(`<button class="ont-t" style="--i:${i % 12}" aria-label="${esc(a.name)} van ${esc(a.artists[0].name)}"><span class="ont-h"><img src="${esc(img(a.images, 300))}" alt="" loading="lazy" decoding="async" onload="this.classList.add('in')"></span><b>${esc(a.name)}</b><small>${esc([a.artists[0].name, year(a)].filter(Boolean).join(', '))}</small></button>`); n.onclick = () => naar(a, n.querySelector('.ont-h')); return n; };
    g.append(...wandL.map(tegel));
    LIB.pager(g, async () => { const l = await meer(12).catch(() => []); wandL.push(...l); if (!g.isConnected) return false; g.append(...l.map(tegel)); if (!wandL.length) sec.hidden = true; return l.length > 0; });
  }
  window.TIP = { list, draw, meer, echt, reserve, zelfde, wand };
  const home0 = SMART.home; SMART.home = async (node) => { if (!node) return; const box = el('<section class="tip"><div class="tip-c"></div><div><h2>Een LP voor jou</h2><p class="tip-w">Ik zoek iets dat je nog niet kent en wel bij je past…</p></div></section>'); node.before(box); draw(box); const r = await home0(node); if (node.isConnected) wand(node); return r; };
  const say0 = window.PAL_SAY; window.PAL_SAY = (q) => { const o = say0(q); if (/tip|nieuw|ontdek|voorstel|verras/.test(q)) o.unshift({ title: 'Speel een LP die ik nog niet ken', sub: 'Slim', icon: IC.play, run: async () => { const a = await echt((await meer(1))[0]); if (!a) return toast('Even geen voorstel gevonden'); location.hash = '#/album/' + a.id; playCtx(a.uri); } }); return o; };
})();
