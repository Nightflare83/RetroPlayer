/* Retro Player: the running player. Uses the drawing engine (RPE) for every pixel.
   Still layers are baked into bitmaps once per look and size; moving parts are small
   vector layers moved only by transforms; the reels and the scrolling title are run by
   the browser's own animation engine, so they cost no script time per frame. */
(function retroPlayer() {
  'use strict';
  const VERSION = '5.2.1';
  const LSK = 'retroplayer';
  const SIZES = [0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2];      // 80 to 200 %, the same steps for every player and form
  const SNAP = 24, GAP = 8, TOP_BAR = 72;
  const FORM_FN = { S: 'pocket', M: 'deck', L: 'tuner', Z: 'shade' };
  const formFn = (form, model) => (form === 'M' ? model : model + form);      // each player has its own S, L and slim Z
  const MODELS = {
    silver:  { name: 'Ozaki' },
    black84: { name: 'Vectonic' },
    bauhaus: { name: 'Lohr' },
    dat: { name: 'Technix' },
  };
  const MODEL_ORDER = ['silver', 'black84', 'bauhaus', 'dat'];
  const TAPE_MM_S = 47.6;
  const calm = () => RM || S.motion === 'calm';       // the player's own "calm motion" setting, or the system's
  const RM = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();       // compact cassette tape speed, mm per second

  /* ------------------------------------------------------------------ settings */
  const DEF = {
    form: 'M',
    size: { S: 1.2, M: 1.2, L: 1.2, Z: 1.2 },
    shadeFrom: 'M',
    counterLeft: false,
    pipPos: null,
    inPos: null,
    snap: [null, null],
    cw: { silver: 0, black84: 0, bauhaus: 0, dat: 0 },
    source: 0,
    drawer: false,
    lyrics: false,
    sound: true,
    soundVol: 1,
    scroll: 'normal',
    motion: 'full',
    tape: 'matched',
    tapePick: {},
    screen: 'own',
    condition: 'mint',
    legs: true,
    d3: false,
    lamp: {}
  };
  let S = JSON.parse(JSON.stringify(DEF));
  try {
    const j = JSON.parse(localStorage.getItem(LSK) || '{}');
    Object.assign(S, j);
    S.size = Object.assign({}, DEF.size, j.size || {});
    if (j.sound === false && j.soundVol == null) S.soundVol = 0;
  } catch (e) {}
  if (!FORM_FN[S.form]) S.form = 'M';
  for (const f of 'SMLZ') if (!SIZES.includes(S.size[f])) S.size[f] = S.size[f] > 2 ? 2 : DEF.size[f];
  delete S.maxSize;            // the old remembered limit (it could be set by a refused resize, not by the screen)
  if (!Array.isArray(S.snap) || S.snap.length !== 2) S.snap = [null, null];
  if (!['full', 'calm'].includes(S.motion)) S.motion = 'full';
  S.cw = Object.assign({ silver: 0, black84: 0, bauhaus: 0, dat: 0 }, typeof S.cw === 'object' && S.cw || {});
  delete S.cw.glass;
  for (const k in S.cw) S.cw[k] = Math.max(0, Math.min((RPE.CW[k] || [0]).length - 1, S.cw[k] | 0));
  const cwNow = () => RPE.CW[S.model][S.cw[S.model] || 0];
  if (!['off', 'slow', 'normal', 'fast'].includes(S.scroll)) S.scroll = 'normal';
  if (!['matched', 'random', 'pick'].includes(S.tape)) S.tape = 'matched';
  if (!S.tapePick || typeof S.tapePick !== 'object') S.tapePick = {};
  if (!RPE.SCREENS[S.screen]) S.screen = 'own';
  S.legs = S.legs !== false;
  if (!['mint', 'lived'].includes(S.condition)) S.condition = 'mint';
  // the 3D mode's lamps: how strong the light is, where it comes from, how much of it the metal and glass mirror, its
  // warmth, the glow of the display and the key lamps, the lamp in the tape bay
  const LAMP = {
    light: { dim: .62, normal: 1, bright: 1.4 },
    from: { L: 'L', C: 'C', R: 'R' },
    refl: { off: 0, soft: .45, medium: 1, strong: 1.7 },
    warm: { cool: 'cool', neutral: 'neutral', warm: 'warm' },
    glow: { soft: .45, normal: 1, strong: 1.8 },
    bay: { off: 0, on: 1 }
  };
  const LAMP0 = { light: 'normal', from: 'L', refl: 'medium', warm: 'neutral', glow: 'normal', bay: 'on' };
  S.d3 = S.d3 === true; S.lamp = Object.assign({}, LAMP0, typeof S.lamp === 'object' && S.lamp || {});
  for (const k in S.lamp) if (!LAMP[k]) delete S.lamp[k]; else if (!(S.lamp[k] in LAMP[k])) S.lamp[k] = LAMP0[k];
  if (![0, .45, 1].includes(S.soundVol)) S.soundVol = S.sound === false ? 0 : 1;
  if (!S.v3) { S.v3 = true; if (S.size.L < 1.2) S.size.L = 1.2; }      // 3.1: the Tuner is drawn for 1.2, its readable size
  if (!MODELS[S.model]) S.model = { anod: 'black84', plastic: 'black84', acrylic: 'black84', enamel: 'bauhaus' }[S.mat] || 'silver';      // Black glass (retired in 3.6) opens as Black '84
  delete S.mat; delete S.light;      // (what the first version kept)
  S.drawer = false;
  const save = () => { try { localStorage.setItem(LSK, JSON.stringify(S)); } catch (e) {} };

  /* ------------------------------------------------------------------ errors never stop the player */
  const errors = [];
  function safe(name, fn) {
    try { return fn(); } catch (e) { errors.push(name + ': ' + (e && e.message ? e.message : e)); if (errors.length > 60) errors.shift(); console.error('[Retro Player]', name, e); }
  }
  const attempt = (...fns) => { for (const f of fns) { try { const r = f(); if (r !== undefined) return r; } catch (e) {} } };
  const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* timers run on the window that shows the player: Spotify's own window is slowed right down when minimised */
  const later = (fn, ms) => { const w = (typeof doc !== 'undefined' && doc && doc.defaultView) || window; return { w, id: w.setTimeout(fn, ms) }; };
  const cancel = (t) => { if (t) try { t.w.clearTimeout(t.id); } catch (e) {} };

  /* ------------------------------------------------------------------ Spotify, read defensively
     (on Spotify 1.3.13 some Spicetify helpers throw, so the raw player state comes first) */
  /* the Retro Player app for the Mac (app/): the same player in a window of its own, any size, no frame. There
     window.Spicetify is a stand-in (app/shim.js) that reads and drives Spotify through the link to the extension */
  const APP = window.__RETRO_APP || null;
  const SP = () => window.Spicetify;
  const API = () => (SP() && SP().Platform) || {};
  // Spotify keeps two copies of the player state; Spicetify's can lag behind (after a seek, a pause from the phone or TV,
  // a new song). Read both and trust the one stamped most recently.
  function rawState() {
    const s = SP(); let best = null, bt = -1;
    for (const get of [() => s.Platform.PlayerAPI._state, () => s.Player.data]) {
      const c = attempt(get);      // (each on its own: when one of the two breaks, the other still tells)
      if (!c || typeof c !== 'object' || !('isPaused' in c || 'item' in c)) continue;
      const t = typeof c.timestamp === 'number' ? c.timestamp : 0;
      if (t > bt) { best = c; bt = t; }
    }
    return best;
  }
  const sp = {
    playing() { const s = rawState(); if (s && typeof s.isPaused === 'boolean') return !s.isPaused && !!s.item; return !!attempt(() => SP().Player.isPlaying()); },
    duration() {
      const s = rawState(); const d = s && ((s.duration && s.duration.milliseconds) || (s.item && s.item.duration && s.item.duration.milliseconds));
      if (d > 0) return d; const v = attempt(() => SP().Player.getDuration()); return v > 0 ? v : 0;
    },
    position() {
      const s = rawState();
      if (s && typeof s.positionAsOfTimestamp === 'number') {
        let p = s.positionAsOfTimestamp;
        if (!s.isPaused && typeof s.timestamp === 'number') p += Math.max(0, Date.now() - s.timestamp) * (s.speed || 1);
        const d = sp.duration(); return d ? Math.min(p, d) : p;
      }
      const v = attempt(() => SP().Player.getProgress()); return v > 0 ? v : 0;
    },
    shuffleMode() {
      const s = rawState(), o = (s && s.options) || {};
      if (s && (s.smartShuffle || o.smart_shuffle || o.smartShuffle || s.shuffleMode === 2)) return 2;
      if (s && typeof s.shuffle === 'boolean') return s.shuffle ? 1 : 0;
      if (typeof o.shuffling_context === 'boolean') return o.shuffling_context ? 1 : 0;
      return attempt(() => SP().Player.getShuffle()) ? 1 : 0;
    },
    repeat() {
      const s = rawState();
      if (s && typeof s.repeat === 'number') return s.repeat;
      const o = (s && s.options) || {};
      if (typeof o.repeating_context === 'boolean') return o.repeating_track ? 2 : o.repeating_context ? 1 : 0;
      const v = attempt(() => SP().Player.getRepeat());
      return typeof v === 'number' ? v : 0;
    },
    volume() {
      const v = attempt(() => SP().Player.getVolume()); if (typeof v === 'number' && !isNaN(v)) return v;
      const w = attempt(() => API().PlaybackAPI._volume); return typeof w === 'number' ? w : 0.5;
    },
    contextUri() { const s = rawState(); return (s && s.context && s.context.uri) || ''; },
    track() {
      const s = rawState(); const it = (s && s.item) || {}; const m = it.metadata || {};
      // a podcast has a show, not an artist
      const artist = (it.artists || []).map((a) => a && a.name).filter(Boolean).join(', ') || m.artist_name || (it.show && it.show.name) || m.show_name || (/episode|chapter/.test(it.type || it.uri || '') && (m.album_title || (it.album && it.album.name))) || '';
      let img = m.image_xlarge_url || m.image_large_url || m.image_url || '';
      if (!img && it.images && it.images.length) img = (it.images.find((i) => /standard|small/i.test(i.label || '')) || it.images[0]).url || '';
      if (/^spotify:image:/.test(img)) img = 'https://i.scdn.co/image/' + img.split(':').pop();
      const uri = it.uri || '';
      const type = it.type || (uri.split(':')[1] || '');
      // what cannot be drawn is left out, and nobody reads the three hundredth letter: endless names would only cost time
      const tidy = (t, n = 300) => {
        t = String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').replace(/\s+/g, ' ').trim();
        return t.length > n ? [...t.slice(0, n)].slice(0, -1).join('').trimEnd() + '…' : t;
      };
      return {
        title: tidy(it.name || m.title || '') || (uri ? 'Untitled' : ''),
        artist: tidy(artist),
        uri,
        img,
        type,
        albumName: tidy(m.album_title || (it.album && it.album.name) || ''),
        album: (it.album && it.album.uri) || m.album_uri || '',
        artistUri: (it.artists && it.artists[0] && it.artists[0].uri) || m.artist_uri || ''
      };
    },
    restrictions() {
      const s = rawState(); const r = (s && s.restrictions) || {};
      const no = (k, reasons) => r[k] === false || (Array.isArray(r[reasons]) && r[reasons].length > 0);
      return { next: no('canSkipNext', 'disallowSkippingNextReasons'), prev: no('canSkipPrevious', 'disallowSkippingPrevReasons'), seek: no('canSeek', 'disallowSeekingReasons'),
        shuffle: no('canToggleShuffle', 'disallowTogglingShuffleReasons'), repeat: no('canToggleRepeatContext', 'disallowTogglingRepeatContextReasons') };
    },
    play: () => attempt(() => (SP().Player.play(), 1), () => (API().PlayerAPI.resume(), 1)),
    pause: () => attempt(() => (SP().Player.pause(), 1), () => (API().PlayerAPI.pause(), 1)),
    next: () => attempt(() => (SP().Player.next(), 1), () => (API().PlayerAPI.skipToNext(), 1)),
    back: () => attempt(() => (SP().Player.back(), 1), () => (API().PlayerAPI.skipToPrevious(), 1)),
    seek: (ms) => { ms = Math.max(1, Math.round(ms)); attempt(() => (SP().Player.seek(ms), 1), () => (API().PlayerAPI.seekTo(ms), 1)); },
    setVolume: (v) => attempt(() => (SP().Player.setVolume(v), 1), () => (API().PlaybackAPI.setVolume(v), 1)),
    setShuffleMode(n) {
      const P = API().PlayerAPI || {};
      if (n === 2) return attempt(() => (P.setSmartShuffle(true), 1), () => (SP().Player.setSmartShuffle(true), 1));
      if (sp.shuffleMode() === 2) attempt(() => (P.setSmartShuffle(false), 1));
      return attempt(() => (SP().Player.setShuffle(n === 1), 1), () => (P.setShuffle(n === 1), 1));
    },
    setRepeat: (n) => attempt(() => (SP().Player.setRepeat(n), 1), () => (API().PlayerAPI.setRepeat(n), 1)),
    async liked(uri) {
      if (!uri) return false;
      try { const r = await timeout(API().LibraryAPI.contains(uri), 3000); return Array.isArray(r) ? !!r[0] : !!r; } catch (e) {}
      return !!attempt(() => SP().Player.getHeart());
    },
    async setLiked(uri, b) {
      try { const L = API().LibraryAPI; await timeout(b ? L.add({ uris: [uri] }) : L.remove({ uris: [uri] }), 4000); return true; } catch (e) {}
      return !!attempt(() => (SP().Player.toggleHeart(), 1));
    },
    async playUri(uri) {
      try { await timeout(SP().Player.playUri(uri), 5000); return true; } catch (e) {}
      try { await timeout(API().PlayerAPI.play({ uri }, {}, {}), 5000); return true; } catch (e) {}
      return false;
    },
    notify: (t) => (APP && root ? note(String(t).replace(/^Retro Player:? /, (m) => (m.includes(':') ? '' : m))) : attempt(() => (SP().showNotification(t), 1))),
  };

  // the app's window is not Spotify's: what there is to say is said on the player itself, for a few seconds
  function note(t) {
    const old = root.querySelector('.rp-note'); if (old) old.remove();
    const el = (root.ownerDocument || document).createElement('div');
    el.className = 'rp-note';
    el.setAttribute('role', 'status');
    el.textContent = t.charAt(0).toUpperCase() + t.slice(1);
    root.appendChild(el);
    setTimeout(() => el.classList.add('out'), 5200); setTimeout(() => el.remove(), 5600);
  }

  /* ------------------------------------------------------------------ what this Spotify can do (found out as we go) */
  const caps = {
    lyrics: null,
    facts: null,
    speakers: null,
    floating: !!(APP || window.documentPictureInPicture),
    analysis: null,
    playlists: null,
    albums: null,
    liked: null,
    radio: null,
    smart: null
  };

  /* ------------------------------------------------------------------ assets: textures and fonts */
  const A = window.__RETRO_ASSETS || { tex: {}, fonts: {} };
  let FONTCSS = '';
  async function initAssets() {
    RPE.setTextures(A.tex);
    const faces = (A.faces || []).map(([fam, w, st, key]) => [fam, w, st, A.fonts[key]]);
    FONTCSS = faces.filter((f) => f[3]).map(([fam, w, st, d]) => `@font-face{font-family:'${fam}';font-weight:${w};font-style:${st};src:url(${d}) format('woff2')}`).join('');
    RPE.setFontCSS(FONTCSS); FACE_RULES = null;
    await Promise.all(faces.map(async ([fam, w, st, d]) => {
      if (!d) return;
      try { const ff = new FontFace(fam, `url(${d})`, { weight: w, style: st }); document.fonts.add(ff); await ff.load(); } catch (e) { errors.push('font ' + fam + ' ' + w); }
    }));
    // exact text widths in each player's own typeface, so long titles scroll by exactly their length
    const ctx = document.createElement('canvas').getContext('2d');
    RPE.setTextW((t, size, weight = 500, family = "Jost, 'IBM Plex Sans Arabic', sans-serif", ls = 0) => {
      ctx.font = `${weight} ${size * 10}px ${family}`;
      return ctx.measureText(t).width / 10 + ls * t.length;
    });
    await RPE.warmFonts();
  }
  let assetsReady = null;
  const ensureAssets = () => assetsReady || (assetsReady = initAssets().catch((e) => errors.push('assets: ' + e.message)));

  /* ------------------------------------------------------------------ baking: SVG -> bitmap at the exact pixel size */
  function defsFor(P, px, body) {
    let d = RPE.defs(P, px);
    d = d.replace(/<pattern id="([^"]+)"[\s\S]*?<\/pattern>/g, (m, id) => (body.includes('#' + id + ')') ? m : ''));
    return d;
  }
  const BAKED = new Map(); let bakedBytes = 0;
  const hashStr = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + t.length.toString(36); };
  function bakedPut(key, bmp, bytes) {
    BAKED.set(key, { bmp, bytes }); bakedBytes += bytes;
    for (const [k, v] of BAKED) { if (bakedBytes < 48e6) break; if (k === key) continue; BAKED.delete(k); bakedBytes -= v.bytes; try { v.bmp.close && v.bmp.close(); } catch (e) {} }
  }
  async function bakeInto(canvas, l, sc, dpr, P, px) {
    const W = Math.max(1, Math.round(l.w * sc * dpr)), H = Math.max(1, Math.round(l.h * sc * dpr));
    const key = W + 'x' + H + ':' + hashStr(l.svg.split(P).join('§'));
    const hit = BAKED.get(key);
    if (hit) { BAKED.delete(key); BAKED.set(key, hit); canvas.width = W; canvas.height = H; canvas.getContext('2d').drawImage(hit.bmp, 0, 0); return; }
    await bakeFresh(canvas, l, W, H, P, px);
    try { const bmp = await createImageBitmap(canvas); bakedPut(key, bmp, W * H * 4); } catch (e) {}
  }
  // each baked part carries only the fonts it names, not all 450 KB of them
  let FACE_RULES = null;
  function fontsFor(svg) {
    if (!FACE_RULES) { FACE_RULES = []; for (const m of FONTCSS.matchAll(/@font-face\{font-family:'([^']+)'[^}]*\}/g)) FACE_RULES.push([m[1], m[0]]); }
    const used = FACE_RULES.filter(([fam]) => svg.includes(fam));
    return (used.length ? used : FACE_RULES).map((r) => r[1]).join('');
  }
  async function bakeFresh(canvas, l, W, H, P, px, soft) {
    const fonts = l.svg.includes('<text') ? `<style>${fontsFor(l.svg)}</style>` : '';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${l.w} ${l.h}">${fonts}${defsFor(P, px, l.svg)}${l.svg}</svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
      const img = new Image(); img.src = url; await img.decode();
      const off = document.createElement('canvas'); off.width = W; off.height = H;
      off.getContext('2d', { willReadFrequently: !!soft }).drawImage(img, 0, 0, W, H);
      canvas.width = W; canvas.height = H;
      canvas.getContext('2d').drawImage(off, 0, 0);      // swap in one step: no half-drawn frame
      off.width = off.height = 0;
    } finally { URL.revokeObjectURL(url); }
  }

  /* ------------------------------------------------------------------ live state */
  const live = { playing: false, posMs: 0, durMs: 0, shuffle: 0, repeat: 0, vol: 0.5, track: { title: '', artist: '', uri: '' }, liked: false, locked: [], ctx: '' };
  const opt = {};               // optimistic values: shown until Spotify confirms or the time runs out
  const setOpt = (k, v, ms = 1500) => { opt[k] = { v, until: performance.now() + ms }; };
  const view = (k) => { const o = opt[k]; if (o && performance.now() < o.until) { if (o.v === live[k]) delete opt[k]; return o.v; } delete opt[k]; return live[k]; };
  let likedUri = '', likedBusy = false;
  function readLive() {
    const t = sp.track();
    live.track = t;
    live.playing = sp.playing();
    live.durMs = sp.duration();
    live.posMs = sp.position(); live.posAt = performance.now();
    live.shuffle = sp.shuffleMode();
    live.repeat = sp.repeat();
    if (!(ui.knob && ui.knob.active) && performance.now() > ui.volHoldUntil) live.vol = sp.volume();
    live.ctx = sp.contextUri();
    const r = sp.restrictions(), ad = t.type === 'ad' || /^spotify:ad/.test(t.uri);
    const locked = [];
    if (r.prev || ad) locked.push('rew');
    if (r.next || ad) locked.push('ff');
    if (!t.uri || ad || /^spotify:local/.test(t.uri)) locked.push('heart');
    live.locked = locked; live.canSeek = !r.seek && !ad;
    if (t.uri !== live.lastUri) { live.lastUri = t.uri; delete opt.liked; delete opt.posMs; if (t.uri !== likedUri) live.liked = false; }
    if (t.uri !== likedUri && t.uri && !likedBusy) {
      likedUri = t.uri; likedBusy = true; const u = t.uri;
      sp.liked(u).then((b) => { if (live.track.uri === u) live.liked = b; caps.liked = true; }).catch(() => {}).finally(() => { likedBusy = false; refresh(); });
    }
    if (t.uri !== VIS.uri) loadAnalysis(t.uri);
    if (t.uri && visible) { loadFacts(t.uri); if (S.lyrics) loadLyrics(t.uri); }
  }

  /* ------------------------------------------------------------------ meter data: Spotify's song analysis when it is offered */
  const VIS = { uri: '', analysis: null, lv: [-20, -20], tg: [-20, -20], last: 0, powerOn: -1e9 };
  // Technix's transport: how far the tape is threaded round the drum (0-1), how fast the drum turns (0-1)
  const DATS = { load: 0, spin: 0, pin: 0, ang: 0, cat: -1, idleAt: 0, lastLoad: -1, len: -1, searchUntil: 0, sdir: 1 };
  const easeIO = (x) => (x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  const ANA = new Map();          // the last few songs' analysis, so going back costs nothing
  async function loadAnalysis(uri) {
    VIS.uri = uri; VIS.analysis = ANA.get(uri) || null;
    if (VIS.analysis) return;
    if (!uri || !/^spotify:track:/.test(uri) || caps.analysis === false && VIS.fails > 2) return;
    try {
      let d = null;
      try { d = await timeout(SP().getAudioData(uri), 6000); } catch (e) {}
      if (!(d && d.segments && d.segments.length)) d = await timeout(SP().CosmosAsync.get(`https://spclient.wg.spotify.com/audio-attributes/v1/audio-analysis/${uri.split(':').pop()}?format=json`), 6000);
      if (!(d && d.segments && d.segments.length)) throw new Error('no analysis');
      if (d && d.track && !FACTS.has(uri) && setFacts(uri, d.track)) caps.facts = true;
      if (d && d.segments && d.segments.length) {
        ANA.set(uri, { segments: d.segments });
        if (ANA.size > 4) ANA.delete(ANA.keys().next().value);
        caps.analysis = true;
        if (VIS.uri === uri) VIS.analysis = ANA.get(uri);
      }
    } catch (e) { VIS.fails = (VIS.fails || 0) + 1; if (caps.analysis !== true) caps.analysis = false; }
  }
  function segAt(t) {
    const g = VIS.analysis.segments; let lo = 0, hi = g.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (g[mid].start <= t) lo = mid; else hi = mid - 1; }
    return g[lo];
  }
  function meterTargets(now) {
    if (now - VIS.powerOn < 520) return [3, 3];        // switched on: the needles swing up once, then settle
    if (!view('playing')) return [-21, -21];
    // between two readings of Spotify's position, the music has moved on: carry it forward, so the needles follow the song
    const t = posNow() / 1000;      // already counted on from the last reading
    if (VIS.analysis) {
      const s = segAt(t), att = clamp(1 - (t - s.start - (s.loudness_max_time || 0)) / Math.max(0.12, s.duration || 0.2), 0, 1);
      const db = ((s.loudness_max == null ? -30 : s.loudness_max) + 4) * 0.9 - (1 - att) * 3;
      const tb = (s.timbre && s.timbre[1]) || 0;
      return [clamp(db + tb * 0.01, -20, 3), clamp(db - tb * 0.01 - 0.6, -20, 3)];
    }
    // no analysis: a believable programme level, pulsing near the song's beat
    const bpm = 118, ph = (t * bpm / 60) % 1, beat = Math.exp(-ph * 6);
    const base = -7 + 2.4 * Math.sin(now / 1900) + 1.6 * Math.sin(now / 670);
    return [clamp(base + beat * 6 + Math.sin(now / 130) * 1.2, -20, 2.5), clamp(base - 0.8 + beat * 5.5 + Math.sin(now / 157) * 1.2, -20, 2.5)];
  }

  /* ------------------------------------------------------------------ lyrics (Spotify's own, timed line by line) */
  const LYR = { cache: new Map(), loading: '' };
  const lyrFor = (uri) => LYR.cache.get(uri);
  async function loadLyrics(uri) {
    const old = LYR.cache.get(uri); if (old && old.retryAt && old.retryAt < Date.now()) LYR.cache.delete(uri);
    if (!uri || LYR.cache.has(uri) || LYR.loading === uri || !/^spotify:track:/.test(uri)) return;
    LYR.loading = uri;
    let entry = { lines: null, msg: 'No lyrics for this song' };
    try {
      const id = uri.split(':').pop();
      const r = await timeout(SP().CosmosAsync.get(`https://spclient.wg.spotify.com/color-lyrics/v2/track/${id}?format=json&vocalRemoval=false&market=from_token`), 7000);
      const ly = r && r.lyrics;
      if (ly && ly.lines && ly.lines.length) {
        const timed = ly.syncType === 'LINE_SYNCED';
        let lines = ly.lines.map((l) => ({ t: +l.startTimeMs || 0, w: String(l.words || '').trim() })).filter((l) => l.w && l.w !== '♪');
        if (!timed) { const d = live.durMs || 180000; lines = lines.map((l, i) => ({ t: (i / lines.length) * d * 0.95, w: l.w })); }
        if (lines.length) entry = { lines, msg: '' };
        caps.lyrics = true;
      }
    } catch (e) { if (caps.lyrics !== true) caps.lyrics = false; entry.retryAt = Date.now() + 2 * 60000; }
    LYR.cache.set(uri, entry); if (LYR.cache.size > 6) LYR.cache.delete(LYR.cache.keys().next().value);
    LYR.loading = ''; refresh(true);
  }
  function lyricAt(uri, ms) {
    const e = lyrFor(uri); if (!e) return { now: '', next: '', msg: 'Loading lyrics…', i: -2 };
    if (!e.lines) return { now: '', next: '', msg: e.msg, i: -3 };
    const L = e.lines; let lo = 0, hi = L.length - 1, i = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (L[mid].t <= ms + 250) { i = mid; lo = mid + 1; } else hi = mid - 1; }
    return { now: i >= 0 ? L[i].w : '♪', next: L[i + 1] ? L[i + 1].w : '', msg: '', i };
  }

  /* ------------------------------------------------------------------ song facts: tempo and key */
  const KEYN = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const FACTS = new Map();
  function setFacts(uri, f) {
    if (!f || !(f.tempo > 0)) return false;
    const k = f.key >= 0 && f.key < 12 ? KEYN[f.key] : '', minor = f.mode === 0;
    FACTS.set(uri, { long: `${Math.round(f.tempo)} BPM${k ? ' · ' + k + (minor ? ' minor' : ' major') : ''}`, short: `${Math.round(f.tempo)} BPM${k ? ' ' + k + (minor ? 'm' : '') : ''}` });
    if (FACTS.size > 8) FACTS.delete(FACTS.keys().next().value);
    return true;
  }
  const factsBusy = new Set(), factsMiss = new Map();
  async function loadFacts(uri) {
    if (!uri || FACTS.has(uri) || factsBusy.has(uri) || !/^spotify:track:/.test(uri)) return;
    if ((factsMiss.get(uri) || 0) > Date.now() || (factsMiss.get('*') || 0) > Date.now()) return;
    factsBusy.add(uri);
    let ok = false;
    try {
      const id = uri.split(':').pop();
      const r = await timeout(SP().CosmosAsync.get(`https://spclient.wg.spotify.com/audio-attributes/v1/audio-features/${id}?format=json`), 6000);
      ok = setFacts(uri, r); if (ok) { caps.facts = true; refresh(true); }
    } catch (e) {}
    if (!ok) {
      factsMiss.set(uri, Date.now() + 10 * 60000); if (factsMiss.size > 50) factsMiss.delete(factsMiss.keys().next().value);
      FACTS_FAILS = caps.facts === true ? 0 : FACTS_FAILS + 1;
      if (FACTS_FAILS >= 3) { caps.facts = false; factsMiss.set('*', Date.now() + 30 * 60000); }   // this Spotify doesn't offer them: rest for half an hour
    }
    factsBusy.delete(uri);
  }
  let FACTS_FAILS = 0;

  /* ------------------------------------------------------------------ radio: Spotify makes a mix from a song, playlist, album or artist */
  async function startRadio(seed) {
    if (!seed) return false;
    try {
      const r = await timeout(SP().CosmosAsync.get(`https://spclient.wg.spotify.com/inspiredby-mix/v2/seed_to_playlist/${seed}?response-format=json`), 7000);
      const u = r && r.mediaItems && r.mediaItems[0] && r.mediaItems[0].uri;
      if (u && await sp.playUri(u)) { caps.radio = true; return u; }
    } catch (e) {}
    const p = seed.split(':');
    if (await sp.playUri(`spotify:station:${p[1]}:${p[2]}`)) { caps.radio = true; return 'station'; }
    return false;
  }

  /* ------------------------------------------------------------------ speakers: Spotify Connect devices */
  const DEV = { list: null, busy: false, timer: null };
  async function loadDevices() {
    if (DEV.busy) return; DEV.busy = true;
    let list = null;
    try {
      const C = API().ConnectAPI; const st = (C && (C.state || (C.getState && await timeout(C.getState(), 4000)))) || null;
      if (st && Array.isArray(st.devices)) list = st.devices.map((d) => ({ id: d.id, name: d.name, active: !!(d.isActive || d.is_active || (st.activeDevice && st.activeDevice.id === d.id)) }));
    } catch (e) {}
    if (!list) {
      try {
        const r = await timeout(SP().CosmosAsync.get('https://api.spotify.com/v1/me/player/devices'), 5000);
        if (r && Array.isArray(r.devices)) list = r.devices.map((d) => ({ id: d.id, name: d.name, active: !!d.is_active }));
      } catch (e) {}
    }
    const changed = JSON.stringify(list || []) !== JSON.stringify(DEV.list);
    caps.speakers = !!list; DEV.list = list || []; DEV.busy = false;
    if (changed && stage && S.drawer && !drag.active) fillDrawer();
  }
  async function transferTo(id) {
    try { await timeout(API().ConnectAPI.transferPlayback(id, {}), 5000); return true; } catch (e) {}
    try { await timeout(SP().CosmosAsync.put('https://api.spotify.com/v1/me/player', { device_ids: [id], play: !!view('playing') }), 5000); return true; } catch (e) {}
    return false;
  }

  /* ------------------------------------------------------------------ sounds: each control's own mechanism, material and size
     Every sound is built from what makes it: contact (filtered noise: the surfaces meeting), resonances (damped sine
     modes: the part that rings, high and long for spring steel, short and hollow for plastic, low for the chassis) and,
     for some, friction (a shaped scrape) or a second event (a latch letting go, a solenoid pulling in). They are rendered
     once into sample buffers and played with a little natural variation. Quiet is the same mechanism heard from further
     away: lower and darker, not a different sound. */
  const SFX = { ctx: null, win: null, out: null, lp: null, bus: null, md: null, pan: 0, last: {}, buf: new Map() };
  // [time s, kind, ...]  'n' noise: band Hz, Q, decay s (to -60 dB), amp, [attack s]   'm' mode: Hz, decay s, amp   's' scrape: band Hz, Q, length s, amp, attack s
  const R = {
    // a small tactile switch: the window and drawer buttons
    small: [[0, 'n', 4600, 2, .006, .3], [0, 'm', 6100, .01, .06], [0, 'm', 2900, .008, .05], [.004, 'm', 380, .012, .05]],
    // Vectonic: a rubber-domed soft-touch key over a micro switch; released, the dome lifts it back
    softDown: [[0, 'n', 1400, .8, .01, .08, .003], [.008, 'n', 3900, 1.6, .004, .24], [.008, 'm', 5200, .006, .06], [.01, 'm', 210, .022, .13]],
    softUp: [[0, 'n', 4300, 1.6, .003, .12], [0, 'm', 5500, .005, .035], [.004, 'm', 260, .012, .04]],
    // Technix: a solid aluminium cap on a short, firm switch: a dry tick, the metal answering high and very briefly, no rubber in it
    capDown: [[0, 'n', 5200, 2.2, .003, .16], [0, 'm', 6400, .007, .05], [.006, 'n', 3400, 2, .004, .22], [.006, 'm', 4350, .016, .055], [.006, 'm', 2380, .012, .05], [.008, 'm', 250, .018, .12]],
    capUp: [[0, 'n', 4700, 2, .003, .12], [0, 'm', 4650, .012, .04], [.002, 'm', 290, .01, .04]],
    // Technix: the guide posts run into their V-blocks one after the other; the pinch roller is snapped onto the capstan by its solenoid, and let go
    datSeat: [[0, 'n', 3300, 2.2, .003, .14], [0, 'm', 2700, .014, .06], [.03, 'n', 3000, 2.2, .003, .11], [.03, 'm', 2480, .014, .05], [.03, 'm', 190, .03, .06]],
    datPinch: [[0, 'n', 1500, 1, .005, .16], [0, 'm', 170, .035, .13], [0, 'm', 1250, .012, .06], [.004, 'n', 3800, 2, .002, .06]],
    datUnpinch: [[0, 'n', 2100, 1.2, .004, .11], [0, 'm', 230, .022, .07]],
    // Lohr's record player: a relay and the platter's idler wheel taking hold; the needle finds the groove (a soft thump, then the run-in's crackle); it lifts out
    platter: [[0, 'n', 1900, 1.2, .005, .14], [0, 'm', 330, .025, .09], [.05, 's', 210, 1.1, .85, .05, .2], [.05, 'w', 38, 75, .9, .05, .2]],
    needleDown: [[0, 'm', 92, .06, .2], [0, 'n', 700, .7, .02, .12], [.004, 'n', 2600, 1, .006, .1], [.05, 's', 3600, .7, .75, .02, .04], [.13, 'n', 4800, 2, .001, .2], [.21, 'n', 3900, 2, .001, .12], [.34, 'n', 5200, 2, .001, .17], [.39, 'n', 3300, 2, .0012, .09], [.55, 'n', 4600, 2, .001, .11], [.71, 'n', 5000, 2, .001, .06]],
    needleUp: [[0, 'n', 1700, 1, .006, .1], [0, 'm', 140, .03, .07], [.012, 'm', 900, .01, .04]],
    armRest: [[0, 'n', 1300, .9, .008, .13], [0, 'm', 410, .02, .1], [.002, 'm', 1150, .01, .04]],
    // Vectonic: the logic-control mechanism answers a moment later: a solenoid pulls in softly and is loudest when it seats
    solenoid: [[0, 'm', 640, .025, .035], [0, 'n', 1150, .8, .02, .06], [.034, 'm', 98, .055, .13], [.034, 'm', 315, .035, .1], [.034, 'n', 2400, 1.2, .012, .17], [.034, 'm', 1850, .03, .06]],
    // Ozaki: a metal-capped piano key; the cap is touched, the latch catches on spring steel, the key bottoms on the chassis
    pianoDown: [[0, 'n', 2200, 1, .006, .1], [.012, 'n', 3600, 3, .008, .3], [.012, 'm', 3150, .05, .045], [.012, 'm', 4770, .03, .03], [.012, 'm', 1180, .03, .05], [.018, 'm', 145, .045, .19], [.018, 'm', 430, .032, .13], [.018, 'm', 690, .022, .07], [.018, 'n', 720, .7, .02, .14]],
    // ...the big PLAY key also drags the pinch roller and capstan into the tape
    pianoPlay: [[0, 'n', 2000, 1, .007, .11], [.014, 'n', 3300, 3, .009, .32], [.014, 'm', 2950, .06, .05], [.014, 'm', 4400, .035, .03], [.014, 'm', 1090, .035, .055], [.02, 'm', 118, .055, .24], [.02, 'm', 380, .036, .15], [.02, 'm', 610, .025, .08], [.02, 'n', 640, .7, .025, .16], [.045, 's', 520, .6, .08, .1, .02], [.05, 'm', 236, .08, .08]],
    // a piano key springing back up and stopping against its top rail
    pianoUp: [[0, 'n', 3000, 2, .005, .17], [0, 'm', 2650, .03, .045], [.009, 'm', 165, .022, .11], [.009, 'n', 900, .8, .008, .06]],
    // the finger leaves a key that has latched: only the last bit of overtravel comes back
    pianoHold: [[0, 'n', 2600, 2, .003, .07], [.003, 'm', 190, .014, .05], [.003, 'm', 2900, .02, .012]],
    // STOP frees the PLAY key: the latch lets go, the key flies up, the head block drops back on its springs
    pianoFree: [[0, 'n', 3400, 3, .005, .16], [0, 'm', 2750, .045, .04], [.012, 'm', 158, .03, .16], [.012, 'n', 880, .8, .01, .08], [.04, 'm', 232, .05, .11], [.04, 'n', 1500, 1, .008, .07]],
    // Ozaki: the interlocking button bank; the bar shifts, the button that was down pops up, the new one latches
    latch: [[0, 'n', 3300, 2.5, .005, .17], [0, 'm', 2600, .05, .035], [.016, 'n', 3900, 3, .006, .3], [.016, 'm', 4100, .06, .04], [.02, 'm', 260, .025, .12]],
    // Lohr: a plastic key flush with the body: a hollow tock, short and dry
    flushDown: [[0, 'n', 1600, 1.2, .008, .25], [0, 'm', 1250, .016, .12], [.003, 'm', 340, .02, .1]],
    flushUp: [[0, 'n', 2000, 1.2, .005, .1], [0, 'm', 1420, .01, .05]],
    flushFree: [[0, 'n', 1900, 1.4, .005, .12], [0, 'm', 1380, .012, .06], [.028, 'm', 310, .024, .09], [.028, 'n', 1100, 1, .008, .07]],
    // Lohr: a plastic slide switch: the slider scrapes along its slot and drops into the detent
    slide: [[0, 's', 2600, .8, .05, .1, .02], [.05, 'n', 3500, 2, .004, .18], [.05, 'm', 900, .012, .06]],
    // Ozaki: a ball detent in the volume knob's shaft, one per step
    detent: [[0, 'n', 5200, 3, .002, .1], [0, 'm', 3800, .006, .03]],
    // Technix, and Vectonic's tuner: a greased potentiometer in a solid knob: soft, close, almost felt rather than heard
    knob: [[0, 'n', 1500, 1.2, .003, .06], [0, 'm', 430, .007, .045]],
    // the output relay closing when the set is switched on: a small armature snapping onto its core
    relay: [[0, 'n', 3100, 1.4, .003, .17], [0, 'm', 1760, .014, .1], [.0018, 'm', 870, .02, .11], [.0055, 'n', 2300, 2, .003, .09], [.0055, 'm', 1690, .01, .05]],
    // a skip: the reels are thrown forward and caught again
    skip: [[0, 'w', 60, 190, .42, .02, .06], [0, 's', 900, 1.1, .42, .07, .12], [.4, 'n', 1300, 1, .012, .07], [.4, 'm', 205, .03, .06]],
    // Lohr: the ribbed disc turns smoothly; only a faint ridge under the thumb
    disc: [[0, 'n', 2200, 1, .003, .045]],
    // the tuner pointer passing a station
    dial: [[0, 'n', 2800, 2, .003, .07], [0, 'm', 1900, .006, .02]],
    // cassette doors: Ozaki springs open and stops; Vectonic glides on a damper; Lohr's plastic lid pops
    // (timed to the door's swing: the latch lets go at once, the spring throws it to its stop at 0.13 s, it settles back against the spring)
    doorOpen_silver: [[0, 'n', 3000, 2, .006, .25], [.01, 'm', 600, .08, .05], [.01, 's', 900, .6, .125, .055, .02, 1], [.13, 'm', 180, .04, .2], [.13, 'n', 1400, 1, .01, .1], [.29, 'm', 210, .025, .06]],
    // (the oil damper lets the door down over a second: a soft hiss all the way, a gentle stop at the end)
    doorOpen_black84: [[0, 'n', 2600, 2, .005, .16], [.03, 's', 650, .5, .955, .028, .18, 1], [.98, 'm', 150, .05, .08], [.98, 'n', 900, 1, .01, .04]],
    doorOpen_bauhaus: [[0, 'n', 1800, 1, .01, .25], [0, 'm', 520, .03, .12], [.075, 'n', 2400, 2, .006, .08], [.075, 'm', 760, .012, .05], [.2, 'n', 2100, 2, .004, .03]],
    // closing is a push by hand: a faint hinge swish, then the latch catches as the door arrives
    doorClose_silver: [[0, 's', 1100, .6, .24, .016, .05, 1], [.235, 'm', 160, .05, .28], [.235, 'n', 1100, .9, .015, .2], [.243, 'n', 3400, 3, .006, .22], [.243, 'm', 3000, .04, .04]],
    doorClose_black84: [[0, 's', 700, .5, .335, .027, .08, 1], [.33, 'm', 140, .05, .14], [.33, 'n', 2800, 2.5, .005, .14]],
    // Technix: the flap is lowered and raised by a small motor through a gear train: a thin whine over a low grind, a soft stop
    doorOpen_dat: [[0, 'n', 3000, 2, .004, .1], [.02, 's', 340, 1.2, .765, .04, .05, 1], [.02, 's', 960, 7, .765, .024, .06, 1], [.78, 'm', 150, .04, .08], [.78, 'n', 1200, 1, .01, .05]],
    doorClose_dat: [[0, 's', 340, 1.2, .725, .038, .05, 1], [0, 's', 900, 7, .725, .022, .06, 1], [.72, 'm', 130, .05, .11], [.72, 'n', 2600, 2.5, .005, .11]],
    // Technix's transport: the loading motor threads the tape round the drum (a low grind, a thin gear whine, a soft stop),
    // then the head drum runs up to speed with a rising whine, and runs down again on Stop
    datLoad: [[0, 's', 300, 1.4, 1.325, .03, .08, 1], [0, 's', 1150, 8, 1.325, .05, .1, 1], [0, 'w', 430, 560, 1.325, .006, .1], [0, 'w', 118, 130, 1.325, .0025, .1], [1.32, 'm', 140, .05, .07]],
    datSpinUp: [[0, 'w', 140, 1250, 1.25, .011, .25], [0, 'w', 70, 625, 1.25, .008, .25]],
    datSpinDown: [[0, 'w', 1250, 110, 1.5, .01, .02], [0, 'w', 625, 55, 1.5, .007, .02]],
    doorClose_bauhaus: [[0, 's', 1300, .6, .195, .013, .04, 1], [.19, 'n', 1500, 1, .012, .28], [.19, 'm', 480, .03, .14], [.194, 'm', 1300, .015, .06]],
    // the settings drawer: runners slide, then it meets its stop
    // lived-in: an old key's looser fit rattles once as it lands; a dry hinge creaks as the door swings
    rattle: [[0, 'n', 5200, 3, .003, .3], [.012, 'n', 4600, 3, .003, .22], [.012, 'm', 2300, .008, .05]],
    creak: [[0, 's', 1650, 9, .24, .5, .05], [.05, 's', 1900, 11, .14, .35, .03]],
    drawerOpen: [[0, 's', 520, .6, .305, .036, .1, 1], [.3, 'm', 120, .05, .08], [.3, 'n', 1200, 1, .01, .06]],
    drawerClose: [[0, 's', 560, .6, .205, .036, .06, 1], [.2, 'm', 130, .05, .09], [.2, 'n', 1500, 1, .012, .08]],
  };
  // level of each sound against the others, as they would be heard at arm's length
  const LEVEL = {
    capDown: 1.6,
    capUp: 1.7,
    datSeat: 1.2,
    datPinch: 1.1,
    datUnpinch: 1.1,
    needleDown: .75,
    needleUp: 1.2,
    platter: 1,
    armRest: 1.5,
    flushDown: 1.9,
    doorOpen_bauhaus: 1.3,
    doorClose_bauhaus: 1.3,
    knob: 2.6,
    pianoHold: 1.4,
    pianoFree: 1.2,
    flushFree: 1.7,
    detent: 3,
    disc: 4,
    dial: 3,
    softDown: 1.7,
    softUp: 1.8,
    latch: 1.6,
    slide: 1.7,
    pianoUp: 1.5,
    flushUp: 2.4,
    doorOpen_black84: 1.7,
    small: .9,
    creak: .32
  };
  function renderSfx(c, id, take = 0) {
    // no key lands twice in the same way: each take strikes a little higher or lower, a little earlier or later
    let sj = take * 7919 + 17; const jt = (a) => { sj = (sj * 16807) % 2147483647; return take ? 1 + (sj / 2147483647 - .5) * 2 * a : 1; };
    const parts = take ? R[id].map((p) => {
      const q = p.slice();
      if (q[0] < .06) q[0] *= jt(.16);
      if (q[1] === 'm') { q[2] *= jt(.012); q[3] *= jt(.12); q[4] *= jt(.2); } else if (q[1] === 'n') { q[2] *= jt(.06); q[5] *= jt(.16); }
      return q;
    }) : R[id],
      sr = c.sampleRate;
    let len = 0; for (const p of parts) len = Math.max(len, p[0] + (p[1] === 's' || p[1] === 'w' ? p[4] + .02 : p[1] === 'n' ? p[4] * 1.2 + (p[7] || 0) : p[3] * 1.1));
    const n = Math.ceil((len + .01) * sr), d = new Float32Array(n);
    let seed = id.length * 9301 + 49297 + take * 31337;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280 * 2 - 1; };
    for (const p of parts) {
      const s0 = Math.floor(p[0] * sr);
      if (p[1] === 'w') {
        // a motor's whine: a tone sliding from one pitch to another, eased, faded in and out
        const [, , f0, f1, dur, amp, at] = p, N = Math.floor(dur * sr), A = Math.max(1, Math.floor(at * sr));
        let ph = 0;
        for (let i = 0; i < N && s0 + i < n; i++) {
          const x = i / N, f = f0 + (f1 - f0) * (1 - Math.pow(1 - x, 2));
          ph += 2 * Math.PI * f / sr;
          d[s0 + i] += Math.sin(ph) * amp * Math.min(1, i / A) * Math.min(1, (1 - x) / .3);
        }
      } else if (p[1] === 'm') {
        const [, , f, dec, amp] = p, w = 2 * Math.PI * f / sr, k = Math.exp(-6.9 / (dec * sr)), att = Math.max(1, Math.floor(.0004 * sr));
        let a = amp;
        for (let i = 0; s0 + i < n && a > 1e-5; i++) { d[s0 + i] += (i < att ? i / att : 1) * a * Math.sin(w * i); a *= k; }
      } else {
        // band-passed noise (biquad), with an exponential decay or a rise-and-fall scrape
        // (a click of a thousandth of a second needs a start shorter than itself)
        const scrape = p[1] === 's',
          f = p[2],
          q = p[3],
          amp = scrape ? p[5] : p[5],
          dur = scrape ? p[4] : p[4] * 1.2 + (p[6] || 0),
          att = Math.max(1, Math.floor((scrape ? p[6] : p[6] || Math.min(.0005, .03 * p[4])) * sr)),
          hz = 13 + id.length * 5.3 % 11 + take * .7,
          wob = /^(needle|platter|arm)/.test(id) ? 0 : .13;
        const w0 = 2 * Math.PI * f / sr, al = Math.sin(w0) / (2 * q), a0 = 1 + al, b0 = al / a0, b2 = -al / a0, a1 = -2 * Math.cos(w0) / a0, a2 = (1 - al) / a0;
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        const N = Math.floor(dur * sr), k = scrape ? 0 : Math.exp(-6.9 / (p[4] * sr));
        let e = 1;
        for (let i = 0; i < N && s0 + i < n; i++) {
          const x = rnd(), y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y;
          let env;
          // the runner's texture: an uneven wobble, each mechanism its own. What moves until it meets its stop (p[7]) is heard until it does
          if (scrape) {
            const t = i / N;
            const s = i / sr * 2 * Math.PI;
            env = (i < att ? i / att : 1) * (p[7] ? Math.min(1, (N - i) / (.015 * sr)) : Math.pow(1 - t, 1.6)) * (1 - 2 * wob + wob * (Math.sin(s * hz) + Math.sin(s * hz * 1.618 + 1)));
          }
          else { env = (i < att ? i / att : 1) * e; e *= k; }
          d[s0 + i] += y * env * amp * 2.2;
        }
      }
    }
    const lv = LEVEL[id] || 1; for (let i = 0; i < n; i++) d[i] *= lv;
    const b = c.createBuffer(1, n, sr); b.getChannelData(0).set(d); return b;
  }
  /* what the sounds are heard through: the case of the player rings along with every key (steel, damped steel, a plastic
     shell, a heavy glass-fronted box), and the table and the room answer very faintly a moment later. Each sound comes
     from where its key is. [modes Hz, decay s, share], then how much of the case and of the room is heard */
  const BODY = {
    silver: { m: [[172, .09, .8], [318, .075, 1], [547, .06, .7], [905, .05, .45], [1480, .035, .3], [2350, .028, .16]], body: .3, room: .12 },
    black84: { m: [[148, .06, 1], [290, .045, .8], [510, .035, .5], [860, .022, .25]], body: .28, room: .1 },
    bauhaus: { m: [[236, .034, 1], [428, .03, .9], [735, .022, .6], [1190, .015, .35]], body: .34, room: .1 },
    dat: { m: [[96, .06, 1], [187, .05, .9], [355, .034, .5], [640, .022, .25]], body: .3, room: .1 },
  };
  function bodyIR(c, md) {
    const B = BODY[md] || BODY.silver, sr = c.sampleRate, n = Math.ceil(.24 * sr), out = c.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) {
      const m = new Float32Array(n), r = new Float32Array(n); let seed = 4711 + ch * 977, lp = 0;
      B.m.forEach(([f, dec, a], i) => {
        const w = 2 * Math.PI * f * (1 + (ch ? .004 : -.004) * (i % 2 ? 1 : -1)) / sr, k = Math.exp(-6.9 / (dec * sr));
        let e = a;
        for (let j = 0; j < n && e > 1e-5; j++) { m[j] += e * Math.sin(w * j); e *= k; }
      });
      const kr = Math.exp(-6.9 / (.2 * sr));
      for (let j = Math.floor(.004 * sr), e = 1; j < n; j++) { seed = (seed * 16807) % 2147483647; lp += .16 * (seed / 2147483647 * 2 - 1 - lp); r[j] = lp * e; e *= kr; }
      // the table top, the wall behind, the ceiling
      for (const [t, g] of ch ? [[.0031, .5], [.0083, .3], [.0137, .22]] : [[.0027, .5], [.0071, .32], [.0151, .2]]) r[Math.floor(t * sr)] += g * .6;
      const en = (q) => { let x = 0; for (const v of q) x += v * v; return Math.sqrt(x) || 1; }, em = en(m), er = en(r), d = out.getChannelData(ch);
      for (let j = 0; j < n; j++) d[j] = m[j] / em * B.body + r[j] / er * B.room;
    }
    return out;
  }
  // the way from a key to the ear: dry, plus the case and the room
  function soundPath(c, md, to) {
    const bus = c.createGain(), cv = c.createConvolver(); cv.normalize = false; cv.buffer = bodyIR(c, md);
    bus.connect(to); bus.connect(cv).connect(to); return bus;
  }
  const TAKES = 4;
  function sfx(id, at = 0, gain = 1, pan = SFX.pan) {
    if (!R[id]) return;
    const c = SFX.ctx;
    let k = Math.floor(Math.random() * TAKES); if (k === SFX.last[id]) k = (k + 1) % TAKES; SFX.last[id] = k;
    const key = id + ':' + k; let b = SFX.buf.get(key); if (!b) { b = renderSfx(c, id, k); SFX.buf.set(key, b); }
    const src = c.createBufferSource(); src.buffer = b;
    src.playbackRate.value = 1 + (Math.random() - .5) * .02;
    const g = c.createGain(); g.gain.value = gain * 1.36 * (.9 + Math.random() * .2);
    // (the head drum is balanced: it does not shake the case, whose tones would swell as it runs through them)
    src.connect(g).connect(panner(c, pan)).connect(/^datSpin/.test(id) ? SFX.lp : SFX.bus); src.start(c.currentTime + .004 + at);
  }
  function panner(c, x) { if (!c.createStereoPanner) return c.createGain(); const p = c.createStereoPanner(); p.pan.value = clamp(x || 0, -.4, .4); return p; }
  /* winding: the motor runs up, the reels whirr and the tape rushes past for as long as the key is held, and the brakes
     catch it when the key is let go. One seamless loop per player. [motor Hz, its share, whirr band Hz, share, tape rush, level] */
  const WIND = { silver: [58, .5, 760, .8, .25, .11], black84: [96, .45, 1150, .6, .3, .085], bauhaus: [126, .8, 980, .5, .15, .1], dat: [210, .5, 1900, .5, .4, .06] };
  function windLoop(c, md) {
    const [f, fa, wf, wa, ta] = WIND[md] || WIND.silver, sr = c.sampleRate, n = Math.floor(1.5 * sr), x = Math.floor(.25 * sr), d = new Float32Array(n + x), tone = new Float32Array(n); let seed = 991;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; },
      bp = (fr, q) => {
        const w0 = 2 * Math.PI * fr / sr, al = Math.sin(w0) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w0) / a0, a2 = (1 - al) / a0;
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        return (v) => { const y = b0 * (v - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; };
      };
    const whirr = bp(wf, 1.1), low = bp(wf * .42, 1.4), rush = bp(4200, .7), T = 2 * Math.PI / sr;
    for (let i = 0; i < n + x; i++) {
      const t = i / sr, hub = .7 + .3 * Math.sin(2 * Math.PI * 14 * t) * (.75 + .25 * Math.sin(2 * Math.PI * 2 * t)), nz = rnd();      // the hubs' six drive teeth beat in the whirr
      tone[i % n] = fa * (.6 * Math.sin(T * f * (i % n)) + .3 * Math.sin(T * 2 * f * (i % n) + 1) + .14 * Math.sin(T * 5 * f * (i % n) + 2)) * .5;
      d[i] = wa * hub * (whirr(nz) * 2.2 + low(nz) * 1.6) + ta * rush(nz) * 1.3;
    }
    // (the motor's tone fits the loop a whole number of times: only the noise is cross-faded, or it would swell at every turn)
    const b = c.createBuffer(1, n, sr), o = b.getChannelData(0);
    for (let i = 0; i < n; i++) { const k = i < x ? i / x : 1; o[i] = d[i] * Math.sqrt(k) + (i < x ? d[n + i] * Math.sqrt(1 - k) : 0) + tone[i]; }
    return b;
  }
  function windSound(on) {
    try {
      const w = SFX.wind;
      if (!on) {
        if (!w) return; SFX.wind = null;
        const c = w.c, t = c.currentTime; if (c.state === 'closed') return;
        for (const [q, v, d] of [[w.g.gain, 0, .2], [w.s.playbackRate, .3, .22]]) { q.cancelScheduledValues(t); q.setValueAtTime(q.value, t); q.linearRampToValueAtTime(v, t + d); }
        w.s.stop(t + .26); if (soundReady() && SFX.ctx === c) sfx(S.model === 'silver' ? 'pianoHold' : 'softUp', .16, .7, w.x);      // the brakes
        return;
      }
      if (w || !soundReady()) return;
      const c = SFX.ctx, md = S.model, key = 'wind:' + md; let b = SFX.buf.get(key); if (!b) { b = windLoop(c, md); SFX.buf.set(key, b); }
      const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime, x = doorPan(); s.buffer = b; s.loop = true;
      s.playbackRate.setValueAtTime(.35, t); s.playbackRate.linearRampToValueAtTime(on < 0 ? .97 : 1.03, t + .5);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((WIND[md] || WIND.silver)[5] * 1.36, t + .3);
      s.connect(g).connect(panner(c, x)).connect(SFX.bus); s.start(t); SFX.wind = { c, s, g, x }; cancel(SFX.sleep);
    } catch (e) {}
  }
  // where the tape is on the front, and where the pointer is: the ears follow the eyes, within reason
  const doorPan = () => (S.form === 'S' ? (S.model === 'black84' || S.model === 'bauhaus' ? 0 : -.2) : S.form !== 'M' ? (S.model === 'bauhaus' ? -.2 : 0) : S.model === 'bauhaus' ? .04 : -.2);
  const panAt = (ev) => { try { SFX.pan = clamp((localX(ev) / stage.D.w - .5) * .62, -.32, .32); } catch (e) { SFX.pan = 0; } };
  function soundReady() {
    if (!S.sound || !(S.soundVol > 0)) return false;
    const w = (doc && doc.defaultView) || window;
    if (!SFX.ctx || SFX.win !== w || SFX.ctx.state === 'closed') {
      const AC = w.AudioContext || w.webkitAudioContext; if (!AC) return false;
      if (SFX.ctx && SFX.ctx.state !== 'closed') SFX.ctx.close().catch(() => {});
      SFX.ctx = new AC({ latencyHint: 'interactive' }); SFX.win = w; SFX.buf.clear();
      SFX.lp = SFX.ctx.createBiquadFilter(); SFX.lp.type = 'lowpass'; SFX.out = SFX.ctx.createGain();
      SFX.lp.connect(SFX.out).connect(SFX.ctx.destination); SFX.bus = null; SFX.wind = null;
    }
    if (!SFX.bus || SFX.md !== S.model) { SFX.bus = soundPath(SFX.ctx, S.model, SFX.lp); SFX.md = S.model; }
    const quiet = S.soundVol < .8;
    SFX.out.gain.value = quiet ? .38 : .9; SFX.lp.frequency.value = quiet ? 3200 : 16000; SFX.lp.Q.value = .5;      // further away: lower and darker
    if (SFX.ctx.state === 'suspended') SFX.ctx.resume().catch(() => {});
    cancel(SFX.sleep); SFX.sleep = later(() => { if (SFX.ctx && !SFX.wind && SFX.ctx.state === 'running') SFX.ctx.suspend().catch(() => {}); }, 4000);
    return true;
  }
  /* what each control is made of, player by player */
  const TRANSPORT = /^(play|playpause|pause|stop|rew|ff|eject|heart)$/;
  function sound(kind, what) {
    try {
      if (!soundReady()) return;
      const md = S.model, soft = md === 'black84' || md === 'dat';      // the two players with soft-touch keys
      if (kind === 'press') {
        SFX.pressAt = performance.now();
        if (md === 'silver') sfx(what === 'play' || what === 'playpause' ? 'pianoPlay' : 'pianoDown');
        else if (md === 'black84') { sfx('softDown'); if (TRANSPORT.test(what) && what !== 'heart') sfx('solenoid', .075, what === 'play' ? 1 : .8); }
        else if (md === 'dat') { sfx('capDown'); if (TRANSPORT.test(what) && what !== 'heart' && what !== 'eject') sfx('solenoid', .06, what === 'play' ? .6 : .45); }
        else sfx('flushDown');
        if (what === 'stop' && view('playing') && (md === 'silver' || md === 'bauhaus')) sfx(md === 'silver' ? 'pianoFree' : 'flushFree', .034, .8);      // STOP lets the PLAY key go
        if (S.condition === 'lived') sfx('rattle', md === 'silver' ? .02 : .012, soft ? .4 : .7);
      } else if (kind === 'release') {
        const held = what === 'play' || what === 'pause' && S.form === 'M' && view('playing');      // it stays down: only the finger leaves
        sfx(md === 'silver' ? (held ? 'pianoHold' : 'pianoUp') : md === 'dat' ? 'capUp' : soft ? 'softUp' : 'flushUp', 0, held && md === 'bauhaus' ? .45 : 1);
        if ((what === 'ff' || what === 'rew') && !drag.wound && stage && stage.parts.reelLHub && md !== 'dat' && view('playing') && !ui.doorOpen && !calm()) sfx('skip', .09, .8, doorPan());
      }
      else if (kind === 'switch') sfx(what === 'latch' ? 'latch' : md === 'bauhaus' ? 'slide' : md === 'dat' ? 'capDown' : soft ? 'softDown' : 'latch');
      else if (kind === 'detent') sfx(md === 'bauhaus' ? 'disc' : md === 'silver' ? 'detent' : 'knob');
      else if (kind === 'dat') sfx(what, 0, S.soundVol < .8 ? .7 : 1, doorPan());
      else if (kind === 'door') {
        sfx((what === 'close' ? 'doorClose_' : 'doorOpen_') + (R['doorOpen_' + md] ? md : 'silver'), what !== 'close' && md === 'dat' && S.form === 'M' ? trayDelay() : 0, 1, doorPan());
        if (S.condition === 'lived' && !soft) sfx('creak', .01, .8, doorPan());
      }
      else if (kind === 'drawer') sfx(what === 'close' ? 'drawerClose' : 'drawerOpen', 0, 1, 0);
      else if (kind === 'dial') sfx('dial', 0, 1, 0);
      else sfx('small');
    } catch (e) {}
  }

  /* ------------------------------------------------------------------ the cassette takes its colours from the album's cover */
  const ART = new Map();
  /* the cover's colours by hue, weighted by how much of the cover carries them and how strong they are: the main colour,
     and a second clearly different one if the cover has it. A grey or black-and-white cover gives no colour at all,
     so the tape keeps its maker's own inks */
  function coverPalette(d) {
    const N = 24, wt = new Float64Array(N), sum = Array.from({ length: N }, () => [0, 0, 0]); let r = 0, g = 0, b = 0, n = 0, total = 0;
    for (let i = 0; i < d.length; i += 4) {
      const R = d[i], G = d[i + 1], B = d[i + 2]; r += R; g += G; b += B; n++;
      const mx = Math.max(R, G, B), mn = Math.min(R, G, B), ch = (mx - mn) / 255, l = (mx + mn) / 510;
      if (ch < .12 || l < .07 || l > .96) continue;
      const h = mx === R ? ((G - B) / (mx - mn) + 6) % 6 : mx === G ? (B - R) / (mx - mn) + 2 : (R - G) / (mx - mn) + 4;
      const k = Math.floor(h / 6 * N) % N, w = ch * ch;
      wt[k] += w; sum[k][0] += R * w; sum[k][1] += G * w; sum[k][2] += B * w; total += w;
    }
    const dom = [r / n, g / n, b / n].map(Math.round);
    const sm = (k) => wt[(k + N - 1) % N] * .5 + wt[k] + wt[(k + 1) % N] * .5;      // neighbouring hues count a little
    const mean = (k) => {
      const s = [0, 0, 0];
      let w = 0;
      for (const j of [(k + N - 1) % N, k, (k + 1) % N]) { w += wt[j]; for (let c = 0; c < 3; c++) s[c] += sum[j][c]; }
      return s.map((v) => Math.round(v / w));
    };
    let top = -1; for (let k = 0; k < N; k++) if (top < 0 || sm(k) > sm(top)) top = k;
    if (top < 0 || total / n < .012) return { dom, vivid: null, second: null };
    let sec = -1; for (let k = 0; k < N; k++) { const dk = Math.min(Math.abs(k - top), N - Math.abs(k - top)); if (dk >= 3 && sm(k) > sm(top) * .18 && (sec < 0 || sm(k) > sm(sec))) sec = k; }
    return { dom, vivid: mean(top), second: sec >= 0 ? mean(sec) : null };
  }
  function artPalette(url) {
    if (ART.has(url) || !/^https:\/\/i\.scdn\.co\//.test(url)) return;
    ART.set(url, { loading: true });
    if (ART.size > 24) ART.delete(ART.keys().next().value);
    const img = new Image(); img.crossOrigin = 'anonymous'; img.decoding = 'async';
    img.onload = () => safe('art', () => {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, 64, 64);
      // large enough for a record's label and the Technix's cover
      const b = document.createElement('canvas'), n = Math.min(400, Math.max(64, img.naturalWidth || 64));
      b.width = b.height = n;
      const bg = b.getContext('2d');
      bg.imageSmoothingQuality = 'high';
      bg.drawImage(img, 0, 0, n, n);
      ART.set(url, { art: b.toDataURL('image/jpeg', .86), palette: coverPalette(g.getImageData(0, 0, 64, 64).data) });
      refresh(true);
    });
    img.onerror = () => ART.set(url, { failed: true });
    img.src = url;
  }

  /* ------------------------------------------------------------------ the Tuner's stations */
  const ST = { lists: {}, loading: {}, x: 0, v: 0, mode: 'rest', settleAt: 0, target: null, lastPlayed: '' };
  const SOURCE_LOAD = [
    async () => {   // playlists, folders flattened
      const r = await timeout(API().RootlistAPI.getContents(), 6000);
      const out = [];
      const walk = (items) => (items || []).forEach((i) => {
        if (i.type === 'playlist' && i.uri) out.push({ name: i.name || 'Playlist', uri: i.uri }); else if (i.items) walk(i.items);
      });
      walk(r && (r.items || r.rows)); if (!out.length) throw new Error('none'); caps.playlists = true; return out;
    },
    async () => {   // albums in your library
      let items = [];
      try { const r = await timeout(API().LibraryAPI.getContents({ limit: 300, filters: ['0'] }), 6000); items = (r && r.items) || []; } catch (e) {}
      if (!items.length) { const r = await timeout(API().LibraryAPI.getContents({ limit: 300 }), 6000); items = (r && r.items) || []; }
      const out = items.filter((i) => i.type === 'album' && i.uri).map((i) => ({ name: i.name || 'Album', uri: i.uri }));
      if (!out.length) throw new Error('none'); caps.albums = true; return out;
    },
    async () => {   // liked songs, newest first
      let items = [];
      try { const r = await timeout(API().LibraryAPI.getTracks({ limit: 60, offset: 0 }), 6000); items = (r && r.items) || []; } catch (e) {}
      if (!items.length) {
        const r = await timeout(SP().CosmosAsync.get('sp://core-collection/unstable/@/list/tracks/all?responseFormat=protobufJson'), 6000);
        items = ((r && r.item) || []).slice(0, 60).map((x) => ({ uri: x.trackMetadata && x.trackMetadata.link, name: x.trackMetadata && x.trackMetadata.name }));
      }
      const out = items.filter((i) => i && i.uri).map((i) => ({ name: i.name || 'Song', uri: i.uri }));
      if (!out.length) throw new Error('none'); return out;
    },
    async () => {   // radio from what is playing
      const t = live.track; if (!t.uri || caps.radio === false) throw new Error('none');
      const out = [{ name: 'Song radio', uri: t.uri, radio: true }];
      if (t.artistUri) out.push({ name: 'Artist radio', uri: t.artistUri, radio: true });
      if (t.album) out.push({ name: 'Album radio', uri: t.album, radio: true });
      if (/^spotify:playlist:/.test(live.ctx)) out.push({ name: 'Playlist radio', uri: live.ctx, radio: true });
      return out;
    },
  ];
  const sourceOk = (i) => !(i === 1 && caps.albums === false) && !(i === 3 && caps.radio === false) && !(i === 0 && caps.playlists === false);
  async function loadStations(i, force) {
    if (ST.lists[i] && !force) return ST.lists[i];
    if (ST.loading[i]) return ST.loading[i];
    ST.loading[i] = SOURCE_LOAD[i]().then((l) => (ST.lists[i] = l)).catch(() => {
      if (i === 0) caps.playlists = false;
      if (i === 1) caps.albums = false;
      return (ST.lists[i] = []);
    }).finally(() => {
      ST.loading[i] = null;
    });
    return ST.loading[i];
  }
  const stations = () => ST.lists[S.source] || [];
  const tunedIndex = () => {
    const L = stations();
    const c = live.ctx;
    if (S.source === 3) return ST.radioCtx && ST.radioCtx === c ? L.findIndex((s) => s.uri === ST.radioSeed) : -1;
    let i = L.findIndex((s) => s.uri === c);
    if (i < 0 && S.source === 2) i = L.findIndex((s) => s.uri === live.track.uri);
    return i;
  };
  // the station just tuned to, until Spotify says that it plays it: the dial must not show the old one meanwhile
  const pendingIndex = () => {
    const q = ST.pending;
    if (!q) return -1;
    const i = stations().findIndex((s) => s.uri === q.uri);
    if (i < 0 || i === tunedIndex()) { ST.pending = null; cancel(q.t); return -1; }
    return i;
  };
  // Spotify did not take it: the dial goes back to what is really playing
  function tuneGiveUp(q) { if (ST.pending !== q) return; ST.pending = null; const i = tunedIndex(); if (S.form === 'L' && ST.mode === 'rest' && i >= 0) glideTo(i); else refresh(true); }
  // the stations lie RPE.STATION apart in ST.x; a narrower dial draws them closer together
  const dialK = () => (stage && stage.D.dial && stage.D.dial.step || RPE.STATION) / RPE.STATION;
  const nearest = () => clamp(Math.round(ST.x / RPE.STATION), 0, Math.max(0, stations().length - 1));

  /* ------------------------------------------------------------------ UI state */
  const ui = { nowLit: false, radioLit: false, pressed: null, knob: null, volHoldUntil: 0, wind: null, seek: null, diag: false, built: null, glassX: 0 };

  function posNow() {
    if (ui.wind) return ui.wind.pos;
    if (ui.seek) return ui.seek.pos;
    if (opt.posMs && performance.now() < opt.posMs.until) return opt.posMs.v + (view('playing') ? performance.now() - opt.posMs.t0 : 0);
    // between two readings the tape keeps moving: count on from the last one (a few seconds at most)
    return live.playing && live.posAt ? Math.min(live.posMs + Math.min(4000, performance.now() - live.posAt), live.durMs || Infinity) : live.posMs;
  }
  // the tapes this player takes, the one in it now, and its name for the drawer
  const tapeList = () => (S.model === 'dat' ? RPE.DAT_LIST : RPE.CAS_LIST);
  function tapeNow() {
    const k = S.tapePick[S.model];
    if (S.tape === 'pick' && tapeList().includes(k)) return k;
    const c = stage && stage.D && viewState().cas;
    return c || (S.model === 'dat' ? RPE.DAT_FOR.dat : RPE.CAS_FOR[S.model])[S.cw[S.model] || 0];
  }
  function tapeName() { const k = tapeNow(), d = (S.model === 'dat' ? RPE.DATD : RPE.CASD)[k]; return d ? d.name : k; }
  function viewState() {
    const t = live.track, dur = live.durMs / 1000, pos = posNow() / 1000;
    const st = {
      title: t.title, artist: t.artist, durS: dur, posS: pos, dur: dur ? RPE.fmtT(dur) : '', prog: dur ? clamp(pos / dur, 0, 1) : 0,
      playing: view('playing'), shuffle: view('shuffle'), repeat: view('repeat'), vol: ui.knob ? ui.knob.v : view('vol'), liked: view('liked'),
      locked: live.locked, pressed: ui.pressed, counterLeft: S.counterLeft, form: S.form, drawer: S.drawer, art: t.img,
      source: S.source, noRadio: caps.radio === false, noSmart: caps.smart === false, lyrics: S.lyrics, nowLit: ui.nowLit, radioLit: ui.radioLit,
    };
    // Stop leaves the song at its very beginning: that is stopped, not paused, so no key and no word may say PAUSE
    if (!st.playing && (st.posS < .8 || !t.title) && !ui.wind && !ui.seek) st.posS = 0;
    st.off = !t.title && APP && APP.off ? APP.off() : '';      // in the app: Spotify is not there
    const f = FACTS.get(t.uri); if (f) { st.facts = f.long; st.factsShort = f.short; }
    const pal = ART.get(t.img); if (pal && pal.palette) { st.art = pal.art; st.palette = pal.palette; } else { st.art = null; if (t.img && !pal) artPalette(t.img); }
    // the tape in the deck: the one made for this player and colour, or any of the twelve, a new one for each song
    // a tape chosen by hand, if it fits this player (a DAT in the DAT deck, a compact cassette in the others)
    if (S.tape === 'pick') { const k = S.tapePick[S.model]; if ((S.model === 'dat' ? RPE.DAT_LIST : RPE.CAS_LIST).includes(k)) st.cas = k; }
    if (S.tape === 'random') {
      const L = S.model === 'dat' ? RPE.DAT_LIST : RPE.CAS_LIST, u = t.uri || t.title || '';
      let h = 7;
      for (let i = 0; i < u.length; i++) h = (h * 31 + u.charCodeAt(i)) >>> 0;
      st.cas = L[h % L.length];
    }
    // the heads touch the tape only while it plays: they drop for winding and for the door (and Lohr's needle stays up while the song's position is dragged)
    st.heads = !!st.playing && !ui.wind && !ui.cue && !ui.doorOpen && !((ST.pending || ui.seek) && S.form === 'L');
    if (S.model === 'dat') { st.mouth = easeIO(MOUTH.v); st.datLoad = easeIO(DATS.load); st.datPin = DATS.pin; }
    st.album = t.albumName || ''; st.volShow = performance.now() < (ui.volShowUntil || 0);
    if (S.lyrics && t.uri) { const ly = lyricAt(t.uri, posNow()); st.lyricNow = ly.now; st.lyricNext = ly.next; st.lyricMsg = ly.msg; st.lyricI = ly.i; }
    st.form = S.form;
    if (S.form === 'L') {
      st.dialAt = nearest();
      st.stations = stations().map((s) => s.name);
      const hold = ST.mode === 'rest' ? pendingIndex() : -1;
      st.tuned = ST.mode !== 'rest' ? nearest() : hold >= 0 ? hold : tunedIndex();
      if (st.tuned < 0) st.tuned = null;
    }
    return st;
  }

  /* ------------------------------------------------------------------ the stage: all layers of one form, in one look, at one size */
  let doc = document, root = null, stage = null, gen = 0;
  const CSS = `
  .rp-root{position:relative;overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:none;contain:layout paint style;font-family:Jost,'IBM Plex Sans Arabic',sans-serif;-webkit-font-smoothing:antialiased}
  .rp-root *{box-sizing:border-box}
  .rp-l{position:absolute;pointer-events:none}
  .rp-l.clip{overflow:hidden}
  .rp-note{position:absolute;left:50%;bottom:9px;translate:-50% 0;z-index:9;max-width:calc(100% - 18px);width:max-content;padding:6px 11px;border-radius:7px;background:rgb(24 24 25/.96);color:#eceae4;font:500 12px/1.3 'Hanken Grotesk',Jost,sans-serif;text-align:center;box-shadow:0 1px 5px rgb(0 0 0/.4);pointer-events:none;transition:opacity .35s}
  .rp-note.out{opacity:0}
  .rp-say{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);pointer-events:none}
  .rp-root [data-act]{outline:none}
  .rp-root.keys [data-act]:focus{outline:2px solid #fff;outline-offset:1px;box-shadow:0 0 0 5px #1c6fe0;border-radius:4px;z-index:8;overflow:visible}
  .rp-flat>canvas{visibility:hidden}
  .rp-l>svg,.rp-l>canvas{position:absolute;left:0;top:0;overflow:visible;display:block}
  .rp-l[data-act],.rp-hit{pointer-events:auto}
  .rp-hit{position:absolute}
  .rp-drawer{position:absolute;left:0;right:0;bottom:0;overflow:hidden;background:#060607}
  .rp-drawer::before{content:'';position:absolute;left:0;right:0;top:0;height:1.2em;z-index:2;background:linear-gradient(rgba(0,0,0,.85),rgba(0,0,0,0));pointer-events:none}
  .rp-tray{position:absolute;left:0;right:0;top:0;bottom:0;background-color:#1c1d20;background-size:100% 100%,100% 100%,cover;transform:translateY(-100%);transition:transform .24s cubic-bezier(.55,0,.8,.2);will-change:transform}
  .rp-tray::after{content:'';position:absolute;left:0;right:0;bottom:0;height:.4em;background:linear-gradient(rgba(255,255,255,.16),rgba(255,255,255,.03) 30%,rgba(0,0,0,.6));pointer-events:none}
  .rp-root:not(.drawer-in) .rp-drawer::before{visibility:hidden;transition:visibility 0s .22s}
  .rp-back{height:var(--bodyh);transition:height .24s cubic-bezier(.55,0,.8,.2)}
  .rp-legs{transition:transform .24s cubic-bezier(.55,0,.8,.2)}
  .rp-root.drawer-in .rp-back{height:calc(var(--bodyh) + var(--drh));transition:height .42s cubic-bezier(.18,.9,.3,1.04)}
  .rp-root.drawer-in .rp-legs{transform:translateY(var(--drh));transition:transform .42s cubic-bezier(.18,.9,.3,1.04)}
  .rp-root.clear .rp-drawer{background:transparent}
  .rp-root.calm .rp-back,.rp-root.calm .rp-legs{transition:none!important}
  .rp-drawer,.rp-tray{border-radius:0 0 var(--rad,0) var(--rad,0)}
  .rp-root.drawer-in .rp-tray{transform:none;transition:transform .42s cubic-bezier(.18,.9,.3,1.04)}
  .rp-root.calm .rp-tray{transition:none!important}
  .rp-run{d:path("${RPE.NIP_REST}");transition:d .15s cubic-bezier(.3,.8,.3,1)}
  .rp-pad{transition:transform .15s cubic-bezier(.3,.8,.3,1)}
  .rp-up .rp-run{d:path("${RPE.NIP_UP}")}
  .rp-up .rp-pad{transform:translateY(-${RPE.NIP_PAD}px)}
  .rp-spin{transition:opacity .12s .06s}
  .rp-root.door-open .rp-spin{opacity:0}
  .rp-root.calm .rp-run,.rp-root.calm .rp-pad,.rp-root.calm .rp-spin{transition:none}
  .rp-dr{font-family:var(--dr-font);position:absolute;left:0;right:0;top:0;bottom:0;display:flex;flex-direction:column;gap:.62em;padding:.75em 1.7em .9em;color:#c9c4ba}
  .rp-dr.narrow{gap:.5em;padding:.7em 1.1em .9em}
  .rp-tabs{display:flex;gap:1.6em;height:1.75em;align-items:stretch;margin-bottom:.5em;box-shadow:inset 0 -.07em 0 rgba(255,255,255,.08),0 .07em 0 rgba(0,0,0,.45)}
  .rp-dr.narrow .rp-tabs{gap:1em}
  .rp-tab{pointer-events:auto;cursor:pointer;position:relative;display:flex;align-items:center;font-size:.7em;font-weight:600;letter-spacing:.14em;white-space:nowrap;color:var(--dr-label);border-bottom:.2em solid transparent;transition:color .15s}
  .rp-tab::after{content:'';position:absolute;inset:-.5em -.8em}
  .rp-tab:hover{color:var(--dr-text)}
  .rp-tab.on{color:var(--dr-text);border-bottom-color:var(--lit);text-shadow:0 0 .6em color-mix(in srgb,var(--lit) 45%,transparent)}
  .rp-root[data-tone="light"] .rp-tab.on{border-bottom-color:var(--accent,#e0771f);text-shadow:none}
  .rp-g{display:flex;align-items:center;flex-wrap:wrap;gap:.3em;min-width:0;min-height:1.75em}
  .rp-g b{flex:0 0 9.4em;white-space:nowrap;font-weight:600;font-size:.7em;letter-spacing:.12em;color:var(--dr-label)}
  .rp-dr.narrow .rp-g{row-gap:.3em}
  .rp-root .rp-dr.narrow .rp-g b{flex-basis:100%}
  .rp-cols{display:grid;grid-auto-flow:column;grid-template-rows:repeat(var(--n),minmax(1.75em,auto));grid-template-columns:minmax(0,1.54fr) minmax(0,1fr);gap:.62em 1.6em}      /* the same two columns on every tab */
  .rp-root[data-form="L"] .rp-cols{grid-template-columns:minmax(0,1.24fr) minmax(0,1fr)}
  .rp-list{display:flex;flex-direction:column}
  .rp-root .rp-lib{padding-top:1.5em}
  .rp-lib .rp-g{align-items:flex-start;flex-wrap:nowrap}
  .rp-lib b{line-height:2.5em}
  .rp-lib.narrow .rp-g{flex-wrap:wrap}
  .rp-tapes{flex:1;min-width:0;display:flex;flex-wrap:wrap;gap:.45em .35em}      /* the tapes stand in rows of their own, all beginning at one line */
  .rp-lib.narrow .rp-tapes{flex-basis:100%}
  .rp-root .rp-dr:not(.narrow) .rp-g.r b{flex-basis:7em}
  .rp-cols[data-tab="sound"]{grid-auto-flow:row}
  .rp-cols .rp-g.wide{grid-column:1/-1}
  .rp-cols .rp-g{flex-wrap:nowrap}
  .rp-dr.narrow .rp-cols{gap:.5em 1.2em;grid-template-rows:repeat(var(--n),minmax(2.8em,auto))}
  .rp-dr.narrow .rp-cols .rp-g{flex-wrap:wrap;align-content:flex-start}
  .rp-dr.slim .rp-btn{padding:0 .44em}
  .rp-dr.slim .rp-tabs{gap:.8em}
  .rp-tabs,.rp-list,.rp-dr.slim .rp-g{flex-shrink:0}
  .rp-dr.narrow .rp-g{min-height:2.8em;align-content:flex-start}
  .rp-chip.rp-lamp{width:1.2em;height:1.2em}
  .rp-name{min-width:9em}
  .rp-seg{display:flex;border-radius:.26em;box-shadow:0 0 0 .07em var(--dr-edge),0 .16em .26em rgba(0,0,0,.5);overflow:hidden}
  .rp-seg .rp-btn{border-radius:0;box-shadow:inset 0 .09em 0 rgba(255,255,255,.22),inset -.07em 0 0 rgba(0,0,0,.6);letter-spacing:.06em}
  .rp-seg .rp-btn.on{box-shadow:inset 0 .1em .22em rgba(0,0,0,.8)}
  .rp-chip{width:1.5em;height:1.5em;border-radius:.25em;background-size:cover;box-shadow:0 .1em .2em rgba(0,0,0,.8),inset 0 .06em 0 rgba(255,255,255,.35);pointer-events:auto;cursor:pointer}
  .rp-dot{width:1em;height:1em;border-radius:50%;pointer-events:auto;cursor:pointer;box-shadow:0 0 0 .18em #0b0b0c,0 .1em .2em rgba(0,0,0,.6)}
  .rp-chip{margin:0 .1em}
  .rp-chip.on,.rp-dot.on{outline:.1em solid var(--ring,var(--lit));outline-offset:.125em}
  .rp-btn{pointer-events:auto;cursor:pointer;min-width:1.9em;height:1.75em;padding:0 .6em;border-radius:.22em;display:flex;align-items:center;justify-content:center;font-size:.74em;font-weight:600;letter-spacing:.08em;white-space:nowrap;color:var(--dr-btn-ink);background:var(--dr-btn);box-shadow:inset 0 .09em 0 rgba(255,255,255,.28),inset 0 -.16em 0 rgba(0,0,0,.25),0 0 0 .07em var(--dr-edge),0 .16em .26em rgba(0,0,0,.5)}
  .rp-btn:active{transform:translateY(.1em);box-shadow:inset 0 .06em 0 rgba(255,255,255,.12),0 0 0 .07em #08080a,0 .05em .1em rgba(0,0,0,.7)}
  .rp-btn.on{color:var(--dr-on-ink);text-shadow:0 0 .5em color-mix(in srgb,var(--lit) 60%,transparent);background:var(--dr-btn-on);box-shadow:inset 0 .1em .22em rgba(0,0,0,.55),0 0 0 .07em var(--dr-edge),0 .04em 0 rgba(255,255,255,.08)}
  .rp-dev{max-width:9em;overflow:hidden;white-space:nowrap;letter-spacing:.04em}
  .rp-metal{position:absolute;left:0;top:0;display:none}
  .rp-root.d3 .rp-metal{display:block}
  .rp-root.d3 .rp-tray{background:none!important}
  .rp-root.d3 .rp-seg{padding:.125em;gap:.06em;box-shadow:none;overflow:visible;border-radius:0}
  .rp-root.d3 .rp-g{gap:.5em}
  .rp-root.d3 .rp-g>.rp-btn{margin:0 .125em}
  .rp-root.d3 .rp-dr.narrow .rp-g{gap:.3em .5em}
  .rp-root.d3 .rp-dr.slim .rp-g{gap:.3em}
  .rp-root.d3 .rp-g b,.rp-root.d3 .rp-val,.rp-root.d3 .rp-tab.on{color:var(--d3-text)}
  .rp-root.d3 .rp-tab{color:color-mix(in srgb,var(--d3-text) 98%,transparent)}
  .rp-root.d3 .rp-btn,.rp-root.d3 .rp-btn:active{background:none;box-shadow:none;color:var(--d3-key);text-shadow:none}
  .rp-root.d3 .rp-btn.on{background:none;box-shadow:none;color:var(--d3-on)}
  .rp-root.d3.d3lit .rp-btn.on{text-shadow:0 0 .5em color-mix(in srgb,var(--lit) 55%,transparent)}
  .rp-root.d3 .rp-btn.on::after{content:'';display:inline-block;width:.42em;height:.42em;margin-left:.45em;border-radius:50%;background:var(--accent,var(--d3-lamp,var(--lit)));box-shadow:0 0 .4em var(--accent,var(--d3-lamp,var(--lit))),inset 0 .06em .1em rgba(255,255,255,.55)}
  .rp-root.d3 .rp-chip{border-radius:.2em;background-clip:content-box;padding:.13em;box-shadow:none}
  .rp-val{font-size:.74em;min-width:3.4em;text-align:center;font-variant-numeric:tabular-nums;color:var(--dr-text)}
  /* the drawer belongs to the player it slides out of: its material, lettering and keys */
  .rp-root{--dr-font:Jost,'IBM Plex Sans Arabic',sans-serif;--dr-label:#bdb8ad;--dr-text:#e8e3d8;--dr-btn:linear-gradient(#55565b,#3a3b3f 45%,#2a2b2e 78%,#1c1d1f);--dr-btn-ink:#d9d5cc;--dr-btn-on:linear-gradient(#232427,#2c2d30);--dr-on-ink:var(--lit);--dr-edge:#08080a}
  .rp-root[data-model="silver"]{--dr-font:Archivo,Jost,'IBM Plex Sans Arabic',sans-serif}
  .rp-root[data-model="black84"],.rp-root[data-model="dat"]{--dr-font:'Barlow Condensed',Jost,'IBM Plex Sans Arabic',sans-serif}
  .rp-root[data-model="bauhaus"]{--ring:#e8562a;--dr-font:'Hanken Grotesk',Jost,'IBM Plex Sans Arabic',sans-serif}
  .rp-root[data-tone="light"]{--dr-label:#4a4d52;--dr-text:#26282b;--dr-btn:linear-gradient(#fbfbfc,#e3e5e8 45%,#cdd0d4 80%,#b9bdc2);--dr-btn-ink:#2a2c2f;--dr-btn-on:linear-gradient(#c3c6ca,#d3d6da);--dr-on-ink:#1d1f22;--dr-edge:#7d8288}
  .rp-root[data-model="bauhaus"][data-tone="light"]{--dr-label:#5f5d58;--dr-text:#2e2e2d;--dr-btn:linear-gradient(#f6f5f1,#e6e4de 60%,#d9d6cf);--dr-btn-ink:#3b3b3a;--dr-btn-on:linear-gradient(#d2cfc7,#dcd9d2);--dr-edge:#b5b1a6}
  .rp-root[data-model="bauhaus"] .rp-g b,.rp-root[data-model="bauhaus"] .rp-btn{text-transform:lowercase;letter-spacing:.02em}
  .rp-root[data-model="bauhaus"] .rp-tab{text-transform:lowercase;letter-spacing:.04em;font-size:.76em;font-weight:500}
  .rp-root[data-model="bauhaus"] .rp-g b{font-size:.74em;font-weight:500;flex-basis:8.2em}
  .rp-root[data-model="black84"] .rp-g b,.rp-root[data-model="dat"] .rp-g b{font-size:.74em;letter-spacing:.1em}
  .rp-root[data-model="black84"] .rp-btn,.rp-root[data-model="dat"] .rp-btn{font-size:.78em;letter-spacing:.06em}
  .rp-root[data-tone="light"] .rp-btn.on{text-shadow:none}
  .rp-root[data-tone="light"] .rp-btn.on::after{content:'';display:inline-block;width:.42em;height:.42em;margin-left:.45em;border-radius:50%;background:var(--accent,#e0771f);box-shadow:0 0 0 .1em rgba(30,34,40,.62),0 0 .35em .06em var(--accent,#e0771f)}
  .rp-root[data-tone="light"] .rp-drawer::before{background:linear-gradient(rgba(0,0,0,.45),rgba(0,0,0,0))}
  .rp-show{position:absolute;inset:0 0 var(--legs,0) 0;border-radius:var(--rad,0);z-index:6;display:grid;place-items:center;background:rgba(8,8,10,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:0;transition:opacity .18s ease;pointer-events:auto;cursor:default;font-family:var(--dr-font)}
  .rp-show.in{opacity:1}
  .rp-root.calm .rp-show{transition:none}
  .rp-show-row{display:flex;gap:1em;padding:0 1em;max-width:100%;box-sizing:border-box;transform:translateY(.5em);transition:transform .22s cubic-bezier(.2,.9,.3,1)}
  .rp-show.in .rp-show-row{transform:none}
  .rp-card{flex:0 1 13.4em;min-width:0;pointer-events:auto;cursor:pointer;text-align:center;color:#e8e3d8}
  .rp-card img{display:block;width:100%;border-radius:.3em;box-shadow:0 .5em 1.2em rgba(0,0,0,.6),0 0 0 .06em rgba(255,255,255,.12);transition:transform .16s ease}
  .rp-card:hover img{transform:translateY(-.15em)}
  .rp-card.on img{box-shadow:0 .5em 1.2em rgba(0,0,0,.6),0 0 0 .14em var(--lit)}
  .rp-card-name{margin-top:.55em;font-size:.9em;font-weight:600;letter-spacing:.08em}
  .rp-card-cw{display:flex;justify-content:center;gap:.45em;margin-top:.45em}
  .rp-sw{width:1.2em;height:1.2em;border-radius:50%;pointer-events:auto;cursor:pointer;box-shadow:0 0 0 .12em #0b0b0c,inset 0 .08em .12em rgba(255,255,255,.35)}
  .rp-sw.on{outline:.12em solid var(--lit);outline-offset:.14em}
  .rp-diag{position:absolute;left:4px;top:4px;z-index:9;max-width:96%;padding:6px 8px;border-radius:4px;background:rgba(0,0,0,.82);color:#9fe6b0;font:10px/1.35 ui-monospace,Menlo,monospace;white-space:pre-wrap;pointer-events:none}
  `;
  function injectCSS(d) {
    if (d.getElementById('rp-css')) return;
    const s = d.createElement('style'); s.id = 'rp-css'; s.textContent = CSS + FONTCSS.replace(/@font-face\{font-family:'([^']+)'/g, "@font-face{font-family:'$1';font-display:block");
    (d.head || d.documentElement).appendChild(s);
    // the drawer's lettering is printed on it: load its faces now, so nothing is blank while the tray slides out
    if (d.fonts) for (const w of [400, 500, 600, 700]) for (const f of ['Jost', 'Archivo', 'Barlow Condensed', 'Hanken Grotesk']) d.fonts.load(`${w} 12px '${f}'`).catch(() => {});
    if (d.fonts) d.fonts.load(`600 12px 'IBM Plex Sans Arabic'`, 'نور').catch(() => {});
  }
  const scale = () => S.size[S.form];
  /* the drawer is as tall as its rows: fixed rows of 1.45 em, gaps of .42 em, .7 em above and below (1 em = 12 units).
     In two columns (the speakers take a whole row), only on the two upright pocket players one setting under another. On the
     small forms the label stands over its row */
  const twoCols = (form, model = S.model) => form !== 'S' || model === 'silver' || model === 'dat';
  const colRows = (tab) => { const n = drawerRows(tab).length; return tab === 'sound' ? n - 1 : Math.ceil(n / 2); };
  // the feet: only where the window can be cut to the player's shape (the Mac app), and only under the deck and the
  // tuner (the pocket player and the slim strip have none)
  const legsOn = () => !!(S.legs && (APP || window.__rpLegsAnywhere) && (S.form === 'M' || S.form === 'L'));
  const legsH = () => (legsOn() ? RPE.LEG_H[S.model] || 0 : 0);
  const fullH = (D) => D.h + (S.drawer ? drawerH() : 0) + legsH();      // the body, the drawer when out, the feet
  function drawerH(form = S.form, model = S.model) {
    const narrow = form === 'Z' || form === 'S';
    if (ui.library) { const rows = 1 + Math.ceil(8 / (narrow ? 2 : 4));      // room for all eight, also while the playlists are still loading
      return Math.round(12 * (1.4 + rows * 1.45 + (rows - 1) * .42)); }
    // the tabs, then the longest tab's rows: on a narrow player each label sits over its row, and the speakers may wrap
    const n = Math.max(...drTabs().map(([k]) => (twoCols(form, model) ? colRows(k) : drawerRows(k).length)));
    const row = narrow ? 2.8 : 1.75, gap = narrow ? .5 : .62;
    return Math.round(12 * (1.55 + 1.75 + .5 + n * row + (n - 1) * gap + (narrow ? 1.6 : .9)));
  }
  const dprOf = () => ((doc.defaultView || window).devicePixelRatio) || 1;
  const GLASS = /^(door|vuglass\d|dispGlass|npGlass|counterGlass)$/;
  const ANIMATED = /^(reel[LR]Hub|record|needle\d|title|info|vfdTitle|stripText|casTitle|casArtist|bars|levelPointer|dialStrip|dialDot|drum\d|fly(Skirt|Pointer)|spec|datMech|drumHeads|drumBlur|datTest)$/;
  // of these, the ones that move all the time have a layer of their own from the start; a line of text gets one while it scrolls (marqueeOf)
  const OWN_LAYER = /^(reel[LR]Hub|record|needle\d|levelPointer|dialStrip|fly(Skirt|Pointer)|drumHeads)$/;
  const MARQUEES = ['title', 'info', 'vfdTitle', 'stripText', 'casTitle', 'casArtist'];

  const PIP_CORNER = 13;
  function describe(look) {
    const st = viewState(); st.form = look.form;
    // macOS rounds a floating window's corners itself (about 13 pt, measured on macOS 27) and draws its own border: there the
    // body runs to the window's edge with no edge of its own (two edges a pixel apart read as a double line), screws kept clear.
    // the app's window is clear and cut by nobody: there the body keeps its own edge and corners
    return RPE[formFn(look.form, look.model)]({
      cw: look.cw,
      state: st,
      px: look.sc * look.dpr,
      prefix: look.P,
      corner: pip && !APP ? PIP_CORNER / look.sc : null,
      bleed: !!pip && !APP,
      condition: S.condition,
      screen: S.screen,
      d3: !!look.d3
    });
  }
  /* ------------------------------------------------------------------ the 3D mode (studio.js): every player's deck, in the Mac app.
     Its pictures are a file of their own, read only when the mode is on */
  const D3 = typeof RP3D !== 'undefined' ? RP3D : window.RP3D;
  const d3Can = () => !!(D3 && (APP || window.__rp3dAnywhere) && D3.DECK[S.model]);
  const D3_FORMS = 'SMLZ';      // the sizes that have been rendered
  const d3Want = () => d3Can() && S.d3 && D3_FORMS.includes(S.form);
  const LIGHT0 = { silver: 'amber', black84: 'mint', bauhaus: 'pearl', dat: 'ice' };
  // the light of a player's lamps and display: the screen colour that was picked, or its own
  const lampL = (look) => {
    const md = look.model, c = RPE.CW[md][(typeof look.cw === 'number' ? look.cw : S.cw[md]) || 0], scr = RPE.SCREENS[S.screen] || {};
    return (md !== 'bauhaus' && scr.L) || (md === 'dat' ? RPE.SCREENS.ice.L : c && c.L) || RPE.LIGHTS[LIGHT0[md]].c;
  };
  const litCss = () => `rgb(${lampL(S).map(Math.round).join(',')})`;
  const lampsOf = (look) => {
    const md = look.model, o = { model: md, form: look.form, cw: look.cw, aged: S.condition === 'lived' }; for (const k in LAMP) o[k] = LAMP[k][S.lamp[k]];
    o.L = lampL(look); return o;
  };
  const d3Id = (look) => D3.idOf(look || S);      // the decks go by their name, the smaller sizes by name and form
  async function d3Load() {
    if (D3.has(d3Id())) return true;
    try { await D3.load(d3Id(), window.__rp3dSrc || '3d/', document); return true; }
    catch (e) { errors.push('3D: ' + e.message); S.d3 = false; save(); sp.notify('Retro Player: the 3D pictures are missing. Run the update command once more'); return false; }
  }
  // a picture that stands still: kept in ordinary memory, out of the graphics chip's (it is shown from the floor, see below)
  const plain = (c) => { c.getContext('2d', { willReadFrequently: true }); return c; };
  const showPic = (el, pic) => { el.width = pic.width; el.height = pic.height; el.getContext('2d').drawImage(pic, 0, 0); };
  // the lettering or a cassette's print, drawn flat; the studio lights it
  async function inkOf(svg, x, y, w, h, q, P) {
    const x0 = Math.round(x * q), y0 = Math.round(y * q), W = Math.round((x + w) * q) - x0, H = Math.round((y + h) * q) - y0, c = document.createElement('canvas');
    c.getContext('2d', { willReadFrequently: true });      // it is read pixel by pixel: kept out of the graphics chip, from where that takes long
    await bakeFresh(c, { svg, w, h }, W, H, P, q, true); return c;
  }
  /* the studio's finished pictures, kept (up to 120 MB, the longest unused go first): a player, a size or a colour that was
     shown before, or drawn ahead (prewarm), is there at once */
  const PICS = new Map(); let picsB = 0;
  const picKey = (look, l, down) => {
    const { art, ...d } = l.d3;
    return hashStr(JSON.stringify([lampsOf(look), look.sc * look.dpr, l.x, l.y, l.w, l.h, d, +down, l.deg]) + ((art || '') + l.svg).split(look.P).join('§'));
  };
  const PIC_KINDS = /^(body|door|dcas|heads|card|glass|pane|shade|sprite|cell|knob)$/;
  const keepPic = (key, r) => {
    const c = r.pic || r, b = c.width * c.height * 4; PICS.set(key, { r, b }); picsB += b;
    for (const [k, v] of PICS) { if (picsB <= 120e6) break; if (k === key) continue; PICS.delete(k); picsB -= v.b; }
  };
  /* ...and on the disk (the app's own store), up to 240 MB, so that the first switch after a start is as quick as the next.
     What another version drew is thrown away. A picture is written in a quiet moment, and only at a size that was kept */
  const DISK = { db: null, q: new Map(), t: null };
  const diskOpen = () => DISK.db || (DISK.db = new Promise((ok) => {
    let rq; try { rq = window.indexedDB.open('retroplayer-3d', 1); } catch (e) { ok(null); return; }
    rq.onupgradeneeded = () => { rq.result.createObjectStore('pics'); rq.result.createObjectStore('list'); };
    rq.onsuccess = () => { ok(rq.result); later(() => diskTidy().catch(() => {}), 20000); }; rq.onerror = rq.onblocked = () => ok(null);
  }));
  const asked = (rq) => new Promise((ok, no) => { rq.onsuccess = () => ok(rq.result); rq.onerror = () => no(rq.error); });
  async function diskTidy() {
    const db = await diskOpen();
    if (!db) return;
    const T = db.transaction(['list', 'pics'], 'readwrite'),
      L = T.objectStore('list'),
      P = T.objectStore('pics'),
      [ks, vs] = await Promise.all([asked(L.getAllKeys()), asked(L.getAll())]);
    let sum = 0;
    for (const [k, v] of ks.map((k, i) => [k, vs[i]]).sort((a, b) => b[1].t - a[1].t)) { sum += v.b; if (!k.startsWith(VERSION + ' ') || sum > 240e6) { L.delete(k); P.delete(k); } }
  }
  async function fromDisk(look, layers) {      // everything of a look that was kept, fetched in one go
    const want = []; for (const l of layers) if (l.d3 && PIC_KINDS.test(l.d3.kind)) { const k = picKey(look, l, l.d3.kind === 'cell' && !!l.d3.down); if (!PICS.has(k)) want.push([k, l.d3.kind]); }
    if (!want.length) return; const db = await diskOpen(); if (!db) return;
    try {
      const T = db.transaction('pics'), S_ = T.objectStore('pics'), got = await Promise.all(want.map(([k]) => asked(S_.get(VERSION + ' ' + k)))), used = [];
      want.forEach(([k, kind], i) => {
        const g = got[i];
        if (!g || PICS.has(k)) return;
        const c = document.createElement('canvas');
        c.width = g.w;
        c.height = g.h;
        c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(g.d), g.w, g.h), 0, 0);
        const r = g.more ? Object.assign(g.more, { pic: c }) : c; if (r.hubs) D3.revive(lampsOf(look), r, kind === 'dcas'); keepPic(k, r); used.push([VERSION + ' ' + k, g.d.byteLength]);
      });
      if (used.length) { const L = db.transaction('list', 'readwrite').objectStore('list'), t = Date.now(); for (const [k, b] of used) L.put({ t, b }, k); }
    } catch (e) { /* the store is gone or full: everything is simply drawn */ }
  }
  function toDisk(key, r, look) {
    DISK.q.set(key, { r, look }); if (DISK.t) return;
    DISK.t = later(async () => {
      const db = await diskOpen(); if (!db) { DISK.q.clear(); return; }      // (DISK.t stays set: there is no store)
      for (const [k, { r, look }] of [...DISK.q]) {
        DISK.q.delete(k); if (S.size[look.form] !== look.sc) continue;
        try {
          const c = r.pic || r,
            im = c.getContext('2d').getImageData(0, 0, c.width, c.height),
            { pic, V, LA, fr, ...more } = r.pic ? r : {},
            T = db.transaction(['pics', 'list'], 'readwrite'),
            id = VERSION + ' ' + k;
          T.objectStore('pics').put({ w: c.width, h: c.height, d: im.data.buffer, more: r.pic ? more : null }, id); T.objectStore('list').put({ t: Date.now(), b: im.data.byteLength }, id);
          await new Promise((ok) => { T.oncomplete = T.onerror = T.onabort = ok; });
        } catch (e) { DISK.q.clear(); }
        await new Promise((ok) => later(ok, 30));
      }
      DISK.t = null;
    }, 4000);
  }
  async function pictureOf(look, l, down, alive) {
    const key = picKey(look, l, down), hit = PICS.get(key); if (hit) { PICS.delete(key); PICS.set(key, hit); return hit.r; }
    await D3.all(d3Id(look)); if (!alive()) return null;
    const q = look.sc * look.dpr, o = lampsOf(look), d = l.d3, rect = [l.x, l.y, l.w, l.h]; let r = null;
    if (d.kind === 'body') { const ink = await inkOf(l.svg, 0, 0, l.w, l.h, q, look.P); if (!alive()) return null; r = await D3.body(o, q, ink, alive, d.cards); }
    else if (d.kind === 'door') {
      const R = D3.CASR,
        art = await inkOf(`<g transform="translate(${(D3.at(D3.CX, 0, D3.SZ)[0] - R[0]).toFixed(3)} ${(D3.at(0, D3.CY, D3.SZ)[1] - R[1]).toFixed(3)}) scale(${(D3.deep(D3.SZ) / (d.k || 1)).toFixed(5)})">${d.art}</g>`, R[0], R[1], R[2], R[3], D3.casQ(o, q), look.P);
      if (!alive()) return null;
      r = await D3.door(o, q, art, { id: d.id, d: d.d, radii: d.radii, runs: d.runs }, alive);
    } else if (d.kind === 'dcas') {      // the DAT cassette, open in the deck or (shut) as it looks outside it
      const art = await inkOf(`<g transform="translate(${((d.at ? d.at[0] : 73.2) - l.x).toFixed(3)} ${((d.at ? d.at[1] : 20) - l.y).toFixed(3)})">${d.art}</g>`, l.x, l.y, l.w, l.h, q, look.P);
      if (!alive()) return null;
      r = D3.dcas(o, q, art, { d: d.d, radii: d.radii, runs: d.runs }, d.shut);
    } else if (d.kind === 'heads') r = D3.heads(o, q, d.n);
    else if (d.kind === 'card') { const ink = await inkOf(l.svg, 0, 0, l.w, l.h, q, look.P); if (!alive()) return null; r = D3.card(o, q, rect, ink); }
    else if (d.kind === 'glass') r = D3.glass(o, q, d.r);
    else if (d.kind === 'shade') r = D3.shade(o, q, rect);
    else if (d.kind === 'pane') r = D3.pane(o, q, rect);
    else if (d.kind === 'sprite') r = D3.sprite(o, q, d.n, d.tint, d.flat, d.high);
    else if (d.kind === 'knob') r = D3.knob(o, q, rect, D3.knobAt(o, l.deg || 0), d.rad, d.n);
    else if (d.kind === 'cell') r = D3.cell(o, q, rect, down, d.lit, d.L, d.cap, d.go);
    if (!r) return null;
    keepPic(key, r); toDisk(key, r, look); return r;
  }
  // 0: a key stands up; 1: it is down (held, or latched); 2: down already and pressed once more
  const cellDown = (p, l = p.l) => (l.d3.down ? 1 : 0) + (p.held ? 1 : 0);
  /* paints one of the studio's layers. Slow ones (the front, the door) are worked out beside the old picture and swapped
     in when done; a newer request makes an older one give up */
  async function paint3d(st, p, l, fade, hold) {
    const look = st.look,
      q = look.sc * look.dpr,
      d = l.d3,
      el = p.el,
      id = p.job = (p.job || 0) + 1,
      alive = () => p.job === id && D3.has(d3Id(look)),
      put = (f) => (hold ? hold.push(() => { if (p.job === id) f(); }) : f()),
      rect = [l.x, l.y, l.w, l.h];
    if (!D3.has(d3Id(look))) return;
    if (d.kind === 'gears' || d.kind === 'motor') {
      const m = d.kind === 'motor', n = m ? (p.at3 = p.at3 || 0) : (p.gt = l.turn || 0); if (m) p.mk = null;
      const pic = D3.gears(lampsOf(look), q, rect, n, m ? 'motor' : undefined); put(() => showPic(el, pic)); return;
    }
    const down = d.kind === 'cell' && cellDown(p, l), r = PIC_KINDS.test(d.kind) ? await pictureOf(look, l, down, alive) : null; if (!r || !alive()) return;
    if (d.kind === 'door' || d.kind === 'dcas') put(() => { showPic(el, r.pic); if (!d.shut) { st.d3door = r; drawHubs(st, true); } });
    else if (d.kind === 'heads' || d.kind === 'sprite') put(() => { showPic(el, r.pic); el.style.width = r.w * look.sc + 'px'; el.style.height = r.h * look.sc + 'px'; });
    else if (d.kind === 'knob') { p.at3 = D3.knobAt(lampsOf(look), l.deg || 0); p.mk = null; put(() => showPic(el, r)); }
    else if (d.kind === 'cell' && fade && !calm()) {      // the key is on its way: the two positions melt into each other, as fast as it travels
      const g = el.cloneNode(false); g.getContext('2d').drawImage(el, 0, 0); g.classList.add('rp-ghost'); for (const e of p.wrap.querySelectorAll('.rp-ghost')) e.remove();
      g.style.position = 'absolute'; g.style.left = g.style.top = '0'; p.wrap.appendChild(g); showPic(el, r);
      g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fade, easing: 'ease-out', fill: 'forwards' }).onfinish = () => g.remove();
    } else put(() => showPic(el, r));
  }
  const hubDeg = (p) => { const t = p.anim ? p.anim.currentTime / 1000 : 0; return (p.l.rotate || 0) - 360 * (((t % 1) + 1) % 1); };
  function drawHubs(st, force) {
    if (!st || !st.d3door) return;
    ['reelLHub', 'reelRHub'].forEach((n, i) => {
      const p = st.parts[n]; if (!p) return;
      const a = hubDeg(p), k = Math.round(a / 2) * 2 + (ui.doorOpen ? 'o' : ''); if (!force && k === p.deg) return;
      p.deg = k; D3.hub(p.el, st.d3door, i, a, ui.doorOpen);
      const h = st.d3door.hubs[i], sc = st.sc;      // on whole pixels, exactly where its hole in the door's picture is
      p.wrap.style.left = h.x * sc + 'px'; p.wrap.style.top = h.y * sc + 'px'; p.el.style.left = p.el.style.top = '0'; p.el.style.width = p.el.style.height = h.n / st.dpr + 'px';
    });
  }
/* every picture of a stage, one after another with room for a frame between them, then all shown at once */
  async function paintAll(st, still) {
    const L = st.look, id = st.lit = (st.lit || 0) + 1, on = () => st.lit === id && still() && D3.has(d3Id(L)), hold = [];
    if (!on()) return; st.busy = id; await fromDisk(L, Object.values(st.parts).map((p) => p.l)); if (!on()) { if (st.busy === id) st.busy = 0; return; }
    if (Object.values(st.parts).some((p) => p.l.d3 && PIC_KINDS.test(p.l.d3.kind) && !PICS.has(picKey(L, p.l, p.l.d3.kind === 'cell' && cellDown(p))))) {
      try { await D3.all(d3Id(L)); await D3.warm(lampsOf(L), L.sc * L.dpr, on); } catch (e) { errors.push('3D: ' + e.message); }
    }
    for (const p of Object.values(st.parts)) {
      if (!p.l.d3 || p.l.d3.kind === 'hub') continue; if (!on()) { if (st.busy === id) st.busy = 0; return; }
      try { await paint3d(st, p, p.l, 0, hold); } catch (e) { errors.push('3D ' + p.l.name + ': ' + e.message); }
      await D3.breathe();
    }
    if (on()) for (const f of hold) f();
    if (st.busy === id) st.busy = 0;
  }
  function relight() { const st = stage; if (st && st.look.d3) { paintAll(st, () => stage === st); repaintTray(); } }
  /* in a quiet moment, draw what may be asked for next, so it is there at once: in 3D the drawer's metal, the other players in
     this size and this player in the other sizes; otherwise the next player's panels. A little at a time, never in the way of
     the music, and once per look (AHEAD) */
  let prewarmT = null, aheadId = 0; const AHEAD = new Set();
  const lookFor = (form, model, d3) => ({ form, model, cw: S.cw[model] || 0, sc: S.size[form], dpr: dprOf(), P: 'rp' + ((gen + 1) % 2), d3 });
  function prewarm() {
    const d3 = !!(stage && stage.look.d3);
    cancel(prewarmT);
    const id = ++aheadId,
      on = () => id === aheadId && !!stage && stage.look.form === S.form && !!stage.look.d3 === d3 && visible && !drag.active,
      rest = (ms = 40) => new Promise((r) => later(r, ms));
    prewarmT = later(() => safe('prewarm', async () => {
      if (!on() || !d3 && S.drawer || d3 && !d3Want()) return;
      const next = MODEL_ORDER[(MODEL_ORDER.indexOf(S.model) + 1) % MODEL_ORDER.length], i = MODEL_ORDER.indexOf(S.model), others = MODEL_ORDER.map((_, k) => MODEL_ORDER[(i + k) % 4]).slice(1);
      if (d3 && !S.drawer) await trayAhead(stage.look, stage.D.w, on);
      if (!on()) return;
      const looks = d3 ? [...others.map((m) => lookFor(S.form, m, true)), ...[...'SMLZ'].filter((f) => f !== S.form && D3_FORMS.includes(f)).map((f) => lookFor(f, S.model, true))] : [lookFor(S.form, next, false)];
      for (const look of looks) {
        const { P, ...known } = look, key = JSON.stringify([known, S.condition, S.screen, d3 && S.lamp]); if (AHEAD.has(key)) continue;
        if (d3) await D3.load(d3Id(look), window.__rp3dSrc || '3d/', document); if (!on()) return; await rest();
        const D = describe(look), D3L = D.layers.filter((l) => l.d3 && PIC_KINDS.test(l.d3.kind));
        if (D3L.length) await fromDisk(look, D3L);
        if (D3L.some((l) => !PICS.has(picKey(look, l, !!l.d3.down)))) { await D3.all(d3Id(look)); await D3.warm(lampsOf(look), look.sc * look.dpr, on); await rest(); }
        for (const l of D.layers) {
          if (!on()) return;
          if (l.d3) { if (!PIC_KINDS.test(l.d3.kind)) continue; await pictureOf(look, l, !!l.d3.down, on); }
          else if (l.kind === 'still' || l.kind === 'label' && !/^(title|artist|time|art|dialSource)$/.test(l.name)) {
            const c = doc.createElement('canvas');
            await bakeInto(c, l, look.sc, look.dpr, P, look.sc * look.dpr);
            c.width = c.height = 0;
          }
          else continue;
          await rest(l.d3 && l.d3.kind === 'cell' ? 8 : 40);
        }
        if (d3) await trayAhead(look, D.w, on); if (!on()) return;
        AHEAD.add(key); if (AHEAD.size > 40) AHEAD.clear();
      }
    }), d3 ? 1500 : 10000);
  }
  function trayAhead(look, W, on) {
    const s = look.sc, w = Math.round(W * s * look.dpr), h = Math.round(drawerH(look.form, look.model) * s * look.dpr);
    return D3.trayAhead(lampsOf(look), w / W, w, h, on);
  }
  /* build a whole new stage off-screen, then swap it in at once */
  async function buildStage() {
    await ensureAssets();
    if (!DEV.asked) { DEV.asked = true; later(() => safe('speakers', loadDevices), 1500); }      // the drawer's speakers list is ready before it is first opened
    gen++;
    const d3 = d3Want() && await d3Load() && d3Want();
    const sc = scale(), dpr = dprOf(), P = 'rp' + (gen % 2), look = { form: S.form, model: S.model, cw: S.cw[S.model] || 0, sc, dpr, P, d3 }, D = describe(look);
    const r = doc.createElement('div'); r.className = 'rp-root' + (calm() ? ' calm' : ''); r.dataset.form = S.form; r.tabIndex = -1; r.style.outline = 'none';
    r.style.width = D.w * sc + 'px'; r.style.height = fullH(D) * sc + 'px';
    // the body's colour behind the player and the drawer, cut to the body's own corners. Never behind the feet, nor outside
    // the corners: in the app the desktop shows there
    const rad = (APP || legsOn() ? RPE.radiusOf(S.model, S.form) : 0) * sc, back = doc.createElement('div'); back.className = 'rp-back';
    Object.assign(back.style, { position: 'absolute', left: '0', right: '0', top: '0', background: cwNow().bg, borderRadius: rad + 'px' });
    r.appendChild(back); r.style.setProperty('--rad', rad + 'px'); r.style.setProperty('--legs', legsH() * sc + 'px');
    r.style.setProperty('--bodyh', D.h * sc + 'px'); r.style.setProperty('--drh', drawerH() * sc + 'px');      // the feet and the body's colour travel with the drawer
    if (APP || legsOn()) r.classList.add('clear');
    // the drawer takes the player's own material: light or dark from the colourway, texture from the panel
    const bgc = cwNow().bg, lum = (h) => { const n = parseInt(h.slice(1), 16); return .3 * (n >> 16) + .59 * (n >> 8 & 255) + .11 * (n & 255); };
    r.dataset.model = S.model; r.dataset.tone = lum(bgc) > 140 ? 'light' : 'dark';
    // the drawer's lamps are the player's own lamps
    r.style.setProperty('--accent', S.model === 'bauhaus' ? '#e8562a' : S.model === 'silver' && S.screen === 'own' && lampL(S)[0] > lampL(S)[2] ? '#e0771f' : litCss());
    // shared filters and patterns for the live vector parts
    const defsSvg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    defsSvg.setAttribute('width', '0'); defsSvg.setAttribute('height', '0'); defsSvg.style.position = 'absolute';
    defsSvg.innerHTML = defsFor(P, sc * dpr, D.layers.filter((l) => l.kind === 'part').map((l) => l.svg).join(''));
    r.appendChild(defsSvg);
    // a picture lies on whole pixels of the screen, one of its own to each: a fraction off, and the browser would draw it soft
    const sharp = (el, b, l, own) => {
      if (l.clip) return;
      const q = sc * dpr, X = Math.round(b.x * q), Y = Math.round(b.y * q);
      el.style.left = X / dpr - b.x * sc + 'px';
      el.style.top = Y / dpr - b.y * sc + 'px';
      el.style.width = (own ? Math.max(1, Math.round(l.w * q)) : Math.round((b.x + l.w) * q) - X) / dpr + 'px';
      el.style.height = (own ? Math.max(1, Math.round(l.h * q)) : Math.round((b.y + l.h) * q) - Y) / dpr + 'px';
    };
    const parts = {}, bakes = [], st3 = { parts, look, sc, dpr };
    for (const l of D.layers) {
      if (l.kind === 'hit') {
        const h = doc.createElement('div'); h.className = 'rp-hit'; h.dataset.act = l.act;
        Object.assign(h.style, { left: l.x * sc + 'px', top: l.y * sc + 'px', width: l.w * sc + 'px', height: l.h * sc + 'px' });
        h.title = tip(l.act); r.appendChild(h); continue;
      }
      const box = l.clip ? { x: l.x + l.clip[0], y: l.y + l.clip[1], w: l.clip[2], h: l.clip[3] } : { x: l.x, y: l.y, w: l.w, h: l.h };
      const wrap = doc.createElement('div'); wrap.className = 'rp-l' + (l.clip || l.name === 'record' || GLASS.test(l.name) && !l.d3 ? ' clip' : '');
      Object.assign(wrap.style, { left: box.x * sc + 'px', top: box.y * sc + 'px', width: box.w * sc + 'px', height: box.h * sc + 'px' });
      // a layer over the whole body keeps to its corners
      if (rad && box.x <= 0 && box.y <= 0 && box.w >= D.w && box.h >= D.h) { wrap.style.borderRadius = rad + 'px'; wrap.style.overflow = 'hidden'; }
      // the dial's scale goes out of the light at both ends
      if (l.fade) wrap.style.maskImage = wrap.style.webkitMaskImage = ((f) => `linear-gradient(90deg,transparent ${f * .1}%,rgba(0,0,0,.7) ${f * .55}%,#000 ${f}%,#000 ${100 - f}%,rgba(0,0,0,.7) ${100 - f * .55}%,transparent ${100 - f * .1}%)`)(l.fade);
      if (l.behind) wrap.style.clipPath = `path('${l.behind.replace(/[\d.]+/g, (n) => (n * sc).toFixed(2))}')`;      // it disappears behind something: the needle behind the meter's dark foot
      if (l.act) { wrap.dataset.act = l.act; wrap.title = tip(l.act); }
      let el;
      // cut on its left or upper side: what is inside stays where it was
      const shut = l.clip && (l.clip[0] || l.clip[1]) ? (e) => { e.style.left = -l.clip[0] * sc + 'px'; e.style.top = -l.clip[1] * sc + 'px'; } : () => {};
      if (l.veil) wrap.style.maskImage = wrap.style.webkitMaskImage = `linear-gradient(rgba(0,0,0,.45) ${l.veil * sc}px,#000 ${l.veil * sc}px)`;
      if (l.d3) {      // a picture of the 3D mode
        el = doc.createElement('canvas'); el.style.width = l.w * sc + 'px'; el.style.height = l.h * sc + 'px'; if (!/^(hub|motor)$/.test(l.d3.kind)) plain(el); sharp(el, box, l, false); shut(el);
        wrap.appendChild(el); r.appendChild(wrap); parts[l.name] = { wrap, el, l, svg: l.svg };
        continue;
      }
      if (l.kind === 'still' || l.kind === 'label' && !/^(title|artist|time|art|dialSource)$/.test(l.name)) {
        el = plain(doc.createElement('canvas'));
        el.style.width = l.w * sc + 'px'; el.style.height = l.h * sc + 'px';
        sharp(el, box, l, true); bakes.push(bakeInto(el, l, sc, dpr, P, sc * dpr));
      } else {
        el = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
        el.setAttribute('viewBox', `0 0 ${l.w} ${l.h}`);
        el.setAttribute('width', l.w * sc); el.setAttribute('height', l.h * sc);
        el.innerHTML = l.svg;
        if (OWN_LAYER.test(l.name)) el.style.willChange = 'transform';
      }
      wrap.appendChild(el); r.appendChild(wrap);
      parts[l.name] = { wrap, el, l, svg: l.svg };
    }
    let shade = null;
    if (S.form === 'M' && S.model !== 'dat' && parts.door) {      // lies over the door and everything in it; dark only while that is open (doorAnim)
      const w = doc.createElement('div'),
        last = Math.max(...['door', ...DOOR_PARTS].map((n) => (parts[n] ? [...r.children].indexOf(parts[n].wrap) : -1))),
        u = d3 && D3.DECK[S.model].out || [parts.door.l.x, parts.door.l.y, parts.door.l.w, parts.door.l.h, 5];
      w.className = 'rp-l rp-shade';
      Object.assign(w.style, {
        left: u[0] * sc + 'px',
        top: u[1] * sc + 'px',
        width: u[2] * sc + 'px',
        height: u[3] * sc + 'px',
        borderRadius: u[4] * sc + 'px',
        background: '#000',
        opacity: '0',
        pointerEvents: 'none'
      });
      r.insertBefore(w, r.children[last].nextSibling); shade = { wrap: w };
    }
    // the drawer: material, light, size, close
    const dr = doc.createElement('div'); dr.className = 'rp-drawer';
    // always laid out (hidden below the player), so it opens complete
    Object.assign(dr.style, { top: D.h * sc + 'px', height: drawerH() * sc + 'px', fontSize: 12 * sc + 'px', display: 'block' });
    const tray = doc.createElement('div'); tray.className = 'rp-tray';
    {
      const light = r.dataset.tone === 'light', tan = /^(bronze|onyx)$/.test(cwNow().id), tex = S.model === 'bauhaus' ? null : light || tan ? A.tex.alu : A.tex.anod;
      // under the texture, so that it comes out as the panel's own colour
      tray.style.backgroundColor = ({
        bronze: '#534539',
        onyx: '#303134',
        cobalt: '#3a4a64',
        silver84: '#ebe9e5',
        champagne: S.model === 'dat' ? '#cfc1a3' : '#cabca4'
      })[cwNow().id] || cwNow().bg;
      // (the sheen across belongs to metal; on enamel it only bands)
      tray.style.backgroundImage = `linear-gradient(rgba(255,255,255,${light ? .3 : .06}),rgba(0,0,0,0) 10%,rgba(0,0,0,0) 82%,rgba(0,0,0,${light ? .18 : .35}))` + (tex ? `,linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,${tan ? .1 : .05}) 22%,rgba(255,255,255,0) 40%,rgba(255,255,255,${tan ? .055 : .03}) 76%,rgba(255,255,255,0)),url(${tex})` : '');
      // the panel's own texture, taking the colourway's colour (lighter metals and bronze multiply, dark ones lighten: that would make bronze look like wood)
      tray.style.backgroundBlendMode = tex ? `normal,normal,${light || tan ? 'multiply' : 'luminosity'}` : 'normal';
    }
    tray.innerHTML = `<canvas class="rp-metal"></canvas><div class="rp-in">${drawerHTML()}</div>`; dr.appendChild(tray); r.appendChild(dr);
    let legsEl = null;
    if (legsOn()) {
      const lg = RPE.legs(S.model, S.cw[S.model] || 0, D.w, S.condition, d3 && S.lamp.from);
      legsEl = doc.createElement('div'); legsEl.className = 'rp-legs';
      Object.assign(legsEl.style, { position: 'absolute', left: '0', top: D.h * sc + 'px', width: D.w * sc + 'px', height: lg.h * sc + 'px', pointerEvents: 'none' });
      legsEl.innerHTML = `<svg viewBox="0 0 ${D.w} ${lg.h}" width="${D.w * sc}" height="${lg.h * sc}" style="display:block">${lg.svg}</svg>`;
      r.appendChild(legsEl);
    }
    r.style.setProperty('--lit', litCss());
    if (S.drawer) r.classList.add('drawer-in');
    const diag = doc.createElement('div'); diag.className = 'rp-diag'; diag.style.display = ui.diag ? 'block' : 'none'; r.appendChild(diag);
    if (d3) bakes.push(paintAll(st3, () => true));
    await Promise.all(bakes);
    const st0 = { root: r, parts, D, sc, dpr, gen, look, drawerEl: tray, drawerBox: dr, legsEl, diagEl: diag, sig: '', drums: {}, anim: {}, d3door: st3.d3door, shade };
    if (ui.doorOpen) doorAnim(true, st0, true);
    return st0;
  }
  function tip(act) {
    if (/^preset:/.test(act)) return 'Tune to station ' + (+act.slice(7) + 1);
    const sw = /^switch:(shuffle|repeat):(\d)$/.exec(act);
    if (sw) return (sw[1] === 'shuffle' ? 'Shuffle: ' + ['off', 'on', 'smart (Spotify adds songs that fit)'][+sw[2]] : 'Repeat: ' + ['off', 'all', 'one song'][+sw[2]]);
    return ({ 'key:rew': 'Previous (hold to rewind)', 'key:ff': 'Next (hold to fast-forward)', 'key:stop': 'Stop', 'key:play': 'Play', 'key:pause': 'Pause', 'key:playpause': 'Play or pause', 'key:heart': 'Like this song',
      'form:S': 'Small: ' + ({
        silver: 'the field recorder',
        black84: 'the personal stereo',
        bauhaus: 'the pocket radio',
        dat: 'the portable'
      })[S.model], info: 'Click: lyrics or song info', now: 'Put the needle on what is playing', radio: 'Start a mix from what is playing', shade: 'Shrink to a slim strip', unshade: 'Back to full size', close: 'Put the player away (Spotify plays on)', seek: 'Song position (click or drag)', 'form:M': 'Medium: the tape deck', 'form:L': 'Large: ' + (S.model === 'bauhaus' ? 'the record player' : 'the tuner') + ', with your playlists on its dial', drawer: 'Settings: player, size, title scrolling, display, counter, sounds, motion, speakers', counter: 'Time played or time left', 'switch:shuffle': 'Shuffle: off, on, smart', 'switch:repeat': 'Repeat: off, all, one',
      'cw:next': 'Next colour (key C)',
      showroom: `Choose a player and its colour (keys 1 to ${MODEL_ORDER.length}, T, C)`,
      'player:next': `Player: ${MODELS[S.model].name}. Click for ${MODELS[MODEL_ORDER[(MODEL_ORDER.indexOf(S.model) + 1) % MODEL_ORDER.length]].name} (keys 1 to ${MODEL_ORDER.length}, or T)`,
      'knob:vol': 'Volume (drag or scroll)', 'vol:+': 'Volume up', 'vol:-': 'Volume down', 'key:eject': 'Eject: choose another tape (your playlists)', 'wheel:vol': 'Volume (drag or scroll)', 'source:0': 'Your playlists', 'source:1': 'Your albums', 'source:2': 'Songs you liked', 'source:3': 'Radio', 'knob:source': 'Source: playlists, albums, liked songs, radio', 'knob:tune': 'Tuning: drag up or right for the next station, or click its left or right half', 'tune:-': 'Previous station', 'tune:+': 'Next station', dial: 'Your stations (drag or click a name)' })[act] || '';
  }
  /* the settings, in three tabs so that no row is crowded: how it looks, the tape and what the display shows, sound */
  const DR_ALL = [['look', 'LOOK'], ['3d', '3D'], ['tape', 'TAPE & DISPLAY'], ['sound', 'SOUND']], drTabs = () => DR_ALL.filter(([k]) => k !== '3d' || d3Can() && D3_FORMS.includes(S.form));
  const legsRow = () => !!((APP || window.__rpLegsAnywhere) && (S.form === 'M' || S.form === 'L'));      // the feet need the Mac app's see-through window; the pocket and the strip have none
  function drawerRows(tab, h = null) {
    // without helpers it only counts: the drawer's height is that of its longest tab, so it never jumps between tabs
    const k = h || { seg: () => '', esc: (t) => t, chips: '', colours: '', screens: '', devs: '', narrow: false };
    const { seg, esc } = k;
    if (tab === 'look') return [
      ['PLAYER', k.narrow ? `${k.chips}<span class="rp-val" style="min-width:0;text-align:left">${MODELS[S.model].name}</span>` : seg(MODEL_ORDER.map((m) => [m, MODELS[m].name, 'model:' + m]), S.model, 'Player')],
      ['COLOUR', k.narrow ? k.colours : seg(RPE.CW[S.model].map((c, i) => [i, c.name, 'cw:' + i]), S.cw[S.model] || 0, 'Colour')],
      ...(S.model === 'bauhaus' ? [] : [['SCREEN', k.narrow ? k.screens : seg(Object.entries(RPE.SCREENS).map(([v, o]) => [v, o.name, 'opt:screen:' + v]), S.screen, 'Display and lamp colour (Original: the player\'s own)')]]),
      ['LIVED-IN', seg([['mint', 'Off', 'opt:condition:mint'], ['lived', 'On', 'opt:condition:lived']], S.condition, 'Off: as new. On: the marks of years of use')],
      ...(legsRow() ? [['FEET', seg([[false, 'Off', 'opt:legs:off'], [true, 'On', 'opt:legs:on']], !!S.legs, 'The feet it stands on (the deck and the tuner)')]] : []),
      ['SIZE', `<div class="rp-btn" data-act="size:-" title="Smaller">−</div><div class="rp-val">${Math.round(scale() * 100)} %</div><div class="rp-btn" data-act="size:+" title="Larger">+</div>`],
    ];
    if (tab === '3d') {
      const lamp = (k, tip, names) => seg(names.map(([v, t]) => [v, t, `lamp:${k}:${v}`]), S.lamp[k], tip);
      return [
        ['3D MODE', seg([[false, 'Off', 'opt:d3:off'], [true, 'On', 'opt:d3:on']], S.d3, 'The deck as a photograph, lit by the lamps below')],
        ...(S.d3 || !h ? [
          ['LIGHT', lamp('light', 'Light', [['dim', 'Dim'], ['normal', 'Normal'], ['bright', 'Bright']])],
          ['REFLECTIONS', lamp('refl', 'Reflections on metal and glass', [['off', 'Off'], ['soft', 'Soft'], ['medium', 'Medium'], ['strong', 'Strong']])],
          ['LIGHT FROM', lamp('from', 'The light comes from', [['L', 'Left'], ['C', 'Above'], ['R', 'Right']])],
          ['WARMTH', lamp('warm', 'Colour of the light', [['cool', 'Cool'], ['neutral', 'Neutral'], ['warm', 'Warm']])],
          ['GLOW', lamp('glow', 'Glow of the display and the key lamps', [['soft', 'Soft'], ['normal', 'Normal'], ['strong', 'Strong']])],
          // Lohr has none: its lid is lit by the room
          ...(S.model === 'bauhaus' ? [] : [['TAPE LAMP', lamp('bay', S.model === 'dat' ? 'The lamp over the transport' : 'The lamp behind the door', [['off', 'Off'], ['on', 'On']])]]),
        ] : []),
      ];
    }
    if (tab === 'tape') return [
      ['TAPE', seg([['matched', 'Matched', 'opt:tape:matched'], ['random', 'Random', 'opt:tape:random']], S.tape, 'Tape: made for this player, or a different one for each song')],
      ['CHOOSE TAPE', `<div class="rp-seg"><div class="rp-btn" data-act="opt:tapepick:-1" title="Previous tape">‹</div><div class="rp-btn rp-name${S.tape === 'pick' ? ' on' : ''}" data-act="opt:tapepick:0" title="Load this tape">${h ? esc(tapeName()) : ''}</div><div class="rp-btn" data-act="opt:tapepick:1" title="Next tape">›</div></div>`],
      ['SCROLL TITLE', seg([['off', 'Off', 'opt:scroll:off'], ['slow', 'Slow', 'opt:scroll:slow'], ['normal', 'Normal', 'opt:scroll:normal'], ['fast', 'Fast', 'opt:scroll:fast']], S.scroll, 'Long titles scroll')],
      ['DISPLAY', seg([[false, 'Song facts', 'opt:display:facts'], [true, 'Lyrics', 'opt:display:lyrics']], !!S.lyrics, 'Second line shows')],
      ['COUNTER', seg([[false, 'Played', 'opt:counter:played'], [true, 'Left', 'opt:counter:left']], !!S.counterLeft, 'Time shown')],
    ];
    return [
      ['KEY SOUNDS', seg([[0, 'Off', 'opt:sound:0'], [.45, 'Quiet', 'opt:sound:.45'], [1, 'Full', 'opt:sound:1']], S.soundVol, 'Key sounds')],
      ['MOTION', seg([['full', 'Full', 'opt:motion:full'], ['calm', 'Calm', 'opt:motion:calm']], S.motion, 'Animations')],
      ['SPEAKERS', k.devs],
    ];
  }
  function drawerHTML() {
    const esc = (t) => String(t).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);
    const SW = { silver: `background-image:url(${A.tex.alu})`, black84: `background:radial-gradient(circle at 70% 35%,#5eeed0 0 12%,transparent 16%),url(${A.tex.anod}) 0 0/cover`,
      bauhaus: 'background:radial-gradient(circle at 68% 60%,#e8562a 0 13%,transparent 17%),#ecebe6',
      dat: `background:radial-gradient(circle at 30% 65%,#d2b67e 0 13%,transparent 17%),radial-gradient(circle at 72% 35%,#60def0 0 9%,transparent 13%),url(${A.tex.anod}) 0 0/cover` };
    const chips = MODEL_ORDER.map((k) => `<div class="rp-chip${S.model === k ? ' on' : ''}" data-act="model:${k}" title="${MODELS[k].name}" style="${SW[k]}"></div>`).join('');
    const lib = ui.library ? stations().slice(0, 8).map((st, i) => `<div class="rp-btn rp-dev" data-act="tape:${i}" title="Play ${esc(st.name)}">${esc(st.name.length > 16 ? st.name.slice(0, 15) + '…' : st.name)}</div>`).join('') || '<span class="rp-val" style="min-width:0">loading your playlists…</span>' : '';
    if (ui.library) return `<div class="rp-dr rp-lib${S.form === 'S' || S.form === 'Z' ? ' narrow' : ''}"><div class="rp-g wide"><b>TAPES</b><div class="rp-tapes">${lib}</div></div></div>`;
    const devs = DEV.list == null ? '<span class="rp-val" style="min-width:0">looking…</span>' : DEV.list.length ? DEV.list.slice(0, 4).map((d) => `<div class="rp-btn rp-dev${d.active ? ' on' : ''}" data-act="dev:${esc(d.id)}" title="Play on ${esc(d.name)}">${esc(d.name.length > 14 ? d.name.slice(0, 13) + '…' : d.name)}</div>`).join('') : '<span class="rp-val" style="min-width:0">none found</span>';
    const seg = (opts, cur, tip) => `<div class="rp-seg">${opts.map(([v, t, act]) => `<div class="rp-btn${v === cur ? ' on' : ''}" data-act="${act}" title="${esc(tip + ': ' + t)}">${esc(t)}</div>`).join('')}</div>`;
    const narrow = S.form === 'S' || S.form === 'Z', tab = drTabs().some(([k]) => k === ui.drTab) ? ui.drTab : 'look';
    // on a narrow player colours are shown, not named: four swatches, six lamps, and beside them the name of the chosen one
    const cwi = S.cw[S.model] || 0,
      colours = RPE.CW[S.model].map((c, i) => `<div class="rp-chip rp-lamp${i === cwi ? ' on' : ''}" data-act="cw:${i}" title="Colour: ${esc(c.name)}" style="background:linear-gradient(160deg,rgba(255,255,255,.22),rgba(255,255,255,0) 55%,rgba(0,0,0,.16)),${c.bg}"></div>`).join('') + `<span class="rp-val" style="min-width:0;text-align:left">${esc(RPE.CW[S.model][cwi].name)}</span>`;
    const own = LIGHT0[S.model],
      screens = Object.entries(RPE.SCREENS).map(([v, o]) => `<div class="rp-chip rp-lamp${v === S.screen ? ' on' : ''}" data-act="opt:screen:${v}" title="Display and lamp colour: ${o.name}" style="background:radial-gradient(circle at 50% 50%,rgb(${(o.L || (RPE.CW[S.model][S.cw[S.model] || 0].L) || RPE.LIGHTS[own].c).map(Math.round)}) 0 ${v === 'own' ? 26 : 40}%,#101113 ${v === 'own' ? 32 : 46}%)"></div>`).join('') + `<span class="rp-val" style="min-width:0;text-align:left">${(RPE.SCREENS[S.screen] || RPE.SCREENS.own).name}</span>`;
    const rows = drawerRows(tab, { seg, esc, chips, colours, screens, devs, narrow });
    // every tab has the same height: a tab with fewer rows lets them stand further apart, within reason
    const count = (k) => (twoCols(S.form) ? colRows(k) : drawerRows(k).length),
      n = count(tab),
      gap = narrow ? .5 : .62,
      more = Math.min(narrow ? .9 : 1.3, (Math.max(...drTabs().map(([k]) => count(k))) - n) * ((narrow ? 2.8 : 1.75) + gap) / (n + 1)),
      air = `margin-top:${more.toFixed(3)}em;row-gap:${(gap + more).toFixed(3)}em`;
    const row = ([label, html], i) => `<div class="rp-g${label === 'SPEAKERS' ? ' wide' : (tab === 'sound' ? i === 1 : i >= n) ? ' r' : ''}"><b>${label}</b>${html}</div>`;
    return `<div class="rp-dr${narrow ? ' narrow' : ''}${twoCols(S.form) ? '' : ' slim'}">
      <div class="rp-tabs">${drTabs().map(([k, t]) => `<div class="rp-tab${k === tab ? ' on' : ''}" data-act="tab:${k}" title="${t}">${t}</div>`).join('')}</div>
      ${!twoCols(S.form) ? `<div class="rp-list" style="${air}">${rows.map(row).join('')}</div>` : `<div class="rp-cols" data-tab="${tab}" style="--n:${n};${air}">${rows.map(row).join('')}</div>`}
</div>`;
  }

  /* The drawer in the 3D mode: under the living words and switches lies a picture of the player's own metal (or enamel)
     with a well and a key for each of them, worked out by the studio from where the words stand (D3.tray) */
  let trayT = null;
  function fillDrawer() {
    if (!stage) return;
    const at = byKeys && stage.drawerEl.contains(doc.activeElement) && doc.activeElement.dataset.act;
    stage.drawerEl.querySelector('.rp-in').innerHTML = drawerHTML();
    safe('drawer', () => paintTray(stage));
    safe('access', access);
    if (at) { const e = stage.drawerEl.querySelector(`[data-act="${at}"]`); if (e) e.focus({ preventScroll: true }); }
  }
  function paintTray(st, press) {
    const r = st.root, el = st.drawerEl, cv = el.querySelector('.rp-metal'), on = !!(st.look.d3 && D3 && D3.has(d3Id(st.look)) && D3.tray);
    if (!on) { r.classList.remove('d3'); return; } if (!S.drawer) return;
    const sc = st.sc, dpr = st.dpr, w = Math.round(st.D.w * sc * dpr), h = Math.round(drawerH() * sc * dpr); if (!(w > 0 && h > 0)) return;
    const lk = lampsOf(st.look); if (!D3.trayReady(lk, w / st.D.w, w, h)) {      // its bare metal is worked out beside what is shown, without holding anything up
      const id = ui.trayId = (ui.trayId || 0) + 1;
      D3.trayAhead(lk, w / st.D.w, w, h, () => ui.trayId === id && stage === st).then(() => {
        if (ui.trayId === id && stage === st && S.drawer) safe('drawer', () => paintTray(st));
      });
      return;
    }
    r.classList.add('d3');      // (only now: until its picture is there the drawer's plain metal shows, never words on nothing)
    const o = el.getBoundingClientRect(),
      box = (e) => { const b = e.getBoundingClientRect(); return { x: (b.left - o.left) / sc, y: (b.top - o.top) / sc, w: b.width / sc, h: b.height / sc }; },
      items = [],
      P = 1.5;
    for (const g of el.querySelectorAll('.rp-seg, .rp-btn, .rp-chip')) {
      if (g.classList.contains('rp-btn')) {
        const b = box(g);
        if (!g.parentElement.classList.contains('rp-seg')) items.push({ kind: 'well', x: b.x - P, y: b.y - P, w: b.w + 2 * P, h: b.h + 2 * P });
        items.push(Object.assign(b, { kind: g.classList.contains('on') || g === press ? 'down' : 'up' }));
      }
      else items.push(Object.assign(box(g), { kind: 'well' }));
    }
    const res = D3.tray(lk, w / st.D.w, w, h, items);
    cv.width = w; cv.height = h; cv.style.width = w / dpr + 'px'; cv.style.height = h / dpr + 'px'; cv.getContext('2d').drawImage(res.cv, 0, 0);
    // the lettering in the ink that reads best on what the light makes of the metal
    const con = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05),
      lum = (c) => {
        const v = c.map((x) => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; });
        return .2126 * v[0] + .7152 * v[1] + .0722 * v[2];
      };
    const ink = (range, set) => {
      const l = Array.isArray(range) ? range : [range, range];
      return set.map((c) => [Math.min(con(lum(c), l[0]), con(lum(c), l[1])), c]).sort((a, b) => b[0] - a[0])[0];
    },
      css = (c) => `rgb(${c.join(',')})`,
      set = (k, v) => r.style.setProperty(k, v);
    const LT = [240, 238, 232], DK = [24, 25, 27];
    set('--d3-text', css(ink(res.panel, [LT, DK])[1])); if (res.up) set('--d3-key', css(ink(res.up, [LT, DK])[1]));
    if (res.down) {
      const L = lampL(st.look).map(Math.round), lit = ink(res.down, [L]);
      set('--d3-on', css(lit[0] >= 4.6 ? L : ink(res.down, [LT, DK])[1]));
      r.classList.toggle('d3lit', lit[0] >= 4.6);
    }
    st.trayInfo = res;
  }
  const repaintTray = (ms = 0) => { cancel(trayT); trayT = later(() => { if (stage && S.drawer) paintTray(stage); }, ms); };
  /* apply a fresh description to the live stage: only what changed is redrawn */
  function sync() {
    if (!stage) return;
    const D = describe(stage.look), P = stage.look.P;
    for (const l of D.layers) {
      const p = stage.parts[l.name]; if (!p || p.cv) continue;      // a meter drawn live keeps its own canvas
      if (l.svg !== p.svg) {
        const was = p.svg; p.svg = l.svg;
        if (l.d3) {
          if (l.d3.kind !== 'hub') paint3d(stage, p, l, l.d3.kind !== 'cell' ? 0 : S.model === 'silver' && /lamp/.test(l.name) ? 190 : 70).catch((e) => errors.push('3D ' + l.name + ': ' + e.message));
          p.l = l;
          if (l.d3.kind !== 'heads') continue;
        }
        if (!calm()) cooling(p, l);
        if (p.el.tagName.toLowerCase() === 'canvas') bakeInto(p.el, l, stage.sc, stage.dpr, P, stage.sc * stage.dpr).catch((e) => errors.push('bake ' + l.name + ': ' + e.message));
        else {
          p.el.innerHTML = l.svg; p.mq = null; p.cut = false;
          if (!calm()) settleKey(p, was, l); else p.el.style.translate = '';
        }
      }
      p.l = l;
      if (l.d3 && l.d3.kind === 'knob' && D3.has(d3Id(stage.look)) && D3.knobAt(lampsOf(stage.look), l.deg || 0) !== p.at3) paint3d(stage, p, l);
      if (stage.look.d3) sinkInk(p);
      if (!ANIMATED.test(l.name)) placePart(p, l);
    }
    stage.D = D;
  }
  /* the keys move under the finger: down fast, against the finger's force; back up on their own spring, each kind in its
     own way. A key that latches (PLAY while the tape runs) stays down: its drawing is lower already, so the finger's
     share is taken off at the same moment, and nothing jumps. Travel in units (1.2 units = 1 mm) */
  const TRAVEL = { silver: { d: RPE.TRAVEL.silver, dn: 55, up: '150ms cubic-bezier(.2,1.5,.4,1)' }, black84: { d: RPE.TRAVEL.black84, dn: 60, up: '130ms cubic-bezier(.3,.9,.4,1)' },
    bauhaus: { d: RPE.TRAVEL.bauhaus, dn: 45, up: '110ms cubic-bezier(.2,1.3,.4,1)' }, dat: { d: RPE.TRAVEL.dat, dn: 55, up: '120ms cubic-bezier(.2,1.2,.4,1)' } };
  const depthOf = (t) => { const m = /<g transform="translate\(0 ([\d.]+)\)">/.exec(t || ''); return m ? +m[1] : 0; };
  function pressPart(el) {
    if (!stage || !el) return;
    // a key of the drawer
    if (el.classList.contains('rp-btn') && stage.drawerEl.contains(el)) {
      if (root.classList.contains('d3')) { ui.trayDown = true; safe('drawer', () => paintTray(stage, el)); }
      return;
    }
    const name = Object.keys(stage.parts).find((n) => stage.parts[n].wrap === el); let p = name && stage.parts[name], node = p && p.el;
    if (!p) {      // one button of a latching bank: the button itself, inside the bank's drawing
      const m = /^switch:(\w+):(\d)$/.exec(el.dataset.act || ''), bank = m && (stage.parts['latch_' + m[1]] || stage.parts['cell_latch_' + m[1] + '_0']); if (!bank) return;
      const c = stage.parts[`cell_latch_${m[1]}_${m[2]}`]; if (c) { if (ui.down) liftPart(); ui.down = { p: bank, c3: c }; c.held = true; paint3d(stage, c, c.l, 60); return; }
      node = bank.el.querySelectorAll(':scope > g')[+m[2]]; if (!node) return; node = node.firstElementChild && [...node.children].find((q) => q.tagName === 'g'); p = bank; if (!node) return;
    } else if (!/^(key_|pad_|fkey|btn|vol\d)/.test(name)) return;
    if (ui.down) liftPart();
    const c3 = stage.parts['cell_' + name];
    if (c3) {      // in 3D the pressed picture, and its printed symbol goes down with it
      ui.down = { p, c3 }; c3.held = true; paint3d(stage, c3, c3.l, 50); sinkInk(p); return;
    }
    // a key already down has only its overtravel left
    const T = TRAVEL[S.model] || TRAVEL.silver,
      small = /^btn/.test(name || ''),
      latched = p.el === node && depthOf(p.svg) > 0,
      d = (small ? .9 : latched ? T.d * .3 : T.d) * (p.el === node ? stage.sc : 1);
    ui.down = { p, node, svg: p.svg, T };
    node.style.transition = calm() ? 'none' : `translate ${T.dn}ms cubic-bezier(.3,0,.6,1), filter ${T.dn}ms`;
    node.style.translate = `0 ${d.toFixed(2)}px`; node.style.filter = 'brightness(.93)';
  }
  // the symbol on a key of the studio's: as low as the key is
  function sinkInk(p) {
    const c = stage.parts['cell_' + p.l.name]; if (!c || p.l.d3 || !c.l.d3.go) return;
    const n = cellDown(c), y = c.l.d3.go * [0, 1, 1.35][n], was = p.sunk; if (y === was) return; p.sunk = y;
    const T = TRAVEL[S.model] || TRAVEL.silver;
    p.el.style.transition = was == null || calm() ? 'none' : `translate ${y > was ? T.dn + 'ms cubic-bezier(.3,0,.6,1)' : T.up}`;
    p.el.style.translate = y ? `0 ${(y * stage.sc).toFixed(2)}px` : '';
  }
  function liftPart() {
    if (ui.trayDown) { ui.trayDown = false; repaintTray(60); }
    const q = ui.down; if (!q) return; ui.down = null;
    if (q.c3) { q.c3.held = false; if (stage && Object.values(stage.parts).includes(q.c3)) { paint3d(stage, q.c3, q.c3.l, 90); sinkInk(q.p); } return; }
    q.node.style.transition = calm() ? 'none' : `translate ${q.T.up}, filter 120ms`; q.node.style.translate = '0 0'; q.node.style.filter = '';
  }
  // what the finger left behind when a key's drawing changes: latched, it is down in the drawing now; let go by another
  // key (STOP frees PLAY), it springs up from where it was
  function settleKey(p, was, l) {
    const T = TRAVEL[S.model] || TRAVEL.silver, ms = parseInt(T.up, 10) || 130, ease = T.up.replace(/^\d+ms /, '');
    if (/^latch_/.test(l.name)) {      // the bank's bar moves over: the button that was down pops up as the new one goes in
      const ds = (t) => (t || '').split(/(?=<g transform="translate\([\d.]+ 0\)">)/).filter((q) => q.startsWith('<g')).map(depthOf),
        A = ds(was),
        B = ds(l.svg),
        G = p.el.querySelectorAll(':scope > g');
      B.forEach((b, i) => {
        const q = G[i] && [...G[i].children].find((e) => e.tagName === 'g');
        if (q && A[i] > b) q.animate([{ translate: `0 ${A[i] - b}px` }, { translate: '0 0' }], { duration: ms, easing: ease });
      });
      if (ui.down && ui.down.p === p) ui.down = null; return;
    }
    if (!/^(key_(play|pause)|fkey\d)$/.test(l.name)) return;
    const a = depthOf(was), b = depthOf(l.svg);
    if (a === b) return;
    if (b > a) { if (ui.down && ui.down.p === p) ui.down = null; p.el.style.transition = 'none'; p.el.style.translate = ''; p.el.style.filter = ''; return; }
    p.el.animate([{ translate: `0 ${((a - b) * stage.sc).toFixed(2)}px` }, { translate: '0 0' }], { duration: ms, easing: ease });
  }
  /* light and crystal have their own pace. A bulb's filament takes a moment to glow and a moment to die (Ozaki); liquid
     crystal turns slowly, so the last digit lingers for a blink (Lohr). LEDs and fluorescent displays switch at once */
  function cooling(p, l) {
    // (on a fluorescent dial the old names go dark for a moment before the new ones are there)
    const bulb = S.model === 'silver' && /^lamp(Play|Left)$/.test(l.name),
      lcd = S.model === 'bauhaus' && l.name === 'time',
      dial = l.digital && l.digital !== p.l.digital;
    if (!bulb && !lcd && !dial || p.el.tagName.toLowerCase() !== 'svg') return;
    for (const g of p.wrap.querySelectorAll('.rp-ghost')) g.remove();
    const g = p.el.cloneNode(true);
    // the ghost keeps its own drawing: under the names of old, its letters would be the new ones as soon as those are there
    { const own = new Set([...g.querySelectorAll('[id]')].map((e) => e.id)); if (own.size) g.innerHTML = g.innerHTML.replace(/( id="|#)([\w-]+)/g, (m, a, b) => (own.has(b) ? `${a}${b}_g` : m)); }
    g.classList.add('rp-ghost'); g.style.pointerEvents = 'none'; p.wrap.appendChild(g);
    const ms = bulb ? 190 : dial ? 100 : 130;
    g.animate([{ opacity: lcd ? .75 : 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' }).onfinish = () => g.remove();
    if (dial) { p.el.animate([{ opacity: 0 }, { opacity: 0, offset: .99 }, { opacity: 1 }], { duration: 60 }); return; }
    p.el.animate([{ opacity: lcd ? .3 : 0 }, { opacity: 1 }], { duration: ms, easing: bulb ? 'ease-in' : 'ease-out' });
  }
  /* Lohr's tonearm. The needle never slides across the record and never rests on one that stands still: the arm is lifted
     first (it comes nearer, its shadow falls further off), swings, and is let down again. Up a quarter of a second, down
     nearly half; after a pause the record runs up first */
  const ARM_EASE = 'translate .25s ease-out, scale .25s ease-out, opacity .25s ease-out', ARM_DOWN = ARM_EASE.replace(/\.25s ease-out/g, '.45s ease-in-out');
  function armSet(up, still) {
    const a = stage.parts.arm, b = stage.parts.armShade, U = RPE.ARM_UP, sc = stage.sc, px = (x, y) => `${(x * sc).toFixed(2)}px ${(y * sc).toFixed(2)}px`; if (!a || !b) return;
    const side = stage.look.d3 ? { L: 1, C: 0, R: -1 }[lampsOf(stage.look).from] : 1, [ax, ay, k] = U.arm, [x0, y0, x1, y1, o] = U.shade;
    for (const [p, t, z, op] of [[a, up ? px(ax, ay) : '', up ? k : '', ''], [b, up ? px(x1 * side, y1) : px(x0 * side, y0), up ? k : '', up ? o : '']]) {
      if (still || calm()) p.el.style.transition = 'none'; else {
        const m = /^transform.*?(?=, translate|$)/.exec(p.el.style.transition);
        p.el.style.transition = (m ? m[0] : 'transform 0s') + ', ' + (up ? ARM_EASE : ARM_DOWN);
      }
      p.el.style.translate = t; p.el.style.scale = z; p.el.style.opacity = op;
    }
  }
  function armGo(p, l) {
    const at = [!!l.up, !l.rotate, l.rotate || 0], was = p.go, say = (id) => { if (!calm()) sound('dat', id); }, st = stage; p.go = at;
    if (!was || was[3] !== stage.sc) { p.go[3] = stage.sc; armSet(at[0] && !at[1], true); return; }
    p.go[3] = was[3];
    const jump = Math.abs(at[2] - was[2]) > 1, still = at[0] === was[0] && at[1] === was[1] && !jump; if (still) return;
    cancel(p.armT); if (!p.raised && !(was[0] && !was[1])) say('needleUp'); p.raised = true; armSet(true);
    if (at[0] && !at[1]) return;      // lifted, and it stays so
    p.armT = later(() => {
      if (stage !== st) return;
      p.raised = false;
      armSet(false);
      later(() => { if (stage === st && (at[1] ? p.go[1] : !p.go[0])) say(at[1] ? 'armRest' : 'needleDown'); }, at[1] ? 260 : 380);
    }, jump ? 1050 : 380);
  }
  function placePart(p, l) {
    const sc = stage.sc; let t = '';
    // the Technix's posts and roller
    if (l.at) {
      p.el.style.transform = `translate(${(l.at[0] * sc).toFixed(2)}px, ${(l.at[1] * sc).toFixed(2)}px)`;
      const cut = RPE.DG_LIDY - l.at[1] - l.y;
      p.el.style.clipPath = cut > 0 ? `inset(${(cut * sc).toFixed(1)}px 0 0 0)` : '';
      return;
    }
    if (l.name === 'nip') { p.el.classList.toggle('rp-up', !!l.up); return; }      // the tape and its felt pad give way as the heads come up
    if (l.name === 'datLid' && l.d3) { p.el.style.opacity = ui.doorOpen ? '1' : '0'; return; }
    // open in the deck, shut outside it
    if (l.name === 'datLid') {
      p.el.style.transformOrigin = '50% 0';
      p.el.style.transform = ui.doorOpen ? 'none' : `translateY(${(-1 * (l.k || RPE.DG.casK) * sc).toFixed(2)}px) scaleY(${l.scaleY})`;
      return;
    }
    if (l.shiftX) t += `translateX(${(l.shiftX * sc).toFixed(2)}px) `;
    if (l.shiftY) t += `translateY(${(l.shiftY * sc).toFixed(2)}px) `;
    if (l.rotate) t += `rotate(${l.rotate.toFixed(2)}deg) `;
    if (l.scale) t += `scale(${l.scale.toFixed(4)}) `;
    if (l.origin) p.el.style.transformOrigin = `${l.origin[0] * sc}px ${l.origin[1] * sc}px`;
    // the tape on the reels and the tonearm creep a few thousandths of a pixel at a time: gliding there would keep the screen
    // refreshing 60 times a second all song long. They take a step once it makes a third of a pixel, and glide only over a real jump
    const creep = /reel[LR]Pack/.test(l.name) ? [l.scale, l.origin[0]] : /^arm/.test(l.name) ? [(l.rotate || 0) * Math.PI / 180, l.h] : null; let jump = true; if (l.name === 'arm') armGo(p, l);
    if (creep) {
      const by = p.crept && p.crept[1] === sc ? Math.abs(creep[0] - p.crept[0]) * creep[1] * sc * stage.dpr : 99; if (by < .34) return;
      p.crept = [creep[0], sc]; jump = by > 1.5;
    }
    if (/reel[LR]Pack/.test(l.name)) p.el.style.transition = jump ? 'transform 1.2s linear' : 'none';
    // the tonearm swings over unhurried
    else if (/^arm/.test(l.name)) p.el.style.transition = calm() ? 'none' : `transform ${jump ? (ui.seek ? '.3s' : '1.1s') + ' cubic-bezier(.45,.05,.35,1)' : '0s'}, ${ARM_EASE}`;
    else if (/^sw\d$/.test(l.name)) p.el.style.transition = 'transform .14s cubic-bezier(.3,.7,.4,1)';
    else if (/(vol|knob)(Skirt|Pointer)$/.test(l.name) || l.name === 'disc') p.el.style.transition = ui.knob ? 'none' : 'transform .12s ease-out';
    else if (/^mode(Skirt|Pointer)$/.test(l.name)) p.el.style.transition = 'transform .18s cubic-bezier(.3,1.5,.5,1)';
    else if (/^(cap_)?slider\d$/.test(l.name)) p.el.style.transition = 'transform .12s cubic-bezier(.3,.7,.4,1)';
    else if (/^src(Skirt|Pointer)$/.test(l.name)) p.el.style.transition = 'transform .16s cubic-bezier(.3,1.4,.5,1)';
    else if (/^(cap_)?seekCap$/.test(l.name)) p.el.style.transition = 'none';
    else if (l.name === 'heads' || l.name === 'pinch') p.el.style.transition = calm() ? 'none' : 'transform .15s cubic-bezier(.3,.8,.3,1)';      // the head block and the roller snap up into the tape
    else if (GLASS.test(l.name) && !l.d3) { p.el.style.transform = `translateX(${(ui.glassX * sc).toFixed(2)}px)`; return; }
    p.el.style.transform = t.trim();
  }

  /* ------------------------------------------------------------------ animations */
  // a turning part's clock, with an animation's own words. (A real one, even with nothing to move, makes the browser draw sixty times a second; the studio's hubs need thirty)
  function clockwork(at) {
    let t0 = performance.now(), rate = 1, on = false;
    const now = () => (on ? at + (performance.now() - t0) * rate : at), hold = () => { at = now(); t0 = performance.now(); };
    return { get currentTime() {
      return now();
    }, set currentTime(v) {
      at = v;
      t0 = performance.now();
    }, get playState() { return on ? 'running' : 'paused'; }, get playbackRate() { return rate; }, set playbackRate(r) { hold(); rate = r; },
      updatePlaybackRate(r) { hold(); rate = r; }, play() { hold(); on = true; }, pause() { hold(); on = false; }, cancel() { hold(); on = false; } };
  }
  function startReels() {
    floorSoon(stage, 900);
    if (stage.parts.record) {
      const p = stage.parts.record; p.el.style.transformOrigin = '50% 50%'; p.anim = clockwork(Math.random() * 1000); p.rate = 1; p.spin = 360;
    }
    for (const n of ['reelLHub', 'reelRHub']) {
      const p = stage.parts[n]; if (!p) continue;
      if (p.l.d3) {      // the same clock, without an element to turn: the studio draws the hub at the angle it gives
        p.anim = clockwork(Math.random() * 1000); p.rate = 1; continue;
      }
      p.el.style.transformOrigin = `${p.l.origin[0] * stage.sc}px ${p.l.origin[1] * stage.sc}px`;
      p.anim = clockwork(Math.random() * 1000); p.rate = 1; p.spin = -360;
    }
    turnAll();
  }
  /* ------------------------------------------------------------------ the floor
     Every canvas is a sheet of its own to the graphics chip, and all sheets under something that moves are laid over each other
     again in every frame: some sixty of them for keys, lamps and panels that stand still. So once nothing has changed for a
     moment, all the still pictures are drawn into one (the floor) and hidden. Whatever happens to one of them (pressed, lit,
     opened, drawn anew) shows it again by itself in the same frame and takes it out of the floor; a moment later it lies back in */
  const FLOOR_NOT = /^(hub|motor|gears)$/;
  function floorBox(st, p) {      // where the browser puts it: on whole pixels of the screen
    const q = st.dpr,
      x = (parseFloat(p.wrap.style.left) + (parseFloat(p.el.style.left) || 0)) * q,
      y = (parseFloat(p.wrap.style.top) + (parseFloat(p.el.style.top) || 0)) * q,
      w = (parseFloat(p.el.style.width) || p.el.width / q) * q,
      h = (parseFloat(p.el.style.height) || p.el.height / q) * q;
    const X = Math.round(x), Y = Math.round(y); return [X, Y, Math.round(x + w) - X, Math.round(y + h) - Y];
  }
  const meets = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
  function floorPatch(st, box) {      // draws one place of the floor anew from what lies in it
    const F = st.floor, g = F.cv.getContext('2d'); g.save(); g.beginPath(); g.rect(...box); g.clip(); g.clearRect(...box);
    for (const p of F.order) if (p.flat && meets(p.flat, box)) g.drawImage(p.el, ...p.flat);
    g.restore();
  }
  function floorLift(st, p) {
    if (!p.flat) return; const box = p.flat, now = performance.now(); p.flat = null; p.wrap.classList.remove('rp-flat'); floorPatch(st, box);
    p.lifts = now - (p.liftAt || 0) < 6000 ? (p.lifts || 0) + 1 : 0; p.liftAt = now;      // what is lifted again and again stays out
  }
  function floorSoon(st, ms = 700) { cancel(st.floorT); st.floorT = later(() => { if (stage === st) safe('floor', () => floorLay(st)); }, ms); }
  function floorLay(st) {
    if (!visible) return; if (st.busy || ui.down || performance.now() - VIS.powerOn < 1500) return floorSoon(st);
    const base = st.parts.base, view_ = doc.defaultView || window; if (!base || base.el.tagName !== 'CANVAS') return;
    if (!st.floor) {
      const F = st.floor = { cv: doc.createElement('canvas'), order: [], wrap: doc.createElement('div') };
      F.wrap.className = 'rp-l rp-floor';
      F.wrap.style.cssText = base.wrap.style.cssText;
      delete F.wrap.dataset.act;
      const b = floorBox(st, base);
      F.cv.width = b[2];
      F.cv.height = b[3];
      F.cv.style.width = b[2] / st.dpr + 'px';
      F.cv.style.height = b[3] / st.dpr + 'px';
      F.wrap.appendChild(F.cv);
      st.root.insertBefore(F.wrap, base.wrap);
      F.eye = new view_.MutationObserver((l) => {
        const seen = new Set(l.map((m) => m.target));
        let any = false;
        for (const p of F.order) if (p.flat && (seen.has(p.wrap) || seen.has(p.el))) { floorLift(st, p); any = true; }
        F.eye.takeRecords();
        if (any || l.length) floorSoon(st);
      });
      for (const p of Object.values(st.parts)) if (p.el.tagName === 'CANVAS') F.eye.observe(p.wrap, {
        attributes: true,
        attributeFilter: ['style', 'class', 'width', 'height'],
        childList: true,
        subtree: true
      });
    }
    const F = st.floor, live = [], of = new Map(Object.values(st.parts).map((p) => [p.wrap, p])), full = [0, 0, F.cv.width, F.cv.height]; F.order = []; let later_ = false;
    for (const w of st.root.children) {
      const p = of.get(w);
      if (!p) {
        if (w.classList.contains('rp-shade')) live.push([parseFloat(w.style.left) * st.dpr, parseFloat(w.style.top) * st.dpr, parseFloat(w.style.width) * st.dpr, parseFloat(w.style.height) * st.dpr]);
        continue;
      }
      const c = p.el, cs = view_.getComputedStyle(c), ws = view_.getComputedStyle(w);
      let ok = c.tagName === 'CANVAS' && c.width > 0 && c !== p.cv && !(p.l.d3 && FLOOR_NOT.test(p.l.d3.kind)) && !p.l.clip && (p.lifts || 0) < 4 && w.children.length === 1;
      if (!ok && (cs.display === 'none' || c.tagName !== 'CANVAS' && !(c.innerHTML || '').trim())) continue;      // nothing to see
      const b = c.tagName === 'CANVAS' && c.width > 0 ? floorBox(st, p) : [parseFloat(w.style.left) * st.dpr, parseFloat(w.style.top) * st.dpr, parseFloat(w.style.width) * st.dpr, parseFloat(w.style.height) * st.dpr];
      for (const q of ok ? [cs, ws] : []) if (q.opacity !== '1' || q.transform !== 'none' || q.translate !== 'none' || q.scale !== 'none' || q.rotate !== 'none' || q.filter !== 'none' || q.mixBlendMode !== 'normal' || q.clipPath !== 'none' || (q.maskImage || 'none') !== 'none' || q.display === 'none') ok = false;
      if (ok && (c.getAnimations().length || w.getAnimations().length)) { ok = false; later_ = true; }
      if (ok && (b[0] < -.5 || b[1] < -.5 || b[0] + b[2] > full[2] + 1 || b[1] + b[3] > full[3] + 1)) ok = false;      // it stands out over the body's edge
      if (ok && live.some((o) => meets(o, b))) ok = false;      // something that lives lies between it and the floor
      if (window.__rpFloor && !ok) window.__rpFloor.push([p.l.name, c.tagName, live.length]);
      if (!ok) { if (p.flat) { p.flat = null; p.wrap.classList.remove('rp-flat'); F.stale = true; } live.push(b); continue; }
      F.order.push(p); if (!p.flat) F.stale = true; p.next = b;
    }
    if (F.stale) { for (const p of F.order) p.flat = p.next; floorPatch(st, full); for (const p of F.order) p.wrap.classList.add('rp-flat'); F.stale = false; }
    F.eye.takeRecords(); if (later_) floorSoon(st);
  }
  function floorDrop(st) { cancel(st.floorT); if (st.floor) { st.floor.eye.disconnect(); st.floor.cv.width = st.floor.cv.height = 0; } }
  /* what turns or scrolls for a long time moves with the one clock (kick), 30 times a second. An animation of the browser's
     own would have the whole player put together anew at every refresh of the screen: 60 times a second, on a MacBook Pro 120 */
  const frac = (t) => ((t % 1000) + 1000) % 1000 / 1000;
  function turnAll() {
    for (const n of ['record', 'reelLHub', 'reelRHub']) {
      const p = stage.parts[n];
      if (!p || !p.spin || !p.anim) continue;
      const a = (frac(p.anim.currentTime) * p.spin).toFixed(1);
      if (a !== p.shown) { p.shown = a; p.el.style.transform = `rotate(${a}deg)`; }
    }
  }
  // CSS's ease-in-out
  const ease = (k) => {
    let a = 0, b = 1, u = k;
    for (let i = 0; i < 18; i++) { u = (a + b) / 2; const x = 3 * u * (1 - u) * (1 - u) * .42 + 3 * u * u * (1 - u) * .58 + u * u * u; if (x < k) a = u; else b = u; }
    return u * u * (3 - 2 * u);
  };
  function scrollAll() {
    for (const n of MARQUEES) {
      const p = stage.parts[n], m = p && p.anim && p.run; if (!m) continue;
      // with the music paused a line runs to its end once more, then stands at its start
      const t = p.anim.currentTime / 1000 % m.T; if (t < m.hold && p.anim.currentTime > m.T * 1000 && p.anim.playState === 'running' && !view('playing')) p.anim.pause();
      const k = t < m.hold ? 0 : t < m.hold + m.scroll ? ease((t - m.hold) / m.scroll) : t < m.T - m.back ? 1 : 1 - ease((t - m.T + m.back) / m.back);
      // (dots stand still: a line on them goes from column to column)
      const st = (p.l.marquee.step || 0) * stage.sc, x0 = m.a + (m.b - m.a) * k, x = Math.round((st ? Math.round(x0 / st) * st : x0) * stage.dpr) / stage.dpr;
      stand(p, !k);
       if (x !== p.shown) { p.shown = x; p.el.style.transform = `translateX(${x}px)`; }
    }
  }
  const scrollOn = () => { if (view('playing')) for (const n of MARQUEES) { const p = stage.parts[n]; if (p && p.run && p.anim && p.anim.playState !== 'running') { p.anim.play(); kick(); } } };
  const turning = () => {
    for (const n of ['record', 'reelLHub', 'reelRHub', ...MARQUEES]) { const p = stage.parts[n]; if (p && p.anim && p.anim.playState === 'running') return true; }
    return false;
  };
  // Lohr's record player: 45 turns a minute. The platter is heavy: it takes a second to come up to speed, and to come to rest
  function spinRecord() {
    const p = stage.parts.record, on = view('playing') || !!ui.wind; if (!p.anim) return;
    if (p.heard !== on) { if (p.heard != null && on && !calm()) sound('dat', 'platter'); p.heard = on; }      // (the needle is heard where it is seen: armGo)
    if (on && (p.anim.playState !== 'running' || p.goal === 0)) rampReel(p, .75, 1100); else if (!on && p.anim.playState === 'running' && p.goal !== 0) rampReel(p, 0, 1500);
  }
  function updateReels() {
    if (!stage || stage.D.form !== S.form) return;
    scrollOn();
    if (stage.parts.record) spinRecord();
    if (!stage.parts.reelLHub) return;
    const dur = live.durMs, prog = dur ? clamp(posNow() / dur, 0, 1) : 0;
    const [rl, rr] = RPE.packRadii(prog);
    // Technix: the tape moves only while the pinch roller holds it on the capstan, or while it searches at speed
    const dat = S.model === 'dat', thread = dat && S.form === 'M', search = thread && datSearch();
    const playing = (view('playing') && !ui.doorOpen && (!thread || DATS.pin >= 1)) || !!ui.wind || search;
    [['reelLHub', rl], ['reelRHub', rr]].forEach(([n, r]) => {
      const p = stage.parts[n]; if (!p || !p.anim) return;
      // turns per second at constant tape speed: a compact cassette runs at 47.6 mm/s; DAT at 8.15 mm/s on reels about
      // half the size (the pack radius in DAT millimetres), so its hubs turn slowly, 6 to 13 turns a minute
      let rate = dat ? (8.15 / (r * RPE.DAT.DK)) / (2 * Math.PI) : (TAPE_MM_S / r) / (2 * Math.PI);
      if (ui.wind) rate *= ui.wind.dir * (dat ? 40 : 9);
      else if (ui.cue && !thread) rate *= ui.cue.dir * (dat ? 40 : 9);
      else if (search) rate *= DATS.sdir * 40;
      // (a tired belt slips a little longer)      // the motor and flywheel take a moment to bring it up to speed
      if (playing && (p.anim.playState !== 'running' || p.goal === 0)) rampReel(p, rate, ui.wind ? 180 : S.condition === 'lived' ? 560 : 380);
      else if (!playing && p.anim.playState === 'running' && p.goal !== 0) rampReel(p, 0, 240);                      // the brake stops it a little faster
      else if (playing && !p.ramping && Math.abs(rate - p.rate) / Math.max(0.01, Math.abs(p.rate)) > 0.03) {
        p.rate = rate;
        p.goal = rate;
        try { p.anim.updatePlaybackRate(rate); } catch (e) { p.anim.playbackRate = rate; }
      }
    });
  }
  // lived-in: wow. An old belt and capstan never hold speed quite steady; both reels drift a little faster and slower together
  function wowTick() {
    if (!stage || S.condition !== 'lived' || calm() || ui.wind || ui.cue) return;
    const t = performance.now() / 1000, f = 1 + .022 * Math.sin(t * 2 * Math.PI * .45) + .008 * Math.sin(t * 2 * Math.PI * 1.3 + 1);
    for (const n of ['reelLHub', 'reelRHub']) {
      const p = stage.parts[n]; if (!p || !p.anim || p.ramping || !p.goal || p.anim.playState !== 'running') continue;
      try { p.anim.updatePlaybackRate(p.goal * f); } catch (e) { p.anim.playbackRate = p.goal * f; }
    }
  }
  // a reel's speed eased towards its goal (0 = stopped) over ms; in calm mode it changes at once
  function rampReel(p, goal, ms) {
    const w = doc.defaultView || window, from = p.anim.playState === 'running' ? (p.cur == null ? p.rate : p.cur) : 0, t0 = performance.now(), id = (p.rampId = (p.rampId || 0) + 1);
    p.goal = goal; if (goal) p.rate = goal;
    const set = (r) => { try { p.anim.updatePlaybackRate(r); } catch (e) { p.anim.playbackRate = r; } };
    if (calm() || !ms) { p.cur = goal; p.ramping = false; if (goal) { set(goal); p.anim.play(); } else p.anim.pause(); return; }
    if (goal && p.anim.playState !== 'running') { set(Math.sign(goal) * .001); p.anim.play(); }
    p.ramping = true;
    const step = () => {
      if (id !== p.rampId) return;
      const k = Math.min(1, (performance.now() - t0) / ms), e = goal ? 1 - Math.pow(1 - k, 2.2) : 1 - Math.pow(1 - k, 1.4), r = from + (goal - from) * e;
      p.cur = r;
      if (k >= 1) { p.ramping = false; if (goal) set(goal); else p.anim.pause(); return; }
      set(Math.abs(r) < .001 ? Math.sign(goal || from || 1) * .001 : r); w.requestAnimationFrame(step);
    };
    step();
  }
  /* the counter's drums roll forward, 9 rolls on to 0 */
  function updateDrums() {
    if (!stage || S.form !== 'M' || stage.D.form !== 'M') return;
    const D = stage.D;
    for (let i = 0; i < 5; i++) {
      const p = stage.parts['drum' + i]; if (!p) continue;
      const l = D.layers.find((x) => x.name === 'drum' + i);
      const dh = l.h, d = Math.round(-l.shiftY / dh) - 1, prev = stage.drums[i];
      if (prev === d) continue;
      const sc = stage.sc;
      const setY = (idx, tr) => { if (tr && rafOn && view('playing') && p.at != null) { p.el.style.transition = 'none'; p.roll = { a: p.at, b: idx, t: performance.now(), dh }; p.at = idx; return; }
        p.roll = null; p.at = idx; p.el.style.transition = tr ? 'transform .3s cubic-bezier(.35,.75,.35,1)' : 'none'; p.el.style.transform = `translateY(${(-idx * dh * sc).toFixed(2)}px)`; };
      if (prev == null) setY(d + 1, false);
      else if (d === 0 && prev === 9) { setY(11, true); later(() => { if (stage && stage.drums[i] === 0) setY(1, false); }, 340); }
      else setY(d + 1, Math.abs(d - prev) === 1 || (d === 9 && prev === 0) ? true : false);
      stage.drums[i] = d;
    }
  }
  // while music plays the drums move on the one clock, so that they never ask the screen for pictures of their own
  function rollDrums(now) {
    for (let i = 0; i < 5; i++) {
      const p = stage.parts['drum' + i], m = p && p.roll;
      if (!m) continue;
      const u = Math.min(1, (now - m.t) / 300), k = 1 - (1 - u) ** 3 * (1 + .6 * u);
      if (u >= 1) p.roll = null;
      p.el.style.transform = `translateY(${(-(m.a + (m.b - m.a) * k) * m.dh * stage.sc).toFixed(2)}px)`;
    }
  }
  /* long titles scroll: pause, glide to the end, pause, glide back (the browser runs it) */
  function updateMarquee() {
    if (!stage) return;
    for (const n of MARQUEES) marqueeOf(stage.parts[n]);
  }
  // while a long line stands still it is shortened, and it is whole while it moves: never cut through a letter
  function stand(p, on) { if (!p.l.cut || !!p.cut === on) return; p.cut = on; p.el.innerHTML = on ? p.l.cut : p.l.svg; }
  function marqueeOf(p) {
    if (!p || !p.l.marquee || p.tilt) return;
    const m = p.l.marquee, key = (p.svg || p.el.textContent) + '|' + m.viewW + '|' + stage.sc + '|' + S.scroll;      // the drawing itself: a dot-matrix line has no text in it
    if (p.mq === key) return;
    if (p.cut) stand(p, false);      // measured whole
    if (p.anim) { p.anim.cancel(); p.anim = null; }
    p.el.style.transform = p.el.style.willChange = '';
    // measure the line as it is drawn (fonts, capitals, letter spacing all included) against the window it shows through
    let tl = Infinity, tr = -Infinity;
    for (const t of p.el.querySelectorAll('text, use')) {
      if (t.closest('[filter]')) continue;
      const r = t.getBoundingClientRect();
      if (r.width) { tl = Math.min(tl, r.left); tr = Math.max(tr, r.right); }
    }
    const wr = p.wrap.getBoundingClientRect();
    if (!isFinite(tl) || !wr.width) return;           // not drawn yet: try again on the next refresh
    p.mq = key;
    const sc = stage.sc, pad = 4 * sc, cutL = wr.left - tl, cutR = tr - wr.right;
    if (cutL <= .5 && cutR <= .5) return;           // it fits
    if (RM || S.scroll === 'off') {                // not scrolling: show the start of the line
      if (p.l.cut) { stand(p, true); return; }
      if (cutL > .5 && !m.rtl) p.el.style.transform = `translateX(${cutL.toFixed(1)}px)`;
      return;
    }
    // left to right: start with the beginning in view, travel until the end is in view; right to left the other way
    const a = m.rtl ? -Math.max(0, cutR) : Math.max(0, cutL), b = m.rtl ? Math.max(0, cutL) + pad : -(Math.max(0, cutR) + pad);
    const over = Math.abs(b - a) / sc;
    const scroll = over / ({ slow: 12, normal: 22, fast: 40 }[S.scroll] || 22), back = over / 90, hold = 2.2, hold2 = 1.4, T = hold + scroll + hold2 + back;
    p.run = { a, b, hold, scroll, back, T }; p.shown = null; p.el.style.willChange = 'transform'; p.anim = clockwork(0); p.anim.play(); scrollAll(); kick();
  }
  function updateDial() {
    if (!stage) return;
    const p = stage.parts.dialStrip; if (!p) return;
    if (p.l.digital) dialDot(); else p.el.style.transform = `translateX(${(-ST.x * dialK() * stage.sc).toFixed(2)}px)`;
    const fly = ['flySkirt', 'flyPointer'].map((n) => stage.parts[n]);
    const ang = 20 + ST.x / RPE.STATION * 120;
    fly.forEach((f) => {
      if (f) {
        f.el.style.transition = 'none';
        f.el.style.transformOrigin = `${f.l.origin[0] * stage.sc}px ${f.l.origin[1] * stage.sc}px`;
        f.el.style.transform = `rotate(${ang.toFixed(2)}deg)`;
      }
    });
  }

  // a fluorescent dial has no moving parts: the bright dot in its row goes from dot to dot, at most twelve times a second
  function dialDot() {
    const d = stage.parts.dialDot;
    if (!d) return;
    const [n, w, step] = d.l.steps, at = Math.round((n - 1) / 2 + (ST.x / RPE.STATION - nearest()) * step / w), now = performance.now();
    if (at === d.at) return;
    if (now - (d.t || 0) < 82) { cancel(d.late); d.late = later(() => { if (stage && stage.parts.dialDot === d) dialDot(); }, 90); return; }
    d.at = at; d.t = now; d.el.style.transform = `translateX(${(at * w * stage.sc).toFixed(2)}px)`;
  }

  /* one frame loop, run only while something needs it */
  let rafOn = false, lastFrame = 0, fps = 0, frames = 0, fpsT = 0;
  const metered = () => S.form === 'M' || S.form === 'L' || !!(stage && (stage.parts.needle0 || stage.parts.bars));      // is there a meter to move (some of the small ones have one too)
  function wantFrames() {
    return !!stage && visible && (metered() && (performance.now() - VIS.powerOn < 1600 || view('playing') || !!(VIS.df && VIS.df.some((v) => v > .008)) || !!(VIS.dl && VIS.dl.some((v) => v > -36)) || !!(VIS.pk && stage.parts.bars && VIS.pk.some((v) => v > -36))) || ST.mode !== 'rest' || !!ui.wind || datBusy() || turning());
  }
  /* the frame loop runs in the window the player is shown in. If the player moves to the floating window, or the window
     it was running in stops giving frames (hidden behind other windows), a new loop starts in the right one */
  let loopWin = null, loopId = 0, lastTick = 0;
  function kick() {
    if (!wantFrames()) return;
    const w = doc.defaultView || window;
    if (rafOn && loopWin === w && performance.now() - lastTick < 500) return;
    rafOn = true; loopWin = w; const id = ++loopId; lastTick = performance.now();
    let shown = -1e9;      // the screen's own time of the last frame drawn: free of the jitter in when the code gets to run, so no refresh is wasted waiting for the next
    const tick = (ts) => {
      if (id !== loopId) return;
      // one clock for everything: a floating window's own frame times count from when it opened, not from Spotify's start
      const now = performance.now(); lastTick = now;
      if (!wantFrames()) { rafOn = false; return; }
      if (!(ts - shown < 28)) { shown = ts;          // 30 frames a second is plenty for needles
        const dt = Math.min(0.1, Math.max(0, now - lastFrame) / 1000); lastFrame = now; frames++;
        if (now - fpsT > 1000) { fps = frames; frames = 0; fpsT = now; }
        safe('meters', () => frameMeters(now, dt));
        // the Technix: its reels turn slowly on the left, its display lives on the right. Drawn in turns, 15 times a second each, the
        // screen never has to be made anew all the way across for them
        const even = S.model === 'dat' && frames % 2 === 0 && !ui.wind && !datSearch();
        safe('turning', () => { if (!even) turnAll(); scrollAll(); rollDrums(now); if (stage.d3door && !even) drawHubs(stage); });
        safe('dat', () => frameDat(now, dt, even));
        safe('dial', () => frameDial(now, dt));
        safe('wind', () => frameWind(now, dt));
        if (now - (FW.wow || 0) > 150) { FW.wow = now; safe('wow', wowTick); }
        if (now - lastPoll > 700 && now - (FW.backup || 0) > 300) { FW.backup = now; safe('reading', () => refresh(false)); }   // a second engine for the reading
      }
      // 30 frames a second is all the needles need. Ask for the next one just after the screen's second refresh from now: asked earlier, the
      // browser hands out the refresh in between, which would be drawn for nothing
      const lag = lastFrame - ts, wait = 33.5 - (lag > 0 && lag < 30 ? lag : 0) - (performance.now() - lastFrame);
      if (wait > 4) w.setTimeout(() => { if (id === loopId) w.requestAnimationFrame(tick); }, wait); else w.requestAnimationFrame(tick);
    };
    w.requestAnimationFrame(tick);
  }
  /* the meters, as the real ones move:
     - a VU needle is a small mass on a spring, damped: it reaches 99 % of a step in about 300 ms and overshoots by
       about 1 % (the VU standard). It is a voltmeter, so the spring pulls in volts, not in decibels: it drops fast from a
       loud note and lingers near the pin, and it rests against its stop pin, a little left of -20;
     - the fluorescent bar meter is electronic: it rises at once, falls back at about 24 dB a second, holds each peak for
       1.2 s, and each segment's phosphor fades out over a few tens of milliseconds instead of switching off */
  const VU_W = 2 * Math.PI * 2.05, VU_Z = .82;
  function frameMeters(now, dt) {
    if (!stage || !metered()) return;
    const tg = meterTargets(now);
    const bars = stage.parts.bars, ptr = stage.parts.levelPointer;
    // the tape is read only while the door is shut and the heads are on it (Lohr's record: while the needle is down)
    const live0 = view('playing') && !ui.cue && !(ui.seek && stage.parts.arm) && !(S.form === 'M' && ui.doorOpen) && now > (VIS.hold || 0) || now - VIS.powerOn < 520;
    VIS.v = VIS.v || [0, 0]; VIS.df = VIS.df || [0, 0]; VIS.pk = VIS.pk || [-40, -40]; VIS.pkT = VIS.pkT || [0, 0]; VIS.dl = VIS.dl || [-40, -40];
    for (let i = 0; i < 2; i++) {
      // the needle: integrate in small steps so a slow frame does not make it jump
      let x = VIS.df[i], v = VIS.v[i];
      const goal = live0 ? RPE.vuFrac(tg[i]) : 0, n = Math.max(1, Math.ceil(dt / .004)), h = dt / n;
      for (let k = 0; k < n; k++) {
        const a = VU_W * VU_W * (goal - x) - 2 * VU_Z * VU_W * v;
        v += a * h;
        x += v * h;
        if (x < 0) { x = 0; v = Math.abs(v) * .25; }
        if (x > 1.04) { x = 1.04; v = -Math.abs(v) * .3; }
      }
      VIS.df[i] = x; VIS.v[i] = v; VIS.lv[i] = x > .004 ? 20 * Math.log10(x) + 3 : -45;
      // the bar meter's own reading: instant rise, steady fall
      const tb = live0 ? tg[i] : -40;      // silence lights nothing
      VIS.dl[i] = tb > VIS.dl[i] ? tb : Math.max(tb, VIS.dl[i] - 24 * dt);
      if (VIS.dl[i] >= VIS.pk[i]) { VIS.pk[i] = VIS.dl[i]; VIS.pkT[i] = now; } else if (now - VIS.pkT[i] > 1200) VIS.pk[i] -= dt * 14;
    }
    // Vectonic's deck: its display is electronic and is renewed on every second frame, between two turns of the reels on the other side
    if (bars) {
      bars.dt = (bars.dt || 0) + dt;
      if (frames % 2 === 0 || bars.dt > .09 || !stage.parts.reelLHub || !view('playing') || now - VIS.powerOn < 900) { drawBars(bars, bars.dt); bars.dt = 0; }
    }
    // an analyser's display is renewed 15 times a second, between the reels' own turns
    const sp = stage.parts.spec; if (sp) { sp.dt = (sp.dt || 0) + dt; if (frames % 2 === 0 || sp.dt > .09) { drawSpec(sp, now, sp.dt); sp.dt = 0; } }
    // (beside Lohr's turning record, a whole player's width away, on every second frame, and then one refresh of the screen after the record:
    // whatever changes in the same frame has everything between it drawn anew too)
    if (ptr && ptr.l.pointer && !(stage.parts.record && frames % 2 && view('playing'))) {      // from the meter's own stop at the left to +3
      const f = clamp(Math.max(VIS.df[0], VIS.df[1]), 0, 1.02), x = (f * ptr.l.pointer.span * stage.sc).toFixed(1);
      if (ptr.x !== x) {
        ptr.x = x;
        const put = () => { ptr.el.style.transform = `translateX(${x}px)`; };
        if (stage.parts.record && view('playing')) (doc.defaultView || window).requestAnimationFrame(put); else put();
      }
    }
    for (let i = 0; i < 2; i++) {
      const p = stage.parts['needle' + i]; if (!p) continue;
      const ang = RPE.vuTurn(VIS.df[i]);
      if (p.ang == null || Math.abs(p.ang - ang) > 0.08) {
        p.ang = ang;
        if (!p.orig) { p.el.style.transformOrigin = `${p.l.origin[0] * stage.sc}px ${p.l.origin[1] * stage.sc}px`; p.orig = 1; }
        p.el.style.transform = `rotate(${ang.toFixed(2)}deg)`;
      }
    }
  }
  // a lit segment and the light it throws on the glass round it: drawn once, softly, then stamped (cheaper than a live blur,
  // and it has no edges)
  const GLOWS = new Map();
  function segSprite(c, w, h, rad) {
    const key = [c, w.toFixed(1), h.toFixed(1), rad.toFixed(1)].join('|'); let q = GLOWS.get(key); if (q) return q;
    const pad = Math.ceil(rad * 2.4), cv = doc.createElement('canvas'); cv.width = Math.ceil(w) + 2 * pad; cv.height = Math.ceil(h) + 2 * pad;
    const g = cv.getContext('2d'), hot = c.map((v) => Math.round(v + (255 - v) * .36));
    g.shadowColor = `rgba(${c},.5)`; g.shadowBlur = rad * 2; g.fillStyle = `rgb(${c})`; g.fillRect(pad, pad, w, h);
    g.shadowColor = `rgba(${c},.75)`; g.shadowBlur = rad * .7; g.fillRect(pad, pad, w, h);
    g.shadowBlur = 0; g.fillStyle = `rgb(${hot})`; g.fillRect(pad, pad, w, h);
    q = { cv, pad }; if (GLOWS.size > 24) GLOWS.clear(); GLOWS.set(key, q); return q;
  }
  // the bar meter drawn segment by segment on its own canvas; the unlit segments are part of the panel underneath
  const BAR_N = 30;
  const barSeg = (db, N) => Math.max(0, Math.min(N, Math.round((db + 33) / 39 * N)));
  function drawBars(p, dt) {
    const l = p.l, N = l.segs || BAR_N, BAR_HOT = Math.round(N * 5 / 6), sc = stage.sc, dpr = stage.dpr;
    if (!p.cv) {
      p.cv = doc.createElement('canvas'); p.cv.width = Math.round(l.w * sc * dpr); p.cv.height = Math.round(l.h * sc * dpr);
      Object.assign(p.cv.style, { position: 'absolute', left: '0', top: '0', width: l.w * sc + 'px', height: l.h * sc + 'px' });
      p.el.replaceWith(p.cv); p.el = p.cv; p.lum = [new Float32Array(BAR_N), new Float32Array(BAR_N)];
    }
    const g = p.cv.getContext('2d'), k = sc * dpr, sw = l.w / N, Lc = Array.isArray(l.bars) ? l.bars : [94, 238, 208], HOT = [255, 128, 64];
    const fade = Math.exp(-dt / .035);      // the phosphor's afterglow
    g.clearRect(0, 0, p.cv.width, p.cv.height);
    for (let r = 0; r < 2; r++) {
      const on = barSeg(VIS.dl[r], N), pk = barSeg(VIS.pk[r], N), lum = p.lum[r];
      for (let i = 0; i < N; i++) {
        const want = i < on || (i === pk - 1 && pk > on) ? 1 : 0;
        lum[i] = want ? 1 : lum[i] * fade;
        if (lum[i] < .02) continue;
        const c = i >= BAR_HOT ? HOT : Lc, a = lum[i];
        const x = i * sw * k, y = r * l.h * 11 / 17 * k, w = (sw - 1.3) * k, h = l.h * 6 / 17 * k;
        const q = segSprite(c, w, h, 2.2 * k); g.globalAlpha = a; g.drawImage(q.cv, x - q.pad, y - q.pad);
      }
    }
    g.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------ Technix: the tape transport behind the glass
     PLAY sets off the sequence a real DAT deck runs: the loading motor pulls the tape out of the cassette and wraps it round
     the head drum (1.4 s), the drum runs up to speed (1.2 s), then the reels turn and the music shows. On pause the drum
     keeps spinning for a while, as real decks did, then runs down and the tape is wound back; Stop and Eject do that at once */
  // the small Technix shows only its cassette's mouth: there the posts draw the tape out of sight when it plays, in half a second, and let it back.
  // A few steps of its own, so nothing has to run beside the clock
  const MOUTH = { v: 0, t: null };
  function mouthGo() {
    const p = stage && S.model === 'dat' && stage.parts.mouthTape, goal = view('playing') ? 1 : 0; if (MOUTH.t || !p || MOUTH.v === goal) return;
    const step = () => {
      MOUTH.t = null; const q = stage && stage.parts.mouthTape; if (!q) return; const to = view('playing') ? 1 : 0, d = calm() ? 1 : .07;
      MOUTH.v = to > MOUTH.v ? Math.min(1, MOUTH.v + d) : Math.max(0, MOUTH.v - d);
      const [y, k, d3] = q.l.mouth, s = `<g transform="translate(0 ${y}) scale(${k})">${RPE.datMouth(easeIO(MOUTH.v), d3)}</g>`;
      q.el.innerHTML = s;
      q.svg = s;
      if (MOUTH.v !== to) MOUTH.t = setTimeout(() => safe('mouth', step), 34);
    }; step();
  }
  const datOn = () => !!stage && S.model === 'dat' && S.form === 'M' && stage.D.form === 'M' && !!stage.parts.datMech;
  function datGoal() {
    const playing = view('playing') && !ui.doorOpen, stopped = !view('playing') && posNow() < 800;
    return { playing, hold: !playing && !ui.doorOpen && !stopped && performance.now() - DATS.idleAt < 8000 };
  }
  // searching at speed for the next or last start mark (a click on FF or REW), or winding while the key is held
  const datSearch = () => !!ui.wind || performance.now() < DATS.searchUntil;
  function datBusy() {
    if (!datOn()) return false;
    const g = datGoal();
    return performance.now() - VIS.powerOn < 1000 || DATS.spin > 0 || DATS.pin > 0 || (g.playing ? DATS.load < 1 : DATS.load > 0) || datSearch();
  }
  /* The transport, in the order a real DAT deck runs it:
     PLAY   the drum spins up first (the heads ride on air, so the tape must never meet a still drum); as it comes up to
            speed the posts pull the tape out and wrap it 90 degrees round the drum; then the pinch roller, which came
            out with them, presses the tape onto the capstan, and the tape moves.
     PAUSE  the roller lifts at once and the tape stops, still wrapped; the drum keeps spinning (8 s), ready to go on.
     STOP   (and EJECT, and a pause left too long) the roller lifts, the tape is unwrapped and wound back into the
            cassette while the drum still turns, and only then does the drum coast down. EJECT then brings the cassette out.
     FF/REW the roller lifts and the tape runs past the spinning heads at speed while they read the start marks; then
            the roller presses again. Held down, it winds until the key is let go. */
  // the motor turns with the tape, faster and either way while it winds; the pictures of its thirty positions are kept, so a turn costs next to nothing
  const MOT = { v: 0, a: 0 };
  // (it stands beside the reels and moves in their turns: moving in the display's turns too, it had the whole width drawn anew in every one of them)
  function turnMotor(m, dt, search, even) {
    if (!m || stage.busy) return;
    MOT.dt = (MOT.dt || 0) + dt; if (even) return; dt = Math.min(.1, MOT.dt); MOT.dt = 0;
    const to = calm() ? 0 : search ? 720 * ((ui.wind ? ui.wind.dir : DATS.sdir) || 1) : 180 * DATS.pin; MOT.v += (to - MOT.v) * Math.min(1, dt / .18); if (!to && Math.abs(MOT.v) < 6) MOT.v = 0;
    MOT.a = (MOT.a + MOT.v * dt + 360) % 60; const L = stage.look, n = Math.round(MOT.a / 2) % 30; if (n === m.at3) return; m.at3 = n;
    const k = m.mk || (m.mk = {}), pic = k[n] || (k[n] = D3.gears(lampsOf(L), L.sc * L.dpr, [m.l.x, m.l.y, m.l.w, m.l.h], n, 'motor')); m.el.getContext('2d').drawImage(pic, 0, 0);
  }
  function frameDat(now, dt, even) {
    if (!datOn()) return;
    const p = stage.parts, g = datGoal(), heard = now - (SFX.pressAt || 0) < 1500, search = datSearch();
    if (view('playing') || ui.doorOpen) DATS.idleAt = now;
    if (calm()) { const on = g.playing || g.hold; DATS.load = DATS.spin = on ? 1 : 0; DATS.pin = g.playing && !search ? 1 : 0; }
    else if (g.playing) {
      if (DATS.spin < 1) { if (DATS.spin === 0 && heard) sound('dat', 'datSpinUp'); DATS.spin = Math.min(1, DATS.spin + dt / 1.2); }
      if (DATS.spin > .55 && DATS.load < 1 && now >= (DATS.seatAt || 0)) {
        if (DATS.load === 0 && heard) sound('dat', 'datLoad');
        DATS.load = Math.min(1, DATS.load + dt / 1.4);
        if (DATS.load === 1 && heard) sound('dat', 'datSeat');
      }
      if (DATS.load >= 1 && DATS.spin >= 1 && !search) { if (DATS.pin === 0 && heard) sound('dat', 'datPinch'); DATS.pin = Math.min(1, DATS.pin + dt / .22); }
      else { if (DATS.pin === 1 && heard) sound('dat', 'datUnpinch'); DATS.pin = Math.max(0, DATS.pin - dt / .12); }
    } else {
      if (DATS.pin === 1 && heard) sound('dat', 'datUnpinch');
      DATS.pin = Math.max(0, DATS.pin - dt / .12);
      if (!g.hold && DATS.pin === 0) {
        const fast = ui.doorOpen ? 2.4 : 1;
        if (DATS.load > 0) { if (DATS.load === 1 && heard) sound('dat', 'datLoad'); DATS.load = Math.max(0, DATS.load - fast * dt / 1.4); }
        else if (DATS.spin > 0) { if (DATS.spin === 1 && heard) sound('dat', 'datSpinDown'); DATS.spin = Math.max(0, DATS.spin - fast * dt / 1.5); }
      }
    }
    // the tape, the posts and the roller
    const ld = easeIO(DATS.load),
      prog = live.durMs ? Math.round(clamp(posNow() / live.durMs, 0, 1) * 100) / 100 : 0,
      key = (Math.round(ld * 400) * 100 + Math.round(DATS.pin * 40)) * 1000 + prog * 100;
    if (p.datMech && key !== DATS.lastLoad) { DATS.lastLoad = key; const svg = RPE.datMech(ld, DATS.pin, prog, !!p.post0); p.datMech.el.innerHTML = svg; p.datMech.svg = svg;
      if (p.post0) { const at = RPE.datPlaces(ld, DATS.pin); for (const n in at) { const q = p[n]; if (q) { q.l.at = at[n]; placePart(q, q.l); } }
        const g = p.gears, n = RPE.datGear(ld); if (g && g.gt !== n && !stage.busy) { g.l.turn = n; paint3d(stage, g, g.l); } } }
    turnMotor(p.motor, dt, search, even);
    // the supply reel pays out the tape the posts pull from the cassette, and takes it back as they return
    const len = RPE.datTapeLen(ld), hub = p.reelLHub;
    if (DATS.len >= 0 && len !== DATS.len && hub && hub.anim) {
      const r = RPE.packRadii(live.durMs ? clamp(posNow() / live.durMs, 0, 1) : 0)[0] * RPE.DAT.DK, turn = ((len - DATS.len) / RPE.DG.casK) / (2 * Math.PI * r);
      try { hub.anim.currentTime = ((hub.anim.currentTime || 0) + turn * 1000 + 1e6) % 1000; } catch (e) { }
    }
    DATS.len = len;
    // The real drum runs at 2000 rpm (12 000 degrees a second), turning clockwise seen from above, the same way the tape
    // runs over it. The motor eases in (speed grows with the cube of the run-up), so the two heads are seen to set off
    // and speed up; once a head moves more than about 12 degrees a frame the eye can no longer follow it, and above
    // ~42 (well before the 90 at which two heads half a turn apart would seem to stand still or turn back) it is gone,
    // leaving only the soft band it draws. Coasting down, the same in reverse. Visibility is judged at a steady 30
    // frames a second, so a late frame cannot make the heads flicker.
    const w = 12000 * DATS.spin * DATS.spin * DATS.spin, vis = Math.max(0, Math.min(1, (42 - w / 30) / 30));
    DATS.ang = (DATS.ang + w * dt) % 360;
    const hd = p.drumHeads, bl = p.drumBlur;
    if (hd) { if (!hd.orig) { hd.el.style.transformOrigin = `${hd.l.origin[0] * stage.sc}px ${hd.l.origin[1] * stage.sc}px`; hd.orig = 1; }
      if (vis > 0) hd.el.style.transform = `rotate(${DATS.ang.toFixed(1)}deg)`;
      const o = vis.toFixed(2); if (hd.el.style.opacity !== o) hd.el.style.opacity = o; }
    if (bl) { const o = (1 - vis).toFixed(2); if (bl.el.style.opacity !== o) bl.el.style.opacity = o; }
    // switched on: every segment lights for a moment
    const t = p.datTest && p.datTest.el.querySelector('[data-test]');
    // (hidden outright: unseen, it would still be laid over the screen in every frame)
    if (t) {
      const on = !calm() && now - VIS.powerOn < 900;
      if (t.on3 !== on) { t.on3 = on; t.setAttribute('opacity', on ? '1' : '0'); p.datTest.el.style.display = on ? '' : 'none'; }
    }
    // the lamps and words that follow the transport (LOAD, LOADING), and the reels, change only at the steps between
    const cat = DATS.load <= 0 ? 0 : DATS.load < 1 ? 1 : DATS.pin < 1 ? 2 : 3;
    if (cat !== DATS.cat || search !== !!DATS.wasSearch) { DATS.cat = cat; DATS.wasSearch = search; sync(); updateReels(); }
  }
  // the spectrum analyser: twenty bands from the music's level, its loudness in each pitch and its brightness
  const SPN = 20, SPS = 10, SPEC = { v: new Float32Array(SPN).fill(-40), pk: new Float32Array(SPN).fill(-40), pkT: new Float32Array(SPN), n: new Float32Array(SPN) };
  function specTargets(now) {
    const on = view('playing') && (!datOn() || DATS.pin >= 1), out = new Float32Array(SPN).fill(-40);
    if (!on) return out;
    const base = (VIS.dl[0] + VIS.dl[1]) / 2, t = posNow() / 1000;
    let pit = null, tim = null;
    if (VIS.analysis) { const sg = segAt(t); pit = sg.pitches; tim = sg.timbre; }
    for (let i = 0; i < SPN; i++) {
      const f = i / (SPN - 1), tilt = 1 - 14 * Math.pow(f, 1.2);       // music has most of its energy low down
      const vary = pit ? (pit[(i * 5 + 2) % 12] - .45) * 9 + (tim ? (tim[1] || 0) * .035 * (f - .4) : 0) : 4.5 * Math.sin(now / (150 + i * 31) + i * 1.9) + 2.5 * Math.sin(now / (61 + i * 7));
      SPEC.n[i] += (Math.random() - .5) * 2.4 - SPEC.n[i] * .3;            // a little flicker of its own, band by band
      out[i] = base - 4 + tilt + vary + SPEC.n[i];
    }
    return out;
  }
  function drawSpec(p, now, dt) {
    const l = p.l, sc = stage.sc, dpr = stage.dpr, C = l.spec && l.spec.L ? l.spec : { L: [190, 226, 255], hi: [242, 251, 255], pk: [255, 176, 84] }, L = C.L;
    if (!p.cv) {
      p.cv = doc.createElement('canvas'); p.cv.width = Math.round(l.w * sc * dpr); p.cv.height = Math.round(l.h * sc * dpr);
      Object.assign(p.cv.style, { position: 'absolute', left: '0', top: '0', width: l.w * sc + 'px', height: l.h * sc + 'px' });
      p.el.replaceWith(p.cv); p.el = p.cv; p.lum = new Float32Array(SPN * SPS);
    }
    const tg = specTargets(now), fade = Math.exp(-dt / .04), k = sc * dpr, pw = l.w / SPN, sh = l.h / SPS, g = p.cv.getContext('2d');
    g.clearRect(0, 0, p.cv.width, p.cv.height);
    const seg = (db) => Math.max(0, Math.min(SPS, Math.round((db + 30) / 33 * SPS)));
    for (let i = 0; i < SPN; i++) {
      SPEC.v[i] = tg[i] > SPEC.v[i] ? tg[i] : Math.max(tg[i], SPEC.v[i] - 30 * dt);      // rises at once, falls back steadily
      if (SPEC.v[i] >= SPEC.pk[i]) { SPEC.pk[i] = SPEC.v[i]; SPEC.pkT[i] = now; } else if (now - SPEC.pkT[i] > 900) SPEC.pk[i] -= 20 * dt;      // the peak dot holds, then drops
      const on = seg(SPEC.v[i]), pk = seg(SPEC.pk[i]);
      for (let j = 0; j < SPS; j++) {
        const q = i * SPS + j, want = j < on || (j === pk - 1 && pk > on && pk > 1);
        p.lum[q] = want ? 1 : p.lum[q] * fade;
        const a = p.lum[q]; if (a < .03) continue;
        const c = j >= 8 ? C.pk : j >= 6 ? C.hi : L, x = (i * pw + Math.min(1.5, pw * .15)) * k, y = (l.h - (j + 1) * sh + .4) * k, w = (pw - Math.min(3, pw * .3)) * k, h = (sh - .8) * k;
        const s0 = segSprite(c, w, h, 1.1 * k); g.globalAlpha = a; g.drawImage(s0.cv, x - s0.pad, y - s0.pad);
      }
    }
    g.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------ the Tuner: drag, fling, settle, play */
  function frameDial(now, dt) {
    if (S.form !== 'L' || ST.mode === 'rest') return;
    const max = Math.max(0, (stations().length - 1) * RPE.STATION);
    if (ST.mode === 'fling') {
      ST.x += ST.v * dt; ST.v *= Math.exp(-dt * 5);
      if (ST.x < 0 || ST.x > max) { ST.x = clamp(ST.x, 0, max); ST.v = 0; }
      if (Math.abs(ST.v) < 60) { ST.mode = 'settle'; ST.target = nearest() * RPE.STATION; }
    }
    if (ST.mode === 'settle') {
      const d = ST.target - ST.x; ST.x += d * (1 - Math.exp(-dt / 0.09));
      if (Math.abs(d) < 0.3) { ST.x = ST.target; ST.mode = 'rest'; ST.settleAt = now; scheduleTune(); }
    }
    const n = nearest(); if (n !== ST.lastNearest) { ST.lastNearest = n; sync(); sound('dial'); }
    updateDial();
  }
  let tuneTimer = null;
  function scheduleTune() {
    cancel(tuneTimer);
    { const s = stations()[nearest()]; if (ST.pending) cancel(ST.pending.t); ST.pending = s && nearest() !== tunedIndex() ? { uri: s.uri } : null; if (ST.pending) sync(); }
    tuneTimer = later(() => safe('tune', () => {
      const s = stations()[nearest()]; if (!s || ST.mode !== 'rest') return;
      if (s.uri === live.ctx || (S.source === 2 && s.uri === live.track.uri)) return;
      if (S.source === 3 && ST.radioSeed === s.uri && ST.radioCtx === live.ctx) return;
      ST.lastPlayed = s.uri; const q = ST.pending;
      (s.radio ? startRadio(s.uri).then((u) => {
        if (u) { ST.radioSeed = s.uri; later(() => { ST.radioCtx = sp.contextUri(); refresh(true); }, 1200); }
        return !!u;
      }) : sp.playUri(s.uri)).then((ok) => {
        if (!ok && S.source === 3) {
          caps.radio = false;
          S.source = 0;
          save();
          sp.notify('Retro Player: this Spotify does not offer radio here, so the Radio position is taken off');
          ST.mode = 'rest';
          ensureStations().then(() => buildAndSwap(false));
          return;
        }
        if (!ok) { sp.notify('Retro Player: Spotify did not start ' + s.name); if (q) tuneGiveUp(q); return; }
        if (q) q.t = later(() => safe('tune', () => tuneGiveUp(q)), 4000);
      });
    }), 700);
  }
  function glideTo(i) { ST.mode = 'settle'; ST.target = clamp(i, 0, Math.max(0, stations().length - 1)) * RPE.STATION; kick(); }
  async function ensureStations(force) {
    if (S.form !== 'L') return;
    if (!sourceOk(S.source)) S.source = 0;
    await loadStations(S.source, force);
    if (ST.mode === 'rest') {
      const h = pendingIndex(), i = h >= 0 ? h : tunedIndex();      /* a station just tuned holds, also when the player is changed before Spotify confirms */
      ST.x = (i >= 0 ? i : nearest()) * RPE.STATION;
    }
    sync(); updateDial();
  }

  /* ------------------------------------------------------------------ holding rewind / fast-forward winds the tape */
  function frameWind(now, dt) {
    if (!ui.wind) return;
    const w = ui.wind; w.pos = clamp(w.pos + w.dir * 12 * dt * 1000, 0, Math.max(0, live.durMs - 500));
    if (now - (w.lastSync || 0) > 250) { w.lastSync = now; sync(); updateDrums(); updateReels(); }
  }

  /* ------------------------------------------------------------------ actions: the key moves at once, Spotify's answer wins */
  function act(a, ev) {
    const [k, v] = a.split(':');
    switch (k) {
      case 'key': return keyAct(v);
      case 'form': return setLook({ form: v });
      case 'drawer': return toggleDrawer();
      case 'counter': S.counterLeft = !S.counterLeft; save(); if (S.drawer && stage && !ui.library) fillDrawer(); return refresh(true);
      case 'opt': {
        const [, what, val] = a.split(':');
        if (what === 'scroll') { S.scroll = val; if (stage) for (const n of MARQUEES) { const q = stage.parts[n]; if (q) q.mq = null; } updateMarquee(); }
        else if (what === 'display') { S.lyrics = val === 'lyrics'; if (S.lyrics) loadLyrics(live.track.uri); refresh(true); }
        else if (what === 'counter') { S.counterLeft = val === 'left'; refresh(true); }
        else if (what === 'sound') { S.soundVol = +val; S.sound = S.soundVol > 0; }
        else if (what === 'motion') { S.motion = val; if (root) root.classList.toggle('calm', calm()); }
        else if (what === 'tape') { S.tape = val; refresh(true); }
        else if (what === 'tapepick') { const L = tapeList(); let i = L.indexOf(tapeNow()); i = (i + +val + L.length) % L.length; S.tapePick[S.model] = L[i]; S.tape = 'pick'; refresh(true); }
        else if (what === 'screen') { S.screen = val; save(); setLook({}); }
        else if (what === 'condition') { S.condition = val; save(); setLook({}); }
        else if (what === 'd3') {
          S.d3 = val === 'on';
          if (!S.d3) later(() => { if (!S.d3 && D3) { D3.drop(); PICS.clear(); picsB = 0; AHEAD.clear(); } }, 3000);
          ui.fadeNext = true;
          save();
          setLook({});
        }
        else if (what === 'legs') { S.legs = val === 'on'; save(); setLook({}, true); }      // the window grows or shrinks by the feet      // wear is its own layer: the player is rebuilt
        save(); sound('small');
        if (stage && S.drawer) fillDrawer();
        return;
      }
      case 'lamp': { const val = a.split(':')[2]; if (!LAMP[v] || !(val in LAMP[v])) return; S.lamp[v] = val; save(); sound('small'); relight(); if (stage && S.drawer) fillDrawer(); return; }
      case 'tab': ui.drTab = v; if (stage && S.drawer) fillDrawer(); return;
      case 'switch': { const pv = a.split(':')[2]; return switchAct(v, ev, pv != null ? +pv : null); }      // a latching button names its position
      case 'model': if (!MODELS[v] || v === S.model) { closeShowroom(); return; } return setLook({ model: v }, true);
      case 'look': { const [, md, i] = a.split(':'); if (!MODELS[md]) return; if (md === S.model && +i === (S.cw[md] || 0)) { closeShowroom(); return; } return setLook({ model: md, cw: +i }, true); }
      case 'showroom': return S.form === 'M' || S.form === 'L' ? toggleShowroom() : toggleDrawer();
      case 'cw': { const n = v === 'next' ? ((S.cw[S.model] || 0) + 1) % RPE.CW[S.model].length : +v; if (n === (S.cw[S.model] || 0)) return; sound('small'); return setLook({ cw: n }, true); }
      case 'player': { const n = MODEL_ORDER[(MODEL_ORDER.indexOf(S.model) + 1) % MODEL_ORDER.length]; sound('small'); return setLook({ model: n }, true); }
      case 'vol': {
        const nv = clamp(view('vol') + (v === '+' ? 0.05 : -0.05), 0, 1);
        live.vol = nv;
        ui.volHoldUntil = performance.now() + 900;
        ui.volShowUntil = performance.now() + 1600;
        sp.setVolume(nv);
        later(() => refresh(true), 1650);
        return refresh(true);
      }
      case 'tape': {
        const st = stations()[+v];
        if (!st) return;
        sound('door', 'close');
        ui.library = false;
        doorAnim(false);
        if (S.drawer) toggleDrawer();
        startMusic(() => sp.playUri(st.uri));
        return;
      }
      case 'size': {
        const i = SIZES.indexOf(scale()), j = clamp(i + (v === '+' ? 1 : -1), 0, SIZES.length - 1);
        if (v === '+' && SIZES[j] > maxSize()) { sp.notify('Retro Player: that is the largest size this screen allows'); return; }
        if (j === i) return;
        // in the app the button stays under the pointer while the player grows or shrinks round it, so it can be pressed again and again
        const at = () => {
          const e = APP && root && root.querySelector(`[data-act="size:${v}"]`), b = e && e.getBoundingClientRect();
          return b && b.width ? [pip.screenX + b.x + b.width / 2, pip.screenY + b.y + b.height / 2] : null;
        },
          was = S.drawer && !looking ? at() : null;
        setLook({ size: SIZES[j] }).then(() => {
          const now = was && S.drawer && at();
          if (now) try {
            const dx = Math.round(was[0] - now[0]), dy = Math.round(was[1] - now[1]), f = ui.drawerFrom;
            pip.moveTo(pip.screenX + dx, pip.screenY + dy);
            if (f) ui.drawerFrom = [f[0] + dx, f[1] + dy];
            keepOnScreen();
          } catch (e) {}
        });
        return;
      }
      case 'close': return hide();
      case 'shade': if (S.form !== 'Z') { S.shadeFrom = S.form; } return setLook({ form: 'Z' });
      case 'unshade': return setLook({ form: S.shadeFrom && S.shadeFrom !== 'Z' ? S.shadeFrom : 'M' });
      case 'knob': if (v === 'source') return nextSource(); return;
      case 'source': return setSource(+v);
      case 'dial': return dialClick(ev);
      case 'info': case 'lyrics': S.lyrics = !S.lyrics; save(); if (S.lyrics) loadLyrics(live.track.uri); if (S.drawer && stage) fillDrawer(); return refresh(true);
      case 'sound': S.sound = !S.sound; save(); if (stage) fillDrawer(); sound('small'); return;
      case 'now': return nowAct();
      case 'preset': if (+v < stations().length) glideTo(+v); return;
      case 'tune': return glideTo(nearest() + (v === '+' ? 1 : -1));
      case 'radio': return radioAct();
      case 'dev': {
        const d = (DEV.list || []).find((x) => x.id === a.slice(4));
        if (!d || d.active) return;
        transferTo(d.id).then((ok) => { if (!ok) sp.notify('Retro Player: Spotify did not switch to ' + d.name); later(loadDevices, 900); });
        DEV.list.forEach((x) => (x.active = x.id === d.id));
        if (stage) fillDrawer();
        return;
      }
    }
  }
  // Technix: a skip is a search at speed for the next start mark, heard and seen as a short whirr of the reels
  function datSkip(dir) { if (!datOn() || calm() || DATS.load < 1 || ui.doorOpen) return; DATS.searchUntil = performance.now() + 700; DATS.sdir = dir; updateReels(); kick(); }
  // a cassette deck does the same: the heads back off the tape, the reels spool for a moment, the heads go in again
  function casSkip(dir) {
    if (!stage || calm() || ui.doorOpen || !view('playing')) return;
    if (stage.parts.record) {      // Lohr's record player: the arm lifts, swings to the other song's groove and comes down again
ui.cue = { dir, until: performance.now() + 700 }; sync();
      later(() => { if (ui.cue && performance.now() >= ui.cue.until - 20) { ui.cue = null; sync(); } }, 720); return;
    }
    if (!stage.parts.reelLHub || S.form === 'M' && S.model === 'dat') return;
    ui.cue = { dir, until: performance.now() + 620 }; sync(); updateReels();
    later(() => { if (ui.cue && performance.now() >= ui.cue.until - 20) { ui.cue = null; sync(); updateReels(); } }, 640);
  }
  // whatever starts the music with the door still closing: it is heard as the heads reach the tape, not before
  let startT = null;
  function startMusic(fn) {
    cancel(startT); startT = null; setOpt('playing', true, 2000);
    const w = S.form === 'M' && S.model !== 'dat' ? (VIS.hold || 0) - performance.now() : 0;
    if (w > 0) startT = later(() => { startT = null; if (view('playing')) fn(); }, w); else fn();
  }
  const stopMusic = () => { cancel(startT); startT = null; setOpt('playing', false); sp.pause(); };
  function keyAct(n) {
    const t0 = performance.now();
    if (live.locked.includes(n)) return;
    if (ui.doorOpen && S.drawer && ui.library && /^(play|pause|playpause)$/.test(n)) { toggleDrawer(); refresh(true); }      // Play pushes the door shut
    switch (n) {
      case 'play': if (!view('playing')) startMusic(() => sp.play()); break;
      case 'pause': case 'playpause': view('playing') ? stopMusic() : startMusic(() => sp.play()); break;
      case 'stop': opt.posMs = { v: 0, t0, until: t0 + 1500 }; stopMusic(); sp.seek(1); opt.posMs = { v: 0, t0, until: t0 + 1500 }; break;
      case 'rew': datSkip(-1); casSkip(-1); sp.back(); break;
      case 'ff': datSkip(1); casSkip(1); sp.next(); break;
      case 'eject': {      // Eject: the tapes you can load (your playlists) come up in the drawer
        if (S.drawer && ui.library) { toggleDrawer(); return; }      // pressed again: the door is pushed shut
        // a deck never opens on a moving tape: it stops first (the brake holds the reels, the heads drop), then the door goes
        const was = view('playing') && S.form === 'M';
        if (was) { stopMusic(); refresh(true); }
        ui.library = true; ensureStations(); loadStations(0).then(() => { if (ui.library && S.drawer && stage) fillDrawer(); });
        const go = () => { if (!ui.library) return; doorAnim(true); sound('door', 'open'); if (S.drawer) fillDrawer(); else toggleDrawer(); };
        if (was && !calm() && S.model !== 'dat') later(go, 340); else go();      // (Technix runs its own order: unwind, then the tray)
        return;
      }
      case 'heart': {
        const uri = live.track.uri; if (!uri || live.locked.includes('heart')) return;
        const b = !view('liked'); setOpt('liked', b, 4000);
        sp.setLiked(uri, b).then((ok) => { if (ok) { live.liked = b; caps.liked = true; } else { delete opt.liked; } refresh(true); });
        break;
      }
    }
    refresh(true);
    later(() => refresh(true), 160);
  }
  function switchPos(which, ev) {
    const hit = stage.D.layers.find((l) => l.act === 'switch:' + which);
    if (ev && hit && hit.swV) return clamp(2 - Math.floor(((localY(ev) - hit.swV[0]) / hit.swV[1]) * 3), 0, 2);     // an up-down toggle: top, middle, bottom
    if (!ev || !hit || !hit.sw) return null;
    return clamp(Math.floor(((localX(ev) - hit.sw[0]) / hit.sw[1]) * 3), 0, 2);
  }
  function switchAct(which, ev, posIn) {
    let pos = posIn != null ? posIn : switchPos(which, ev);
    const cur = view(which === 'shuffle' ? 'shuffle' : 'repeat');
    if (posIn == null && (pos === cur || pos == null)) pos = (cur + 1) % 3;       // a click on the slider itself, a toggle or a lit key: the next position
    if (which === 'shuffle') {
      if (live.locked.includes('shuffle')) return;
      if (pos == null) pos = (view('shuffle') + 1) % 3;
      if (pos === 2 && caps.smart === false) {
        pos = posIn == null && cur === 1 ? 0 : 1;
        if (!ui.smartNoted) { ui.smartNoted = true; sp.notify('Retro Player: Spotify does not let the player switch on smart shuffle here'); }
      }
      if (pos === cur) return;
      setOpt('shuffle', pos, 2600); let ok = sp.setShuffleMode(pos);
      if (pos === 2 && !ok) { caps.smart = false; buildAndSwap(false); pos = 1; setOpt('shuffle', 1, 2600); ok = sp.setShuffleMode(1); }
      const tok = ui.shufTok = (ui.shufTok || 0) + 1;      // a newer choice cancels this check
      if (pos === 2) later(() => {
        if (ui.shufTok !== tok) return;
        if (sp.shuffleMode() !== 2) { caps.smart = false; delete opt.shuffle; if (sp.shuffleMode() === 0) sp.setShuffleMode(1); refresh(true); } else caps.smart = true;
      }, 2200);
      else if (!ok) delete opt.shuffle;
    } else {
      if (pos === cur) return;
      setOpt('repeat', pos, 2600); if (!sp.setRepeat(pos)) delete opt.repeat;
    }
    refresh(true);
  }
  /* Eject: the door swings forward on the hinge along its bottom edge, and the cassette, which sits in the door's holder,
     tilts out with it. Each deck has its own mechanism: Ozaki's spring throws the door open against its stop, Vectonic's
     oil damper lets it down slowly with no bounce, Lohr's light plastic lid pops and settles. Closing is a push by hand */
  const DOOR_PARTS = ['casBack', 'nip', 'tapeRun', 'datLid', 'cassette', 'casTitle', 'casArtist', 'casLight', 'reelLPack', 'reelRPack', 'reelLHub', 'reelRHub'];
  const DOOR_MECH = {
    silver: { deg: 24, open: '.42s cubic-bezier(.18,1.32,.42,1)', close: '.24s cubic-bezier(.55,0,.85,.35)' },
    black84: { deg: 21, open: '1.05s cubic-bezier(.32,.06,.25,1)', close: '.34s cubic-bezier(.5,0,.8,.4)' },
    bauhaus: { deg: 27, open: '.3s cubic-bezier(.25,1.55,.45,1)', close: '.2s cubic-bezier(.55,0,.85,.35)' },
    dat: { deg: 22, open: '.8s cubic-bezier(.4,.12,.4,1)', close: '.74s cubic-bezier(.4,.12,.4,1)' },      // a motor both ways: steady, no bounce
  };
  const doorMs = () => 1000 * parseFloat((DOOR_MECH[S.model] || DOOR_MECH.silver).close);
  const trayDelay = () => (DATS.load > 0 && !calm() ? .25 + .6 * DATS.load : 0);      // Technix: how long the tape takes to be wound in before the tray moves
  function doorAnim(open, st = stage, now = false) {
    if (ui.doorOpen && !open && S.form === 'M' && !calm() && !now) VIS.hold = performance.now() + doorMs() + 150;      // the door's way, and the heads'
    ui.doorOpen = !!open;
    if (root) root.classList.toggle('door-open', !!open);
    if (!st || st.look.form !== 'M') return;
    const p = st.parts, door = p.door; if (!door) return;
    const fast = now || calm(), mech = DOOR_MECH[st.look.model] || DOOR_MECH.silver, sc = st.sc, l = door.l;
    if (st.look.model === 'dat') {
      // Technix: the tape is wound back into the cassette first, then the tray brings it forward behind the glass
      const c = p.cassette; if (!c) return;
      const cx = (c.l.x + c.l.w / 2) * sc, cy = (c.l.y + c.l.h / 2) * sc, delay = open && !fast ? trayDelay() : 0;      // the roller lifts, the tape unwraps (at speed), then the tray
      for (const n of DOOR_PARTS) {
        const q = p[n]; if (!q) continue;
        const x = parseFloat(q.wrap.style.left) || 0, y = parseFloat(q.wrap.style.top) || 0;
        q.wrap.style.transformOrigin = `${(cx - x).toFixed(1)}px ${(cy - y).toFixed(1)}px`;
        q.wrap.style.transition = fast ? 'none' : `transform ${open ? mech.open : mech.close} ${delay}s, filter ${open ? mech.open : mech.close} ${delay}s`;
        q.wrap.style.transform = open ? `translateY(${(-2.5 * sc).toFixed(1)}px) scale(1.07)` : '';
        if (n === 'cassette') q.wrap.style.filter = open ? 'brightness(1.12)' : '';
      }
      // the lid folds down over the tape as the tray leaves the posts, and is pushed up again at the end of its way back
      const lid = p.datLid, mech2 = p.datMech;
      if (lid) { lid.el.style.transition = fast ? 'none' : `${lid.l.d3 ? 'opacity' : 'transform'} .32s cubic-bezier(.4,0,.4,1) ${open ? delay + .12 : .36}s`; placePart(lid, lid.l); }
      // brought forward, the cassette hides the posts that stand in its mouth
      if (mech2) {
        mech2.el.style.transition = fast ? 'none' : `clip-path .01s linear ${open ? delay + .3 : .7}s`;
        mech2.el.style.clipPath = open ? `inset(${((RPE.DG.casY + RPE.DAT.H * RPE.DG.casK + .6 - RPE.DG.win[1]) * RPE.BAY[0] * sc).toFixed(1)}px 0 0 0)` : 'inset(0 0 0 0)';
      }
      for (const n of ['post0', 'post1', 'roller']) {
        const q = p[n];
        if (q) { q.wrap.style.transition = fast ? 'none' : `opacity .08s linear ${open ? delay + .3 : .66}s`; q.wrap.style.opacity = open ? '0' : '1'; }
      }
      if (st.d3door) drawHubs(st, true);
      if (!open && !fast) DATS.seatAt = performance.now() + 800;      // the posts wait until the tray is down and the lid is up
      kick(); return;
    }
    const hx = (l.x + l.w / 2) * sc, hy = (l.y + l.h) * sc, persp = Math.round(900 * sc);      // the hinge line, and the eye in front
    const tr = fast ? 'none' : `transform ${open ? mech.open : mech.close}`;
    const swing = (q) => {
      const x = parseFloat(q.wrap.style.left) || 0, y = parseFloat(q.wrap.style.top) || 0;
      q.wrap.style.transformOrigin = `${(hx - x).toFixed(1)}px ${(hy - y).toFixed(1)}px`;
      q.wrap.style.transition = tr;
      q.wrap.style.transform = open ? `perspective(${persp}px) rotateX(${-mech.deg}deg)` : '';
    };
    swing(door);
    for (const n of DOOR_PARTS) { const q = p[n]; if (q) swing(q); }
    // what is cut to its frame would be drawn coarsely once tilted: while the door is open the line of text stands at its start, cut by its own drawing instead
    const cut = Object.values(p).filter((q) => q.wrap.classList.contains('clip') && (q === door || DOOR_PARTS.includes(q.l.name)));
    cancel(st.tiltT);
    if (open) for (const q of cut) {
      q.tilt = true;
      if (q.anim && q.l.marquee) { q.anim.cancel(); q.anim = null; q.el.style.transform = ''; stand(q, true); }
      q.wrap.style.overflow = 'visible';
      if (q !== door) q.el.style.overflow = 'hidden';
    }
    else st.tiltT = later(() => { for (const q of cut) { q.tilt = false; q.mq = null; q.wrap.style.overflow = q.el.style.overflow = ''; marqueeOf(q); } }, fast ? 0 : 420);
    // tilted forward, the door's face turns down from the light above: a shade over all of it. (A filter would do it too, but makes the browser redraw what is tilted in coarse steps)
    const sh = st.shade; if (sh) { swing(sh); sh.wrap.style.transition = fast ? 'none' : `${tr}, opacity ${open ? mech.open : mech.close}`; sh.wrap.style.opacity = open ? '.2' : '0'; }
    if (st.d3door) {      // the heads stay in the deck, and so do the spindles: behind the door they are out of sight
      for (const n of ['reelLHub', 'reelRHub']) if (p[n]) swing(p[n]);
      for (const h of [p.heads, p.pinch]) if (h) { h.wrap.style.transition = fast ? 'none' : `opacity .08s linear ${open ? '0s' : '.26s'}`; h.wrap.style.opacity = open ? '0' : '1'; }
      drawHubs(st, true);
    }
  }
  /* NOW: put the needle on what is playing (it becomes a station if it isn't one yet) */
  async function nowAct() {
    ui.nowLit = true; refresh(true); later(() => { ui.nowLit = false; refresh(true); }, 900);
    const c = live.ctx; if (!c) return;
    for (const i of [0, 1]) {
      if (!sourceOk(i)) continue;
      const L = await loadStations(i), k = L.findIndex((s) => s.uri === c);
      if (k >= 0) { if (S.source !== i) { S.source = i; save(); sync(); } glideTo(k); return; }
    }
    const s = rawState() || {}, md = (s.context && s.context.metadata) || {};
    const name = md.context_description || md.title || (s.item && s.item.metadata && s.item.metadata.context_description) || (/album/.test(c) ? 'This album' : 'Now playing');
    if (S.source !== 0 && S.source !== 1) { S.source = 0; save(); await loadStations(0); }
    const L = ST.lists[S.source] || (ST.lists[S.source] = []);
    if (!L.length || L[0].uri !== c) { if (L.length && L[0].temp) L.shift(); L.unshift({ name, uri: c, temp: true }); ST.x += RPE.STATION; }
    sync(); glideTo(0);
  }
  /* MIX: a radio mix from what is playing (the playlist if you're in one, otherwise the song) */
  async function radioAct() {
    const seed = /^spotify:(playlist|album|artist):/.test(live.ctx) ? live.ctx : live.track.uri;
    if (!seed || ui.radioLit) return;
    ui.radioLit = true; refresh(true);
    const u = await startRadio(seed);
    ui.radioLit = false; refresh(true);
    if (!u) sp.notify('Retro Player: Spotify did not start a radio for this');
  }
  function nextSource() {
    let i = S.source;
    for (let k = 0; k < 4; k++) { i = (i + 1) % 4; if (sourceOk(i)) break; }
    return setSource(i);
  }
  async function setSource(i) {      // a name on the dial, clicked
    if (!sourceOk(i) || i === S.source) return;
    S.source = i; save(); ST.mode = 'rest'; ST.x = 0; ST.pending = null;
    sync(); ensureStations();
  }
  function dialClick(ev) {
    const D = stage.D; if (!D.dial) return;
    const x = (localX(ev) - D.dial.x - D.dial.w / 2) / dialK() + ST.x;
    glideTo(Math.round(x / RPE.STATION));
  }
  function localX(ev) { const r = root.getBoundingClientRect(); return (ev.clientX - r.left) / stage.sc; }
  function localY(ev) { const r = root.getBoundingClientRect(); return (ev.clientY - r.top) / stage.sc; }

  /* ------------------------------------------------------------------ pointer: one handler for everything */
  const drag = { active: false };
  function onDown(ev) {
    fitOnPress();
    if (ev.pointerId !== -7) { byKeys = false; if (root) root.classList.remove('keys'); }
    if (ev.pointerId !== -7 && root && doc.activeElement !== root && (host || root.contains(doc.activeElement))) try { root.focus({ preventScroll: true }); } catch (e) {}
    if (ev.button !== 0 || !stage) return;
    ev.preventDefault();
    const el = ev.target.closest && ev.target.closest('[data-act]');
    const a = el ? el.dataset.act : null;
    try { root.setPointerCapture(ev.pointerId); } catch (e) {}
    ui.lastDownAct = a; ui.lastDownAt = performance.now();
    Object.assign(drag, { active: true, id: ev.pointerId, sx: ev.screenX, sy: ev.screenY, cx: ev.clientX, cy: ev.clientY, moved: false, kind: null, act: a, el, t0: performance.now() });
    if (!a) { drag.kind = 'window'; WIN.dragStart(); return; }
    const [k, v] = a.split(':'); panAt(ev);
    if (!(k === 'key' && live.locked.includes(v))) pressPart(el);
    if (k === 'switch') { drag.kind = 'switch'; drag.sw = v; drag.swPos = a.split(':')[2]; sound('switch', drag.swPos != null ? 'latch' : null); return; }      // a latching button, or a lever
    if (k === 'seek') {
      if (!live.canSeek || !live.durMs) { drag.kind = null; return; }
      drag.kind = 'seek'; drag.seek = (stage.D.layers.find((l) => l.act === 'seek') || {}).seek; seekPreview(ev); return;
    }
    if (k === 'knob' && v === 'vol' || k === 'wheel') { drag.kind = 'vol'; ui.knob = { active: true, v: view('vol'), v0: view('vol') };
      // taken by its rim, a knob turns with the finger, as a real one does; taken near its middle, up or right is louder
      const b = el.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2, rr = Math.min(b.width, b.height) / 2;
      drag.turn = k === 'knob' && rr >= 16 && Math.hypot(ev.clientX - cx, ev.clientY - cy) > rr * .5 ? {
        cx,
        cy,
        a: Math.atan2(ev.clientY - cy, ev.clientX - cx),
        sum: 0,
        sweep: (S.model === 'bauhaus' && S.form === 'M' ? 300 : 270) / 180 * Math.PI
      } : null;
      return; }
    if (k === 'knob' && v === 'tune' || k === 'dial') {
      drag.kind = 'tune'; drag.x0 = ST.x; drag.lastX = ev.clientX; drag.lastY = ev.clientY; drag.lastT = performance.now(); drag.vel = 0; ST.mode = 'drag';
      if (k === 'knob') { const p = stage.parts.flySkirt.l; drag.c = [p.x + p.w / 2, p.y + p.h / 2]; drag.a0 = Math.atan2(localY(ev) - drag.c[1], localX(ev) - drag.c[0]); drag.fly = true; }
      kick(); return;
    }
    if (k === 'model' || k === 'tape' || k === 'player' || k === 'cw' || k === 'look' || k === 'showroom') { drag.kind = 'button'; sound('small'); return; }
    if (k === 'key' && (v === 'rew' || v === 'ff')) {
      if (live.locked.includes(v)) return;
      drag.kind = 'key'; ui.pressed = v; sync(); sound('press', v);
      drag.holdTimer = later(() => {
        if (!drag.active || !live.canSeek) return;
        ui.wind = { dir: v === 'ff' ? 1 : -1, pos: posNow(), lastSync: 0 }; drag.wound = true; windSound(v === 'ff' ? 1 : -1); kick();
      }, 380);
      return;
    }
    if (k === 'key') { if (live.locked.includes(v)) return; drag.kind = 'key'; ui.pressed = v; sync(); sound('press', v); return; }
    // the window and drawer buttons are small tactile switches; Vectonic's volume keys are soft keys
    drag.kind = 'button'; sound(k === 'vol' && (S.model === 'black84' || S.model === 'dat') ? 'press' : 'small', v);
  }
  function onMove(ev) {
    if (!drag.active || ev.pointerId !== drag.id) return;
    const dx = ev.screenX - drag.sx, dy = ev.screenY - drag.sy;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) >= 4) drag.moved = true;
    if (drag.kind === 'window') WIN.dragMove(ev);
    else if (drag.kind === 'seek') seekPreview(ev);
    else if (drag.kind === 'vol') {
      const q = drag.turn; let v = ui.knob.v0 + (dx - dy) / 160;
      if (q) {
        const a = Math.atan2(ev.clientY - q.cy, ev.clientX - q.cx);
        if (Math.hypot(ev.clientX - q.cx, ev.clientY - q.cy) > 5) {
          let d = a - q.a;
          d -= Math.round(d / 2 / Math.PI) * 2 * Math.PI;
          q.sum = clamp(q.sum + d, -ui.knob.v0 * q.sweep, (1 - ui.knob.v0) * q.sweep);
          q.a = a;
        }
        v = ui.knob.v0 + q.sum / q.sweep;
      }
      v = clamp(v, 0, 1);
      setVolumeThrottled(v);
    } else if (drag.kind === 'tune') {
      const now = performance.now(), max = Math.max(0, (stations().length - 1) * RPE.STATION);
      let x;
      if (drag.fly) {
        // the tuning wheel turns like the volume knob: drag up or right to go forward, 60 px per station
        const d = (ev.clientX - drag.lastX) - (ev.clientY - drag.lastY);
        x = ST.x + d / 60 * RPE.STATION;
      } else x = ST.x - (ev.clientX - drag.lastX) / stage.sc / dialK();
      const nx = x < 0 ? x * 0.35 : x > max ? max + (x - max) * 0.35 : x;
      const dtm = Math.max(1, now - drag.lastT);
      drag.vel = drag.vel * 0.6 + ((nx - ST.x) / dtm * 1000) * 0.4;
      ST.x = nx; drag.lastX = ev.clientX; drag.lastY = ev.clientY; drag.lastT = now;
      const n = nearest(); if (n !== ST.lastNearest) { ST.lastNearest = n; sync(); }
      updateDial();
    } else if (drag.kind === 'key') {
      const inside = drag.el.contains(hitTest(ev));
      if ((ui.pressed === drag.act.split(':')[1]) !== inside && !drag.wound) { ui.pressed = inside ? drag.act.split(':')[1] : null; inside ? pressPart(drag.el) : liftPart(); sync(); }
    }
  }
  function onUp(ev) {
    if (!drag.active || ev.pointerId !== drag.id) return;
    drag.active = false; liftPart(); windSound(false);
    try { root.releasePointerCapture(ev.pointerId); } catch (e) {}
    const k = drag.kind; drag.kind = null;
    if (k === 'window') return WIN.dragEnd(ev);
    if (k === 'switch') {
      if (drag.swPos != null) { switchAct(drag.sw, ev, +drag.swPos); return; }
      const p = switchPos(drag.sw, ev);
      switchAct(drag.sw, ev, p != null && drag.moved ? p : null);
      return;
    }
    if (k === 'seek') {
      if (!ui.seek) return;
      const pos = ui.seek.pos; ui.seek = null;
      opt.posMs = { v: pos, t0: performance.now(), until: performance.now() + 1500 }; sp.seek(pos);
      return refresh(true);
    }
    if (k === 'vol') {
      if (!drag.moved && drag.act === 'knob:vol') {/* a click on the knob does nothing */}
      ui.volHoldUntil = performance.now() + 900; live.vol = ui.knob.v; ui.knob = null; flushVolume(); return refresh(true);
    }
    if (k === 'tune') {
      if (!drag.moved && drag.act === 'dial') { ST.mode = 'rest'; return act('dial', ev); }
      if (!drag.moved && drag.fly) {        // a click on the tuning wheel: left half = previous station, right half = next
        const n = nearest() + (localX(ev) < drag.c[0] ? -1 : 1); return glideTo(n);
      }
      if (performance.now() - drag.lastT > 90 || drag.fly || Math.abs(drag.vel) < 700) drag.vel = 0;   // only a real flick of the dial keeps it spinning
      ST.mode = 'fling'; ST.v = clamp(drag.vel, -1500, 1500); if (!drag.vel) { ST.mode = 'settle'; ST.target = nearest() * RPE.STATION; }
      if (!drag.vel) ST.v = 0;
      return kick();
    }
    if (k === 'key') {
      cancel(drag.holdTimer);
      const n = drag.act.split(':')[1];
      ui.pressed = null; sound('release', n);
      if (drag.wound && ui.wind) {
        const pos = ui.wind.pos;
        ui.wind = null;
        opt.posMs = { v: pos, t0: performance.now(), until: performance.now() + 1500 };
        sp.seek(pos);
        drag.wound = false;
        return refresh(true);
      }
      if (drag.el.contains(hitTest(ev))) keyAct(n); else sync();
      return;
    }
    if (k === 'button' && drag.el && drag.el.contains(hitTest(ev))) act(drag.act, ev);
  }
  function seekPreview(ev) {
    const s = drag.seek; if (!s) return;
    const f = clamp((localX(ev) - s.x0) / s.w, 0, 1);
    ui.seek = { pos: f * live.durMs };
    sync(); updateDrums(); updateReels();
  }
  const hitTest = (ev) => doc.elementFromPoint(ev.clientX, ev.clientY);
  function onWheel(ev) {
    const el = ev.target.closest && ev.target.closest('[data-act]'); if (!el || ev.ctrlKey) return;
    const a = el.dataset.act;
    if (a === 'knob:vol' || a === 'wheel:vol') {
      ev.preventDefault();
      const v = clamp(view('vol') + (ev.deltaY < 0 ? 0.04 : -0.04), 0, 1);
      live.vol = v;
      ui.volHoldUntil = performance.now() + 900;
      setVolumeThrottled(v);
      flushVolume();
      refresh(true);
    }
    else if (a === 'seek' && live.canSeek && live.durMs) {
      ev.preventDefault();
      const pos = clamp(posNow() + (ev.deltaY + ev.deltaX > 0 ? -5000 : 5000), 0, live.durMs - 500);
      opt.posMs = { v: pos, t0: performance.now(), until: performance.now() + 1500 };
      sp.seek(pos);
      refresh(true);
    }
    else if (a === 'dial' || a === 'knob:tune') {
      ev.preventDefault();
      ST.mode = 'settle';
      ST.target = clamp(nearest() + (ev.deltaY + ev.deltaX > 0 ? 1 : -1), 0, Math.max(0, stations().length - 1)) * RPE.STATION;
      kick();
    }
  }
  let volT = 0, volPending = null;
  function setVolumeThrottled(v) {
    if (Math.round(v * 20) !== Math.round(view('vol') * 20) && Math.round(v * 20) !== ui.lastTick) { ui.lastTick = Math.round(v * 20); sound('detent'); }
    if (ui.knob) ui.knob.v = v;
    volPending = v; sync();
    const now = performance.now(); if (now - volT > 50) { volT = now; sp.setVolume(v); volPending = null; }
  }
  function flushVolume() { if (volPending != null) { sp.setVolume(volPending); volPending = null; } }
  /* for the keyboard and for VoiceOver: every key says what it is and how it stands, Tab goes from key to key, and Return or
     Space presses the one it is on with everything a finger does (its travel, its sound). With no key chosen, Space plays */
  let byKeys = false;
  function tapEl(el) {
    const b = el.getBoundingClientRect(), ev = { button: 0, pointerId: -7, target: el, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2, preventDefault() {} };
    const w = doc.defaultView || window; ev.screenX = w.screenX + ev.clientX; ev.screenY = w.screenY + ev.clientY;
    const k = el.dataset.act; if (/^(seek|knob:vol|wheel:vol|dial|knob:tune)$/.test(k)) return;      // (these the arrows move)
    const keep = root; onDown(ev); byKeys = true; later(() => { if (root === keep) onUp(ev); else drag.active = false; }, 90);
  }
  function access() {
    if (!stage || !root) return;
    const st = viewState(),
      seen = new Set(),
      put = (e, k, v) => { if (v == null) { if (e.hasAttribute(k)) e.removeAttribute(k); } else if (e.getAttribute(k) !== String(v)) e.setAttribute(k, v); };
    put(root, 'role', 'group'); put(root, 'aria-label', 'Retro Player, ' + MODELS[S.model].name);
    const on = {
      'key:play': st.playing,
      'key:playpause': st.playing,
      'key:pause': !st.playing && st.posS > 0,
      'key:heart': !!st.liked,
      'form:S': S.form === 'S',
      'form:M': S.form === 'M',
      'form:L': S.form === 'L',
      drawer: S.drawer && !ui.library
    };
    for (const e of root.querySelectorAll('[data-act]')) {
      const a = e.dataset.act, inDr = stage.drawerEl.contains(e), [k, w, v] = a.split(':'), twice = seen.has(a); seen.add(a);
      if (twice && !inDr) { put(e, 'aria-hidden', 'true'); put(e, 'tabindex', -1); put(e, 'role', 'presentation'); continue; }
      const slide = /^(seek|knob:vol|wheel:vol)$/.test(a); put(e, 'role', slide ? 'slider' : k === 'tab' ? 'tab' : 'button'); put(e, 'tabindex', 0);
      const name = e.title || e.textContent.trim();
      put(e, 'aria-label', k === 'switch' && v == null ? name.split(':')[0] + ': ' + (w === 'shuffle' ? ['off', 'on', 'smart'] : ['off', 'all', 'one'])[st[w] || 0] : name);
      if (slide) {
        const vol = a !== 'seek', n = Math.round(100 * (vol ? st.vol : st.prog) || 0);
        put(e, 'aria-valuemin', 0);
        put(e, 'aria-valuemax', 100);
        put(e, 'aria-valuenow', n);
        put(e, 'aria-valuetext', vol ? n + ' %' : RPE.fmtT(st.posS) + (st.durS ? ' of ' + RPE.fmtT(st.durS) : ''));
      }
      else if (k === 'tab') put(e, 'aria-selected', e.classList.contains('on'));
      else if (k === 'switch' && v != null) put(e, 'aria-pressed', +v === (st[w] || 0));
      else if (a in on) put(e, 'aria-pressed', !!on[a]);
      else if (inDr && /^(model|cw|opt|look)$/.test(k) && !/tapepick/.test(a)) put(e, 'aria-pressed', e.classList.contains('on'));
      put(e, 'aria-disabled', k === 'key' && (st.locked || []).includes(w) ? 'true' : null);
    }
    stage.drawerEl.inert = !S.drawer;
    let say = root.querySelector('.rp-say'); if (!say) { say = doc.createElement('div'); say.className = 'rp-say'; say.setAttribute('aria-live', 'polite'); root.appendChild(say); }
    const t = st.title ? st.title + (st.artist ? ', ' + st.artist : '') : RPE.idle(st).join('. '); if (say.textContent !== t) say.textContent = t;
  }
  // the arrows move what they stand on: the song's position by 5 s, the dial by a station, else the volume
  function arrowOn(e) {
    const f = byKeys && doc.activeElement && root.contains(doc.activeElement) && doc.activeElement.dataset.act, d = /Right|Up/.test(e.key) ? 1 : -1; if (!f) return false;
    if (f === 'seek') {
      if (live.canSeek && live.durMs) {
        const p = clamp(posNow() + d * 5000, 0, live.durMs);
        opt.posMs = { v: p, t0: performance.now(), until: performance.now() + 1500 };
        sp.seek(p);
        refresh(true);
      }
      return true;
    }
    if (/^(dial|knob:tune)$/.test(f)) { glideTo(nearest() + d); return true; }
    if (/^(knob|wheel):vol$/.test(f) && /Left|Right/.test(e.key)) {
      const v = clamp(view('vol') + d * .05, 0, 1);
      live.vol = v;
      ui.volHoldUntil = performance.now() + 900;
      sp.setVolume(v);
      refresh(true);
      return true;
    }
    return false;
  }
  function onKey(e) {
    if (e.key === 'Tab') { byKeys = true; if (root) root.classList.add('keys'); return; }
    if (/^Arrow/.test(e.key) && !(e.metaKey || e.ctrlKey || e.altKey) && arrowOn(e)) { e.preventDefault(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && byKeys && !e.repeat && !(e.metaKey || e.ctrlKey || e.altKey)) {
      const f = doc.activeElement;
      if (f && f !== root && root.contains(f) && f.dataset.act) { e.preventDefault(); tapEl(f); return; }
    }
    if (e.key === 'D' && e.shiftKey) { ui.diag = !ui.diag; if (stage) stage.diagEl.style.display = ui.diag ? 'block' : 'none'; return; }
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat && !/^Arrow(Up|Down)$/.test(e.key)) return;      // (Cmd+C is not the player's C, and a key held down counts once)
    if (e.key === 'Escape' && ui.showroom) { closeShowroom(); return; }
    if (e.key === 'Escape' && S.drawer) { toggleDrawer(); return; }
    if (e.key === ' ') { e.preventDefault(); keyAct('playpause'); }
    else if (e.key === 't' || e.key === 'T') act('player:next');
    else if (e.key === 'c' || e.key === 'C') act('cw:next');
    else if (/^[1-9]$/.test(e.key) && MODEL_ORDER[+e.key - 1]) act('model:' + MODEL_ORDER[+e.key - 1]);
    else if (e.key === 'ArrowRight') keyAct('ff');
    else if (e.key === 'ArrowLeft') keyAct('rew');
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const v = clamp(view('vol') + (e.key === 'ArrowUp' ? 0.05 : -0.05), 0, 1);
      live.vol = v;
      ui.volHoldUntil = performance.now() + 900;
      sp.setVolume(v);
      refresh(true);
    }
  }
  function attach(r) {
    r.addEventListener('pointerdown', (e) => safe('press', () => onDown(e)));
    r.addEventListener('pointermove', (e) => safe('move', () => onMove(e)));
    r.addEventListener('pointerup', (e) => safe('release', () => onUp(e)));
    r.addEventListener('pointercancel', (e) => safe('release', () => onUp(e)));
    r.addEventListener('lostpointercapture', (e) => drag.active && safe('release', () => onUp(e)));
    r.addEventListener('wheel', (e) => safe('wheel', () => onWheel(e)), { passive: false });
    r.addEventListener('dblclick', (e) => { e.preventDefault(); e.stopPropagation(); });
    r.addEventListener('dragstart', (e) => e.preventDefault());
    r.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /* ------------------------------------------------------------------ the window: floating, or inside Spotify as a fallback */
  let pip = null, host = null, visible = false, lastToggle = 0, opening = false;
  function snapAxis(pos, size, lo, hi) {
    if (Math.abs(pos - (lo + GAP)) <= SNAP) return lo + GAP;
    if (Math.abs(hi - GAP - (pos + size)) <= SNAP) return hi - GAP - size;
    return pos;
  }
  const scr = () => { const s = (pip && pip.screen) || {}; return [s.availLeft || 0, s.availTop || 0, s.availWidth || 0, s.availHeight || 0]; };
  const WIN = {
    frame: 0, want: null,
    dragStart() {
      if (pip) { this.x0 = pip.screenX; this.y0 = pip.screenY; }
      else if (host) { this.x0 = parseFloat(host.style.left) || 0; this.y0 = parseFloat(host.style.top) || 0; }
    },
    target(ev) {
      let x = this.x0 + (ev.screenX - drag.sx), y = this.y0 + (ev.screenY - drag.sy);
      if (pip) {
        const [L, T, Wd, Hd] = scr();
        if (Wd && Hd) { x = snapAxis(x, pip.outerWidth, L, L + Wd); y = snapAxis(y, pip.outerHeight, T, T + Hd); }
      } else {
        const [w, h] = dims();
        x = snapAxis(x, w, 0, innerWidth);
        x = clamp(x, GAP, innerWidth - GAP - w);      // inside Spotify, pushing past an edge leaves it against that edge
        if (Math.abs(y - TOP_BAR) <= SNAP) y = TOP_BAR; else if (Math.abs(innerHeight - GAP - (y + h)) <= SNAP) y = innerHeight - GAP - h;
        y = Math.max(TOP_BAR, y);
      }
      return [Math.round(x), Math.round(y)];
    },
    dragMove(ev) {
      if (!drag.moved) return;
      this.want = this.target(ev);
      const w = doc.defaultView || window;
      if (!this.frame) this.frame = w.requestAnimationFrame(() => this.apply());
    },
    apply() {
      this.frame = 0; if (!this.want) return;
      const [x, y] = this.want;
      if (pip) { try { pip.moveTo(x, y); } catch (e) { errors.push('move window: ' + e.message); } glassFollow(x); }
      else if (host) { host.style.left = x + 'px'; host.style.top = y + 'px'; }
    },
    dragEnd(ev) {
      if (!drag.moved) return;
      this.want = this.target(ev); this.apply();
      if (pip) S.pipPos = this.want.slice(); else if (host) S.inPos = [parseFloat(host.style.left) || 0, parseFloat(host.style.top) || 0];
      S.snap = snapNow(pip ? this.want : null); save();      // from where it was put, not where the system has got it to yet
    },
  };
  /* which screen edges the player sits against: [left|right|null, top|bottom|null] */
  function snapNow(at) {
    const near = (a, b) => Math.abs(a - b) <= 3;
    if (pip) {
      const [L, T, Wd, Hd] = scr(); if (!Wd || !Hd) return [null, null];
      const x = at ? at[0] : pip.screenX, y = at ? at[1] : pip.screenY, w = pip.outerWidth, h = pip.outerHeight;
      return [near(x, L + GAP) ? 'L' : near(x + w, L + Wd - GAP) ? 'R' : null, near(y, T + GAP) ? 'T' : near(y + h, T + Hd - GAP) ? 'B' : null];
    }
    if (host) {
      const [w, h] = dims(), x = parseFloat(host.style.left) || 0, y = parseFloat(host.style.top) || 0;
      return [near(x, GAP) ? 'L' : near(x + w, innerWidth - GAP) ? 'R' : null, near(y, TOP_BAR) ? 'T' : near(y + h, innerHeight - GAP) ? 'B' : null];
    }
    return [null, null];
  }
  /* inside Spotify: after a change of size, the corner it was snapped to stays put */
  function anchorHost(w, h) {
    if (!host) return;
    const [sx, sy] = S.snap || [];
    if (sx === 'R') host.style.left = Math.round(innerWidth - GAP - w) + 'px'; else if (sx === 'L') host.style.left = GAP + 'px';
    if (sy === 'B') host.style.top = Math.round(innerHeight - GAP - h) + 'px'; else if (sy === 'T') host.style.top = TOP_BAR + 'px';
  }
  /* the glass reflections drift a little as the player moves across the screen */
  function glassFollow(x) {
    if (RM || !stage) return;
    const [L, , Wd] = scr(); if (!Wd) return;
    ui.glassX = clamp(((x - L) / Math.max(1, Wd - (pip ? pip.outerWidth : 0)) - 0.5) * 8, -4, 4);
    for (const [n, p] of Object.entries(stage.parts)) if (GLASS.test(n) && !p.l.d3) p.el.style.transform = `translateX(${(ui.glassX * stage.sc).toFixed(2)}px)`;
  }
  function dims(st) {
    const D = (st || stage) && (st || stage).D; if (!D) return [0, 0];
    const sc = (st || stage).sc; return [Math.round(D.w * sc), Math.round(fullH(D) * sc)];
  }
  /* the largest size the floating window can take: Chrome keeps such a window within 80 % of the screen's width and
     height. The app's window may take the whole screen; inside Spotify any size goes */
  const DIM1 = new Map();
  function baseDims(form, model) {
    const k = form + model;
    if (!DIM1.has(k)) { const D = RPE[formFn(form, model)]({ state: {}, px: 1, prefix: 'm' }); DIM1.set(k, [D.w, D.h]); }
    return DIM1.get(k);
  }
  function maxSize(form = S.form) {
    const top = SIZES[SIZES.length - 1];
    if (!pip) return top;
    const [, , Wd, Hd] = scr(); if (!Wd || !Hd) return top;
    // Chrome also keeps a floating window below a size of its own choosing, and says nothing when it clamps one:
    // once a resize made with a click falls short, that window size is the real limit on this screen
    const cl = ui.clamp && ui.clamp[2] === Wd && ui.clamp[3] === Hd ? ui.clamp : null;
    const [cw, ch] = chrome(), [w, h0] = baseDims(form, S.model), h = h0 + (S.legs && APP && (form === 'M' || form === 'L') ? RPE.LEG_H[S.model] || 0 : 0), k = APP ? 1 : .8,
      z = Math.min((Math.min(Wd * k, cl ? cl[0] : 1e9) - cw) / w, (Math.min(Hd * k, cl ? cl[1] : 1e9) - ch) / h);
    return SIZES.filter((v) => v <= z + 1e-6).pop() || SIZES[0];
  }
  const chrome = () => (pip ? [Math.max(0, pip.outerWidth - pip.innerWidth), Math.max(0, pip.outerHeight - pip.innerHeight)] : [0, 0]);
  let expected = null, pendingFit = false, userResizeTimer = null;
  function tryResize(w, h) {
    const [cw, ch] = chrome();
    // a player snapped to the right or bottom edge stays snapped as it grows or shrinks
    const [L, T, Wd, Hd] = scr(), ox = pip.screenX, oy = pip.screenY, ow = pip.outerWidth, oh = pip.outerHeight;
    const sn = S.snap || [], right = Wd && (sn[0] === 'R' || Math.abs(ox + ow - (L + Wd - GAP)) <= 2), bottom = Hd && (sn[1] === 'B' || Math.abs(oy + oh - (T + Hd - GAP)) <= 2);
    let nx = right ? L + Wd - GAP - (w + cw) : sn[0] === 'L' ? L + GAP : ox, ny = bottom ? T + Hd - GAP - (h + ch) : sn[1] === 'T' ? T + GAP : oy;
    if (Wd && nx + w + cw > L + Wd) nx = Math.max(L, L + Wd - (w + cw));
    if (Hd && ny + h + ch > T + Hd) ny = Math.max(T, T + Hd - (h + ch));
    const growing = w + cw > ow || h + ch > oh;
    try {
      if (growing && (nx !== ox || ny !== oy)) try { pip.moveTo(nx, ny); } catch (e) {}
      let act = false; try { act = !!(pip.navigator.userActivation && pip.navigator.userActivation.isActive) || !!(navigator.userActivation && navigator.userActivation.isActive); } catch (e) {}
      ui.ask = null; expected = [w, h]; pip.resizeTo(w + cw, h + ch); pendingFit = false;
      ui.ask = { w, h, act };      // (only once the system took the request: a refused one teaches nothing)
      if (!growing && (nx !== ox || ny !== oy)) try { pip.moveTo(nx, ny); } catch (e) {}
      return true;
    } catch (e) { pendingFit = true; return false; }
  }
  /* change the window's size, and run fn in the same frame the new size arrives: no strip, no flash */
  let afterResizeFn = null, afterResizeTimer = null;
  function resizeThen(w, h, fn) {
    // whoever still waits for an earlier size comes first: forgotten, a change of player would never end, and none after it would begin
    if (afterResizeFn) { cancel(afterResizeTimer); const f = afterResizeFn; afterResizeFn = null; safe('after resize', f); }
    if (!pip || (Math.abs(pip.innerWidth - w) <= 1 && Math.abs(pip.innerHeight - h) <= 1)) { fn(); return; }
    afterResizeFn = fn;
    cancel(afterResizeTimer);
    afterResizeTimer = later(runAfterResize, 450);
    if (!tryResize(w, h)) runAfterResize();
  }
  function runAfterResize() {
    cancel(afterResizeTimer);
    const f = afterResizeFn;
    afterResizeFn = null;
    safe('snap', snapPip);
    if (f) safe('after resize', f);
    later(fitCheck, 60);
    later(() => safe('snap', snapPip), 160);
  }
  function fitCheck() {
    if (!pip || !stage || looking) return;
    const D = stage.D, sc = stage.sc, w = Math.round(D.w * sc), h = Math.round((D.h + legsH()) * sc);
    if (pip.innerWidth >= w - 2 && pip.innerHeight >= h - 2) return;     // the drawer has its own way out
    // the window is smaller than the player. If the screen really can't hold this size, step down to the largest that
    // fits (worked out from the screen, never remembered). Otherwise the system only turned the resize away (it needs a
    // fresh click): the next press on the player asks again
    // a resize asked for with a click is never refused, only clamped: what we got is the largest window allowed
    // (looked at twice, 400 ms apart, so a window still growing is never taken for one that stopped)
    if (ui.ask && ui.ask.act && (pip.innerWidth < ui.ask.w - 2 || pip.innerHeight < ui.ask.h - 2)) {
      if (!ui.ask.seen) { ui.ask.seen = [pip.outerWidth, pip.outerHeight]; later(fitCheck, 400); return; }
      if (ui.ask.seen[0] === pip.outerWidth && ui.ask.seen[1] === pip.outerHeight) { const [, , Wd, Hd] = scr(); ui.clamp = [pip.outerWidth + 2, pip.outerHeight + 2, Wd, Hd]; }
      ui.ask = null;
    }
    const cap = maxSize();
    if (scale() > cap && !ui.fitStepping) {
      ui.fitStepping = true;
      if (!ui.fitNoted) { ui.fitNoted = true; sp.notify('Retro Player: that is the largest size this screen allows'); }
      setLook({ size: cap }).finally(() => { ui.fitStepping = false; later(fitCheck, 120); });
    } else pendingFit = true;
  }
  function fitOnPress() {
    if (pip && pendingFit && stage) {
      const [w, h] = dims();
      if (Math.abs(pip.innerWidth - w) > 1 || Math.abs(pip.innerHeight - h) > 1) tryResize(w, h); else pendingFit = false;
    }
  }
  /* floating: put the window back in the corner it is snapped to, from the size it actually has now
     (a change of player can make it wider and shorter at once, and the system may hold the old position) */
  function snapPip() {
    if (!pip) return;
    const [L, T, Wd, Hd] = scr(); if (!Wd || !Hd) return;
    const sn = S.snap || [], ow = pip.outerWidth, oh = pip.outerHeight;
    let x = pip.screenX, y = pip.screenY;
    if (sn[0] === 'R') x = L + Wd - GAP - ow; else if (sn[0] === 'L') x = L + GAP;
    if (sn[1] === 'B') y = T + Hd - GAP - oh; else if (sn[1] === 'T') y = T + GAP;
    x = Math.round(clamp(x, L, L + Wd - ow)); y = Math.round(clamp(y, T, T + Hd - oh));
    if (x !== pip.screenX || y !== pip.screenY) try { pip.moveTo(x, y); } catch (e) {}
  }
  function keepOnScreen() {
    if (!pip) return;
    snapPip();
    const [L, T, Wd, Hd] = scr(); if (!Wd) return;
    const x = clamp(pip.screenX, L, L + Wd - pip.outerWidth), y = clamp(pip.screenY, T, T + Hd - pip.outerHeight);
    if (x !== pip.screenX || y !== pip.screenY) try { pip.moveTo(x, y); } catch (e) {}
  }
  function onPipResize() {
    if (!pip || !stage) return;
    if (expected && Math.abs(pip.innerWidth - expected[0]) <= 2 && Math.abs(pip.innerHeight - expected[1]) <= 2) { runAfterResize(); return; }
    if (afterResizeFn) return;          // our own resize is still on its way
    expected = null;
    // the user dragged the window's edge: preview by scaling, then settle on the nearest size
    const D = stage.D, hh = fullH(D);
    const z = clamp(Math.min(pip.innerWidth / D.w, pip.innerHeight / hh), SIZES[0], SIZES[SIZES.length - 1]);
    root.style.transformOrigin = '0 0'; root.style.transform = `scale(${z / stage.sc})`;
    cancel(userResizeTimer);
    userResizeTimer = later(() => safe('user resize', () => {
      const nz = SIZES.reduce((a, b) => (Math.abs(b - z) < Math.abs(a - z) ? b : a));
      if (nz === stage.sc) { root.style.transform = ''; return; }   // the system keeps a minimum size: nothing to rebuild
      setLook({ size: nz }, true);
    }), 280);
  }

  /* swap a freshly built stage in; resize the window in the order that never shows a gap */
  async function buildAndSwap(resize) {
    const prev = stage;
    const ns = await buildStage();
    if (S.drawer && ns.look.d3 && D3.has(d3Id(ns.look))) await trayAhead(ns.look, ns.D.w, () => true);      // the drawer is open: its metal too
    if (!visible) return;
    const [nw, nh] = dims(ns);
    const doSwap = () => {
      const old = root, hadFocus = !old || old.contains(doc.activeElement), stood = byKeys && old && old.contains(doc.activeElement) && doc.activeElement.dataset.act;
      root = ns.root; stage = ns; attach(root); ui.showroom = null;      // a new look closes the showroom
      if (pip) paintBody();
      const fade = !calm() && old && old.parentNode && ui.fadeNext;
      ui.fadeNext = false;
      if (fade) {
        // the new look lies ready under the old one, and the old one goes in one short fade. Its lettering goes first, so that no
        // two names, titles or times are ever read through each other
        if (prev) for (const [n, p] of Object.entries(prev.parts)) if (!p.flat && /^(cas(Title|Artist)|title|artist|info|vfd|time|stateWord|dial(Strip|Source)|drum\d)/.test(n)) p.wrap.style.visibility = 'hidden';
        old.style.pointerEvents = 'none';
        old.parentNode.insertBefore(root, old);
        Object.assign(old.style, { position: 'absolute', left: '0', top: '0', zIndex: '2' });
        const a = old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'linear' });
        a.onfinish = () => { if (prev) cleanup(prev); };
      } else {
        if (old && old.parentNode) old.parentNode.replaceChild(root, old); else mount();
        if (prev) cleanup(prev);
      }
      // the window is cut to the body's own corner
      if (host) {
        host.style.width = nw + 'px';
        host.style.height = nh + 'px';
        host.style.borderRadius = ((stage.D.radius || 0) * stage.sc).toFixed(1) + 'px';
        anchorHost(nw, nh);
        keepInside();
      }
      // the keys work from the start, and keep working after a change of look
      if (hadFocus) try {
        access();
        if (byKeys) root.classList.add('keys');
        ((stood && root.querySelector(`[data-act="${stood}"][tabindex="0"]`)) || root).focus({ preventScroll: true });
      } catch (e) {}
      if (S.drawer) safe('drawer', () => paintTray(stage));      // in the same moment, or the words would stand on nothing
      startReels(); stage.drums = {}; refresh(true); updateMarquee(); updateDial(); safe('meters', () => frameMeters(performance.now(), 0)); kick(); prewarm();
    };
    if (pip && resize !== false) { await new Promise((res) => resizeThen(nw, nh, () => { doSwap(); res(); })); later(keepOnScreen, 120); }
    else doSwap();
  }
  /* the floating window's own background is the player's material, so any space the system adds reads as the same panel */
  function paintBody() {
    if (!pip) return;
    if (APP) {      // the app's window is see-through round the player and between its feet: only the player itself is painted
      Object.assign(pip.document.body.style, { margin: '0', height: '100vh', overflow: 'hidden', display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-start', background: 'transparent' });
      APP.shape(); return;
    }
    const b = pip.document.body, bg = cwNow().bg, n = parseInt(bg.slice(1), 16), light = .3 * (n >> 16) + .59 * (n >> 8 & 255) + .11 * (n & 255) > 140;
    const tex = S.model === 'bauhaus' ? null : light ? A.tex.alu : A.tex.anod, sc = scale();
    Object.assign(b.style, { margin: '0', height: '100vh', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'flex-start', backgroundColor: bg,
      backgroundImage: tex ? `url(${tex})` : 'none', backgroundSize: `${720 * sc}px ${250 * sc}px`, backgroundBlendMode: tex ? (light ? 'multiply' : 'luminosity') : 'normal' });
  }
  function cleanup(st) {
    floorDrop(st);
    for (const p of Object.values(st.parts)) { if (p.anim) p.anim.cancel(); if (p.el.tagName.toLowerCase() === 'canvas') { p.el.width = p.el.height = 0; } }
    st.root.remove();
  }
  function mount() {
    if (pip) pip.document.body.appendChild(root);
    else if (host) host.appendChild(root);
  }
  let looking = false, lookQueued = null, lookEnd = null;
  const looked = async () => { while (looking) await new Promise((r) => { const f = lookEnd; lookEnd = () => { if (f) f(); r(); }; }); };      // when the change of player under way is done
  // a chosen colour or player takes a moment to be drawn: its swatch or key shows at once that it was understood
  function marked(ch) {
    if (!root) return false;
    const a = ch.model != null && ch.cw != null ? `look:${ch.model}:${ch.cw}` : ch.cw != null ? 'cw:' + ch.cw : ch.model != null ? 'model:' + ch.model : null,
      el = a && root.querySelector(`.rp-btn[data-act="${a}"],.rp-chip[data-act="${a}"],.rp-sw[data-act="${a}"]`);
    if (!el) return false;
    for (const o of (el.classList.contains('rp-sw') ? root : el.parentElement).querySelectorAll('.on')) if (o.dataset.act && o.dataset.act.split(':')[0] === a.split(':')[0]) o.classList.remove('on');
    // (out of sight nobody waits for an answer)
    el.classList.add('on');
    if (stage && S.drawer && !el.classList.contains('rp-sw')) safe('drawer', () => paintTray(stage));
    return !!(S.drawer || el.classList.contains('rp-sw'));
  }
  async function setLook(ch, fromUser) {
    if (looking) { lookQueued = Object.assign(lookQueued || {}, ch); marked(ch); return; }
    const seen = marked(ch);
    looking = true; aheadId++;      // (what is being drawn ahead stops)
    try {
      if (ch.form) { S.form = ch.form; }
      if (ch.model) { S.model = ch.model; ui.fadeNext = true; }
      if (ch.cw != null) { S.cw[S.model] = ch.cw; ui.fadeNext = true; }
      if (ch.form) ui.fadeNext = true;
      if (ch.size) S.size[S.form] = ch.size;
      save();
      if (S.form === 'L') ensureStations();
      // the answer is on the screen before the work begins
      if (seen) await new Promise((r) => { const w = doc.defaultView || window; w.requestAnimationFrame(() => w.setTimeout(r)); later(r, 60); });
      await buildAndSwap(fromUser ? 'user' : true);
      // a second try only if the window isn't the right size yet: each resize uses up the click that allowed it
      if (fromUser && pip) { root.style.transform = ''; const [w, h] = dims(); if (Math.abs(pip.innerWidth - w) > 1 || Math.abs(pip.innerHeight - h) > 1) tryResize(w, h); else pendingFit = false; }
    } catch (e) { errors.push('look: ' + e.message); }
    looking = false; const end = lookEnd; lookEnd = null;
    if (lookQueued) { const q = lookQueued; lookQueued = null; setLook(q); }
    if (end) end();
  }
  /* ------------------------------------------------------------------ the showroom: the maker's name opens the four players,
     each drawn as it is now (same song, same size form) in its own colours; one click swaps */
  const THUMB = new Map();
  function thumbFor(md, cw) {
    const key = md + cw + (live.track.uri || '');
    if (THUMB.has(key)) return THUMB.get(key);
    const st = viewState(); st.form = 'M';
    const D = RPE[md]({ cw, state: st, px: 1, prefix: 'sr' + md + cw });
    const url = URL.createObjectURL(new Blob([RPE.composeSVG(D)], { type: 'image/svg+xml' }));
    if (THUMB.size > 12) { const [k0, u0] = THUMB.entries().next().value; URL.revokeObjectURL(u0); THUMB.delete(k0); }
    THUMB.set(key, url); return url;
  }
  function toggleShowroom() { if (ui.showroom) closeShowroom(); else openShowroom(); }
  function openShowroom() {
    if (!stage || ui.showroom) return;
    const esc = (t) => String(t).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);
    const el = doc.createElement('div'); el.className = 'rp-show'; el.dataset.act = 'showroom'; el.style.fontSize = (12 * stage.sc).toFixed(1) + 'px';
    el.innerHTML = `<div class="rp-show-row">${MODEL_ORDER.map((md) => {
      const cur = S.cw[md] || 0;
      return `<div class="rp-card${md === S.model ? ' on' : ''}" data-act="look:${md}:${cur}" title="${esc(MODELS[md].name)}">
        <img alt="" src="${thumbFor(md, cur)}" draggable="false">
        <div class="rp-card-name">${esc(MODELS[md].name)}</div>
        <div class="rp-card-cw">${RPE.CW[md].map((c, i) => `<div class="rp-sw${md === S.model && i === (S.cw[md] || 0) ? ' on' : ''}" data-act="look:${md}:${i}" title="${esc(MODELS[md].name + ', ' + c.name)}" style="background:${c.bg}"></div>`).join('')}</div>
      </div>`; }).join('')}</div>`;
    root.appendChild(el); ui.showroom = el;
    // a colour chosen on hover shows on that card before it is clicked
    el.addEventListener('pointerover', (ev) => {
      const sw = ev.target.closest && ev.target.closest('.rp-sw');
      if (!sw) return;
      const [, md, i] = sw.dataset.act.split(':');
      const img = sw.closest('.rp-card').querySelector('img');
      safe('thumb', () => { img.src = thumbFor(md, +i); });
    });
    (doc.defaultView || window).requestAnimationFrame(() => el.classList.add('in'));
  }
  function closeShowroom() {
    const el = ui.showroom; if (!el) return; ui.showroom = null;
    el.classList.remove('in'); later(() => el.remove(), calm() ? 0 : 180);
  }
  async function toggleDrawer() {
    if (looking) await looked();      // the settings belong to the player that is coming, not to the one that goes
    // (its metal is ready before it slides out)
    if (!S.drawer && stage.look.d3 && D3.has(d3Id(stage.look))) { const st = stage; await trayAhead(st.look, st.D.w, () => stage === st); if (stage !== st) return; }
    S.drawer = !S.drawer;
    if (!S.drawer) { if (ui.doorOpen) { doorAnim(false); sound('door', 'close'); } later(() => { if (!S.drawer) ui.library = false; }, 300); }
    const [w, h] = (() => { const D = stage.D, sc = stage.sc; return [Math.round(D.w * sc), Math.round(fullH(D) * sc)]; })();
    const dr = stage.drawerBox;
    if (S.drawer) {
      ui.drTab = 'look'; fillDrawer(); dr.style.height = drawerH() * stage.sc + 'px'; root.style.setProperty('--drh', drawerH() * stage.sc + 'px');
      sound('drawer', 'open');
      loadDevices(); cancel(DEV.timer); const tick = () => { if (!S.drawer || !visible) return; loadDevices(); DEV.timer = later(tick, 8000); }; DEV.timer = later(tick, 8000);
      ui.drawerFrom = pip ? [pip.screenX, pip.screenY] : null;
      dr.style.top = stage.D.h * stage.sc + 'px'; dr.style.boxShadow = '';
      resizeThen(w, h, () => {
        root.style.height = h + 'px'; if (host) { host.style.height = h + 'px'; anchorHost(w, h); }
        if (pip && pip.innerHeight < h - 2) {       // the system wouldn't make the window taller: the drawer comes up over the keys
          const vis = pip.innerHeight; root.style.height = vis + 'px';
          dr.style.top = Math.max(0, vis - drawerH() * stage.sc) + 'px'; dr.style.boxShadow = '0 -6px 14px rgba(0,0,0,.6)';
        }
        (doc.defaultView || window).requestAnimationFrame(() => (doc.defaultView || window).requestAnimationFrame(() => root.classList.add('drawer-in')));
      });
    } else {
      root.classList.remove('drawer-in'); sound('drawer', 'close');
      later(async () => { if (looking) await looked(); if (S.drawer || !stage) return; const [w, h] = dims(), dr = stage.drawerBox; resizeThen(w, h, () => {
        dr.style.top = stage.D.h * stage.sc + 'px'; dr.style.boxShadow = '';
        root.style.height = h + 'px'; if (host) { host.style.height = h + 'px'; anchorHost(w, h); }
        const f = ui.drawerFrom; ui.drawerFrom = null;      // go back to where it was before the drawer opened
        if (pip && f && (pip.screenY !== f[1] || pip.screenX !== f[0])) try { pip.moveTo(f[0], f[1]); keepOnScreen(); } catch (e) {}
      }); }, calm() ? 0 : 250);
    }
    sync();
  }

  async function openFloating() {
    const D = RPE[formFn(S.form, S.model)]({ state: {}, px: 1, prefix: 'x' });
    const sc = scale(), w = Math.round(D.w * sc), h = Math.round(fullH(D) * sc);
    const pw = APP ? window : await window.documentPictureInPicture.requestWindow({ width: w, height: h, disallowReturnToOpener: true });
    if (APP) APP.showWindow(w, h, S.pipPos);
    pip = pw; doc = pw.document;
    doc.title = 'Retro Player';
    if (!doc.getElementById('rp-base')) {
      const base = doc.createElement('style'); base.id = 'rp-base';
      base.textContent = `html,body{margin:0;padding:0;overflow:hidden;height:100%}body{display:flex;align-items:safe center;justify-content:safe center}` + (APP ? 'html,body{background:transparent}' : '');
      doc.head.appendChild(base);
    }
    injectCSS(doc);
    if (S.pipPos && !APP) {
      try { const [L, T, Wd, Hd] = scr(); pw.moveTo(clamp(S.pipPos[0], L, L + (Wd || 1e5) - 80), clamp(S.pipPos[1], T, T + (Hd || 1e5) - 60)); } catch (e) {}
    }
    pendingFit = Math.abs(pw.innerWidth - w) > 2 || Math.abs(pw.innerHeight - h) > 2;
    later(() => pollStart(true), 50);      // the state reading moves to the floating window
    if (APP && pw.__rpWired) return;
    pw.__rpWired = true;
    pw.addEventListener('resize', () => safe('window resize', onPipResize));
    pollWatch(pw);
    pw.addEventListener('keydown', (e) => safe('key', () => onKey(e)));
    const watchDpr = () => {
      try {
        pw.matchMedia(`(resolution: ${pw.devicePixelRatio}dppx)`).addEventListener('change', () => {
          safe('screen change', () => visible && pip === pw && setLook({}));
          watchDpr();
        }, { once: true });
      } catch (e) {}
    };
    watchDpr();
    pw.addEventListener('pagehide', () => {
      try { S.pipPos = [pw.screenX, pw.screenY]; save(); } catch (e) {}
      if (pip === pw) { pip = null; visible = false; S.drawer = false; doc = document; if (stage) cleanup(stage); stage = null; root = null; }
    });
    if (APP) APP.onHidden(() => {
      if (pip === pw) {
        try { S.pipPos = [pw.screenX, pw.screenY]; save(); } catch (e) {}
        pip = null;
        visible = false;
        S.drawer = false;
        if (stage) cleanup(stage);
        stage = null;
        root = null;
      }
    });
  }
  function keepInside() {
    if (!host) return;
    const [w] = dims(); let x = parseFloat(host.style.left) || 0, y = parseFloat(host.style.top) || 0;
    x = clamp(x, 40 - w, innerWidth - 40); y = clamp(y, TOP_BAR, innerHeight - 40);
    host.style.left = x + 'px'; host.style.top = y + 'px';
  }
  function openInside() {
    doc = document; injectCSS(document);
    host = document.createElement('div'); host.id = 'retro-host';
    Object.assign(host.style, { position: 'fixed', zIndex: 9999, borderRadius: '3px', overflow: 'hidden', boxShadow: '0 14px 40px rgba(0,0,0,.55),0 3px 10px rgba(0,0,0,.4)' });
    const [x, y] = S.inPos || [Math.round(innerWidth / 2 - 300), 120];
    host.style.left = x + 'px'; host.style.top = y + 'px';
    document.body.appendChild(host);
    document.addEventListener('keydown', insideKeys, true);
  }
  function insideKeys(e) { if (host && host.contains(document.activeElement)) safe('key', () => onKey(e)); }
  async function show() {
    if (visible || opening) return;
    opening = true; visible = true;
    try {
      await ensureAssets();
      const wantFloat = caps.floating && S.inside !== true;
      if (wantFloat) {
        try { await openFloating(); }
        catch (e) { errors.push('floating window: ' + e.message); pip = null; doc = document; sp.notify('Retro Player opens inside Spotify (the floating window was refused)'); openInside(); }
      } else openInside();
      safe('state', readLive);
      if (S.form === 'L') ensureStations();
      await buildAndSwap(false);
      powerOn();
      if (pip) { const [w, h] = dims(); if (Math.abs(pip.innerWidth - w) > 2 || Math.abs(pip.innerHeight - h) > 2) pendingFit = !tryResize(w, h); }
      pollStart(true); later(fitCheck, 600);
    } catch (e) { errors.push('open: ' + e.message); }
    opening = false;
  }
  function powerOn() {
    if (RM || !stage) return;
    VIS.powerOn = performance.now(); VIS.lv = [-45, -45]; VIS.df = [0, 0]; VIS.v = [0, 0];
    if (S.model === 'dat' && !calm()) { DATS.load = 0; DATS.spin = 0; DATS.pin = 0; DATS.cat = -1; DATS.lastLoad = -1; DATS.len = -1; }
    for (const [n, p] of Object.entries(stage.parts)) {
      if (stage.floor) { floorLift(stage, p); floorSoon(stage, 1600); }
      if (/^lamp/.test(n)) p.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-in' });
      // the tube's filaments warm for a moment, then the whole display is there
      else if (S.model === 'black84' && /^(vfd(Title|Legends|Time|Seek)|bars|title|artist|time|seekLine|dialStrip|dialSource)$/.test(n)) p.el.animate([{ opacity: 0 }, { opacity: 0, offset: .35 }, { opacity: .5, offset: .5 }, { opacity: 1 }], { duration: 520, easing: 'linear' });
      else if (S.model === 'silver' && /^(info|title|artist|time|seekLine|dialStrip|dialSource)$/.test(n)) p.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 480, easing: 'ease-in' });
    }
    // the output relay closes half a second later, once the supply is steady (only if the speaker is awake already: a click
    // that waits for the first press would come out of nowhere)
    if ((S.model === 'black84' || S.model === 'dat') && !calm()) later(() => {
      try {
        if (!soundReady()) return;
        const c = SFX.ctx, t = performance.now();
        if (c.state === 'running') return sfx('relay', 0, .8, .2);
        c.resume().then(() => { if (performance.now() - t < 200 && c === SFX.ctx) sfx('relay', 0, .8, .2); }).catch(() => {});
      } catch (e) {}
    }, 430);
    kick();
  }
  function hide() {
    if (!visible) return;
    windSound(false);
    if (SFX.ctx) { if (SFX.ctx.state !== 'closed') SFX.ctx.close().catch(() => {}); SFX.ctx = null; }
    visible = false; S.drawer = false;
    if (pip) {
      const pw = pip;
      try { S.pipPos = [pw.screenX, pw.screenY]; save(); } catch (e) {}
      pip = null;
      if (stage) cleanup(stage);
      stage = null;
      root = null;
      try { if (APP) APP.hideWindow(); else pw.close(); } catch (e) {}
    }
    if (host) { if (stage) cleanup(stage); stage = null; root = null; host.remove(); host = null; document.removeEventListener('keydown', insideKeys, true); }
    doc = document;
  }
  function toggle() { lastToggle = performance.now(); visible ? hide() : show(); }

  /* ------------------------------------------------------------------ the state poll (4 times a second while open) */
  let pollOn = false, lastSig = '';
  function refresh(force) {
    if (!stage) return;
    const was = live.playing; safe('state', readLive);
    // music started elsewhere (in Spotify, by a skip) shuts an open door: no deck plays with it open
    if (live.playing && !was && ui.doorOpen && ui.library && S.drawer && S.form === 'M' && view('playing')) safe('door', toggleDrawer);
    const st = viewState();
    const sig = JSON.stringify([S.model, st.off, !!st.palette, st.volShow, st.title, st.artist, Math.floor(st.posS), Math.floor(st.durS), st.playing, st.shuffle, st.repeat, st.liked, st.locked, st.counterLeft, st.pressed, st.drawer, st.source, st.tuned, (st.stations || []).length, st.art, Math.round(st.vol * 200), S.form, st.lyrics, st.lyricI, st.lyricMsg, st.facts, st.nowLit, st.radioLit, st.cas, S.condition]);
    if (force || sig !== lastSig) { lastSig = sig; safe('sync', sync); safe('access', access); }
    safe('reels', updateReels); safe('drums', updateDrums); safe('marquee', updateMarquee); safe('mouth', mouthGo);
    if (ui.diag) safe('diag', drawDiag);
    kick();
  }
  /* the reading of Spotify's state, four times a second while playing. It is what moves the time, the meters and the
     scrolling title, so it must never stop: each round is timed on the window the player is shown in *now* (a timer on a
     floating window dies with it), and a watchdog on both windows starts a new round if one is ever overdue */
  let pollGen = 0, lastPoll = 0;
  function pollStart(force) {
    if (pollOn && !force && performance.now() - lastPoll < 2500) return;
    pollOn = true; const gen = ++pollGen;
    const loop = () => {
      if (gen !== pollGen) return;
      lastPoll = performance.now();
      if (!visible) { pollOn = false; return; }
      const hidden = !APP && doc.visibilityState === 'hidden';      // the app's window is on screen whenever the player is
      if (!hidden) refresh(false);
      try { (doc.defaultView || window).setTimeout(loop, hidden ? 1500 : view('playing') || drag.active ? 250 : 900); } catch (e) { window.setTimeout(loop, 250); }
    };
    loop();
  }
  function pollWatch(w) {
    try { w.setInterval(() => { if (visible && performance.now() - lastPoll > 2000) pollStart(true); safe('frame watch', frameWatch); }, 1000); } catch (e) {}
  }
  /* the meters and the scrolling title must never stay frozen: once a second, a frame loop that should be running but
     has not ticked for over a second is started again, and a long title whose scroll has stopped is set going again.
     In the app, each such rescue is written to its log (retroplayer report) */
  const FWATCH = { last: 0 };
  function frameWatch() {
    if (!visible || !stage || looking) return;
    const now = performance.now(), why = [];
    if (wantFrames() && now - lastTick > 1200) { why.push('frames ' + Math.round(now - lastTick) + ' ms'); rafOn = false; kick(); }
    for (const n of MARQUEES) {
      const p = stage.parts[n];
      if (p && p.anim && view('playing') && p.anim.playState !== 'running') { why.push('scroll ' + n + ' ' + p.anim.playState); p.mq = null; marqueeOf(p); }
    }
    if (why.length && APP && now - FWATCH.last > 5000) {
      FWATCH.last = now;
      APP.log('rescued: ' + why.join(', ') + ' | form ' + S.form + ' size ' + scale() + ' model ' + S.model + ' visibility ' + doc.visibilityState + ' errors ' + errors.slice(-3).join(' / '));
    }
  }
  /* frame watch, shown in the diagnostics (Shift+D): every screen frame of the player's window is timed while it is open */
  const FW = { on: false, last: 0, dropped: 0, worst: 0, since: 0, asked: 0, fps: 0, cnt: 0, t0: 0 };
  function frameStats() {
    const w = doc.defaultView || window;
    FW.asked = performance.now();
    if (!FW.on) {
      Object.assign(FW, { on: true, last: 0, dropped: 0, worst: 0, since: performance.now(), t0: performance.now(), cnt: 0 });
      const loop = (now) => {
        if (performance.now() - FW.asked > 3000 || !ui.diag) { FW.on = false; return; }
        if (FW.last && doc.visibilityState === 'visible') {
          const dt = now - FW.last; FW.cnt++;
          if (dt > 25) FW.dropped += Math.max(1, Math.round(dt / 16.67) - 1);
          if (dt > FW.worst) FW.worst = dt;
          if (now - FW.t0 >= 1000) { FW.fps = FW.cnt; FW.cnt = 0; FW.t0 = now; }
        }
        FW.last = now; w.requestAnimationFrame(loop);
      };
      w.requestAnimationFrame(loop);
    }
    return `\nscreen frames ${FW.fps}/s   dropped ${FW.dropped} in ${Math.round((performance.now() - FW.since) / 1000)} s   longest gap ${Math.round(FW.worst)} ms`;
  }
  function drawDiag() {
    const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB' : '?';
    stage.diagEl.textContent = `Retro Player ${VERSION}  ${pip ? 'floating' : 'inside'}  form ${S.form}  size ${scale()}  dpr ${stage.dpr}
frames/s ${rafOn ? fps : 0} (0 = resting)   heap ${mem}\nalso: lyrics ${caps.lyrics}  song facts ${caps.facts}  speakers ${caps.speakers}
can: analysis ${caps.analysis}  playlists ${caps.playlists}  albums ${caps.albums}  liked ${caps.liked}  radio ${caps.radio}  smart shuffle ${caps.smart}
track ${live.track.type || '-'}  locked ${live.locked.join(',') || '-'}  context ${live.ctx ? 'yes' : 'no'}
errors: ${errors.slice(-4).join(' | ') || 'none'}${frameStats()}`;
  }

  /* ------------------------------------------------------------------ the link to the Retro Player app (Spotify's side)
     The app listens on this computer only. While it is connected, this extension tells it what Spotify is playing
     (when Spotify's state changes, and a few times a second while the player is on screen) and carries out what it
     asks of Spotify. Without the app, nothing changes: the player opens in Chrome's floating window as before */
  const LINK = { port: 47391, ws: null, ok: false, want: false, wait: 3000, timer: null, last: '', push: null, seen: false };
  try { LINK.seen = localStorage.getItem(LSK + '-app') === '1'; } catch (e) {}
  function linkClone(v, depth, seen) {
    if (v == null || typeof v !== 'object') return typeof v === 'function' || typeof v === 'symbol' || typeof v === 'bigint' ? undefined : v;
    if (depth > 9 || seen.has(v)) return undefined;
    seen.add(v);
    let out;
    if (Array.isArray(v)) out = v.slice(0, 400).map((x) => { const c = linkClone(x, depth + 1, seen); return c === undefined ? null : c; });
    else {
      out = {};
      for (const k of Object.keys(v)) {
        if (k === 'nextItems' || k === 'prevItems' || k[0] === '_' && depth > 0) continue;
        const c = linkClone(v[k], depth + 1, seen);
        if (c !== undefined) out[k] = c;
      }
    }
    seen.delete(v);
    return out;
  }
  const linkSend = (m) => { try { if (LINK.ok) LINK.ws.send(JSON.stringify(m)); } catch (e) {} };
  function linkState(force) {
    if (!LINK.ok) return;
    const s = SP(); if (!s) return;
    const st = {
      ps: linkClone(attempt(() => s.Platform.PlayerAPI._state), 0, new Set()) || null, pd: linkClone(attempt(() => s.Player.data), 0, new Set()) || null,
      vol: attempt(() => s.Player.getVolume()), pvol: attempt(() => s.Platform.PlaybackAPI._volume), heart: !!attempt(() => s.Player.getHeart()),
    };
    const j = JSON.stringify(st);
    if (!force && j === LINK.last) return;
    LINK.last = j;
    try { LINK.ws.send('{"t":"state","s":' + j + '}'); } catch (e) {}
  }
  // what the app may ask of Spotify: the calls its stand-in (app/shim.js) knows, and nothing else. Whatever answers at the
  // app's address could ask, and Spotify's page holds the listener's whole account
  const LINK_CALLS = new Set(('Player.setVolume Player.play Player.pause Player.next Player.back Player.seek Player.setShuffle Player.setSmartShuffle Player.setRepeat Player.toggleHeart Player.playUri '
    + 'Platform.PlayerAPI.resume Platform.PlayerAPI.pause Platform.PlayerAPI.skipToNext Platform.PlayerAPI.skipToPrevious Platform.PlayerAPI.seekTo Platform.PlayerAPI.setShuffle Platform.PlayerAPI.setSmartShuffle Platform.PlayerAPI.setRepeat Platform.PlayerAPI.play '
    + 'Platform.PlaybackAPI.setVolume Platform.LibraryAPI.contains Platform.LibraryAPI.add Platform.LibraryAPI.remove Platform.LibraryAPI.getContents Platform.LibraryAPI.getTracks Platform.ConnectAPI.getState Platform.ConnectAPI.transferPlayback Platform.RootlistAPI.getContents '
    + 'CosmosAsync.get CosmosAsync.put getAudioData showNotification').split(' '));
  // and of those calls only what the player itself sends: whole addresses, one song to like, never a playlist to change
  const LINK_GET = /^(sp:\/\/core-collection\/unstable\/@\/list\/tracks\/all\?responseFormat=protobufJson|https:\/\/api\.spotify\.com\/v1\/me\/player\/devices|https:\/\/spclient\.wg\.spotify\.com\/(audio-attributes\/v1\/audio-(analysis|features)\/\w+\?format=json|color-lyrics\/v2\/track\/\w+\?format=json&vocalRemoval=false&market=from_token|inspiredby-mix\/v2\/seed_to_playlist\/spotify:(track|album|artist|playlist):\w+\?response-format=json))$/;
  const LINK_URI = /^spotify:[\w:%.+-]+$/,
    LINK_SONG = /^spotify:(track|episode|chapter|show|local):[\w:%.+-]+$/,
    keysAre = (o, k) => !!o && typeof o === 'object' && Object.keys(o).sort().join() === k;
  function linkAllowed(p, a) {
    if (!LINK_CALLS.has(p)) return false;
    if (p === 'CosmosAsync.get') return a.length === 1 && typeof a[0] === 'string' && LINK_GET.test(a[0]);
    if (p === 'CosmosAsync.put') return a.length === 2 && a[0] === 'https://api.spotify.com/v1/me/player' && keysAre(a[1], 'device_ids,play') && Array.isArray(a[1].device_ids) && a[1].device_ids.length === 1 && typeof a[1].device_ids[0] === 'string' && typeof a[1].play === 'boolean';
    if (/LibraryAPI\.(add|remove)$/.test(p)) return a.length === 1 && keysAre(a[0], 'uris') && Array.isArray(a[0].uris) && a[0].uris.length === 1 && LINK_SONG.test(String(a[0].uris[0]));
    if (p === 'Player.playUri') return a.length === 1 && LINK_URI.test(String(a[0]));
    if (p === 'Platform.PlayerAPI.play') return keysAre(a[0], 'uri') && LINK_URI.test(String(a[0].uri)) && a.slice(1).every((o) => keysAre(o, ''));
    return JSON.stringify(a).length < 500;
  }
  async function linkCall(m) {
    let ok = true, v;
    try {
      if (!linkAllowed(m.p, Array.isArray(m.a) ? m.a : [])) throw new Error('not allowed: ' + String(m.p).slice(0, 60));
      const s = SP(), path = String(m.p || '').split('.');
      if (m.p === 'Platform.ConnectAPI.getState') { const C = s.Platform.ConnectAPI; v = C.state || await C.getState(); }
      else {
        let o = s, self = s;
        for (const k of path) { self = o; o = o == null ? undefined : o[k]; }
        if (typeof o !== 'function') throw new Error('Spotify has no ' + m.p);
        v = await o.apply(self, Array.isArray(m.a) ? m.a : []);
      }
    } catch (e) { ok = false; v = String(e && e.message || e); }
    linkSend({ t: 'ret', id: m.id, ok, v: linkClone(v, 0, new Set()) });
    later(() => linkState(), 30); later(() => linkState(), 300);
  }
  function linkConnect() {
    cancel(LINK.timer); LINK.timer = null;
    if (APP || LINK.ws) return;
    let ws;
    try { ws = new WebSocket('ws://localhost:' + LINK.port + '/spotify'); } catch (e) { return linkRetry(); }
    LINK.ws = ws;
    ws.onopen = () => {
      LINK.ok = true; LINK.wait = 3000;
      if (!LINK.seen) { LINK.seen = true; try { localStorage.setItem(LSK + '-app', '1'); } catch (e) {} }
      let settings = null; try { settings = localStorage.getItem(LSK); } catch (e) {}
      linkSend({ t: 'hello', version: VERSION, settings });
      linkState(true);
      // the app takes over: Spotify's own floating window (opened as a stand-in while the app was starting, or before
      // the app was there) closes, and the player opens in the app instead. Never two players at once
      if (LINK.opening || visible) {
        LINK.opening = false;
        const handOver = () => { if (opening) { window.setTimeout(handOver, 150); return; } if (visible) hide(); };
        handOver(); linkSend({ t: 'show' });
      }
    };
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.t === 'call') linkCall(m);
      else if (m.t === 'want') {
        LINK.want = !!m.on; clearInterval(LINK.push); LINK.push = null;
        if (LINK.want) { linkState(true); LINK.push = setInterval(() => linkState(), 250); }
      }
    };
    ws.onclose = () => { const was = LINK.ok; LINK.ok = false; LINK.ws = null; LINK.want = false; clearInterval(LINK.push); LINK.push = null; if (was) LINK.wait = 1000; linkRetry(); };
    ws.onerror = () => {};
  }
  // while the app is not there, look again now and then: every 3 s at first, slowing to once a minute
  function linkRetry() { cancel(LINK.timer); LINK.timer = setTimeout(linkConnect, LINK.wait); LINK.wait = Math.min(60000, LINK.wait * 1.6); }
  function linkEvent(n) { if (LINK.ok) { linkState(); linkSend({ t: 'ev', n }); } }
  /* the icon: with the app connected it shows or hides the app's player. An app that has been used before but is not
     running is opened; if it does not answer within a few seconds, the floating window opens as before */
  function iconPress() {
    lastToggle = performance.now();
    if (LINK.ok) { if (visible) hide(); linkSend({ t: 'toggle' }); return; }
    if (LINK.seen && !visible && !LINK.opening) {
      LINK.opening = true;
      try { const a = document.createElement('a'); a.href = 'retroplayer://open'; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove(); } catch (e) {}
      if (LINK.ws && !LINK.ok) { try { LINK.ws.onclose = null; LINK.ws.close(); } catch (e) {} LINK.ws = null; }      // a try that never got an answer starts afresh
      LINK.wait = 500; linkConnect();
      // a cold start of the app can take a few seconds; past that, Spotify's floating window stands in (and closes
      // again the moment the app answers)
      setTimeout(() => { if (LINK.opening) { LINK.opening = false; toggle(); } }, 4500);
      return;
    }
    toggle();
  }

  /* ------------------------------------------------------------------ the icon in Spotify's top bar */
  function iconTarget(t) { return t && t.closest && t.closest('a[href="/retroplayer"], a[href$="/retroplayer"], [aria-label="Retro Player"]'); }
  if (!APP) document.addEventListener('click', (e) => { if (!iconTarget(e.target)) return; e.preventDefault(); e.stopImmediatePropagation(); iconPress(); }, true);

  /* ------------------------------------------------------------------ start (nothing heavy until the icon is clicked) */
  function start() {
    if (!APP) {
      safe('link listeners', () => { for (const n of ['songchange', 'onplaypause', 'onprogress']) SP().Player.addEventListener(n, () => linkEvent(n)); });
      linkConnect();
    }
    safe('song listener', () => SP().Player.addEventListener('songchange', () => { if (visible) { refresh(true); if (S.form === 'L' && S.source === 3) loadStations(3, true).then(() => sync()); } }));
    safe('play listener', () => SP().Player.addEventListener('onplaypause', () => { if (visible) { refresh(true); pollStart(); } }));
    safe('progress listener', () => SP().Player.addEventListener('onprogress', () => { if (visible) pollStart(); }));      // Spotify's own tick doubles as a watchdog
    pollWatch(window);
    window.__retro = {
      toggle, show, hide, iconToggle() { if (performance.now() - lastToggle > 1000) iconPress(); }, link: () => ({ ok: LINK.ok, want: LINK.want, seen: LINK.seen }),
      isOpen: () => visible, isFloating: () => !!pip, pipWindow: () => pip, settings: S, errors, caps, version: VERSION,
      setLook, diag() {
        return {
          fps,
          caps: Object.assign({}, caps),
          errors: errors.slice(),
          form: S.form,
          size: scale(),
          floating: !!pip,
          rafOn,
          stage: stage ? { w: stage.D.w, h: stage.D.h, layers: stage.D.layers.length } : null
        };
      },
      _internals: { linkAllowed, viewState, sound, pollInfo: () => ({
        age: Math.round(performance.now() - lastPoll),
        gen: pollGen,
        on: pollOn,
        visible,
        pip: !!pip,
        playing: view('playing'),
        pos: Math.round(posNow())
      }), soundState: () => (SFX.ctx ? SFX.ctx.state : 'none'), sfxChain: async (id, md, take = 0, pan = 0) => {
        const c = new OfflineAudioContext(2, 48000 * 2, 48000), s = c.createBufferSource(), g = c.createGain();
        g.gain.value = 1.36;
        s.buffer = id === 'wind' ? windLoop(c, md) : renderSfx(c, id, take);
        if (id === 'wind') { s.loop = true; g.gain.value = WIND[md][5] * 1.36; }
        s.connect(g).connect(panner(c, pan)).connect(/^datSpin/.test(id) ? c.destination : soundPath(c, md, c.destination));
        s.start();
        const b = await c.startRendering();
        return [Array.from(b.getChannelData(0)), Array.from(b.getChannelData(1))];
      }, sfxList: () => Object.keys(R), sfxRender: (id) => {
        const c = new OfflineAudioContext(1, 4800, 48000);
        return Array.from(renderSfx(c, id).getChannelData(0));
      }, live, ST, ui, act, keyAct, stations, refresh, view, get stage() { return stage; }, VIS,
        where(a) {
          if (!root) return null;
          const el = root.querySelector(`[data-act="${a}"]`);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height];
        },
        turn(n) { const p = stage && stage.parts[n]; return p && (p.anim ? [p.anim.playState, +p.anim.playbackRate.toFixed(3)] : [p.el.style.transform]); },
        part(n) { if (!stage || !stage.parts[n]) return null; const r = stage.parts[n].el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; } },
    };
    // fonts are warmed when Spotify is idle, so the first open is quick
    if (APP) { APP.onToggle(() => toggle()); APP.onShow(() => { if (!visible) show(); }); APP.started(); }
    else setTimeout(() => (window.requestIdleCallback || setTimeout)(() => ensureAssets()), 8000);
  }
  (function wait() {
    const s = window.Spicetify;
    if (!s || !s.Player || !s.Platform || !document.body || !window.RPE) return setTimeout(wait, 300);
    start();
  })();
})();
