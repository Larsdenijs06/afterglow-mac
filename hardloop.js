/* Hardloopmix: jij kiest je passen per minuut, Afterglow zoekt hartjes met dat tempo. Het tempo komt van Deezer; weet Deezer het niet,
   dan meet Afterglow het zelf uit een kort fragment. Alles wordt onthouden, dus elk nummer kost maar een keer moeite. */
'use strict';
window.TEMPO = (() => {
  if (!window.SMART || !window.VIBE) return null;
  const mem = store.get('tempo', {}), slaap = (ms) => new Promise((r) => setTimeout(r, ms)), kaal = (s) => String(s || '').replace(/\s*[([].*$/, '').replace(/\s+-\s+.*$/, '').replace(/"/g, ''), plat = (s) => kaal(s).toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]+/gu, '');
  let tLaatst = 0, tBewaar = 0, oor = null;
  const dz = async (p) => { const op = Math.max(Date.now(), tLaatst + 140); tLaatst = op; await slaap(op - Date.now()); for (let i = 0; i < 3; i++) { const j = await fetch('/dz/' + p).then((r) => r.json()).catch(() => null); if (j && !j.error) return j; if (j?.error && j.error.code !== 4) return null; await slaap(1500); } throw new Error('geen verbinding'); };
  const houd = (id, b) => { mem[id] = b; clearTimeout(tBewaar); tBewaar = setTimeout(() => store.set('tempo', mem), 1500); return b; };
  /* zelf meten: waar springt het geluid omhoog, en met welke regelmaat? */
  async function meet(url) {
    const r = await fetch(url); if (!r.ok) return 0; const b = await (oor ??= new OfflineAudioContext(1, 1, 22050)).decodeAudioData(await r.arrayBuffer()), d = b.getChannelData(0), H = 256, n = Math.floor(d.length / H), sr = 22050 / H; if (n < 800) return 0;
    const B = 4, a = [0.03, 0.12, 0.4], lp = [0, 0, 0], e = Array.from({ length: B }, () => new Float32Array(n));
    for (let f = 0; f < n; f++) { const s = [0, 0, 0, 0]; for (let i = 0; i < H; i++) { const x = d[f * H + i]; let v = 0; for (let k = 0; k < 3; k++) { lp[k] += a[k] * (x - lp[k]); const q = lp[k] - v; s[k] += q * q; v = lp[k]; } s[3] += (x - v) * (x - v); } for (let k = 0; k < B; k++) e[k][f] = Math.log(1e-7 + s[k] / H); if (f % 500 === 499) await slaap(0); }
    const on = new Float32Array(n); for (let f = 2; f < n; f++) for (let k = 0; k < B; k++) on[f] += Math.max(0, e[k][f] - e[k][f - 2]); const gem = on.reduce((p, c) => p + c, 0) / n; for (let f = 0; f < n; f++) on[f] -= gem;
    const max = Math.ceil(sr * 60 / 60 * 4) + 4, ac = new Float32Array(max); for (let l = 10; l < max; l++) { let s = 0; for (let f = l; f < n; f++) s += on[f] * on[f - l]; ac[l] = s / (n - l); }
    const op = (x) => { const i = Math.floor(x), q = x - i; return i + 1 < max ? ac[i] * (1 - q) + ac[i + 1] * q : 0; }; let best = 0, hoog = -1e9;
    for (let bpm = 70; bpm <= 185; bpm += 0.5) { const l = sr * 60 / bpm, s = (op(l) + 0.6 * op(2 * l) + 0.4 * op(4 * l)) * Math.exp(-0.5 * (Math.log2(bpm / 122) / 0.75) ** 2); if (s > hoog) { hoog = s; best = bpm; } } return best;
  }
  /* 0 betekent: gezocht, maar onbekend */
  async function van(t) {
    if (t.i in mem) return mem[t.i]; const wie = t.a[0]?.name, f = ((await dz('search/track?limit=6&q=' + encodeURIComponent(`${kaal(wie)} ${kaal(t.n)}`)))?.data || []).find((x) => plat(x.artist?.name) === plat(wie) && plat(x.title) === plat(t.n)); if (!f) return houd(t.i, 0);
    const d = await dz('track/' + f.id); if (d?.bpm > 40) return houd(t.i, Math.round(d.bpm * 10) / 10); return houd(t.i, d?.preview || f.preview ? await meet(d?.preview || f.preview).catch(() => 0) : 0);
  }
  /* passen per minuut: het tempo zelf, het dubbele of de helft, zolang je er maar gelijk op loopt */
  const past = (b, p, ruim = 0.035) => !!b && [b, b * 2, b / 2].some((x) => Math.abs(x / p - 1) <= ruim), afstand = (b, p) => Math.min(...[b, b * 2, b / 2].map((x) => Math.abs(x / p - 1)));
  return { van, meet, past, afstand, weet: (id) => mem[id] };
})();
(() => {
  if (!window.TEMPO || !window.VORM) return;
  const { IC, fmtLong } = LIB, { esc, svg } = AG, KEUS = [[150, 'Rustig'], [160, 'Duurloop'], [170, 'Vlot'], [180, 'Snel']]; let ronde = 0;
  const groot = (t) => ({ id: t.i, uri: t.u, name: t.n, duration_ms: t.d, artists: t.a, album: { id: t.al.i, uri: t.al.u, name: t.al.n, images: [{ url: t.al.m, width: 300 }] } });
  SMART.pages.hardloop = async (later) => {
    const alle = (await SMART.pool()).filter((t) => GEWOON.nummer(t.n) && t.d > 90000 && t.d < 600000), cnt = {}; alle.forEach((t) => { cnt[t.a[0]?.name] = (cnt[t.a[0]?.name] || 0) + 1; }); alle.sort((a, b) => cnt[b.a[0]?.name] - cnt[a.a[0]?.name]);
    later(() => {
      const p = LIB.page.querySelector('.loopmix'), k = { p: 165, m: 40, ...store.get('hardloop', {}) }, me = ++ronde; let lijst = [];
      const maak = () => { const l = alle.filter((t) => TEMPO.past(TEMPO.weet(t.i), k.p)).sort((a, b) => TEMPO.afstand(TEMPO.weet(a.i), k.p) - TEMPO.afstand(TEMPO.weet(b.i), k.p)), per = {}; lijst = []; let ms = 0; for (const t of l) { const w = t.a[0]?.name; if ((per[w] = (per[w] || 0) + 1) > 4) continue; if (ms > k.m * 60000) break; lijst.push(t); ms += t.d; }
        /* rustig beginnen, druk eindigen */ const druk = (t) => VIBE.rawT(t) ?? 1; lijst.sort((a, b) => druk(a) - druk(b)); return l.length; };
      const teken = () => {
        const n = maak(), klaar = alle.filter((t) => TEMPO.weet(t.i) != null).length, bekend = alle.filter((t) => TEMPO.weet(t.i)).length; p.querySelector('.by').textContent = klaar < alle.length ? `Ik zoek het tempo van je hartjes op: ${klaar} van de ${alle.length}.` : `Van ${bekend} van je ${alle.length} hartjes ken ik het tempo.`;
        p.querySelector('.hd-p b').textContent = k.p; p.querySelectorAll('[data-p]').forEach((b) => { const o = +b.dataset.p === k.p; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o); }); p.querySelectorAll('[data-m]').forEach((b) => { const o = +b.dataset.m === k.m; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o); });
        const ms = lijst.reduce((s, t) => s + t.d, 0); p.querySelector('.hd-u').innerHTML = `<div class="acts"><button class="btn main" data-x="speel" ${lijst.length ? '' : 'disabled'}>${svg(IC.play)}<span>Speel</span></button><button class="btn" data-x="lijst" ${lijst.length ? '' : 'disabled'}><span>Bewaar als playlist</span></button></div><p class="note">${lijst.length ? `${lijst.length} nummers, ${fmtLong(ms)}. ${n > lijst.length ? `In totaal passen er ${n}.` : ''} Rustig aan het begin, vol gas aan het eind.` : klaar < alle.length ? 'Nog niets gevonden, ik zoek verder.' : 'Bij dit tempo heb je geen hartjes. Kies een ander tempo.'}</p>${LIB.trackList(lijst.map(groot), { uris: lijst.map((t) => t.u) }, { art: true })}`;
      };
      const wissel = () => { store.set('hardloop', k); teken(); }; p.querySelector('input[type=range]').value = k.p; p.oninput = (e) => { if (e.target.type === 'range') { k.p = +e.target.value; wissel(); } };
      p.addEventListener('click', async (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.p) { k.p = +b.dataset.p; p.querySelector('input[type=range]').value = k.p; wissel(); } if (b.dataset.m) { k.m = +b.dataset.m; wissel(); } if (b.dataset.x === 'speel') { const l = lijst; SMART.play(l, `${k.p} passen per minuut`); } if (b.dataset.x === 'lijst') await window.BEWAAR_LIJST?.(`Hardlopen op ${k.p}`, lijst.map((t) => t.u)); }); teken();
      (async () => { let n = 0, mis = 0; for (const t of alle) { if (TEMPO.weet(t.i) != null) continue; if (me !== ronde || !p.isConnected) return; try { await TEMPO.van(t); mis = 0; } catch { if (++mis > 2) { p.querySelector('.by').textContent = 'Ik kan het tempo nu niet opzoeken. Controleer je internet.'; return; } } if (++n % 8 === 0 && p.isConnected && !p.querySelector('.hd-u:hover')) teken(); } if (p.isConnected) teken(); })();
    });
    return `<section class="loopmix"><header class="top"><h1>Hardloopmix</h1><p class="by breed"></p></header><div class="hd"><div class="hd-p"><b></b><span>passen per minuut</span><input type="range" min="140" max="200" step="1" aria-label="Passen per minuut"></div><div><div class="tm-k"><span>Tempo</span><div role="group" aria-label="Tempo">${KEUS.map(([n, t]) => `<button data-p="${n}">${t}</button>`).join('')}</div></div><div class="tm-k"><span>Hoe lang</span><div role="group" aria-label="Hoe lang">${[20, 30, 40, 60, 90].map((m) => `<button data-m="${m}">${m} min</button>`).join('')}</div></div></div></div><div class="hd-u"></div></section>`;
  };
  const m0 = SMART.pages.mixen; SMART.pages.mixen = async (later, d) => (await m0(later, d)).replace('<a href="#/blind"', `<a href="#/hardloop" style="--k:#1f8f7a"><i><svg viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="#fff" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"><path d="M36 22 26 36l11 7-3 14M26 36l-4 9H11M22 25l10-6 9 9h9"/></g><circle cx="42" cy="11" r="6" fill="#fff"/></svg></i><b>Hardloopmix</b><span>Nummers op het tempo van je passen</span></a><a href="#/blind"`);
  const say0 = window.PAL_SAY; window.PAL_SAY = (q) => { const o = say0(q); if (/hardlo|renn|tempo|bpm|sport/.test(q)) o.push({ title: 'Hardloopmix', sub: 'Mixen', icon: AG.I.shuffle, run: () => { location.hash = '#/hardloop'; } }); return o; };
})();
