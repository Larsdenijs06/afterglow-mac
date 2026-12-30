/* Mijn kast: jouw kast in 3D, met wat er nu speelt. Het beeld zelf staat in de map kast, hier zit de koppeling met Afterglow. */
'use strict';
(() => {
  const basis = new URL('kast/', document.currentScript.src).href, host = window.chrome?.webview, stuur = (t, o = {}) => host?.postMessage({ t, ...o }), IC = '<svg viewBox="0 0 24 24"><path d="M3 9h18v2h-1v8h-2v-2H6v2H4v-8H3zm3 2v4h5v-4zm7 0v4h5v-4zM7 3h6v5H7zm9 1a2 2 0 0 1 2 2v2h-4V6a2 2 0 0 1 2-2z"/></svg>';
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: basis + 'mijnkast.css' })); const vak = document.createElement('div'); vak.id = 'mijnkast'; vak.hidden = true; document.body.append(vak);
  /* de platen die je hiervoor draaide, nieuwste eerst. Op naam, want dezelfde hoes heeft soms twee adressen */
  const net = []; let laatst = null;
  const onthoud = () => { const t = S.track; if (!t || t.episode || !t.art || (laatst && laatst.n === t.album)) return; if (laatst) net.unshift(laatst); laatst = { n: t.album, m: t.art }; if (net.length > 8) net.length = 8; };
  const stapel = () => { const uit = new Map(), nu = S.track?.album, erbij = (n, m) => { if (m && n !== nu && !uit.has(n) && uit.size < 4) uit.set(n, m); }; net.forEach((x) => erbij(x.n, x.m)); const l = window.SMART?.log() || []; for (let i = l.length - 1; i >= 0 && i > l.length - 600 && uit.size < 4; i--) erbij(l[i].al?.n, l[i].al?.m); return [...uit.values()]; };
  const nu = () => { const t = S.track; return t ? { on: true, n: t.name, a: t.artists.join(', '), aa: t.artists[0], al: t.album, hoes: t.art, speelt: S.playing, voort: t.duration ? pos() / t.duration : 0 } : { on: false }; };
  const t0 = window.onTrack; window.onTrack = (t) => { t0?.(t); onthoud(); };

  /* ---------- openen en sluiten ---------- */
  let kast = null, bezig = false, van = ''; const hier = () => /^#\/mijnkast\b/.test(location.hash);
  const dicht = () => { if (van && van !== location.hash) history.back(); else location.hash = '#/'; };
  async function open() {
    if (kast || bezig) return; bezig = true; vak.hidden = false; document.body.classList.add('kast-open');
    try { const { MijnKast } = await import(basis + 'mijnkast.js'); if (!hier()) return; onthoud();
      kast = new MijnKast(vak, { taal: 'nl', lees: (k) => store.get(k), bewaar: (k, v) => store.set(k, v), nu, stapel, eigenStapel: true, doe: (a) => { window.activateAudio?.(); control({ vorige: 'prev', wissel: 'toggle', volgende: 'next' }[a]); }, open: (u) => window.open(u, '_blank', 'noopener'), dicht, plaat: () => { const i = S.track?.albumId; if (i) location.hash = '#/album/' + i; }, knoppen: true, zuinig: matchMedia('(pointer: coarse)').matches, bureau: host && { aan: () => muur.aan, zet: (on) => { muur.aan = on; stuur('muur', { on }); deel(true); }, schermen: () => muur.lijst, scherm: (id, on) => stuur('muurop', { id, on }) } });
    } catch (e) { console.warn(e); toast('Mijn kast kon niet openen. Probeer het opnieuw.'); dicht(); } finally { bezig = false; if (!hier()) sluit(); }
  }
  function sluit() { kast?.weg(); kast = null; vak.hidden = true; document.body.classList.remove('kast-open'); }
  const kijk = () => { if (hier()) open(); else { van = location.hash || '#/'; if (kast) sluit(); } }; addEventListener('hashchange', kijk); van = hier() ? '' : location.hash || '#/'; kijk();
  setInterval(() => { if (kast) kast.d3.rust = document.body.classList.contains('mini-mode'); }, 700);

  /* ---------- op het bureaublad (alleen in het Windows-programma) ---------- */
  const muur = { aan: false, lijst: [] }; let gestuurd = '';
  const deel = (toch) => { if (!muur.aan) return; const n = nu(), s = JSON.stringify([n.n, n.a, n.hoes, n.speelt, Math.round((Date.now() - pos()) / 3000), stapel()]); if (!toch && s === gestuurd) return; gestuurd = s; stuur('muurdata', { ...n, voort: 0, pos: pos(), op: Date.now(), duur: S.track?.duration || 0, stapel: stapel() }); };
  if (host) { host.addEventListener('message', (e) => { const m = e.data; if (m?.t !== 'muur') return; muur.aan = !!m.aan; muur.lijst = m.lijst || []; if (m.fout) toast('Op dit bureaublad lukt het niet'); deel(true); }); setInterval(deel, 1000); stuur('muurklaar'); }

  /* ---------- de weg ernaartoe ---------- */
  SMART.pages.mijnkast = async () => '<section></section>';
  const kn = AG.el(`<button id="btn-kast" title="Mijn kast in 3D">${IC}</button>`); document.getElementById('btn-full').before(kn); kn.onclick = () => { location.hash = '#/mijnkast'; };
  const say = window.PAL_SAY; window.PAL_SAY = (q) => { const o = say?.(q) || []; if (/kast|foto|3d|kamer|lamp|bureaublad|draaitafel|weetje/.test(q)) o.push({ title: 'Mijn kast in 3D', sub: 'Pagina', icon: IC, run: () => { location.hash = '#/mijnkast'; } }); return o; };
})();
