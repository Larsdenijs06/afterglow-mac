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
  let kast = null, bezig = false, van = '', stand = '', groot = false; const hier = () => /^#\/mijnkast\b/.test(location.hash), lib = document.getElementById('lib'), main = document.getElementById('main');
  /* 3D op het startscherm: de kast vult het beeld, het menu blijft links en je platen, nummers en playlists staan ernaast */
  const wil = () => !!store.get('kast3d', !!store.get('mijnkast')), begin = () => /^#?\/?$/.test(location.hash), thuis = () => wil() && !!document.getElementById('desk');
  const zet3d = (aan) => { store.set('kast3d', aan); kijk(); main.scrollTop = 0; };
  const dicht = () => { if (van && van !== location.hash) history.back(); else location.hash = '#/'; };
  function toon() {
    const c = document.body.classList; c.toggle('kast-open', stand === 'vol'); c.toggle('kast-thuis', stand === 'thuis'); c.toggle('kast-platen', stand === 'thuis' && store.get('kastPlaten', false)); c.toggle('kast-balk', stand === 'thuis' && !store.get('kastDoor', true)); vak.querySelector('.kb-platen')?.setAttribute('aria-expanded', store.get('kastPlaten', false)); const plek = stand === 'thuis' ? lib : document.body; if (vak.parentNode !== plek) plek.append(vak); vak.hidden = !stand;
    if (kast) { kast.host.dicht = stand === 'vol' ? dicht : null; if (!kast.d3.neer) { /* de naald raakt de plaat: hetzelfde korte geluid als bij het opleggen, nooit dubbel en niet bij het openen */ const t0 = Date.now(), nd = window.NEEDLE; let laatst = 0; window.NEEDLE = (...a) => { laatst = Date.now(); return nd?.(...a); }; kast.d3.neer = () => { if (stand && Date.now() - laatst > 6000 && Date.now() - t0 > 4000) window.NEEDLE(); }; } const wv = stand === 'thuis' && !window.TELEFOON ? [c.contains('kast-balk') ? 0 : 44, -62] : null; if (String(kast.d3.verschuif || '') !== String(wv || '')) { kast.d3.verschuif = wv; requestAnimationFrame(() => { if (!kast) return; kast.d3.maat(); if (kast.d3.tekstNu) kast.d3.schrijfNu(); kast.d3.vuil = true; }); } if (stand !== 'vol' && !kast.q('.mk-paneel').hidden) kast.paneel(false); } schuif();
  }
  const platen = (aan) => { store.set('kastPlaten', aan); toon(); };
  function schuif() { const y = stand === 'thuis' ? main.scrollTop : 0; vak.style.transform = y ? `translateY(${-y}px)` : ''; document.body.classList.toggle('kast-op', stand === 'thuis' && y < innerHeight * 0.5); if (kast) kast.d3.rust = !stand || y > innerHeight || document.body.classList.contains('mini-mode'); }
  function meet() { const d = document.querySelector('.desk'); if (stand !== 'thuis' || !d) return; const h = d.parentNode; document.body.style.setProperty('--balk', main.offsetWidth - main.clientWidth + 'px'); d.style.setProperty('--rand', main.clientWidth - h.offsetLeft - h.offsetWidth + 'px'); d.style.setProperty('--boven', h.offsetTop + 'px'); } // zonder de schuif van de overgang mee te meten
  main.addEventListener('scroll', schuif, { passive: true }); addEventListener('resize', meet); vak.addEventListener('wheel', (e) => { if (stand === 'thuis' && !e.target.closest('.mk-paneel, .mk-vel')) main.scrollTop += e.deltaY; }, { passive: true });
  window.KAST3D = { boven: (x, y) => { const op = stand === 'thuis' && !!kast && document.elementFromPoint(x, y)?.closest('#mijnkast') && kast.d3.raak(x, y) === 'speler'; kast?.d3.merk(op ? 'speler' : null); return !!op; }, los: () => kast?.d3.merk(null) };
  async function open() {
    if (kast || bezig) return; bezig = true;
    try { const { MijnKast } = await import(basis + 'mijnkast.js'); if (!stand) return; onthoud();
      kast = new MijnKast(vak, { taal: 'nl', lees: (k) => store.get(k), bewaar: (k, v) => store.set(k, v), nu, stapel, titels: () => { const uit = [], l = window.SMART?.log() || []; for (let i = l.length - 1; i >= 0 && i > l.length - 400 && uit.length < 18; i--) { const n = l[i].n || l[i].name, a = l[i].a?.[0]?.name; if (typeof n === 'string' && !uit.some((x) => x[0] === n)) uit.push([n, typeof a === 'string' ? a : '']); } return uit; }, eigenStapel: true, doe: (a) => { window.activateAudio?.(); control({ vorige: 'prev', wissel: 'toggle', volgende: 'next' }[a]); }, open: (u) => window.open(u, '_blank', 'noopener'), dicht, plaat: () => { const i = S.track?.albumId; if (i) location.hash = '#/album/' + i; }, knoppen: true, zuinig: matchMedia('(pointer: coarse)').matches, bureau: host && { aan: () => muur.aan, zet: (on) => { muur.aan = on; stuur('muur', { on }); deel(true); }, schermen: () => muur.lijst, scherm: (id, on) => stuur('muurop', { id, on }) }, genius: () => store.get('genius', ''), geniusZet: (s) => store.set('genius', s), extra: { naam: 'Startscherm', lijst: [{ id: 'balk', naam: 'Menu links doorzichtig', aan: () => store.get('kastDoor', true), zet: (v) => { store.set('kastDoor', v); toon(); } }, { id: 'platen', naam: 'Mijn platen ernaast', aan: () => store.get('kastPlaten', false), zet: platen }, { id: 'om', naam: 'Plaat omdraaien bij de andere kant', aan: () => store.get('kastOm', true), zet: (v) => { store.set('kastOm', v); if (v) kast?.d3.draaiOm(); } }] } });
      const b = AG.el('<div><button class="mk-kn kb-platen" title="Je platen, nummers en playlists"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4v16M9 4v16M13 4v16M16.500 4.500l4 15"/></svg><span>Mijn platen</span></button><button class="mk-kn kb-groot" title="Volledig scherm" aria-label="Volledig scherm"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg></button><button class="mk-kn kb-2d" title="Terug naar de gewone draaitafel">2D</button></div>'); const pl = b.firstElementChild; kast.q('.mk-boven').prepend(pl); pl.onclick = () => platen(!store.get('kastPlaten', false)); kast.q('[data-mk=pas]').after(...b.children); vak.querySelector('.kb-groot').onclick = () => { groot = true; location.hash = '#/mijnkast'; }; vak.querySelector('.kb-2d').onclick = () => zet3d(false); toon();
    } catch (e) { console.warn(e); toast('Mijn kast kon niet openen. Probeer het opnieuw.'); if (stand === 'vol') dicht(); else { store.set('kast3d', false); stand = ''; toon(); } } finally { bezig = false; }
  }
  function kijk() {
    if (hier() && !groot) { store.set('kast3d', true); naarTafel = true; location.replace('#/'); return; } if (!hier()) { groot = false; van = location.hash || '#/'; }
    if (naarTafel && begin()) { const t = document.getElementById('to-desk'); if (t) { naarTafel = false; t.click(); return; } if (document.getElementById('desk')) naarTafel = false; }
    const rij = document.querySelector('.desk .tabs.quiet'); if (rij && !rij.querySelector('#t-3d')) { const b = AG.el('<button id="t-3d">3D</button>'); b.onclick = () => zet3d(true); rij.prepend(b); }
    const dk = document.querySelector('.desk'); if (dk && !dk.querySelector('#t-dicht')) { const x = AG.el('<button id="t-dicht" title="Sluiten" aria-label="Lijst sluiten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'); x.onclick = () => platen(false); dk.append(x); }
    const n = hier() ? 'vol' : thuis() ? 'thuis' : ''; if (n !== stand) { stand = n; toon(); } if (n === 'thuis') meet(); if (n) open();
  }
  let naarTafel = false, straks = 0; addEventListener('hashchange', kijk); new MutationObserver(() => { straks ||= requestAnimationFrame(() => { straks = 0; kijk(); }); }).observe(document.getElementById('page'), { childList: true, subtree: true }); setTimeout(kijk); setInterval(schuif, 700);

  /* ---------- kant A is uit: de plaat wordt omgedraaid ---------- */
  let kantNu = null; const vorigNr = window.onTrack; window.onTrack = async (t) => { vorigNr?.(t); const w = await window.SIDE?.().catch(() => null); if (S.track !== t && S.track?.id !== t?.id) return; const was = kantNu; kantNu = w?.side ? { id: w.a.id || w.a.uri, side: w.side } : null; if (was && kantNu && was.id === kantNu.id && was.side !== kantNu.side && stand && store.get('kastOm', true)) kast?.d3.draaiOm(); };

  /* ---------- op het bureaublad (alleen in het Windows-programma) ---------- */
  const muur = { aan: false, lijst: [] }; let gestuurd = '';
  const deel = (toch) => { if (!muur.aan) return; const n = nu(), s = JSON.stringify([n.n, n.a, n.hoes, n.speelt, Math.round((Date.now() - pos()) / 3000), stapel()]); if (!toch && s === gestuurd) return; gestuurd = s; stuur('muurdata', { ...n, voort: 0, pos: pos(), op: Date.now(), duur: S.track?.duration || 0, stapel: stapel() }); };
  if (host) { host.addEventListener('message', (e) => { const m = e.data; if (m?.t !== 'muur') return; muur.aan = !!m.aan; muur.lijst = m.lijst || []; if (m.fout) toast('Op dit bureaublad lukt het niet'); deel(true); }); setInterval(deel, 1000); stuur('muurklaar'); }

  /* ---------- de weg ernaartoe ---------- */
  SMART.pages.mijnkast = async () => '<section></section>';
  const kn = AG.el(`<button id="btn-kast" title="Mijn kast in 3D">${IC}</button>`); document.getElementById('btn-full').before(kn); kn.onclick = () => { location.hash = '#/mijnkast'; };
  const say = window.PAL_SAY; window.PAL_SAY = (q) => { const o = say?.(q) || []; if (/kast|foto|3d|kamer|lamp|bureaublad|draaitafel|weetje/.test(q)) o.push({ title: 'Mijn kast in 3D', sub: 'Pagina', icon: IC, run: () => { location.hash = '#/mijnkast'; } }); return o; };
})();
