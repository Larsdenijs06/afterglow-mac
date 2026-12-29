/* Andere apparaten op de plek van de draaitafel: een cassettedeck, een cd-speler en een jukebox. Je kiest ze bij Uiterlijk.
   De bediening blijft gelijk: sleep er een hoes heen en hij speelt. Elk apparaat heeft zijn eigen beweging en geluid. */
'use strict';
(() => {
  if (!window.TABLE || !window.VORM) return;
  const { IC } = LIB, { esc, svg, el, X } = AG, { v } = VORM, kort = (s, n) => (String(s || '').length > n ? String(s).slice(0, n - 1).trim() + '…' : String(s || ''));
  const spoel = (k, x) => `<g data-spoel="${k}"><circle class="ap-band" cx="${x}" cy="118" r="30"/><g class="ap-draai" style="transform-origin:${x}px 118px"><circle cx="${x}" cy="118" r="15" fill="#f4efe4"/><path d="M${x} 105v7M${x} 124v7M${x - 11.3} 111.500l6 3.500M${x + 5.300} 121l6 3.500M${x - 11.3} 124.500l6-3.500M${x + 5.300} 115l6-3.500" stroke="#1a181e" stroke-width="4"/></g></g>`;
  const KAST = {
    cassette: () => `<svg viewBox="0 0 360 240" aria-hidden="true"><rect x="26" y="20" width="308" height="190" rx="14" fill="#0b0a0d"/><rect x="40" y="32" width="280" height="166" rx="11" fill="#2b2831"/><rect class="ap-label" x="52" y="42" width="256" height="112" rx="7"/><rect x="62" y="50" width="236" height="32" rx="3" fill="#fffdf6"/><path d="M70 74h220" stroke="#8aa4c8"/><text class="ap-hand" x="72" y="70"></text><rect x="96" y="90" width="168" height="56" rx="28" fill="#141218"/><clipPath id="ap-ruit"><rect x="96" y="90" width="168" height="56" rx="28"/></clipPath><g clip-path="url(#ap-ruit)">${spoel('l', 134)}${spoel('r', 226)}</g><path d="M112 198l10-34h116l10 34z" fill="#1c1a21"/><g fill="#0b0a0d"><circle cx="140" cy="184" r="5"/><circle cx="220" cy="184" r="5"/></g><path d="M40 44 150 32H60a20 20 0 0 0-20 12z" fill="#fff" opacity=".12"/></svg><span class="ap-tel"></span>`,
    cd: () => '<div class="ap-la"><div class="ap-schijf ap-draai"><img alt=""><i></i></div></div><div class="ap-lcd"><b></b><em></em><span></span></div>',
    jukebox: () => '<div class="ap-boog"><i></i><i></i><i></i><div class="ap-ruit"><div class="ap-plaat ap-draai"><img alt=""></div><u></u></div><ol class="ap-strook"></ol></div>',
  };
  const soort = () => (KAST[v.apparaat] ? v.apparaat : 'lp');
  function bouw(tt) {
    const s = soort(); if (tt.dataset.ap === s) return; tt.dataset.ap = s; tt.querySelector('.ap-kast')?.remove(); if (s === 'lp') return;
    const k = el(`<div class="ap-kast ap-${s}">${KAST[s]()}<div class="ap-knoppen" role="group" aria-label="Bediening"><button data-c="prev" aria-label="Vorige">${svg('<path d="M6 5h2v14H6zM20 5v14L9 12z"/>')}</button><button data-c="toggle" aria-label="Afspelen of pauze"></button><button data-c="next" aria-label="Volgende">${svg('<path d="M16 5h2v14h-2zM4 5v14l11-7z"/>')}</button></div></div>`);
    k.querySelector('.ap-knoppen').onclick = (e) => { const c = e.target.closest('button')?.dataset.c; if (c) { klak(); control(c); } }; tt.append(k); tt._ap = {}; bij(tt);
  }
  /* alles wat meeloopt met het nummer: spoelen, teller, scherm en titelstroken */
  function bij(tt) {
    const s = soort(), k = tt.querySelector('.ap-kast'); if (!k) return; const t = S.track, m = tt._ap, f = t?.duration ? Math.min(1, pos() / t.duration) : 0;
    if (m.speelt !== S.playing) { m.speelt = S.playing; k.querySelector('[data-c=toggle]').innerHTML = svg(S.playing ? IC.pause : IC.play); }
    if (s === 'cassette') { k.querySelector('[data-spoel=l] .ap-band').setAttribute('r', (46 - 26 * f).toFixed(1)); k.querySelector('[data-spoel=r] .ap-band').setAttribute('r', (20 + 26 * f).toFixed(1)); k.querySelector('.ap-tel').textContent = String(Math.floor(pos() / 1800) % 1000).padStart(3, '0'); }
    if (s === 'cd') k.querySelector('.ap-lcd em').textContent = t ? fmt(pos()) : '--:--';
    const q = (X.queue || []).slice(0, 6).map((x) => x.id).join(); if (m.id === t?.id && m.q === q) return; m.id = t?.id; m.q = q;
    if (s === 'cassette') k.querySelector('.ap-hand').textContent = kort(t ? t.name : 'Leeg bandje', 24);
    if (s === 'cd') { k.querySelector('.ap-lcd b').textContent = String(X.item?.track_number || 1).padStart(2, '0'); k.querySelector('.ap-lcd span').textContent = t ? `${t.name}, ${t.artists[0] || ''}` : 'Geen cd'; }
    if (s === 'jukebox') k.querySelector('.ap-strook').innerHTML = [t && { name: t.name, artists: [{ name: t.artists[0] }] }, ...(X.queue || [])].filter(Boolean).slice(0, 6).map((x, i) => `<li class="${i ? '' : 'nu'}"><kbd>${'ABCDEF'[i]}${i + 1}</kbd><b>${esc(kort(x.name, 26))}</b><span>${esc(kort(x.artists?.[0]?.name, 24))}</span></li>`).join('');
    const im = k.querySelector('img'); if (im && t?.art) im.src = t.art;
  }
  setInterval(() => { if (document.hidden || soort() === 'lp') return; document.querySelectorAll('.tt').forEach(bij); }, 400);

  /* ---------- geluid: de klap van een toets, een motortje, of een plaat die uit het rek komt ---------- */
  let ac = null; const sterk = () => (X.volume ?? 60) / 100;
  function toon(van, naar, duur, hard, type = 'sine', na = 0) { const t = ac.currentTime + na, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(van, t); o.frequency.exponentialRampToValueAtTime(naar, t + duur); g.gain.setValueAtTime(Math.max(0.0002, hard * sterk()), t); g.gain.exponentialRampToValueAtTime(0.0001, t + duur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + duur + 0.02); }
  function klak() { if (!store.get('needle', true) || soort() === 'lp') return; try { ac ??= new AudioContext(); ac.resume(); toon(190, 60, 0.07, 0.3, 'triangle'); toon(1700, 500, 0.025, 0.06, 'square'); } catch {} }
  const nd0 = window.NEEDLE; window.NEEDLE = (...a) => {
    const s = soort(); if (s === 'lp') return nd0?.(...a); if (!store.get('needle', true)) return;
    try { ac ??= new AudioContext(); ac.resume(); if (s === 'cassette') { toon(150, 45, 0.11, 0.4, 'triangle'); toon(900, 300, 0.03, 0.09, 'square', 0.12); } if (s === 'cd') { toon(220, 680, 0.7, 0.035, 'sawtooth'); toon(1400, 1000, 0.03, 0.05, 'square', 0.75); } if (s === 'jukebox') { toon(90, 40, 0.16, 0.45, 'triangle'); toon(330, 300, 0.3, 0.05, 'sine', 0.18); toon(110, 50, 0.12, 0.35, 'triangle', 0.5); } } catch {}
  };

  const t0 = window.TABLE; window.TABLE = async (hero, ...r) => { const p = t0(hero, ...r), tt = hero.querySelector('.tt'); if (tt) bouw(tt); return p; };
  addEventListener('vorm', (e) => { if (e.detail === 'apparaat') document.querySelectorAll('.tt').forEach(bouw); }); document.querySelectorAll('.tt').forEach(bouw);
})();
