/* Uiterlijk: alles wat je aan het gezicht van Afterglow kunt kiezen. Elke keuze komt als data-kenmerk op <html>, vorm.css doet de rest.
   Hier staan ook de losse sfeerdingen: seizoen, weer, gloed langs de rand, letters per genre en hoezen die meekantelen. */
'use strict';
(() => {
  if (!window.SMART) return;
  const { IC, soft, get } = LIB, { esc, svg, el, X } = AG, root = document.documentElement;
  const STANDAARD = { apparaat: 'lp', meubel: 'noten', vinyl: 'zwart', label: 'hoes', licht: 'kamer', thema: 'hoes', kleur: '#7b2cbf', album: 'decor', blad: 'geen', tekst: 100,
    uur: true, seizoen: true, rand: true, slijtage: true, kantel: true, letters: true, folie: true, groeven: true, uitloop: true, stickers: true, weer: false, plaats: '' };
  const v = { ...STANDAARD, ...store.get('vorm', {}) }, bewaar = () => store.set('vorm', v);
  if (!store.get('vormZwart')) { store.set('vormZwart', 1); if (v.vinyl === 'hoes') { v.vinyl = 'zwart'; bewaar(); } } // zwart is nu gewoon; een gekleurde plaat kies je zelf
  const rustig = () => body.classList.contains('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- kleuren: papier, of altijd jouw eigen kleur ---------- */
  function vanHex(h) { const n = parseInt(h.slice(1), 16); return rgb2hsl(n >> 16, (n >> 8) & 255, n & 255); }
  function palet(col) {
    if (v.thema === 'kleur') { const [h, s, l] = vanHex(v.kleur); return THEME.build([h, s, l, h + 34, Math.max(0.5, s), 0.66]); }
    if (v.thema !== 'papier') return null;
    const { toRgb, contrast, hex } = THEME.hulp, [h, s, , h2, s2] = col || [262, 0.32, 0.2, 28, 0.9], grijs = s < 0.12;
    const papier = toRgb(38, 0.42, 0.945), inkt = toRgb(h, grijs ? 0.08 : 0.48, 0.13); let l = 0.46, acc = toRgb(s2 > s ? h2 : h, grijs && s2 < 0.12 ? 0.08 : 0.68, l);
    while (l > 0.1 && contrast(papier, acc) < 4.8) acc = toRgb(s2 > s ? h2 : h, grijs && s2 < 0.12 ? 0.08 : 0.68, l -= 0.015);
    return { paper: hex(papier), deep: hex(toRgb(36, 0.36, 0.89)), ink: hex(inkt), accent: hex(acc), onAccent: '#ffffff', fill: hex(toRgb(h2, 0.5, 0.62)), light: true };
  }

  /* ---------- toepassen ---------- */
  const DAGDEEL = () => { const h = new Date().getHours(); return h < 6 ? 'nacht' : h < 11 ? 'ochtend' : h < 17 ? 'dag' : h < 21 ? 'avond' : 'nacht'; };
  function zet() {
    for (const k of ['apparaat', 'meubel', 'vinyl', 'label', 'licht', 'thema', 'album', 'blad']) root.dataset[k] = v[k];
    for (const k of ['rand', 'kantel', 'folie', 'stickers']) root.toggleAttribute('data-' + k, !!v[k]);
    root.dataset.uur = v.uur ? DAGDEEL() : 'uit'; root.style.setProperty('--tekst', (v.tekst / 100).toFixed(2)); root.toggleAttribute('data-tekst', v.tekst !== 100);
    seizoen(); weer();
  }
  function kies(k, w) { v[k] = w; bewaar(); zet(); if (k === 'thema' || k === 'kleur') THEME.again(); window.dispatchEvent(new CustomEvent('vorm', { detail: k })); }
  setInterval(() => { if (v.uur && root.dataset.uur !== DAGDEEL()) root.dataset.uur = DAGDEEL(); }, 60000);

  /* vinyl in de kleur van de hoes: een diepe, effen kleur. Bij 'top' alleen voor platen die je een 9 of 10 gaf. */
  async function vinylKleur() {
    const t = S.track; if (!t?.art) return; const c = await THEME.color(t.art); if (!c || S.track !== t) return; const [h, s, l, h2, s2, l2] = c, a = (x, y, z) => `hsl(${Math.round(x)} ${Math.round(y * 100)}% ${Math.round(z * 100)}%)`;
    root.style.setProperty('--v1', a(h, Math.min(0.62, s), Math.min(0.34, Math.max(0.2, l * 0.8))));
    const id = t.albumId || (X.ctx || '').match(/^spotify:album:(\w+)/)?.[1]; root.toggleAttribute('data-topplaat', (window.GRADE?.(id) || 0) >= 9);
  }
  const t0 = window.onTrack; window.onTrack = (t) => { t0?.(t); vinylKleur(); }; if (S.track) vinylKleur();

  /* ---------- seizoen en weer: een handvol vormpjes die zacht naar beneden komen ---------- */
  const lucht = el('<div id="lucht" aria-hidden="true"></div>'); $('lib').prepend(lucht);
  const seizoenNu = (d = new Date()) => { const m = d.getMonth() + 1, dag = d.getDate(); if ((m === 12 && dag === 31) || (m === 1 && dag === 1)) return 'confetti'; if (m === 12 || (m === 1 && dag <= 6)) return 'sneeuw'; if (m >= 10 && m <= 11) return 'herfst'; if (m === 4) return 'bloesem'; return ''; };
  let valt = '';
  function vul(soort) {
    if (soort === valt) return; valt = soort; lucht.className = soort; if (!soort) { lucht.innerHTML = ''; return; }
    const n = { regen: 46, sneeuw: 34, confetti: 40, blad: 14, bloesem: 18 }[soort], r = (a, b) => a + Math.random() * (b - a);
    lucht.innerHTML = Array.from({ length: n }, () => `<i style="left:${r(-4, 100).toFixed(1)}%;--d:${(soort === 'regen' ? r(0.7, 1.2) : r(9, 20)).toFixed(2)}s;--w:-${r(0, 20).toFixed(1)}s;--z:${r(0.5, 1.25).toFixed(2)};--x:${r(-70, 70).toFixed(0)}px;--h:${Math.round(r(0, 360))}"></i>`).join('');
  }
  let buiten = '';
  const seizoen = () => vul(rustig() ? '' : v.weer && (buiten === 'regen' || buiten === 'sneeuw') ? buiten : v.seizoen ? seizoenNu() : '');
  /* weer: alleen de plaatsnaam die je zelf invult gaat naar Open-Meteo */
  async function weer() {
    if (!v.weer || !v.plaats) { if (buiten) { buiten = ''; delete root.dataset.buiten; seizoen(); } return; }
    const c = store.get('weer'); let w = c && c.p === v.plaats && Date.now() - c.t < 1800000 ? c : null;
    if (!w) try {
      const g = (await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=nl&name=' + encodeURIComponent(v.plaats))).json()).results?.[0]; if (!g) return toast(`Ik ken ${v.plaats} niet. Probeer een grotere plaats in de buurt.`, 4000);
      const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&current=weather_code,is_day,temperature_2m`)).json(); w = { p: v.plaats, t: Date.now(), k: j.current.weather_code, dag: j.current.is_day, naam: g.name, gr: Math.round(j.current.temperature_2m) }; store.set('weer', w);
    } catch { return; }
    const k = w.k; buiten = (k >= 71 && k <= 77) || k === 85 || k === 86 ? 'sneeuw' : k >= 51 ? 'regen' : k <= 1 ? (w.dag ? 'zon' : 'helder') : 'wolk'; root.dataset.buiten = buiten; seizoen();
  }
  setInterval(weer, 1800000);

  /* ---------- hoezen kantelen mee met je muis ---------- */
  let kant = null; const recht = () => { if (kant) { kant.style.removeProperty('--kx'); kant.style.removeProperty('--ky'); kant.classList.remove('kantelt'); kant = null; } };
  addEventListener('pointermove', (e) => {
    if (!v.kantel || e.pointerType === 'touch' || rustig()) return; const n = e.target.closest?.('.gate .cover, #np-cover, .tip-c, .kies-uit'); if (n !== kant) recht(); if (!n) return;
    kant = n; const r = n.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; n.classList.add('kantelt'); n.style.setProperty('--kx', x.toFixed(3)); n.style.setProperty('--ky', y.toFixed(3));
  }, { passive: true }); document.addEventListener('pointerleave', recht);

  /* ---------- een andere letter per genre, alleen op de titel van een plaat ---------- */
  const LETTER = { 'Jazz en blues': 'jazz', Punk: 'punk', Elektronisch: 'elektro', Metal: 'metal', Hiphop: 'hiphop', 'Folk en singer-songwriter': 'folk', 'Klassiek en film': 'klassiek', 'Soul en funk': 'soul' };
  function letter(naam, h1) { if (!v.letters || !h1 || !naam) return; Promise.resolve(window.GENRE?.of(naam)).then((g) => { const k = LETTER[g?.[0]]; if (k && h1.isConnected) h1.dataset.letter = k; }).catch(() => {}); }

  /* ---------- de hoes als decor: groot bovenaan, kant A en B naast elkaar ---------- */
  function decor(a, page) {
    const g = page.querySelector('.gate'); if (!g || v.album !== 'decor' || g.querySelector('.kop')) return; const src = AG.img(a.images, 640); if (!src) return;
    g.classList.add('decor'); const k = el(`<div class="kop"><img src="${esc(src)}" alt=""></div>`); g.prepend(k);
    const l = g.querySelector('.liner'), s = [...l.querySelectorAll('h3.side')], t = [...l.querySelectorAll('.tracks')]; if (s.length === 2 && t.length === 2) { const d = el('<div class="twee"></div>'); s.forEach((x, i) => { const b = el('<div></div>'); b.append(x, t[i]); d.append(b); }); l.append(d); }
  }

  /* ---------- hoe vaak draaide je deze plaat? Daar komen de slijtplekken, de folie en het stof vandaan ---------- */
  const gedraaid = (id) => { let n = 0, laatst = 0; SMART.log().forEach((e) => { if (e.al?.i === id) { n++; laatst = Math.max(laatst, e.t); } }); return { n, laatst }; };
  function staat(a, page) {
    const g = page.querySelector('.gate'), doel = g?.querySelector('.kop') || g?.querySelector('.cover'); if (!doel) return; const { n } = gedraaid(a.id), hart = SMART.known().filter((t) => t.al.i === a.id), open = store.get('folieAf', {});
    const slijt = Math.min(3, Math.floor(n / 25)); if (v.slijtage && slijt) g.querySelector('.cover')?.append(el(`<span class="slijt" data-n="${slijt}" title="Al ${n} nummers van deze plaat gedraaid"></span>`));
    if (v.folie && !n && !hart.length && !open[a.id]) {
      const f = el('<button class="folie" aria-label="Haal de folie eraf"><b>Nieuw</b><span>Trek de folie eraf</span></button>'); doel.append(f);
      f.onclick = (e) => { e.stopPropagation(); f.classList.add('af'); store.set('folieAf', Object.fromEntries([...Object.entries(store.get('folieAf', {})), [a.id, 1]].slice(-600))); setTimeout(() => f.remove(), rustig() ? 0 : 900); };
    } else if (v.folie && !n && hart.length && Math.max(...hart.map((t) => t.at || 0)) < Date.now() - 180 * 86400000 && !((store.get('stofAf', {})[a.id] || 0) > Date.now() - 120 * 86400000)) stof(a, doel);
  }
  function stof(a, doel) {
    const c = el('<canvas class="stof" title="Lang niet gedraaid. Veeg het stof eraf"></canvas>'); doel.append(c); const W = c.width = 300, H = c.height = Math.round(300 * doel.offsetHeight / Math.max(1, doel.offsetWidth)), x = c.getContext('2d');
    x.fillStyle = 'rgba(214,206,194,.5)'; x.fillRect(0, 0, W, H); for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,250,240' : '150,140,128'},${Math.random() * 0.4})`; x.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random(), 1 + Math.random()); }
    x.globalCompositeOperation = 'destination-out'; let schoon = 0; const vak = new Set();
    c.onpointermove = (e) => { const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W, py = (e.clientY - r.top) / r.height * H, g = x.createRadialGradient(px, py, 4, px, py, 26); g.addColorStop(0, '#000'); g.addColorStop(1, 'transparent'); x.fillStyle = g; x.fillRect(px - 26, py - 26, 52, 52);
      vak.add(Math.floor(px / 30) + '_' + Math.floor(py / 30)); if (!schoon && vak.size > (W / 30) * (H / 30) * 0.45) { schoon = 1; c.classList.add('schoon'); store.set('stofAf', { ...store.get('stofAf', {}), [a.id]: Date.now() }); toast('Weer als nieuw. Leg hem eens op.'); setTimeout(() => c.remove(), 700); } };
  }
  const ae = window.ALBUM_EXTRA; window.ALBUM_EXTRA = (a, page) => { decor(a, page); staat(a, page); letter(a.artists?.[0]?.name, page.querySelector('.liner h1')); return ae?.(a, page); };

  /* ---------- hoezen in blokjes tot het plaatje er is ---------- */
  const blokjes = (n) => { const c = THEME.known(n.currentSrc || n.src); if (!c || n.complete) return; const f = (h, s, l) => `hsl(${h} ${s * 100}% ${l * 100}%)`, a = f(c[0], c[1], c[2]), b = f(c[3], c[4], c[5]); n.style.background = `conic-gradient(${a} 25%, ${b} 0 50%, ${a} 0 75%, ${b} 0) 0 0 / 50% 50%`; n.addEventListener('load', () => { n.style.background = ''; }, { once: true }); };
  new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) (n.tagName === 'IMG' ? [n] : n.querySelectorAll('img')).forEach(blokjes); }))).observe($('page'), { childList: true, subtree: true });

  /* ---------- de pagina Uiterlijk ---------- */
  const KEUZE = [
    ['Apparaat', 'apparaat', [['lp', 'Draaitafel'], ['cassette', 'Cassettedeck'], ['cd', 'Cd-speler'], ['jukebox', 'Jukebox']]],
    ['Behuizing', 'meubel', [['zwart', 'Zwart'], ['noten', 'Notenhout'], ['eiken', 'Eiken'], ['wit', 'Wit'], ['alu', 'Aluminium']]],
    ['Vinyl', 'vinyl', [['zwart', 'Zwart'], ['hoes', 'Kleur van de hoes'], ['top', 'Kleur bij een 9 of 10']]],
    ['Label', 'label', [['hoes', 'De hoes'], ['etiket', 'Echt etiket']]],
    ['Tafelblad', 'blad', [['geen', 'Geen'], ['hout', 'Hout'], ['vilt', 'Vilt'], ['marmer', 'Marmer'], ['kleed', 'Kleed']]],
    ['Achtergrond', 'licht', [['kamer', 'Kamerlicht'], ['groeven', 'Groeven'], ['effen', 'Effen']]],
    ['Kleuren', 'thema', [['hoes', 'Van de hoes'], ['papier', 'Papier'], ['kleur', 'Eigen kleur']]],
    ['Album', 'album', [['decor', 'Hoes als decor'], ['klap', 'Klaphoes']]],
    ['Tekst', 'tekst', [[90, 'Kleiner'], [100, 'Gewoon'], [112, 'Groter'], [125, 'Groot']]]];
  const AAN = [['uur', 'Licht dat met de dag meeloopt'], ['seizoen', 'Sneeuw, blaadjes en confetti in het seizoen'], ['rand', 'Zachte gloed langs de rand'], ['groeven', 'Groeven tussen de nummers op de plaat'], ['uitloop', 'Tik van de uitloopgroef als de plaat klaar is'], ['kantel', 'Hoezen kantelen mee'], ['letters', 'Eigen letter per genre'], ['folie', 'Folie op nieuwe platen, stof op oude'], ['slijtage', 'Slijtplekken op platen die je veel draait'], ['stickers', 'Stickers op de draaitafel']];
  const binnen = () => `<header class="top"><h1>Uiterlijk</h1><p class="by">Wat je kiest, zie je meteen.</p><div class="acts"><a class="btn" href="#/mijnkast"><span>Mijn kast in 3D</span></a></div></header><div class="vormen">
    <div>${KEUZE.map(([n, k, l]) => `<div class="tm-k"><span>${n}</span><div role="group" aria-label="${n}">${l.map(([w, t]) => `<button data-k="${k}" data-v="${w}" class="${v[k] === w ? 'on' : ''}" aria-pressed="${v[k] === w}">${t}</button>`).join('')}${k === 'thema' && v.thema === 'kleur' ? `<input type="color" id="v-kleur" value="${esc(v.kleur)}" aria-label="Jouw kleur">` : ''}</div></div>`).join('')}</div>
    <div>${AAN.map(([k, t]) => `<label class="row"><span>${t}</span><input type="checkbox" data-a="${k}" ${v[k] ? 'checked' : ''}></label>`).join('')}<label class="row"><span>Het weer buiten</span><input type="checkbox" data-a="weer" ${v.weer ? 'checked' : ''}></label>${v.weer ? `<div class="row"><span>Woonplaats</span><input id="v-plaats" class="in-lijst" value="${esc(v.plaats)}" placeholder="Bijvoorbeeld Utrecht" autocomplete="off" aria-label="Woonplaats"></div><p class="note">Alleen deze plaatsnaam gaat naar Open-Meteo, een open weerdienst.</p>` : ''}
    <div class="acts"><button class="btn" data-terug><span>Terug naar hoe het was</span></button></div></div></div>`;
  SMART.pages.uiterlijk = async (later) => {
    later(() => {
      const p = LIB.page.querySelector('.uiterlijk'), teken = () => { const d = document.activeElement?.dataset || {}, f = d.k ? `[data-k="${d.k}"][data-v="${d.v}"]` : d.a ? `[data-a="${d.a}"]` : ''; p.innerHTML = binnen(); if (f) p.querySelector(f)?.focus({ preventScroll: true }); }; teken();
      p.onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) { kies(b.dataset.k, b.dataset.k === 'tekst' ? +b.dataset.v : b.dataset.v); teken(); } if (e.target.closest('[data-terug]')) { Object.assign(v, { ...STANDAARD, meubel: 'zwart', vinyl: 'zwart', licht: 'groeven', album: 'klap', plaats: v.plaats }); AAN.forEach(([k]) => { v[k] = false; }); v.weer = false; bewaar(); zet(); THEME.again(); teken(); toast('Afterglow ziet er weer uit zoals eerst'); } };
      p.onchange = (e) => { const a = e.target.dataset.a; if (a) { kies(a, e.target.checked); if (a === 'weer') teken(); } if (e.target.id === 'v-plaats') { store.del('weer'); kies('plaats', e.target.value.trim()); } }; p.oninput = (e) => { if (e.target.id === 'v-kleur') kies('kleur', e.target.value); };
    }); return '<section class="uiterlijk"></section>';
  };
  document.querySelector('#settings h2').after(el(`<a class="btn main naar-vorm" href="#/uiterlijk"><span>Uiterlijk aanpassen</span></a>`)); document.querySelector('.naar-vorm').addEventListener('click', () => showPanel('settings', false));
  const say0 = window.PAL_SAY; window.PAL_SAY = (q) => { const o = say0(q); if (/uiterlijk|thema|kleur|hout|papier|sneeuw|letter|draaitafel|vinyl/.test(q)) o.push({ title: 'Uiterlijk aanpassen', sub: 'Pagina', icon: AG.I.view, run: () => { location.hash = '#/uiterlijk'; } }); return o; };

  window.VORM = { v, kies, palet, rustig, gedraaid, seizoenNu, zet }; zet(); THEME.again();
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', seizoen);
})();
