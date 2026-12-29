/* Extra's op en om de draaitafel: zelf de naald verzetten, groeven tussen de nummers, scratchen,
   een echt etiket, de tik van de uitloopgroef, een lampje en stickers. */
'use strict';
(() => {
  if (!window.TABLE || !window.VORM) return;
  const { IC } = LIB, { esc, svg, el, X } = AG, { v } = VORM; let ac = null; const geluid = () => (ac ??= new AudioContext());
  const ruis = (duur) => { const a = geluid(), b = a.createBuffer(1, a.sampleRate * duur, a.sampleRate), d = b.getChannelData(0); let w = 0; for (let i = 0; i < d.length; i++) { w = w * 0.94 + (Math.random() * 2 - 1) * 0.06; d[i] = w * 6; } return b; };
  const sterkte = () => (X.volume ?? 60) / 100;

  /* waar op deze kant van de plaat zijn we? Alleen bij een heel album; anders is de plaat gewoon dit ene nummer. */
  let kant = null;
  async function meet() {
    const t = S.track, w = await window.SIDE?.().catch(() => null); if (!t || S.track !== t) return; kant = null;
    if (w) { const van = w.cut && w.side === 'B' ? w.cut : 0, tot = w.cut && w.side === 'A' ? w.cut : w.l.length, l = w.l.slice(van, tot), som = l.reduce((s, x) => s + x.duration_ms, 0); let b = 0; const g = l.map((x) => { const s = b / som; b += x.duration_ms; return s; }); kant = { id: t.id, a: w.a, l, som, g, i: w.i - van, side: w.side, start: l.slice(0, w.i - van).reduce((s, x) => s + x.duration_ms, 0) }; }
    document.querySelectorAll('.tt').forEach(teken);
  }
  const plek = () => (v.groeven && kant && kant.id === S.track?.id ? Math.min(1, (kant.start + pos()) / kant.som) : null);

  function teken(tt) {
    const plate = tt.querySelector('.tt-plate'), lp = tt.querySelector('.tt-lp'); if (!plate) return; plate.querySelector('.tt-groef')?.remove(); lp.querySelector('.tt-etiket')?.remove();
    if (v.groeven && kant?.l.length > 1) plate.append(el(`<svg class="tt-groef" viewBox="0 0 100 100" aria-hidden="true">${kant.g.slice(1).map((f) => `<circle cx="50" cy="50" r="${(47 * (0.95 - 0.47 * f)).toFixed(2)}"/>`).join('')}</svg>`));
    if (v.label === 'etiket' && S.track) { const t = S.track; lp.append(el(`<div class="tt-etiket"><b>${esc((t.album || t.name).slice(0, 34))}</b><span>${esc((t.artists[0] || '').slice(0, 26))}</span><em>${kant?.side ? 'Kant ' + kant.side : 'Stereo'}</em><em>${toeren() === 45 ? '45' : '33⅓'}</em></div>`)); }
    tt.style.setProperty('--toer', toeren() === 45 ? '17.6s' : '24s');
  }
  /* een single draait op 45, een lp op 33 */
  const toeren = () => (X.item?.album?.album_type === 'single' ? 45 : 33);

  function versier(hero) {
    const area = hero.querySelector('#desk'), tt = area?.querySelector('.tt'); if (!tt || tt._extra) return; tt._extra = true; tt.removeAttribute('aria-hidden');
    const plate = tt.querySelector('.tt-plate'), lp = tt.querySelector('.tt-lp'), arm = tt.querySelector('.tt-arm'); tt._voort = plek;
    /* de naald pakken en ergens anders neerzetten */
    const greep = el('<button class="tt-greep" aria-label="Naald verzetten. Sleep, of gebruik pijl links en rechts" title="Sleep de naald naar een ander stuk"></button>'); arm.append(greep); let f = null;
    const vanPunt = (e) => { const r = plate.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / (r.width * 0.47); return Math.max(0, Math.min(1, (0.95 - d) / 0.47)); };
    greep.onpointerdown = (e) => { if (!S.track || !tt.classList.contains('full')) return; e.stopPropagation(); greep.setPointerCapture(e.pointerId); tt._greep = true; tt.classList.add('pakt'); f = plek() ?? pos() / S.track.duration; };
    greep.onpointermove = (e) => { if (!tt._greep) return; f = vanPunt(e); arm.style.transform = `rotate(${tt._hoek(f)}deg)`; const d = doel(f); const say = area.querySelector('.tt-say'); say.innerHTML = `<b>${esc(d.naam)}</b><span>${fmt(d.ms)}</span>`; };
    const los = async (e) => { if (!tt._greep) return; tt._greep = false; tt.classList.remove('pakt'); if (e?.type === 'pointercancel') return; await spring(f); };
    greep.onpointerup = los; greep.onpointercancel = los; greep.onkeydown = (e) => { const s = { ArrowLeft: -10000, ArrowRight: 10000 }[e.key]; if (s && S.track) { e.preventDefault(); e.stopPropagation(); seek(Math.max(0, Math.min(S.track.duration - 1000, pos() + s))); } };
    const doel = (g) => { if (plek() == null) return { naam: S.track.name, ms: g * S.track.duration, i: -1 }; let ms = g * kant.som, i = 0; while (i < kant.l.length - 1 && ms >= kant.l[i].duration_ms) ms -= kant.l[i++].duration_ms; return { naam: kant.l[i].name, ms, i }; };
    async function spring(g) { const d = doel(g); window.NEEDLE?.(); if (d.i < 0 || d.i === kant.i) seek(d.ms); else await playData({ context_uri: kant.a.uri, offset: { uri: kant.l[d.i].uri }, position_ms: Math.round(d.ms) }); }

    /* scratchen: pak de plaat vast. De muziek zelf loopt door, je hoort de naald erbovenop. */
    let s = null; lp.onpointerdown = (e) => {
      if (e.button || !tt.classList.contains('full')) return; const r = plate.getBoundingClientRect(), hoek = (q) => Math.atan2(q.clientY - r.top - r.height / 2, q.clientX - r.left - r.width / 2) * 180 / Math.PI; lp.setPointerCapture(e.pointerId); lp.classList.add('vast');
      const a = geluid(), n = a.createBufferSource(), bp = a.createBiquadFilter(), gn = a.createGain(); a.resume(); n.buffer = ruis(1.5); n.loop = true; bp.type = 'bandpass'; bp.Q.value = 1.4; bp.frequency.value = 700; gn.gain.value = 0; n.connect(bp).connect(gn).connect(a.destination); n.start(); s = { h: hoek(e), t: e.timeStamp, hoek, n, bp, gn, stil: 0 };
    };
    lp.onpointermove = (e) => { if (!s) return; const h = s.hoek(e); let d = h - s.h; if (d > 180) d -= 360; if (d < -180) d += 360; const snel = Math.min(3, Math.abs(d) / Math.max(4, e.timeStamp - s.t)), a = geluid(); s.h = h; s.t = e.timeStamp; lp._r = (lp._r || 0) + d; lp.style.rotate = lp._r + 'deg'; s.gn.gain.setTargetAtTime(Math.min(0.5, snel * 0.5) * sterkte(), a.currentTime, 0.012); s.bp.frequency.setTargetAtTime(320 + snel * 1500, a.currentTime, 0.02); clearTimeout(s.stil); s.stil = setTimeout(() => s?.gn.gain.setTargetAtTime(0, geluid().currentTime, 0.03), 60); };
    lp.onpointerup = lp.onpointercancel = () => { if (!s) return; clearTimeout(s.stil); s.gn.gain.setTargetAtTime(0, geluid().currentTime, 0.02); s.n.stop(geluid().currentTime + 0.2); s = null; lp.classList.remove('vast'); };

    /* lampje */
    const lamp = el('<button class="lampje" aria-label="Lampje aan of uit"><svg viewBox="0 0 90 150" aria-hidden="true"><path class="lj-voet" d="M20 142h50a4 4 0 0 0-4-8H24a4 4 0 0 0-4 8z"/><path class="lj-steel" d="M45 134V92L66 58"/><circle class="lj-knoop" cx="45" cy="92" r="4.500"/><path class="lj-kap" d="M48 40 82 60 62 82C44 78 34 62 34 48z"/><circle class="lj-bol" cx="51" cy="68" r="8"/></svg></button>'), brand = () => { const o = store.get('lampje', new Date().getHours() >= 18 || new Date().getHours() < 7); lamp.setAttribute('aria-pressed', o); area.classList.toggle('verlicht', o); };
    area.append(lamp); brand(); lamp.onclick = () => { store.set('lampje', lamp.getAttribute('aria-pressed') !== 'true'); brand(); klik(); };
    window.STICKERS?.(tt); teken(tt); meet();
  }
  const klik = () => { const a = geluid(), o = a.createOscillator(), g = a.createGain(); a.resume(); o.frequency.value = 1900; g.gain.setValueAtTime(0.09 * sterkte(), a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.03); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.04); };

  /* de plaat is uit: de naald tikt nog even door in de uitloopgroef */
  let tikker = 0, vorige = null; const stilte = () => { clearInterval(tikker); tikker = 0; document.querySelector('.tt')?.classList.remove('uitloop'); };
  setInterval(() => {
    if (S.playing && S.track) { vorige = { t: S.track, p: pos(), k: kant }; if (tikker) stilte(); return; }
    if (tikker || !vorige || !v.uitloop) return; const k = vorige.k, laatste = k ? k.id === vorige.t.id && k.i === k.l.length - 1 : false, eind = vorige.p > vorige.t.duration - 4500; vorige = null; if (!eind || !laatste || body.classList.contains('quiz-on') || $('flip')?.classList.contains('on')) return;
    let n = 0; document.querySelector('.tt')?.classList.add('uitloop'); tikker = setInterval(() => { if (++n > 14 || document.hidden) return stilte(); try { const a = geluid(), b = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter(); b.buffer = ruis(0.09); f.type = 'lowpass'; f.frequency.value = 900; g.gain.setValueAtTime(0.3 * sterkte(), a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.08); b.connect(f).connect(g).connect(a.destination); b.start(); } catch { stilte(); } }, 1820);
  }, 700);
  addEventListener('pointerdown', () => { if (tikker) stilte(); }, true);

  const t0 = window.TABLE; window.TABLE = async (hero, ...r) => { const p = t0(hero, ...r); versier(hero); return p; };
  const o0 = window.onTrack; window.onTrack = (t) => { o0?.(t); kant = null; meet(); }; addEventListener('vorm', () => document.querySelectorAll('.tt').forEach(teken));
  document.querySelectorAll('.desk').forEach(versier); // de voorpagina kan er al staan
})();
