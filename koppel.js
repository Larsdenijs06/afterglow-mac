/* Koppelingen: Last.fm, concerten via Ticketmaster en je platen uit Discogs. De pc voegt hier Discord, lampen en meer aan toe (pc.js).
   Sleutels blijven op dit apparaat: ze staan niet in de code, niet in de reservekopie en gaan alleen naar de dienst zelf. */
'use strict';
window.KOPPEL = (() => {
  if (!window.SMART || !window.LIB || !window.AG) return null;
  const { esc, svg, el } = AG, { IC, soft, get } = LIB, l = [], sleutel = store.get('koppel', {}), bewaar = (o) => { Object.assign(sleutel, o); for (const k in sleutel) if (sleutel[k] == null || sleutel[k] === '') delete sleutel[k]; store.set('koppel', sleutel); };
  const voeg = (d) => { l.push(d); };
  /* bouwstenen, zodat elk blok er hetzelfde uitziet */
  const veld = (k, label, hint = '', type = 'text') => `<label class="row"><span>${label}</span><input class="in-lijst" data-veld="${k}" type="${type}" value="${esc(sleutel[k] || '')}" placeholder="${esc(hint)}" autocomplete="off" spellcheck="false"></label>`;
  const aan = (k, label, v) => `<label class="row"><span>${label}</span><input type="checkbox" data-aan="${k}" ${v ? 'checked' : ''}></label>`;
  const knop = (k, label, hoofd) => `<button class="btn ${hoofd ? 'main' : ''}" data-doe="${k}"><span>${label}</span></button>`;
  const link = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;

  SMART.pages.koppelingen = async (later) => {
    later(() => {
      const p = LIB.page.querySelector('.koppel');
      l.forEach((d) => {
        const box = p.querySelector(`[data-blok="${d.k}"]`), teken = () => { if (!box.isConnected) return; const f = document.activeElement?.dataset?.veld; box.innerHTML = `<h2>${d.naam}</h2>${d.html()}`; if (f) box.querySelector(`[data-veld="${f}"]`)?.focus(); d.na?.(box, teken); };
        box.onclick = async (e) => { const b = e.target.closest('[data-doe]'); if (!b || b.disabled) return; b.disabled = true; try { await d.doe?.(b.dataset.doe, box, teken, b); } catch (x) { console.warn(x); toast('Dat lukte niet. Probeer het zo nog eens.'); } if (b.isConnected) b.disabled = false; };
        box.onchange = (e) => { const t = e.target; if (t.dataset.veld) { bewaar({ [t.dataset.veld]: t.value.trim() }); d.veld?.(t.dataset.veld, teken); } if (t.dataset.aan) d.aan?.(t.dataset.aan, t.checked, teken); }; teken();
      });
    });
    return `<section class="koppel uiterlijk"><header class="top"><h1>Koppelingen</h1><p class="by">Wat je hier invult, gaat alleen naar de dienst zelf.</p></header><div class="kpl">${l.map((d) => `<section data-blok="${d.k}"></section>`).join('')}</div></section>`;
  };
  document.querySelector('.naar-vorm')?.after(el('<a class="btn naar-kpl" href="#/koppelingen"><span>Koppelingen</span></a>')); document.querySelector('.naar-kpl')?.addEventListener('click', () => showPanel('settings', false));
  const say0 = window.PAL_SAY; window.PAL_SAY = (q) => { const o = say0(q); if (/koppel|last|scrob|discogs|concert|ticket|discord|lamp|hue|afstand|feest|scherm|bureau/.test(q)) o.push({ title: 'Koppelingen', sub: 'Pagina', icon: AG.I.view, run: () => { location.hash = '#/koppelingen'; } }); return o; };
  return { voeg, veld, aan, knop, link, sleutel, bewaar };
})();

/* ---------- Last.fm ---------- */
(() => {
  if (!window.KOPPEL) return;
  const { voeg, veld, aan, knop, link, sleutel, bewaar } = KOPPEL, { esc } = AG, URL_ = 'https://ws.audioscrobbler.com/2.0/', wacht = (ms) => new Promise((r) => setTimeout(r, ms));
  /* Last.fm wil elke aanvraag ondertekend met MD5; de browser kent dat niet meer, dus rekenen we het zelf uit */
  function md5(s) {
    const b = new TextEncoder().encode(s), n = ((b.length + 8) >> 6) + 1, w = new Int32Array(n * 16), K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0), R = [[7, 12, 17, 22], [5, 9, 14, 20], [4, 11, 16, 23], [6, 10, 15, 21]];
    b.forEach((x, i) => { w[i >> 2] |= x << (i % 4 * 8); }); w[b.length >> 2] |= 0x80 << (b.length % 4 * 8); w[n * 16 - 2] = b.length * 8; let h = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476];
    for (let o = 0; o < w.length; o += 16) { let [A, B, C, D] = h; for (let i = 0; i < 64; i++) { const r = i >> 4, f = [(B & C) | (~B & D), (D & B) | (~D & C), B ^ C ^ D, C ^ (B | ~D)][r], g = [i, (5 * i + 1) % 16, (3 * i + 5) % 16, (7 * i) % 16][r], t = (A + f + K[i] + w[o + g]) | 0, c = R[r][i % 4]; A = D; D = C; C = B; B = (B + ((t << c) | (t >>> (32 - c)))) | 0; } h = [h[0] + A | 0, h[1] + B | 0, h[2] + C | 0, h[3] + D | 0]; }
    return h.map((x) => [0, 8, 16, 24].map((k) => ((x >>> k) & 255).toString(16).padStart(2, '0')).join('')).join('');
  }
  async function lfm(method, o = {}, teken = false, post = false) {
    const q = { method, api_key: sleutel.lfmKey, ...o }; if (teken) q.api_sig = md5(Object.keys(q).sort().map((k) => k + q[k]).join('') + sleutel.lfmGeheim); q.format = 'json'; const body = new URLSearchParams(q);
    const r = await fetch(post ? URL_ : `${URL_}?${body}`, post ? { method: 'POST', body } : {}); const j = await r.json(); if (j.error) { const e = new Error(j.message); e.code = j.error; throw e; } return j;
  }
  window.LASTFM = { md5, lfm };

  /* meesturen: na de helft van het nummer of na vier minuten, zoals Last.fm dat voorschrijft */
  let nu = null, was = Date.now(), bezig = false; const rij = store.get('lfmRij', []), klaar = () => sleutel.lfmSessie && sleutel.lfmStuur;
  const als = (t) => ({ artist: t.artists[0], track: t.name, album: t.album || '', duration: Math.round(t.duration / 1000) }), leeg = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null));
  setInterval(async () => {
    const d = Math.min(Date.now() - was, 15000); was = Date.now(); if (!klaar() || !S.playing || !S.track || S.demo || S.track.episode || document.body.classList.contains('quiz-on') || !(S.track.duration > 30000)) return;
    if (nu?.id !== S.track.id || (nu.in && pos() < 6000 && nu.ms > 30000)) { nu = { id: S.track.id, t: Math.floor((Date.now() - pos()) / 1000), ms: 0, d: als(S.track) }; lfm('track.updateNowPlaying', leeg({ ...nu.d, sk: sleutel.lfmSessie }), true, true).catch(() => {}); }
    nu.ms += d; if (!nu.in && nu.ms >= Math.min(S.track.duration / 2, 240000)) { nu.in = true; rij.push({ ...nu.d, timestamp: nu.t }); store.set('lfmRij', rij.slice(-500)); } if (rij.length && !bezig) stuur();
  }, 5000);
  async function stuur() {
    bezig = true; const deel = rij.slice(0, 50), o = { sk: sleutel.lfmSessie }; deel.forEach((x, i) => Object.entries(leeg(x)).forEach(([k, v]) => { o[`${k}[${i}]`] = v; }));
    try { await lfm('track.scrobble', o, true, true); rij.splice(0, deel.length); store.set('lfmRij', rij); } catch (e) { if (e.code === 9) { bewaar({ lfmSessie: '' }); toast('Last.fm is losgekoppeld. Koppel opnieuw bij Koppelingen.', 6000); } await wacht(60000); } bezig = false;
  }

  /* oude geschiedenis: minuten per dag voor altijd, en wat ik herken komt ook als nummer in het dagboek */
  async function haalOud(zeg) {
    const pool = await SMART.pool(), pl = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/\s*[([].*$|\s+-\s+.*$/g, '').replace(/[^\p{L}\p{N}]+/gu, ''), ken = new Map(pool.map((t) => [pl(t.a[0]?.name) + '|' + pl(t.n), t])), per = {}, in_ = [], tot0 = sleutel.lfmTot || 0; let n = 0, max = tot0, blz = 1, aantal = 1;
    do {
      let j; for (let i = 0; ; i++) { try { j = await lfm('user.getRecentTracks', { user: sleutel.lfmNaam, limit: 200, page: blz, ...(tot0 ? { from: tot0 + 1 } : {}) }); break; } catch (e) { if (i > 3) throw e; await wacht(3000 * (i + 1)); } }
      const a = j.recenttracks, lijst = [a?.track || []].flat(); aantal = +a?.['@attr']?.totalPages || 1;
      lijst.forEach((x) => { const u = +x.date?.uts; if (!u) return; max = Math.max(max, u); n++; const t = ken.get(pl(x.artist?.['#text'] || x.artist?.name) + '|' + pl(x.name)), k = new Date(u * 1000).toLocaleDateString('sv'); per[k] = (per[k] || 0) + (t ? t.d : 210000) / 60000; if (t) in_.push({ played_at: new Date(u * 1000 + t.d).toISOString(), track: { id: t.i, uri: t.u, name: t.n, duration_ms: t.d, track_number: t.k, artists: t.a, album: { id: t.al.i, uri: t.al.u, name: t.al.n, images: [{ url: t.al.m, width: 300 }], release_date: String(t.al.y || ''), total_tracks: t.al.tt } } }); });
      zeg(`Bladzijde ${blz} van ${aantal}, ${n} luisterbeurten`); await wacht(260);
    } while (++blz <= aantal);
    const d = store.get('dagen', {}); for (const k in per) d[k] = Math.max(d[k] || 0, Math.round(per[k])); store.set('dagen', d); SMART.seed(in_.slice(0, 2500)); bewaar({ lfmTot: max }); return [n, in_.length];
  }

  voeg({ k: 'lastfm', naam: 'Last.fm',
    html: () => (sleutel.lfmSessie ? `<p class="by">Gekoppeld als ${esc(sleutel.lfmNaam)}.</p>${aan('stuur', 'Stuur mee wat ik draai', sleutel.lfmStuur)}<p class="note">Heb je Spotify op Last.fm zelf al gekoppeld? Laat dit dan uit, anders telt alles dubbel.</p><div class="acts">${knop('oud', sleutel.lfmTot ? 'Haal nieuwe geschiedenis op' : 'Haal mijn geschiedenis op')}${knop('los', 'Ontkoppel')}</div><p class="note" data-zeg></p>`
      : `<p class="by">Stuur mee wat je draait en zet je oude luistergeschiedenis in het dagboek.</p>${veld('lfmKey', 'API key')}${veld('lfmGeheim', 'Shared secret', '', 'password')}<p class="note">Je krijgt ze gratis op ${link('https://www.last.fm/api/account/create', 'last.fm')}. Een naam bedenken is daar genoeg.</p><div class="acts">${knop('koppel', 'Koppel', true)}</div><p class="note" data-zeg></p>`),
    aan: (k, v) => bewaar({ lfmStuur: v }),
    doe: async (k, box, teken) => {
      const zeg = (t) => { const z = box.querySelector('[data-zeg]'); if (z) z.textContent = t; };
      if (k === 'los') { bewaar({ lfmSessie: '', lfmNaam: '', lfmStuur: '', lfmTot: '' }); return teken(); }
      if (k === 'oud') { try { const [n, m] = await haalOud(zeg); teken(); zeg(n ? `${n} luisterbeurten staan in je dagboek. ${m} daarvan herkende ik als een van je hartjes.` : 'Er was niets nieuws.'); } catch { zeg('Last.fm geeft geen antwoord. Probeer het later nog eens.'); } return; }
      if (!sleutel.lfmKey || !sleutel.lfmGeheim) return zeg('Vul eerst allebei de vakjes in.');
      let t; try { t = (await lfm('auth.getToken', {}, true)).token; } catch (e) { return zeg(e.code ? 'Last.fm kent deze sleutel niet. Kijk hem nog eens na.' : 'Last.fm is niet te bereiken. Controleer je internet.'); }
      open(`https://www.last.fm/api/auth/?api_key=${encodeURIComponent(sleutel.lfmKey)}&token=${encodeURIComponent(t)}`, '_blank'); zeg('Geef in je browser toestemming. Ik wacht hier.');
      for (let i = 0; i < 60 && box.isConnected; i++) { await wacht(3000); try { const s = (await lfm('auth.getSession', { token: t }, true)).session; bewaar({ lfmSessie: s.key, lfmNaam: s.name }); teken(); return toast('Last.fm is gekoppeld'); } catch (e) { if (e.code && e.code !== 14) break; } } zeg('Ik kreeg geen toestemming. Druk nog eens op Koppel.');
    } });
})();

/* ---------- concerten ---------- */
(() => {
  if (!window.KOPPEL) return;
  const { voeg, veld, knop, link, sleutel } = KOPPEL, { esc, el } = AG, { soft, get } = LIB, plat = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/^(the|de) /, '').replace(/[^\p{L}\p{N}]+/gu, ''), UUR = 3600000, mem = store.get('concerten', {}); let laatst = 0;
  async function vraag(naam, land) {
    const op = Math.max(Date.now(), laatst + 260); laatst = op; await new Promise((r) => setTimeout(r, op - Date.now()));
    const r = await fetch(`https://app.ticketmaster.com/discovery/v2/events.json?${new URLSearchParams({ apikey: sleutel.tmKey, keyword: naam, countryCode: land, classificationName: 'music', sort: 'date,asc', size: 30 })}`); if (!r.ok) throw new Error(r.status); return (await r.json())._embedded?.events || [];
  }
  /* alleen optredens waar de artiest echt op het affiche staat, dus geen coverbands of tributes */
  async function bij(naam) {
    const k = plat(naam); if (!sleutel.tmKey || !k) return []; const c = mem[k]; if (c && Date.now() - c.t < 20 * UUR) return c.l;
    const alle = (await Promise.all(['NL', 'BE'].map((x) => vraag(naam, x)))).flat(), l = [], g = new Set(); alle.filter((e) => (e._embedded?.attractions || []).some((a) => plat(a.name) === k)).forEach((e) => { const v = e._embedded?.venues?.[0] || {}, d = e.dates?.start?.localDate, s = d + plat(v.city?.name); if (!d || g.has(s) || e.dates?.status?.code === 'cancelled') return; g.add(s); l.push({ n: naam, d, u: e.url, z: v.name || '', s: v.city?.name || '', w: e.dates?.status?.code === 'offsale' }); });
    l.sort((a, b) => a.d.localeCompare(b.d)); mem[k] = { t: Date.now(), l }; const ks = Object.keys(mem); if (ks.length > 150) ks.sort((a, b) => mem[a].t - mem[b].t).slice(0, 50).forEach((x) => delete mem[x]); store.set('concerten', mem); return l;
  }
  const dag = (d, lang) => new Date(d + 'T12:00').toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: lang ? 'long' : 'short', year: new Date(d).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }), veilig = (u) => (/^https:\/\//.test(u || '') ? esc(u) : '#');
  const rij = (c, metNaam) => `<a class="cc-r" href="${veilig(c.u)}" target="_blank" rel="noopener"><time>${dag(c.d)}</time><span><b>${esc(metNaam ? c.n : c.s)}</b><small>${esc(metNaam ? `${c.z}, ${c.s}` : c.z)}</small></span><em>${c.w ? 'Uitverkocht of nog niet in de verkoop' : 'Kaarten'}</em></a>`;
  const a0 = window.ARTIST_EXTRA; window.ARTIST_EXTRA = async (a, page) => { const r = a0?.(a, page); if (sleutel.tmKey) bij(a.name).then((l) => { if (!page.isConnected || !l.length) return; const s = el(`<section class="sec concert"><h2>Live in Nederland en België</h2><div class="cc">${l.slice(0, 8).map((c) => rij(c)).join('')}</div></section>`), na = page.querySelector('.ditis, .dt') || page.querySelector('.artpage .sec'); na ? na.after(s) : page.querySelector('.artpage')?.append(s); }).catch(() => {}); return r; };
  /* op Vandaag alleen als iemand uit je top binnen drie maanden komt */
  const h0 = SMART.home; SMART.home = async (node) => {
    const r = await h0(node); if (!sleutel.tmKey || !node?.isConnected) return r;
    (async () => { const top = (await soft(get('/me/top/artists?time_range=medium_term&limit=20')))?.items || [], l = []; for (const a of top) { if (!node.isConnected) return; l.push(...(await bij(a.name).catch(() => [])).slice(0, 1)); } const tot = new Date(Date.now() + 92 * 24 * UUR).toLocaleDateString('sv'), nu = new Date().toLocaleDateString('sv'), k = l.filter((c) => c.d >= nu && c.d <= tot).sort((x, y) => x.d.localeCompare(y.d)).slice(0, 4); if (k.length && node.isConnected && !node.querySelector('.blok-live')) node.prepend(el(`<section class="sec blok-live concert"><h2>Binnenkort live</h2><div class="cc">${k.map((c) => rij(c, true)).join('')}</div></section>`)); })().catch(() => {});
    return r;
  };
  window.CONCERT = { bij, rij };
  voeg({ k: 'live', naam: 'Concerten', html: () => `<p class="by">Bij een artiest zie je de optredens in Nederland en België. Op Vandaag alleen als iemand uit je top binnenkort komt.</p>${veld('tmKey', 'Consumer key')}<p class="note">Gratis op ${link('https://developer.ticketmaster.com/products-and-docs/apis/getting-started/', 'developer.ticketmaster.com')}. Alleen de naam van de artiest gaat naar Ticketmaster.</p><div class="acts">${knop('proef', 'Probeer het')}</div><p class="note" data-zeg></p>`,
    doe: async (k, box) => { const z = box.querySelector('[data-zeg]'); if (!sleutel.tmKey) { z.textContent = 'Vul eerst je sleutel in.'; return; } z.textContent = 'Even kijken…'; try { const l = await vraag('live', 'NL'); z.textContent = `Het werkt. Ik zie ${l.length ? 'de eerste optredens' : 'nog geen optredens'}.`; } catch { z.textContent = 'Ticketmaster geeft geen antwoord. Kijk je sleutel en je internet na.'; } } });
})();

/* ---------- je lp's uit Discogs ---------- */
(() => {
  if (!window.KOPPEL) return;
  const { voeg, veld, knop, link, sleutel } = KOPPEL, plat = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''), net = (s) => String(s || '').replace(/ \(\d+\)$/, '').replace(/\*$/, '');
  async function haal(zeg) {
    const l = store.get('fysiek', []), heb = new Set(l.map((x) => plat(x.a) + plat(x.n))); let n = 0, over = 0, blz = 1, van = 1;
    do {
      const r = await fetch(`https://api.discogs.com/users/${encodeURIComponent(sleutel.dgNaam)}/collection/folders/0/releases?${new URLSearchParams({ per_page: 100, page: blz, sort: 'added', sort_order: 'desc', ...(sleutel.dgToken ? { token: sleutel.dgToken } : {}) })}`); if (r.status === 429) { zeg('Discogs vraagt om even te wachten…'); await new Promise((k) => setTimeout(k, 20000)); continue; }
      if (r.status === 401 || r.status === 403) throw new Error('dicht'); if (r.status === 404) throw new Error('naam'); if (!r.ok) throw new Error('stuk'); const j = await r.json(); van = j.pagination?.pages || 1;
      (j.releases || []).forEach(({ basic_information: b }) => { if (!b) return; if (!(b.formats || []).some((f) => /vinyl|lp/i.test(f.name))) { over++; return; } const a = (b.artists || []).map((x) => net(x.name)).join(', '), k = plat(a) + plat(b.title); if (heb.has(k)) return; heb.add(k); l.push({ id: 'dg' + b.id, n: b.title, a, m: b.cover_image || b.thumb || '', d: 0 }); n++; }); zeg(`Bladzijde ${blz} van ${van}`); blz++;
    } while (blz <= van);
    store.set('fysiek', l); return [n, over];
  }
  window.DISCOGS = { haal };
  voeg({ k: 'discogs', naam: 'Discogs', html: () => `<p class="by">Zet je platenverzameling in een keer bij ${'<a href="#/lps">Echte lp\'s</a>'}.</p>${veld('dgNaam', 'Gebruikersnaam')}${veld('dgToken', 'Persoonlijke token', '', 'password')}<p class="note">De token maak je op ${link('https://www.discogs.com/settings/developers', 'discogs.com')}, onder Developers. Ik lees alleen, ik verander niets.</p><div class="acts">${knop('haal', 'Haal mijn platen op', true)}</div><p class="note" data-zeg></p>`,
    doe: async (k, box) => { const zeg = (t) => { const z = box.querySelector('[data-zeg]'); if (z) z.textContent = t; }; if (!sleutel.dgNaam) return zeg('Vul eerst je gebruikersnaam in.'); zeg('Even kijken…'); try { const [n, over] = await haal(zeg); zeg(`${n ? `${n} ${n === 1 ? 'plaat' : 'platen'} erbij gezet.` : 'Alles stond er al.'}${over ? ` ${over} ${over === 1 ? 'uitgave is' : 'uitgaves zijn'} geen vinyl en sloeg ik over.` : ''}`); } catch (e) { zeg({ dicht: 'Discogs laat me niet binnen. Kijk je token na.', naam: 'Die gebruikersnaam ken ik niet bij Discogs.' }[e.message] || 'Discogs geeft geen antwoord. Probeer het later nog eens.'); } } });
})();
