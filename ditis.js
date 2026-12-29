/* "This Is …": de lijst die Spotify zelf van een artiest maakt, direct onder de populaire nummers.
   Spotify's server geeft zijn eigen lijsten niet aan andere apps, de Spotify-app op deze Mac wel. Lukt het allebei niet, dan maken we er zelf een van de meest beluisterde nummers. */
'use strict';
(() => {
  if (!window.SMART) return;
  const { IC, soft, get, act, trackList, playCtx, playUris } = LIB, { esc, svg, img, I } = AG;
  const nrm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), dz = (p) => fetch('/dz/' + p).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const memo = new Map(), viaApp = async (p) => { const r = await window.CLI?.run('GET', p).catch(() => null); return r ? r.json().catch(() => null) : null; };
  const zoek = (naam) => { const w = nrm('this is ' + naam); return (j) => { const l = (j?.playlists?.items || []).filter((p) => p?.id && nrm(p.name) === w), eigen = (p) => /^spotify$/i.test(p.owner?.id || '') || /^spotify$/i.test(p.owner?.display_name || ''); return l.find(eigen) || null; }; };
  async function haal(a) {
    const kies = zoek(a.name), q = '/search?' + new URLSearchParams({ q: 'This Is ' + a.name, type: 'playlist', limit: 10 }); const p = kies(await viaApp(q)) || kies(await soft(get(q))); if (!p) return null;
    const j = await viaApp(`/playlists/${p.id}/items?limit=100&offset=0`) || await soft(get(`/playlists/${p.id}/items?limit=100&offset=0`)), l = (j?.items || []).map((x) => x?.item || x?.track).filter((t) => t?.uri && t.type !== 'episode'); return { p, l };
  }
  async function zelf(a) { // geen This Is te vinden: de meest beluisterde nummers volgens Deezer
    const d = (await dz('search/artist?limit=3&q=' + encodeURIComponent(a.name)))?.data?.find((x) => nrm(x.name) === nrm(a.name)); if (!d) return null; const gezien = new Set();
    const l = ((await dz(`artist/${d.id}/top?limit=50`))?.data || []).filter((t) => t?.title && GEWOON.nummer(t.title) && !gezien.has(nrm(t.title)) && gezien.add(nrm(t.title))).map((t) => ({ dz: true, id: t.id, name: t.title, by: a.name, duur: (t.duration || 0) * 1000, img: t.album?.cover_medium || t.album?.cover_big || '' })); return l.length > 4 ? l : null;
  }
  const vlak = (titel, by, src, knoppen, lijst, n) => `<div class="di-k">${src ? `<img class="in" src="${esc(src)}" alt="">` : ''}<div><h2>${esc(titel)}</h2><p class="note">${by}</p><div class="acts">${knoppen}</div></div></div><div class="di-l">${lijst}</div>${n > 10 ? `<button class="btn di-meer"><span>Toon alle ${n}</span></button>` : ''}`;
  async function toon(a, page) {
    const box = page.querySelector('#ditis'); if (!box) return; const k = a.id || a.name; box.hidden = false; box.innerHTML = `<h2>This Is ${esc(a.name)}</h2><p class="note">Even ophalen…</p>`;
    if (!memo.has(k)) memo.set(k, haal(a).catch(() => null)); const r = await memo.get(k); if (!box.isConnected) return;
    if (r) {
      const { p, l } = r, uris = l.map((t) => t.uri), src = img(p.images, 300), speel = act(() => (uris.length ? playUris(uris, 0) : playCtx(p.uri))), schud = act(() => { const s = [...uris].sort(() => Math.random() - 0.5); return s.length ? playUris(s, 0) : playCtx(p.uri); });
      box.innerHTML = vlak(p.name, l.length ? `${l.length} nummers, samengesteld door Spotify` : 'Samengesteld door Spotify', src, `<button class="btn main" data-act="${speel}">${svg(IC.play)}<span>Speel</span></button>${l.length ? `<button class="btn" data-act="${schud}">${svg(I.shuffle)}<span>Door elkaar</span></button>` : ''}<a class="btn" href="#/playlist/${esc(p.id)}"><span>Open de lijst</span></a>`, l.length ? trackList(l, { uris }, { art: true, hideArtist: true }) : '', l.length); LIB.markLiked(60);
    } else {
      memo.delete(k); const l = await zelf(a); if (!box.isConnected) return; if (!l) { box.hidden = true; return; }
      box.innerHTML = vlak(`Het beste van ${a.name}`, `${l.length} meest beluisterde nummers. De lijst This Is kon ik nu niet bereiken.`, img(a.images, 300), `<button class="btn main" data-di="0">${svg(IC.play)}<span>Speel</span></button>`, `<div class="tracks art">${l.map((t, i) => `<div class="tr" role="button" tabindex="0" data-di="${i}"><span class="tr-n">${i + 1}</span><img class="in" src="${esc(t.img)}" alt="" loading="lazy"><span class="tr-name">${esc(t.name)}</span><span class="tr-artist"></span><span></span><span class="tr-time">${fmt(t.duur)}</span></div>`).join('')}</div>`, l.length);
      box.onclick = (e) => { const b = e.target.closest('[data-di]'); if (b) BRON.speel(l, +b.dataset.di, b); }; box.onkeydown = (e) => { if (e.key === 'Enter' && e.target.matches('.tr')) e.target.click(); };
    }
    box.classList.remove('alles'); box.querySelector('.di-meer')?.addEventListener('click', (e) => { box.classList.add('alles'); e.currentTarget.remove(); });
  }
  const a0 = window.ARTIST_EXTRA; window.ARTIST_EXTRA = (a, page) => { toon(a, page); return a0?.(a, page); };
})();
