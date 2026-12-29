/* Afterglow slim: mixen uit je eigen hartjes, op kleur, op tijd en op jaar, nieuwe releases,
   een luisterdagboek en onafgemaakte platen. Alles wordt op deze Mac berekend en bewaard. */
'use strict';
(() => {
  if (!window.LIB) return;
  const { get, soft, IC, act, btn, pic, trackList, gatefold, fmtLong, year, playCtx } = LIB; const { esc, svg, img, I, X } = AG;
  const DAY = 86400000, MND = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
  const lim = (l, n) => l.slice(0, n), min = (l) => Math.round(l.reduce((s, t) => s + t.d, 0) / 60000);
  const shuf = (l, seed = Math.random() * 1e9) => { const a = [...l]; let s = seed | 0 || 1; const r = () => { s = Math.imul(s ^ (s >>> 15), 1 | s); s ^= s + Math.imul(s ^ (s >>> 7), 61 | s); return ((s ^ (s >>> 14)) >>> 0) / 4294967296; }; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / DAY);
  const small = (t, at) => ({ i: t.id, u: t.uri, n: t.name, d: t.duration_ms, a: (t.artists || []).slice(0, 4).map((x) => ({ id: x.id, name: x.name })), al: { i: t.album?.id, u: t.album?.uri, n: t.album?.name, m: img(t.album?.images, 300), y: year(t.album), tt: t.album?.total_tracks }, k: t.track_number, at });
  const big = (t) => ({ id: t.i, uri: t.u, name: t.n, duration_ms: t.d, artists: t.a, track_number: t.k, album: { id: t.al.i, uri: t.al.u, name: t.al.n, release_date: t.al.y, images: [{ url: t.al.m, width: 300 }] } });

  /* ---------- je hartjes, eens per dag opgehaald ---------- */
  let poolP = null;
  function pool() {
    return (poolP ??= (async () => {
      const c = store.get('pool'); if (c && Date.now() - c.t < DAY / 2 && c.l?.length) return c.l;
      const first = await soft(get('/me/tracks?limit=50')); if (!first) { poolP = null; return c?.l || []; }
      const n = Math.min(first.total, 2000), pages = [first], off = []; for (let o = 50; o < n; o += 50) off.push(o);
      while (off.length) pages.push(...await Promise.all(off.splice(0, 4).map((o) => soft(get(`/me/tracks?limit=50&offset=${o}`)))));
      const l = pages.flatMap((p) => (p?.items || []).filter((x) => x.track?.id).map((x) => small(x.track, Date.parse(x.added_at))));
      try { store.set('pool', { t: Date.now(), l }); } catch { localStorage.removeItem('ag_pool'); } return l;
    })());
  }
  /* nummers voor de spelletjes: wat je het meest draait en wat er in je dagboek staat, aangevuld met wat je bewaarde */
  let topP = null, topT = 0; const uniekT = (l) => { const uit = new Map(); l.forEach((t) => { if (t.i && t.n && t.a[0]?.name && t.al?.i && !uit.has(t.i)) uit.set(t.i, t); }); return [...uit.values()].filter((t) => GEWOON.nummer(t.n)); };
  const top = () => { if (!topP || Date.now() - topT > DAY / 4) { topT = Date.now(); topP = (async () => {
    const r = await Promise.all(['short', 'medium', 'long'].map((k) => soft(get(`/me/top/tracks?time_range=${k}_term&limit=50`)))); if (!r.some((x) => x?.items)) topT = 0; return r.flatMap((x) => (x?.items || []).map((t) => small(t)));
  })(); } return topP; };
  const gedraaid = async () => uniekT([...log, ...await top()]), speel = async () => uniekT([...await top(), ...log, ...await pool()]);
  const changed = () => { localStorage.removeItem('ag_pool'); poolP = null; };

  /* ---------- dagboek: wat je draait ---------- */
  let log = store.get('log', []); const saveLog = () => { if (log.length > 3000) log = log.slice(-3000); try { store.set('log', log); } catch { log = log.slice(-1200); try { store.set('log', log); } catch {} } };
  function seed(items) { // aanvullen met wat Spotify nog weet, ook van je telefoon
    const have = new Set(log.map((e) => e.i + Math.round(e.t / 600000))); let n = 0;
    items.forEach((x) => { if (!x.track?.id) return; const end = Date.parse(x.played_at), t = end - x.track.duration_ms, b = Math.round(t / 600000); if ([b - 1, b, b + 1].some((k) => have.has(x.track.id + k))) return; have.add(x.track.id + b); log.push({ t, ms: x.track.duration_ms, ...small(x.track) }); n++; });
    if (n) { log.sort((a, b) => a.t - b.t); saveLog(); }
  }
  const skips = store.get('skips', {}); let cur = null, beat = Date.now(), dirty = 0;
  setInterval(() => {
    const now = Date.now(), dt = Math.min(now - beat, 15000); beat = now; if (!S.playing || !S.track || S.demo || S.track.episode || X.item?.id !== S.track.id) return;
    if (cur && cur.i !== S.track.id && !cur.in && cur.ms >= 3000 && !body.classList.contains('quiz-on')) { skips[cur.i] = (skips[cur.i] || 0) + 1; store.set('skips', skips); } // binnen een halve minuut weggeklikt
    if (cur?.i !== S.track.id || (cur.ms > 30000 && pos() < 6000)) cur = { t: now, ms: 0, ...small(X.item) };
    cur.ms += dt; if (cur.ms >= 30000 && !cur.in) { Object.defineProperty(cur, 'in', { value: true }); log.push(cur); dirty = 9; }
    if (cur.in && ++dirty > 3) { dirty = 0; saveLog(); }
  }, 5000);

  /* ---------- mixen ---------- */
  async function mixes() {
    const [l, tS, tM] = await Promise.all([pool(), soft(get('/me/top/tracks?time_range=short_term&limit=50')), soft(get('/me/top/tracks?time_range=medium_term&limit=50'))]);
    const out = [], add = (key, name, why, list0, o = {}) => { const list = list0.filter((t) => (skips[t.i] || 0) < 3 && GEWOON.nummer(t.n)); // wat je steeds overslaat, komt niet in een mix
      if (list.length >= (o.min || 6)) out.push({ key, name, why, list }); };
    const now = new Date(), m = now.getMonth(), yr = now.getFullYear(), d = today(), hot = new Set([...(tS?.items || []), ...(tM?.items || [])].map((t) => t.id));
    const recent = new Set(log.filter((e) => Date.now() - e.t < 60 * DAY).map((e) => e.i)), h = now.getHours();
    const hour = new Map(); log.forEach((e) => { const x = new Date(e.t).getHours(), df = Math.min(Math.abs(x - h), 24 - Math.abs(x - h)); if (df <= 1) hour.set(e.i, e); });
    add('uur', `Rond ${h} uur`, 'Wat je op dit moment van de dag vaker draait', shuf([...hour.values()], d + h), { min: 10 });
    const past = l.filter((t) => { const x = new Date(t.at); return x.getMonth() === m && x.getFullYear() < yr; }), ys = [...new Set(past.map((t) => new Date(t.at).getFullYear()))].sort();
    add('toen', `${MND[m][0].toUpperCase() + MND[m].slice(1)} van toen`, `Een hartje gegeven in ${MND[m]} ${ys.length > 1 ? ys[0] + ' tot ' + ys.at(-1) : ys[0]}`, shuf(past, d), { min: 4 });
    add('vergeten', 'Lang niet gehoord', 'Ooit een hartje, al maanden niet gedraaid', lim(shuf(l.filter((t) => Date.now() - t.at > 150 * DAY && !hot.has(t.i) && !recent.has(t.i)), d), 60));
    add('vers', 'Net ontdekt', 'Je laatste hartjes, van nieuw naar oud', lim(l, 30));
    const dec = {}; l.forEach((t) => { const y = +t.al.y; if (y) (dec[Math.floor(y / 10) * 10] ??= []).push(t); });
    const D = Object.entries(dec).filter((x) => x[1].length >= 8).sort((a, b) => b[1].length - a[1].length);
    D.forEach(([y, t]) => add('jaren' + y, y < 2000 ? `Jaren ${String(y).slice(2)}` : `Jaren ${y}`, `${t.length} hartjes uit ${y} tot ${+y + 9}`, shuf(t, d)));
    const by = {}; l.forEach((t) => { const a = t.a[0]; if (a?.id) (by[a.id] ??= { n: a.name, l: [] }).l.push(t); }); const A = Object.values(by).filter((x) => x.l.length >= 8).sort((a, b) => b.l.length - a.l.length);
    if (A.length) { const a = A[d % Math.min(A.length, 6)]; add('diep', `Een uur ${a.n}`, 'Jouw hartjes van deze artiest', shuf(a.l, d)); }
    add('eenling', 'Eendagsvliegen', 'Artiesten van wie je maar één nummer bewaarde', lim(shuf(Object.values(by).filter((x) => x.l.length === 1).map((x) => x.l[0]), d), 60));
    add('kort', 'Kort en krachtig', 'Alles onder de drie minuten', lim(shuf(l.filter((t) => t.d < 180000), d), 60)); add('lang', 'Neem de tijd', 'Nummers van zes minuten en langer', shuf(l.filter((t) => t.d >= 360000), d), { min: 4 });
    return out;
  }
  let mixP = null, mixDay = ''; const allMixes = () => { const k = today() + '_' + new Date().getHours(); if (mixDay !== k || !mixP) { mixDay = k; mixP = mixes(); } return mixP; };
  const play = (list, name) => { if (!list.length) return; toast(`${name}: ${list.length} nummers, ${fmtLong(min(list) * 60000)}`); return playData({ uris: lim(list, 100).map((t) => t.u) }); };

  /* precies passend: zoek een reeks die zo dicht mogelijk bij de gevraagde tijd uitkomt */
  function fit(l, minutes) {
    const goal = minutes * 60000; { const g = l.filter((t) => GEWOON.nummer(t.n)); if (g.length) l = g; } let best = [], err = Infinity;
    for (let k = 0; k < 400 && err > 8000; k++) {
      const s = shuf(l), pick = []; let sum = 0; const names = new Set();
      for (const t of s) { if (sum + t.d <= goal + 15000 && !(names.has(t.a[0]?.id) && pick.length < 6)) { pick.push(t); names.add(t.a[0]?.id); sum += t.d; } if (goal - sum < 60000) break; }
      const e = Math.abs(goal - sum); if (e < err) { err = e; best = pick; }
    }
    return best;
  }

  const row = (m) => `<div class="mx" data-c="${esc(m.list[0].al.m)}"><a href="#/mix/${m.key}"><b>${esc(m.name)}</b><span>${esc(m.why)}</span></a><div class="mx-c">${[...new Map(m.list.map((t) => [t.al.i, t.al.m])).values()].slice(0, 5).map((s) => `<img src="${esc(s)}" alt="" class="in">`).join('')}</div><small>${fmtLong(min(m.list) * 60000)}</small><button class="mx-p" data-act="${act(() => play(m.list, m.name))}" aria-label="Speel ${esc(m.name)}">${svg(IC.play)}</button></div>`;
  const sentence = () => `<form class="say" id="say"><span>Ik heb</span><input id="say-m" type="number" min="5" max="240" value="${store.get('fit', 25)}" aria-label="Minuten"><span>minuten.</span><button class="btn main">${svg(IC.play)}<span>Vul ze precies</span></button></form><p class="say-lp" id="say-lp"></p>`;
  async function fitLp(root) {
    const p = root.querySelector('#say-lp'), m = +root.querySelector('#say-m')?.value; if (!p || !m) return; const l = ((await soft(get('/me/albums?limit=50')))?.items || []).map((x) => ({ a: x.album, d: (x.album.tracks?.items || []).reduce((s, t) => s + t.duration_ms, 0) / 60000 })).filter((x) => x.d && LIB.isLp(x.a) && (x.a.total_tracks || 0) <= 50);
    const c = l.filter((x) => x.d <= m + 1 && x.d >= m * 0.75).sort((x, y) => y.d - x.d).slice(0, 5); if (!c.length) { p.innerHTML = ''; return; } const x = c[today() % c.length]; p.innerHTML = `Of draai een hele plaat: <button data-act="${act(() => playCtx(x.a.uri))}">${esc(x.a.name)}</button> van ${esc(LIB.artists(x.a.artists))}, ${Math.round(x.d)} minuten.`;
  }
  function wireSay(root) { const f = root.querySelector('#say'); if (!f) return; let ft = 0; f.oninput = () => { clearTimeout(ft); ft = setTimeout(() => fitLp(root), 250); }; fitLp(root); f.onsubmit = async (e) => { e.preventDefault(); const m = Math.max(5, Math.min(240, +f.querySelector('input').value || 25)); store.set('fit', m); const l = fit(await pool(), m); if (!l.length) return toast('Geef eerst wat nummers een hartje'); await playData({ uris: l.map((t) => t.u) }); const end = new Date(Date.now() + l.reduce((s, t) => s + t.d, 0)); toast(`${l.length} nummers, klaar om ${end.toTimeString().slice(0, 5)}`, 5000); }; }

  function unfinished() {
    const by = {}; log.filter((e) => Date.now() - e.t < 45 * DAY && e.al?.tt >= 5 && e.k).forEach((e) => { const b = (by[e.al.i] ??= { al: e.al, a: e.a, s: new Set(), t: 0, k: 0 }); b.s.add(e.k); b.t = e.t; b.k = e.k; });
    return Object.values(by).filter((b) => b.s.size >= 2 && b.k < b.al.tt && b.s.size < b.al.tt - 1).sort((a, b) => b.t - a.t).slice(0, 4);
  }

  /* ---------- nieuwe platen van je artiesten ---------- */
  let dzP = null; const viaDeezer = () => (dzP ??= (async () => { // als Spotify niets geeft: zoek bij de artiesten met de meeste hartjes
    const cnt = {}, nm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''), dz = (p) => fetch('/dz/' + p).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    (await pool()).forEach((t) => { const n = t.a[0]?.name; if (n) cnt[n] = (cnt[n] || 0) + 1; }); const names = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 24).map((x) => x[0]), out = [];
    while (names.length) out.push(...await Promise.all(names.splice(0, 4).map(async (n) => {
      const a = (await dz('search/artist?limit=3&q=' + encodeURIComponent(n)))?.data?.find((x) => nm(x.name) === nm(n)); if (!a) return []; const seen = new Set();
      return ((await dz(`artist/${a.id}/albums?limit=60`))?.data || []).filter((x) => x.record_type === 'album' && GEWOON.plaat(x.title) && x.release_date <= new Date().toISOString().slice(0, 10)).sort((x, y) => y.release_date.localeCompare(x.release_date)).filter((x) => !seen.has(nm(x.title)) && seen.add(nm(x.title))).slice(0, 3).map((x) => ({ id: 'dz' + x.id, dz: true, name: x.title, images: [{ url: x.cover_big, width: 500 }], release_date: x.release_date, artists: [{ name: a.name }] }));
    }))); return out.flat().sort((x, y) => y.release_date.localeCompare(x.release_date)).slice(0, 24);
  })().finally(() => { dzP = null; }));
  const releases = async () => (await releases0() || []).filter((x) => GEWOON.plaat(x.name));
  async function releases0() {
    const c = store.get('rel2'); if (c && Date.now() - c.t < DAY) return c.l; if (Date.now() < backoffUntil) return c?.l?.length ? c.l : viaDeezer();
    const [a, b] = await Promise.all(['short_term', 'medium_term'].map((r) => soft(get(`/me/top/artists?time_range=${r}&limit=20`)))); const ids = [...new Map([...(a?.items || []), ...(b?.items || [])].map((x) => [x.id, x])).keys()].slice(0, 20), all = [];
    while (ids.length) all.push(...await Promise.all(ids.splice(0, 4).map((id) => soft(get(`/artists/${id}/albums?include_groups=album&limit=5`)))));
    const seen = new Set(), l = all.flatMap((x) => x?.items || []).filter((x) => GEWOON.plaat(x.name) && !seen.has(x.id) && seen.add(x.id)).sort((x, y) => (y.release_date || '').localeCompare(x.release_date || '')).slice(0, 24)
      .map((x) => ({ id: x.id, uri: x.uri, name: x.name, images: x.images, release_date: x.release_date, artists: x.artists.map((y) => ({ id: y.id, name: y.name })) }));
    if (l.length) store.set('rel2', { t: Date.now(), l }); return l.length ? l : c?.l?.length ? c.l : viaDeezer();
  }

  /* platen die je nog niet kent, van artiesten van wie je houdt */
  async function unheard() {
    const c = store.get('unh'); let all = c && Date.now() - c.t < 3 * DAY ? c.l : null; const [l, sv] = await Promise.all([pool(), soft(get('/me/albums?limit=50'))]);
    const bare = (n) => n.toLowerCase().replace(/\s*[([-].*$/, '').trim(), known = new Set([...l.map((t) => bare(t.al.n || '')), ...log.map((e) => bare(e.al.n || '')), ...(sv?.items || []).map((x) => bare(x.album.name))]);
    if (!all) {
      const cnt = {}; l.forEach((t) => { const a = t.a[0]; if (a?.id) cnt[a.id] = (cnt[a.id] || 0) + 1; }); const ids = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 20).map((x) => x[0]), got = [];
      while (ids.length) got.push(...await Promise.all(ids.splice(0, 4).map((id) => soft(get(`/artists/${id}/albums?include_groups=album&limit=10`)))));
      all = got.flatMap((x) => x?.items || []).filter((x) => x.total_tracks >= 6 && !/live|best of|greatest|deluxe|remaster|anniversary|collection|sessions|demos/i.test(x.name)).map((x) => ({ id: x.id, uri: x.uri, name: x.name, images: x.images, release_date: x.release_date, artists: x.artists.map((y) => ({ id: y.id, name: y.name })) })); if (all.length) store.set('unh', { t: Date.now(), l: all });
    }
    const seen = new Set(); return shuf(all.filter((x) => { const n = bare(x.name); return GEWOON.plaat(x.name) && !known.has(n) && !seen.has(n) && seen.add(n); }), today()).slice(0, 24);
  }
  /* wat vond ik toen ook mooi: hartjes uit dezelfde weken */
  async function around(id) { const l = await pool(), t = l.find((x) => x.i === id); if (!t) return null; const n = l.filter((x) => Math.abs(x.at - t.at) < 21 * DAY); return { t, list: n.length >= 4 ? n : [...l].sort((a, b) => Math.abs(a.at - t.at) - Math.abs(b.at - t.at)).slice(0, 12) }; }

  /* ---------- op de voorpagina ---------- */
  async function home(node) {
    if (!node) return; const [ms, saved] = await Promise.all([SMART.mixes(), soft(get('/me/albums?limit=50'))]); if (!node.isConnected) return;
    const un = unfinished(), al = (saved?.items || []).map((x) => x.album).filter(LIB.isLp), dag = al.length ? al[(Math.imul(today(), 2654435761) >>> 0) % al.length] : null;
    node.innerHTML = `${sentence()}<section class="sec"><h2>Voor nu</h2><div class="mxs">${ms.slice(0, 5).map(row).join('')}</div><a class="more" href="#/mixen">Alle mixen</a></section>
      <div class="cols">${dag ? `<section class="sec"><h2>Plaat van de dag</h2><a class="day" href="#/album/${dag.id}"><img class="in" src="${esc(img(dag.images, 300))}" alt=""><span><b>${esc(dag.name)}</b><i>${esc(LIB.artists(dag.artists))}</i><small>${esc(year(dag))}, uit je eigen kast</small></span></a></section>` : ''}
      ${un.length ? `<section class="sec"><h2>Nog niet uit</h2><div class="un">${un.map((b) => `<div data-act="${act(() => playData({ context_uri: b.al.u, offset: { position: b.k } }))}" class="un-r"><img class="in" src="${esc(b.al.m)}" alt=""><span><b>${esc(b.al.n)}</b><i>${b.s.size} van ${b.al.tt} gehoord</i><em style="--v:${b.s.size / b.al.tt}"></em></span></div>`).join('')}</div></section>` : ''}</div>`;
    wireSay(node); hoverColor(node);
  }
  const hoverColor = (node) => node.querySelectorAll('.mx').forEach(async (r) => { const c = await THEME.color(r.dataset.c); if (c) { const t = THEME.build(c); r.style.setProperty('--mc', t.paper); r.style.setProperty('--mi', t.ink); } });

  /* ---------- pagina's ---------- */
  const HUES = [['Rood', 0], ['Oranje', 28], ['Geel', 52], ['Groen', 110], ['Turquoise', 172], ['Blauw', 215], ['Paars', 268], ['Roze', 325]];
  const hueOf = (c) => (!c ? -1 : c[1] < 0.16 ? (c[2] < 0.35 ? 8 : 9) : HUES.reduce((b, x, i) => (hueDist(x[1], c[0]) < hueDist(HUES[b][1], c[0]) ? i : b), 0));
  const hueCss = (i) => (i === 8 ? '#17161a' : i === 9 ? '#d9d6d0' : `hsl(${HUES[i][1]} ${i === 2 ? 85 : 68}% ${i === 2 ? 58 : 50}%)`), hueName = (i) => (i === 8 ? 'Zwart' : i === 9 ? 'Wit en grijs' : HUES[i][0]);
  async function byColor(cb) { const l = await pool(), al = [...new Map(l.map((t) => [t.al.m, 1])).keys()].filter(Boolean), map = new Map(); al.forEach((m) => { const c = THEME.known(m); if (c) map.set(m, c); }); const todo = al.filter((m) => !map.has(m)); const group = () => { const g = {}; l.forEach((t) => { if (!GEWOON.nummer(t.n)) return; const h = hueOf(map.get(t.al.m)); if (h >= 0) (g[h] ??= []).push(t); }); return g; }; cb(group(), todo.length); let n = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) { const m = todo.shift(), c = await THEME.color(m); if (c) map.set(m, c); if (++n % 25 === 0) cb(group(), todo.length); } })); if (n) cb(group(), 0); return group(); }
  async function pageMixes(later) {
    const ms = await SMART.mixes(), l = await pool();
    later(() => { const p = LIB.page; window.BRON?.onder(p.querySelector('.mixpage'), { titel: 'Playlists voor jou', soorten: ['playlist', 'nummer', 'album'] }); wireSay(p); hoverColor(p); const box = p.querySelector('.spectrum'); byColor((g) => { if (!box?.isConnected) return; box.innerHTML = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((i) => g[i]?.length).map((i) => `<a href="#/mix/kleur${i}" style="flex-grow:${Math.sqrt(g[i].length)};background:${hueCss(i)}" class="${i === 2 || i === 9 || i === 4 ? 'dk' : ''}"><b>${hueName(i)}</b><span>${g[i].length}</span></a>`).join(''); }); });
    return `<section class="mixpage"><h1>Mixen</h1><p class="by">Gemaakt van je eigen ${l.length} hartjes, elke dag anders.</p>${sentence()}
      <section class="sec"><h2>Kies een kleur</h2><p class="note">Al je hartjes, verdeeld naar de kleur van hun hoes.</p><div class="spectrum"></div></section><!--meer-mixen--><section class="sec"><div class="mxs">${ms.map(row).join('') || '<p class="empty">Geef wat nummers een hartje, dan maak ik hier mixen van.</p>'}</div></section></section>`;
  }
  async function pageMix(later, parts) {
    let m; const k = parts[1] || ''; if (k.startsWith('kleur')) { const i = +k.slice(5), g = await byColor(() => {}); m = { name: hueName(i), why: `Hartjes met een hoes in ${hueName(i).toLowerCase()}`, list: shuf(g[i] || [], today()) }; } else m = (await SMART.mixes()).find((x) => x.key === k);
    if (!m?.list.length) return '<p class="empty">Deze mix is er vandaag niet. Kijk bij Mixen voor de rest.</p>'; const l = lim(m.list, 100), t = l.map(big);
    later(() => { THEME.page(l[0].al.m); LIB.markLiked(); window.BRON?.onder(LIB.page.querySelector('.gate'), { titel: 'Past bij deze mix', soorten: ['nummer', 'album', 'playlist'], zaad: [...new Set(l.map((t) => t.a[0]?.name).filter(Boolean))].slice(0, 8) }); });
    return gatefold({ title: m.name, art: l[0].al.m, by: esc(m.why), facts: [`${l.length} nummers`, fmtLong(min(l) * 60000)], play: () => play(l, m.name), shuffle: () => play(shuf(l), m.name), body: trackList(t, { uris: t.map((x) => x.uri) }, { art: true }) });
  }
  let dMonth = null;
  async function pageDiary(later) {
    seed((await soft(get('/me/player/recently-played?limit=50', 60000)))?.items || []); const now = new Date(); dMonth ??= new Date(now.getFullYear(), now.getMonth(), 1);
    later(() => { const root = LIB.page.querySelector('.diary'); if (root) drawDiary(root); }); return '<section class="diary"></section>';
  }
  const topDag = (l) => { const c = {}; l.forEach((e) => { (c[e.al.i] ??= { m: e.al.m, ms: 0 }).ms += e.ms; }); return Object.values(c).sort((a, b) => b.ms - a.ms)[0]; }, duurKort = (ms) => { const n = Math.max(1, Math.round(ms / 60000)); return n < 60 ? n + ' min' : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
  function drawDiary(root) {
    const y = dMonth.getFullYear(), m = dMonth.getMonth(), days = new Date(y, m + 1, 0).getDate(), lead = (new Date(y, m, 1).getDay() + 6) % 7, now = new Date();
    const mine = log.filter((e) => { const d = new Date(e.t); return d.getFullYear() === y && d.getMonth() === m; }), per = {}; mine.forEach((e) => (per[new Date(e.t).getDate()] ??= []).push(e));
    const tot = Math.round(mine.reduce((s, e) => s + e.ms, 0) / 60000), top = (f) => { const c = new Map(); mine.forEach((e) => { const [k, v] = f(e); const x = c.get(k) || { v, ms: 0 }; x.ms += e.ms; c.set(k, x); }); return [...c.values()].sort((a, b) => b.ms - a.ms); };
    const ta = top((e) => [e.a[0]?.id, e.a[0]]), tl = top((e) => [e.al.i, e]); const hrs = Array(24).fill(0); log.forEach((e) => { hrs[new Date(e.t).getHours()] += e.ms; }); const mx = Math.max(1, ...hrs), peak = hrs.indexOf(Math.max(...hrs));
    const set = new Set(log.map((e) => new Date(e.t).toDateString())); let streak = 0; for (const d = new Date(); ; d.setDate(d.getDate() - 1)) { if (set.has(d.toDateString())) streak++; else if (streak || d.toDateString() !== now.toDateString()) break; }
    root.innerHTML = `<header class="top"><h1>${MND[m][0].toUpperCase() + MND[m].slice(1)}</h1><p class="by">${tot ? `${fmtLong(tot * 60000)} muziek op ${Object.keys(per).length} ${Object.keys(per).length === 1 ? 'dag' : 'dagen'}${streak > 1 ? `, al ${streak} dagen op rij` : ''}.` : 'Nog niets opgeschreven deze maand.'}</p>${window.DAGTABS?.('dagboek') || ''}<div class="tabs quiet"><button id="d-p">Vorige maand</button>${y !== now.getFullYear() || m !== now.getMonth() ? '<button id="d-n">Volgende maand</button>' : ''}</div></header>
      <div class="cal">${['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map((d) => `<b>${d}</b>`).join('')}${'<i></i>'.repeat(lead)}${Array.from({ length: days }, (_, i) => { const l = per[i + 1] || []; const t = i + 1 === now.getDate() && m === now.getMonth() && y === now.getFullYear(); return `<button class="d ${t ? 'today' : ''} ${l.length ? 'vol' : ''}" ${new Date(y, m, i + 1) <= now ? `data-d="${i + 1}"` : 'disabled'} aria-label="${i + 1} ${MND[m]}, ${l.length} nummers">${l.length ? `<img class="in" src="${esc(topDag(l).m)}" alt="">` : ''}<time>${i + 1}</time>${l.length ? `<em>${duurKort(l.reduce((s, e) => s + e.ms, 0))}</em>` : ''}${store.get('dagNotitie', {})[`${y}-${m + 1}-${i + 1}`] ? '<s title="Je schreef hier iets bij"></s>' : ''}</button>`; }).join('')}</div><div id="d-day"></div>
      <div class="cols"><section class="sec"><h2>Meest gehoord deze maand</h2><div class="names">${ta.slice(0, 5).map((x) => `<a href="#/artist/${x.v?.id}">${esc(x.v?.name)}<small>${fmtLong(x.ms)}</small></a>`).join('') || '<p class="note">Komt vanzelf.</p>'}</div></section>
      <section class="sec"><h2>Jouw klok</h2><p class="note">${log.length > 20 ? `Je luistert het meest rond ${peak} uur.` : 'Wordt duidelijker naarmate je vaker luistert.'}</p><div class="clock">${hrs.map((v, i) => `<div title="${i} uur: ${fmtLong(v)}" class="${i === peak ? 'pk' : ''}"><u style="height:${(v / mx * 100).toFixed(1)}%"></u>${i % 6 ? '' : `<small>${i}</small>`}</div>`).join('')}</div></section></div>
      ${tl.length ? LIB.strip('Platen van deze maand', tl.slice(0, 14).map((x) => ({ id: x.v.al.i, name: x.v.al.n, note: x.v.a[0]?.name || '', images: [{ url: x.v.al.m, width: 300 }] }))) : ''}`;
    root.querySelectorAll('[data-m]').forEach(async (u) => { const c = await THEME.color(u.dataset.m); if (c) u.style.background = `hsl(${c[0]} ${c[1] < 0.12 ? 6 : Math.max(45, c[1] * 100)}% ${Math.max(28, Math.min(74, c[2] * 100))}%)`; });
    const go = (n) => { dMonth = new Date(y, m + n, 1); drawDiary(root); }; $('d-p').onclick = () => go(-1); if ($('d-n')) $('d-n').onclick = () => go(1);
    root.querySelector('.cal').onclick = (e) => { const b = e.target.closest('[data-d]'); if (!b) return; root.querySelectorAll('.d.sel').forEach((x) => x.classList.remove('sel')); b.classList.add('sel'); const l = per[+b.dataset.d] || []; const u = [...new Map([...l].reverse().map((x) => [x.i, x])).values()].map(big); $('d-day').innerHTML = `<section class="sec"><h2>${b.dataset.d} ${MND[m]}</h2>${u.length ? trackList(u, { uris: u.map((t) => t.uri) }, { art: true }) : '<p class="note">Niets gedraaid, voor zover ik weet.</p>'}</section>`; window.DAG_EXTRA?.($('d-day'), y, m, +b.dataset.d); $('d-day').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
  }

  window.SMART = { log: () => log, pool, gedraaid, speel, unheard, around, known: () => (store.get('pool')?.l || []), fit, play, releases, home, seed, changed, mixes: allMixes, pages: { mixen: pageMixes, mix: pageMix, dagboek: pageDiary } };
  /* mixen en pagina's ook in de snelzoeker */
  window.PAL_EXTRA = async () => (await SMART.mixes()).map((m) => ({ title: m.name, words: 'mix ' + m.why, icon: I.shuffle, sub: 'Mix', run: () => play(m.list, m.name) }));

  /* ---------- Windows-app: mini-speler, sneltoetsen, titelbalk ---------- */
  const host = window.chrome?.webview; const post = (t) => host?.postMessage({ t });
  window.hostKey = (k) => { if (k === 'toggle' || k === 'next' || k === 'prev') control(k); else if (k === 'like') AG.toggleLike(); else if (k === 'roulette') AG.roulette(); };
  if (host) {
    const b = AG.el(`<button class="mp-tiny" title="Mini-speler, altijd bovenop (Ctrl+Alt+M)">${svg(IC.mini)}</button>`); document.querySelector('#mini .mp-dev').after(b); b.onclick = () => post('mini');
    const tiny = AG.el(`<section id="tiny"><img alt=""><div class="ty"><b></b><i></i><p></p><div class="ty-b"><button data-k="prev" aria-label="Vorige">${svg(IC.prev)}</button><button data-k="toggle" aria-label="Afspelen of pauze">${svg(IC.play)}</button><button data-k="next" aria-label="Volgende">${svg(IC.next)}</button><button data-k="like" aria-label="Opslaan">${svg(IC.heart)}</button><button data-k="big" aria-label="Terug naar groot">${svg('<path d="M4 4h7v2H7.4l4 4L10 11.4l-4-4V11H4zm16 16h-7v-2h3.6l-4-4 1.4-1.4 4 4V13h2z"/>')}</button></div></div><div class="ty-f"></div></section>`);
    document.body.append(tiny); const T = (s) => tiny.querySelector(s);
    tiny.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) post('drag'); }); tiny.addEventListener('dblclick', (e) => { if (!e.target.closest('button')) post('mini'); });
    tiny.addEventListener('click', (e) => { const k = e.target.closest('button')?.dataset.k; if (k === 'big') post('mini'); else if (k) hostKey(k); });
    let hp = null; setInterval(() => { if (hp !== S.playing) { hp = S.playing; host.postMessage({ t: 'state', playing: hp }); } }, 400);
    window.hostMini = (v) => body.classList.toggle('mini-mode', v === 'on'); let sig = '';
    setInterval(() => { if (!body.classList.contains('mini-mode')) return; const t = S.track, L = S.lyrics?.kind === 'synced' ? S.lyrics.lines[S.active] : null, line = L && !L.gap ? L.text : ''; T('.ty-f').style.transform = `scaleX(${t ? pos() / t.duration : 0})`; const s = [t?.id, line, S.playing, X.liked].join(); if (s === sig) return; sig = s; T('img').src = t?.art || ''; T('b').textContent = t?.name || 'Er speelt niets'; T('i').textContent = t?.artists.join(', ') || ''; T('p').textContent = line; T('[data-k=toggle]').innerHTML = svg(S.playing ? IC.pause : IC.play); T('[data-k=like]').classList.toggle('on', X.liked); }, 200);
  }
})();
