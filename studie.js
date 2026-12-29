/* Studeermodus: blokken van precies passende muziek met stilte ertussen. En een deelkaart van wat je luistert. */
'use strict';
(() => {
  if (!window.SMART) return;
  const { esc, svg, el, img, I } = AG, { IC } = LIB; let st = store.get('study');
  const chip = el('<button id="study" title="Sleep om te verplaatsen, klik voor de timer"><b></b><span></span></button>'); $('lib').append(chip); chip.onclick = () => { if (gesleept) { gesleept = false; return; } location.hash = '#/timer'; };
  /* de timer mag je neerzetten waar je wilt; de plek wordt onthouden als deel van het venster */
  let gesleept = false, pak = null, plek = store.get('timerPlek');
  const zet = () => { if (!plek || !chip.offsetWidth) return; chip.style.right = chip.style.bottom = 'auto'; chip.style.left = Math.max(6, plek.x * (innerWidth - chip.offsetWidth)) + 'px'; chip.style.top = Math.max(6, plek.y * (innerHeight - chip.offsetHeight)) + 'px'; };
  const deel = (v, m) => Math.max(0, Math.min(1, m > 0 ? v / m : 0));
  chip.addEventListener('pointerdown', (e) => { if (e.button) return; const r = chip.getBoundingClientRect(); gesleept = false; pak = { x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top }; chip.setPointerCapture(e.pointerId); });
  chip.addEventListener('pointermove', (e) => { if (!pak || (!gesleept && Math.hypot(e.clientX - pak.x, e.clientY - pak.y) < 6)) return; gesleept = true; chip.classList.add('vast'); plek = { x: deel(e.clientX - pak.dx, innerWidth - chip.offsetWidth), y: deel(e.clientY - pak.dy, innerHeight - chip.offsetHeight) }; zet(); });
  const los = () => { if (pak && gesleept) { store.set('timerPlek', plek); setTimeout(() => { gesleept = false; }, 50); } pak = null; chip.classList.remove('vast'); }; chip.addEventListener('pointerup', los); chip.addEventListener('pointercancel', los);
  addEventListener('resize', zet); new MutationObserver(zet).observe(chip, { attributes: true, attributeFilter: ['class'] });
  const save = () => (st ? store.set('study', st) : store.del('study')), mmss = (ms) => fmt(Math.max(0, ms));
  /* st.hold: de timer staat stil met zoveel over. st.terug: zoveel is er nog over van het blok waarin je een pauze inlaste. */
  const over = () => st.hold ?? st.end - Date.now(), MIN = 60000;
  const muziek = async (aan) => { await api('PUT', '/me/player/' + (aan ? 'play' : 'pause')).catch(() => {}); setTimeout(poll, 400); };
  function stop(msg) { st = null; save(); chip.classList.remove('on'); toon(); if (msg) toast(msg); }
  async function block() {
    const p = await SMART.pool(); if (!st) return; const l = SMART.fit(p.filter((t) => t.d < 9 * MIN), st.work); if (!l.length) return stop('Geef eerst wat nummers een hartje');
    const ok = await playData({ uris: l.map((t) => t.u) }); if (!st) return; if (!ok) return stop(); delete st.hold; delete st.terug; st.phase = 'werk'; st.end = Date.now() + st.work * MIN; st.tot = st.work * MIN; save(); toon();
  }
  const start = async (work = 25, rest = 5, n = 4) => { st = { work, rest, n, i: 1, phase: 'werk', end: Date.now() + work * MIN, tot: work * MIN }; save(); toon(); await block(); if (st) toast(`Blok 1 van ${n}: ${work} minuten. Telefoon weg, succes.`, 4500); };
  async function erbij(m) { // tijd erbij, en tijdens een blok ook genoeg muziek erbij
    if (!st) return; if (st.hold != null) st.hold += m * MIN; else st.end = Math.max(Date.now(), st.end) + m * MIN; st.tot = (st.tot || 0) + m * MIN; save(); toon(); toast(`${m} minuten erbij`);
    if (st.phase === 'werk') { const p = (await SMART.pool()).filter((t) => t.d < 9 * MIN && t.u !== S.track?.uri); for (const t of SMART.fit(p, m).slice(0, 8)) await api('POST', '/me/player/queue?uri=' + encodeURIComponent(t.u)).catch(() => {}); }
  }
  async function stil() { if (!st) return; if (st.hold != null) { st.end = Date.now() + st.hold; delete st.hold; } else st.hold = Math.max(1000, over()); save(); toon(); if (st.phase === 'werk') await muziek(st.hold == null); }
  async function pauze(m) { if (!st || st.phase === 'rust') return erbij(m); st.terug = Math.max(1000, over()); delete st.hold; st.phase = 'rust'; st.end = Date.now() + m * MIN; st.tot = m * MIN; save(); toon(); toast(`${m} minuten pauze, daarna ga je verder waar je was`, 4000); await muziek(false); }
  async function verder() { // na een pauze: de rest van je blok, of het volgende blok
    if (st.terug == null) { st.i++; return block(); }
    delete st.hold; st.phase = 'werk'; st.end = Date.now() + st.terug; st.tot = Math.max(st.terug, st.work * MIN); delete st.terug; save(); toon(); await muziek(true);
  }
  let busy = false; if (st && st.hold == null && Date.now() - st.end > MIN) stop();
  const tik = () => {
    const hier = /^#\/timer/.test(location.hash); chip.classList.toggle('on', !!st && !hier); if (!st) return; const vast = st.hold != null;
    chip.classList.toggle('rust', st.phase === 'rust'); const t = mmss(over()), w = vast ? 'staat stil' : st.phase === 'rust' ? 'pauze' : `blok ${st.i} van ${st.n}`; chip.querySelector('b').textContent = t; chip.querySelector('span').textContent = w;
    const p = LIB.page.querySelector('.timer'); if (!p) return; p.querySelector('.tm-t').textContent = t; p.querySelector('.tm-b i').style.width = Math.max(0, Math.min(100, 100 - over() / (st.tot || st.work * MIN) * 100)) + '%';
  };
  setInterval(async () => {
    tik(); if (!st || st.hold != null || over() > 0 || busy) return; busy = true;
    try {
      if (st.phase === 'werk') { await muziek(false); if (!st) return; if (st.i >= st.n) stop(`Klaar: ${st.n} blokken van ${st.work} minuten. Goed gedaan.`); else { st.phase = 'rust'; st.end = Date.now() + st.rest * MIN; st.tot = st.rest * MIN; save(); toon(); toast(`${st.rest} minuten pauze`); } }
      else await verder();
    } finally { busy = false; }
  }, 1000);
  addEventListener('hashchange', () => setTimeout(tik, 0));

  /* de timerpagina */
  let keus = store.get('timerKeus', { w: 25, r: 5, n: 4 });
  const rij = (k, naam, l, eind) => `<div class="tm-k"><span>${naam}</span><div role="group" aria-label="${naam}">${l.map((v) => `<button data-k="${k}" data-v="${v}" class="${keus[k] === v ? 'on' : ''}" aria-pressed="${keus[k] === v}">${v}</button>`).join('')}</div><em>${eind}</em></div>`;
  const binnen = () => {
    if (!st) return `<h1>Timer</h1><p class="by">Muziek uit je hartjes die precies zo lang duurt als je blok, en stilte in de pauzes.</p>${rij('w', 'Een blok duurt', [15, 25, 45, 60], 'minuten')}${rij('r', 'Pauze ertussen', [5, 10, 15], 'minuten')}${rij('n', 'Aantal blokken', [1, 2, 3, 4, 6], '')}<div class="acts"><button class="btn main" data-d="start">${svg(IC.play)}<span>Start</span></button></div>`;
    const rust = st.phase === 'rust', vast = st.hold != null; const kop = rust ? (st.terug != null ? 'Pauze, je blok staat klaar' : `Pauze, daarna blok ${st.i + 1} van ${st.n}`) : `Blok ${st.i} van ${st.n}`;
    return `<h1 class="tm-kop">${kop}${vast ? ', staat stil' : ''}</h1><p class="tm-t" role="timer">${mmss(over())}</p><div class="tm-b"><i></i></div><div class="acts"><button class="btn main" data-d="stil">${svg(vast ? IC.play : I.pause || '<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>')}<span>${vast ? 'Ga verder' : 'Zet stil'}</span></button>${rust ? '<button class="btn" data-d="over"><span>Pauze overslaan</span></button>' : ''}<button class="btn" data-d="stop"><span>Stop de timer</span></button></div>
      <div class="tm-k"><span>${rust ? 'Pauze langer' : 'Tijd erbij'}</span><div role="group" aria-label="Tijd erbij">${[1, 5, 10].map((m) => `<button data-d="erbij" data-m="${m}" aria-label="${m} minuten erbij">+${m}</button>`).join('')}</div><em>minuten</em></div>${rust ? '' : `<div class="tm-k"><span>Las een pauze in</span><div role="group" aria-label="Las een pauze in">${[5, 10, 15].map((m) => `<button data-d="pauze" data-m="${m}" aria-label="${m} minuten pauze">${m}</button>`).join('')}</div><em>minuten</em></div>`}`;
  };
  function toon() { const p = LIB.page.querySelector('.timer'); if (p) { const d = document.activeElement?.dataset, f = p.contains(document.activeElement) && d?.d ? `[data-d="${d.d}"]${d.m ? `[data-m="${d.m}"]` : ''}` : ''; p.innerHTML = binnen(); p.classList.toggle('loopt', !!st); if (f) p.querySelector(f)?.focus(); } tik(); }
  SMART.pages.timer = async (later) => {
    later(() => {
      const p = LIB.page.querySelector('.timer'); if (!p) return; tik();
      p.onclick = async (e) => {
        const b = e.target.closest('button'); if (!b) return; const { k, v, d, m } = b.dataset; if (k) { keus = { ...keus, [k]: +v }; store.set('timerKeus', keus); return toon(); }
        if (d === 'start') return start(keus.w, keus.r, keus.n); if (!st || busy) return;
        busy = true; try { if (d === 'stop') { stop('Timer gestopt'); } else if (d === 'stil') await stil(); else if (d === 'erbij') await erbij(+m); else if (d === 'pauze') await pauze(+m); else if (d === 'over') await verder(); } finally { busy = false; }
      };
    });
    return `<section class="timer ${st ? 'loopt' : ''}">${binnen()}</section>`;
  };

  /* deelkaart */
  async function card() {
    const t = S.track; if (!t?.art) return toast('Zet eerst iets op'); toast('Kaart maken…'); await document.fonts.load("700 90px 'Bricolage Grotesque'"); const col = THEME.build(await THEME.color(t.art) || [262, 0.3, 0.2, 28, 0.9, 0.6]), W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const im = await new Promise((r) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = t.art; }); x.fillStyle = col.paper; x.fillRect(0, 0, W, H);
    const cx = 700, cy = 450, R = 350; x.fillStyle = '#111'; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill(); x.strokeStyle = '#242424'; x.lineWidth = 2; for (let r = R - 8; r > 130; r -= 7) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); } if (im) x.drawImage(im, 80, 90, 720, 720);
    const F = (s, w) => { x.font = `${w} ${s}px 'Bricolage Grotesque'`; if ('fontStretch' in x) x.fontStretch = w === 700 ? 'condensed' : 'normal'; }; let s = 150; const words = t.name.split(' '); const wrap = () => { F(s, 700); const o = ['']; words.forEach((w) => { const n = (o.at(-1) + ' ' + w).trim(); if (x.measureText(n).width > W - 160 && o.at(-1)) o.push(w); else o[o.length - 1] = n; }); return o; };
    let L = wrap(); while ((L.length * s * 0.92 > 300 || L.some((l) => x.measureText(l).width > W - 160)) && s > 44) { s -= 6; L = wrap(); } x.fillStyle = col.ink; let y = 850 + s * 0.8; L.forEach((l) => { x.fillText(l, 78, y); y += s * 0.92; }); F(40, 550); x.fillStyle = col.accent; x.fillText(t.artists.join(', ').slice(0, 44), 80, y + 6); x.fillStyle = col.ink; F(34, 700); x.textAlign = 'right'; x.fillText('Afterglow', W - 80, H - 70);
    c.toBlob((b) => SHOW_IMAGE(b, `${t.name.replace(/[\\/:*?"<>|]/g, '')}.png`));
  }
  window.CARD = card;
  const say0 = window.PAL_SAY; window.PAL_SAY = (q) => {
    const o = say0(q); if (/stud|focus|pomo|leren|werk|timer|klok/.test(q)) { o.unshift({ title: 'Naar de timer', sub: 'Pagina', icon: I.moon, run: () => { location.hash = '#/timer'; } }); if (st) o.unshift({ title: 'Studeermodus stoppen', sub: 'Slim', icon: I.moon, run: () => stop('Studeermodus gestopt') }); const m = q.match(/(\d{2})/); const w = m ? Math.max(10, Math.min(90, +m[1])) : 25; o.unshift({ title: `Studeren: 4 blokken van ${w} minuten`, sub: 'Slim', icon: IC.play, run: () => start(w, w >= 45 ? 10 : 5) }); }
    if (/deel|kaart|share|story/.test(q)) o.unshift({ title: 'Maak een deelkaart van dit nummer', sub: 'Slim', icon: IC.lib, run: card }); return o;
  };
  const m0 = window.MENU_EXTRA; window.MENU_EXTRA = (t) => [...m0(t), ...(S.track?.id === t.id ? [['view', 'Maak een deelkaart', card]] : [])];
  const p0 = SMART.pages.mixen; SMART.pages.mixen = async (later, p) => { const h = await p0(later, p); later(() => { const f = LIB.page.querySelector('#say-lp'); if (!f) return; const b = el(`<button class="btn studie">${svg(IC.play)}<span>Studeren: 4 keer 25 minuten, met pauzes</span></button>`); b.onclick = () => { if (st) location.hash = '#/timer'; else start(); }; f.after(b); }); return h; };
})();
