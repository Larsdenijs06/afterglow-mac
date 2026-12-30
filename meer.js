/* Afterglow meer: cijferpagina met poster, rapportcijfers en notities in de hoes, albums bewaren,
   mixen als playlist, nummers aan playlists toevoegen, wekker en volume met het muiswiel. */
'use strict';
(() => {
  if (!window.SMART) return;
  const { get, soft, IC, act, btn, pic, trackList, fmtLong, year } = LIB; const { esc, svg, img, el, I, X } = AG; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const has = (s) => (store.get('token')?.scope || '').split(' ').includes(s);

  /* ---------- playlists maken en vullen ---------- */
  function mayEdit() {
    if (window.CLI?.has || has('playlist-modify-private') && has('playlist-modify-public')) return true;
    const b = $('rescope'); b.querySelector('span').textContent = 'Om playlists te maken heeft Afterglow één keer extra toestemming van Spotify nodig.'; b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 12000); return false;
  }
  window.MAY_EDIT = mayEdit;
  async function savePlaylist(name, uris) {
    if (!mayEdit()) return; const r = await api('POST', '/me/playlists', { name, public: false, description: 'Gemaakt met Afterglow' }); if (!r.ok) return toast('Playlist maken lukte niet. Probeer het later nog eens.');
    const p = await r.json(); for (let i = 0; i < uris.length; i += 100) { const x = await api('POST', `/playlists/${p.id}/items`, { uris: uris.slice(i, i + 100) }); if (!x.ok) return toast('De playlist staat er, maar niet alle nummers zijn toegevoegd.'); }
    toast(`Bewaard als playlist: ${name}`); location.hash = '#/playlist/' + p.id;
  }
  window.BEWAAR_LIJST = savePlaylist;
  async function addTo(t) { // kiezer: aan welke playlist?
    if (!mayEdit()) return; const [j, me] = await Promise.all([soft(get('/me/playlists?limit=50')), soft(get('/me', 3600000))]); const l = (j?.items || []).filter((p) => p && (p.owner?.id === me?.id || p.collaborative)); $('pick')?.remove();
    const p = el(`<section id="pick" class="panel xpanel on"><div class="xcard"><h2>Toevoegen aan…</h2><form class="pick-nieuw"><input name="n" placeholder="Nieuwe playlist" aria-label="Naam van een nieuwe playlist" autocomplete="off" maxlength="100"><button class="btn">Maak</button></form><div class="names">${l.map((x, i) => `<button data-i="${i}">${pic(img(x.images, 64))}<span>${esc(x.name)}</span></button>`).join('')}</div></div></section>`); document.body.append(p);
    p.querySelector('form').onsubmit = (e) => { e.preventDefault(); const n = e.target.n.value.trim(); if (!n) return e.target.n.focus(); p.remove(); savePlaylist(n, [t.uri || 'spotify:track:' + t.id]); };
    p.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') p.remove(); };
    p.onclick = async (e) => { const b = e.target.closest('[data-i]'); if (!b && e.target !== p) return; p.remove(); if (!b) return; const r = await api('POST', `/playlists/${l[b.dataset.i].id}/items`, { uris: [t.uri || 'spotify:track:' + t.id] }); toast(r.ok ? `Toegevoegd aan ${l[b.dataset.i].name}` : 'Toevoegen lukte niet'); };
  }
  window.NAAR_LIJST = addTo;
  window.MENU_EXTRA = (t) => [
    ...(SMART.known().some((x) => x.i === t.id) ? [['heart', 'Wat vond ik toen nog meer mooi?', async () => { const r = await SMART.around(t.id); if (r) SMART.play([r.t, ...r.list.filter((x) => x.i !== t.id)], 'Rond ' + new Date(r.t.at).toLocaleDateString('nl', { day: 'numeric', month: 'long', year: 'numeric' })); }]] : [])];
  const mix0 = SMART.pages.mix;
  SMART.pages.mix = async (later, parts) => { const html = await mix0(later, parts); later(() => { const r = LIB.page.querySelector('.liner .acts'), h = LIB.page.querySelector('h1')?.textContent; if (!r) return; const b = el(`<button class="btn">${svg(I.queue)}<span>Bewaar als playlist</span></button>`); b.onclick = () => savePlaylist(h, [...LIB.page.querySelectorAll('.tr')].map((x) => 'spotify:track:' + x.dataset.id)); r.append(b); }); return html; };

  /* ---------- in de hoes: bewaren, rapportcijfer, notitie ---------- */
  const notes = store.get('notes', {}); const saveNotes = () => store.set('notes', notes);
  window.ALBUM_EXTRA = async (a, page) => {
    const gate = page.querySelector('.gate'), acts = gate?.querySelector('.acts'); if (!acts) return; const uri = encodeURIComponent('spotify:album:' + a.id);
    const b = el(`<button class="btn"><span class="hart">${svg(IC.heart)}</span><span>Bewaar in de kast</span></button>`); acts.append(b); let on = false; const show = () => { b.classList.toggle('saved', on); b.lastChild.textContent = on ? 'Staat in de kast' : 'Bewaar in de kast'; };
    b.onclick = async () => { on = !on; show(); const r = await api(on ? 'PUT' : 'DELETE', '/me/library?uris=' + uri).catch(() => null); if (!r?.ok) { on = !on; show(); toast('Lukte niet, probeer het nog eens.'); } else LIB.forget('/me/albums'); };
    const n = (notes[a.id] ??= {}), box = el(`<div class="own"><p>Jouw cijfer</p><div class="grade" role="group" aria-label="Jouw cijfer">${Array.from({ length: 10 }, (_, i) => `<button data-g="${i + 1}">${i + 1}</button>`).join('')}</div><textarea rows="1" placeholder="Schrijf iets in de hoes…" aria-label="Notitie bij dit album"></textarea></div>`); gate.querySelector('.sleeve').append(box);
    const draw = () => box.querySelectorAll('[data-g]').forEach((x) => x.classList.toggle('on', +x.dataset.g === n.g)); draw(); box.querySelector('.grade').onclick = (e) => { const g = +e.target.dataset.g; if (!g) return; n.g = n.g === g ? undefined : g; draw(); saveNotes(); };
    const ta = box.querySelector('textarea'), fit = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; }; ta.value = n.t || ''; fit(); let t = 0; ta.oninput = () => { fit(); clearTimeout(t); t = setTimeout(() => { n.t = ta.value.trim() || undefined; saveNotes(); }, 400); };
    on = !!(await soft(get('/me/library/contains?uris=' + uri, 5000)))?.[0]; show();
  };
  window.GRADE = (id) => notes[id]?.g || 0;

  /* ---------- cijfers ---------- */
  let range = 'medium_term'; const RN = { short_term: 'Deze maand', medium_term: 'Dit halfjaar', long_term: 'Aller tijden' };
  SMART.pages.cijfers = async (later) => {
    const [pool, ta, tt] = await Promise.all([SMART.pool(), soft(get(`/me/top/artists?time_range=${range}&limit=20`)), soft(get(`/me/top/tracks?time_range=${range}&limit=20`))]); const A = ta?.items || [], T = tt?.items || [];
    const months = new Map(); [...pool].sort((a, b) => a.at - b.at).forEach((t) => { const d = new Date(t.at), k = d.getFullYear() * 12 + d.getMonth(); (months.get(k) || months.set(k, []).get(k)).push(t); }); const ks = [...months.keys()], cols = []; if (ks.length) for (let k = ks[0]; k <= ks.at(-1); k++) cols.push([k, months.get(k) || []]);
    const dec = {}; pool.forEach((t) => { const y = +t.al.y; if (y) { const d = Math.floor(y / 10) * 10; dec[d] = (dec[d] || 0) + 1; } }); const dm = Math.max(1, ...Object.values(dec)), top = Math.max(1, ...cols.map((c) => c[1].length));
    later(() => {
      const p = LIB.page; if (A[0]) THEME.page(img(A[0].images, 300)); LIB.markLiked(25); p.querySelector('#rg').onclick = (e) => { const r = e.target.dataset.r; if (r) { range = r; LIB.route(true); } };
      p.querySelectorAll('.hearts u').forEach(async (u) => { const c = await THEME.color(u.dataset.m); if (c) u.style.background = `hsl(${c[0]} ${c[1] < 0.12 ? 5 : Math.max(48, c[1] * 100)}% ${Math.max(30, Math.min(76, c[2] * 100))}%)`; });
      p.querySelector('#poster').onclick = () => poster(A, T, pool);
    });
    return `<section class="nums"><header class="top"><h1>Jouw muziek</h1><div class="tabs" id="rg">${Object.entries(RN).map(([k, v]) => `<button data-r="${k}" class="${k === range ? 'on' : ''}">${v}</button>`).join('')}</div>${window.DAGTABS?.('cijfers') || ''}<button class="btn" id="poster"><span>Maak een poster</span></button></header>
      <ol class="topmuur">${A.slice(0, 8).map((a, i) => `<li><a href="#/artist/${a.id}">${a.images?.length ? `<img class="in" src="${esc(img(a.images, i ? 320 : 640))}" alt="">` : ''}<i>${i + 1}</i><b>${esc(a.name)}</b></a></li>`).join('')}</ol>
      <div class="cols"><section class="sec"><h2>Nummers</h2>${trackList(T.slice(0, 12), { uris: T.map((t) => t.uri) }, { art: true })}</section><section class="sec"><h2>Uit welke tijd</h2><p class="note">Je hartjes, geteld naar het jaar van de plaat.</p><div class="dec">${Object.entries(dec).map(([d, n]) => `<a href="#/mix/jaren${d}"><b>${+d < 2000 ? `Jaren ${String(d).slice(2)}` : d}</b><u style="width:${(n / dm * 100).toFixed(1)}%"></u><span>${n}</span></a>`).join('')}</div></section></div>
      <section class="sec"><h2>Al je hartjes op een rij</h2><p class="note">Elk blokje is een nummer, in de kleur van zijn hoes. Elke kolom is een maand. Klik om te luisteren.</p><div class="hearts" style="--n:${cols.length};--t:${top}">${cols.map(([k, l]) => `<div>${l.map((t) => `<u data-m="${esc(t.al.m)}" title="${esc(t.n)}, ${esc(t.a[0]?.name)}" data-act="${act(() => playData({ context_uri: t.al.u, offset: { uri: t.u } }))}"></u>`).join('')}${k % 12 === 0 || k === ks[0] ? `<small>${Math.floor(k / 12)}</small>` : ''}</div>`).join('')}</div></section></section>`;
  };
  AG.openStats = () => { location.hash = '#/cijfers'; };

  /* afbeelding laten zien, met knoppen om te bewaren of te kopiëren */
  window.SHOW_IMAGE = (b, name) => {
    const url = URL.createObjectURL(b); $('pshow')?.remove(); const p = el(`<section id="pshow" class="panel xpanel on"><img src="${url}" alt="${esc(name)}"><div class="acts"><a class="btn main" href="${url}" download="${esc(name)}"><span>Bewaar</span></a><button class="btn" data-copy><span>Kopieer</span></button><button class="btn"><span>Sluiten</span></button></div></section>`); document.body.append(p);
    p.onclick = async (e) => { if (e.target.closest('[data-copy]')) { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); toast('Gekopieerd, plak hem waar je wilt'); } catch { toast('Kopiëren lukte niet, gebruik Bewaar'); } return; } if (e.target === p || e.target.closest('button')) { p.remove(); URL.revokeObjectURL(url); } };
  };

  /* poster van je top, als afbeelding om te bewaren of te delen */
  async function poster(A, T, pool) {
    toast('Poster maken…'); await document.fonts.load("700 80px 'Bricolage Grotesque'"); const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); const load = (u) => new Promise((r) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = u; });
    const st = getComputedStyle(document.documentElement), paper = st.getPropertyValue('--paper'), ink = st.getPropertyValue('--ink'), pop = st.getPropertyValue('--pop'); x.fillStyle = paper; x.fillRect(0, 0, W, H);
    const seen = new Set(), cov = (await Promise.all([...T.map((t) => img(t.album.images, 300)), ...pool.map((t) => t.al.m)].filter((u) => u && !seen.has(u) && seen.add(u)).slice(0, 12).map(load))).filter(Boolean); cov.forEach((i, k) => x.drawImage(i, (k % 6) * 180, Math.floor(k / 6) * 180, 180, 180));
    const F = (s, w = 700) => { x.font = `${w} ${s}px 'Bricolage Grotesque'`; if ('fontStretch' in x) x.fontStretch = w === 700 ? 'condensed' : 'normal'; }; const fit = (t, s, m) => { F(s); while (x.measureText(t).width > m && s > 24) F(s -= 2); return s; };
    x.fillStyle = ink; F(30, 500); x.fillText(`${RN[range]}, ${new Date().toLocaleDateString('nl', { month: 'long', year: 'numeric' })}`, 60, 440); let y = 470; A.slice(0, 5).forEach((a, i) => { const s = fit(a.name, 158 - i * 20, W - 120); y += s * 0.9; x.fillStyle = i ? ink : pop; x.fillText(a.name, 56, y); });
    x.fillStyle = ink; let ty = Math.max(y + 80, 1100); F(28, 600); T.slice(0, 5).forEach((t, i) => { let n = `${i + 1}  ${t.name}, ${t.artists[0].name}`; while (x.measureText(n).width > W - 330) n = n.slice(0, -2); x.fillText(n, 60, ty + i * 40); }); x.textAlign = 'right'; F(40); x.fillText('Afterglow', W - 60, H - 60);
    c.toBlob((b) => SHOW_IMAGE(b, 'Mijn muziek.png'));
  }

  /* ---------- toernooi: zestien nummers, een winnaar ---------- */
  SMART.pages.toernooi = async (later) => { later(() => cup(LIB.page.querySelector('.cup'))); return '<section class="cup"></section>'; };
  let cupRun = 0; addEventListener('hashchange', () => { cupRun++; });
  async function cup(box) {
    const lists = await Promise.all(['medium_term', 'long_term', 'short_term'].map((r) => soft(get(`/me/top/tracks?time_range=${r}&limit=50`)))); if (!box?.isConnected) return; const seen = new Set(), all = lists.flatMap((x) => x?.items || []).filter((t) => !seen.has(t.id) && seen.add(t.id));
    const last = store.get('cup'); box.innerHTML = `${window.SPELLOGO ? `<i class="slogo-v s-toernooi groot">${SPELLOGO('toernooi')}</i>` : ''}<h1>Het toernooi</h1><p class="by">Zestien van jouw meest gedraaide nummers. Steeds twee tegen elkaar, jij kiest wie door mag.</p><div class="acts"><button class="btn main" id="cs"><span>Loting</span></button></div>${last ? `<p class="note" style="margin-top:26px">Vorige winnaar: ${esc(last)}.</p>` : ''}`;
    $('cs').onclick = () => { if (all.length < 16) return toast('Daarvoor heeft Spotify nog te weinig van je gehoord'); play(all.slice(0, 60).sort(() => Math.random() - 0.5).slice(0, 16)); };
    async function play(field) {
      const me = cupRun, names = { 16: 'Achtste finale', 8: 'Kwartfinale', 4: 'Halve finale', 2: 'Finale' };
      while (field.length > 1) {
        const next = [];
        for (let i = 0; i < field.length; i += 2) {
          const pair = [field[i], field[i + 1]]; box.innerHTML = `<header class="qz-top"><span>${names[field.length]}${field.length > 2 ? `, duel ${i / 2 + 1} van ${field.length / 2}` : ''}</span></header><div class="duel">${pair.map((t, k) => `<div><button class="du" data-k="${k}"><img class="in" src="${esc(img(t.album.images, 640))}" alt=""><b>${esc(t.name)}</b><i>${esc(LIB.artists(t.artists))}</i></button><button class="btn" data-l="${k}">${svg(IC.play)}<span>Luister</span></button></div>`).join('<em>of</em>')}</div>`;
          const w = await new Promise((r) => { box.querySelector('.duel').onclick = (e) => { const l = e.target.closest('[data-l]'), k = e.target.closest('[data-k]'); if (l) { const t = pair[l.dataset.l]; playData({ uris: [t.uri], position_ms: Math.round(t.duration_ms * 0.35) }); THEME.page(img(t.album.images, 300)); } else if (k) r(pair[k.dataset.k]); }; const iv = setInterval(() => { if (me !== cupRun) { clearInterval(iv); r(null); } }, 300); }); if (!w) return; next.push(w);
        }
        field = next;
      }
      const t = field[0]; store.set('cup', `${t.name} van ${t.artists[0].name}`); THEME.page(img(t.album.images, 300)); box.innerHTML = `<div class="champ"><img class="in" src="${esc(img(t.album.images, 640))}" alt=""><div><p class="hello">De winnaar</p><h1 class="${t.name.length > 16 ? 'mid' : ''}">${esc(t.name)}</h1><p class="by">${LIB.artistLinks(t.artists)}</p><div class="acts"><button class="btn main" id="cp">${svg(IC.play)}<span>Speel de winnaar</span></button><button class="btn" id="cs"><span>Nieuwe loting</span></button></div></div></div>`;
      $('cp').onclick = () => playData({ context_uri: t.album.uri, offset: { uri: t.uri } }); $('cs').onclick = () => LIB.route(true);
    }
  }

  /* ---------- rustmodus: na een paar minuten stilte wordt het scherm een wandplaat ---------- */
  let moved = Date.now(), auto = false; const rest = () => store.get('rest', true);
  ['pointermove', 'pointerdown', 'keydown', 'wheel'].forEach((n) => addEventListener(n, () => { moved = Date.now(); if (auto) { auto = false; history.back(); } }, { passive: true }));
  setInterval(() => { if (rest() && S.playing && !auto && document.hasFocus() && body.classList.contains('lib-open') && !body.classList.contains('mini-mode') && !body.classList.contains('quiz-on') && !document.querySelector('.panel.on') && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName) && Date.now() - moved > 240000) { location.hash = '#/nu'; setTimeout(() => { auto = true; }, 600); } }, 4000);
  const sr = el(`<label class="row"><span>Rustmodus na vier minuten</span><input type="checkbox" ${rest() ? 'checked' : ''}></label>`); document.querySelector('#settings .keys').before(sr); sr.querySelector('input').onchange = (e) => store.set('rest', e.target.checked);

  const calm = () => { const c = store.get('calm', false); body.classList.toggle('calm', c); document.documentElement.classList.toggle('calm', c); }; calm();
  const sc = el(`<label class="row"><span>Minder beweging</span><input type="checkbox" ${store.get('calm', false) ? 'checked' : ''}></label>`); sr.after(sc); sc.querySelector('input').onchange = (e) => { store.set('calm', e.target.checked); calm(); };

  /* hoes groot bekijken */
  document.addEventListener('click', (e) => { const i = e.target.closest('.platter .cover img'); if (!i) return; const p = el(`<section class="panel xpanel on" id="big"><img src="${esc(i.src)}" alt=""></section>`); document.body.append(p); p.onclick = () => p.remove(); });

  /* melding van Windows bij een nieuw nummer, in de kleur van de hoes */
  const host = window.chrome?.webview, t0 = window.onTrack; let first = true;
  window.onTrack = (t) => { t0?.(t); if (!host || first) { first = false; return; } if (body.classList.contains('quiz-on')) return; THEME.color(t.art).then((c) => { if (!c || S.track?.id !== t.id || !S.playing) return; const b = THEME.build(c); host.postMessage({ t: 'now', title: t.name, artist: t.artists.join(', '), art: t.art, bg: b.paper, ink: b.ink }); }); };

  /* ---------- wekker ---------- */
  let alarm = store.get('alarm'); const setAlarm = (a) => { alarm = a; if (a) store.set('alarm', a); else store.del('alarm'); };
  setInterval(async () => {
    if (!alarm || Date.now() < alarm.t) return; const late = Date.now() - alarm.t > 600000; setAlarm(null); if (late) return; window.chrome?.webview?.postMessage({ t: 'show' });
    const v = Math.max(30, X.volume ?? 50); const l = (await SMART.mixes()).find((m) => m.key === 'vers')?.list || await SMART.pool(); await api('PUT', '/me/player/volume?volume_percent=5').catch(() => {}); await SMART.play(l, 'Goedemorgen'); for (let i = 1; i <= 12; i++) { await wait(5000); await api('PUT', '/me/player/volume?volume_percent=' + Math.round(5 + (v - 5) * i / 12)).catch(() => {}); }
  }, 5000);
  const say0 = window.PAL_SAY; window.PAL_SAY = (q) => {
    const o = say0(q); let m; if ((m = q.match(/\bwek\w*.*?(\d{1,2})(?:[:.](\d{2}))?/)) && +m[1] < 24) { const mm = m[2] || '00', d = new Date(); d.setHours(+m[1], +mm, 0, 0); if (d < Date.now()) d.setDate(d.getDate() + 1); o.unshift({ title: `Wek me om ${m[1]}:${mm}`, sub: 'Slim', icon: IC.play, run: () => { setAlarm({ t: +d }); toast(`Wekker staat op ${m[1]}:${mm}. Laat je pc aan en Afterglow open.`, 5000); } }); }
    if (alarm && /wek/.test(q)) o.push({ title: 'Wekker uitzetten', sub: 'Slim', icon: I.moon, run: () => { setAlarm(null); toast('Wekker uit'); } }); if (/toern|duel|winnaar/.test(q)) o.push({ title: 'Het toernooi', sub: 'Spel', icon: I.dice, run: () => { location.hash = '#/toernooi'; } }); if (/cijfer|poster|stat|top/.test(q)) o.push({ title: 'Jouw muziek in cijfers', sub: 'Pagina', icon: I.stats, run: () => { location.hash = '#/cijfers'; } }); return o;
  };

  /* muiswiel boven de speler: volume */
  document.getElementById('mini').addEventListener('wheel', (e) => { e.preventDefault(); const v = Math.max(0, Math.min(100, (X.volume ?? 50) + (e.deltaY < 0 ? 4 : -4))); AG.setVolume(v); store.set('vol', v / 100); }, { passive: false });
})();
