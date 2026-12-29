/* De wereld van Muziek-Krillion: een reusachtige jukebox met vijf verdiepingen, van arm naar rijk.
   Een plaat valt van het oefenhok door de diner, het theater en het penthouse tot in de diamantkluis.
   Heel zelden breekt hij ook door de bodem van de kluis: dan valt hij uit de jukebox, de ruimte in. Alles staat op een canvas. */
'use strict';
(() => {
  const TAU = Math.PI * 2, kies = (l) => l[Math.floor(Math.random() * l.length)], kl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
  const zacht = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), uitLoop = (t) => 1 - Math.pow(1 - t, 3), inLoop = (t) => t * t * t, veer = (t) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
  const zaad = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  /* per laag: de grond, de lijnen, de ader op de grens en de kleur van gruis */
  const LAAG = [
    { naam: 'Zwart', grond: '#2b2420', lijn: '#352c26', ader: '#a08f7d', buis: '#8a5a34', gruis: ['#6b4d33', '#46311f', '#94795c'] },
    { naam: 'Zilver', grond: '#3d4147', lijn: '#575d65', ader: '#d5dbe1', buis: '#c95a55', gruis: ['#eef1f4', '#aab4c0', '#b8423f'] },
    { naam: 'Goud', grond: '#6e1a26', lijn: '#8e2230', ader: '#ffd778', buis: '#e2ae42', gruis: ['#ffdf8a', '#e2b04a', '#a87a22'] },
    { naam: 'Platina', grond: '#3c4c50', lijn: '#566b6e', ader: '#e6fbf9', buis: '#a9d9d5', gruis: ['#f4ffff', '#b9dedc', '#ffe3a1'] },
    { naam: 'Diamant', grond: '#2b2146', lijn: '#40325f', ader: '#a9d8ff', buis: '#9b8cf0', gruis: ['#ffffff', '#a9d8ff', '#d9b8ff', '#9ff5e4'] },
    { naam: '', grond: '#0a0a18', lijn: '#1a1a34', ader: '#9ff0cf', buis: '#9b8cf0', gruis: ['#ffffff', '#8fe6c8', '#8fb4ff', '#e6a6d8', '#ffe2a0'] },
  ];
  const VLOER = [['#7d5a45', '#c99a6b', '#ffd98a', '#5a3d2e'], ['#4b3524', '#6b4d33', '#ffb55e', '#2f2117'], ['#9aa3ac', '#eef1f4', '#ff8a86', '#6d757d'], ['#a8751f', '#ffdf8a', '#fff1c4', '#7a5312'], ['#9fb5b8', '#f4ffff', '#ffffff', '#768b8e'], ['#5b4b8c', '#a9d8ff', '#d9b8ff', '#3b2f63']];
  const PLAAT = [
    { a: '#17161a', b: '#2b2930', glans: 'rgba(255,255,255,.20)', rand: '#3b3842', label: '#c65a45' },
    { a: '#aeb7c1', b: '#d6dce3', glans: 'rgba(255,255,255,.75)', rand: '#f3f6f9', label: '#3a4450' },
    { a: '#c08d2c', b: '#e5b850', glans: 'rgba(255,246,205,.8)', rand: '#ffe39b', label: '#4e3510' },
    { a: '#a5c9c9', b: '#d6eceb', glans: 'rgba(255,255,255,.9)', rand: '#f8ffff', label: '#21484b' },
    { a: '#8ec4f2', b: '#d2e9ff', glans: 'rgba(255,255,255,.95)', rand: '#ffffff', label: '#312a6b' },
    { a: '#12122c', b: '#2c3a6e', glans: 'rgba(200,255,236,.5)', rand: '#bff7e2', label: '#e9c46a' },
  ];

  function maak(cv) {
    const c = cv.getContext('2d'), kalm = store.get('krilKalm', false); // bewust niet de stand van Windows: dit spel draait om de beweging, uitzetten kan op het startscherm
    let W = 0, H = 0, D = 1, R = 80, LH = 460, px = 0, py = 0, smal = false, dood = false, was = performance.now(), T = 0;
    const p = { x: 0, y: 0, rot: 0, v: 1.1, soort: 0, breuk: 0, schaal: 1, zicht: 1 }; // de plaat, y in de wereld
    let cam = 0, gat = -1, schok = 0, flits = 0, flitsKleur = '#fff', druk = 0, grens = 0, haast = 0, stralen = 0, tour = null, foto = null, feest = 0, regen = 0, ruimte = false, donker = 0, warp = 0, volg = true, puls = 1;
    let gruis = [], ringen = [], banen = [], overslaan = false; const DIEP = 2.3, RUST = () => (smal ? 0.66 : 0.56), HOOG = () => -R - 26; // rusthoogte boven de bovenste vloer

    const maat = () => { const b = cv.getBoundingClientRect(); W = b.width || innerWidth; H = b.height || innerHeight; D = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(W * D); cv.height = Math.round(H * D); smal = W < 700; R = smal ? Math.min(72, H * 0.095) : Math.min(96, H * 0.165); LH = Math.max(380, H * 0.82); px = smal ? W / 2 : W * 0.755; py = smal ? H * 0.66 : H * 0.56; if (!banen.length && gat < 0) p.y = HOOG(); };
    const ro = new ResizeObserver(maat); ro.observe(cv); maat();

    /* ---------- bewegen ---------- */
    const baan = (ms, f, loop = (t) => t) => new Promise((ok) => { if (kalm || overslaan || dood) { f(1); return ok(); } banen.push({ t0: performance.now(), ms, f, loop, ok }); });
    const rust = (ms) => baan(ms, () => {});
    const spuit = (n, x, y, kleuren, kracht, o = {}) => { if (kalm) return; n = Math.round(n * (smal ? 0.7 : 1)); for (let i = 0; i < n; i++) { const h = o.omhoog ? -Math.PI / 2 + (Math.random() - 0.5) * 1.9 : Math.random() * TAU, v = kracht * (0.25 + Math.random()); gruis.push({ x: x + (Math.random() - 0.5) * (o.breed || 10), y, vx: Math.cos(h) * v, vy: Math.sin(h) * v, l: 1, af: (o.kort ? 1.9 : 0.75) * (0.7 + Math.random() * 0.7), k: kleuren[Math.floor(Math.random() * kleuren.length)], g: o.g ?? 900, m: (o.m || 5) * (0.4 + Math.random()), r: Math.random() * TAU, vr: (Math.random() - 0.5) * 14, vonk: !!o.vonk }); } if (gruis.length > 700) gruis.splice(0, gruis.length - 700); };
    const golf = (x, y, k, tot) => { if (!kalm) ringen.push({ x, y, k, tot, l: 0 }); };
    const klap = (s, f, k) => { if (kalm) return; schok = Math.max(schok, s); flits = Math.max(flits, f); flitsKleur = k; };

    /* ---------- de duik: door elke laag heen, met een hapering op elke grens ---------- */
    async function duik(doel, bijLaag) {
      overslaan = false; volg = true; puls = 0; const v0 = p.y;
      await baan(330, (t) => { p.y = v0 - 46 * t; p.v = 1.1 + t * 7; }, uitLoop); if (dood) return;
      await baan(230, (t) => { p.y = mix(v0 - 46, -R * 0.2, t); }, inLoop);
      gat = 0; klap(17, 0.35, '#fff'); spuit(80, p.x, 0, ['#7d5a45', '#c99a6b', '#5a3d2e', '#ffd98a'], 560, { omhoog: true, breed: R * 2.2, m: 9 }); golf(p.x, 0, '#fff', R * 4); bijLaag?.(0);
      for (let i = 0; i <= doel; i++) {
        const van = p.y, onder = (i + 1) * LH - R;
        if (i === 4) { await baan(900, (t) => { p.y = mix(van, (4 + RUST()) * LH, t); }, uitLoop); if (doel === 5) await eruit(bijLaag); break; }
        await baan(i ? 520 : 600, (t) => { p.y = mix(van, onder, t); }, (t) => t * t * (1.7 - 0.7 * t)); if (dood) return;
        /* op de grens: duwen, trillen, barsten. Gaat hij erdoor? */
        const duw = 330 + i * 130; grens = i + 1; schok = Math.max(schok, 5); spuit(12, p.x, p.y + R, LAAG[i].gruis, 240, { omhoog: true, breed: R, kort: true });
        await baan(duw, (t) => { druk = t; p.y = onder + t * 9; p.v = 9 + t * 9; if (Math.random() < 0.5) spuit(2, p.x + (Math.random() - 0.5) * R, p.y + R, LAAG[i + 1].gruis, 300, { omhoog: true, kort: true, vonk: true, m: 3 }); }); if (dood) return;
        if (i === doel) { const y1 = p.y; await baan(620, (t) => { druk = 1 - t; p.y = mix(y1, (i + RUST()) * LH, t); }, veer); break; }
        druk = 0; p.soort = i + 1; klap(12 + i * 3, 0.5 + i * 0.1, LAAG[i + 1].ader); spuit(60 + i * 18, p.x, onder + R, [...LAAG[i].gruis, ...LAAG[i + 1].gruis], 480 + i * 60, { breed: R * 2 }); spuit(26 + i * 10, p.x, onder + R, LAAG[i + 1].gruis, 620, { vonk: true, kort: true, m: 3 }); golf(p.x, onder + R, LAAG[i + 1].ader, R * (4 + i)); bijLaag?.(i + 1);
      }
      if (dood) return; druk = 0; grens = 0; p.soort = doel; if (doel === 5) { donker = 0; ruimte = true; p.v = 0.8; feest = 1; baan(1200, (t) => { stralen = t * 0.8; }, uitLoop); return; } p.v = 1.6; klap(9 + doel * 3, 0.3 + doel * 0.12, LAAG[doel].ader); golf(p.x, p.y, LAAG[doel].ader, R * (4 + doel)); if (doel > 1) golf(p.x, p.y, '#fff', R * (6 + doel)); spuit(20 + doel * 34, p.x, p.y, LAAG[doel].gruis, 330 + doel * 90, { g: 330, vonk: doel > 0, m: 4 + doel });
      regen = doel > 1 ? doel : 0; if (doel > 1) baan(900, (t) => { stralen = t * (doel - 1) / 3; }, uitLoop); if (doel === 4) { feest = 1; setTimeout(() => { if (!dood && feest) { spuit(90, p.x, p.y, LAAG[4].gruis, 620, { g: 200, vonk: true, m: 6 }); golf(p.x, p.y, '#d9b8ff', R * 9); } }, 420); }
    }
    /* een op de vinyljoen: eerst lijkt het een diamant. Dan gaat het licht uit en breekt hij door de bodem van de kluis, de ruimte in */
    async function eruit(bijLaag) {
      p.v = 1.6; klap(18, 0.6, LAAG[4].ader); golf(p.x, p.y, LAAG[4].ader, R * 7); spuit(120, p.x, p.y, LAAG[4].gruis, 560, { g: 330, vonk: true, m: 6 }); await rust(950); if (dood) return;
      await baan(700, (t) => { donker = t * 0.82; p.v = 1.6 * (1 - t); }); for (const k of [260, 190, 130]) { klap(8, 0, '#fff'); golf(p.x, p.y, '#ffffff', R * 3.4); await rust(k + 220); if (dood) return; }
      const van = p.y, onder = 5 * LH - R; await baan(420, (t) => { p.y = mix(van, onder, t); p.v = t * 16; }, inLoop); grens = 5; schok = Math.max(schok, 14);
      await baan(1250, (t) => { druk = t; p.y = onder + t * 10; p.v = 16 + t * 26; schok = Math.max(schok, 3 + t * 13); if (Math.random() < 0.8) spuit(3, p.x + (Math.random() - 0.5) * R * 1.4, p.y + R, LAAG[5].gruis, 420, { omhoog: true, kort: true, vonk: true, m: 4 }); }); if (dood) return;
      druk = 0; grens = 0; ruimte = true; donker = 0; p.soort = 5; klap(30, 1.5, '#ffffff'); spuit(170, p.x, onder + R, [...LAAG[4].gruis, ...LAAG[5].gruis], 820, { breed: R * 2.4, m: 7 }); golf(p.x, onder + R, '#ffffff', R * 12); golf(p.x, onder + R, LAAG[5].ader, R * 8); bijLaag?.(5);
      const y1 = p.y, eind = (5 + DIEP) * LH; await baan(2600, (t) => { p.y = mix(y1, eind, t); p.v = 42 * (1 - t) + 0.8; warp = Math.sin(Math.min(1, t * 1.02) * Math.PI); }, zacht); warp = 0; if (dood) return;
      for (let i = 0; i < 3; i++) setTimeout(() => { if (!dood && ruimte) { golf(p.x, p.y, ['#8fe6c8', '#8fb4ff', '#e6a6d8'][i], R * (6 + i * 3)); spuit(50, p.x, p.y, LAAG[5].gruis, 420 + i * 120, { g: 0, vonk: true, m: 5 }); } }, i * 260);
    }
    /* mis: de plaat valt op de vloer en breekt in tweeen */
    async function breek() {
      overslaan = false; puls = 0; const v0 = p.y; await baan(260, (t) => { p.y = v0 - 34 * t; p.v = 1.1 - 2 * t; }, uitLoop); await baan(300, (t) => { p.y = mix(v0 - 34, -R, t); }, inLoop); if (dood) return;
      klap(13, 0.15, '#fff'); spuit(46, p.x, -4, ['#17161a', '#3b3842', '#c99a6b'], 420, { omhoog: true, breed: R * 1.6, m: 8 }); p.v = 0; await baan(560, (t) => { p.breuk = t; }, veer);
    }
    /* terug omhoog door de gaten, met een verse zwarte plaat */
    async function terug() {
      overslaan = false; feest = regen = 0; donker = warp = 0; const y0 = p.y, s0 = stralen; if (p.breuk) await baan(240, (t) => { p.zicht = 1 - t; });
      if (y0 > 0) { p.v = -14; await baan(Math.min(1150, 520 + y0 * 0.22), (t) => { p.y = mix(y0, HOOG(), t); stralen = s0 * (1 - t * 4 > 0 ? 1 - t * 4 : 0); p.soort = Math.min(p.soort, Math.max(0, Math.floor(p.y / LH))); if (p.y < 4.4 * LH) ruimte = false; if (Math.random() < 0.4 && p.y > 0) spuit(1, p.x, p.y + R, LAAG[kl(Math.floor(p.y / LH), 0, 5)].gruis, 120, { kort: true, m: 3 }); }, zacht); }
      Object.assign(p, { breuk: 0, soort: 0, v: 1.1, y: HOOG(), zicht: 1 }); stralen = 0; ruimte = false; gat = -1; foto = null; puls = 1; spuit(18, p.x, 0, ['#c99a6b', '#ffd98a'], 260, { omhoog: true, breed: R * 2 });
    }
    /* einde: langzaam door alle lagen zweven */
    function rondleiding(diep) { volg = false; puls = 0; const van = cam; tour = { t: 0, van, naar: (diep === 5 ? 5 + DIEP : kl(diep, 0, 4) + 0.5) * LH - py }; ruimte = diep === 5; donker = warp = 0; p.zicht = 0; stralen = 0; feest = regen = 0; }
    function nieuw() { tour = null; ruimte = false; donker = warp = 0; volg = true; Object.assign(p, { y: HOOG(), soort: 0, breuk: 0, zicht: 1, v: 1.1 }); gat = -1; puls = 1; foto = null; stralen = 0; feest = regen = 0; }
    const vier = () => { for (let i = 0; i < 4; i++) setTimeout(() => { if (dood) return; const x = W * (0.15 + Math.random() * 0.7), y = cam + H * (0.2 + Math.random() * 0.4); spuit(60, x, y, [...LAAG[2].gruis, ...LAAG[4].gruis], 420, { g: 420, vonk: true, m: 5 }); golf(x, y, '#ffdf8a', 180); }, i * 330); };

    /* ---------- tekenen: de dingen in de grond ---------- */
    const DING = {
      cassette(s, k) { c.strokeStyle = k; c.lineWidth = 2.5; c.beginPath(); c.roundRect(-s, -s * 0.63, s * 2, s * 1.26, 5); c.stroke(); c.beginPath(); c.roundRect(-s * 0.6, -s * 0.24, s * 1.2, s * 0.46, s * 0.2); c.stroke(); for (const d of [-0.36, 0.36]) { c.beginPath(); c.arc(s * d, 0, s * 0.1, 0, TAU); c.stroke(); } },
      schijf(s, k) { c.strokeStyle = k; c.lineWidth = 2.5; for (const d of [1, 0.72, 0.3]) { c.beginPath(); c.arc(0, 0, s * d, 0, TAU); c.stroke(); } },
      scherf(s, k) { c.fillStyle = '#131216'; c.strokeStyle = k; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, s * 1.3, -0.5, 0.75); c.closePath(); c.fill(); for (const d of [0.6, 0.8, 1, 1.2]) { c.beginPath(); c.arc(0, 0, s * d, -0.47, 0.72); c.stroke(); } },
      noot(s, k) { c.fillStyle = k; c.beginPath(); c.ellipse(-s * 0.5, s * 0.62, s * 0.3, s * 0.22, -0.4, 0, TAU); c.ellipse(s * 0.5, s * 0.44, s * 0.3, s * 0.22, -0.4, 0, TAU); c.fill(); c.strokeStyle = k; c.lineWidth = 3; c.beginPath(); c.moveTo(-s * 0.24, s * 0.56); c.lineTo(-s * 0.24, -s * 0.6); c.lineTo(s * 0.76, -s * 0.8); c.lineTo(s * 0.76, s * 0.4); c.stroke(); },
      mic(s, k) { c.strokeStyle = k; c.fillStyle = k; c.lineWidth = 2.5; c.beginPath(); c.arc(0, -s * 0.55, s * 0.4, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(-s * 0.36, -s * 0.5); c.lineTo(s * 0.36, -s * 0.5); c.stroke(); c.beginPath(); c.moveTo(-s * 0.27, -s * 0.2); c.lineTo(s * 0.27, -s * 0.2); c.lineTo(s * 0.13, s); c.lineTo(-s * 0.13, s); c.closePath(); c.fill(); },
      koptelefoon(s, k) { c.strokeStyle = k; c.fillStyle = k; c.lineWidth = 3.5; c.beginPath(); c.arc(0, 0, s * 0.8, Math.PI, 0); c.stroke(); for (const d of [-1, 1]) { c.beginPath(); c.roundRect(d * s * 0.8 - s * 0.2, -s * 0.05, s * 0.4, s * 0.72, 5); c.fill(); } },
    };
    /* ---------- tekenen: de jukebox, met vijf verdiepingen van arm naar rijk ---------- */
    const vlak = (x, y, w, h, k, r = 0) => { c.fillStyle = k; c.beginPath(); r ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fill(); }, rond = (x, y, r, k) => { c.fillStyle = k; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }, streep = (k, d, ...p2) => { c.strokeStyle = k; c.lineWidth = d; c.beginPath(); p2.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); };
    const gloed = (x, y, r, k, a) => { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, k); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); };
    const ruit = (x, y, r, k, n = 0) => { c.fillStyle = k; c.beginPath(); c.moveTo(x - r, y - r * 0.25); c.lineTo(x - r * 0.55, y - r * 0.8); c.lineTo(x + r * 0.55, y - r * 0.8); c.lineTo(x + r, y - r * 0.25); c.lineTo(x, y + r); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.moveTo(x - r * 0.35, y - r * 0.25); c.lineTo(x, y - r * 0.8); c.lineTo(x + r * 0.35, y - r * 0.25); c.lineTo(x, y + r); c.closePath(); c.fill(); if (Math.sin(T * 2.3 + n * 4) > 0.75) ster(x - r * 0.5, y - r * 0.6, r * 0.55, '#fff'); };
    const MEUBEL = {
      /* oefenhok */
      krat: (x, y) => { vlak(x - 38, y - 50, 76, 50, '#6b4d33'); for (let i = 0; i < 3; i++) vlak(x - 38, y - 48 + i * 17, 76, 3, '#46311f'); vlak(x - 28, y - 82, 56, 32, '#4d3b30', 5); rond(x - 12, y - 66, 9, '#2b201a'); vlak(x + 4, y - 76, 17, 6, '#c9a467', 2); vlak(x + 4, y - 64, 17, 3, '#2b201a'); streep('#8d7a66', 2, [x + 20, y - 82], [x + 36, y - 112]); },
      emmer: (x, y) => { const f = (T * 0.8) % 1; c.globalAlpha = 0.8; vlak(x - 1.5, y - 210 + f * f * 180, 3, 9, '#a9b7bd', 2); c.globalAlpha = 1; c.fillStyle = '#77736d'; c.beginPath(); c.moveTo(x - 20, y - 32); c.lineTo(x + 20, y - 32); c.lineTo(x + 14, y); c.lineTo(x - 14, y); c.closePath(); c.fill(); vlak(x - 21, y - 35, 42, 5, '#99958d', 2); },
      gitaar: (x, y) => { c.save(); c.translate(x, y - 34); c.rotate(-0.24); vlak(-4, -112, 8, 90, '#3f2b1d'); vlak(-8, -126, 16, 18, '#2d1e14', 3); rond(0, 8, 25, '#94602f'); rond(0, -22, 18, '#94602f'); rond(0, -8, 8, '#2d1e14'); streep('#cbb799', 1, [0, -112], [0, 18]); c.restore(); },
      muis: (x, y) => { const s = Math.sin(T * 0.5) * 60, r = Math.cos(T * 0.5) > 0 ? 1 : -1; c.save(); c.translate(x + s, y - 6); c.scale(r, 1); c.fillStyle = '#8b8078'; c.beginPath(); c.ellipse(0, 0, 11, 6, 0, 0, TAU); c.fill(); rond(9, -5, 4, '#8b8078'); streep('#8b8078', 2, [-10, 0], [-22, -5 + Math.sin(T * 9) * 3]); c.restore(); },
      /* diner */
      kruk: (x, y) => { vlak(x - 3, y - 58, 6, 56, '#c4cad0'); vlak(x - 19, y - 5, 38, 5, '#c4cad0', 3); vlak(x - 22, y - 72, 44, 15, '#b8423f', 7); vlak(x - 22, y - 60, 44, 4, '#e6eaee', 2); },
      toog: (x, y) => { vlak(x - 82, y - 84, 164, 84, '#a73c3b', 6); for (let i = 0; i < 4; i++) vlak(x - 82, y - 66 + i * 16, 164, 4, '#d9dee3'); vlak(x - 90, y - 94, 180, 13, '#eef1f4', 6); vlak(x + 22, y - 124, 17, 30, '#f2d9d4', 3); streep('#fff', 2.5, [x + 30, y - 122], [x + 37, y - 140]); vlak(x - 50, y - 116, 40, 22, '#c4cad0', 5); },
      neon: (x, y) => { const a = Math.sin(T * 11) > -0.93 ? 1 : 0.3; gloed(x, y - 225, 100, '#ff5a6e', 0.35 * a); c.globalAlpha = a; c.save(); c.translate(x, y - 225); c.scale(1.7, 1.7); DING.noot(17, '#ff9aa6'); c.restore(); c.globalAlpha = 1; },
      /* theater */
      zuil: (x, y) => { vlak(x - 17, y - LH + 24, 34, LH - 24, '#b98426'); for (const d of [-9, 0, 9]) vlak(x + d - 1.5, y - LH + 60, 3, LH - 90, '#e8bd55'); vlak(x - 26, y - 22, 52, 22, '#e2ae42'); vlak(x - 26, y - LH + 24, 52, 24, '#e2ae42'); },
      stoelen: (x, y) => { for (let i = -2; i <= 2; i++) { vlak(x + i * 38 - 16, y - 58, 32, 44, '#8e2230', 9); vlak(x + i * 38 - 18, y - 27, 36, 17, '#ab2f3e', 6); vlak(x + i * 38 - 16, y - 60, 32, 4, '#e2ae42', 2); vlak(x + i * 38 - 2, y - 12, 4, 12, '#b98426'); } },
      trofee: (x, y) => { vlak(x - 24, y - 40, 48, 40, '#6e1a26'); vlak(x - 28, y - 45, 56, 7, '#e2ae42'); vlak(x - 12, y - 53, 24, 8, '#c7932f'); vlak(x - 3, y - 68, 6, 16, '#c7932f'); c.fillStyle = '#f0c55c'; c.beginPath(); c.moveTo(x - 21, y - 108); c.lineTo(x + 21, y - 108); c.quadraticCurveTo(x + 18, y - 68, x, y - 66); c.quadraticCurveTo(x - 18, y - 68, x - 21, y - 108); c.fill(); c.strokeStyle = '#f0c55c'; c.lineWidth = 4; for (const d of [-1, 1]) { c.beginPath(); c.arc(x + d * 22, y - 93, 10, 0, TAU); c.stroke(); } if (Math.sin(T * 2) > 0.5) ster(x - 9, y - 97, 11, '#fff'); },
      /* penthouse */
      vleugel: (x, y) => { vlak(x - 74, y - 12, 5, 12, '#11161a'); c.fillStyle = '#161c21'; c.beginPath(); c.moveTo(x - 88, y - 66); c.lineTo(x + 84, y - 66); c.quadraticCurveTo(x + 94, y - 40, x + 62, y - 40); c.lineTo(x - 88, y - 40); c.closePath(); c.fill(); for (const d of [-74, 0, 62]) vlak(x + d, y - 42, 6, 42, '#161c21'); c.beginPath(); c.moveTo(x - 32, y - 66); c.lineTo(x + 78, y - 130); c.lineTo(x + 84, y - 66); c.closePath(); c.fill(); vlak(x - 88, y - 60, 36, 6, '#f6ffff'); for (let i = 0; i < 6; i++) vlak(x - 85 + i * 6, y - 60, 2, 4, '#161c21'); },
      champagne: (x, y) => { vlak(x - 48, y - 52, 96, 5, '#f0fafa', 3); vlak(x - 3, y - 50, 6, 50, '#9fb5b8'); vlak(x - 22, y - 4, 44, 4, '#9fb5b8', 2); const glas = (a, b) => { c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(a - 10, b - 23); c.lineTo(a + 10, b - 23); c.lineTo(a, b - 8); c.closePath(); c.fill(); c.fillStyle = '#ffe3a1'; c.beginPath(); c.moveTo(a - 7, b - 19); c.lineTo(a + 7, b - 19); c.lineTo(a, b - 9); c.closePath(); c.fill(); streep('#dff0f0', 2, [a, b - 9], [a, b]); vlak(a - 6, b - 2, 12, 2, '#dff0f0'); }; for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) glas(x + (i - (2 - r) / 2) * 23, y - 53 - r * 24); for (let i = 0; i < 6; i++) { const f = (T * 0.5 + i / 6) % 1; c.globalAlpha = 1 - f; rond(x + Math.sin(i * 7 + T) * 22, y - 125 - f * 60, 2, '#fff1c9'); } c.globalAlpha = 1; },
      raam: (x, y) => { vlak(x - 82, y - 270, 164, 150, '#1b2540', 4); for (let i = 0; i < 8; i++) { const h = 30 + zaad(i + 3) * 74; vlak(x - 80 + i * 20, y - 120 - h, 19, h, '#0e1526'); for (let j = 0; j < 4; j++) if (zaad(i * 5 + j) > 0.45) vlak(x - 76 + i * 20 + (j % 2) * 8, y - 112 - h + Math.floor(j / 2) * 14, 4, 6, '#ffd98a'); } c.strokeStyle = '#e3f2f1'; c.lineWidth = 5; c.strokeRect(x - 82, y - 270, 164, 150); streep('#e3f2f1', 3, [x, y - 270], [x, y - 120]); },
      /* kluis */
      kluisdeur: (x, y) => { const m = y - LH * 0.42, r = Math.min(105, LH * 0.25); rond(x, m, r + 13, '#4b3d78'); rond(x, m, r, '#8d86b8'); rond(x, m, r * 0.8, '#6c639c'); for (let i = 0; i < 12; i++) { const h = i / 12 * TAU; rond(x + Math.cos(h) * r * 0.9, m + Math.sin(h) * r * 0.9, 5, '#d9d5f3'); } c.save(); c.translate(x, m); c.rotate(T * 0.35); for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); vlak(-4, 0, 8, r * 0.52, '#e7e4fa', 4); rond(0, r * 0.52, 9, '#e7e4fa'); } rond(0, 0, 17, '#b9b2de'); c.restore(); },
      schat: (x, y) => { for (let r = 0; r < 5; r++) for (let i = 0; i < 9 - r * 2; i++) { const a = x + (i - (8 - r * 2) / 2) * 19, b = y - 6 - r * 11; c.fillStyle = (i + r) % 2 ? '#e2ae42' : '#f6cf6b'; c.beginPath(); c.ellipse(a, b, 13, 7, 0, 0, TAU); c.fill(); c.strokeStyle = '#a87a22'; c.lineWidth = 1.2; c.stroke(); } [[-58, 24, 15], [-22, 46, 17], [16, 60, 21], [50, 34, 16], [80, 12, 13]].forEach(([a, b, r], i) => ruit(x + a, y - b, r, ['#a9d8ff', '#d9b8ff', '#9ff5e4', '#ffffff', '#a9d8ff'][i], i)); },
      grootruit: (x, y) => { gloed(x, y - 92, 110, '#a9d8ff', 0.5); vlak(x - 26, y - 36, 52, 36, '#4b3d78'); vlak(x - 31, y - 41, 62, 7, '#b9b2de', 2); ruit(x, y - 88 + Math.sin(T * 1.5) * 5, 33, '#a9d8ff', 7); },
    };
    const INRICHTING = [[['krat', 0.13], ['muis', 0.3], ['gitaar', 0.42], ['emmer', 0.93]], [['neon', 0.42], ['toog', 0.16], ['kruk', 0.33], ['kruk', 0.4], ['kruk', 0.47], ['kruk', 0.95]], [['zuil', 0.04], ['zuil', 0.52], ['stoelen', 0.2], ['trofee', 0.42], ['zuil', 0.97]], [['raam', 0.17], ['raam', 0.42], ['vleugel', 0.18], ['champagne', 0.42], ['champagne', 0.95]], [['kluisdeur', 0.23], ['schat', 0.14], ['grootruit', 0.42], ['schat', 0.95]]];
    const INSMAL = [[['krat', 0.16], ['gitaar', 0.88]], [['kruk', 0.12], ['kruk', 0.88]], [['zuil', 0.05], ['zuil', 0.95]], [['champagne', 0.14], ['champagne', 0.86]], [['schat', 0.08], ['schat', 0.92]]];

    function kap() { // de koepel van de jukebox, waar de plaat klaarhangt
      if (cam > 30) return; const y0 = -cam; vlak(-20, -20, W + 40, y0 + 22, '#2a1820'); c.save(); c.beginPath(); c.rect(-20, -20, W + 40, y0 + 20); c.clip();
      const mx = p.x, my = y0, straal = Math.max(R * 1.5, ((smal ? W * 0.5 : W * 0.262) - 14) / 1.24), kl2 = haast ? ['#ff5d49', '#ff8a4a', '#ff5d49', '#ffb05e'] : ['#e0605c', '#e9a24a', '#6fb39a', '#7d6fc9'];
      c.fillStyle = '#3a222b'; c.beginPath(); c.arc(mx, my, straal * 0.72, Math.PI, 0); c.fill();
      for (let i = 0; i < 4; i++) { const r = straal * (0.78 + i * 0.145), a = 0.6 + 0.4 * Math.sin(T * (2 + haast * 6) - i * 1.1); c.lineCap = 'round'; c.strokeStyle = kl2[i]; c.globalAlpha = 0.16 * a; c.lineWidth = 24; c.beginPath(); c.arc(mx, my, r, Math.PI, 0); c.stroke(); c.globalAlpha = 0.45 + 0.55 * a; c.lineWidth = 11; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2.5; c.stroke(); /* bubbels in de buis */ c.globalAlpha = 0.8; for (let b = 0; b < 9; b++) { const f = (T * (0.045 + haast * 0.09) + b / 9 + i * 0.07) % 1, h = Math.PI + (b % 2 ? f : 1 - f) * Math.PI; rond(mx + Math.cos(h) * r, my + Math.sin(h) * r, 2.6, '#fff'); } } c.globalAlpha = 1; c.lineCap = 'butt';
      if (puls && p.y < 0) for (let i = 0; i < 3; i++) { const f = (T * 0.55 + i / 3) % 1; c.globalAlpha = (1 - f) * 0.35; c.strokeStyle = haast ? '#ff8a6a' : '#ffd9a8'; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y - cam, R * (1.08 + f * 0.9), 0, TAU); c.stroke(); } c.globalAlpha = 1;
      /* zwevende noten */
      for (let i = 0; i < 7; i++) { const f = (T * 0.08 + zaad(i)) % 1; c.save(); c.globalAlpha = Math.sin(f * Math.PI) * 0.5; c.translate(zaad(i + 5) * W, y0 - f * H * 0.95); c.rotate(Math.sin(T + i) * 0.3); DING.noot(11 + zaad(i + 9) * 8, kl2[i % 4]); c.restore(); } c.restore();
    }
    function muur(i, y1) { // achterwand per verdieping, y1 is het plafond op het scherm
      const L = LAAG[i], h = LH; vlak(-20, y1, W + 40, h + 2, L.grond);
      if (i === 0) { for (let x = -10, k = 0; x < W + 30; k++) { const w = 36 + zaad(k) * 26; vlak(x, y1, 3, h, '#1b1613'); if (zaad(k + 7) > 0.6) vlak(x + 6, y1 + zaad(k + 3) * h * 0.7, w - 10, h * 0.14, L.lijn, 2); if (zaad(k + 11) > 0.7) rond(x + w / 2, y1 + h * zaad(k + 13), 4, '#1b1613'); x += w; } c.strokeStyle = 'rgba(230,225,215,.28)'; c.lineWidth = 1.2; for (let s = 1; s < 5; s++) { c.beginPath(); c.arc(0, y1 + 24, s * 20, 0, Math.PI / 2); c.stroke(); } for (let s = 0; s < 4; s++) streep('rgba(230,225,215,.28)', 1.2, [0, y1 + 24], [Math.cos(s * 0.5) * 90, y1 + 24 + Math.sin(s * 0.5) * 90]); }
      if (i === 1) { const b = 30, t0 = y1 + h - b * 4; for (let r = 0; r < 4; r++) for (let k = 0; k < W / b + 1; k++) if ((r + k) % 2) vlak(k * b - 10, t0 + r * b, b, b, '#23262b'); vlak(-20, t0 - 9, W + 40, 9, '#d5dbe1'); vlak(-20, t0 - 17, W + 40, 4, '#b8423f'); for (let k = 0; k < 3; k++) vlak(-20, y1 + 46 + k * 12, W + 40, 4, L.lijn); }
      if (i === 2) { const b = 44; for (let k = 0; k < W / b + 1; k++) { vlak(k * b - 10, y1, b, h, k % 2 ? '#6e1a26' : '#7f2230'); vlak(k * b - 10, y1, 9, h, 'rgba(0,0,0,.2)'); } for (let k = 0; k < W / 110 + 1; k++) { c.fillStyle = '#96293a'; c.beginPath(); c.arc(k * 110 + 30, y1 + 24, 62, 0, Math.PI); c.fill(); c.strokeStyle = '#e2ae42'; c.lineWidth = 6; c.stroke(); } }
      if (i === 3) { const b = 150; for (let k = 0; k < W / b + 1; k++) { c.strokeStyle = L.lijn; c.lineWidth = 3; c.strokeRect(k * b + 8, y1 + 52, b - 20, h - 110); streep('rgba(230,250,248,.13)', 2, [k * b + 20, y1 + 120 + zaad(k) * 90], [k * b + 60, y1 + 170 + zaad(k + 1) * 90], [k * b + 76, y1 + 250 + zaad(k + 2) * 90], [k * b + 128, y1 + 300]); } vlak(-20, y1 + h - 44, W + 40, 5, '#e3f2f1'); }
      if (i === 4) { const b = 62; for (let r = 0; r < h / b; r++) for (let k = 0; k < W / b + 1; k++) { const x = k * b + 3 - 10, y = y1 + 28 + r * b; if (y > y1 + h - 30) continue; c.strokeStyle = L.lijn; c.lineWidth = 2.5; c.strokeRect(x, y, b - 7, b - 7); rond(x + b - 19, y + b / 2 - 3, 3.5, '#7d6fb5'); if (Math.sin(T * 1.8 + r * 3.1 + k * 5.3) > 0.94) ster(x + 14, y + 14, 8, '#fff'); } }
    }
    function lamp(i, x, y) { // licht aan het plafond
      if (i === 0) { const h = Math.sin(T * 1.3) * 0.16, a = Math.sin(T * 17) > -0.96 ? 1 : 0.35; c.save(); c.translate(x, y); c.rotate(h); vlak(-1, 0, 2, 74, '#120f0d'); vlak(-5, 70, 10, 10, '#4b4038'); gloed(0, 90, 170, '#ffb55e', 0.42 * a); c.globalAlpha = a; rond(0, 88, 9, '#ffe7b0'); c.globalAlpha = 1; c.restore(); }
      if (i === 1) { vlak(x - 1.5, y, 3, 50, '#d5dbe1'); gloed(x, y + 84, 150, '#ffe2c4', 0.4); c.fillStyle = '#b8423f'; c.beginPath(); c.arc(x, y + 80, 34, Math.PI, 0); c.fill(); vlak(x - 38, y + 79, 76, 5, '#e6eaee', 2); rond(x, y + 88, 8, '#fff3dc'); }
      if (i === 2) { c.save(); c.globalCompositeOperation = 'lighter'; c.translate(x, y); c.rotate(Math.sin(T * 0.9 + x) * 0.3); c.fillStyle = '#ffd98a'; c.globalAlpha = 0.17; c.beginPath(); c.moveTo(-9, 0); c.lineTo(-95, LH); c.lineTo(95, LH); c.lineTo(9, 0); c.closePath(); c.fill(); c.restore(); vlak(x - 13, y - 2, 26, 24, '#e2ae42', 5); }
      if (i > 2) { const k = i === 3 ? '#e9fbfa' : '#bfe2ff'; vlak(x - 1.5, y, 3, 34, k); gloed(x, y + 74, 175, k, 0.38); for (let r = 0; r < 3; r++) { const b = 62 - r * 19, yy = y + 38 + r * 22; vlak(x - b, yy, b * 2, 4, i === 3 ? '#cfe3e2' : '#8f83c9', 2); for (let j = 0; j <= 8 - r * 2; j++) { const xx = x - b + j * (b * 2) / (8 - r * 2); ruit(xx, yy + 12, 6, k, j + r * 3); } } }
    }
    /* buiten de jukebox: sterren op drie dieptes, poollicht, een planeet met een ring van groeven en de Voyager met zijn gouden plaat */
    function heelal() {
      const y0 = 5 * LH - cam; if (!ruimte || y0 > H + 20) return; c.save(); c.beginPath(); c.rect(-30, y0, W + 60, H + 60 - Math.min(0, y0)); c.clip(); vlak(-30, Math.max(-30, y0), W + 60, H + 90, LAAG[5].grond);
      const diepte = cam - 5 * LH, mod = (v, m) => ((v % m) + m) % m; for (let i = 0; i < 3; i++) { const x = W * [0.2, 0.62, 0.95][i] + Math.sin(T * 0.12 + i * 2) * 50, y = H * [0.75, 0.25, 0.8][i] + Math.cos(T * 0.1 + i) * 30; gloed(x, y, H * 0.75, ['#2c6b62', '#3b3a86', '#6b3568'][i], 0.42); }
      for (let i = 0; i < (smal ? 110 : 190); i++) { const ver = 0.25 + zaad(i + 200) * 0.75, x = zaad(i) * W, y = mod(zaad(i + 60) * (H + 60) - diepte * ver * 0.45, H + 60) - 30, r = 0.6 + ver * 1.3, a = 0.45 + 0.55 * Math.sin(T * (0.8 + zaad(i + 3) * 2) + i); c.globalAlpha = 0.35 + 0.65 * Math.abs(a); if (warp > 0.05) { c.fillStyle = i % 5 ? '#dfe7ff' : '#9ff0cf'; c.fillRect(x, y - warp * ver * 150, r * 1.2, r * 2 + warp * ver * 150); } else if (i % 23 === 0) ster(x, y, 4 + ver * 4, '#fff'); else rond(x, y, r, i % 7 ? '#fff' : '#ffe2a0'); } c.globalAlpha = 1;
      /* poollicht als een geluidsgolf */
      c.save(); c.globalCompositeOperation = 'lighter'; const gy = (5 + DIEP) * LH - cam; for (let g = 0; g < 4; g++) { c.strokeStyle = ['#8fe6c8', '#8fb4ff', '#e6a6d8', '#8fe6c8'][g]; c.globalAlpha = 0.3 - g * 0.045; c.lineWidth = 2.5; c.beginPath(); for (let x = -20; x <= W + 20; x += 9) { const af = Math.abs(x - p.x) / W, h = Math.exp(-af * 3.2) * R * (0.95 + g * 0.42), y = gy + Math.sin(x * 0.021 + T * (1.5 + g * 0.35) + g) * Math.sin(x * 0.0067 - T * 0.6 + g * 1.4) * h * 1.7; c[x < 0 ? 'moveTo' : 'lineTo'](x, y); } c.stroke(); } c.restore();
      /* de planeet */
      { const x = smal ? W * 0.14 : W * 0.63, y = gy + (smal ? H * 0.2 : H * 0.3), r = smal ? 34 : 50, ring = (a, b) => { for (let i = 0; i < 9; i++) { c.strokeStyle = i === 4 ? '#0a0a18' : i % 2 ? '#c9b98f' : '#8f86b8'; c.lineWidth = 2.4; c.beginPath(); c.ellipse(0, 0, r * (1.42 + i * 0.085), r * (0.36 + i * 0.022), 0, a, b); c.stroke(); } }; c.save(); c.translate(x, y + Math.sin(T * 0.5) * 5); c.rotate(-0.32); ring(Math.PI, TAU); rond(0, 0, r, '#57508c'); c.save(); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip(); for (let i = 0; i < 4; i++) vlak(-r, -r + i * r * 0.52 + 6, r * 2, r * 0.2, i % 2 ? '#7a6fae' : '#463f78'); rond(-r * 0.55, -r * 0.35, r * 1.35, 'rgba(255,255,255,.06)'); c.restore(); ring(0, Math.PI); c.restore(); }
      /* de Voyager drijft langs */
      { const f = (T * 0.02 + 0.35) % 1.2 - 0.1, x = W * (1 - f), y = gy - H * (smal ? 0.24 : 0.34) + Math.sin(T * 0.4) * 10, s = smal ? 0.6 : 0.85; c.save(); c.translate(x, y); c.scale(s, s); c.rotate(-0.25 + Math.sin(T * 0.3) * 0.08); streep('#aeb6c6', 2, [12, 0], [92, 26]); streep('#aeb6c6', 2, [-10, 4], [-70, 40]); streep('#8d95a6', 2, [0, 8], [-8, 74]); vlak(82, 20, 20, 11, '#c9cfdb', 2); vlak(-16, -7, 32, 17, '#8d95a6', 3); c.fillStyle = '#eef1f6'; c.beginPath(); c.ellipse(0, -15, 33, 11, 0, 0, TAU); c.fill(); streep('#aeb6c6', 2, [-14, -16], [0, -38], [14, -16]); rond(0, 2, 6.5, '#e9c46a'); rond(0, 2, 1.8, '#7a5312'); c.restore(); }
      /* vallende ster */
      { const f = (T * 0.23) % 1, n = Math.floor(T * 0.23); if (f < 0.22) { const q = f / 0.22, x = W * (0.2 + zaad(n) * 0.7) - q * 240, y = H * zaad(n + 5) * 0.5 + q * 120, g = c.createLinearGradient(x, y, x + 90, y - 45); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.globalAlpha = 1 - q; streep(g, 2.5, [x, y], [x + 90, y - 45]); c.globalAlpha = 1; } }
      c.restore();
    }
    function kamers() {
      heelal();
      for (let i = 0; i < 5; i++) { const y1 = i * LH - cam, y2 = y1 + LH; if (y2 < -260 || y1 > H + 40) continue; const L = LAAG[i];
        c.save(); c.beginPath(); c.rect(-30, y1, W + 60, LH + (i === 4 && !ruimte ? 600 : 0)); c.clip(); if (i === 4 && !ruimte) vlak(-20, y2, W + 40, 600, '#1c1531'); muur(i, y1);
        c.fillStyle = L.ader; c.globalAlpha = i === 2 ? 0.42 : 0.26; c.font = `750 ${smal ? 58 : 78}px 'Bricolage Grotesque', 'Segoe UI', sans-serif`; c.textAlign = 'center'; c.fillText(L.naam, p.x, y1 + LH * 0.34); c.globalAlpha = 1;
        for (const [d, f] of (smal ? INSMAL : INRICHTING)[i]) MEUBEL[d](f * W, y2); for (const f of smal ? [0.14, 0.86] : [0.29, 0.93]) lamp(i, f * W, y1 + 24); c.restore();
      }
      /* de vloeren; waar de plaat doorheen brak zit een gat */
      for (let i = 0; i <= 5; i++) { const y = i * LH - cam; if (y < -60 || y > H + 60) continue; const k = VLOER[i], open = gat >= 0 && i < (ruimte ? 6 : 5) && p.y > i * LH - R * 0.6, g = R * 1.12, deel = (x1, x2, kant) => { c.fillStyle = k[0]; c.beginPath(); c.moveTo(x1, y); c.lineTo(x2, y); if (kant) for (let s = 1; s < 5; s++) c.lineTo(x2 + kant * (s % 2 ? 13 : 3) * (0.5 + zaad(i * 9 + s)), y + s * 5.5); c.lineTo(x2, y + 24); c.lineTo(x1, y + 24); c.closePath(); c.fill(); c.fillStyle = k[1]; c.fillRect(Math.min(x1, x2), y, Math.abs(x2 - x1), 5); };
        if (open) { deel(-20, p.x - g, 1); deel(W + 20, p.x + g, -1); } else deel(-20, W + 20, 0);
        /* lampjes langs de rand lopen rond */
        for (let x = 14, n = 0; x < W; x += 30, n++) { if (open && Math.abs(x - p.x) < g + 14) continue; const aan = (n + Math.floor(T * (3 + haast * 8))) % 3 === 0; if (i === 1 && n % 4) continue; rond(x, y + 14, 3.4, aan ? k[2] : k[3]); if (aan) gloed(x, y + 14, 15, k[2], 0.55); } }
      if (druk > 0 && grens) { const y = grens * LH - cam; c.strokeStyle = '#fff'; c.lineWidth = 2.5; for (let i = 0; i < 9; i++) { let x = p.x, yy = y; const kant = i % 2 ? 1 : -1; c.globalAlpha = 0.9; c.beginPath(); c.moveTo(x, yy); for (let s = 0; s < 4; s++) { x += kant * druk * R * (0.12 + zaad(i * 7 + s + grens * 60) * 0.34); yy = y + zaad(i * 5 + s + grens * 30) * 24 * Math.min(1, druk * 1.5); c.lineTo(x, yy); } c.stroke(); } c.globalAlpha = 1; }
      /* de lichtbuizen van de jukebox links en rechts, met bubbels */
      const einde = ruimte ? 5 * LH + 24 - cam : H + 60; if (einde < 0) return; c.save(); c.beginPath(); c.rect(-40, -40, W + 80, einde + 40); c.clip();
      const b = smal ? 7 : 12, laag = kl((cam + H / 2) / LH, 0, 4.99), kk = cam < -H * 0.3 ? '#e9a24a' : LAAG[Math.floor(laag)].buis; for (const x of [0, W - b]) { gloed(x + b / 2, H / 2, H * 0.55, kk, 0.1); vlak(x, -20, b, H + 40, kk); vlak(x + b * 0.25, -20, b * 0.2, H + 40, 'rgba(255,255,255,.5)'); c.globalAlpha = 0.85; for (let n = 0; n < 16; n++) { const y = H + 20 - ((T * (40 + zaad(n) * 50) + zaad(n + 40) * H * 1.2 + cam * 0.8) % (H + 40) + H + 40) % (H + 40); rond(x + b * (0.3 + zaad(n + 9) * 0.4), y, b * 0.17, '#fff'); } c.globalAlpha = 1; } c.restore();
    }
    function ster(x, y, r, k) { c.fillStyle = k; c.beginPath(); for (let i = 0; i < 8; i++) { const h = i / 8 * TAU, s = i % 2 ? r * 0.28 : r; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(h) * s, y + Math.sin(h) * s); } c.fill(); }
    function plaat() {
      if (p.zicht <= 0) return; const y = p.y - cam, P = PLAAT[p.soort]; if (y < -R * 3 || y > H + R * 3) return; const tr = druk * 4 * (kalm ? 0 : 1);
      /* stralen achter een bijzondere vondst */
      if (stralen > 0) { c.save(); c.translate(p.x, y); c.globalCompositeOperation = 'lighter'; c.rotate(T * 0.25); for (let i = 0; i < 14; i++) { c.rotate(TAU / 14); c.fillStyle = p.soort > 3 ? `hsl(${(p.soort === 5 ? 140 : 190) + i * 14} ${p.soort === 5 ? 60 : 90}% 78%)` : LAAG[p.soort].ader; c.globalAlpha = stralen * (0.1 + 0.05 * Math.sin(T * 3 + i)); c.beginPath(); c.moveTo(0, 0); c.lineTo(-R * 1.5, -R * 13); c.lineTo(R * 1.5, -R * 13); c.closePath(); c.fill(); } c.restore(); }
      const half = (kant) => { c.save(); c.globalAlpha = p.zicht; c.translate(p.x + (Math.random() - 0.5) * tr + kant * p.breuk * R * 0.42, y + (Math.random() - 0.5) * tr + p.breuk * R * 0.28); c.rotate(kant * p.breuk * 0.62); if (kant) { c.beginPath(); c.moveTo(0, -R * 1.1); for (let i = 1; i < 8; i++) c.lineTo((i % 2 ? 7 : -6), -R * 1.1 + i * R * 0.3); c.lineTo(kant * R * 1.2, R * 1.1); c.lineTo(kant * R * 1.2, -R * 1.1); c.closePath(); c.clip(); } schijf(P); c.restore(); };
      if (p.breuk) { half(-1); half(1); } else half(0);
      if (p.soort > 3 || feest) for (let i = 0; i < 6; i++) { const f = Math.sin(T * 2.6 + i * 1.9); if (f > 0.1) { const h = i * 1.05 + 0.4; c.globalAlpha = f * p.zicht; ster(p.x + Math.cos(h) * R * 0.86, y + Math.sin(h) * R * 0.86, 13 * f, '#fff'); } } c.globalAlpha = 1;
    }
    function schijf(P) {
      c.save(); c.rotate(p.rot);
      /* zodra hij hard draait wordt de plaat een zaagblad */
      const tand = kl(druk * 1.6) * R * 0.12; if (tand > 0.5 && !p.breuk) { c.fillStyle = P.rand; c.beginPath(); for (let i = 0; i < 26; i++) { const h = i / 26 * TAU; c.lineTo(Math.cos(h) * R * 0.98, Math.sin(h) * R * 0.98); c.lineTo(Math.cos(h + 0.2) * (R + tand), Math.sin(h + 0.2) * (R + tand)); c.lineTo(Math.cos(h + 0.23) * R * 0.98, Math.sin(h + 0.23) * R * 0.98); } c.closePath(); c.fill(); }
      c.fillStyle = P.a; c.beginPath(); if (p.soort === 4) for (let i = 0; i < 16; i++) { const h = i / 16 * TAU; c[i ? 'lineTo' : 'moveTo'](Math.cos(h) * R, Math.sin(h) * R); } else c.arc(0, 0, R, 0, TAU); c.closePath(); c.fill(); c.strokeStyle = P.rand; c.lineWidth = 2; c.stroke();
      if (p.soort === 4) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, b = (i + 1) / 16 * TAU, m = (a + b) / 2; c.fillStyle = `hsla(${200 + Math.sin(a * 2 + T) * 45} 95% ${70 + 14 * Math.sin(i * 2.4 + T * 1.5)}% / .75)`; c.beginPath(); c.moveTo(Math.cos(a) * R, Math.sin(a) * R); c.lineTo(Math.cos(b) * R, Math.sin(b) * R); c.lineTo(Math.cos(m) * R * 0.62, Math.sin(m) * R * 0.62); c.closePath(); c.fill(); }
      else { c.strokeStyle = P.b; c.lineWidth = 1; for (let r = R * 0.42; r < R * 0.96; r += 3.6) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); } }
      /* groeven van poollicht en een manenbaan */
      if (p.soort === 5) { const g = c.createConicGradient(T * 0.7, 0, 0); [[0, '#8fe6c8'], [0.25, '#8fb4ff'], [0.5, '#e6a6d8'], [0.75, '#ffe2a0'], [1, '#8fe6c8']].forEach(([s, k]) => g.addColorStop(s, k)); c.strokeStyle = g; for (let r = R * 0.42, n = 0; r < R; r += 5.5, n++) { c.globalAlpha = 0.3 + 0.6 * Math.abs(Math.sin(T * 1.6 - n * 0.5)); c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); } c.globalAlpha = 1; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke(); } c.restore();
      /* de glans blijft stilstaan terwijl de plaat draait */
      if (c.createConicGradient) { const g = c.createConicGradient(-0.6 + Math.sin(T * 0.6) * 0.18, 0, 0); for (const [s, k] of [[0, 0], [0.06, 1], [0.13, 0], [0.5, 0], [0.56, 1], [0.63, 0], [1, 0]]) g.addColorStop(s, k ? P.glans : 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 0.98, 0, TAU); c.fill(); }
      c.save(); c.rotate(p.rot); c.beginPath(); c.arc(0, 0, R * 0.36, 0, TAU); c.fillStyle = P.label; c.fill(); if (foto) { c.save(); c.clip(); c.drawImage(foto, -R * 0.36, -R * 0.36, R * 0.72, R * 0.72); c.restore(); } else { c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(-R * 0.2, -R * 0.2, R * 0.4, 2.5); c.fillRect(-R * 0.13, -R * 0.13, R * 0.26, 2.5); } c.fillStyle = '#0b0a0e'; c.beginPath(); c.arc(0, 0, R * 0.045, 0, TAU); c.fill(); c.restore();
    }

    /* ---------- elke tel ---------- */
    function beeld(nu) {
      if (dood) return; const dt = Math.min(0.05, (nu - was) / 1000); was = nu; T += dt; const t1 = performance.now();
      for (const b of [...banen]) { const t = overslaan ? 1 : kl((t1 - b.t0) / b.ms); b.f(b.loop(t)); if (t >= 1) { banen.splice(banen.indexOf(b), 1); b.ok(); } }
      p.x = px; p.rot += p.v * dt * (kalm ? 0.2 : 1); if (puls) p.y = HOOG() + Math.sin(T * 1.7) * 6; if (volg) { const doel = p.y - py; cam = kalm || overslaan ? doel : cam + (Math.min(doel, doel) - cam) * Math.min(1, dt * 11); } else if (tour) { tour.t = Math.min(1, tour.t + dt / 3.2); cam = mix(tour.van, tour.naar, zacht(tour.t)) + Math.sin(T * 0.4) * 8; }
      c.setTransform(D, 0, 0, D, 0, 0); c.save(); if (schok > 0.2) { const z = 1 + schok / 380; c.translate(W / 2 + (Math.random() - 0.5) * schok, H / 2 + (Math.random() - 0.5) * schok); c.scale(z, z); c.translate(-W / 2, -H / 2); schok *= Math.pow(0.0025, dt); }
      kap(); kamers();
      if (regen && !kalm && Math.random() < 0.3 + regen * 0.12) gruis.push({ x: Math.random() * W, y: cam - 20, vx: (Math.random() - 0.5) * 30, vy: 60 + Math.random() * 90, l: 1, af: 0.38, k: regen === 4 ? kies(LAAG[4].gruis) : kies(['#f6cf6b', '#e2ae42', '#ffe39b']), g: 190, m: 7 + Math.random() * 6, r: Math.random() * TAU, vr: 5 + Math.random() * 6, munt: regen < 4 || Math.random() < 0.25, ruit: true });
      if (p.y > R && p.v > 5 && Math.random() < 0.8 && !druk) spuit(2, p.x, p.y + R * 0.7, LAAG[kl(Math.floor(p.y / LH), 0, 5)].gruis, 260, { omhoog: true, breed: R * 1.8, kort: true, m: 4 });
      for (const r of [...ringen]) { r.l += dt * 1.7; if (r.l >= 1) { ringen.splice(ringen.indexOf(r), 1); continue; } c.globalAlpha = (1 - r.l) * 0.8; c.strokeStyle = r.k; c.lineWidth = 9 * (1 - r.l) + 1; c.beginPath(); c.arc(r.x, r.y - cam, R * 0.7 + (r.tot - R * 0.7) * uitLoop(r.l), 0, TAU); c.stroke(); } c.globalAlpha = 1;
      if (donker > 0.01) { c.globalAlpha = donker; c.fillStyle = '#05050c'; c.fillRect(-40, -40, W + 80, H + 80); c.globalAlpha = 1; } plaat();
      if (p.soort === 5 && p.zicht > 0) for (let i = 0; i < 3; i++) { const h = T * (0.9 - i * 0.22) + i * 2.1, x = p.x + Math.cos(h) * R * (1.35 + i * 0.2), y = p.y - cam + Math.sin(h) * R * (1.35 + i * 0.2); gloed(x, y, 16, LAAG[5].gruis[i + 1], 0.8); rond(x, y, 4.5 - i, '#fff'); }
      gruis = gruis.filter((g) => { g.l -= dt * g.af; if (g.l <= 0) return false; g.vy += g.g * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.r += g.vr * dt; const y = g.y - cam; if (y < -40 || y > H + 60) return true; c.globalAlpha = Math.min(1, g.l * 1.6); if (g.munt) { c.fillStyle = g.k === '#ffffff' ? '#f6cf6b' : g.k; c.beginPath(); c.ellipse(g.x, y, g.m * Math.max(0.12, Math.abs(Math.cos(g.r))), g.m, 0, 0, TAU); c.fill(); c.strokeStyle = '#a87a22'; c.lineWidth = 1.2; c.stroke(); } else if (g.ruit) ruit(g.x, y, g.m, g.k, g.r); else if (g.vonk) ster(g.x, y, g.m * (0.6 + g.l), g.k); else { c.save(); c.translate(g.x, y); c.rotate(g.r); c.fillStyle = g.k; c.beginPath(); c.moveTo(-g.m, -g.m * 0.4); c.lineTo(g.m * 0.5, -g.m * 0.8); c.lineTo(g.m, g.m * 0.5); c.lineTo(-g.m * 0.4, g.m * 0.7); c.closePath(); c.fill(); c.restore(); } return true; }); c.globalAlpha = 1; c.restore();
      if (flits > 0.02) { c.globalAlpha = flits * 0.55; c.fillStyle = flitsKleur; c.fillRect(0, 0, W, H); c.globalAlpha = 1; flits *= Math.pow(0.004, dt); }
      requestAnimationFrame(beeld);
    }
    cam = p.y - py; p.x = px; requestAnimationFrame(beeld);
    return { duik, breek, terug, rondleiding, nieuw, vier, slaOver: () => { overslaan = true; }, haast: (v) => { haast = v; }, foto: (u) => { if (!u) return; const i = new Image(); i.onload = () => { if (!dood) foto = i; }; i.src = u; }, ruimte: () => ruimte, weg: () => { dood = true; ro.disconnect(); banen.splice(0).forEach((b) => b.ok()); }, stand: () => ({ y: p.y, soort: p.soort, laag: p.y < 0 ? -1 : Math.floor(p.y / LH), breuk: p.breuk, deeltjes: gruis.length }) };
  }
  window.KRILSCENE = { maak, LAAG };
})();
