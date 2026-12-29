/* Deezer geeft websites geen gewoon antwoord, wel via een los script. */
'use strict';
(() => {
  const echt = window.fetch.bind(window); let n = 0;
  const dz = (pad) => new Promise((ok, nee) => {
    const naam = '__dz' + ++n, s = document.createElement('script'), klaar = () => { clearTimeout(t); delete window[naam]; s.remove(); }, t = setTimeout(() => { klaar(); window[naam] = () => {}; nee(new TypeError('Deezer antwoordt niet')); }, 9000);
    window[naam] = (j) => { klaar(); ok(new Response(JSON.stringify(j), { status: 200, headers: { 'Content-Type': 'application/json' } })); };
    s.onerror = () => { klaar(); nee(new TypeError('Deezer antwoordt niet')); }; s.src = 'https://api.deezer.com/' + pad + (pad.includes('?') ? '&' : '?') + 'output=jsonp&callback=' + naam; document.head.append(s);
  });
  window.fetch = (u, o) => (typeof u === 'string' && u.startsWith('/dz/') ? dz(u.slice(4)) : echt(u, o));
})();
