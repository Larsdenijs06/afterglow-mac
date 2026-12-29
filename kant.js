/* Kant A en kant B: weten waar je op de plaat zit, desgewenst zelf omdraaien, en een zachte naaldtik. */
'use strict';
(() => {
  if (!window.LIB) return;
  const { get, soft, IC } = LIB; const { esc, svg, el, X } = AG; const on = () => store.get('flip', false), snd = () => store.get('needle', true);
  /* zelfde verdeling als in de klaphoes */
  async function where() {
    const m = (X.ctx || '').match(/^spotify:album:(\w+)/); if (!m || !S.track) return null; const a = await soft(get('/albums/' + m[1], 3600000)), l = a?.tracks?.items || [], i = l.findIndex((t) => t.id === S.track.id || (t.name === S.track.name)); if (i < 0) return null;
    const cut = LIB.cut(a, l); return { a, l, i, cut, side: !cut ? '' : i < cut ? 'A' : 'B', n: !cut ? i + 1 : i < cut ? i + 1 : i - cut + 1, of: !cut ? l.length : i < cut ? cut : l.length - cut };
  }
  window.SIDE = where;

  /* naaldtik: kort geknetter, op deze Mac gemaakt */
  let ac = null; window.NEEDLE = () => {
    if (!snd()) return; try {
      ac ??= new AudioContext(); const t = ac.currentTime, len = 1.5, b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) { const s = i / ac.sampleRate; d[i] = (Math.random() * 2 - 1) * 0.012 + (Math.random() < 0.0009 ? (Math.random() * 2 - 1) * 0.5 : 0) + (s < 0.05 ? Math.sin(s * 520) * Math.exp(-s * 80) * 0.9 : 0); }
      const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = b; f.type = 'lowpass'; f.frequency.value = 3600; g.gain.setValueAtTime(0.22 * (X.volume ?? 60) / 100 + 0.02, t); g.gain.linearRampToValueAtTime(0, t + len); n.connect(f).connect(g).connect(ac.destination); n.start();
    } catch {}
  };

  /* omdraaien: na kant A stopt de muziek tot jij de plaat omdraait */
  const box = el(`<div id="flip"><div><b>Kant A is klaar</b><span></span></div><button class="btn main" data-f="go">${svg(IC.play)}<span>Draai de plaat om</span></button><button class="btn" data-f="no"><span>Tot hier</span></button></div>`); $('lib').append(box);
  box.onclick = (e) => { const f = e.target.closest('[data-f]')?.dataset.f; if (!f) return; box.classList.remove('on'); if (f === 'go') { document.querySelector('.tt')?.classList.add('turn'); setTimeout(() => document.querySelector('.tt')?.classList.remove('turn'), 1000); NEEDLE(); setTimeout(() => control('play'), 900); } };
  let prev = null, lastPos = 0; setInterval(() => { if (S.track && S.playing) { prev = S.track; lastPos = pos(); if (box.classList.contains('on')) box.classList.remove('on'); } }, 1000);
  const t0 = window.onTrack; window.onTrack = (t) => {
    const p = prev, end = p && lastPos > p.duration - 7000; t0?.(t); if (!on() || !end || !S.playing || X.shuffle) return;
    where().then(async (w) => { if (!w?.cut || w.i !== w.cut || S.track?.id !== t.id) return; await api('PUT', '/me/player/pause').catch(() => {}); await api('PUT', '/me/player/seek?position_ms=0').catch(() => {}); setPlaying(false); prev = null; box.querySelector('span').textContent = `Kant B: ${w.l.length - w.cut} nummers, ${LIB.fmtLong(w.l.slice(w.cut).reduce((s, x) => s + x.duration_ms, 0))}`; box.classList.add('on'); setTimeout(poll, 500); });
  };
  const keys = document.querySelector('#settings .keys'), opt = (label, k, d, fn) => { const r = el(`<label class="row"><span>${label}</span><input type="checkbox" ${store.get(k, d) ? 'checked' : ''}></label>`); keys.before(r); r.querySelector('input').onchange = (e) => { store.set(k, e.target.checked); fn?.(); }; };
  const host = window.chrome?.webview, ghost = () => host?.postMessage({ t: 'spook', on: store.get('spook', true) }); if (host) { opt('Spotify verborgen houden: klik op Spotify opent Afterglow', 'spook', true, ghost); ghost(); }
  opt('Zelf de plaat omdraaien na kant A', 'flip', false); opt('Naaldtik bij het opleggen', 'needle', true); opt('Avondlicht: donkere kleuren na 22 uur', 'night', true, () => THEME.again());
  const say0 = window.PAL_SAY; window.PAL_SAY = (q) => { const o = say0(q); if (/kant|omdraai|flip/.test(q)) o.unshift({ title: on() ? 'Niet meer zelf omdraaien' : 'Zelf de plaat omdraaien na kant A', sub: 'Slim', icon: AG.I.repeat, run: () => { store.set('flip', !on()); toast(on() ? 'Na kant A wacht ik tot je de plaat omdraait' : 'Platen spelen weer gewoon door'); } }); return o; };

  /* reservekopie van alles wat alleen op deze Mac staat; je Spotify-inlog gaat nooit mee */
  const MINE = ['log', 'notes', 'tiers', 'rated', 'vibeFix', 'skips', 'tafel3', 'quizBest', 'quizNummer', 'quizBand', 'cup', 'tipNo', 'fit', 'offsets', 'view2', 'shelfSort', 'home', 'flip', 'needle', 'night', 'rest', 'calm', 'spook', 'tafelSoort', 'timerPlek', 'timerKeus', 'kaal', 'metCijfer', 'krillion2', 'krilKalm', 'krilRecent', 'lijstLog', 'study', 'stil', 'shelfPick', 'lamp', 'glow', 'vorm', 'folieAf', 'stofAf', 'dagen', 'ooit', 'dagNotitie', 'cijferLog', 'regels', 'eigenMix', 'week', 'bingo', 'dagspel', 'spelRec', 'stickerPlek', 'thuis', 'wekker', 'fysiek', 'rondleiding', 'mixtapes', 'badges', 'zinnen', 'lampje', 'landen', 'stemming', 'smaakNaam', 'tempo', 'hardloop', 'duo'];
  const r = el(`<div class="row"><span>Reservekopie van dagboek, cijfers en notities</span><span class="bk"><button class="small" id="bk-save">Bewaar</button><button class="small" id="bk-load">Zet terug</button><input type="file" accept=".json" hidden></span></div>`); keys.before(r); const inp = r.querySelector('input');
  r.querySelector('#bk-save').onclick = async () => { const o = { afterglow: 1, op: new Date().toISOString() }; MINE.forEach((k) => { const v = store.get(k); if (v !== null) o[k] = v; }); const naam = `Afterglow ${new Date().toLocaleDateString('sv')}.json`;
    /* een app op het beginscherm van de iPhone kan niet gewoon downloaden: daar gaat het via het deelmenu, met Bewaar in Bestanden */
    if (window.TELEFOON && navigator.canShare) { const b = new File([JSON.stringify(o)], naam, { type: 'application/json' }); if (navigator.canShare({ files: [b] })) { try { await navigator.share({ files: [b] }); toast('Reservekopie gedeeld'); return; } catch (e) { if (e.name === 'AbortError') return; } } }
    const u = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = naam; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); toast('Reservekopie staat bij je downloads'); };
  r.querySelector('#bk-load').onclick = () => inp.click();
  inp.onchange = async () => { try { const o = JSON.parse(await inp.files[0].text()); if (!o.afterglow) throw 0; MINE.forEach((k) => { if (k in o && k !== 'log') store.set(k, o[k]); }); const have = new Set((store.get('log', [])).map((e) => e.i + e.t)); store.set('log', [...store.get('log', []), ...(o.log || []).filter((e) => !have.has(e.i + e.t))].sort((a, b) => a.t - b.t)); location.reload(); } catch { toast('Dit is geen reservekopie van Afterglow'); } };

  /* tik mee: druk op T als een regel begint, dan zoekt de tekst zelf de juiste afstelling (per apparaat onthouden) */
  let taps = [];
  window.TAP = () => {
    const L = S.lyrics; if (!S.playing || L?.kind !== 'synced') return toast('Tik mee werkt bij een nummer met meelopende tekst'); const p = pos(), l = L.lines.filter((x) => !x.gap).reduce((b, x) => (!b || Math.abs(x.t - p - S.offset) < Math.abs(b.t - p - S.offset) ? x : b), null); const d = l ? l.t - p : 9e9;
    if (Math.abs(d - S.offset) > 2500) return toast('Tik precies als een nieuwe regel begint'); taps = [...taps.filter((x) => Date.now() - x.at < 45000), { at: Date.now(), d }].slice(-4); const v = taps.map((x) => x.d).sort((a, b) => a - b), m = Math.round(v[Math.floor(v.length / 2)] / 10) * 10; setOffset(m - S.offset); toast(taps.length < 3 ? `Goed zo, tik nog ${3 - taps.length} keer mee` : `Afgesteld voor ${S.device || 'dit apparaat'}`);
  };
  addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 't' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) && !e.ctrlKey && !e.altKey && !document.querySelector('.panel.on')) window.TAP(); });
})();
