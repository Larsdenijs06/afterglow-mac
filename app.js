/* Afterglow — Spotify "now playing" met woord-voor-woord songteksten en licht in albumkleuren. */
'use strict';

const $ = (id) => document.getElementById(id);
const body = document.body;
const REDIRECT = location.origin + location.pathname.replace(/[^/]*$/, '');
const SCOPES = [
  'user-read-currently-playing', 'user-read-playback-state', 'user-modify-playback-state',
  'user-library-read', 'user-library-modify', 'user-top-read', 'user-read-recently-played',
  'playlist-read-private', 'playlist-read-collaborative', 'user-follow-read',
  'streaming', 'user-read-email', 'user-read-private', 'playlist-modify-private', 'playlist-modify-public', 'user-follow-modify',
].join(' ');
const DEFAULT_CLIENT_ID = ''; // vul je eigen Client ID in op het startscherm
window.PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'; // plusknop bij elk nummer
const LEAD_MS = 100; // een woord kleurt geleidelijk in, dus iets eerder beginnen; bijstellen kan met [ en ]

const store = {
  get(k, d = null) { try { const v = localStorage.getItem('ag_' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { localStorage.setItem('ag_' + k, JSON.stringify(v)); },
  del(k) { localStorage.removeItem('ag_' + k); },
};

const S = {
  demo: false,
  track: null,          // { id, name, artists[], album, art, duration, episode }
  playing: false,
  progress: 0,          // ms op moment `at`
  at: performance.now(),
  lyrics: null,         // { kind, lines[] }
  lineEls: [],
  active: -2,
  trackToken: 0,
  offset: store.get('offset', 0),
  fsScale: store.get('fsScale', 1),
  glow: store.get('glow', 100),
  lamp: store.get('lamp', false),
  lastScroll: null,
};

/* =========================================================
   Spotify-inlog (PKCE, geen geheime sleutel nodig)
   ========================================================= */
function randomString(n) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const a = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(a, (b) => chars[b % chars.length]).join('');
}
async function challengeFor(verifier) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return btoa(String.fromCharCode(...new Uint8Array(d))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function login() {
  const id = $('client-id').value.trim();
  if (!/^[0-9a-f]{32}$/i.test(id)) {
    $('setup-error').textContent = 'Dat lijkt geen Client ID. Het is een code van 32 tekens (cijfers en letters a–f).';
    return;
  }
  store.set('clientId', id);
  const verifier = randomString(64);
  store.set('verifier', verifier);
  const p = new URLSearchParams({
    client_id: id, response_type: 'code', redirect_uri: REDIRECT, scope: SCOPES,
    code_challenge_method: 'S256', code_challenge: await challengeFor(verifier),
  });
  location.href = 'https://accounts.spotify.com/authorize?' + p;
}

async function tokenRequest(params) {
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error([j.error, j.error_description].filter(Boolean).join(': ') || 'token ' + r.status);
  store.set('token', {
    access: j.access_token,
    refresh: j.refresh_token || store.get('token')?.refresh,
    scope: j.scope || store.get('token')?.scope || '',
    exp: Date.now() + j.expires_in * 1000,
  });
}

async function handleRedirect() {
  const q = new URLSearchParams(location.search);
  history.replaceState(null, '', REDIRECT);
  if (q.get('error')) throw new Error(q.get('error') === 'access_denied' ? 'Je hebt de koppeling geweigerd.' : q.get('error'));
  await tokenRequest({
    client_id: store.get('clientId'), grant_type: 'authorization_code',
    code: q.get('code'), redirect_uri: REDIRECT, code_verifier: store.get('verifier'),
  });
  store.del('verifier');
}

let refreshing = null;
async function accessToken(force = false) {
  const t = store.get('token');
  if (!t) throw new Error('niet ingelogd');
  if (!force && t.exp - 60000 > Date.now()) return t.access;
  refreshing ??= tokenRequest({ client_id: store.get('clientId'), grant_type: 'refresh_token', refresh_token: t.refresh })
    .finally(() => { refreshing = null; });
  await refreshing;
  return store.get('token').access;
}

// Vraagt Spotify om te wachten (429), dan wachten we echt, ook na opnieuw opstarten.
let backoffUntil = Math.min(store.get('wacht') || 0, Date.now() + 86400000);
let strikes = store.get('wachtN') || 0, lastTry = 0; // Spotify geeft de wachttijd niet door aan webpagina's, dus we proberen het steeds minder vaak
const WAITS = [30, 120, 300, 900];
function waitText() {
  const clock = new Date(backoffUntil).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
  return strikes < 2 ? 'Spotify is even druk. Probeer het over een halve minuut nog eens.' : `Spotify laat Afterglow tijdelijk niet toe (te veel verzoeken). Hoe lang is niet bekend; om ${clock} probeer ik het weer. De gewone Spotify-app werkt wel.`;
}
window.waitText = waitText;
let getsBusy = 0; const getsWait = []; // hooguit vier leesverzoeken tegelijk
async function lane(fn) {
  if (getsBusy >= 4) await new Promise((ok) => getsWait.push(ok)); else getsBusy++;
  try { return await fn(); } finally { const next = getsWait.shift(); if (next) next(); else getsBusy--; }
}
/* Waar speelt het? Elke knop gaat naar precies dat apparaat. Is het een speaker of iets anders dan dit toestel en reageert het niet,
   dan zeggen we dat, en beginnen we nooit uit onszelf ergens anders. Na een half uur stilte vergeten we het. */
const DOEL = window.DOEL = {
  d: null, t: 0,
  zet(d) { if (d && (d.id || d.name)) { this.d = d; this.t = Date.now(); } },
  weg() { this.d = null; },
  get nu() { return this.d && Date.now() - this.t < 1800000 ? this.d : null; },
  eigen(d) { return d.id === window.AFTERGLOW_DEVICE || d.type === (window.TELEFOON ? 'Smartphone' : 'Computer'); },
  get elders() { const d = this.nu; return d && !this.eigen(d) ? d : null; },
  async vers() { // even niet gekeken? Dan eerst kijken waar het nu speelt
    if (this.d && Date.now() - this.t > 20000 && Date.now() >= backoffUntil) { const r = await apiWeb('GET', '/me/player').catch(() => null); if (r?.status === 200) this.zet((await r.json().catch(() => null))?.device); }
    return this.nu;
  },
  meld(status) { const d = this.elders; if (!d) return false; toast(status === 429 ? waitText() : status === 403 || !d.id || d.is_restricted ? `${d.name} laat zich niet vanuit Afterglow bedienen. Doe het even in Spotify.` : `${d.name} reageert niet. Kies hieronder waar het moet spelen.`, 6000); if (status === 404 && d.id) window.AG?.openDevices(); return true; },
};
async function api(method, path, data, retry = true) {
  const own = await window.LOKAAL?.run(method, path, data); if (own) return own; // via de Spotify-app op deze Mac
  const knop = method !== 'GET' && path.startsWith('/me/player/'), hier = knop && !/[?&]device_id=/.test(path) && (await DOEL.vers())?.id;
  const r = await apiWeb(method, hier ? path + (path.includes('?') ? '&' : '?') + 'device_id=' + encodeURIComponent(hier) : path, data, retry);
  if (knop && !r.ok && DOEL.elders) return (await window.CLI?.elders(path, data, DOEL.elders.id)) || r; // speelt het elders, dan niet stiekem hier verder
  // lukt het bij Spotify's server niet, dan alsnog via de app op deze Mac
  const nee = r.status === 429 || r.status === 403 || r.status >= 500, stil = r.status === 404 && !window.AFTERGLOW_DEVICE;
  if (method !== 'GET' && (nee || stil)) { const l = await window.LOKAAL?.run(method, path, data, true); if (l) return l; }
  if (nee || (stil && method !== 'GET') || (r.status === 404 && method === 'GET' && path.startsWith('/playlists/'))) return (await window.CLI?.run(method, path, data)) || r; // en anders via de bediening van Spotify zelf
  return r;
}
async function apiWeb(method, path, data, retry = true) {
  if (path.includes('lokaal-')) return new Response(null, { status: 404 }); // nummer zonder Spotify-nummer
  const waiting = Date.now() < backoffUntil, blocked = () => method === 'GET' && Date.now() < backoffUntil;
  // een knop mag het tijdens het wachten hooguit eens per 20 seconden proberen
  if (blocked() || (waiting && Date.now() - lastTry < 20000)) return new Response(null, { status: 429 });
  const headers = { Authorization: 'Bearer ' + await accessToken() };
  if (data !== undefined) headers['Content-Type'] = 'application/json';
  if (waiting) lastTry = Date.now();
  const send = () => (blocked() ? new Response(null, { status: 429 }) : fetch('https://api.spotify.com/v1' + path, { method, headers, body: data === undefined ? undefined : JSON.stringify(data) }));
  const r = await (method === 'GET' && !path.startsWith('/me/player') ? lane(send) : send());
  if (r.status === 401 && retry) { await accessToken(true); return apiWeb(method, path, data, false); }
  if (r.ok && (strikes || waiting)) { strikes = 0; backoffUntil = 0; store.del('wacht'); store.del('wachtN'); }
  if (r.status === 429 && !waiting && Date.now() >= backoffUntil) { // meerdere tegelijk tellen als een
    const s = +r.headers.get('Retry-After') || WAITS[Math.min(strikes, WAITS.length - 1)]; strikes++; store.set('wachtN', strikes);
    backoffUntil = Date.now() + (s + 1) * 1000; store.set('wacht', backoffUntil);
    console.warn('Spotify 429, wachten', s, 's', path.split('?')[0]);
  }
  return r;
}

/* =========================================================
   Afspeelstatus ophalen
   ========================================================= */
function pos() {
  const p = S.playing ? S.progress + (performance.now() - S.at) : S.progress;
  return Math.max(0, Math.min(p, S.track?.duration || p));
}

function normalize(j) {
  const it = j.item;
  const ep = it.type === 'episode';
  const imgs = ep ? (it.images?.length ? it.images : it.show?.images) : it.album?.images;
  return {
    track: {
      id: it.id || it.uri || it.name,
      name: it.name,
      artists: ep ? [it.show?.name || 'Podcast'] : (it.artists || []).map((a) => a.name),
      album: ep ? '' : it.album?.name || '', albumId: ep ? '' : it.album?.id || '',
      art: imgs?.[0]?.url || '',
      duration: it.duration_ms,
      episode: ep,
    },
    playing: j.is_playing,
    progress: j.progress_ms ?? 0,
  };
}

let pollTimer = 0, pollSeq = 0;
async function poll() {
  clearTimeout(pollTimer);
  const seq = ++pollSeq; // een nieuwere poll maakt deze ongeldig
  // Speelt het in Afterglow zelf, dan meldt de speler wijzigingen al en is af en toe kijken genoeg.
  const own = window.AFTERGLOW_DEVICE && window.AG?.X.device?.id === window.AFTERGLOW_DEVICE;
  let wait = document.hidden ? 15000 : own ? 15000 : S.playing ? 4000 : 6000;
  if (window.TELEFOON) wait = document.hidden ? 60000 : S.playing ? 4000 : 6000; // sneller bijwerken, maar zuinig als het scherm uit is
  if (S.playing && S.track?.duration) wait = Math.max(700, Math.min(wait, S.track.duration - pos() + 600)); // bij het volgende nummer meteen kijken
  const lokaal = !!window.LOKAAL?.active(); if (lokaal && (LOKAAL.state.playing || Date.now() < backoffUntil)) { S.polled = true; pollTimer = setTimeout(poll, 5000); return; } // Windows vertelt het al
  if (Date.now() < backoffUntil) { S.polled = true; pollTimer = setTimeout(poll, Math.min(60000, backoffUntil - Date.now() + 50)); return; }
  try {
    const t0 = performance.now();
    const r = await api('GET', '/me/player?additional_types=episode');
    const at = (t0 + performance.now()) / 2;
    if (seq !== pollSeq) return;
    S.polled = true; // we weten nu of er iets speelt
    if (lokaal && r.status !== 200) { pollTimer = setTimeout(poll, 15000); return; }
    if (r.status === 204 || r.status === 202) setIdle();
    else if (r.ok) {
      const j = await r.json();
      if (seq !== pollSeq) return;
      if (lokaal) { if (!j.item || !j.device || DOEL.eigen(j.device)) { pollTimer = setTimeout(poll, 15000); return; } LOKAAL.laat(); } // hier staat het stil, en Spotify is ergens anders bezig
      DOEL.zet(j.device);
      try { window.onPlayerJSON?.(j); } catch (e) { console.warn(e); }
      if (!j.item) setIdle(); else applyPlayback(normalize(j), at);
    } else if (r.status === 403) {
      toast('Spotify weigert toegang. Staat je account in de app op het Developer Dashboard?', 5000);
      wait = 8000;
    }
  } catch (e) {
    if (seq !== pollSeq) return;
    if (String(e.message).includes('niet ingelogd') || String(e.message).includes('invalid_grant')) { logout(); return; }
    wait = 4000;
  }
  pollTimer = setTimeout(poll, wait);
}

function applyPlayback(p, at) {
  if (!S.track || p.track.id !== S.track.id) {
    S.progress = p.progress; S.at = at; S.playing = p.playing;
    onTrackChange(p.track);
  } else {
    const actual = p.progress + (p.playing ? performance.now() - at : 0);
    const drift = actual - pos();
    if (p.playing !== S.playing || Math.abs(drift) > 450) { S.progress = p.progress; S.at = at; }
    else if (p.playing) { S.progress += drift * 0.35; } // zacht bijsturen, geen schokken
  }
  setPlaying(p.playing);
  body.classList.remove('mode-idle');
}

function setPlaying(on) {
  if (on !== S.playing) { S.progress = pos(); S.at = performance.now(); }
  S.playing = on;
  body.classList.toggle('playing', on);
  body.classList.toggle('paused', !on);
  if (on) keepAwake();
}

function setIdle() {
  if (!body.classList.contains('mode-idle')) {
    body.classList.add('mode-idle');
    setPlaying(false);
    S.track = null;
  }
}

/* =========================================================
   Nieuw nummer
   ========================================================= */
let artFlip = false;
async function onTrackChange(t) {
  S.track = t;
  const token = ++S.trackToken;
  try { window.onTrack?.(t); } catch (e) { console.warn(e); }

  $('title').textContent = t.name;
  $('artist').innerHTML = NAMEN(t.artists);
  $('big-title').textContent = t.name;
  $('big-artist').innerHTML = NAMEN(t.artists);
  $('t-total').textContent = fmt(t.duration);
  document.title = body.classList.contains('quiz-on') ? 'Spelletjes' : `${t.name} · ${t.artists[0] || ''}`;
  if (t.art) { $('art').src = t.art; $('big-art').src = t.art; }

  // achtergrond-hoes laten overvloeien
  artFlip = !artFlip;
  const on = $(artFlip ? 'art-bg-a' : 'art-bg-b'), off = $(artFlip ? 'art-bg-b' : 'art-bg-a');
  if (t.art) on.style.backgroundImage = `url("${t.art}")`;
  on.classList.add('on'); off.classList.remove('on');

  loadPalette(t);

  body.classList.add('swap');
  const [lyr] = await Promise.all([getLyrics(t).catch(() => null), sleep(380)]);
  if (token !== S.trackToken) return;
  S.lyrics = lyr;
  renderLyrics();
  body.classList.remove('swap');
}

/* =========================================================
   Kleuren uit de albumhoes
   ========================================================= */
function loadPalette(t) {
  if (!t.art) return applyPalette(fallbackPalette(t.id));
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try { applyPalette(extractPalette(img)); } catch { applyPalette(fallbackPalette(t.id)); }
  };
  img.onerror = () => applyPalette(fallbackPalette(t.id));
  img.src = t.art;
}

function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
const hsl = (h, s, l) => `hsl(${((h % 360) + 360) % 360} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

function extractPalette(img) {
  const N = 48, c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, N, N);
  const d = x.getImageData(0, 0, N, N).data;
  const bins = new Map();
  for (let i = 0; i < d.length; i += 4) {
    const key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
    const b = bins.get(key) || { r: 0, g: 0, b: 0, n: 0 };
    b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; b.n++;
    bins.set(key, b);
  }
  const cols = [...bins.values()].map((b) => {
    const [h, s, l] = rgb2hsl(b.r / b.n, b.g / b.n, b.b / b.n);
    return { h, s, l, n: b.n };
  });
  const dominant = cols.reduce((a, b) => (b.n > a.n ? b : a));
  const scored = cols
    .map((c) => ({ ...c, score: c.n * Math.pow(0.12 + c.s, 2.2) * (c.l > 0.12 && c.l < 0.9 ? 1 : 0.15) }))
    .sort((a, b) => b.score - a.score);

  // alleen kleuren die echt een flink stuk van de hoes vormen, zodat het licht klopt met wat je ziet
  const minN = N * N * 0.035;
  const picks = [];
  for (const c of scored) {
    if (picks.length >= 4) break;
    if (picks.length && (c.s < 0.12 || c.n < minN)) continue;
    if (picks.every((p) => hueDist(p.h, c.h) > 22)) picks.push(c);
  }
  if (!picks.length) picks.push(dominant);
  const mono = picks[0].s < 0.12; // zwart-wit hoes: houd het ingetogen
  const shifts = [0, 18, -18, 10];
  for (let k = 0; picks.length < 4; k++) {
    const b = picks[k % picks.length];
    picks.push({ h: b.h + shifts[picks.length], s: b.s, l: Math.min(0.62, b.l + 0.08) });
  }
  const glow = picks.map((p) => (mono
    ? hsl(p.h, 0.08, 0.55)
    : hsl(p.h, Math.min(1, Math.max(p.s, 0.55) * 1.1), Math.min(0.62, Math.max(0.45, p.l)))));
  return {
    c: glow,
    base: hsl(dominant.h, Math.min(dominant.s, 0.55), mono ? 0.05 : 0.09),
    accent: mono ? '#ffffff' : hsl(picks[0].h, 1, 0.75),
  };
}

function fallbackPalette(seed = '') {
  let h = 0;
  for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return { c: [hsl(h, .85, .55), hsl(h + 50, .8, .5), hsl(h - 40, .85, .55), hsl(h + 180, .6, .5)], base: hsl(h, .5, .08), accent: hsl(h, 1, .75) };
}

function applyPalette(p) {
  const st = body.style;
  p.c.forEach((c, i) => st.setProperty('--c' + (i + 1), c));
  st.setProperty('--base', p.base);
  st.setProperty('--accent', p.accent);
}

/* =========================================================
   Songteksten (LRCLIB — gratis, met timing per woord)
   ========================================================= */
const lyricCache = new Map();

async function getLyrics(t) {
  if (t.episode) return { kind: 'none', lines: [] };
  if (lyricCache.has(t.id)) return lyricCache.get(t.id);
  const artist = t.artists[0] || '';
  let j = await getJSON('https://lrclib.net/api/get?' + new URLSearchParams({
    track_name: t.name, artist_name: artist, album_name: t.album, duration: Math.round(t.duration / 1000),
  }));
  if (!j || (!j.syncedLyrics && !j.lyricsfile && !j.instrumental) || lyricFit(j, t) > 1.2) { // geen tekst, of een die niet goed bij deze opname lijkt te horen
    const url = 'https://lrclib.net/api/search?' + new URLSearchParams({ track_name: cleanTitle(t.name), artist_name: artist });
    const list = await getJSON(url) || await new Promise((r) => setTimeout(r, 1500)).then(() => getJSON(url)); // soms is de tekstbron even druk
    if (Array.isArray(list) && list.length) {
      const dur = t.duration / 1000;
      const close = (x) => Math.abs((x.duration || 0) - dur) < 5;
      const own = j && !list.some((x) => x.id === j.id) ? [j] : [], best = [...own, ...list].filter((x) => (x.syncedLyrics || x.lyricsfile) && close(x)).map((x) => ({ x, f: lyricFit(x, t) })).sort((a, b) => a.f - b.f)[0];
      j = best?.x || (j?.instrumental ? j : null) || list.find((x) => x.syncedLyrics) || j || list.find((x) => x.plainLyrics) || null;
    }
  }
  const model = buildModel(j, t.duration);
  lyricCache.set(t.id, model);
  return model;
}

/* Hoe goed past deze tekst bij de opname? Lager is beter. Van veel nummers staan er versies online met een andere lengte,
   of waarin de eerste regel al tijdens het intro begint; die herken je aan een korte regel die veel te lang duurt. */
function lyricFit(j, t) {
  if (!j || j.instrumental) return 0; let l = [];
  try { l = j.lyricsfile ? parseLyricsfile(j.lyricsfile) : []; } catch {} if (!l.length) l = parseLRC(j.syncedLyrics || ''); l = l.filter((x) => x.text.replace(/[♪♫\s]/g, '')); if (!l.length) return 9;
  let f = Math.abs((j.duration || 0) - t.duration / 1000); if (l.some((x) => x.words?.length)) f -= 0.8;
  const pace = linePace(l), first = l[1] ? l[1].t - l[0].t : 0; if (first > 6000 && first > 2.5 * pace * l[0].text.length) f += 3;
  return f;
}
/* gebruikelijke zangtijd per letter in dit nummer */
function linePace(l) {
  const p = l.slice(0, -1).map((x, i) => (l[i + 1].t - x.t) / Math.max(8, x.text.length)).filter((x) => x > 0).sort((a, b) => a - b);
  return Math.max(45, Math.min(260, p.length ? p[p.length >> 2] : 80));
}

async function getJSON(url) {
  try { const r = await fetch(url); return r.ok ? await r.json() : null; } catch { return null; }
}

function cleanTitle(s) {
  return s
    .replace(/\s+[-–]\s+.*(remaster|version|live|edit|mix|mono|stereo|demo|radio|acoustic).*$/i, '')
    .replace(/\s*[([][^)\]]*(feat\.?|ft\.|with|remaster|version|edit|live|mono|stereo)[^)\]]*[)\]]/gi, '')
    .trim();
}

function buildModel(j, duration) {
  if (!j) return { kind: 'none', lines: [] };
  if (j.instrumental) return { kind: 'instrumental', lines: [] };
  let lines = [];
  if (j.lyricsfile) { try { lines = parseLyricsfile(j.lyricsfile); } catch { lines = []; } }
  if (!lines.length && j.syncedLyrics) lines = parseLRC(j.syncedLyrics);
  if (lines.length) return { kind: 'synced', lines: finishLines(lines, duration) };
  if (j.plainLyrics) return { kind: 'plain', lines: j.plainLyrics.split('\n').map((text) => ({ text })) };
  return { kind: 'none', lines: [] };
}

/* lyricsfile: YAML met regels en woorden. Kleine, gerichte lezer. */
function parseLyricsfile(y) {
  const unq = (s) => {
    s = s.trim();
    if (s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1).replace(/''/g, "'");
    if (s.startsWith('"')) { try { return JSON.parse(s); } catch { return s.slice(1, -1); } }
    return s;
  };
  const out = [];
  let inLines = false, lineCol = -1, cur = null, word = null, inWords = false;
  for (const raw of y.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    if (/^lines:\s*$/.test(raw)) { inLines = true; continue; }
    if (!inLines) continue;
    const m = raw.match(/^(\s*)(- )?([A-Za-z_]+):\s?(.*)$/);
    if (!m) continue;
    const col = m[1].length + (m[2] ? 2 : 0);
    const [, , dash, key, val] = m;
    if (col === 0 && !dash) { inLines = false; continue; } // volgende sleutel op topniveau
    if (dash && key === 'text' && (lineCol < 0 || col === lineCol)) {
      lineCol = col; cur = { text: unq(val), t: null, end: null, words: [] }; out.push(cur); inWords = false; word = null; continue;
    }
    if (!cur) continue;
    if (col === lineCol) {
      if (key === 'start_ms') cur.t = +val;
      else if (key === 'end_ms') cur.end = +val;
      else if (key === 'words') inWords = true;
      continue;
    }
    if (inWords && col > lineCol) {
      if (dash && key === 'text') { word = { text: unq(val), t: null }; cur.words.push(word); }
      else if (word && key === 'start_ms') word.t = +val;
      else if (word && key === 'end_ms') word.end = +val;
    }
  }
  return out.filter((l) => l.t != null && l.text.trim());
}

function parseLRC(lrc) {
  const out = [];
  for (const raw of lrc.split(/\r?\n/)) {
    const tags = [...raw.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];
    if (!tags.length) continue;
    const text = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of tags) out.push({ t: Math.round((+m[1] * 60 + parseFloat(m[2].replace(':', '.'))) * 1000), text, words: [] });
  }
  return out.sort((a, b) => a.t - b.t);
}

function finishLines(raw, duration) {
  // "♪" en lege regels zijn stiltes: ze markeren het eind van de vorige regel
  const lines = [];
  for (const l of raw) {
    const isBreak = !l.text.replace(/[♪♫\s]/g, '');
    if (isBreak) { if (lines.length) lines[lines.length - 1].end ??= l.t; continue; }
    lines.push({ ...l });
  }
  const pace = linePace(lines);
  lines.forEach((l, i) => {
    const next = lines[i + 1]?.t ?? duration, most = l.t + Math.max(2600, l.text.length * pace * 2.2);
    if (l.end > most && !l.words.some((w) => w.t != null)) l.end = most; // daarna is het een instrumentaal stuk, niet een heel langzaam gezongen regel
    const est = l.t + Math.max(1400, l.text.length * 80);
    l.end = Math.min(l.end ?? est, next);
    if (l.end <= l.t) l.end = Math.min(next, l.t + 1500);
    if (!l.words.length || l.words.some((w) => w.t == null)) l.words = estimateWords(l, pace);
    l.words.forEach((w, k) => {
      const nx = l.words[k + 1]?.t ?? l.end;
      w.end = Math.min(w.end ?? nx, nx);
      if (w.end - w.t > 1800 && k === l.words.length - 1) w.end = w.t + 1800;
      if (w.end <= w.t) w.end = w.t + 120;
    });
  });
  // stiltes als drie ademende puntjes
  const out = [];
  if (lines.length && lines[0].t > 3500) out.push({ gap: true, t: 0, end: lines[0].t });
  lines.forEach((l, i) => {
    out.push(l);
    const nx = lines[i + 1];
    if (nx && nx.t - l.end > 4500) out.push({ gap: true, t: l.end + 400, end: nx.t });
  });
  return out;
}

/* Alleen het begin van de regel is bekend: verdeel de woorden in het zangtempo van dit nummer, niet uitgesmeerd tot de volgende regel.
   Nagemeten op 5800 regels met echte woordtijden: van 250 naar 40 ms te laat, bij lange regels van 700 naar 95. */
function estimateWords(l, pace = 80) {
  const parts = l.text.match(/\S+\s*/g) || [l.text];
  const sung = Math.max(400, Math.min((l.end - l.t) * 0.86, l.text.length * pace));
  const total = parts.reduce((a, p) => a + p.trim().length + 1, 0);
  let acc = 0;
  return parts.map((p) => {
    const w = { text: p, t: Math.round(l.t + (acc / total) * sung) };
    acc += p.trim().length + 1;
    return w;
  });
}

/* =========================================================
   Tekenen
   ========================================================= */
function renderLyrics() {
  const box = $('lyrics-inner');
  box.innerHTML = '';
  S.lineEls = [];
  S.active = -2;
  S.lastScroll = null;
  const L = S.lyrics || { kind: 'none', lines: [] };

  body.classList.toggle('mode-art', L.kind === 'none' || L.kind === 'instrumental');
  $('big-note').textContent = L.kind === 'instrumental' ? 'Instrumentaal, gewoon genieten.'
    : S.track?.episode ? '' : L.kind === 'none' ? 'Geen songtekst gevonden voor dit nummer.' : '';
  if (L.kind === 'none' || L.kind === 'instrumental') return;

  L.lines.forEach((l, i) => {
    const el = document.createElement('div');
    if (L.kind === 'plain') {
      el.className = 'line plain';
      el.textContent = l.text || '\u00a0';
    } else if (l.gap) {
      el.className = 'line gap';
      el.innerHTML = '<span class="dot"></span><span class="dot"></span><span class="dot"></span>';
      el.dots = [...el.children];
    } else {
      el.className = 'line';
      el.words = l.words.map((w) => {
        const s = document.createElement('span');
        s.className = 'w';
        s.textContent = w.text;
        el.appendChild(s);
        return s;
      });
      el.addEventListener('click', () => naarRegel(l.t));
    }
    box.appendChild(el);
    S.lineEls.push(el);
  });
  box.style.transition = 'none';
  scrollTo(0, true);
  requestAnimationFrame(() => { box.style.transition = ''; });
}

function scrollTo(i, force = false) {
  const el = S.lineEls[Math.max(0, i)];
  if (!el) return;
  const y = Math.round($('lyrics').clientHeight * 0.4 - (el.offsetTop + el.offsetHeight / 2));
  if (force || y !== S.lastScroll) { $('lyrics-inner').style.transform = `translateY(${y}px)`; S.lastScroll = y; }
}

function findActive(lines, p) {
  let lo = 0, hi = lines.length - 1, ans = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (lines[m].t <= p) { ans = m; lo = m + 1; } else hi = m - 1; }
  return ans;
}

function setActive(i) {
  const oud = S.active; S.active = i;
  S.lineEls.forEach((el, k) => {
    el.classList.toggle('active', k === i); el.classList.toggle('past', k < i);
    const b = k === i ? '0px' : Math.min(Math.abs(k - i) * 0.7, 3).toFixed(1) + 'px'; if (el._b !== b) { el._b = b; el.style.setProperty('--b', b); }
    if (k === i) { clearTimeout(el._weg); el.classList.remove('weg'); return; }
    // de regel die net gezongen is houdt zijn kleur terwijl hij wegvaagt; pas daarna ruimen we op, dan zie je geen kleursprong
    if (k === oud && k < i && el.words) { el.classList.add('weg'); clearTimeout(el._weg); el._weg = setTimeout(() => leeg(el), 900); } else if (!el.classList.contains('weg') || k > i) leeg(el);
    if (el.dots) el.dots.forEach((dt) => dt.classList.remove('on'));
  });
  scrollTo(i);
}
function leeg(el) { clearTimeout(el._weg); el.classList.remove('weg'); if (el.words) el.words.forEach((w) => { if (w._v === undefined) return; w.style.removeProperty('--p'); w.classList.remove('on'); delete w._v; }); }
function kleurIn(line, el, p) {
  line.words.forEach((w, k) => {
    const pace = Math.min(w.end - w.t, 140 + w.text.trim().length * 55); // zangtempo, de stilte erna telt niet mee
    const v = Math.round(Math.max(0, Math.min(1, (p - w.t) / pace)) * 200) / 2, span = el.words[k];
    if (span._v !== v) { span._v = v; span.style.setProperty('--p', v); span.classList.toggle('on', v > 0); }
  });
}
/* Spotify geeft zijn tijd met een kleine afwijking door. De tekst volgt die vloeiend, in plaats van een stukje terug te springen. */
const VOOR = 240, zacht = { v: 0, t: 0 }; // VOOR: de volgende regel schuift alvast op, zodat hij klaarstaat als de zang begint
function tekstPos(raw) {
  const nu = performance.now(), dt = nu - zacht.t, v = zacht.v + dt; zacht.t = nu;
  zacht.v = S.playing && dt < 1500 && Math.abs(raw - v) < 700 ? v + (raw - v) * Math.min(1, dt / 900) : raw; return zacht.v;
}

function frame() {
  const slow = body.classList.contains('lib-open') || body.classList.contains('mini-mode') || !S.playing; // tekst niet groot in beeld: vijf keer per seconde is genoeg
  if (slow) setTimeout(frame, 200); else requestAnimationFrame(frame);
  if (!S.track || document.hidden) return;
  const raw = pos();
  const p = tekstPos(raw) + S.offset + LEAD_MS;

  // voortgangsbalk
  const br = (raw / S.track.duration * 100).toFixed(1); if (br !== S.breed) { S.breed = br; $('progress-fill').style.width = br + '%'; }
  const now = fmt(raw);
  if ($('t-now').textContent !== now) $('t-now').textContent = now;

  const L = S.lyrics;
  if (!L || !S.lineEls.length) return;

  if (L.kind === 'plain') {
    const frac = raw / S.track.duration;
    const idx = Math.floor(frac * L.lines.length);
    if (idx !== S.active) { S.active = idx; scrollTo(idx); }
    return;
  }

  const i = findActive(L.lines, p + VOOR);
  if (i !== S.active) setActive(i);
  const el = S.lineEls[i];
  if (!el) return;
  const line = L.lines[i], vor = S.lineEls[i - 1];
  if (vor?.words && vor.classList.contains('weg') && p < line.t + 400) kleurIn(L.lines[i - 1], vor, p); // laatste woord netjes afmaken

  if (line.gap) {
    const f = (p - line.t) / (line.end - line.t);
    el.dots.forEach((dt, k) => dt.classList.toggle('on', f > (k + 0.5) / 3.3));
    return;
  }
  kleurIn(line, el, p);
}

/* =========================================================
   Bediening
   ========================================================= */
async function control(action) {
  if (S.demo) {
    if (action === 'toggle') setPlaying(!S.playing);
    if (action === 'next' || action === 'prev') seek(0);
    return;
  }
  const paths = {
    play: ['PUT', '/me/player/play'], pause: ['PUT', '/me/player/pause'],
    next: ['POST', '/me/player/next'], prev: ['POST', '/me/player/previous'],
  };
  if (action === 'toggle' && !S.track && window.resumeLast) { if (S.polled) await window.resumeLast(); return; }
  if (action === 'toggle') action = S.playing ? 'pause' : 'play';
  if (action === 'play' || action === 'pause') setPlaying(action === 'play'); // meteen tonen
  if (await window.ownControl?.(action)) return; // de speler in de app zelf heeft Spotify's server niet nodig
  try {
    const r = await api(...paths[action]);
    if (!r.ok && DOEL.meld(r.status)) { setTimeout(poll, 350); return; }
    if (r.status === 404 && action === 'play' && await window.speelHier?.()) return;
    if (r.status === 404) toast('Geen actief Spotify-apparaat. Start eerst iets in Spotify.');
    else if (r.status === 403) toast('Spotify staat dit nu niet toe.');
    else if (r.status === 429) toast(waitText(), 6000);
    else if (!r.ok) toast('Spotify gaf een fout (' + r.status + '). Probeer het zo nog eens.', 4000);
  } catch { toast('Spotify reageert niet.'); }
  setTimeout(poll, 350);
}

let regelTik = null;
function naarRegel(t) { // op een telefoon raak je een regel zo aan tijdens het vegen
  if (window.TELEFOON && !(regelTik?.t === t && Date.now() - regelTik.bij < 2500)) { regelTik = { t, bij: Date.now() }; toast('Tik nog eens om hierheen te spoelen'); return; }
  regelTik = null; seek(Math.max(0, t - 200));
}

async function seek(ms) {
  ms = Math.max(0, Math.round(ms));
  S.progress = ms; S.at = performance.now();
  S.active = -2;
  if (S.demo) return;
  try { await api('PUT', '/me/player/seek?position_ms=' + ms); } catch {}
  setTimeout(poll, 400);
}

/* =========================================================
   Interface
   ========================================================= */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function fmt(ms) { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

let toastTimer;
function toast(msg, ms = 2200) {
  const t = $('toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}

let uiTimer;
function pokeUI() {
  body.classList.add('show-ui'); body.classList.remove('hide-cursor');
  clearTimeout(uiTimer);
  uiTimer = setTimeout(() => {
    if (document.querySelector('.panel.on') || body.classList.contains('lib-open')) return;
    body.classList.remove('show-ui'); body.classList.add('hide-cursor');
  }, 2800);
}

function applyPrefs() {
  const s = S.fsScale;
  document.documentElement.style.setProperty('--fs', `clamp(${Math.round(30 * s)}px, ${(4.4 * s).toFixed(2)}vw, ${Math.round(84 * s)}px)`);
  document.documentElement.style.setProperty('--glow', (S.glow / 100).toFixed(2));
  body.classList.toggle('lamp', S.lamp);
  $('btn-lamp').classList.toggle('on', S.lamp);
  $('off-val').textContent = (S.offset > 0 ? '+' : '') + S.offset + ' ms';
  $('glow').value = S.glow;
  requestAnimationFrame(() => scrollTo(S.active, true));
}

function setScale(d) {
  S.fsScale = Math.max(0.6, Math.min(1.6, +(S.fsScale + d).toFixed(2)));
  store.set('fsScale', S.fsScale); applyPrefs();
  toast('Tekstgrootte ' + Math.round(S.fsScale * 100) + '%');
}
function setOffset(d) {
  S.offset += d; store.set('offset', S.offset); store.set('offsets', { ...store.get('offsets', {}), [S.device || '']: S.offset }); applyPrefs();
  toast(S.offset === 0 ? 'Songtekst precies op tijd' : `Songtekst ${Math.abs(S.offset)} ms ${S.offset > 0 ? 'eerder' : 'later'}`);
}
/* artiestnamen die je kunt aanklikken; extras.js zoekt zo nodig op wie het is */
function NAMEN(l) { const e = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`); return (l || []).map((a) => { const n = a?.name ?? a; return `<a class="naar-a" role="link" tabindex="0" title="Naar ${e(n)}" data-a="${e(n)}" data-i="${e(a?.id || '')}">${e(n)}</a>`; }).join(', '); }
/* Voorstellen zijn gewone nummers en platen: geen remixes, en bij platen ook geen liveplaten of verzamelaars.
   Een nieuwe mix van het origineel ("2019 Mix", "Stereo Mix", "Remixed & Remastered") is geen remix. Zelf zoeken vindt alles nog. */
const GEWOON = {
  nummer(n) {
    n = String(n || ''); if (/remaster/i.test(n)) return true;
    if (/\b(re-?mix(es|ed)?|rmx|megamix|mash-?up|bootleg|nightcore|sped[ -]?up|slowed|karaoke)\b/i.test(n)) return false;
    const staart = n.match(/[-–([](.*)$/)?.[1] || ''; if (/\b((19|20)\d\d|stereo|mono|original|album|single)( stereo| mono)? mix\b/i.test(staart)) return true;
    return !/\b(mix|dub|rework(ed)?|club (edit|version))\b/i.test(staart);
  },
  plaat(n) { return GEWOON.nummer(n) && !/\blive (at|in|from|on)\b|[([-]\s*live\b|greatest hits|\bbest of\b|karaoke|\btribute to\b/i.test(String(n || '')); },
};
function toggleLamp() {
  S.lamp = !S.lamp; store.set('lamp', S.lamp); applyPrefs();
  toast(S.lamp ? 'Sfeerlicht: alleen de kleuren van de hoes. Druk nog eens op L voor de tekst.' : 'Sfeerlicht uit', S.lamp ? 4000 : undefined);
}
window.hostFull = (v) => { const on = v === 'on'; body.classList.toggle('vol-scherm', on); const s = $('btn-full')?.querySelector('span'); if (s) s.textContent = on ? 'Venster' : 'Volledig scherm'; if (on) toast('Druk op Esc om terug te gaan naar het venster'); };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && body.classList.contains('vol-scherm')) { e.preventDefault(); e.stopImmediatePropagation(); toggleFull(); } if (e.key === 'F11') { e.preventDefault(); toggleFull(); } }, true);
function toggleFull() {
  if (window.chrome?.webview) return window.chrome.webview.postMessage({ t: 'full' }); // in de app vult Windows zelf het scherm
  if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
}

let wakeLock = null;
async function keepAwake() {
  if (wakeLock || !('wakeLock' in navigator) || document.hidden) return;
  try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } catch {}
}

function showPanel(id, on) { $(id).classList.toggle('on', on); if (on) pokeUI(); }

function logout() {
  store.del('token'); window.caches?.delete('afterglow-data').catch(() => {});
  clearTimeout(pollTimer);
  S.track = null;
  location.href = REDIRECT;
}

function startClock() {
  const tick = () => {
    const d = new Date();
    $('clock').textContent = d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0');
  };
  tick(); setInterval(tick, 1000);
}

/* Demo zonder Spotify: zodat je meteen ziet hoe het eruitziet */
function startDemo() {
  S.demo = true;
  history.replaceState(null, '', REDIRECT + '#demo');
  showPanel('setup', false);
  body.classList.remove('mode-idle');
  setPlaying(true);
  S.progress = 0; S.at = performance.now();
  onTrackChange({
    id: 'demo-one-more-hour', name: 'One More Hour', artists: ['Tame Impala'], album: 'The Slow Rush',
    art: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/65/e3/e7/65e3e740-b69f-f5cb-f2e6-7dedb5265ac9/19UMGIM96748.rgb.jpg/640x640bb.jpg',
    duration: 433000, episode: false,
  });
  setInterval(() => { if (pos() >= S.track?.duration) seek(0); }, 1000);
  toast('Demo: koppel Spotify om je eigen muziek te zien', 4000);
}

/* =========================================================
   Start
   ========================================================= */
function wire() {
  $('redirect-uri').textContent = REDIRECT;
  $('client-id').value = store.get('clientId', DEFAULT_CLIENT_ID);
  $('btn-copy').onclick = () => { navigator.clipboard.writeText(REDIRECT); $('btn-copy').textContent = 'Gekopieerd!'; };
  $('btn-connect').onclick = login;
  $('client-id').addEventListener('keydown', (e) => { if (e.key === 'Enter') login(); });
  $('btn-demo').onclick = startDemo;

  $('btn-play').onclick = () => control('toggle');
  $('btn-next').onclick = () => control('next');
  $('btn-prev').onclick = () => control('prev');
  $('progress').onclick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (S.track) seek((e.clientX - r.left) / r.width * S.track.duration);
  };
  $('btn-lamp').onclick = toggleLamp;
  $('btn-full').onclick = toggleFull;
  $('btn-settings').onclick = () => showPanel('settings', true);
  $('btn-close-settings').onclick = () => showPanel('settings', false);
  $('btn-logout').onclick = () => { if (S.demo) location.href = REDIRECT; else logout(); };
  $('off-minus').onclick = () => setOffset(-100);
  $('off-plus').onclick = () => setOffset(100);
  $('glow').oninput = (e) => { S.glow = +e.target.value; store.set('glow', S.glow); applyPrefs(); };

  addEventListener('mousemove', pokeUI);
  addEventListener('mousedown', pokeUI);
  addEventListener('resize', () => scrollTo(S.active, true));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { keepAwake(); if (!S.demo && store.get('token')) poll(); } });
  addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    const k = e.key;
    if (k === ' ') { e.preventDefault(); control('toggle'); }
    else if ((k === 'ArrowRight' || k === 'ArrowLeft') && (e.altKey || e.ctrlKey || e.metaKey || e.repeat || document.body.classList.contains('lib-open'))) return;
    else if (k === 'ArrowRight') control('next');
    else if (k === 'ArrowLeft') control('prev');
    else if (k === 'f' || k === 'F') toggleFull();
    else if (k === 'l' || k === 'L') toggleLamp();
    else if (k === '+' || k === '=') setScale(0.1);
    else if (k === '-' || k === '_') setScale(-0.1);
    else if (k === ']') setOffset(100);
    else if (k === '[') setOffset(-100);
    else if (k === 'Escape') { showPanel('settings', false); }
    else return;
    pokeUI();
  });
}

async function boot() {
  wire();
  applyPrefs();
  startClock();
  applyPalette(fallbackPalette('afterglow'));
  requestAnimationFrame(frame);

  const q = new URLSearchParams(location.search);
  if (q.has('code') || q.has('error')) {
    try { await handleRedirect(); location.replace(REDIRECT); return; }
    catch (e) { $('setup-error').textContent = 'Koppelen mislukt: ' + e.message; }
  }
  body.classList.remove('booting');

  if (location.hash === '#demo') startDemo();
  else if (store.get('token')) { body.classList.add('mode-idle'); poll(); }
  else { body.classList.add('mode-idle'); showPanel('setup', true); }
  pokeUI();
}

boot();
