/* Vibe: rustig of druk. Afterglow luistert op deze Mac naar een kort fragment (Deezer) en meet hoe fel en hard het klinkt.
   IJk: 57 bekende nummers, van Nick Drake tot The Prodigy. Wat je zelf verbetert, gaat altijd voor. */
'use strict';
window.VIBE = (() => {
  if (!window.SMART) return null;
  const { esc, svg, I } = AG, { IC } = LIB; const mem = store.get('vibe3', {}), NAMES = ['Rustig', 'Ertussenin', 'Druk']; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const bare = (s) => String(s || '').replace(/\s*[([].*$/, '').replace(/\s+-\s+.*$/, '').replace(/"/g, ''); let last = 0, saveT = 0;
  const dz = async (p) => { const at = Math.max(Date.now(), last + 130); last = at; await wait(at - Date.now()); for (let i = 0; i < 3; i++) { try { const r = await fetch('/dz/' + p), j = await r.json(); if (!j.error) return j; if (j.error.code !== 4) return null; } catch {} await wait(1500); } return null; };
  const keep = (k, v) => { mem[k] = v; clearTimeout(saveT); saveT = setTimeout(() => store.set('vibe3', mem), 1200); return v; };
  /* luisteren: tien seconden uit het midden van het fragment. Hoe fel en hoe hard klinkt het? */
  let busy = 0; const line = [], ears = {}; // nooit meer dan twee fragmenten tegelijk, en één decoder die blijft
  async function listen(url) { if (busy >= 2) await new Promise((r) => line.push(r)); busy++; try { return await hear(url); } finally { busy--; line.shift()?.(); } }
  async function hear(url) {
    try {
      const r = await fetch(url, { headers: { Range: 'bytes=160000-320000' } }); if (!r.ok) return null; const b = await (ears.c ??= new OfflineAudioContext(1, 1, 22050)).decodeAudioData(await r.arrayBuffer()), n = b.length, x = new Float32Array(n);
      for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) x[i] += d[i] / b.numberOfChannels; } await wait(0);
      const N = 1024, H = 512, F = Math.floor((n - N) / H), co = [], si = [], win = [], re = new Float32Array(N), im = new Float32Array(N), rms = []; if (F < 100) return null;
      for (let i = 0; i < N; i++) { co[i] = Math.cos(2 * Math.PI * i / N); si[i] = Math.sin(2 * Math.PI * i / N); win[i] = 0.5 - 0.5 * co[i]; } let cen = 0, tot = 0;
      for (let f = 0; f < F; f++) {
        let e = 0; for (let i = 0, j = 0; i < N; i++) { const s = x[f * H + i]; e += s * s; re[j] = s * win[i]; im[j] = 0; let m = N >> 1; while (m >= 1 && j & m) { j ^= m; m >>= 1; } j |= m; } rms.push(Math.sqrt(e / N));
        for (let L = 2; L <= N; L *= 2) { const h = L / 2, s = N / L; for (let i = 0; i < N; i += L) for (let k = 0; k < h; k++) { const c = co[k * s], q = -si[k * s], p = i + k, z = p + h, tr = re[z] * c - im[z] * q, ti = re[z] * q + im[z] * c; re[z] = re[p] - tr; im[z] = im[p] - ti; re[p] += tr; im[p] += ti; } }
        let s = 0, cs = 0; for (let k = 3; k < 480; k++) { const m = Math.hypot(re[k], im[k]); s += m; cs += m * k; }
        if (s > 1e-3) { cen += cs / s * 21.5; tot++; } if (f % 150 === 149) await wait(0);
      }
      const mean = (l) => l.reduce((p, c) => p + c, 0) / l.length, db = (y) => 20 * Math.log10(y + 1e-6);
      if (!tot) return null; return 0.231 + 0.887 * cen / tot / 1000 + 0.0644 * Math.max(-22, db(Math.sqrt(mean(rms.map((y) => y * y)))));
    } catch { return null; }
  }
  const same = (a, b) => { const z = (s) => bare(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''); return z(a) === z(b); };
  async function album(a) { // het midden van maximaal vier nummers
    const k = 'a' + a.id; if (k in mem) return mem[k]; const by = a.artists?.[0]?.name, f = ((await dz('search/album?limit=5&q=' + encodeURIComponent(`${bare(by)} ${bare(a.name)}`)))?.data || []).find((x) => same(x.artist?.name, by)); if (!f) return keep(k, null);
    const l = ((await dz(`album/${f.id}/tracks?limit=60`))?.data || []).filter((t) => t.preview), n = Math.min(4, l.length), g = (await Promise.all(Array.from({ length: n }, (_, i) => listen(l[Math.floor((i + 0.5) * l.length / n)].preview)))).filter((x) => x != null).sort((x, y) => x - y);
    return keep(k, g.length ? +((g[Math.floor((g.length - 1) / 2)] + g[Math.ceil((g.length - 1) / 2)]) / 2).toFixed(2) : null);
  }
  async function track(t) { const k = 't' + t.i; if (k in mem) return mem[k]; const by = t.a[0]?.name, f = ((await dz('search/track?limit=5&q=' + encodeURIComponent(`${bare(by)} ${bare(t.n)}`)))?.data || []).find((x) => x.preview && same(x.artist?.name, by)); const v = f ? await listen(f.preview) : null; return keep(k, v == null ? null : +v.toFixed(2)); }
  // het genre geeft een duwtje: harde gitaren tellen iets zwaarder, folk en jazz iets lichter
  const HARD = { Metal: 0.45, Punk: 0.4, Grunge: 0.35, Hardrock: 0.35 }, SOFT = { 'Folk en singer-songwriter': -0.3, 'Jazz en blues': -0.3, 'Klassiek en film': -0.4 }, CALM = ['Pop', 'Soul en funk', 'Folk en singer-songwriter', 'Jazz en blues', 'Klassiek en film', 'Reggae'];
  const adj = (v, name) => { if (v == null) return null; const g = (window.GENRE?.known(name || '') || []).slice(0, 2); let r = v + (HARD[g[0]] || SOFT[g[0]] || 0); if (g.length && g.every((x) => CALM.includes(x))) r = Math.min(r, r > 1.95 ? r : 1.3); return r; };
  const rawA = (a) => adj(mem['a' + a.id], a.artists?.[0]?.name), rawT = (t) => adj(mem['t' + t.i], t.a?.[0]?.name);
  const level = (v) => (v == null ? -1 : v < 0.7 ? 0 : v < 1.35 ? 1 : 2), fix = store.get('vibeFix', {}); // vaste grenzen: druk is druk, ook als de rest van je kast rustig is
  const ofAlbum = (a) => fix['a' + a.id] ?? level(rawA(a)), ofTrack = (t) => fix[t.i] ?? level(rawT(t)), setAlbum = (id, v) => { fix['a' + id] = v; store.set('vibeFix', fix); };

  /* op de achtergrond je hartjes langs, rustig aan en maar één keer */
  setTimeout(async () => { const l = await SMART.pool(); for (const t of l) if (!(('t' + t.i) in mem)) { await track(t); await wait(700); } const names = [...new Set(l.map((t) => t.a[0]?.name).filter(Boolean))]; names.forEach((n) => window.GENRE?.of(n)); const tips = await window.TIP?.list().catch(() => []) || []; for (const a of tips) { window.GENRE?.of(a.artists[0].name); await album(a); } }, 15000);
  /* platen die je nog niet hebt, bij een gekozen genre en vibe */
  const fresh = async (gen, lv) => ((await window.TIP?.list().catch(() => [])) || []).filter((a) => (!gen || (window.GENRE?.known(a.artists[0].name) || []).includes(gen)) && (lv == null || ofAlbum(a) === lv)).slice(0, 10);

  const ROCK = ['Hardrock', 'Klassieke rock', 'Alternatief', 'Grunge', 'Progressief', 'Indie', 'Rock', 'Punk'];
  async function pick(gen, lv) { const g = !gen ? null : gen === 'Rock' ? ROCK : [gen]; return (await SMART.pool()).filter((t) => GEWOON.nummer(t.n) && (lv == null || ofTrack(t) === lv) && (!g || (window.GENRE?.known(t.a[0]?.name || '') || []).some((x) => g.includes(x)))); }
  const SAY = { Alternatief: 'alternatieve rock', Progressief: 'progressieve rock', Elektronisch: 'elektronische muziek', Nederlandstalig: 'Nederlandstalige muziek', 'Folk en singer-songwriter': 'folk', 'Klassiek en film': 'klassieke en filmmuziek', Rock: 'rock' };
  const title = (gen, lv) => { const g = gen ? SAY[gen] || gen.toLowerCase() : lv == null ? 'alles' : 'muziek', s = lv == null ? g : `${['rustige', 'gemiddelde', 'drukke'][lv]} ${g}`; return s[0].toUpperCase() + s.slice(1); };
  async function play(gen, lv) { const l = await pick(gen, lv); if (l.length < 3) return toast(`Ik ken nog te weinig ${title(gen, lv).toLowerCase()} van je. Ik ben nog aan het luisteren, probeer het straks weer.`, 4500); return SMART.play([...l].sort(() => Math.random() - 0.5), title(gen, lv)); }

  /* in de mixen: een voor de avond, een om wakker te worden */
  const m0 = SMART.mixes; SMART.mixes = async () => { const out = [...await m0()]; const [r, d] = await Promise.all([pick('', 0), pick('', 2)]), h = new Date().getHours(), eve = h >= 20 || h < 5; const add = []; if (r.length >= 10) add.push({ key: 'rustig', name: eve ? 'Rustige avond' : 'Rustig aan', why: 'De zachtste nummers uit je hartjes', list: r }); if (d.length >= 10) add.push({ key: 'druk', name: 'Vol gas', why: 'De hardste nummers uit je hartjes', list: d }); add.forEach((m) => { m.list = [...m.list].sort((a, b) => ((a.d * 7919) % 101) - ((b.d * 7919) % 101)).slice(0, 80); }); return eve ? [...add, ...out] : [...out.slice(0, 2), ...add.reverse(), ...out.slice(2)]; };

  const say0 = window.PAL_SAY; window.PAL_SAY = (q) => {
    const o = say0(q), lv = /rusti|kalm|zacht|chill|avond/.test(q) ? 0 : /druk|hard(?!rock)|heftig|vol gas|energie/.test(q) ? 2 : null; const g = /\brock\b/.test(q) ? 'Rock' : (window.GENRE?.order || []).find((x) => q.includes(x.toLowerCase().split(' ')[0].slice(0, 7))) || '';
    if (lv != null || g) { o.unshift({ title: `Speel ${title(g, lv).toLowerCase()}`, sub: 'Slim', icon: IC.play, run: () => play(g, lv) }); if (g || lv != null) o.splice(1, 0, { title: `Zoek platen: ${title(g, lv).toLowerCase()}`, sub: 'Platenkast', icon: IC.lib, run: () => { store.set('shelfPick', { gen: g === 'Rock' ? '' : g, lv }); if (location.hash === '#/kast/albums') LIB.route(true); else location.hash = '#/kast/albums'; } }); } return o;
  };
  const mn = window.MENU_EXTRA; window.MENU_EXTRA = (t) => [...mn(t), ...[0, 2].filter((v) => fix[t.id] !== v).map((v) => [v ? 'stats' : 'moon', v ? 'Dit is een druk nummer' : 'Dit is een rustig nummer', () => { fix[t.id] = v; store.set('vibeFix', fix); toast(`Onthouden: ${t.name} is ${v ? 'druk' : 'rustig'}`); }])];
  // een plaat die nog niet in Spotify is opgezocht: meet drie fragmenten
  const fragmenten = async (id, l) => { const n = Math.min(3, l.length), g = (await Promise.all(Array.from({ length: n }, (_, i) => listen(l[Math.floor((i + 0.5) * l.length / n)])))).filter((x) => x != null).sort((x, y) => x - y); return keep('a' + id, g.length ? +g[Math.floor((g.length - 1) / 2)].toFixed(2) : null); };
  return { meting: (id, v) => (v == null ? mem['a' + id] : ('a' + id) in mem ? null : keep('a' + id, v)), fragmenten, setAlbum, fresh, album, track, ofAlbum, ofTrack, play, pick, title, NAMES, raw: rawA, rawT, has: (id) => ('a' + id) in mem };
})();
