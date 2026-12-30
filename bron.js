/* De bron die niet opraakt: nummers, albums en playlists bij een genre, een vibe, een artiest of een zoekwoord.
   Alles wordt gevonden via Deezer (er gaat alleen een genre, zoekwoord of artiestennaam heen). In Spotify zoeken we iets pas op als je het kiest. */
'use strict';
(() => {
  if (!window.TIP || !window.VIBE) return;
  const { get, soft, IC, year } = LIB, { esc, svg, img, el } = AG;
  const nrm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^the /, '').replace(/[^\p{L}\p{N}]+/gu, '');
  const kaal = (s) => String(s || '').replace(/\s*[([].*$/, '').replace(/\s+-\s+.*$/, '') || String(s || ''), schud = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const slaap = (ms) => new Promise((r) => setTimeout(r, ms));
  const vraag = async (p) => { for (let i = 0; i < 3; i++) { const j = await fetch('/dz/' + p).then((r) => (r.ok ? r.json() : null)).catch(() => null); if (j && !j.error) return j; if (j?.error && j.error.code !== 4) return null; await slaap(900 * (i + 1)); } return null; };
  const pmap = async (l, n, f) => { const o = [], q = l.map((x, i) => [x, i]); await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const [x, i] = q.shift(); o[i] = await f(x, i).catch(() => null); } })); return o; };

  /* zoekwoorden per genre, en de genrenummers waarmee Deezer een plaat labelt (om uitschieters weg te laten) */
  const G = {
    Hiphop: [['hip hop', 'rap', 'boom bap'], [116], ['jazz rap', 'lofi hip hop', 'conscious hip hop']], Metal: [['metal', 'heavy metal'], [464], ['atmospheric metal', 'metal ballads']], Punk: [['punk', 'punk rock'], [152, 85, 464], ['acoustic punk', 'melodic punk']],
    Grunge: [['grunge', '90s grunge'], [152, 85, 464], ['grunge unplugged', 'soft grunge']], Progressief: [['progressive rock', 'prog rock', 'psychedelic rock'], [152, 85, 464], ['space rock']], Hardrock: [['hard rock', 'stoner rock'], [152, 85, 464], ['rock ballads']],
    Indie: [['indie', 'indie rock'], [85, 152, 132], ['dream pop', 'indie folk']], Alternatief: [['alternative rock', 'britpop'], [85, 152, 132], ['alternative acoustic']], 'Klassieke rock': [['classic rock', '70s rock'], [152, 85], ['soft rock', 'folk rock']], Rock: [['rock', 'classic rock', 'alternative rock', 'indie rock'], [152, 85, 464], ['soft rock', 'rock ballads']],
    Elektronisch: [['electronic', 'house', 'techno'], [106, 113, 85], ['ambient', 'downtempo', 'trip hop']], 'New wave': [['new wave', 'post punk', 'synth pop'], [152, 85, 106, 132], ['dark wave']], 'Soul en funk': [['soul', 'funk', 'neo soul'], [165, 169, 132], ['neo soul', 'soul ballads']],
    'Jazz en blues': [['jazz', 'blues'], [129, 153], ['jazz ballads', 'late night jazz']], 'Folk en singer-songwriter': [['folk', 'singer songwriter', 'americana'], [466, 85, 152, 132], ['acoustic folk', 'indie folk']], Reggae: [['reggae', 'roots reggae', 'ska'], [144], ['lovers rock', 'dub reggae']],
    Nederlandstalig: [['nederlandstalig', 'nederpop', 'nederlandse muziek'], null, ['nederlandstalige ballads', 'kleinkunst', 'luisterliedjes']], Pop: [['pop', '80s pop', 'indie pop'], [132, 85, 113, 165], ['acoustic pop', 'pop ballads']], 'Klassiek en film': [['classical', 'film music', 'soundtrack'], [98, 173], ['piano classical', 'calm piano']],
  };
  const SFEER = [['chill', 'calm', 'mellow', 'soft', 'relaxing', 'late night'], ['best', 'classic', 'essential'], ['hype', 'energetic', 'heavy', 'party', 'workout']], GEWOONLIJK = ['', 'best', 'classic', 'underrated', 'essential', '90s', '2000s', 'new'];
  const vragen = (gen, lv) => { const [w, , rustig] = G[gen] || [['music']], voor = lv == null ? GEWOONLIJK : SFEER[lv], o = []; voor.forEach((v, i) => { w.forEach((x) => o.push((v + ' ' + x).trim())); if (lv === 0 && rustig?.[i]) o.splice(1 + i * 2, 0, rustig[i]); }); return o; };
  let topG = null; const mijnGenres = async () => (topG ??= SMART.pool().then((l) => { const c = {}; l.forEach((t) => (window.GENRE?.known(t.a[0]?.name || '') || []).forEach((g) => { if (G[g]) c[g] = (c[g] || 0) + 1; })); const o = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 5).map((x) => x[0]); if (!o.length) topG = null; return o.length ? o : ['Rock', 'Pop', 'Soul en funk', 'Hiphop']; }));
  const mijnArtiesten = async () => { const c = {}; (await SMART.pool()).forEach((t) => { const n = t.a[0]?.name; if (n) c[n] = (c[n] || 0) + 1; }); return schud(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 24).map((x) => x[0])); };
  /* wie ken je al? */
  let kentP = null; setInterval(() => { kentP = null; }, 600000); const kent = () => (kentP ??= Promise.all([SMART.pool(), soft(get('/me/albums?limit=50'))]).then(([l, f]) => { const c = {}; l.forEach((t) => { const n = nrm(t.a[0]?.name); c[n] = (c[n] || 0) + 1; }); return { a: new Set([...Object.keys(c).filter((n) => c[n] >= 2), ...(f?.items || []).map((x) => nrm(x.album?.artists?.[0]?.name))]), t: new Set(l.map((t) => nrm(kaal(t.n)) + '|' + nrm(t.a[0]?.name))) }; }));

  const nummerVan = (t) => ({ dz: true, soort: 'nummer', id: t.id, name: t.title, by: t.artist?.name || '', aid: t.artist?.id, duur: (t.duration || 0) * 1000, img: t.album?.cover_medium || t.album?.cover_big || t.album?.cover || '' });
  const goedNummer = (t) => t?.title && t.artist?.name && GEWOON.nummer(t.title) && !/various artists/i.test(t.artist.name);
  const slecht = /\blive\b|best of|greatest|collection|anthology|deluxe|unplugged|essential|the very best|hits\b|christmas|kerst|karaoke|tribute/i;
  const albumVan = (a, name) => ({ id: 'dz' + a.id, dz: true, soort: 'album', name: a.title, images: [{ url: a.cover_big, width: 500 }, { url: a.cover_medium || a.cover_big, width: 250 }], release_date: a.release_date || '', artists: [{ name }] });
  async function besteAlbum(e, o = {}) { // de bekendste gewone plaat van een artiest
    const l = ((await vraag(`artist/${e.id}/albums?limit=60`))?.data || []).filter((x) => x.record_type === 'album' && GEWOON.plaat(x.title) && !slecht.test(x.title) && x.cover_big).sort((x, y) => (y.fans || 0) - (x.fans || 0)), a = l[0]; if (!a) return null;
    const uit = albumVan(a, e.name); if (!o.ids && !o.vol) return uit;
    const d = await vraag('album/' + a.id); if (!d) return uit; const g = (d.genres?.data || []).map((x) => x.id); if (o.ids && g.length && !g.some((x) => o.ids.includes(x))) return null;
    uit.duur = (d.duration || 0) / 60; uit.fragmenten = (d.tracks?.data || []).map((t) => t.preview).filter(Boolean); return uit;
  }

  /* ---------- een stroom: vraag er steeds meer uit, hij blijft geven ---------- */
  function stroom(o = {}) {
    const gehad = { nummer: new Set(), album: new Set(), playlist: new Set() }, T = [], A = new Map(); let Q = null, qi = 0; const blad = new Map(); let zaden = null, zi = 0;
    const eigen = !o.gen && o.lv == null && !o.q && !o.zaad;
    const zoekers = async () => { if (Q) return Q; if (o.q) return (Q = [o.q]); if (o.gen) return (Q = vragen(o.gen, o.lv)); const l = (await mijnGenres()).map((g) => vragen(g, o.lv)); Q = []; for (let i = 0; i < Math.max(...l.map((x) => x.length)); i++) l.forEach((x) => { if (x[i] && !Q.includes(x[i])) Q.push(x[i]); }); return Q; };
    const erbij = (t) => { if (!goedNummer(t)) return; const k = nrm(kaal(t.title)) + '|' + nrm(t.artist.name); if (!gehad.nummer.has(k)) { gehad.nummer.add(k); T.push({ ...nummerVan(t), k }); } const a = A.get(t.artist.id); if (a) a.n++; else A.set(t.artist.id, { id: t.artist.id, name: t.artist.name, n: 1 }); };
    let lijstRij = []; async function lijsten() { // volgende bladzijde playlists, om en om per zoekwoord
      const l = await zoekers(); for (let k = 0; k < l.length * 2 + 2; k++) {
        const q = l[qi++ % l.length], b = blad.get(q) || 0; if (b < 0) continue;
        const d = (await vraag(`search/playlist?limit=25&index=${b}&q=${encodeURIComponent(q)}`))?.data || []; blad.set(q, d.length < 5 || b > 270 ? -1 : b + 25);
        const v = d.filter((x) => x.nb_tracks >= 12 && x.nb_tracks <= 600); if (v.length) return v;
      }
      blad.clear(); return [];
    }
    async function pompLijst() { if (!lijstRij.length) lijstRij = await lijsten(); const l = lijstRij.splice(0, 4); (await pmap(l, 4, (p) => vraag(`playlist/${p.id}/tracks?limit=100`))).forEach((r) => schud(r?.data || []).slice(0, 45).forEach(erbij)); return l.length; }
    async function pompZaad() { // verwante artiesten, en van daaruit weer verder
      const zoek = async (n) => (await pmap(n.slice(0, 10), 4, async (x) => (await vraag('search/artist?limit=3&q=' + encodeURIComponent(x)))?.data?.find((y) => nrm(y.name) === nrm(x)))).filter(Boolean);
      if (!zaden?.length) { zaden = o.zaad ? await zoek(o.zaad) : []; if (!zaden.length) zaden = await zoek(await mijnArtiesten()); }
      const e = zaden[zi++]; if (!e) return pompLijst(); const rel = (await vraag(`artist/${e.id}/related?limit=20`))?.data || []; const nieuw = rel.filter((x) => !zaden.some((y) => y.id === x.id)); zaden.push(...nieuw.map((x) => ({ id: x.id, name: x.name }))); nieuw.forEach((x) => { if (!A.has(x.id)) A.set(x.id, { id: x.id, name: x.name, n: 1 }); });
      (await pmap(nieuw.slice(0, 6), 3, (x) => vraag(`artist/${x.id}/top?limit=6`))).forEach((r) => (r?.data || []).forEach(erbij)); return 1;
    }
    let zoekI = 0; async function pompZoek() { if (zoekI < 0) return pompLijst(); const d = (await vraag(`search/track?limit=50&index=${zoekI}&q=${encodeURIComponent(o.q)}`))?.data || []; zoekI = d.length < 40 || zoekI > 240 ? -1 : zoekI + 50; d.forEach(erbij); return d.length || pompLijst(); }
    const pomp = o.q ? pompZoek : o.zaad || eigen ? pompZaad : pompLijst;
    let rij = Promise.resolve(); const omste = (f) => { const p = rij.then(f, f); rij = p.catch(() => {}); return p; }; // een vraag tegelijk per stroom
    const maak = {
      async nummer(n) {
        const ken = await kent(); for (let i = 0; i < 7 && T.length < n * 2; i++) if (!await pomp() && i > 2) break;
        const uit = [], per = {}; for (let i = 0; i < T.length && uit.length < n;) { const t = T[i]; if ((!o.q && ken.t.has(t.k)) || (!o.q && (per[t.by] || 0) >= 2)) { if (!o.q && ken.t.has(t.k)) T.splice(i, 1); else i++; continue; } per[t.by] = (per[t.by] || 0) + 1; uit.push(...T.splice(i, 1)); }
        if (!T.length && !uit.length) { gehad.nummer.clear(); zi = 0; } return o.q ? uit : schud(uit);
      },
      async album(n) {
        if (eigen) { const l = await TIP.meer(n); if (l.length) return l; } const ken = await kent(), nee = new Set(store.get('tipNo', [])), ids = o.gen ? G[o.gen]?.[1] : null, uit = [];
        for (let i = 0; i < 8 && uit.length < n; i++) {
          const vrij = () => [...A.values()].filter((a) => !gehad.album.has(a.id) && !ken.a.has(nrm(a.name)) && !nee.has(nrm(a.name))); let v = vrij(); if (v.length < n * 2 && await pomp()) v = vrij(); if (!v.length) { if (i > 3) break; continue; }
          v = v.map((a) => [a, a.n + Math.random() * 1.5]).sort((x, y) => y[1] - x[1]).slice(0, Math.max(4, n - uit.length)).map((x) => x[0]); v.forEach((a) => gehad.album.add(a.id)); uit.push(...(await pmap(v, 3, (a) => besteAlbum(a, { ids, vol: o.vol }))).filter(Boolean));
        }
        if (!uit.length && gehad.album.size) gehad.album.clear(); return uit;
      },
      async playlist(n) { // echte Spotify-playlists; is Spotify even dicht, dan die van Deezer
        const uit = [], l = await zoekers(); for (let k = 0; k < Math.min(l.length * 3, 9) && uit.length < n; k++) {
          const q = l[(maak.p = (maak.p || 0) + 1) % l.length], b = blad.get('s' + q) || 0; if (b < 0 || Date.now() < backoffUntil) continue; const j = await soft(get('/search?' + new URLSearchParams({ q, type: 'playlist', limit: 10, offset: b }))), d = (j?.playlists?.items || []).filter(Boolean); blad.set('s' + q, !j || !d.length || b >= 40 ? -1 : b + 10);
          d.forEach((p) => { if (!gehad.playlist.has(p.id) && p.images?.length) { gehad.playlist.add(p.id); uit.push({ id: p.id, soort: 'playlist', name: p.name, images: p.images, by: p.owner?.display_name || '' }); } });
        }
        for (let i = 0; i < 8 && uit.length < n; i++) (await lijsten()).forEach((p) => { const nk = 'n' + nrm(p.title); if (gehad.playlist.has('d' + p.id) || gehad.playlist.has(nk)) return; gehad.playlist.add('d' + p.id); gehad.playlist.add(nk); uit.push({ id: 'd' + p.id, dz: true, soort: 'playlist', name: p.title, images: [{ url: p.picture_big || p.picture_medium, width: 300 }], by: `${p.nb_tracks} nummers` }); });
        if (!uit.length) gehad.playlist.clear(); return uit;
      },
    };
    return { meer: (soort, n = 12) => omste(() => maak[soort](n)) };
  }

  /* ---------- een gevonden nummer afspelen: het nummer zelf, en daarna loopt de lijst door ---------- */
  const uriMemo = new Map();
  async function echtNummer(t) {
    const k = t.k || nrm(t.name) + nrm(t.by); if (uriMemo.has(k)) return uriMemo.get(k); const naam = kaal(t.name);
    const zoek = async (q) => ((await soft(get('/search?' + new URLSearchParams({ q, type: 'track', limit: 10 }))))?.tracks?.items || []).filter((x) => x && x.artists?.some((a) => TIP.zelfde(a.name, t.by)));
    const past = (l) => l.filter((x) => nrm(kaal(x.name)) === nrm(naam)).sort((x, y) => Math.abs(x.duration_ms - t.duur) - Math.abs(y.duration_ms - t.duur))[0]; const f = past(await zoek(`track:${naam} artist:${t.by}`)) || past(await zoek(`${t.by} ${naam}`)); if (f) uriMemo.set(k, f); return f || null;
  }
  let speelt = 0; async function speel(l, i, n) {
    const me = ++speelt; n?.classList.add('zoekt'); const [een, ...rest] = await Promise.all(l.slice(i, i + 6).map((t) => echtNummer(t).catch(() => null))); n?.classList.remove('zoekt'); if (me !== speelt) return;
    if (!een) return toast(Date.now() < backoffUntil && !window.CLI?.has ? waitText() : `${l[i].name} staat niet op Spotify. Probeer een ander nummer.`, 5000); [een, ...rest].forEach((t) => t && LIB.meta.set(t.id, t)); await playData({ uris: [een, ...rest].filter(Boolean).map((t) => t.uri) });
  }

  /* ---------- de wand: onder elke lijst gaat het verder ---------- */
  const NAAM = { nummer: 'Nummers', album: 'Albums', playlist: 'Playlists' };
  const naarAlbum = async (a, n) => { n.classList.add('zoekt'); const f = await TIP.echt(a); n.classList.remove('zoekt'); if (f) { LIB.vlieg = n.querySelector('.ont-h img'); location.hash = '#/album/' + f.id; } };
  function tegel(a, i) {
    const wie = a.soort === 'playlist' ? a.by : [a.artists?.[0]?.name, year(a)].filter(Boolean).join(', '), n = el(`<button class="ont-t" style="--i:${i % 12}" aria-label="${esc(a.name)}, ${esc(wie)}"><span class="ont-h"><img src="${esc(img(a.images, 300))}" alt="" loading="lazy" decoding="async" onload="this.classList.add('in')"></span><b>${esc(a.name)}</b><small>${esc(wie)}</small></button>`);
    n.onclick = () => { if (a.soort !== 'playlist') return naarAlbum(a, n); if (a.dz) lijstNaam.set(a.id.slice(1), a); location.hash = a.dz ? '#/lijst/' + a.id.slice(1) : '#/playlist/' + a.id; }; return n;
  }
  const min = (ms) => `${Math.floor(ms / 60000)}:${String(Math.round(ms / 1000) % 60).padStart(2, '0')}`;
  function regel(t, i, l) { const n = el(`<div class="tr" role="button" tabindex="0" style="--len:${Math.min(100, t.duur / 4200).toFixed(1)}%"><span class="tr-n">${i + 1}</span><img class="in" src="${esc(t.img)}" alt="" loading="lazy" decoding="async"><span class="tr-name">${esc(t.name)}</span><span class="tr-artist">${esc(t.by)}</span><span></span><span class="tr-time">${min(t.duur)}</span><button class="tr-plus" aria-label="Wachtrij, playlist en meer voor ${esc(t.name)}" aria-haspopup="menu" title="Wachtrij, playlist en meer">${window.PLUS}</button></div>`); n.onclick = () => speel(l, i, n); n.oncontextmenu = async (e) => { if (n.dataset.id) return; e.preventDefault(); e.stopPropagation(); const { clientX, clientY } = e; n.classList.add('zoekt'); const f = await echtNummer(t).catch(() => null); n.classList.remove('zoekt'); if (!n.isConnected) return; if (!f) return toast(Date.now() < backoffUntil ? waitText() : `${t.name} staat niet op Spotify.`); LIB.meta.set(f.id, f); n.dataset.id = f.id; n.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX, clientY })); }; n.onkeydown = (e) => { if (e.key === 'Enter') n.click(); }; return n; }
  const wanden = new Map(); // ga je even weg en weer terug, dan staat alles er nog
  function onder(na, o) { // o: titel, soorten, en gen / lv / q / zaad
    if (!na?.isConnected) return null; const soorten = o.soorten || ['album', 'nummer', 'playlist'], sl = JSON.stringify([location.hash, o.gen, o.lv, o.q, soorten]), W = wanden.get(sl) || { S0: stroom(o), L: {}, soort: soorten[0] }, { S0, L } = W; wanden.delete(sl); wanden.set(sl, W); if (wanden.size > 10) wanden.delete(wanden.keys().next().value); let soort = W.soort, keer = 0;
    const sec = el(`<section class="sec ont verder"><h2>${esc(o.titel || 'Blijf ontdekken')}</h2>${soorten.length > 1 ? `<div class="tabs">${soorten.map((s) => `<button data-s="${s}" class="${s === soort ? 'on' : ''}">${NAAM[s]}</button>`).join('')}</div>` : ''}<div class="ont-in"></div></section>`), vak = sec.querySelector('.ont-in'); na.after(sec);
    const toon = () => {
      const me = ++keer, s = soort, l = (L[s] ??= []); vak.innerHTML = `<div class="${s === 'nummer' ? 'tracks art' : 'ont-g'}"></div><p class="note ont-w">Even zoeken…</p>`; const g = vak.firstElementChild, w = vak.lastElementChild, zet = (van) => { g.append(...l.slice(van).map((a, k) => (s === 'nummer' ? regel(a, van + k, l) : tegel(a, van + k)))); w.hidden = l.length > 0; }; zet(0);
      let leeg = 0; const door = async () => {
        if (me !== keer || !g.isConnected) return false; const m = await S0.meer(s, s === 'nummer' ? 20 : 12).catch(() => []); if (me !== keer) { l.push(...m); return false; } const van = l.length; l.push(...m); if (!g.isConnected) return false; zet(van);
        if (m.length) { leeg = 0; return true; } if (++leeg < 3) { await slaap(1200); return true; }
        w.hidden = false; w.innerHTML = '<button class="btn"><span>Verder laden</span></button>'; w.firstElementChild.onclick = () => { w.textContent = 'Even zoeken…'; leeg = 0; LIB.pager(g, door, true); }; return false; // geen verbinding: jij bepaalt wanneer het verder gaat
      }; LIB.pager(g, door, true);
    };
    sec.querySelector('.tabs')?.addEventListener('click', (e) => { const s = e.target.dataset?.s; if (!s || s === soort) return; soort = W.soort = s; sec.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.s === s)); toon(); }); toon(); return sec;
  }

  /* een playlist van Deezer bekijken en afspelen */
  const lijstNaam = new Map(), lijstNrs = async (id) => ((await vraag(`playlist/${id}/tracks?limit=300`))?.data || []).filter(goedNummer).map(nummerVan);
  const speelLijst = async (id) => { const l = await lijstNrs(id); if (l.length) await speel(l, 0); else toast('Deze playlist geeft even geen nummers door. Probeer het zo nog eens.', 5000); };
  SMART.pages.lijst = async (later, parts) => {
    const id = String(parts[1] || '').replace(/\D/g, ''), [p, l] = await Promise.all([vraag('playlist/' + id), lijstNrs(id)]), naam = p?.title || lijstNaam.get(id)?.name || 'Playlist';
    later(() => { const g = LIB.page.querySelector('.lijst .tracks'); if (!g) return; g.append(...l.map((t, i) => regel(t, i, l))); const b = LIB.page.querySelector('#l-speel'); if (b) b.onclick = () => speel(l, 0, b); THEME.page(l[0]?.img || null); onder(LIB.page.querySelector('.lijst'), { titel: 'En verder', soorten: ['nummer', 'album', 'playlist'], zaad: [...new Set(l.map((t) => t.by))].slice(0, 8) }); });
    return `<section class="lijst"><h1>${esc(naam)}</h1><p class="by">${l.length} nummers</p><div class="acts"><button class="btn main" id="l-speel">${svg(IC.play)}<span>Speel</span></button></div><div class="tracks art"></div></section>`;
  };

  /* meten hoe rustig of druk een gevonden plaat is, met fragmenten van drie nummers; duurt dat te lang, dan geldt waar hij gevonden is */
  const meet = async (a) => { if (!VIBE.has(a.id) && a.fragmenten?.length) await Promise.race([VIBE.fragmenten(a.id, a.fragmenten), slaap(5000)]); return VIBE.raw(a) ?? null; };
  /* platen voor Kies voor mij: past het genre, de vibe en de tijd? Rustig is rustig voor dat genre; er komt altijd iets uit. */
  /* De voorraad: gekeurde platen per genre en vibe, bewaard op deze Mac. Zo staat er bij Kies voor mij meteen iets klaar,
     en zoekt de app op de achtergrond nieuwe voor de volgende keer. */
  const V = store.get('kiesVoorraad', null) || window.VOORRAAD || {}, telefoon = document.documentElement.classList.contains('telefoon'); let vt = 0, gebruiker = 0;
  const vak = (gen, lv) => (V[(gen || '') + '|' + (lv ?? '')] ??= []), bewaarV = () => { vt ||= setTimeout(() => { vt = 0; try { store.set('kiesVoorraad', V); } catch {} }, 800); };
  const leg = (gen, lv, a) => { const l = vak(gen, lv); if (l.length >= 16 || l.some((x) => x.id === a.id)) return; const { fragmenten, ...klein } = a; klein.vm = VIBE.meting(a.id) ?? undefined; l.push(klein); bewaarV(); };
  const past = (a, tijd) => !tijd || !!a.duur && (tijd === '60+' ? a.duur > 60 : a.duur <= +tijd + 1);
  function platen({ gen, lv, tijd }) {
    let s = null; const l = vak(gen, lv), bijna = [], maten = [], eerste = () => l.findIndex((a) => past(a, tijd)), genoeg = (n) => l.filter((a) => past(a, tijd)).length >= n,
      elders = () => { if (gen || !tijd) return null; const r = Object.entries(V).filter(([k, x]) => x !== l && k.split('|')[1] === String(lv ?? '')).flatMap(([, x]) => x.filter((a) => past(a, tijd)).map((a) => [x, a])), [x, a] = r[Math.floor(Math.random() * r.length)] || []; if (a) x.splice(x.indexOf(a), 1); return a || null; }; /* geen genre gekozen, wel een tijd: dan mag het uit elk vak */ let bezig = null, wacht = [];
    const vib = (a, v) => { if (lv == null || v == null || VIBE.ofAlbum(a) === lv) return true; const o = [...maten].sort((x, y) => x - y), op = (d) => o[Math.floor((o.length - 1) * d)]; if (o.length < 5) return lv === 0 ? v < 1.2 : lv === 2 ? v > 1.1 : false; return lv === 0 ? v <= op(0.4) && v < 1.6 : lv === 2 ? v >= op(0.6) && v > 0.8 : v > op(0.2) && v < op(0.8); };
    const straks = () => { const a = l[eerste()]; if (a) new Image().src = img(a.images, 640); };
    const geef = (a) => { leg(gen, lv, a); if (genoeg(1)) wacht.splice(0).forEach((f) => f()); };
    const vul = (n = 5) => (bezig ??= (async () => {
      s ??= stroom({ gen, lv, vol: true });
      for (let i = 0; i < 8 && !genoeg(n); i++) {
        const nieuw = await s.meer('album', 4); await pmap(nieuw, 4, async (a) => { const v = lv == null ? null : await meet(a); if (v != null) maten.push(v); if (vib(a, v)) { geef(a); if (!past(a, tijd)) bijna.push(a); } else { bijna.push(a); const e = VIBE.ofAlbum(a); if (gen && e >= 0) leg(gen, e, a); } });
        if (!nieuw.length) await slaap(400); if (!genoeg(1) && i > 3 && bijna.length > 10) break;
      }
      if (!genoeg(1) && bijna.length) { const doel = lv === 0 ? 0 : lv === 2 ? 3 : 1; bijna.sort((x, y) => past(y, tijd) - past(x, tijd) || (lv == null ? 0 : Math.abs((VIBE.raw(x) ?? 1.5) - doel) - Math.abs((VIBE.raw(y) ?? 1.5) - doel))); noodgreep = bijna.shift(); }
    })().finally(() => { bezig = null; wacht.splice(0).forEach((f) => f()); })); let noodgreep = null;
    return { vul, volgende: async () => {
      gebruiker++; try {
        if (!genoeg(1)) { const e = elders(); if (e) { if (e.vm != null) VIBE.meting(e.id, e.vm); bewaarV(); return e; } }
        let dichtbij = null; const buur = () => { if (!gen || lv == null) return null; for (const x of (lv === 1 ? [0, 2] : [1])) { const b = vak(gen, x), i = b.findIndex((a) => past(a, tijd)); if (i >= 0) return b.splice(i, 1)[0]; } return null; };
        if (!genoeg(1)) { vul().catch(() => {}); for (let i = 0; i < 12 && !genoeg(1); i++) await slaap(100); if (!genoeg(1)) dichtbij = buur(); if (dichtbij) { if (dichtbij.vm != null) VIBE.meting(dichtbij.id, dichtbij.vm); bewaarV(); return dichtbij; } }
        for (let i = 0; i < 12 && !genoeg(1) && !noodgreep; i++) { const p = new Promise((r) => wacht.push(r)), was = bezig; vul().catch(() => {}); await p; if (!genoeg(1) && was) continue; if (!genoeg(1) && i > 2) break; }
        const i = eerste(), a = i >= 0 ? l.splice(i, 1)[0] : noodgreep; noodgreep = null; if (a?.vm != null) VIBE.meting(a.id, a.vm); bewaarV(); straks(); if (!genoeg(4)) vul().catch(() => {}); return a || null;
      } finally { gebruiker--; }
    } };
  }
  /* rustig aan de voorraad vullen: eerst wat je het laatst vroeg, dan je eigen genres, dan de rest */
  setTimeout(async () => {
    const k = store.get('kies', {}), mijn = await mijnGenres().catch(() => []), rij = [[k.g || '', k.v ? +k.v : null]]; if (!telefoon) ['', ...mijn].forEach((g) => [null, 0, 2, 1].forEach((v) => rij.push([g, v]))); Object.keys(G).forEach((g) => rij.push([g, null])); if (!telefoon) Object.keys(G).forEach((g) => [0, 2, 1].forEach((v) => rij.push([g, v])));
    for (const [g, v] of rij) { if (vak(g, v).length >= 4) continue; while (gebruiker || body.classList.contains('quiz-on') || document.hidden && telefoon) await slaap(3000); await platen({ gen: g, lv: v, tijd: '' }).vul(5).catch(() => {}); await slaap(telefoon ? 4000 : 1500); }
  }, 12000);
  window.BRON = { echtNummer, stroom, onder, platen, speel, speelLijst, GENRES: Object.keys(G) };
})();
