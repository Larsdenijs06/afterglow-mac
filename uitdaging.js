/* Uitdaging delen: jij speelt een ronde over je eigen platen, een vriend krijgt precies dezelfde vragen en probeert je score te verslaan.
   Alles zit in de link of in het bestand. Een vriend heeft geen Afterglow en geen account nodig. */
'use strict';
(() => {
  if (!window.SMART || !window.LIB) return;
  const OPENBAAR = ''; // het openbare adres van uitdaging.html; zolang dat er niet is, deel je een bestand
  const { IC } = LIB, { esc, svg } = AG, wie = (t) => t.a[0]?.name || '', schud = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, nr = (t) => String(t.al.m || '').match(/image\/([0-9a-f]{40})$|cover\/([0-9a-f]{32})\//)?.slice(1).find(Boolean);
  const LOGO = '<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="#fff" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"><path d="M12 34 52 14 38 52 29 38z"/><path d="M29 38 52 14"/></g></svg>';

  /* zes hoezen raden en twee keer oud tegen nieuw, elke keer van een andere artiest */
  async function maak() {
    const gezien = new Set(), l = schud((await SMART.speel()).filter((t) => nr(t) && wie(t) && t.al.n)).filter((t) => !gezien.has(wie(t)) && gezien.add(wie(t))); if (l.length < 12) return null;
    const v = l.slice(0, 6).map((t) => { const o = schud([wie(t), ...schud(l.filter((x) => x !== t)).slice(0, 3).map(wie)]); return { b: nr(t), o, g: o.indexOf(wie(t)) }; }), jaar = l.slice(6).filter((t) => +t.al.y);
    for (let i = 0; i + 1 < jaar.length && v.length < 8; i += 2) { const [a, b] = [jaar[i], jaar[i + 1]]; if (+a.al.y === +b.al.y) continue; v.push({ h: [a, b].map((t) => [`${t.al.n}, ${wie(t)}`, nr(t), +t.al.y]), g: +a.al.y < +b.al.y ? 0 : 1 }); }
    return schud(v);
  }
  const code = (d) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(d)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const alsData = (id) => fetch(id.length === 40 ? 'https://i.scdn.co/image/' + id : `https://cdn-images.dzcdn.net/images/cover/${id}/500x500-000000-80-0-0.jpg`).then((r) => r.blob()).then((b) => new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); })).catch(() => id);

  /* een los bestand: de hoezen zitten erin, dus het werkt ook zonder internet */
  async function bestand(d) {
    const v = await Promise.all(d.v.map(async (x) => (x.b ? { ...x, b: await alsData(x.b) } : { ...x, h: await Promise.all(x.h.map(async (o) => [o[0], await alsData(o[1]), o[2]])) })));
    const html = (await fetch('uitdaging.html').then((r) => r.text())).replace('/*DATA*/', () => `window.UITDAGING = ${JSON.stringify({ ...d, v }).replace(/</g, '\\u003c')};`); return new File([html], 'Muziekuitdaging.html', { type: 'text/html' });
  }
  const bewaar = (f) => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); };

  SMART.pages.uitdaging = async (later) => {
    later(() => {
      const p = LIB.page.querySelector('.uitd'); let d = null;
      const begin = async () => {
        const v = await maak(); if (!p.isConnected) return; if (!v) { p.innerHTML = '<h1>Uitdaging</h1><p class="by">Luister eerst naar minstens twaalf verschillende artiesten, dan kan ik een ronde maken.</p><div class="acts"><a class="btn" href="#/spelletjes">Andere spelletjes</a></div>'; return; }
        const c = (getComputedStyle(document.documentElement).getPropertyValue('--pop').match(/\d+/g) || []).slice(0, 3).map(Number), licht = c.length === 3 && c[0] * .3 + c[1] * .59 + c[2] * .11 > 140; d = { k: licht ? '#' + c.map((x) => x.toString(16).padStart(2, '0')).join('') : '#f2b34c', v }; p.classList.add('speelt'); p.innerHTML = `<iframe src="uitdaging.html#${code({ ...d, zelf: 1 })}" title="De uitdaging"></iframe>`; p.querySelector('iframe').focus();
      };
      const klaar = (e) => { if (!p.isConnected) return removeEventListener('message', klaar); if (e.origin !== location.origin || !e.data?.uitdaging || !d) return; d.s = e.data.uitdaging.s; uit(e.data.uitdaging.p); }; addEventListener('message', klaar);
      const uit = (per) => {
        p.classList.remove('speelt'); p.innerHTML = `<p class="hello">Uitdaging</p><h1>${d.s} punten</h1><p class="by">Je had er ${per.filter(Boolean).length} van de ${per.length} goed. Wie doet het beter?</p><form class="duo-f"><b>Zo zien je vrienden je naam</b><div><input maxlength="16" value="${esc(store.get('duo', [])[0] || '')}" placeholder="Je naam" aria-label="Je naam" autocomplete="off"><button class="btn main"><span>${OPENBAAR ? 'Deel de link' : 'Deel de uitdaging'}</span></button><button class="btn" type="button" data-weer><span>Nieuwe ronde</span></button></div></form><p class="note"></p>`;
        const note = p.querySelector('.note'); note.textContent = OPENBAAR ? 'Je vriend opent de link in zijn browser en krijgt dezelfde vragen.' : 'Je krijgt een bestand om door te sturen. Je vriend opent het in een browser op zijn computer of Android-telefoon.';
        p.querySelector('[data-weer]').onclick = begin; p.querySelector('form').onsubmit = async (e) => {
          e.preventDefault(); const n = p.querySelector('input').value.trim(), duo = store.get('duo', ['', '']); duo[0] = n; store.set('duo', duo); d.n = n;
          if (OPENBAAR) { const u = `${OPENBAAR}#${code(d)}`, t = `Ik had ${d.s} punten. Kun jij dat verslaan?`; if (document.documentElement.classList.contains('telefoon') && navigator.share) return navigator.share({ text: t, url: u }).catch(() => {}); await navigator.clipboard.writeText(`${t} ${u}`); return toast('De link is gekopieerd. Plak hem in een bericht.', 4000); }
          const f = await bestand(d); if (document.documentElement.classList.contains('telefoon') && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] }).catch(() => {}); bewaar(f); toast('Muziekuitdaging.html staat bij je downloads', 4500);
        };
      };
      p.querySelector('[data-start]').onclick = begin;
    });
    return `<section class="quiz uitd"><i class="slogo-v groot" style="background:#7a4fd0">${LOGO}</i><h1>Uitdaging</h1><p class="by">Speel acht vragen over je platen en stuur ze door. Je vriend krijgt dezelfde ronde en probeert je score te verslaan.</p><div class="acts"><button class="btn main" data-start>${svg(IC.play)}<span>Begin</span></button><a class="btn" href="#/spelletjes">Andere spelletjes</a></div></section>`;
  };
  const m0 = SMART.pages.spelletjes; SMART.pages.spelletjes = async (later, p) => { const h = await m0(later, p), i = h.lastIndexOf('</div></section>'); return h.slice(0, i) + `<a class="sp-k" href="#/uitdaging"><span class="sp-h" style="background:#7a4fd0">${LOGO}</span><b>Uitdaging</b><span>Stuur een ronde door. Wie van je vrienden verslaat je score?</span></a>` + h.slice(i); };
  const say0 = window.PAL_SAY; window.PAL_SAY = (q) => { const o = say0(q); if (/^(uitd|vriend|daag)/.test(q)) o.push({ title: 'Uitdaging', sub: 'Spel', icon: AG.I.dice, run: () => { location.hash = '#/uitdaging'; } }); return o; };
})();
