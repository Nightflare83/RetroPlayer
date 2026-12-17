// Retro Player bridge (Spicetify extension). Written by the Retro Player app with its own key.
// It connects only to the Retro Player app on this Mac (127.0.0.1) and lets it read what is
// playing and steer Spotify. It does nothing while the app is closed but try again quietly.
(function retroBridge() {
  const PORT = __PORT__, KEY = '__KEY__', VERSION = 1;
  const S = () => window.Spicetify;
  if (!S() || !S().Player || !S().Platform || !document.body) { setTimeout(retroBridge, 400); return; }
  if (window.__retroBridge) return;

  // only these parts of Spicetify may be used from outside, and only these addresses fetched
  const PATHS = /^(Player\.[A-Za-z]+|Platform\.(PlayerAPI|PlaybackAPI|ConnectAPI|LibraryAPI|RootlistAPI)\.[A-Za-z]+|CosmosAsync\.(get|put)|getAudioData|showNotification)$/;
  const URLS = /^(https:\/\/spclient\.wg\.spotify\.com\/|https:\/\/api\.spotify\.com\/v1\/me\/player|sp:\/\/core-collection\/)/;

  let ws = null, wait = 1000, lastSent = '', timer = 0, soon = 0;

  function plain(v, depth) {
    // a copy that can travel as text: no functions, no loops, nothing too deep
    const seen = new WeakSet();
    return JSON.stringify(v, function (k, x) {
      if (typeof x === 'function' || typeof x === 'symbol') return undefined;
      if (typeof x === 'bigint') return Number(x);
      if (x && typeof x === 'object') { if (seen.has(x)) return undefined; seen.add(x); }
      return x;
    });
  }
  function rawState() {
    const s = S();
    for (const c of [s.Player && s.Player.data, s.Platform && s.Platform.PlayerAPI && s.Platform.PlayerAPI._state])
      if (c && typeof c === 'object' && ('isPaused' in c || 'item' in c)) return c;
    return null;
  }
  function volume() {
    try { const v = S().Player.getVolume(); if (typeof v === 'number' && !isNaN(v)) return v; } catch (e) {}
    try { const v = S().Platform.PlaybackAPI._volume; if (typeof v === 'number') return v; } catch (e) {}
    return null;
  }
  function connectState() { try { return S().Platform.ConnectAPI.state || null; } catch (e) { return null; } }
  function send(o) { if (ws && ws.readyState === 1) try { ws.send(typeof o === 'string' ? o : plain(o)); } catch (e) {} }
  function pushState(force) {
    if (!ws || ws.readyState !== 1) return;
    const body = plain({ data: rawState(), vol: volume(), connect: connectState() });
    if (!force && body === lastSent) return;
    lastSent = body;
    send('{"t":"state","s":' + body + '}');
  }
  function pushSoon() { clearTimeout(soon); soon = setTimeout(() => pushState(false), 140); }

  async function handle(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') { send({ t: 'hello', v: VERSION, settings: (() => { try { return localStorage.getItem('retroplayer'); } catch (e) { return null; } })() }); pushState(true); return; }
    if (m.t !== 'call' && m.t !== 'get') return;
    const reply = (ok, value) => send({ t: 'res', id: m.id, ok, value: ok ? value : String(value) });
    try {
      if (typeof m.path !== 'string' || !PATHS.test(m.path)) throw new Error('not allowed: ' + m.path);
      const args = Array.isArray(m.args) ? m.args : [];
      if (/^CosmosAsync\./.test(m.path) && !URLS.test(String(args[0] || ''))) throw new Error('address not allowed');
      const parts = m.path.split('.'); let parent = S();
      for (let i = 0; i < parts.length - 1; i++) { parent = parent && parent[parts[i]]; }
      const last = parts[parts.length - 1];
      if (!parent) throw new Error('missing ' + m.path);
      if (m.t === 'get') { reply(true, JSON.parse(plain(parent[last]) || 'null')); return; }
      if (typeof parent[last] !== 'function') throw new Error('not a function: ' + m.path);
      let r = parent[last].apply(parent, args);
      if (r && typeof r.then === 'function') r = await r;
      reply(true, r === undefined ? null : JSON.parse(plain(r) || 'null'));
    } catch (e) { reply(false, (e && e.message) || e); }
    if (/^(Player|Platform\.(PlayerAPI|PlaybackAPI|ConnectAPI))\./.test(m.path || '')) pushSoon();
  }

  function connect() {
    try { ws = new WebSocket('ws://127.0.0.1:' + PORT, ['rp-' + KEY]); }
    catch (e) { ws = null; return retry(); }
    ws.onopen = () => { wait = 1000; lastSent = ''; clearInterval(timer); timer = setInterval(() => pushState(false), 1000); };
    ws.onmessage = (e) => { let m = null; try { m = JSON.parse(e.data); } catch (x) {} handle(m); };
    ws.onclose = () => { clearInterval(timer); ws = null; retry(); };
    ws.onerror = () => {};
  }
  function retry() { setTimeout(connect, wait); wait = Math.min(Math.round(wait * 1.6), 10000); }

  for (const ev of ['songchange', 'onplaypause']) {
    try { S().Player.addEventListener(ev, () => { pushState(false); send({ t: 'event', name: ev }); }); } catch (e) {}
  }
  window.__retroBridge = { version: VERSION, connected: () => !!(ws && ws.readyState === 1) };
  connect();
})();
