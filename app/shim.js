/* The Retro Player app's stand-in for Spicetify. The player (dist/retroplayer.js, the same file Spotify runs) reads
   window.Spicetify; here every read comes from the latest state the extension in Spotify sent, and every command
   goes to Spotify through the link. The window's own moveTo/resizeTo/screenX… are answered by the app, so the
   player moves and sizes this window exactly as it does Chrome's floating window. */
(function () {
  'use strict';
  const A = window.rpApp;
  const st = { ps: null, pd: null, vol: 0.5, pvol: undefined, heart: false };
  const listeners = {};
  let linked = false, nextId = 1, port = true, offT = null, off = '';
  const pending = new Map();
  const handlers = { hidden: [], toggle: [], show: [] };

  /* ---- the window ---- */
  const B = A.bounds() || { x: 0, y: 0, w: 600, h: 300 };
  const def = (k, f) => Object.defineProperty(window, k, { configurable: true, get: f, set() {} });
  def('screenX', () => B.x); def('screenLeft', () => B.x); def('screenY', () => B.y); def('screenTop', () => B.y);
  def('outerWidth', () => B.w); def('outerHeight', () => B.h);
  // the window may be larger than the player (a see-through margin for its shadow): the page sees the player's size
  def('innerWidth', () => B.w); def('innerHeight', () => B.h);
  window.moveTo = (x, y) => { const b = A.move(x, y); if (b) Object.assign(B, b); };
  window.resizeTo = (w, h) => { const b = A.size(w, h); if (b) Object.assign(B, b); };

  /* ---- standing free: the margin round the player, its own shadow, and clicks on nothing passing through ---- */
  let shadowEl = null, through = false, roRoot = null;
  const mg = () => B.m || [0, 0, 0, 0];
  function layout() {
    const [t, r, b, l] = mg(), free = (t + r + b + l) > 0;
    document.body.style.padding = `${t}px ${r}px ${b}px ${l}px`; document.body.style.boxSizing = 'border-box';
    const root = document.querySelector('.rp-root');
    if (!free || !root) { if (shadowEl) shadowEl.style.display = 'none'; return; }
    if (!shadowEl) { shadowEl = document.createElement('div'); shadowEl.className = 'rp-cast'; shadowEl.style.cssText = 'position:fixed;pointer-events:none;z-index:0'; document.body.prepend(shadowEl); }
    if (roRoot !== root) { roRoot = root; { const ro = new ResizeObserver(soon), bk = root.querySelector('.rp-back'); ro.observe(root); if (bk) ro.observe(bk); } root.style.position = root.style.position || 'relative'; root.style.zIndex = 1; }
    // the body's shadow on the surface it stands on: under the body only (the feet cast their own), soft, falling down
    // a little more when the player stands on feet, as the light from above reaches round it
    const back = root.querySelector('.rp-back') || root, rr = back.getBoundingClientRect(), br = getComputedStyle(back).borderRadius;
    Object.assign(shadowEl.style, { display: 'block', left: rr.left + 'px', top: rr.top + 'px', width: rr.width + 'px', height: rr.height + 'px', borderRadius: br,
      // kept well inside the margin (22 px at the sides): a shadow reaching the window's edge is cut off there in a
      // hard-edged grey box. Below a player on feet, the shade on the surface is drawn with the feet themselves
      boxShadow: `0 3px 8px rgba(0,0,0,.3), 0 1px 2px rgba(0,0,0,.2)` });
  }
  // only when the player itself is put in or replaced (a change of look builds a new one): cheap, and once a frame at most
  let lq = 0; const soon = () => { if (!lq) lq = requestAnimationFrame(() => { lq = 0; layout(); }); };
  new MutationObserver(soon).observe(document.body, { childList: true });
  window.addEventListener('resize', layout);
  document.addEventListener('mousemove', (e) => {
    if (e.buttons) return;      // never in the middle of a drag
    const root = document.querySelector('.rp-root'); let on = true;
    if (root) { const r = root.getBoundingClientRect(), legs = root.querySelector('.rp-legs'), lh = legs ? legs.offsetHeight : 0;
      on = !(e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom - lh); }
    if ((mg()[1] + mg()[3]) === 0) on = false;
    if (on !== through) { through = on; A.send({ t: 'through', on }); }
  });

  /* ---- Spotify ---- */
  function call(p, a) {
    return new Promise((res, rej) => {
      if (!linked) { rej(new Error('Spotify is not connected')); return; }
      const id = nextId++;
      const t = setTimeout(() => { pending.delete(id); rej(new Error('timeout')); }, 15000);
      pending.set(id, { res, rej, t });
      A.send({ t: 'spotify', m: { t: 'call', id, p, a: a || [] } });
    });
  }
  const fire = (p) => (...a) => { call(p, a).catch(() => {}); return undefined; };
  const asy = (p) => (...a) => call(p, a);
  const emit = (n) => { for (const f of listeners[n] || []) try { f({ type: n, data: st.pd }); } catch (e) {} };
  const posNow = () => {
    const s = st.ps; if (!s || typeof s.positionAsOfTimestamp !== 'number') return 0;
    let p = s.positionAsOfTimestamp; if (!s.isPaused && typeof s.timestamp === 'number') p += Math.max(0, Date.now() - s.timestamp) * (s.speed || 1);
    return p;
  };
  window.Spicetify = {
    Player: {
      get data() { return st.pd; },
      isPlaying: () => !!(st.ps && !st.ps.isPaused && st.ps.item),
      getDuration: () => (st.ps && st.ps.duration && st.ps.duration.milliseconds) || 0,
      getProgress: posNow,
      getShuffle: () => !!(st.ps && st.ps.shuffle),
      getRepeat: () => (st.ps && typeof st.ps.repeat === 'number' ? st.ps.repeat : 0),
      getVolume: () => st.vol,
      getHeart: () => st.heart,
      setVolume: (v) => { st.vol = v; fire('Player.setVolume')(v); },
      play: fire('Player.play'), pause: fire('Player.pause'), next: fire('Player.next'), back: fire('Player.back'), seek: fire('Player.seek'),
      setShuffle: fire('Player.setShuffle'), setSmartShuffle: fire('Player.setSmartShuffle'), setRepeat: fire('Player.setRepeat'), toggleHeart: fire('Player.toggleHeart'),
      playUri: asy('Player.playUri'),
      addEventListener: (n, f) => { (listeners[n] = listeners[n] || []).push(f); },
      removeEventListener: (n, f) => { listeners[n] = (listeners[n] || []).filter((g) => g !== f); },
    },
    Platform: {
      PlayerAPI: {
        get _state() { return st.ps; },
        resume: fire('Platform.PlayerAPI.resume'), pause: fire('Platform.PlayerAPI.pause'), skipToNext: fire('Platform.PlayerAPI.skipToNext'), skipToPrevious: fire('Platform.PlayerAPI.skipToPrevious'),
        seekTo: fire('Platform.PlayerAPI.seekTo'), setShuffle: fire('Platform.PlayerAPI.setShuffle'), setSmartShuffle: fire('Platform.PlayerAPI.setSmartShuffle'), setRepeat: fire('Platform.PlayerAPI.setRepeat'),
        play: asy('Platform.PlayerAPI.play'),
      },
      PlaybackAPI: { get _volume() { return st.pvol; }, setVolume: (v) => { st.vol = v; fire('Platform.PlaybackAPI.setVolume')(v); } },
      LibraryAPI: { contains: asy('Platform.LibraryAPI.contains'), add: asy('Platform.LibraryAPI.add'), remove: asy('Platform.LibraryAPI.remove'), getContents: asy('Platform.LibraryAPI.getContents'), getTracks: asy('Platform.LibraryAPI.getTracks') },
      ConnectAPI: { getState: asy('Platform.ConnectAPI.getState'), transferPlayback: asy('Platform.ConnectAPI.transferPlayback') },
      RootlistAPI: { getContents: asy('Platform.RootlistAPI.getContents') },
      History: { push() {}, goBack() {} },
    },
    CosmosAsync: { get: asy('CosmosAsync.get'), put: asy('CosmosAsync.put') },
    getAudioData: asy('getAudioData'),
    showNotification: fire('showNotification'),
  };

  // without Spotify the deck must not play on: after a moment (it may only be starting anew) the song is taken out, and the
  // player says what is the matter
  function away() {
    clearTimeout(offT); if (linked) { if (off) { off = ''; emit('songchange'); } return; }
    offT = setTimeout(() => { if (linked) return; off = port ? 'spotify' : 'port'; st.ps = st.pd = null; st.heart = false; emit('songchange'); emit('onplaypause'); }, 2500);
  }

  /* ---- what the app tells the page ---- */
  let hello = null, helloWait = null;
  A.on((m) => {
    if (m.t === 'bounds') { Object.assign(B, m.b); layout(); }
    else if (m.t === 'nohello') { if (helloWait) helloWait(); }
    else if (m.t === 'link') { linked = !!m.on; if (!linked) for (const [id, q] of pending) { clearTimeout(q.t); q.rej(new Error('Spotify is not connected')); pending.delete(id); } away(); }
    else if (m.t === 'port') { port = !!m.on; if (off) away(); }
    else if (m.t === 'hidden' || m.t === 'toggle' || m.t === 'show') for (const f of handlers[m.t]) try { f(); } catch (e) {}
    else if (m.t === 'spotify') {
      const s = m.m || {};
      if (!linked) { linked = true; away(); }
      if (s.t === 'state' && s.s) { Object.assign(st, s.s); }
      else if (s.t === 'ev') emit(s.n);
      else if (s.t === 'ret') { const q = pending.get(s.id); if (q) { pending.delete(s.id); clearTimeout(q.t); s.ok ? q.res(s.v) : q.rej(new Error(s.v)); } }
      else if (s.t === 'hello') { if (!hello) { hello = s; if (helloWait) helloWait(); } }
    }
  });
  window.addEventListener('error', (e) => A.send({ t: 'log', s: (e.message || '') + ' ' + (e.filename || '') + ':' + (e.lineno || '') }));

  window.__RETRO_APP = {
    showWindow: (w, h, at) => A.send({ t: 'show', w, h, at: Array.isArray(at) ? at : null }),
    hideWindow: () => A.send({ t: 'hide' }),
    onHidden: (f) => handlers.hidden.push(f), onToggle: (f) => handlers.toggle.push(f), onShow: (f) => handlers.show.push(f),
    shape: () => A.send({ t: 'shape' }),
    started: () => A.send({ t: 'started' }),
    linked: () => linked, off: () => off,
    log: (t) => A.send({ t: 'log', s: String(t) }),
  };

  /* ---- start: the first time, take the settings Spotify's copy of the player already has ---- */
  const load = () => {
    if (hello && hello.settings) try { if (!localStorage.getItem('retroplayer')) localStorage.setItem('retroplayer', hello.settings); } catch (e) {}
    const s = document.createElement('script'); s.src = 'retroplayer.js'; document.head.appendChild(s);
  };
  let done = false; const go = () => { if (!done) { done = true; load(); } };
  helloWait = go; setTimeout(go, 1500);
  A.send({ t: 'hi' });
})();
