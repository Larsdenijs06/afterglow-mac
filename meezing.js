/* Meezingen: grote regels over het hele scherm, woorden die meekleuren en een aftelling voor je moet inzetten.
   Wil je punten, dan luistert de microfoon mee of je op tijd zingt. Dat geluid blijft op dit apparaat en wordt niet bewaard. */
'use strict';
(() => {
  if (!window.AG || !window.LIB) return;
  const { svg, el } = AG, MIC = '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0h-2a5 5 0 0 1-10 0zM11 18h2v3h-2z"/>', KRUIS = '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>', STIL = 3500;
  let open = null, mic = null;

  /* ---------- de microfoon: is er stem te horen terwijl het woord klinkt? ---------- */
  async function luister() {
    const stroom = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false } }), ac = new AudioContext(), an = ac.createAnalyser(); an.fftSize = 1024; ac.createMediaStreamSource(stroom).connect(an); const d = new Float32Array(1024);
    return { vloer: 0.01, geteld: new Set(), raak: 0, piek: new Map(), nu() { an.getFloatTimeDomainData(d); let s = 0; for (const x of d) s += x * x; const r = Math.sqrt(s / d.length); this.vloer += (r - this.vloer) * (r < this.vloer ? 0.05 : 0.0008); return r > Math.max(0.012, this.vloer * 2.4); }, stop() { stroom.getTracks().forEach((t) => t.stop()); ac.close(); } };
  }
  const score = () => (mic?.geteld.size > 7 ? Math.round(mic.raak / mic.geteld.size * 100) : null);

  function sluit() { if (!open) return; const s = score(); clearInterval(open.klok); cancelAnimationFrame(open.raf); open.box.remove(); document.body.classList.remove('zingt'); open = null; mic?.stop(); mic = null; if (s != null) toast(`Je zong ${s}% van de woorden op tijd mee`, 5000); }

  function begin() {
    if (open) return sluit(); if (!S.track) return toast('Zet eerst een nummer op');
    const box = el(`<section id="meezing" role="dialog" aria-label="Meezingen"><header><div><b></b><span></span></div><p class="mz-punt" aria-live="off"></p><button class="mz-mic" aria-pressed="false">${svg(MIC)}<span>Punten met je microfoon</span></button><button class="mz-dicht" title="Sluiten (Esc)" aria-label="Meezingen sluiten">${KRUIS}</button></header><main><p class="mz-tel" aria-hidden="true"></p><p class="mz-nu"></p><p class="mz-straks"></p></main></section>`);
    document.body.append(box); document.body.classList.add('zingt'); const q = (s) => box.querySelector(s), nu = q('.mz-nu'), straks = q('.mz-straks'), tel = q('.mz-tel'), knop = q('.mz-mic'), punt = q('.mz-punt'); open = { box };
    q('.mz-dicht').onclick = sluit;
    knop.onclick = async () => {
      if (mic) { mic.stop(); mic = null; punt.textContent = ''; } else { try { mic = await luister(); toast('Zet een koptelefoon op, dan telt alleen jouw stem', 4500); } catch { return toast('De microfoon is niet te gebruiken. Geef Afterglow toestemming in de instellingen van je Mac.', 6000); } if (!open) { mic.stop(); mic = null; return; } }
      knop.setAttribute('aria-pressed', !!mic); knop.querySelector('span').textContent = mic ? 'Microfoon uit' : 'Punten met je microfoon';
    };
    let vorig = null, id = '', regels = [], hier = -2;
    const zet = (l) => { nu.innerHTML = ''; nu._w = (l?.words || []).map((w) => { const s = document.createElement('span'); s.textContent = w.text; nu.append(s); return s; }); };
    const teken = () => {
      if (!open) return; open.raf = requestAnimationFrame(teken); const t = S.track, L = S.lyrics; if (!t) return;
      if (t.id !== id) { id = t.id; q('header b').textContent = t.name; q('header span').textContent = t.artists[0] || ''; if (mic) { mic.geteld.clear(); mic.piek.clear(); mic.raak = 0; } }
      if (L !== vorig) { vorig = L; hier = -2; regels = L && !['none', 'plain', 'instrumental'].includes(L.kind) ? L.lines.filter((l) => !l.gap && l.words?.length) : []; box.classList.toggle('stil', !regels.length); if (!regels.length) { zet(null); tel.textContent = ''; straks.textContent = ''; nu.textContent = !L ? 'Even de tekst zoeken…' : L.kind === 'instrumental' ? 'Dit nummer heeft geen zang.' : L.kind === 'plain' ? 'Ik ken de tekst, maar niet wanneer elke regel komt. Kies een ander nummer.' : 'Van dit nummer heb ik geen songtekst.'; } }
      if (!regels.length) return;
      const p = pos() + S.offset + LEAD_MS; let i = findActive(regels, p); const l = regels[i], na = regels[i + 1], af = l ? Math.max(...l.words.map((w) => Math.min(w.end, w.t + 140 + w.text.trim().length * 90))) : 0, rust = !l || p > af + 400;
      /* de volgende regel staat al klaar zodra deze gezongen is */
      const toon = rust && na ? i + 1 : i; if (toon !== hier) { hier = toon; zet(regels[toon]); straks.textContent = regels[toon + 1]?.text || regels[toon + 1]?.words.map((w) => w.text).join('') || ''; nu.classList.remove('in'); void nu.offsetWidth; nu.classList.add('in'); }
      const r = regels[toon], over = r.t - p, vorigeKlaar = l ? af : 0; const lang = r.t - vorigeKlaar > STIL; tel.textContent = over > 0 && lang ? (over <= 3000 ? Math.ceil(over / 1000) : over > 6000 ? `Nog ${Math.round(over / 1000)} seconden` : '') : ''; tel.classList.toggle('groot', over > 0 && over <= 3000 && lang);
      r.words.forEach((w, k) => { const v = Math.round(Math.max(0, Math.min(1, (p - w.t) / Math.min(w.end - w.t, 140 + w.text.trim().length * 55))) * 100), s = nu._w[k]; if (s && s._v !== v) { s._v = v; s.style.setProperty('--p', v + '%'); } });
      if (mic && S.playing && l) { const stem = mic.nu(), pz = p - 110; for (const w of l.words) { const eind = Math.min(w.end, w.t + 900); if (stem && pz >= w.t - 180 && pz <= eind + 120) mic.piek.set(w.t, 1); if (pz > eind + 120 && pz < eind + 2500 && !mic.geteld.has(w.t)) { mic.geteld.add(w.t); if (mic.piek.has(w.t)) mic.raak++; } } const sc = score(); punt.textContent = sc == null ? 'Zing maar mee' : `${sc}% op tijd`; }
    };
    teken(); q('.mz-dicht').focus({ preventScroll: true });
  }
  addEventListener('keydown', (e) => {
    if (open && e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); return sluit(); }
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable || e.ctrlKey || e.metaKey || e.altKey || document.body.classList.contains('quiz-on')) return;
    if (e.key.toLowerCase() === 'm') { e.preventDefault(); begin(); }
  }, true);
  const k = el(`<button id="btn-zing" title="Meezingen, met grote letters (M)">${svg(MIC)}<span>Meezingen</span></button>`); ($('btn-kaal') || $('btn-view'))?.after(k); k.onclick = begin;
  const say0 = window.PAL_SAY; window.PAL_SAY = (q) => { const o = say0(q); if (/^(mee|zing|karao)/.test(q)) o.push({ title: 'Meezingen', sub: 'Grote letters bij het nummer van nu', icon: MIC, run: begin }); return o; };
  window.MEEZING = begin;
})();
