/* Spelletjes: raad het nummer, de band of het album. Een fragment of een hoes uit je eigen muziek, vier keuzes, tien rondes. En gewone taal voor de snelzoeker. */
'use strict';
(() => {
  if (!window.SMART) return;
  const { esc, svg, X } = AG, { IC } = LIB; const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const pickN = (l, n) => { const a = [...l]; const o = []; while (o.length < n && a.length) o.push(a.splice(Math.floor(Math.random() * a.length), 1)[0]); return o; };
  let game = 0;
  /* een eigen embleem per spel: vlak, dik en op elk formaat scherp */
  const K = '#fff6e9', I = '#19141f', plaatje = (x, y, r, k) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${I}"/><circle cx="${x}" cy="${y}" r="${r * 0.66}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.4"/><circle cx="${x}" cy="${y}" r="${r * 0.38}" fill="${k}"/><circle cx="${x}" cy="${y}" r="${r * 0.09}" fill="${I}"/>`;
  const LOGO = {
    nummer: `<path d="M37 39c1-14 11-22 24-22s23 8 23 21c0 10-6 15-13 19-7 5-10 8-10 17" fill="none" stroke="${K}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>${plaatje(61, 98, 16, '#ffd166')}`,
    band: `<g fill="${I}"><circle cx="27" cy="52" r="12"/><path d="M7 96c0-19 9-28 20-28s20 9 20 28z"/><circle cx="93" cy="52" r="12"/><path d="M73 96c0-19 9-28 20-28s20 9 20 28z"/></g><g fill="${K}" stroke="#e5484d" stroke-width="5"><circle cx="60" cy="40" r="19"/><path d="M31 104c0-28 13-41 29-41s29 13 29 41z"/></g>`,
    album: `${plaatje(76, 62, 34, '#ff7a59')}<rect x="12" y="24" width="72" height="76" rx="7" fill="${K}"/><circle cx="48" cy="62" r="17" fill="#2fb174"/><g fill="${I}"><rect x="7" y="35" width="70" height="13" rx="2" transform="rotate(-9 42 41)"/><rect x="24" y="76" width="68" height="13" rx="2" transform="rotate(7 58 82)"/></g>`,
    krillion: `<path d="M26 106V55a34 34 0 0 1 68 0v51z" fill="#f2c14e"/><path d="M36 106V56a24 24 0 0 1 48 0v50z" fill="#3a2f4a"/>${plaatje(60, 57, 18, '#ff7a59')}<g stroke="#f2c14e" stroke-width="5" stroke-linecap="round"><path d="M46 85h28M46 96h28"/></g><rect x="18" y="104" width="84" height="9" rx="4.5" fill="${K}"/>`,
    toernooi: `<path d="M36 31H20c0 19 9 28 22 28M84 31h16c0 19-9 28-22 28" fill="none" stroke="${K}" stroke-width="8" stroke-linecap="round"/><path d="M34 18h52v32a26 26 0 0 1-52 0z" fill="${K}"/><path d="M54 72h12v20H54z" fill="${K}"/><rect x="36" y="90" width="48" height="16" rx="5" fill="${I}"/>${plaatje(60, 45, 17, '#ffd166')}`,
  };
  const logo = (k) => `<svg class="slogo" viewBox="0 0 120 120" aria-hidden="true">${LOGO[k]}</svg>`;
  window.SPELLOGO = logo;
  const SOORT = {
    nummer: { titel: 'Raad het nummer', uitleg: 'Je hoort een stukje uit de muziek die je draait. Hoe heet het nummer?', kaart: 'Hoe heet dit nummer?', rec: 'quizNummer' },
    band: { titel: 'Raad de band', uitleg: 'Je hoort een stukje uit de muziek die je draait. Van wie is het?', kaart: 'Wie hoor je hier?', rec: 'quizBand' },
    album: { titel: 'Raad het album', uitleg: 'Je ziet een hoes uit je eigen platen, met de titel en de band afgeplakt. Welke plaat is het?', kaart: 'Herken je de hoes?', rec: 'quizHoes' },
  };
  const norm = (x) => x.toLowerCase().replace(/\s*[([].*?[)\]]/g, '').replace(/\s+-\s.*$/, '').trim() || x.toLowerCase(), wie = (t) => t.a[0]?.name || '', net = (x) => x.replace(/\s+-\s+(\d{4}\s+)?(remaster|live|mono|stereo|single|album).*$/i, '').replace(/\s*[([][^)\]]*remaster[^)\]]*[)\]]/gi, '');
  const uniek = (l, f) => [...new Map(l.filter((t) => f(t)).map((t) => [f(t), t])).values()];

  /* raad het album: alle lp's die je draait en bewaarde, elke plaat een keer */
  const plaat = (x) => { const s = x.replace(/\s*[([][^)\]]*(remaster|edition|version|deluxe|expanded|anniversary|disk \d|soundtrack|music for)[^)\]]*[)\]]/gi, '').replace(/\s+-\s+[^-]*(remaster|edition|version|box set|deluxe).*$/i, '').trim() || x; return s.length > 62 ? s.slice(0, 60).replace(/\s+\S*$/, '') + '…' : s; };
  const albumNaam = (t) => `${plaat(t.al.n)} - ${wie(t)}`, albumPool = (pool) => uniek([...pool.filter((t) => t.al.m && (t.al.tt || 0) >= 6), ...store.get('kiesKast', []).map((a) => ({ n: a.name, a: a.artists, al: { i: a.id, n: a.name, m: AG.img(a.images, 300) } }))].filter((t) => wie(t)), (t) => albumNaam(t).toLowerCase());
  const leer = (l) => window.HOES?.leer(l.map((t) => ({ u: t.al.m, titel: t.al.n, band: wie(t) })));
  setTimeout(() => SMART.pool().then((p) => leer(albumPool(p))).catch(() => {}), 90000);

  /* ---------- het menu ---------- */
  SMART.pages.spelletjes = async (later) => {
    const krBest = store.get('krillion2', {}).best;
    const kaarten = [
      { k: 'krillion', titel: 'Muziek-Krillion', href: '#/krillion', sub: krBest ? `Je record is ${krBest} punten` : 'Zeven rondes. Hoe onbekender je antwoord, hoe dieper je plaat door de jukebox valt.' },
      ...Object.entries(SOORT).map(([k, d]) => { const best = store.get(d.rec, 0); return { k, titel: d.titel, href: `#/raad/${k}`, sub: best ? `Je record is ${best} punten` : d.kaart }; }),
      { k: 'toernooi', titel: 'Het toernooi', href: '#/toernooi', sub: 'Zestien favorieten, steeds twee tegen elkaar. Wie wint?' },
    ];
    return `<section class="spelpagina"><h1>Spelletjes</h1><p class="by">Test wat je weet, van je eigen platen tot de diepste B-kant.</p>
      <div class="spl">${kaarten.map((c) => `<a class="sp-k" href="${c.href}"><span class="sp-h s-${c.k}">${logo(c.k)}</span><b>${esc(c.titel)}</b><span>${esc(c.sub)}</span></a>`).join('')}</div></section>`;
  };

  SMART.pages.raad = async (later, parts) => {
    const soort = SOORT[parts?.[1]] ? parts[1] : 'album', alles = (await SMART.speel()).filter((t) => t.n && wie(t)), pool = soort === 'album' ? albumPool(alles) : alles; if (soort === 'album') leer(pool);
    later(() => start(LIB.page.querySelector('.quiz'), pool, soort)); return '<section class="quiz"></section>';
  };
  function leave() { game++; body.classList.remove('quiz-on'); window.onQueue?.(); THEME.mute(false); }
  addEventListener('hashchange', () => { if (body.classList.contains('quiz-on') || !location.hash.startsWith('#/raad')) leave(); });
  /* vier keuzes, waarvan er maar een klopt */
  function keuzes(q, pool, soort) {
    if (soort === 'album') { const rest = pool.filter((t) => norm(t.al.n) !== norm(q.al.n) && t.al.m !== q.al.m), zelf = pickN(rest.filter((t) => wie(t) === wie(q)), 1), o = [q, ...zelf]; for (const t of pickN(rest.filter((t) => wie(t) !== wie(q)), rest.length)) { if (o.length === 4) break; if (!o.some((x) => wie(x) === wie(t) || norm(x.al.n) === norm(t.al.n))) o.push(t); } return pickN(o, 4); } /* een van dezelfde band maakt het spannend */
    if (soort === 'band') { const mee = new Set(q.a.map((x) => x.name.toLowerCase())); return pickN([q, ...pickN(uniek(pool, (t) => wie(t).toLowerCase()).filter((t) => !t.a.some((x) => mee.has(x.name.toLowerCase()))), 3)], 4); }
    const rest = uniek(pool, (t) => norm(t.n)).filter((t) => norm(t.n) !== norm(q.n)), zelf = pickN(rest.filter((t) => wie(t) === wie(q)), 1); /* een van dezelfde band maakt het spannend */
    return pickN([q, ...zelf, ...pickN(rest.filter((t) => !zelf.includes(t)), 3 - zelf.length)], 4);
  }
  const genoeg = (pool, soort) => soort === 'album' ? pool.filter((t) => HOES.plek(t.al.m)).length >= 8 : uniek(pool, soort === 'band' ? (t) => wie(t).toLowerCase() : (t) => norm(t.n)).length >= 8;
  function start(box, pool, soort) {
    if (box) box.classList.toggle('hq', soort === 'album');
    if (!box) return; const d = SOORT[soort], best = store.get(d.rec, 0);
    if (!genoeg(pool, soort)) { box.innerHTML = `<h1>${d.titel}</h1><p class="by">${soort === 'album' ? 'Bewaar eerst minstens acht platen. Nieuwe hoezen lees ik op de pc, dat duurt een paar minuten.' : 'Luister eerst naar minstens acht verschillende bands, dan ken ik genoeg nummers.'}</p><div class="acts"><a class="btn" href="#/spelletjes">Andere spelletjes</a></div>`; return; }
    box.innerHTML = `<i class="slogo-v s-${soort} groot">${logo(soort)}</i><h1>${d.titel}</h1><p class="by">${d.uitleg} Hoe sneller, hoe meer punten. Drie goed op rij telt anderhalf keer, vijf op rij dubbel.</p><div class="acts"><button class="btn main" id="qz">${svg(IC.play)}<span>Begin</span></button><a class="btn" href="#/spelletjes">Andere spelletjes</a></div>${best ? `<p class="note" style="margin-top:26px">Je record is ${best} punten.</p>` : ''}<div class="qz-row">${pickN(uniek(pool, (t) => t.al.i), 4).map((t) => `<img class="in" src="${esc(t.al.m)}" alt="">`).join('')}</div>`;
    $('qz').onclick = () => play(box, pool, soort);
  }
  async function play(box, pool, soort) {
    const me = ++game, d = SOORT[soort], stil = soort === 'album'; let score = 0, good = 0, reeks = 0, joker = true; const gehad = []; body.classList.add('quiz-on'); window.onQueue?.(); await THEME.mute(true);
    const lang = pool.filter((t) => t.d > 60000), qs = pickN(soort === 'band' ? pickN(uniek(pickN(lang, lang.length), (t) => wie(t).toLowerCase()), 10) : stil ? pool.filter((t) => HOES.plek(t.al.m)) : uniek(lang, (t) => norm(t.n)), 10);
    for (let r = 0; r < qs.length; r++) {
      const q = qs[r], opts = keuzes(q, pool, soort), tekst = (o) => (stil ? albumNaam(o) : soort === 'band' ? wie(o) : net(o.n)), hoes = stil ? HOES.groot(q.al.m) : ''; THEME.mute(true);
      if (stil) { const laad = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = u; setTimeout(() => ok(false), 6000); }); const er = await laad(hoes); if (me !== game) return; if (!er) { if (!navigator.onLine) { box.innerHTML = '<p class="empty">Ik kan de hoezen niet laden. Controleer je internet en begin opnieuw.</p><div class="acts"><button class="btn main" id="qz"><span>Opnieuw proberen</span></button></div>'; $('qz').onclick = () => play(box, pool, soort); leave(); return; } continue; } if (qs[r + 1]) laad(HOES.groot(qs[r + 1].al.m)); }
      box.innerHTML = `<header class="qz-top"><span>Ronde ${r + 1} van ${qs.length}${reeks > 1 ? `<em class="qz-reeks">${reeks} op rij</em>` : ''}</span>${joker ? '<button type="button" class="qz-half" title="Twee foute antwoorden weg (H)">50/50</button>' : ''}<b>${score}</b></header><div class="qz-time"><u></u></div>${stil ? `<div class="hq-h"><img src="${esc(hoes)}" alt="Hoes met afgeplakte titel">${HOES.plek(q.al.m).map(([a, b, c, e]) => `<i style="left:${a}%;top:${b}%;width:${c - a}%;height:${e - b}%"></i>`).join('')}</div>` : ''}<div class="qz-opts woord">${opts.map((o, i) => `<button data-i="${i}"><kbd>${i + 1}</kbd><span>${esc(tekst(o))}</span></button>`).join('')}</div><p class="qz-say" aria-live="polite">${stil ? 'Welke plaat is dit?' : 'Luister goed…'}</p>`;
      const half = () => { if (!joker) return; joker = false; const knoppen = [...box.querySelectorAll('.qz-opts button')]; pickN(knoppen.filter((b, i) => opts[i] !== q), 2).forEach((b) => { b.disabled = true; b.classList.add('weg'); }); box.querySelector('.qz-half')?.remove(); };
      const hk = box.querySelector('.qz-half'); if (hk) hk.onclick = half;
      let early = null; box.querySelector('.qz-opts').onclick = (e) => { const b = e.target.closest('button'); if (b) early = +b.dataset.i; }; // al gekozen voordat alles klaarstond? Dan telt dat ook
      const ok = stil || await playData({ uris: [q.u], position_ms: Math.round(q.d * (0.2 + Math.random() * 0.4)) }); if (me !== game) return; if (!ok) { box.innerHTML = '<p class="empty">Er is geen apparaat om op af te spelen. Open Spotify op je telefoon of pc en begin opnieuw.</p><div class="acts"><button class="btn main" id="qz"><span>Opnieuw proberen</span></button></div>'; $('qz').onclick = () => play(box, pool, soort); leave(); return; }
      const t0 = performance.now(), T = 15000, bar = box.querySelector('.qz-time u'); bar.style.transition = `transform ${T}ms linear`; requestAnimationFrame(() => { bar.style.transform = 'scaleX(0)'; });
      const ans = await new Promise((res) => {
        const key = (e) => { if (/^[hH]$/.test(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); half(); } else if (/^[1-4]$/.test(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); if (!box.querySelectorAll('.qz-opts button')[+e.key - 1]?.disabled) done(+e.key - 1); } }; const to = setTimeout(() => done(-1), T); const watch = setInterval(() => { if (me !== game) done(-2); }, 200);
        const done = (v) => { clearTimeout(to); clearInterval(watch); removeEventListener('keydown', key, true); res(v); };
        addEventListener('keydown', key, true); box.querySelector('.qz-opts').onclick = (e) => { const b = e.target.closest('button'); if (b) done(+b.dataset.i); }; if (early != null) done(early);
      });
      if (me !== game) return; const right = opts.indexOf(q), won = ans === right, keer = won ? (++reeks >= 5 ? 2 : reeks >= 3 ? 1.5 : 1) : (reeks = 0, 1), pts = won ? Math.round(Math.max(10, Math.round(100 * (1 - (performance.now() - t0) / T))) * keer) : 0; score += pts; good += won; gehad.push({ q, won, pts }); box.querySelector('.qz-half')?.remove();
      bar.style.transition = 'none'; box.querySelectorAll('.qz-opts button').forEach((b, i) => { b.disabled = true; b.classList.add(i === right ? 'yes' : i === ans ? 'no' : 'dim'); }); box.querySelector('.qz-top b').textContent = score;
      box.querySelector('.hq-h')?.classList.add('open'); box.querySelector('.qz-say').innerHTML = `${stil ? '' : `<img src="${esc(q.al.m)}" alt="">`}<span>${won ? `Goed, ${pts} punten${keer > 1 ? ` (${reeks} op rij)` : ''}.` : ans < 0 ? 'Te laat.' : 'Mis.'} <b>${esc(stil ? plaat(q.al.n) : net(q.n))}</b> van ${esc(q.a.map((x) => x.name).join(', '))}</span>`; await THEME.mute(false); THEME.page(q.al.m); await wait(3400); if (me !== game) return;
    }
    if (!stil) control('pause'); const best = store.get(d.rec, 0), rec = score > best; if (rec) store.set(d.rec, score); body.classList.remove('quiz-on'); window.onQueue?.();
    box.innerHTML = `<p class="hello">${good} van ${qs.length} goed</p><h1>${score} punten</h1><p class="by">${rec ? 'Een nieuw record.' : `Je record blijft ${best}.`}</p><div class="acts"><button class="btn main" id="qz">${svg(IC.play)}<span>Nog een keer</span></button><a class="btn" href="#/spelletjes">Andere spelletjes</a></div><ol class="qz-lijst">${gehad.map(({ q: t, won, pts }, i) => `<li><button type="button" data-n="${i}" class="${won ? 'yes' : 'no'}"><img src="${esc(t.al.m)}" alt=""><span><b>${esc(stil ? plaat(t.al.n) : net(t.n))}</b><small>${esc(wie(t))}</small></span><em>${won ? '+' + pts : 'mis'}</em></button></li>`).join('')}</ol>`; $('qz').onclick = () => play(box, pool, soort);
    box.querySelector('.qz-lijst').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const t = gehad[+b.dataset.n].q; playData(stil ? { context_uri: 'spotify:album:' + t.al.i } : { uris: [t.u] }); };
  }

  /* stoppen na dit nummer of deze plaat */
  const prev = window.onTrack; let armedAt = null;
  window.onTrack = (t) => { prev?.(t); const s = X.stopAfter; if (s && armedAt && t.id !== armedAt.id && (s === 'nummer' || t.album !== armedAt.album)) { X.stopAfter = null; api('PUT', '/me/player/pause').then(() => { toast('Gestopt, zoals afgesproken'); setTimeout(poll, 400); }); } };
  const arm = (w) => { if (!S.track) return toast('Er speelt niets'); X.stopAfter = w; armedAt = S.track; toast(w === 'nummer' ? 'Ik stop na dit nummer' : 'Ik stop na deze plaat'); };

  /* gewone taal */
  const COL = { rood: 0, rode: 0, oranje: 1, geel: 2, gele: 2, groen: 3, groene: 3, turquoise: 4, blauw: 5, blauwe: 5, paars: 6, paarse: 6, roze: 7, zwart: 8, zwarte: 8, wit: 9, witte: 9 };
  window.PAL_SAY = (q) => {
    const o = [], A = (title, run, icon = AG.I.moon) => o.push({ title, sub: 'Slim', icon, run }); let m;
    if ((m = q.match(/\b(stop|slaap|uit)\b.*?(\d{1,2})[:.](\d{2})/))) { const d = new Date(); d.setHours(+m[2], +m[3], 0, 0); if (d < Date.now()) d.setDate(d.getDate() + 1); const n = Math.round((d - Date.now()) / 60000); if (n < 720) A(`Stop om ${m[2]}:${m[3]}`, () => { AG.sleepIn(n); toast(`Muziek stopt om ${m[2]}:${m[3]}`); }); }
    else if ((m = q.match(/\b(stop|slaap)\b.*?(\d{1,3})/))) A(`Stop over ${m[2]} minuten`, () => { AG.sleepIn(+m[2]); toast(`Muziek stopt over ${m[2]} minuten`); });
    else if ((m = q.match(/\b(\d{1,3})\s*(m|min|minuten|minuut)\b/))) A(`Vul precies ${m[1]} minuten`, async () => { store.set('fit', +m[1]); const l = SMART.fit(await SMART.pool(), Math.max(5, Math.min(240, +m[1]))); if (l.length) SMART.play(l, `${m[1]} minuten`); }, IC.play);
    if (/\bstop\b/.test(q)) { A('Stop na dit nummer', () => arm('nummer')); A('Stop na deze plaat', () => arm('plaat')); if (X.stopAfter || X.sleepEnd) A('Toch niet stoppen', () => { X.stopAfter = null; AG.sleepIn(0); toast('Timer uit'); }); }
    for (const w of q.split(/\s+/)) if (w in COL) { A(`Mix van ${['rode', 'oranje', 'gele', 'groene', 'turquoise', 'blauwe', 'paarse', 'roze', 'zwarte', 'witte'][COL[w]]} hoezen`, () => { location.hash = '#/mix/kleur' + COL[w]; }, IC.lib); break; }
    if (/raad|spel|quiz|kril/.test(q)) A('Muziek-Krillion', () => { location.hash = '#/krillion'; }, IC.dice); if (/raad|spel|quiz/.test(q)) for (const [k, d] of Object.entries(SOORT)) A(d.titel, () => { location.hash = '#/raad/' + k; }, IC.dice); return o;
  };
})();
