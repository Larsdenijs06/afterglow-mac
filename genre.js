/* Genres: Spotify geeft ze niet meer, dus ze komen van MusicBrainz (open muziekencyclopedie). Eén rustige vraag per artiest,
   daarna voor altijd onthouden. Er gaat alleen een artiestennaam heen. */
'use strict';
window.GENRE = (() => {
  if (!window.LIB) return null;
  const F = [ // volgorde telt: het specifiekste eerst
    ['Grunge', /grunge/], ['Metal', /metal|metalcore|djent/], ['Hiphop', /hip.?hop|rap(?!core)|trap|boom bap/], ['Punk', /punk|hardcore|emo\b/], ['Progressief', /prog|psychedelic|acid rock|space rock|krautrock/],
    ['Hardrock', /hard rock|stoner|glam metal|arena rock|southern rock/], ['Indie', /indie|shoegaze|dream pop|lo-?fi|slacker|jangle|post-rock/], ['Alternatief', /alternative|alt\b|britpop|post-britpop/], ['Klassieke rock', /classic rock|glam rock|rock and roll|rock & roll|blues rock|british invasion|folk rock|soft rock|roots rock|heartland|beat music|merseybeat/],
    ['Elektronisch', /electro|house|techno|ambient|trip.?hop|idm|drum and bass|dance|synthwave|downtempo/], ['New wave', /new wave|synth-?pop|post-punk|new romantic/], ['Soul en funk', /soul|funk|r&b|disco|motown/], ['Jazz en blues', /jazz|blues(?! rock)|swing/], ['Folk en singer-songwriter', /folk(?! rock)|singer-?songwriter|americana|country|acoustic/], ['Reggae', /reggae|ska\b|dub\b/], ['Nederlandstalig', /dutch|nederpop|nederlands|netherlands/], ['Klassiek en film', /classical|soundtrack|score|orchestral|musical/], ['Pop', /pop(?!unk)/], ['Rock', /rock/]];
  const mem = store.get('genres2', {}), old = store.get('genres', {}), waiting = new Map(), queue = []; let busy = false; const k = (n) => n.toLowerCase();
  function families(tags) {
    const s = new Map(); tags.forEach(({ name, count }) => { const f = F.find(([, re]) => re.test(name.toLowerCase())); if (f) s.set(f[0], (s.get(f[0]) || 0) + Math.max(1, count)); });
    let l = [...s].sort((a, b) => b[1] - a[1]); if (l.length > 1) l = l.filter(([n]) => n !== 'Rock'); if (l.length > 2) l = l.filter(([n, c]) => n !== 'Pop' || c > l[0][1] * 0.7); const top = l[0]?.[1] || 0; return l.filter(([, c]) => c >= top * 0.3).slice(0, 3).map((x) => x[0]);
  }
  async function pump() {
    if (busy) return; busy = true;
    while (queue.length) {
      const j = queue.shift(); let out = null;
      // de rij in mb.js bewaakt het tempo; lukt het nu niet, dan vragen we het een andere keer
      try { const a = (await MB.vraag('artist?limit=3&query=' + encodeURIComponent(`artist:"${j.name.replace(/["\\]/g, ' ')}"`))).artists || []; const hit = a.find((x) => k(x.name) === k(j.name)) || a.find((x) => x.score >= 95 && k(x.name).replace(/^the /, '') === k(j.name).replace(/^the /, '')); out = families(hit?.tags || []); if (hit?.country === 'NL' && /doe maar|dijk|nederland/i.test(j.name) && !out.includes('Nederlandstalig')) out.push('Nederlandstalig'); } catch {}
      if (out) { mem[k(j.name)] = out; store.set('genres2', mem); } j.res(out || []); waiting.delete(k(j.name));
    } busy = false;
  }
  const of = (name) => { if (mem[k(name)]) return Promise.resolve(mem[k(name)]); if (waiting.has(k(name))) return waiting.get(k(name)); const p = new Promise((res) => queue.push({ name, res })); waiting.set(k(name), p); pump(); return p; };
  return { of, known: (name) => mem[k(name)] || (old[k(name)]?.includes('Hardrock') ? null : old[k(name)]) || null, order: F.map((x) => x[0]) };
})();
