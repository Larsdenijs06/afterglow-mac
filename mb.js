/* MusicBrainz: een open muziekencyclopedie die hoogstens een vraag per seconde toelaat. Alle vragen van Afterglow gaan daarom door deze ene rij.
   Wat jij nu wilt zien (eerst: true) gaat voor. Zegt MusicBrainz dat het druk is, dan wachten we echt, en steeds iets langer. */
'use strict';
window.MB = (() => {
  const TUSSEN = 1150, PAUZE = [2500, 6000, 12000, 45000, 180000], voor = [], rustig = []; let bezig = false, mis = 0, tot = 0;
  const slaap = (ms) => new Promise((r) => setTimeout(r, ms)), vol = () => Object.assign(new Error('MusicBrainz is druk'), { druk: true });
  async function haal(pad) {
    const r = await fetch('https://musicbrainz.org/ws/2/' + pad + (pad.includes('?') ? '&' : '?') + 'fmt=json').catch(() => null); // een weigering komt soms zonder toestemming voor webpagina's terug, en telt dan ook als druk
    if (!r || r.status === 503 || r.status === 429) { tot = Date.now() + Math.max((+r?.headers.get('Retry-After') || 0) * 1000, PAUZE[Math.min(mis++, PAUZE.length - 1)]); throw vol(); }
    mis = 0; if (!r.ok) throw new Error('MusicBrainz ' + r.status); return r.json();
  }
  async function loop() {
    if (bezig) return; bezig = true;
    while (voor.length || rustig.length) {
      const over = tot - Date.now();
      if (over > 0) { // lange pauze: de achtergrond stopt ermee en vraagt het een andere keer weer
        if (over > 15000) { rustig.splice(0).forEach((v) => v.nee(vol())); if (!voor.length) break; voor.splice(0).forEach((v) => v.nee(vol())); break; }
        await slaap(over);
      }
      const v = voor.shift() || rustig.shift(); if (!v) break;
      try { v.ja(await haal(v.pad)); } catch (e) { if (e.druk && ++v.n < (v.eerst ? 4 : 2)) (v.eerst ? voor : rustig).unshift(v); else v.nee(e); }
      await slaap(TUSSEN);
    }
    bezig = false; if (voor.length || rustig.length) loop();
  }
  const vraag = (pad, { eerst = false } = {}) => new Promise((ja, nee) => { if (tot - Date.now() > 15000) return nee(vol()); (eerst ? voor : rustig).push({ pad, eerst, ja, nee, n: 0 }); loop(); });
  return { vraag, zoek: (s) => encodeURIComponent(String(s).replace(/["\\]/g, ' ')), druk: () => tot > Date.now() };
})();
