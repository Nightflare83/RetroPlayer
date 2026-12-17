// Retro Player app: runs the same player as the Spotify extension, but in its own Mac window.
// 1. window.Spicetify here is a stand-in: it mirrors Spotify's state sent by the bridge
//    and passes every command to the real Spotify through the app.
// 2. window.documentPictureInPicture here hands the player this page's own window,
//    which the app moves and sizes.
(function () {
  'use strict';
  const native = (msg) => { try { window.webkit.messageHandlers.native.postMessage(msg); } catch (e) {} };
  window.__RP_APP = window.__RP_APP || { version: 'dev' };

  /* ------------------------------------------------------------------ the window as the app sees it */
  const added = [];             // listeners the player puts on "its" window, removed when it closes
  const N = { x: 120, y: 120, w: 600, h: 260, screen: { availLeft: 0, availTop: 25, availWidth: 1440, availHeight: 875, width: 1440, height: 900 }, shown: false };
  const winProxy = new Proxy(window, {
    get(t, k) {
      switch (k) {
        case 'screenX': return N.x;
        case 'screenY': return N.y;
        case 'outerWidth': return N.w;
        case 'outerHeight': return N.h;
        case 'screen': return N.screen;
        case 'moveTo': return (x, y) => { if (dragging) return; x = Math.round(x); y = Math.round(y); if (x === N.x && y === N.y) return; N.x = x; N.y = y; native({ t: 'move', x, y }); };
        case 'resizeTo': return (w, h) => { w = Math.round(w); h = Math.round(h); N.w = w; N.h = h; native({ t: 'resize', w, h }); };
        case 'close': return () => {
          native({ t: 'hide' }); N.shown = false;
          setTimeout(() => { dispatchEvent(new Event('pagehide')); for (const [ty, fn, o] of added.splice(0)) removeEventListener(ty, fn, o); }, 0);
        };
        case 'addEventListener': return (ty, fn, o) => { added.push([ty, fn, o]); addEventListener(ty, fn, o); };
        case 'document': return document;
      }
      const v = Reflect.get(t, k);
      return typeof v === 'function' && !/^[A-Z]/.test(String(k)) ? v.bind(t) : v;
    },
  });
  Object.defineProperty(window, 'documentPictureInPicture', { configurable: true, value: {
    async requestWindow(o) {
      const w = Math.round((o && o.width) || 600), h = Math.round((o && o.height) || 260);
      N.w = w; N.h = h; native({ t: 'resize', w, h });
      return winProxy;
    },
  } });

  // pointer positions on screen, worked out from the window's place: exact even while the window is being dragged
  try {
    for (const [k, c, o] of [['screenX', 'clientX', 'x'], ['screenY', 'clientY', 'y']])
      Object.defineProperty(MouseEvent.prototype, k, { configurable: true, get() { return N[o] + this[c]; } });
  } catch (e) {}

  // dragging: the app moves the window itself, straight from the pointer, so it never lags or wobbles
  let dragging = false;
  window.__nativeDrag = { start() { if (dragging) return; dragging = true; native({ t: 'dragStart', snap: 24, gap: 8 }); } };

  /* ------------------------------------------------------------------ messages from the app */
  const pending = new Map(); let nextId = 1, linked = false, hello = null;
  const M = { data: null, vol: null, connect: null };
  const listeners = { songchange: new Set(), onplaypause: new Set() };
  window.__native = {
    frame(f) {                       // the window's place and the screen it is on, in web coordinates
      N.x = f.x; N.y = f.y; N.w = f.w; N.h = f.h;
      N.screen = { availLeft: f.ax, availTop: f.ay, availWidth: f.aw, availHeight: f.ah, width: f.sw, height: f.sh };
    },
    status(on) {
      linked = !!on;
      if (on) send({ t: 'hello' });
      else { M.data = null; for (const [, p] of pending) p.reject(new Error('Spotify is not connected')); pending.clear(); fire('songchange'); }
    },
    bridge(m) {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'state') {
        const s = m.s || {}; const old = M.data;
        M.data = s.data || null; if (typeof s.vol === 'number') M.vol = s.vol; M.connect = s.connect || null;
        const uri = (x) => (x && x.item && x.item.uri) || '';
        if (uri(old) !== uri(M.data)) fire('songchange');
        else if (!old !== !M.data || (old && M.data && old.isPaused !== M.data.isPaused)) fire('onplaypause');
      } else if (m.t === 'event') fire(m.name);
      else if (m.t === 'res') { const p = pending.get(m.id); if (p) { pending.delete(m.id); m.ok ? p.resolve(m.value) : p.reject(new Error(m.value)); } }
      else if (m.t === 'hello') hello = m;
    },
    dragEnd() {
      dragging = false;
      try { const S = window.__retro.settings; S.pipPos = [N.x, N.y]; localStorage.setItem('retroplayer', JSON.stringify(S)); } catch (e) {}
    },
    show() { appShow(); },
    hide() { try { window.__retro && window.__retro.hide(); } catch (e) {} },
    linked: () => linked,
  };
  function fire(name) { for (const f of listeners[name] || []) try { f({ type: name }); } catch (e) {} }
  function send(m) { native({ t: 'bridge', m: JSON.stringify(m) }); }
  function call(path, args, kind) {
    if (!linked) return Promise.reject(new Error('Spotify is not connected'));
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      send({ t: kind || 'call', id, path, args: args || [] });
      setTimeout(() => { if (pending.has(id)) { pending.delete(id); reject(new Error('Spotify did not answer: ' + path)); } }, 15000);
    });
  }
  const remote = (path) => (...args) => call(path, args);
  const fireAndForget = (path, local) => (...args) => { if (local) local(...args); call(path, args).catch(() => {}); };

  /* ------------------------------------------------------------------ the stand-in for Spicetify */
  const d = () => M.data;
  window.Spicetify = {
    Player: {
      get data() { return M.data; },
      play: fireAndForget('Player.play', () => { if (M.data) M.data.isPaused = false; }),
      pause: fireAndForget('Player.pause', () => { if (M.data) M.data.isPaused = true; }),
      next: fireAndForget('Player.next'), back: fireAndForget('Player.back'),
      seek: fireAndForget('Player.seek', (ms) => { if (M.data) { M.data.positionAsOfTimestamp = ms; M.data.timestamp = Date.now(); } }),
      setVolume: fireAndForget('Player.setVolume', (v) => { M.vol = v; }),
      setShuffle: fireAndForget('Player.setShuffle'), setRepeat: fireAndForget('Player.setRepeat'),
      setSmartShuffle: fireAndForget('Player.setSmartShuffle'), toggleHeart: fireAndForget('Player.toggleHeart'),
      playUri: remote('Player.playUri'),
      isPlaying: () => !!(d() && !d().isPaused && d().item),
      getVolume: () => (typeof M.vol === 'number' ? M.vol : 0.5),
      getProgress: () => 0, getDuration: () => 0, getShuffle: () => !!(d() && d().shuffle), getRepeat: () => (d() && d().repeat) || 0, getHeart: () => false,
      addEventListener(name, f) { (listeners[name] || (listeners[name] = new Set())).add(f); },
      removeEventListener(name, f) { listeners[name] && listeners[name].delete(f); },
    },
    Platform: {
      PlayerAPI: {
        get _state() { return M.data; },
        resume: fireAndForget('Platform.PlayerAPI.resume'), pause: fireAndForget('Platform.PlayerAPI.pause'),
        skipToNext: fireAndForget('Platform.PlayerAPI.skipToNext'), skipToPrevious: fireAndForget('Platform.PlayerAPI.skipToPrevious'),
        seekTo: fireAndForget('Platform.PlayerAPI.seekTo'), setShuffle: fireAndForget('Platform.PlayerAPI.setShuffle'),
        setRepeat: fireAndForget('Platform.PlayerAPI.setRepeat'), setSmartShuffle: fireAndForget('Platform.PlayerAPI.setSmartShuffle'),
        play: remote('Platform.PlayerAPI.play'),
      },
      PlaybackAPI: { get _volume() { return M.vol; }, setVolume: fireAndForget('Platform.PlaybackAPI.setVolume', (v) => { M.vol = v; }) },
      ConnectAPI: { get state() { return M.connect; }, getState: remote('Platform.ConnectAPI.getState'), transferPlayback: remote('Platform.ConnectAPI.transferPlayback') },
      LibraryAPI: { contains: remote('Platform.LibraryAPI.contains'), add: remote('Platform.LibraryAPI.add'), remove: remote('Platform.LibraryAPI.remove'), getContents: remote('Platform.LibraryAPI.getContents'), getTracks: remote('Platform.LibraryAPI.getTracks') },
      RootlistAPI: { getContents: remote('Platform.RootlistAPI.getContents') },
    },
    CosmosAsync: { get: remote('CosmosAsync.get'), put: remote('CosmosAsync.put') },
    getAudioData: remote('getAudioData'),
    showNotification: (t) => toast(t),
  };

  /* ------------------------------------------------------------------ short notices, shown on the player itself */
  let toastEl = null, toastT = 0;
  function toast(text) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      Object.assign(toastEl.style, { position: 'fixed', left: '50%', bottom: '10px', transform: 'translateX(-50%)', zIndex: 99, maxWidth: '86%', padding: '6px 12px', borderRadius: '6px',
        background: 'rgba(12,12,14,.88)', color: '#ece7dd', font: '500 12px/1.35 Jost, system-ui, sans-serif', letterSpacing: '.02em', boxShadow: '0 4px 14px rgba(0,0,0,.5)', pointerEvents: 'none', opacity: 0, transition: 'opacity .2s' });
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = String(text); toastEl.style.opacity = 1;
    clearTimeout(toastT); toastT = setTimeout(() => { toastEl.style.opacity = 0; }, 3200);
  }

  /* ------------------------------------------------------------------ settings live in the app, so they survive anything */
  try {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { set.call(this, k, v); if (this === window.localStorage && k === 'retroplayer') native({ t: 'settings', v: String(v) }); };
  } catch (e) {}

  /* ------------------------------------------------------------------ frame watch: shown in the diagnostics (Shift+D) */
  const FW = { on: false, last: 0, frames: 0, dropped: 0, worst: 0, since: 0, asked: 0, fps: 0, cnt: 0, t0: 0 };
  function frameLoop(now) {
    if (performance.now() - FW.asked > 3000) { FW.on = false; return; }
    if (FW.last && document.visibilityState === 'visible') {
      const dt = now - FW.last; FW.frames++; FW.cnt++;
      if (dt > 25) { FW.dropped += Math.max(1, Math.round(dt / 16.67) - 1); }
      if (dt > FW.worst) FW.worst = dt;
      if (now - FW.t0 >= 1000) { FW.fps = FW.cnt; FW.cnt = 0; FW.t0 = now; }
    }
    FW.last = now; requestAnimationFrame(frameLoop);
  }
  window.__frameStats = () => {
    FW.asked = performance.now();
    if (!FW.on) { FW.on = true; FW.last = 0; FW.frames = 0; FW.dropped = 0; FW.worst = 0; FW.since = performance.now(); FW.t0 = performance.now(); requestAnimationFrame(frameLoop); }
    const secs = Math.round((performance.now() - FW.since) / 1000);
    return `\nscreen frames ${FW.fps}/s   dropped ${FW.dropped} in ${secs} s   longest gap ${Math.round(FW.worst)} ms   Spotify ${linked ? 'connected' : 'not connected'}`;
  };
  window.__frameReset = () => { FW.on = false; };

  /* ------------------------------------------------------------------ open the player as soon as it is ready */
  let showing = false;
  async function appShow() {
    if (showing) return; showing = true;
    try {
      for (let i = 0; i < 200 && !(window.__retro && window.__retro.show); i++) await new Promise((r) => setTimeout(r, 50));
      if (!window.__retro.isOpen()) await window.__retro.show();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      native({ t: 'reveal' });
      N.shown = true;
    } finally { showing = false; }
  }
  window.addEventListener('keydown', (e) => { if (e.metaKey && (e.key === 'w' || e.key === 'W')) { e.preventDefault(); try { window.__retro.hide(); } catch (x) {} } }, true);
  native({ t: 'ready' });
})();
