/* Muziek-Krillion: zeven rondes, steeds iets noemen dat klopt maar dat bijna niemand noemt. Hoe onbekender, hoe dieper je plaat door de jukebox valt.
   Algemene vragen komen uit krillijst.js (Wikidata), nummers en bandnamen worden nagekeken bij Deezer. De tekening staat in krilscene.js. */
'use strict';
(() => {
  if (!window.SMART) return;
  const { esc } = AG, slaap = (ms) => new Promise((r) => setTimeout(r, ms)), kies = (l) => l[Math.floor(Math.random() * l.length)], TIJD = 25000;

  /* ---------- Deezer vragen: null betekent geen verbinding ---------- */
  const mem = new Map();
  const dz = async (p) => { if (mem.has(p)) return mem.get(p); for (let i = 0; i < 3; i++) { const j = await fetch('/dz/' + p).then((r) => (r.ok ? r.json() : null)).catch(() => null); if (j && !j.error) { const l = j.data || []; if (mem.size > 150) mem.clear(); mem.set(p, l); return l; } if (j?.error && j.error.code !== 4) return []; await slaap(500 * (i + 1)); } return null; };
  const Q = encodeURIComponent;

  /* ---------- namen vergelijken, met ruimte voor typefouten ---------- */
  const plat = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/(\p{L})!(?=\p{L})/gu, '$1i').replace(/\$(?=\p{L})/gu, 's').replace(/&/g, ' and ');
  const kern = (x) => plat(x).replace(/\s*[([].*?[)\]]/g, '').replace(/\s+-\s+.*(remaster|live|version|edit|mono|stereo|mix|demo|deluxe|edition).*$/, '').replace(/\s+(feat|ft)\.?\s.*$/, '') || plat(x);
  const woorden = (x) => kern(x).replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const schoon = (x) => { const w = woorden(x); if (w.length > 1 && /^(the|de|het|a|een)$/.test(w[0])) w.shift(); return w.join(''); };
  const afstand = (a, b) => { let r = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(r[j] + 1, n[j - 1] + 1, r[j - 1] + (a[i - 1] !== b[j - 1])); r = n; } return r[b.length]; };
  const gelijk = (a, b) => !!a && !!b && (a === b || Math.min(a.length, b.length) > 4 && Math.abs(a.length - b.length) < 4 && afstand(a, b) <= Math.floor(Math.max(a.length, b.length) / 6 + 0.35));
  /* precies goed, los van hoofdletters, accenten, lidwoorden en leestekens. De band erbij typen mag ook, in elke volgorde */
  const klopt = (ant, titel, door) => { const a = schoon(ant), t = schoon(titel), d = schoon(door); return !!a && (a === t || !!d && [t + d, d + t, t + 'van' + d, t + 'by' + d].includes(a)); };
  /* zoals het klinkt: talullah en tallulah worden hetzelfde */
  const klank = (x) => x.replace(/ph/g, 'f').replace(/[td]h/g, 't').replace(/sch/g, 'sk').replace(/ck|c(?!h)|q/g, 'k').replace(/x/g, 'ks').replace(/z/g, 's').replace(/ij|ie|ee|ea|y/g, 'i').replace(/ou|oo|oe|au|ow/g, 'u').replace(/w/g, 'v').replace(/(?<=.)h/g, '').replace(/(.)\1+/g, '$1');
  /* hoeveel lijkt dit erop, van 0 tot 1? Schrijffouten, klank, een los stuk van de naam en de band erbij tellen allemaal */
  let vaag = false, zeker = 0; // vaag: er is maar een klein stukje van een naam getypt. zeker: hoe goed het laatste voorstel past
  const lijkt = (ant, ...namen) => {
    const a = schoon(ant), ak = klank(a), aw = woorden(ant).filter((w) => !/^(the|de|het|a|een|van|by|of|and|en)$/.test(w)); if (a.length < 3) return 0; let top = 0;
    for (const naam of namen) { const t = schoon(naam); if (!t) continue; const lang = Math.max(a.length, t.length); let v = 0;
      if (Math.abs(a.length - t.length) <= lang * 0.4) { const e = afstand(a, t), k = afstand(ak, klank(t)); v = lang < 5 ? (Math.min(e, k + 1) <= 1 ? 0.83 : 0) : 1 - Math.min(e, k + 0.4) / lang; if ((v < 0.8 || lang < 5) && ak[0] !== klank(t)[0]) v = 0; }
      if (a.length > 3) { const tw = woorden(naam), raak = (w) => tw.some((u) => u === w || w.length > 3 && klank(u) === klank(w) || w.length > 4 && afstand(w, u) <= Math.ceil(w.length / 5)); if (t.startsWith(a) || tw.length > aw.length && aw.length && aw.every(raak)) { const deel = a.length / t.length; if (deel >= (aw.length > 1 ? 0.38 : 0.6)) v = Math.max(v, 0.67 + 0.27 * Math.min(1, deel)); else vaag = true; } }
      if (t.length > 4 && a.includes(t) && t.length > a.length * 0.45) v = Math.max(v, 0.66 + 0.2 * t.length / a.length); if (v > top) top = v; }
    return top;
  };
  const GENOEG = 0.7, METEEN = 0.82, nee = new Set(); // nee: waar je bij "Bedoel je …?" nee op zei
  const beste = (l, ant, namen, sleutel) => { let v = null, top = GENOEG - 1e-9; for (const x of l) { if (nee.has(sleutel(x)) || x.door && lijkt(ant, x.door) > 0.66 && lijkt(ant, x.n) < 0.55) continue; const p = lijkt(ant, ...namen(x)); if (p > top) { top = p; v = x; } } if (v) zeker = top; return v; };
  const metBand = (x) => [x.n, x.n + ' ' + x.door, x.door + ' ' + x.n], langste = (ant) => woorden(ant).sort((x, y) => y.length - x.length)[0] || '';
  const NEP = /karaoke|tribute|made famous|in the style of|originally performed|instrumental version|cover band|ringtone|8.?bit|lullaby/i;

  /* ---------- punten: 10 voor wat iedereen kent, 100 voor wat bijna niemand noemt ---------- */
  const grens = (n) => Math.max(10, Math.min(100, Math.round(n)));
  const opPlek = (i, n) => grens(10 + 85 * Math.pow(i / Math.max(1, n - 1), 0.7)), opRang = (r) => grens(100 - 90 * (r - 150000) / 750000), opFans = (f) => grens(100 - 90 * (Math.log10(Math.max(1, f)) - 2.9) / 3.9);
  /* vaste scores: vijf platen */
  const PLATEN = [{ k: 'zwart', n: 'Zwarte plaat', een: 'een zwarte plaat', p: 10 }, { k: 'zilver', n: 'Zilveren plaat', een: 'een zilveren plaat', p: 25 }, { k: 'goud', n: 'Gouden plaat', een: 'een gouden plaat', p: 50 }, { k: 'platina', n: 'Platina plaat', een: 'een platina plaat', p: 75 }, { k: 'diamant', n: 'Diamanten plaat', een: 'een diamanten plaat', p: 100 }, { k: 'vinyljoen', n: 'Eén op de vinyljoen', een: 'één op de vinyljoen', p: 250 }];
  /* de allerzeldzaamste: alleen de onbekendste 3% van een lijst. Nederland, België en festivals doen niet mee: die lijsten gaan uit van wereldwijde bekendheid, en hier kent men juist die namen wel */
  const UNIEK = 5, isUniek = (i, n) => n >= 30 && i >= n - Math.max(1, Math.round(n * 0.03));
  const laagVan = (v) => (v.uniek ? UNIEK : null) ?? v.t ?? (v.p < 25 ? 0 : v.p < 45 ? 1 : v.p < 65 ? 2 : v.p < 88 ? 3 : 4), plekLaag = (i, n) => { const f = Math.log(1 + i) / Math.log(1 + n); return f < 0.45 ? 0 : f < 0.62 ? 1 : f < 0.76 ? 2 : f < 0.89 ? 3 : 4; };

  /* ---------- de vragen ---------- */
  const BEKEND = ['The Beatles', 'Queen', 'The Rolling Stones', 'Pink Floyd', 'Led Zeppelin', 'David Bowie', 'Radiohead', 'Nirvana', 'U2', 'Coldplay', 'ABBA', 'Fleetwood Mac', 'Bruce Springsteen', 'Michael Jackson', 'Madonna', 'Prince', 'Bob Dylan', 'The Doors', 'Metallica', 'AC/DC', 'Foo Fighters', 'Red Hot Chili Peppers', 'Pearl Jam', 'Oasis', 'Blur', 'Muse', 'The Cure', 'Depeche Mode', 'R.E.M.', 'The Smiths', 'Arctic Monkeys', 'The Strokes', 'Green Day', 'Kings of Leon', 'Editors', 'Placebo', 'Eminem', 'Kanye West', 'Beyoncé', 'Rihanna', 'Adele', 'Taylor Swift', 'Lady Gaga', 'Stevie Wonder', 'Elton John', 'Billy Joel', 'Bob Marley & The Wailers', 'Johnny Cash', 'Dire Straits', 'The Police', 'Simon & Garfunkel', 'Daft Punk', 'Gorillaz', 'Massive Attack', 'BLØF', 'Doe Maar', 'De Dijk', 'Golden Earring', 'Within Temptation', 'Tame Impala', 'Bruno Mars', 'Ed Sheeran', 'Justin Bieber', 'Katy Perry', 'Britney Spears', 'Whitney Houston', 'Mariah Carey', 'George Michael', 'Phil Collins', 'Genesis', 'Tina Turner', 'Cher', 'Bon Jovi', 'Guns N\' Roses', 'Iron Maiden', 'Linkin Park', 'The Killers', 'Imagine Dragons', 'Marco Borsato', 'André Hazes', 'Anouk', 'Kensington', 'Stromae', 'Drake', 'Jay-Z', 'Kendrick Lamar', 'Billie Eilish', 'Amy Winehouse', 'Elvis Presley', 'Marvin Gaye', 'Aretha Franklin', 'Earth, Wind & Fire', 'Bee Gees', 'Eagles', 'The Beach Boys', 'The Who'];
  const W = (s) => new Set(s.split(' ')), KLEUR = W('rood rode red blauw blauwe blue groen groene green geel gele yellow oranje orange paars paarse purple violet roze pink zwart zwarte black wit witte white grijs grijze grey gray bruin bruine brown goud gouden gold golden zilver zilveren silver crimson scarlet indigo magenta turquoise');
  const DIER = W('monkey monkeys beatle beatles eagle eagles animal animals turtle turtles scorpion scorpions wolf wolves foxes fox bear bears panda bird birds byrds crow crowes crows pigeon pigeons cat cats dog dogs hond honden kat katten tiger tigers lion lions horse horses paard buffalo elephant snake whitesnake raven ravens owl hawk hawks falcon rat rats ratt mouse mice pig pigs cow cows bull bulls bee bees gees butterfly fly spider spiders spin shark whale penguin penguins swan swans duck goose gull seagulls gorilla gorillas gorillaz ape apes kangaroo frog frogs rabbit rabbits hare fish vis deer deerhunter hornet insects cricket crickets seal squirrel mastodon badger beaver otter pelican flamingo flamingos dove doves eels eel phoenix dinosaur unicorn vogel vogels leeuw beer beren wolfmother caribou cocker crocodiles alligator lizard bunny bunnymen pony ponies stallion ant ants');
  const TEL = W('one two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty hundred thousand million first second third een twee drie vier vijf zes zeven acht negen tien elf twaalf twintig honderd duizend eerste tweede derde'), CIJFER = (l) => l.some((w) => /\d/.test(w) || TEL.has(w));
  const NW = [['love', 'liefde'], ['night', 'nacht'], ['blue', 'blauw'], ['rain', 'regen'], ['sun', 'zon'], ['moon', 'maan'], ['fire', 'vuur'], ['heart', 'hart'], ['girl', 'meisje'], ['boy', 'jongen'], ['home', 'thuis'], ['dance', 'dans'], ['time', 'tijd'], ['world', 'wereld'], ['summer', 'zomer'], ['baby'], ['dream', 'droom'], ['river', 'rivier'], ['road', 'weg'], ['black', 'zwart'], ['white', 'wit'], ['angel', 'engel'], ['heaven', 'hemel'], ['hell', 'hel'], ['money', 'geld'], ['king', 'koning'], ['queen', 'koningin'], ['sunday', 'zondag'], ['star', 'ster'], ['water'], ['life', 'leven'], ['light', 'licht'], ['house', 'huis'], ['eyes', 'ogen'], ['man'], ['woman', 'vrouw'], ['day', 'dag'], ['sky', 'lucht'], ['train', 'trein'], ['car', 'auto'], ['radio'], ['city', 'stad'], ['street', 'straat'], ['crazy', 'gek'], ['alone', 'alleen'], ['goodbye'], ['red', 'rood'], ['gold', 'goud'], ['paradise', 'paradijs'], ['wind']];
  const LETTERS = 'ABCDEFGHIJKLMNOPRSTUVWYZ'.split('');
  const recent = store.get('krilRecent', []); // de laatste vragen, zodat je niet steeds dezelfde krijgt
  async function band() {
    const naam = kies(BEKEND), l = await dz(`search/artist?limit=5&q=${Q(naam)}`); if (!l) return null;
    const a = l.filter((x) => schoon(x.name) === schoon(naam)).sort((x, y) => y.nb_fan - x.nb_fan)[0]; return a && a.nb_fan > 3000 ? { id: a.id, naam } : false;
  }
  const rij = (l, naam, getal) => { const m = new Map(); l.forEach((x) => { const k = schoon(naam(x)); if (k && (!m.has(k) || getal(x) > getal(m.get(k)))) m.set(k, x); }); return [...m.values()].sort((x, y) => getal(y) - getal(x)); };
  const alsNummer = (x, p) => ({ k: 'n' + schoon(x.title_short || x.title) + schoon(x.artist.name), n: x.title_short || x.title, door: x.artist.name, h: x.album?.cover_medium, p });

  const MAAK = {
    /* een nummer van een band: de plek in hun meest beluisterde nummers bepaalt de punten */
    async nummer() {
      const b = await band(); if (!b) return b; const top = await dz(`artist/${b.id}/top?limit=100`); if (!top) return null; const l = rij(top.filter((x) => x.artist.id === b.id && !NEP.test(x.title)), (x) => x.title_short || x.title, (x) => x.rank); if (l.length < 15) return false;
      const uit = l.map((x, i) => alsNummer(x, opPlek(i, l.length)));
      return { id: 'nummer' + b.id, tekst: `Noem een nummer van <b>${esc(b.naam)}</b>`, hint: 'Titel van het nummer', vb: uit, kijk: async (ant) => {
        const v = uit.find((x) => klopt(ant, x.n, b.naam)); if (v) return v;
        const s = await dz(`search/track?limit=25&q=${Q(`artist:"${b.naam}" track:"${ant}"`)}`), t = await dz(`search/track?limit=25&q=${Q(b.naam + ' ' + ant)}`), los = await dz(`search/track?limit=25&q=${Q(ant)}`); if (!s || !t || !los) return null;
        const alle = [...s, ...t, ...los].filter((x) => !NEP.test(x.title + x.artist.name) && klopt(ant, x.title_short || x.title, b.naam)), goed = alle.filter((x) => x.artist.id === b.id || schoon(x.artist.name) === schoon(b.naam)).sort((x, y) => y.rank - x.rank)[0];
        if (goed) return { ...alsNummer(goed, goed.rank < l[l.length - 1].rank * 0.75 ? 100 : 96), uniek: l.length > 60 && goed.rank < l[l.length - 1].rank * 0.12 };
        const extra = await dz(`search/track?limit=50&q=${Q(b.naam + ' ' + langste(ant).slice(0, 4))}`) || [], eigen = rij([...s, ...t, ...los, ...extra].filter((x) => x.artist.id === b.id && !NEP.test(x.title)), (x) => x.title_short || x.title, (x) => x.rank).map((x) => alsNummer(x, 96)), bijna = beste([...uit, ...eigen], ant, metBand, (x) => x.k); if (bijna) return { bedoel: bijna };
        const ander = alle.sort((x, y) => y.rank - x.rank)[0]; return { fout: ander ? `Dat ken ik wel van ${ander.artist.name}, maar niet van ${b.naam}.` : `Die vind ik niet bij ${b.naam}.` };
      } };
    },
    async plaat() {
      const b = await band(); if (!b) return b; const a = await dz(`artist/${b.id}/albums?limit=100`); if (!a) return null; const l = rij(a.filter((x) => x.record_type === 'album' && !NEP.test(x.title)), (x) => x.title, (x) => x.fans || 0); if (l.length < 6) return false;
      const net = (x) => x.replace(/\s*[([][^)\]]*(remaster|edition|deluxe|version|anniversary|expanded)[^)\]]*[)\]]/gi, ''), als = (x, p) => ({ k: 'p' + schoon(x.title) + schoon(b.naam), n: net(x.title), door: b.naam, h: x.cover_medium, p }), uit = l.map((x, i) => ({ ...als(x, opPlek(i, l.length)), uniek: l.length > 14 && i === l.length - 1 }));
      return { id: 'plaat' + b.id, tekst: `Noem een album van <b>${esc(b.naam)}</b>`, hint: 'Titel van het album', vb: uit, kijk: async (ant) => {
        const v = uit.find((x) => klopt(ant, x.n, b.naam)); if (v) return v; const bijna = beste(uit, ant, metBand, (x) => x.k); if (bijna) return { bedoel: bijna };
        const s = await dz(`search/album?limit=25&q=${Q(b.naam + ' ' + ant)}`); if (!s) return null; const g = s.find((x) => x.record_type === 'album' && schoon(x.artist.name) === schoon(b.naam) && klopt(ant, x.title, b.naam)); if (g) return als(g, 96); const b2 = beste(s.filter((x) => x.record_type === 'album' && schoon(x.artist.name) === schoon(b.naam)).map((x) => als(x, 96)), ant, metBand, (x) => x.k); return b2 ? { bedoel: b2 } : { fout: `Dat album vind ik niet bij ${b.naam}.` };
      } };
    },
    /* een nummer van wie dan ook, met iets in de titel */
    async titel(vast) {
      const r = Math.random(); let id, tekst, test, zoek;
      if (vast) { const s = new Set(vast.w.map(schoon)); id = vast.id; tekst = vast.t; test = (l) => l.some((x) => s.has(x)); zoek = vast.w[0]; }
      else if (r < 0.72) { const w = kies(NW); id = 'w' + w[0]; tekst = `Noem een nummer met <b>${w.join('</b> of <b>')}</b> in de titel`; const s = new Set(w.flatMap((x) => [x, x + 's'])); test = (l) => l.some((x) => s.has(x)); zoek = w[0]; }
      else if (r < 0.82) { id = 'wkleur'; tekst = 'Noem een nummer met <b>een kleur</b> in de titel'; test = (l) => l.some((x) => KLEUR.has(x)); zoek = kies(['purple', 'yellow', 'green', 'golden']); }
      else if (r < 0.92) { id = 'wgetal'; tekst = 'Noem een nummer met <b>een getal</b> in de titel'; test = CIJFER; zoek = kies(['seven', 'three', '99', '1999']); }
      else { const c = kies(LETTERS); id = 'wl' + c; tekst = `Noem een nummer dat begint met de letter <b>${c}</b>`; test = (l) => l[0]?.[0] === c.toLowerCase(); }
      const goedT = (x) => test(woorden(x.title_short || x.title)), vb = zoek ? dz(`search/track?limit=50&q=${Q(zoek)}`).then((l) => rij((l || []).filter((x) => goedT(x) && !NEP.test(x.title + x.artist.name) && x.rank > 100000), (x) => (x.title_short || x.title), (x) => x.rank).map((x) => alsNummer(x, opRang(x.rank)))) : [];
      return { id, tekst, hint: 'Titel, de band mag erbij', vb, kijk: async (ant) => {
        const l = await dz(`search/track?limit=50&q=${Q(ant)}`); if (!l) return null; const echt = l.filter((x) => !NEP.test(x.title + x.artist.name)), tn = (x) => x.title_short || x.title, zelfde = echt.filter((x) => klopt(ant, tn(x), x.artist.name)).sort((x, y) => y.rank - x.rank);
        const g = zelfde.find((x) => goedT(x) && (x.rank > 100000 || schoon(ant) !== schoon(tn(x)))); if (g) return alsNummer(g, opRang(g.rank));
        const bijna = beste([...echt.filter((x) => goedT(x) && x.rank > 100000).map((x) => alsNummer(x, opRang(x.rank))), ...await vb], ant, metBand, (x) => x.k); if (bijna) return { bedoel: bijna };
        if (zelfde.some(goedT)) return { los: 'Dat nummer ken ik maar vaag. Typ de band of artiest erbij.' };
        return { fout: zelfde[0] ? `${tn(zelfde[0])} ken ik, maar die past niet bij de vraag.` : 'Dat nummer kan ik niet vinden.' };
      } };
    },
    /* een band of artiest met iets in de naam: het aantal fans bepaalt de punten */
    async naam() {
      const c = kies(LETTERS), [id, tekst, test, vb] = kies([
        ['bkleur', 'Noem een band of artiest met <b>een kleur</b> in de naam', (l) => l.some((x) => KLEUR.has(x)), ['Green Day', 'Simply Red', 'King Crimson', 'The White Stripes', 'Black Pumas']],
        ['bdier', 'Noem een band of artiest met <b>een dier</b> in de naam', (l) => l.some((x) => DIER.has(x)), ['Arctic Monkeys', 'Eagles', 'Eels', 'Fleet Foxes', 'Counting Crows']],
        ['bgetal', 'Noem een band of artiest met <b>een getal</b> in de naam', CIJFER, ['U2', 'Blink-182', 'Maroon 5', 'Nine Inch Nails']],
        ...[0, 1, 2].map(() => ['bl' + c, `Noem een band of artiest met de letter <b>${c}</b> als begin`, (l) => l[0]?.[0] === c.toLowerCase() || /^(the|de|het)$/.test(l[0]) && l[1]?.[0] === c.toLowerCase(), []])]);
      return { id, tekst, hint: 'Naam van de band of artiest', vb: vb.map((n) => ({ n })), kijk: async (ant) => {
        const als = (x) => ({ k: 'b' + schoon(x.name), n: x.name, h: x.picture_medium, p: opFans(x.nb_fan) }), goed = (x) => x.nb_fan >= 100 && !NEP.test(x.name) && test(woorden(x.name)), l = await dz(`search/artist?limit=15&q=${Q(ant)}`); if (!l) return null;
        const m = l.filter((x) => x.nb_fan >= 100 && klopt(ant, x.name)).sort((x, y) => y.nb_fan - x.nb_fan), g = m.find(goed); if (g) return als(g);
        let bijna = beste(l.filter(goed).sort((x, y) => y.nb_fan - x.nb_fan), ant, (x) => [x.name], (x) => 'b' + schoon(x.name));
        if (!bijna) { const w = beste((await namen()).filter((x) => test(woorden(x))), ant, (x) => [x], (x) => 'b' + schoon(x)); if (w) bijna = (await dz(`search/artist?limit=5&q=${Q(w)}`) || []).filter((x) => klopt(w, x.name)).sort((x, y) => y.nb_fan - x.nb_fan)[0]; }
        return bijna ? { bedoel: als(bijna) } : { fout: m[0] ? `${m[0].name} ken ik, maar die past niet bij de vraag.` : 'Die band of artiest kan ik niet vinden.' };
      } };
    },
  };
  /* ---------- algemene vragen uit de lijsten: van bekend naar onbekend gesorteerd ---------- */
  const A = 'Naam van de band of artiest', LIJST = {
    instrument: ['Noem een <b>muziekinstrument</b>', 'Naam van het instrument'], genre: ['Noem een <b>muziekgenre</b>', 'Naam van de stijl'], componist: ['Noem een <b>klassieke componist</b>', 'Naam van de componist', 'van voor 1900'], musical: ['Noem een <b>musical</b>', 'Titel van de musical'], opera: ['Noem een <b>opera</b>', 'Titel van de opera'], festival: ['Noem een <b>muziekfestival</b>', 'Naam van het festival'], label: ['Noem een <b>platenlabel</b>', 'Naam van het label'], dirigent: ['Noem een <b>dirigent</b>', 'Naam van de dirigent'], bond: ['Noem een nummer uit een <b>James Bond-film</b>', 'Titel van het nummer'],
    drummer: ['Noem een <b>drummer</b>', 'Naam van de drummer', 1], gitarist: ['Noem een <b>gitarist</b>', 'Naam van de gitarist', 1], bassist: ['Noem een <b>bassist</b>', 'Naam van de bassist', 1], pianist: ['Noem een <b>pianist</b>', 'Naam van de pianist', 1], dood: ['Noem een artiest die <b>niet meer leeft</b>', 'Naam van de artiest', 1], hof: ['Noem een artiest uit de <b>Rock and Roll Hall of Fame</b>', A, 1],
    nl: ['Noem een <b>Nederlandse</b> band of artiest', A, 1], be: ['Noem een <b>Belgische</b> band of artiest', A, 1], zweden: ['Noem een <b>Zweedse</b> band of artiest', A, 1], ierland: ['Noem een <b>Ierse</b> band of artiest', A, 1], australie: ['Noem een <b>Australische</b> band of artiest', A, 1], canada: ['Noem een <b>Canadese</b> band of artiest', A, 1], duitsland: ['Noem een <b>Duitse</b> band of artiest', A, 1], frankrijk: ['Noem een <b>Franse</b> band of artiest', A, 1], italie: ['Noem een <b>Italiaanse</b> band of artiest', A, 1], spanje: ['Noem een <b>Spaanse</b> band of artiest', A, 1], uk: ['Noem een <b>Britse</b> band of artiest', A, 1], vs: ['Noem een <b>Amerikaanse</b> band of artiest', A, 1],
    rapper: ['Noem een <b>rapper</b>', 'Naam van de rapper', 1], dj: ['Noem een <b>dj</b>', 'Naam van de dj', 1], girlgroup: ['Noem een <b>meidengroep</b>', 'Naam van de groep', 1], boyband: ['Noem een <b>boyband</b>', 'Naam van de groep', 1], punk: ['Noem een <b>punkband</b> of artiest', A, 1],
    b60: ['Noem een band die begon in de <b>jaren zestig</b>', 'Naam van de band', 1], b70: ['Noem een band die begon in de <b>jaren zeventig</b>', 'Naam van de band', 1], b80: ['Noem een band die begon in de <b>jaren tachtig</b>', 'Naam van de band', 1], b90: ['Noem een band die begon in de <b>jaren negentig</b>', 'Naam van de band', 1], b00: ['Noem een band die begon tussen <b>2000 en 2009</b>', 'Naam van de band', 1],
  };
  let laadt = null; const lijsten = () => (laadt ??= new Promise((ok) => { if (window.KRILLIJST) return ok(window.KRILLIJST); const e = document.createElement('script'); e.src = 'krillijst.js'; e.onload = () => ok(window.KRILLIJST || null); e.onerror = () => { laadt = null; e.remove(); ok(null); }; document.head.append(e); }));
  const lees = new Map(), zetLijst = (k, l) => { lees.set(k, l); vulAan(k); }, lijst = (alle, k) => { if (!lees.has(k)) zetLijst(k, alle[k].map((x) => { const [n, ...a] = x.split('~'); return { n, a: [n, ...a], s: [n, ...a].map(schoon) }; })); return lees.get(k); };
  /* namen uit krilextra.js erbij zetten op hun eigen hoogte. Staan ze er al, dan schuiven ze alleen naar voren, nooit naar achteren */
  function vulAan(k) {
    const l = lees.get(k), extra = window.KRILEXTRA?.[k]; if (!extra) return; const n0 = l.length;
    for (let t = 4; t >= 0; t--) for (const x of (extra[t] || '').split('|').filter(Boolean).reverse()) {
      const [n, ...a] = x.split('~'), s = [n, ...a].map(schoon), op = Math.floor(Math.pow(1 + n0, [0.3, 0.5, 0.65, 0.8, 0.93][t])), i = l.findIndex((y) => y.s.some((z) => s.includes(z))); if (i >= 0 && i <= op) { l[i].s.push(...s); l[i].a.push(...a); continue; }
      const y = i >= 0 ? l.splice(i, 1)[0] : { n, a: [n], s: [] }; y.a.push(...a); y.s.push(...s); l.splice(Math.min(op, l.length), 0, y);
    }
  }
  /* alle bekende namen, als spiekbriefje voor de spelling */
  let namenlijst = null; const namen = async () => { if (namenlijst) return namenlijst; const a = await lijsten(); return (namenlijst = [...new Set([...BEKEND, ...['hof', 'nl', 'be', 'uk', 'vs', 'b60', 'b70', 'b80', 'b90', 'b00'].flatMap((k) => (a?.[k] || []).slice(0, 500).map((x) => x.split('~')[0]))])]); };
  const zoekIn = (l, ant, pers) => { const a = schoon(ant); if (!a) return -1; let i = l.findIndex((x) => x.s.includes(a)); if (i < 0 && pers && a.length > 3) { /* alleen een achternaam mag, als de bekendste met dat woord in zijn naam ook echt zo heet: bruce is Springsteen, geen Lenny Bruce */ i = l.findIndex((x) => woorden(x.n).includes(a)); const w = i < 0 ? [] : woorden(l[i].n); if (w.length < 2 || w[w.length - 1] !== a) i = -1; } return i; };
  MAAK.lijst = async (k0) => {
    const alle = await lijsten(); if (!alle) return null; if (SEIZLIJST[k0]) alle[k0] ??= SEIZLIJST[k0].split('|'); const k = k0 || kies(Object.keys(LIJST).filter((x) => alle[x]?.length > 15 && !SEIZLIJST[x])), [tekst, hint, pers] = LIJST[k], l = lijst(alle, k), n = l.length, als = (i) => ({ k: k + schoon(l[i].n), n: l[i].n, t: plekLaag(i, n), uniek: !['nl', 'be', 'festival'].includes(k) && isUniek(i, n), pers: pers === 1 });
    return { id: 'l' + k, tekst, hint, vb: l.map((_, i) => als(i)), kijk: async (ant) => {
      const i = zoekIn(l, ant, pers); if (i >= 0) return als(i); const bijna = beste(l, ant, (x) => (pers === 1 && schoon(ant).length > 5 && woorden(x.n).length > 1 && woorden(x.n).pop().length > 4 ? [...x.a, woorden(x.n).pop()] : x.a), (x) => k + schoon(x.n)); if (bijna) return { bedoel: als(l.indexOf(bijna)) }; if (pers !== 1) return { fout: 'Die staat niet in mijn lijst.' };
      const r = await dz(`search/artist?limit=10&q=${Q(ant)}`); if (!r) return null; const b = r.filter((x) => x.nb_fan >= 100 && klopt(ant, x.name)).sort((x, y) => y.nb_fan - x.nb_fan)[0]; return b ? { los: `${b.name} ken ik, maar ik weet niet zeker of dat hier klopt. Probeer iets anders.` } : { fout: 'Die ken ik niet.' };
    } };
  };
  /* de seizoensronde: elk spel een vraag die bij de tijd van het jaar past */
  const SEIZLIJST = {
    esc: "ABBA|Måneskin~Maneskin|Duncan Laurence|Loreen|Céline Dion~Celine Dion|Teach-In|Nemo|Conchita Wurst~Conchita|Netta~Netta Barzilai|Lordi|Alexander Rybak|Johnny Logan|Lenny Kuhr|Corry Brokken|Teddy Scholten|JJ|Kalush Orchestra~Kalush|Måns Zelmerlöw|Lena~Lena Meyer-Landrut|Sandra Kim|Nicole|Katrina and the Waves~Katrina & The Waves|Bucks Fizz|France Gall|Sandie Shaw|Lulu|Dana International|Jamala|Salvador Sobral|Emmelie de Forest|Helena Paparizou~Elena Paparizou|Ruslana|Dima Bilan|Brotherhood of Man|Toto Cutugno|Vicky Leandros|Olsen Brothers|Sertab Erener|Marija Šerifović~Marija Serifovic|Carola|Dana|Secret Garden|Udo Jürgens|Marie Myriam|Gigliola Cinquetti|Charlotte Perrelli~Charlotte Nilsson|Izhar Cohen~Izhar Cohen & The Alphabeta|Milk and Honey~Gali Atari|Herreys|Bobbysocks|Ell & Nikki~Ell and Nikki~Ell/Nikki|Tanel Padar~Dave Benton|Marie N|Linda Martin|Niamh Kavanagh|Paul Harrington~Charlie McGettigan|Eimear Quinn|Riva|Massiel|Salomé|Frida Boccara|Séverine|Anne-Marie David|Isabelle Aubret|Jacqueline Boyer|Jean-Claude Pascal|Grethe & Jørgen Ingmann|André Claveau|Lys Assia",
    escnl: "Duncan Laurence|Joost Klein~Joost|Anouk|The Common Linnets~Ilse DeLange|Waylon|S10|Claude|Teach-In|O'G3NE~OG3NE|Douwe Bob|Lenny Kuhr|Trijntje Oosterhuis|Gerard Joling|De Toppers~The Toppers~Toppers|Edsilia Rombley|Glennis Grace|Jeangu Macrooy|Mia Nicolai~Dion Cooper~Mia Nicolai & Dion Cooper|Willeke Alberti|Ruth Jacott|3JS|Joan Franka|Sieneke|Corry Brokken|Teddy Scholten|Rudi Carrell|Mouth & MacNeal~Mouth and MacNeal|Maywood|Hind|Treble|Maggie MacNeal|Ben Cramer|Saskia & Serge~Saskia en Serge|Linda Wagenmakers|Marlayne|Esther Hart|Re-Union~Reunion|Mrs. Einstein~Mrs Einstein|Maxine & Franklin Brown~Franklin Brown|Humphrey Campbell|Justine Pelmelay|Marcha|Frizzle Sizzle|Maribelle|Bernadette|Bill van Dijk|Linda Williams|Xandra~Sandra Reemer|Harmony|Heddy Lester|Hearts of Soul|Ronnie Tober|Thérèse Steinmetz|Milly Scott|Conny Vandenbos~Conny van den Bos|Anneke Grönloh|Annie Palmen|De Spelbrekers|Greetje Kauffeld|Jetty Paerl",
  };
  Object.assign(LIJST, { esc: ['Noem een <b>winnaar van het Songfestival</b>, tot en met 2025', 'Naam van de artiest'], escnl: ['Noem iemand die voor <b>Nederland</b> op het <b>Songfestival</b> stond', 'Naam van de artiest'] });
  const SEIZ = {
    kerst: ['kerstronde', ['christmas kerst xmas kerstmis navidad noel', 'snow winter sneeuw snowman', 'santa angel star angels stars bells jingle']],
    jaar: ['nieuwjaarsronde', ['new nieuw nieuwe', 'midnight tonight vannacht middernacht', 'party feest celebrate celebration champagne']],
    winter: ['winterronde', ['cold koud ice ijs frozen freeze', 'winter snow sneeuw january januari', 'home thuis huis house']],
    liefde: ['valentijnsronde', ['kiss kus zoen kissing', 'heart hart hearts', 'baby darling schat honey liefste']],
    lente: ['lenteronde', ['spring april lente march maart', 'flower rose bloem flowers roses bloemen', 'bird vogel birds blackbird vogels']],
    song: ['songfestivalronde', ['=esc', '=escnl']],
    zomer: ['zomerronde', ['summer zomer', 'sun zon sunshine sunny zonnetje', 'beach sea zee ocean strand', 'hot heat fire warm vuur']],
    herfst: ['herfstronde', ['rain regen rainy raining', 'autumn september november october herfst', 'wind storm thunder stormy']],
    griezel: ['halloweenronde', ['ghost monster zombie vampire witch spook', 'devil hell duivel demon demons', 'dead death dood grave']],
  };
  const seizoenNu = (d = new Date()) => { const m = d.getMonth() + 1, g = d.getDate(); if (m === 12 && g <= 26) return 'kerst'; if (m === 12 || m === 1 && g <= 6) return 'jaar'; if (m === 1 || m === 2 && g < 8) return 'winter'; if (m === 2 && g < 16) return 'liefde'; if (m === 2) return 'winter'; if (m < 4 || m === 4) return 'lente'; if (m === 5) return 'song'; if (m < 9) return 'zomer'; if (m === 10 && g >= 24) return 'griezel'; return 'herfst'; };
  const SEIZOEN = (d) => { const k = seizoenNu(d); return { k, n: SEIZ[k][0], v: SEIZ[k][1] }; };
  MAAK.seizoen = async () => {
    const { k, n, v } = SEIZOEN(MAAK._datum), l = v.map((x, i) => { if (x[0] === '=') return { lijst: x.slice(1), id: 'l' + x.slice(1) }; const w = x.split(' '); return { id: `z${k}${i}`, t: `Noem een nummer met <b>${w.slice(0, 3).join('</b>, <b>').replace(/, (?=[^,]*$)/, ' of ')}</b> in de titel`, w }; }).filter((x) => !recent.includes(x.id)); if (!l.length) return MAAK.lijst();
    const x = kies(l), q = await (x.lijst ? MAAK.lijst(x.lijst) : MAAK.titel(x)); return q && { ...q, ronde: n };
  };
  const EEUW = { 1960: 'jaren zestig', 1970: 'jaren zeventig', 1980: 'jaren tachtig', 1990: 'jaren negentig' };
  MAAK.jaren = async () => {
    const alle = await lijsten(); if (!alle) return null; const albums = lees.get('albums') || lees.set('albums', alle.albums.map((x) => { const [n, door, j] = x.split('^'); return { n, door, j: +j }; })).get('albums');
    const precies = Math.random() < 0.35, d = kies([1960, 1970, 1980, 1990, 2000, 2010]), j = d + Math.floor(Math.random() * 10), test = precies ? (x) => x.j === j : (x) => x.j >= d && x.j < d + 10, l = albums.filter(test); if (l.length < 25) return false; const als = (i) => ({ k: 'a' + schoon(l[i].n) + schoon(l[i].door), n: l[i].n, door: l[i].door, album: true, t: plekLaag(i, l.length), uniek: isUniek(i, l.length) });
    return { id: precies ? 'j' + j : 'd' + d, tekst: precies ? `Noem een album uit <b>${j}</b>` : EEUW[d] ? `Noem een album uit de <b>${EEUW[d]}</b>` : `Noem een album van tussen <b>${d} en ${d + 9}</b>`, hint: 'Titel, de band mag erbij', vb: l.map((_, i) => als(i)), kijk: async (ant) => {
      const i = l.findIndex((x) => klopt(ant, x.n, x.door)); if (i >= 0) return als(i); const los = albums.find((x) => klopt(ant, x.n, x.door));
      const bijna = beste(l, ant, metBand, (x) => 'a' + schoon(x.n) + schoon(x.door)); if (bijna && !los) return { bedoel: als(l.indexOf(bijna)) }; const x = los || beste(albums, ant, metBand, (x) => 'a' + schoon(x.n) + schoon(x.door)); if (x) return { fout: `${x.n} van ${x.door} is uit ${x.j}.` };
      const r = await dz(`search/album?limit=15&q=${Q(ant)}`); if (!r) return null; const b = r.find((x) => !NEP.test(x.title + x.artist.name) && klopt(ant, x.title, x.artist.name)); return b ? { los: `${b.title} ken ik, maar ik weet het jaar niet zeker. Probeer een ander album.` } : { fout: 'Dat album ken ik niet.' };
    } };
  };

  /* een spel: vier algemene lijsten, een jaarvraag, een vraag met een woord, letter of kleur, en een bekende band */
  const schud = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const plan = (n = 7) => schud([...Array(n - 7).fill('lijst'), 'seizoen', 'lijst', 'lijst', 'jaren', 'titel', kies(['naam', 'lijst']), kies(['nummer', 'nummer', 'plaat'])]);
  async function vraag(soort) { // null: geen verbinding
    let stuk = 0; for (let i = 0; i < 40; i++) { const q = await MAAK[i > 25 ? 'lijst' : soort]().catch(() => null); if (q === null && ++stuk > 1) return null; if (!q || recent.includes(q.id)) continue; recent.push(q.id); if (recent.length > 30) recent.splice(0, recent.length - 30); store.set('krilRecent', recent); return q; }
    recent.length = 0; return vraag(soort);
  }

  /* ---------- het spel ---------- */
  /* "Bedoel je …?" met ja en nee; de tijd staat stil en het kost geen poging */
  const vraagJa = (say, v) => new Promise((ok) => { say.innerHTML = `<span>Bedoel je <b>${esc(v.n)}</b>${v.door ? ` van ${esc(v.door)}` : ''}?</span><button type="button" class="kd-b vol">Ja</button><button type="button" class="kd-b">Nee</button>`; const [ja, geen] = say.querySelectorAll('button'), klaar = (x) => { say.textContent = ''; ok(x); }; ja.onclick = () => klaar(true); geen.onclick = () => klaar(false); say.onkeydown = (e) => { if (e.key === 'j' || e.key === 'n') { e.preventDefault(); klaar(e.key === 'j'); } if (e.key === 'ArrowRight') geen.focus(); if (e.key === 'ArrowLeft') ja.focus(); }; ja.focus({ preventScroll: true }); });
  const RONDES = 7, stand = () => { const s = { spellen: 0, best: 0, platen: [], gehad: [], uitslagen: [], uniek: [], ...store.get('krillion2', {}) }; s.platen = PLATEN.map((_, i) => s.platen[i] || 0); return s; }, schijfje = (k, extra = '') => `<i class="kdp ${k}"${extra}></i>`;
  let open = null; // het scherm dat nu open is
  const sluit = () => { if (!open) return; const o = open; open = null; o.scene.weg(); o.el.remove(); body.classList.remove('quiz-on', 'kd-open'); window.onQueue?.(); };
  SMART.pages.krillion = async (later) => { lijsten(); later(() => { if (location.hash === '#/krillion') begin(); }); return '<section class="kr"></section>'; };
  addEventListener('hashchange', () => { if (location.hash !== '#/krillion') sluit(); });
  const weg = () => { sluit(); location.hash = '#/spelletjes'; };

  function begin() {
    sluit(); body.classList.add('quiz-on', 'kd-open'); window.onQueue?.(); const el = document.createElement('section'); el.className = 'kd' + (store.get('krilKalm', false) ? ' kalm' : ''); el.setAttribute('aria-label', 'Muziek-Krillion'); el.innerHTML = '<canvas aria-hidden="true"></canvas><div class="kd-in"></div>'; body.append(el);
    const o = open = { el, scene: KRILSCENE.maak(el.querySelector('canvas')) }; el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); weg(); } e.stopPropagation(); }); welkom(o);
  }
  function welkom(o) {
    const s = stand(), box = o.el.querySelector('.kd-in'); box.className = 'kd-in kd-welkom';
    box.innerHTML = `<h1>Muziek-Krillion</h1><p class="kd-lead">Noem iets dat klopt, maar dat bijna niemand anders noemt. Hoe onbekender je antwoord, hoe dieper je plaat door de jukebox valt: van het oefenhok tot de diamantkluis. En heel soms nog verder.</p><ol class="kd-schaal">${PLATEN.slice(0, UNIEK).map((p) => `<li>${schijfje(p.k)}<b>${p.n.split(' ')[0]}</b><span>${p.p}</span></li>`).join('')}<li class="kd-uniek">${schijfje(s.uniek.length ? 'vinyljoen' : 'vinyljoen geheim')}<b>Eén op de vinyljoen</b><span>${PLATEN[UNIEK].p}</span></li></ol><p class="kd-klein">Zeven rondes, 25 seconden per vraag. Nu met een ${SEIZOEN().n}. Raad zo vaak als je wilt. Typefouten zijn niet erg.${s.uniek.length ? ` Eén op de vinyljoen gevonden: ${s.uniek.length}.` : ''}${s.best ? ` Je record is ${s.best} punten.` : ''}</p><div class="kd-acts"><button class="kd-b vol" data-x="start">Begin</button><button class="kd-b" data-x="duo">Met z'n tweeën</button><button class="kd-b" data-x="weg">Andere spelletjes</button></div><button class="kd-stil">${store.get('krilKalm', false) ? 'Zet de animaties aan' : 'Liever rustige beelden'}</button>`;
    box.querySelector('.kd-stil').onclick = () => { store.set('krilKalm', !store.get('krilKalm', false)); begin(); };
    box.querySelector('[data-x=start]').onclick = () => { o.duo = null; speel(o); };
    box.querySelector('[data-x=duo]').onclick = () => {
      const acts = box.querySelector('.kd-acts'), wie = store.get('duo', ['', '']); acts.innerHTML = `<form class="kd-namen">${[0, 1].map((i) => `<input maxlength="16" value="${esc(wie[i] || '')}" placeholder="Speler ${i + 1}" aria-label="Naam van speler ${i + 1}" autocomplete="off">`).join('')}<button class="kd-b vol">Begin</button></form><p class="kd-klein">Om de beurt een vraag, ieder vier rondes. Dit telt niet mee voor je record.</p>`;
      const f = acts.querySelector('form'); f.querySelector('input').focus(); f.onsubmit = (e) => { e.preventDefault(); const n = [...f.querySelectorAll('input')].map((x) => x.value.trim()); store.set('duo', n); o.duo = n.map((x, i) => x || `Speler ${i + 1}`); speel(o); };
    }; box.querySelector('[data-x=weg]').onclick = weg;
  }
  async function speel(o) {
    const { scene } = o, s = stand(), box = o.el.querySelector('.kd-in'), dood = () => open !== o, telefoon = document.documentElement.classList.contains('telefoon'), duo = o.duo, N = duo ? 8 : RONDES, soorten = plan(N), uitslag = [], som = [0, 0]; scene.nieuw();
    box.className = 'kd-in kd-spel'; box.innerHTML = `<header class="kd-top"><span class="kd-r"></span><ol class="kd-rij">${Array.from({ length: N }, () => '<li></li>').join('')}</ol><b class="kd-tot">0</b><button class="kd-x" aria-label="Stoppen" title="Stoppen">×</button></header><div class="kd-tijd"><u></u></div>
      <main class="kd-v"><h2 aria-live="polite">Even een vraag zoeken…</h2><form autocomplete="off"><input type="text" maxlength="90" aria-label="Je antwoord" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"><button class="kd-b vol">Kijk na</button></form><button type="button" class="kd-skip" data-skip="vraag"></button><p class="kd-say" aria-live="polite"></p></main>
      <div class="kd-uit" aria-live="polite"></div><button type="button" class="kd-skip" data-skip="duik">Skip animatie</button>`;
    const el = (q) => box.querySelector(q), h2 = el('h2'), vak = el('input'), say = el('.kd-say'), bar = el('.kd-tijd u'), uitv = el('.kd-uit'), tot = el('.kd-tot'); let stuur = null; el('form').onsubmit = (e) => { e.preventDefault(); stuur?.(vak.value.trim()); }; el('.kd-x').onclick = weg; vak.focus();
    /* skip: door naar de volgende ronde, zonder punten */
    const vragen = [], haal = (i) => (vragen[i] ??= vraag(soorten[i])), skip = el('[data-skip=vraag]'); let slaVraag = null; skip.onclick = () => slaVraag?.();
    for (let r = 0; r < N; r++) {
      const wie = duo ? r % 2 : 0; let q = await haal(r); if (dood()) return;
      while (!q) { h2.textContent = 'Ik kan geen vragen ophalen.'; say.textContent = 'Controleer je internet en druk nog een keer op de knop.'; el('form button').textContent = 'Opnieuw'; await new Promise((ok) => { stuur = ok; }); if (dood()) return; say.textContent = ''; el('form button').textContent = 'Kijk na'; q = await vraag(soorten[r]); if (dood()) return; }
      if (r + 1 < N) haal(r + 1);
      /* met z'n tweeen: eerst de beurt doorgeven, de tijd loopt nog niet */
      if (duo) { box.classList.remove('vraagt', 'duikt', 'geland'); box.classList.add('beurt'); el('.kd-r').textContent = `Ronde ${Math.floor(r / 2) + 1} van ${N / 2}`; h2.textContent = `${duo[wie]} is aan de beurt`; tot.textContent = som[wie]; uitv.className = 'kd-uit'; uitv.innerHTML = ''; say.innerHTML = '<button type="button" class="kd-b vol">Klaar voor de vraag</button>'; await new Promise((ok) => { const b = say.querySelector('button'); b.focus({ preventScroll: true }); b.onclick = () => ok(); const t = setInterval(() => { if (dood() || !b.isConnected) { clearInterval(t); ok(); } }, 300); }); if (dood()) return; box.classList.remove('beurt'); }
      skip.textContent = 'Skip deze vraag';
      el('.kd-r').textContent = `${duo ? `${duo[wie]}, ronde ${Math.floor(r / 2) + 1} van ${N / 2}` : `Ronde ${r + 1} van ${N}`}${q.ronde ? `, ${q.ronde}` : ''}`; box.querySelectorAll('.kd-rij li').forEach((x, i) => x.classList.toggle('nu', i === r)); h2.innerHTML = q.tekst; vak.value = ''; vak.placeholder = q.hint; nee.clear(); vak.readOnly = false; say.textContent = ''; uitv.innerHTML = ''; uitv.className = 'kd-uit'; box.classList.remove('duikt', 'geland'); box.classList.add('vraagt'); vak.focus();
      /* de tijd loopt, maar staat stil zolang ik een antwoord nakijk */
      let gehint = false, rest = TIJD, vast = false, was = performance.now(), vorige = '', laatste = false;
      const uit = await new Promise((ok) => {
        slaVraag = () => { if (!vast) stop({ skip: true }); };
        const stop = (v) => { clearInterval(t); ok(v); }, t = setInterval(() => { const nu = performance.now(); if (dood()) return stop(null); if (!vast) rest -= nu - was; was = nu; bar.style.transform = `scaleX(${Math.max(0, rest / TIJD)})`; const h = kleinBegin(rest); scene.haast(h); box.classList.toggle('haast', h > 0); if (rest <= 0 && !vast) { const nog = vak.value.trim(); if (nog && nog !== vorige && !laatste) { laatste = true; stuur(nog); } else stop({ mis: 'De tijd is om.' }); } }, 100);
        stuur = async (ant) => {
          if (vast || !ant) return; vast = true; vorige = ant; vak.readOnly = true; say.textContent = 'Even kijken…'; vaag = false; zeker = 0; let v = await q.kijk(ant).catch(() => null); if (dood()) return;
          /* niet te snel iets weggeven: twijfel ik nog, dan mag je het eerst zelf vollediger typen */
          if (!laatste && !gehint && (v?.bedoel ? zeker < METEEN : v?.fout && vaag)) { gehint = true; v = { los: v.bedoel ? 'Je zit in de buurt. Typ het nog eens, iets vollediger.' : 'Dat is nog te weinig om na te kijken. Typ de hele naam of titel.' }; }
          if (v?.bedoel) { const b = v.bedoel; box.classList.add('twijfel'); const ja = await vraagJa(say, b); box.classList.remove('twijfel'); if (dood()) return; if (ja) v = b; else { nee.add(b.k); v = { los: 'Oké, die niet. Typ het dan iets vollediger.' }; } }
          vast = false; vak.readOnly = false; was = performance.now();
          if (!v) { say.textContent = 'Ik kan het nu niet nakijken. Probeer het nog een keer.'; return; }
          if (v.los && !laatste) { say.textContent = v.los; vak.focus(); vak.select(); return; }
          const fout = v.fout || v.los || (s.uniek.some((x) => x.k === v.k) ? `${v.n} heb je al gevonden. Daar is er maar één van.` : s.gehad.includes(v.k) ? `${v.n} gaf je pas nog. Verras me.` : ''); if (!fout) return stop(v);
          el('form').classList.remove('schud'); void el('form').offsetWidth; el('form').classList.add('schud'); if (laatste) return stop({ mis: fout }); say.textContent = fout; vak.focus(); vak.select();
        };
      });
      stuur = slaVraag = null; if (dood()) return; scene.haast(0);
      if (uit.skip) { uitslag.push({ laag: -1, n: '', door: '', skip: true }); const li = box.querySelectorAll('.kd-rij li')[r]; li.classList.remove('nu'); li.innerHTML = schijfje('mis'); box.classList.remove('haast'); say.textContent = ''; continue; } const raak = !uit.mis, laag = raak ? laagVan(uit) : -1, punten = raak ? PLATEN[laag].p : 0;
      /* de duik */
      if (telefoon) vak.blur(); box.classList.remove('vraagt', 'haast'); box.classList.add('duikt'); say.textContent = ''; if (raak) hoesVan(uit).then((u) => { if (!dood()) scene.foto(u); });
      let klaar = false; const sla = (e) => { if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; if (e.target.closest?.('.kd-x')) return; e.preventDefault(); if (!klaar) scene.slaOver(); }; await slaap(250); o.el.addEventListener('pointerdown', sla); o.el.addEventListener('keydown', sla);
      if (raak) await scene.duik(laag, (i) => { uitv.className = 'kd-uit teller ' + PLATEN[i].k; uitv.innerHTML = `<strong>${PLATEN[i].p}</strong>`; }); else await scene.breek();
      klaar = true; o.el.removeEventListener('pointerdown', sla); o.el.removeEventListener('keydown', sla); if (dood()) return;
      som[wie] += punten; uitslag.push({ laag, n: raak ? uit.n : '', door: uit.door || '' }); if (raak && !duo) { s.platen[laag]++; s.gehad.push(uit.k); if (s.gehad.length > 60) s.gehad.shift(); if (laag === UNIEK) s.uniek.push({ k: uit.k, n: uit.n, door: uit.door || '', d: Date.now() }); } store.set('krillion2', s);
      const li = box.querySelectorAll('.kd-rij li')[r]; li.classList.remove('nu'); li.innerHTML = schijfje(raak ? PLATEN[laag].k : 'mis'); tel(tot, som[wie]);
      box.classList.remove('duikt'); box.classList.add('geland'); uitv.className = `kd-uit klaar ${raak ? PLATEN[laag].k : 'mis'}`;
      uitv.innerHTML = `<em>${raak ? PLATEN[laag].n : 'Gebroken plaat'}</em><strong>${raak ? '+' + punten : '0'}</strong><p>${raak ? `<b>${esc(uit.n)}</b>${uit.door ? ` van ${esc(uit.door)}` : ''}` : esc(uit.mis)}</p>${laag === UNIEK ? '<p class="kd-extra">Zo zeldzaam dat je plaat de jukebox uit viel.</p>' : ''}<button class="kd-b vol">${r + 1 < N ? 'Volgende ronde' : 'Bekijk de uitslag'}</button>`;
      const knop = uitv.querySelector('button'); if (!telefoon) knop.focus({ preventScroll: true }); await new Promise((ok) => { knop.onclick = () => { if (telefoon && r + 1 < N) { vak.readOnly = false; vak.focus({ preventScroll: true }); } ok(); }; }); if (dood()) return;
      if (r + 1 < N) { uitv.innerHTML = ''; box.classList.remove('geland'); h2.textContent = ''; await scene.terug(); if (dood()) return; }
    }
    (duo ? eindeDuo : einde)(o, s, uitslag, duo ? som : som[0]);
  }
  const kleinBegin = (rest) => (rest < 7000 ? 1 - Math.max(0, rest) / 7000 : 0);
  /* de score telt op in plaats van te springen */
  function tel(n, naar) { const van = +n.textContent || 0, t0 = performance.now(); if (van === naar) return; n.classList.remove('hup'); void n.offsetWidth; n.classList.add('hup'); const f = () => { const t = Math.min(1, (performance.now() - t0) / 700); n.textContent = Math.round(van + (naar - van) * (1 - Math.pow(1 - t, 3))); if (t < 1 && n.isConnected) requestAnimationFrame(f); }; f(); }
  /* een foto op het label van de plaat, als die er is */
  async function hoesVan(v) { if (v.h) return v.h; if (v.pers) { const l = await dz(`search/artist?limit=5&q=${Q(v.n)}`); return l?.filter((x) => gelijk(schoon(x.name), schoon(v.n))).sort((a, b) => b.nb_fan - a.nb_fan)[0]?.picture_medium; } if (v.album) { const l = await dz(`search/album?limit=8&q=${Q(v.n + ' ' + v.door)}`); return l?.find((x) => schoon(x.artist.name) === schoon(v.door))?.cover_medium; } return ''; }

  /* de uitslag met z'n tweeen: telt niet mee voor je record of verzameling */
  function eindeDuo(o, s, uitslag, som) {
    const box = o.el.querySelector('.kd-in'), w = som[0] === som[1] ? -1 : +(som[1] > som[0]); o.scene.rondleiding(Math.max(0, ...uitslag.map((x) => x.laag))); box.className = 'kd-in kd-einde kd-duo';
    box.innerHTML = `<h1>${w < 0 ? 'Gelijkspel' : `${esc(o.duo[w])} wint`}</h1>${o.duo.map((n, k) => `<section><p class="kd-kop">${esc(n)} <b>${som[k]}</b></p><ol class="kd-wand">${uitslag.filter((_, i) => i % 2 === k).map((x, i) => `<li style="--i:${i}">${schijfje(x.laag < 0 ? 'mis' : PLATEN[x.laag].k)}<b>${x.laag < 0 ? (x.skip ? 'Skip' : 'Mis') : esc(x.n)}</b><span>${x.laag < 0 ? 0 : PLATEN[x.laag].p}</span></li>`).join('')}</ol></section>`).join('')}<div class="kd-acts"><button class="kd-b vol" data-x="weer">Nog een keer</button><button class="kd-b" data-x="weg">Andere spelletjes</button></div>`;
    if (w >= 0) setTimeout(() => { if (open === o) o.scene.vier(); }, 900); box.querySelector('[data-x=weer]').onclick = () => speel(o); box.querySelector('[data-x=weg]').onclick = weg;
  }
  function einde(o, s, uitslag, totaal) {
    const box = o.el.querySelector('.kd-in'), record = totaal > s.best, oud = s.best; s.spellen++; if (record) s.best = totaal; s.uitslagen.push({ d: Date.now(), p: totaal, r: uitslag.map((x) => x.laag) }); if (s.uitslagen.length > 50) s.uitslagen.shift(); store.set('krillion2', s);
    const diepst = Math.max(...uitslag.map((x) => x.laag)); o.scene.rondleiding(Math.max(0, diepst)); box.className = 'kd-in kd-einde';
    box.innerHTML = `<p class="kd-kop">${record && totaal ? 'Een nieuw record' : diepst === UNIEK ? 'Je vond er één op de vinyljoen' : diepst === 4 ? 'Je haalde de diamantkluis' : diepst < 0 ? 'Geen plaat geraakt' : `Je kwam tot ${['het oefenhok', 'de diner', 'het gouden theater', 'het penthouse'][diepst]}`}</p><h1><span class="kd-groot">0</span> punten</h1>
      <ol class="kd-wand">${uitslag.map((x, i) => `<li style="--i:${i}">${schijfje(x.laag < 0 ? 'mis' : PLATEN[x.laag].k)}<b>${x.laag < 0 ? (x.skip ? 'Skip' : 'Mis') : esc(x.n)}</b><span>${x.laag < 0 ? 0 : PLATEN[x.laag].p}</span></li>`).join('')}</ol>
      <p class="kd-klein">${record || !oud ? '' : `Je record blijft ${oud} punten. `}In je verzameling: ${PLATEN.map((p, i) => [s.platen[i], i === UNIEK ? 'op de vinyljoen' : p.k]).filter(([n]) => n).reverse().map(([n, k]) => `${n} ${k}`).join(', ') || 'nog geen platen'}.</p><div class="kd-acts"><button class="kd-b vol" data-x="weer">Nieuw spel</button><button class="kd-b" data-x="weg">Andere spelletjes</button></div>`;
    setTimeout(() => { if (open !== o) return; tel(box.querySelector('.kd-groot'), totaal); if (record && totaal) o.scene.vier(); }, 900); box.querySelector('[data-x=weer]').onclick = () => speel(o); box.querySelector('[data-x=weg]').onclick = weg;
  }
  window.KRILLION = { SEIZOEN, MAAK, LIJST, vraag, klopt, lijkt, plan, lijsten };
})();
