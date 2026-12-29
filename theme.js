/* Kleurmotor: maakt van een hoes een compleet, leesbaar kleurenpalet (papier, inkt, accent)
   en laat de hele app (en in Windows ook de titelbalk) meekleuren. */
'use strict';
window.THEME = (() => {
  const cache = store.get('colors', {});       // hoes -> [h, s, l, h2, s2, l2]
  const key = (url) => (url || '').split('/').pop().replace(/^ab67\w{12}/, '');
  let saveT = 0;
  const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { store.set('colors', cache); } catch { localStorage.removeItem('ag_colors'); } }, 800); };

  function toRgb(h, s, l) {
    h = ((h % 360) + 360) % 360; const a = s * Math.min(l, 1 - l);
    const f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    return [f(0), f(8), f(4)];
  }
  const lum = (c) => { const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const hex = (c) => '#' + c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');

  function read(img) {
    const N = 40, c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, N, N);
    const d = x.getImageData(0, 0, N, N).data, bins = new Map();
    for (let i = 0; i < d.length; i += 4) {
      const [h, s, l] = rgb2hsl(d[i], d[i + 1], d[i + 2]);
      const k = s < 0.14 || l < 0.08 || l > 0.95 ? 'g' + Math.round(l * 4) : Math.round(h / 24) % 15 + '_' + Math.round(l * 3);
      const b = bins.get(k) || { x: 0, y: 0, s: 0, l: 0, n: 0 };
      b.x += Math.cos(h * Math.PI / 180) * s; b.y += Math.sin(h * Math.PI / 180) * s; b.s += s; b.l += l; b.n++; bins.set(k, b);
    }
    const cols = [...bins.values()].map((b) => ({ h: (Math.atan2(b.y, b.x) * 180 / Math.PI + 360) % 360, s: b.s / b.n, l: b.l / b.n, n: b.n / (N * N) }));
    const score = (q) => q.n * (0.22 + Math.min(q.s, 0.8)) * (q.l > 0.1 && q.l < 0.93 ? 1 : 0.55);
    cols.sort((a, b) => score(b) - score(a));
    const a = cols[0];
    const b = cols.slice(1).filter((q) => q.n > 0.012 && q.s > 0.2 && (hueDist(q.h, a.h) > 30 || Math.abs(q.l - a.l) > 0.3))
      .sort((p, q) => q.s * Math.sqrt(q.n) - p.s * Math.sqrt(p.n))[0] || { h: a.h + 40, s: a.s < 0.12 ? 0.08 : a.s, l: a.l };
    return [a.h, a.s, a.l, b.h, b.s, b.l].map((v) => +v.toFixed(3));
  }
  /* kleur van een hoes, met geheugen */
  const waiting = new Map();
  function color(url) {
    const k = key(url);
    if (!k) return Promise.resolve(null);
    if (cache[k]) return Promise.resolve(cache[k]);
    if (waiting.has(k)) return waiting.get(k);
    const p = new Promise((res) => {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => { try { cache[k] = read(im); persist(); res(cache[k]); } catch { res(null); } };
      im.onerror = () => res(null); im.src = url;
    }).finally(() => waiting.delete(k));
    waiting.set(k, p); return p;
  }
  const known = (url) => cache[key(url)] || null;

  function build([h, s, l, h2, s2, l2]) {
    const grey = s < 0.12; let ps, pl; const h0 = new Date().getHours(), night = store.get('night', true) && (h0 >= 22 || h0 < 6), light = l > 0.62 && !night;
    if (light) { ps = grey ? 0.1 : Math.min(s, 0.72); pl = Math.min(0.88, Math.max(0.74, l)); }
    else { ps = grey ? 0.05 : Math.min(0.72, s); pl = grey ? Math.min(0.2, Math.max(0.12, l)) : Math.min(night ? 0.27 : 0.42, Math.max(night ? 0.15 : 0.2, l)); }
    const ink = light ? toRgb(h, grey ? 0.1 : 0.55, 0.09) : toRgb(h, grey ? 0.05 : 0.6, 0.95);
    let paper = toRgb(h, ps, pl);
    for (let i = 0; i < 40 && contrast(paper, ink) < 7.6; i++) { pl += light ? 0.012 : -0.012; paper = toRgb(h, ps, pl); }
    let al = l2, as = grey && s2 < 0.12 ? 0.05 : Math.max(0.55, s2), acc = toRgb(h2, as, al);
    for (let i = 0; i < 60 && contrast(paper, acc) < 4.6; i++) { al = Math.max(0, Math.min(1, al + (light ? -0.015 : 0.015))); acc = toRgb(h2, as, al); }
    const deep = toRgb(h, ps, Math.max(0, pl - (light ? 0.075 : 0.055)));
    const onAcc = contrast(acc, [1, 1, 1]) > contrast(acc, [0.05, 0.05, 0.05]) ? '#ffffff' : '#0d0d0d';
    // accent dat op de inktkleurige capsule leesbaar vult
    let fl = light ? 0.32 : 0.74, fill = toRgb(h2, Math.min(as, 0.7), fl);
    for (let i = 0; i < 40 && contrast(fill, paper) < 4.7; i++) { fl += light ? -0.012 : 0.01; fill = toRgb(h2, Math.min(as, 0.7), Math.max(0, Math.min(1, fl))); }
    return { paper: hex(paper), deep: hex(deep), ink: hex(ink), accent: hex(acc), onAccent: onAcc, fill: hex(fill), light };
  }
  let last = '';
  function apply(col) {
    const t = window.VORM?.palet(col) || build(col || [262, 0.32, 0.2, 28, 0.9, 0.65]);
    const id = t.paper + t.accent; if (id === last) return; last = id;
    const zet = () => { const st = document.documentElement.style;
    st.setProperty('--paper', t.paper); st.setProperty('--deep', t.deep); st.setProperty('--ink', t.ink);
    st.setProperty('--pop', t.accent); st.setProperty('--on-pop', t.onAccent); st.setProperty('--fill', t.fill);
    document.documentElement.classList.toggle('light', t.light);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.paper);
    window.chrome?.webview?.postMessage({ t: 'theme', bg: t.paper, ink: t.ink }); };
    if (first) { first = false; zet(); } else zacht(zet);
  }
  /* Overgangen: kleuren stap voor stap laten verkleuren liet bij elk beeldje de hele pagina opnieuw doorrekenen, en dat haperde.
     Nu wisselt alles in een keer. De oude kleur ligt nog even als vlak achter de pagina en lost op, en een nieuwe pagina komt zacht op.
     Alleen doorzichtigheid en verschuiving, dus de videokaart doet het werk. */
  let first = true, binnen = false, vlak = null;
  const rustig = () => document.hidden || document.body.classList.contains('calm') || !document.body.classList.contains('lib-open');
  function zacht(fn) {
    const lib = document.getElementById('lib'); if (!lib || rustig()) return void fn();
    if (!vlak) { vlak = document.createElement('div'); vlak.id = 'vlak'; lib.prepend(vlak); } vlak.style.background = getComputedStyle(lib).background; fn();
    vlak.getAnimations().forEach((a) => a.cancel()); vlak.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
  }
  /* paginawissel: eerst de nieuwe pagina, dan heel even wachten op de kleur, en dan pas opkomen. van = de hoes waar je op tikte. */
  function wissel(fn, van) {
    const p = document.getElementById('page'); if (rustig()) return void fn();
    const r = van?.isConnected ? van.getBoundingClientRect() : null; p.getAnimations().forEach((a) => a.cancel()); p.style.opacity = 0; const na = fn();
    Promise.race([Promise.all([bezig, na]), new Promise((k) => setTimeout(k, na ? 320 : 120))]).catch(() => {}).then(() => {
      p.style.opacity = ''; const c = r && p.querySelector('.cover'), n = c?.getBoundingClientRect(), ease = 'cubic-bezier(.2,.75,.2,1)';
      p.animate([{ opacity: 0, transform: na || n ? 'none' : 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: n ? 240 : 300, easing: ease });
      if (n?.width) c.animate([{ transformOrigin: '0 0', transform: `translate(${r.left - n.left}px, ${r.top - n.top}px) scale(${r.width / n.width})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 460, easing: ease });
    });
  }
  /* bron: de pagina gaat voor, anders wat er speelt */
  let pageUrl = null, seq = 0, following = false, muted = false;
  let bezig = Promise.resolve(); const refresh = () => (bezig = vers());
  async function vers() {
    const n = ++seq, url = muted ? null : (following ? null : pageUrl) || S.track?.art;
    const c = url ? await color(url) : null;
    if (n === seq) apply(c);
  }
  setInterval(() => refresh(), 600000); // avondlicht gaat vanzelf in
  return { again() { last = ''; return refresh(); }, follow(on) { if (following !== on) { following = on; refresh(); } }, mute(on) { muted = on; return refresh(); }, color, known, build, hulp: { toRgb, contrast, hex }, refresh, zacht, wissel, page(url) { pageUrl = url || null; return refresh(); }, css: (c) => { const t = build(c); return `background:${t.paper};color:${t.ink}`; } };
})();
