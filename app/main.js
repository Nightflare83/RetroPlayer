// Retro Player for the Mac: the player in a window of its own. No frame, a see-through background, any size, above
// other windows. Spotify is reached through the Retro Player extension inside Spotify, which connects to the small
// server here (this computer only, Spotify's pages only).
'use strict';
const { app, BrowserWindow, ipcMain, screen, Menu, powerSaveBlocker } = require('electron');
const http = require('http');
const { execFile } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = 47391;
const LOG = path.join(app.getPath('userData'), 'retroplayer.log');
function log(...a) { try { fs.appendFileSync(LOG, new Date().toISOString() + ' ' + a.join(' ') + '\n'); } catch (e) {} }

try { if (fs.statSync(LOG).size > 512 * 1024) fs.writeFileSync(LOG, fs.readFileSync(LOG, 'utf8').slice(-64 * 1024)); } catch (e) {}      // the log keeps its recent part only
log('start', app.getVersion(), process.argv.slice(1).join(' '));
// a second copy (opened again while one is already running) only wakes the first one, which shows the player
if (!app.requestSingleInstanceLock()) { log('already running: handed over to it'); app.quit(); return; }
process.on('uncaughtException', (e) => log('error', e && e.stack || e));
app.setAsDefaultProtocolClient('retroplayer');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// the player is always on screen while it is shown: macOS must never decide it is covered or idle and stop drawing it
// (the meters and the scrolling title froze after a change of size)
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
let napBlock = null;      // and no App Nap while it is shown
const awake = (on) => { try { if (on && napBlock == null) napBlock = powerSaveBlocker.start('prevent-app-suspension'); else if (!on && napBlock != null) { powerSaveBlocker.stop(napBlock); napBlock = null; } } catch (e) {} };

let win = null, ready = false, wantShow = false;
// Free-standing (the default): the window is a little larger than the player, all of it see-through, so the player
// casts its own shadow and stands on its feet with nothing round it. macOS's shadow (which traces the whole window
// rectangle) is off, and clicks on the empty margin pass through to whatever is behind. "Classic Window" in the menu
// brings back the window exactly the player's size, with macOS's own shadow.
const PREFS = path.join(app.getPath('userData'), 'prefs.json');
let prefs = {}; try { prefs = JSON.parse(fs.readFileSync(PREFS, 'utf8')); } catch (e) {}
const savePrefs = () => { try { fs.writeFileSync(PREFS, JSON.stringify(prefs)); } catch (e) {} };
const FREE_M = { t: 0, r: 22, b: 34, l: 22 };      // no top margin: macOS keeps a window below the menu bar
const M = () => (prefs.classic ? { t: 0, r: 0, b: 0, l: 0 } : FREE_M);
// opened at login, the app waits out of sight until the player is asked for
// (the installer's login item, ~/Library/LaunchAgents/com.nightflare.retroplayer.plist, opens it with --hidden)
const atLogin = () => process.argv.includes('--hidden');

function createWindow() {
  win = new BrowserWindow({
    width: 600, height: 300, show: false, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: !!prefs.classic,
    resizable: false, maximizable: false, fullscreenable: false, roundedCorners: false, alwaysOnTop: true,
    title: 'Retro Player', acceptFirstMouse: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false, spellcheck: false },
  });
  win.setAlwaysOnTop(true, 'floating');
  // on every desktop, as Chrome's floating window is (and without Electron's habit of switching the Dock icon on
  // here, which fought the hidden start at login)
  win.setVisibleOnAllWorkspaces(true, { skipTransformProcessType: true });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.on('moved', () => sendBounds());
  // after a change of size the whole page is drawn again at once (a see-through window on macOS can otherwise keep
  // showing its last picture), and the window's shadow follows the player's own outline, drawer and all
  win.on('resize', () => {
    sendBounds();
    try { win.webContents.invalidate(); } catch (e) {}
    setTimeout(() => { try { if (!win.isDestroyed()) win.webContents.invalidate(); } catch (e) {} }, 120);
    reshadow();
  });
  // Cmd+W and Cmd+Q hide the player; Option+Cmd+Q (or the menu) quits
  win.on('close', (e) => { if (!app.quitting) { e.preventDefault(); hideWindow(); } });
  win.webContents.on('render-process-gone', (e, d) => { log('renderer gone', d.reason); setTimeout(() => { if (!app.quitting) win.reload(); }, 1000); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}
// the shadow is worked out from what the window shows, so it is worked out again once the new picture is really there
let shT = [];
function reshadow() {
  if (process.platform !== 'darwin' || !prefs.classic) return;      // (standing free, the page draws the shadow)
  shT.forEach(clearTimeout);
  shT = [0, 160, 600].map((ms) => setTimeout(() => { try { if (win && !win.isDestroyed()) win.invalidateShadow(); } catch (e) {} }, ms));
}
// the page only ever deals in the player's own rectangle; the margin round it is the app's business
const bounds = () => { const b = win.getBounds(), m = M(); return { x: b.x + m.l, y: b.y + m.t, w: b.width - m.l - m.r, h: b.height - m.t - m.b, m: [m.t, m.r, m.b, m.l] }; };
const setPlayer = (x, y, w, h) => { const m = M(); win.setBounds({ x: Math.round(x - m.l), y: Math.round(y - m.t), width: Math.round(w + m.l + m.r), height: Math.round(h + m.t + m.b) }); };
function setClassic(on) {
  const b = bounds(); prefs.classic = !!on; savePrefs();
  try { win.setHasShadow(!!on); win.setIgnoreMouseEvents(false); } catch (e) {}
  setPlayer(b.x, b.y, b.w, b.h); sendBounds(); reshadow();
  log('classic window', !!on);
}
function sendBounds() { if (win && !win.isDestroyed()) win.webContents.send('rp', { t: 'bounds', b: bounds() }); }
function showPlayer() { wantShow = true; if (ready) win.webContents.send('rp', { t: 'show' }); }
function togglePlayer() { if (ready) win.webContents.send('rp', { t: 'toggle' }); else wantShow = true; }
function hideWindow() {
  wantShow = false;      // (a page that has to start again while hidden stays hidden)
  if (!win || !win.isVisible()) return;
  win.hide(); if (app.dock) app.dock.hide(); awake(false);
  win.webContents.send('rp', { t: 'hidden' });
  spotifySend({ t: 'want', on: false });
}

// ---- what the page asks of its window (answered at once, so the page always knows where its window is) ----
ipcMain.on('rp-sync', (e, m) => {
  if (!win || e.sender !== win.webContents) { e.returnValue = null; return; }
  const b = win.getBounds();
  if (m.t === 'bounds') { e.returnValue = bounds(); return; }
  const p = bounds();
  if (m.t === 'move') setPlayer(m.x, m.y, p.w, p.h);
  if (m.t === 'size') setPlayer(p.x, p.y, Math.max(40, m.w), Math.max(20, m.h));
  e.returnValue = bounds();
});
ipcMain.on('rp', (e, m) => {
  if (!win || e.sender !== win.webContents) return;
  if (m.t === 'hi') {
    win.webContents.send('rp', { t: 'port', on: portOk }); win.webContents.send('rp', { t: 'link', on: !!spotify });
    if (spotify) { if (lastHello) win.webContents.send('rp', { t: 'spotify', m: lastHello }); if (lastState) win.webContents.send('rp', { t: 'spotify', m: lastState }); }
    else win.webContents.send('rp', { t: 'nohello' });
  }
  else if (m.t === 'started') { ready = true; if (wantShow) win.webContents.send('rp', { t: 'show' }); }
  else if (m.t === 'show') {
    const b = bounds(), w = Math.round(m.w), h = Math.round(m.h);
    let x = b.x, y = b.y;
    if (Array.isArray(m.at)) { x = m.at[0]; y = m.at[1]; }
    else if (!win.__placed) { const a = screen.getPrimaryDisplay().workArea; x = a.x + Math.round((a.width - w) / 2); y = a.y + Math.round((a.height - h) / 2); }
    // a remembered place on a screen that is no longer there comes back onto one that is
    const a = screen.getDisplayMatching({ x, y, width: w, height: h }).workArea;
    x = Math.min(Math.max(x, a.x), a.x + a.width - Math.min(w, a.width)); y = Math.min(Math.max(y, a.y), a.y + a.height - Math.min(h, a.height));
    win.__placed = true;
    setPlayer(x, y, w, h);
    if (app.dock) app.dock.show();
    wantShow = true; win.show(); win.focus(); awake(true);
    spotifySend({ t: 'want', on: true });
  }
  else if (m.t === 'shape') reshadow();
  else if (m.t === 'hide') hideWindow();
  // the pointer over the empty margin: clicks there go to the window behind (the pointer is still followed, to take them back)
  else if (m.t === 'through') { try { win.setIgnoreMouseEvents(!!m.on && !prefs.classic, { forward: true }); } catch (e) {} }
  else if (m.t === 'spotify') spotifySend(m.m);
  else if (m.t === 'log') log('page:', String(m.s).slice(0, 2000));
});

// ---- the link to Spotify: a WebSocket server on this computer only, for Spotify's own pages ----
let spotify = null;
const spotifyOrigin = (o) => { if (process.env.RETROPLAYER_TEST_ORIGIN && o === process.env.RETROPLAYER_TEST_ORIGIN) return true; return /^(https|sp):\/\/[a-z0-9-]+\.app\.spotify\.com$/.test(o); };      // the pages inside Spotify's own app (xpui.app, login.app...), never a website
function spotifySend(m) { if (spotify) wsSend(spotify, JSON.stringify(m)); }
let lastHello = null, lastState = null;      // for a page that (re)loads while Spotify is already connected
function fromSpotify(text) {
  let m; try { m = JSON.parse(text); } catch (e) { return; }
  if (m.t === 'hello') lastHello = m; else if (m.t === 'state') lastState = m;
  if (m.t === 'toggle') togglePlayer();
  else if (m.t === 'show') showPlayer();
  if (win && !win.isDestroyed()) win.webContents.send('rp', { t: 'spotify', m });
}
function onUpgrade(req, sock) {
  const origin = req.headers.origin || '';
  if (!spotifyOrigin(origin) || req.url !== '/spotify' || !req.headers['sec-websocket-key']) { log('refused a connection from', JSON.stringify(origin.slice(0, 100))); sock.destroy(); return; }
  sock.on('error', () => {}); mine(sock.remotePort, (yes) => { if (yes && !sock.destroyed) join(req, sock, origin); else { log('refused Spotify of another user of this Mac'); sock.destroy(); } });
}
// two people can be logged in on one Mac, and this address is the same for both. macOS shows a program only its own
// user's connections: one that is not in the list belongs to somebody else
function mine(port, then) {
  if (process.platform !== 'darwin') return then(true);
  execFile('/usr/sbin/lsof', ['-nP', '-a', '-u', String(process.getuid()), '-iTCP@localhost:' + PORT, '-sTCP:ESTABLISHED', '-Fn'], { timeout: 4000 }, (e, out) => {
    if (e && e.code !== 1) { log('lsof', e.code || e.signal || e.message); return then(true); }      // (it could not be asked)
    then(String(out).split('\n').some((l) => l.includes(':' + port + '->')));
  });
}
function join(req, sock, origin) {
  const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  sock.setNoDelay(true);
  if (spotify) try { spotify.destroy(); } catch (e) {}
  spotify = sock; log('Spotify connected from', origin);
  if (win && !win.isDestroyed()) win.webContents.send('rp', { t: 'link', on: true });
  if (win && win.isVisible()) spotifySend({ t: 'want', on: true });
  let buf = Buffer.alloc(0), parts = [], held = 0;
  sock.on('data', (d) => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      if (buf.length < 2) return;
      const fin = buf[0] & 0x80, op = buf[0] & 0x0f, masked = buf[1] & 0x80;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (held + len > 16 * 1024 * 1024) { log('refused a message of', held + len); sock.destroy(); return; }
      const mk = masked ? 4 : 0;
      if (buf.length < off + mk + len) return;
      let p = buf.subarray(off + mk, off + mk + len);
      if (masked) { const k = buf.subarray(off, off + 4); p = Buffer.from(p); for (let i = 0; i < p.length; i++) p[i] ^= k[i & 3]; }
      buf = buf.subarray(off + mk + len);
      if (op === 8) { try { sock.end(Buffer.from([0x88, 0])); } catch (e) {} return; }
      if (op === 9) { wsFrame(sock, 10, p); continue; }
      if (op === 10) continue;
      parts.push(p); held += p.length;
      if (fin) { const text = Buffer.concat(parts).toString('utf8'); parts = []; held = 0; fromSpotify(text); }
    }
  });
  const gone = () => { if (spotify === sock) { spotify = null; log('Spotify disconnected'); if (win && !win.isDestroyed()) win.webContents.send('rp', { t: 'link', on: false }); } };
  sock.on('close', gone); sock.on('error', gone);
}
function wsFrame(sock, op, p) {
  const n = p.length, h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : Buffer.concat([Buffer.from([0x80 | op, 127]), (() => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(n)); return b; })()]);
  try { sock.write(Buffer.concat([h, p])); } catch (e) {}
}
const wsSend = (sock, text) => wsFrame(sock, 1, Buffer.from(text, 'utf8'));
let portOk = true; function portFree(on) { portOk = on; if (win && !win.isDestroyed()) win.webContents.send('rp', { t: 'port', on }); }
function listen(host) {
  const srv = http.createServer((req, res) => { res.writeHead(404); res.end(); });
  srv.on('upgrade', onUpgrade);
  // taken (another user's Retro Player, or some other program): say so, and look again now and then
  srv.on('listening', () => { if (host === '127.0.0.1') portFree(true); });
  srv.on('error', (e) => { if (srv.said !== e.code) log('server', host, srv.said = e.code || e.message); if (host === '127.0.0.1') portFree(false); if (e.code === 'EADDRINUSE') setTimeout(() => srv.listen(PORT, host), 5000); });
  srv.listen(PORT, host);
}

// ---- the app ----
app.on('second-instance', (e, argv) => { log('opened again'); showPlayer(); });
app.on('open-url', (e, url) => { e.preventDefault(); log('asked by Spotify to open'); if (app.isReady()) showPlayer(); else wantShow = true; });
const t0 = Date.now();
app.on('activate', () => { if (!(atLogin() && Date.now() - t0 < 4000)) { log('opened from the Dock or Finder'); showPlayer(); } });
app.on('before-quit', () => { app.quitting = true; log('quit'); });
app.on('child-process-gone', (e, d) => log('helper gone', d.type, d.reason, d.exitCode));
app.whenReady().then(() => {
  listen('127.0.0.1'); listen('::1');
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    // Cmd+Q hides the player too: the app keeps waiting out of sight, so Spotify's cassette icon always finds it at
    // once (Cmd+Q meant for Spotify while the player had the focus used to close the app itself)
    { label: 'Retro Player', submenu: [{ role: 'about' }, { type: 'separator' }, { label: 'Hide Player', accelerator: 'CmdOrCtrl+W', click: () => hideWindow() },
      { label: 'Hide Player', accelerator: 'CmdOrCtrl+Q', visible: false, acceleratorWorksWhenHidden: true, click: () => hideWindow() },
      { type: 'separator' }, { label: 'Classic Window', type: 'checkbox', checked: !!prefs.classic, click: (it) => setClassic(it.checked) },
      { type: 'separator' }, { label: 'Quit Retro Player', accelerator: 'Alt+CmdOrCtrl+Q', click: () => app.quit() }] },
    { role: 'editMenu' },
  ]));
  createWindow();
  if (!atLogin()) wantShow = true;
  else if (app.dock) app.dock.hide();
});
app.on('window-all-closed', () => {});
