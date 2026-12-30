const { _electron, chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
// The Retro Player app (app/), tested against the Spotify stand-in (harness.html) with the real Electron:
//   xvfb-run -a -s "-screen 0 1920x1080x24" node tools/app_test.js
// Needs Electron 45.8.2 once:  npm i --prefix /tmp/rp-electron electron@45.8.2   (or ELECTRON=/path/to/electron)
const os = require('os');
const ROOT = path.resolve(__dirname, '../..');
const S = fs.mkdtempSync(path.join(os.tmpdir(), 'rp-app-'));
const ELECTRON = process.env.ELECTRON || '/tmp/rp-electron/node_modules/electron/dist/electron';
fs.cpSync(path.join(ROOT, 'app'), S + '/appt', { recursive: true });
fs.copyFileSync(path.join(ROOT, 'dist/retroplayer.js'), S + '/appt/retroplayer.js');
fs.cpSync(path.join(ROOT, 'dist/3d'), S + '/appt/3d', { recursive: true });
fs.mkdirSync(S + '/home');
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'text/javascript' }); r.end(d); }); }).listen(8765);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = [];
  const ok = (c, m, x) => { out.push((c ? 'PASS ' : 'FAIL ') + m + (x !== undefined ? '  [' + JSON.stringify(x) + ']' : '')); };
  const br = await chromium.launch();
  const sp = await br.newPage();
  await sp.goto('http://localhost:8765/player/harness.html');
  const app = await _electron.launch({ executablePath: ELECTRON, args: ['--no-sandbox', S + '/appt'], env: { ...process.env, RETROPLAYER_TEST_ORIGIN: 'http://localhost:8765', HOME: S + '/home' } });
  const w = await app.firstWindow();
  const errs = []; w.on('pageerror', (e) => errs.push(e.message)); w.on('console', (m) => { if (m.type() === 'error') errs.push(m.text() + ' ' + (m.location().url || '').split('/').slice(-2).join('/')); });
  await sp.waitForFunction(() => window.__retro && window.__retro.link().ok, null, { timeout: 30000 });
  ok(true, 'Spotify side connects to the app');
  await w.waitForFunction(() => window.__retro && window.__retro.isOpen() && window.__retro._internals.stage, null, { timeout: 30000 });
  ok(true, 'App opens the player on its own');
  const vis = await app.evaluate(({ BrowserWindow }) => { const b = BrowserWindow.getAllWindows()[0]; return { v: b.isVisible(), b: b.getBounds(), top: b.isAlwaysOnTop() }; });
  const inner = await w.evaluate(() => [innerWidth, innerHeight]);
  ok(vis.v && vis.top, 'Window shown, above other windows', vis);
  // the player is its body and, in the app, the feet it stands on (in a clear band below it)
  const dims = await w.evaluate(() => { const s = window.__retro._internals.stage, f = s.legsEl ? s.legsEl.getBoundingClientRect().height : 0; return [Math.round(s.D.w * s.sc), Math.round(s.D.h * s.sc + f), f > 0]; });
  ok(Math.abs(inner[0] - dims[0]) <= 1 && Math.abs(inner[1] - dims[1]) <= 1 && dims[2], 'Window is exactly the player, feet included', { inner, dims });
  // the window is clear wherever the player is not: under the body between the feet, and outside its corners; the feet go
  // down with the drawer. Read from the window's own picture (Playwright's screenshots paint over what is clear)
  // (points are the player's own: the margin round it is added here; the faint shade on the surface may show, never a solid)
  const alpha = async (pts) => { const q = await w.evaluate((pts) => { const r = document.querySelector('.rp-root').getBoundingClientRect(); return pts.map(([x, y]) => [Math.round(r.left + (x > 0 && x < 1 ? x * r.width : x)), Math.round(y < 0 ? r.bottom + y : r.top + y)]); }, pts); return alphaAt(q); };
  const alphaAt = (pts) => app.evaluate(async ({ BrowserWindow }, pts) => { const im = await BrowserWindow.getAllWindows()[0].webContents.capturePage(), z = im.getSize(), b = im.toBitmap(); return pts.map(([x, y]) => b[(y * z.width + x) * 4 + 3]); }, pts);
  for (const [model, r] of [['silver', 0], ['black84', 0], ['dat', 0], ['bauhaus', 3]]) {
    await w.evaluate((m) => window.__retro.setLook({ form: 'M', model: m }), model); await sleep(700);
    const under = model === 'bauhaus' ? 8 : .5, a = await alpha([[under, -3], [.5, 40], ...(r ? [[r, r]] : [])]);
    ok(a[0] < 90 && a[1] === 255 && (!r || a[2] < 90), 'Clear under the body' + (r ? ' and outside its corners' : '') + ': ' + model, a);
  }
  const feet = () => w.evaluate(() => { const s = window.__retro._internals.stage, r = s.root.getBoundingClientRect(), f = s.legsEl.getBoundingClientRect(); return [Math.round(f.top - r.top), Math.round(s.D.h * s.sc), Math.round(f.bottom - innerHeight)]; });
  const f0 = await feet(); await w.evaluate(() => window.__retro._internals.act('drawer')); await sleep(900);
  const f1 = await feet(), a1 = await alpha([[8, -3], [.5, -40]]); await w.evaluate(() => window.__retro._internals.act('drawer')); await sleep(900);
  const f2 = await feet();
  ok(Math.abs(f0[0] - f0[1]) <= 1 && f1[0] > f0[0] + 100 && Math.abs(f1[2]) <= 1 && String(f2) === String(f0) && a1[0] < 90 && a1[1] === 255, 'The feet go down with the drawer and come back', { f0, f1, f2, a1 });
  await w.evaluate(() => window.__retro.setLook({ form: 'M', model: 'silver' })); await sleep(300);
  await sleep(800);
  const t = await w.evaluate(() => window.__retro._internals.live.track.title);
  ok(/Windowlicker/.test(t || ''), 'Shows what Spotify plays', t);
  // press play in the app
  const pc = await w.evaluate(() => window.__retro._internals.where('key:play'));
  await w.mouse.click(pc[0], pc[1]); await sleep(700);
  const log1 = await sp.evaluate(() => LOG.slice(-5));
  ok(log1.includes('play'), 'Play in the app plays in Spotify', log1);
  await sleep(500);
  ok(await w.evaluate(() => window.__retro._internals.view('playing')), 'App sees Spotify playing');
  // next from Spotify reaches the app
  await sp.evaluate(() => Spicetify.Player.next()); await sleep(600);
  const t2 = await w.evaluate(() => window.__retro._internals.live.track.title);
  ok(/Teardrop/.test(t2 || ''), 'A new song in Spotify shows in the app', t2);
  // the size button stays under the pointer, three presses one after the other
  const sb = await w.evaluate(async () => { const I = window.__retro._internals, z = (ms) => new Promise((r) => setTimeout(r, ms)), at = () => { const b = document.querySelector('.rp-root [data-act="size:+"]').getBoundingClientRect(); return [Math.round(screenX + b.x + b.width / 2), Math.round(screenY + b.y + b.height / 2)]; };
    await window.__retro.setLook({ size: 1 }); window.moveTo(300, 200); await z(700); I.act('drawer'); await z(1200); const o = [at()]; for (let i = 0; i < 3; i++) { I.act('size:+'); await z(1100); o.push(at()); } const s = I.stage.sc; I.act('drawer'); await z(900); return { o, s }; });
  ok(sb.s > 1.25 && sb.o.every((p) => Math.abs(p[0] - sb.o[0][0]) <= 3 && Math.abs(p[1] - sb.o[0][1]) <= 3), 'The size button stays under the pointer while the player grows', sb);
  // size 200 %
  const big = await w.evaluate(async () => { await window.__retro.setLook({ size: 2 }); await new Promise((r) => setTimeout(r, 900)); const s = window.__retro._internals.stage; return { sc: s.sc, inner: [innerWidth, innerHeight], want: [Math.round(s.D.w * s.sc), Math.round(s.D.h * s.sc)], scr: [screen.availWidth, screen.availHeight] }; });
  ok(Math.abs(big.inner[0] - big.want[0]) <= 1, 'Grows past 140 % (to 200 % where the screen allows)', big);
  // drag the window
  const b0 = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds());
  await w.evaluate(() => window.moveTo(screenX - 37, screenY + 21));
  const b1 = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds());
  ok(b1.x === b0.x - 37 && b1.y === b0.y + 21, 'Moves its own window', [b0, b1]);
  // speakers (an answer that comes back from Spotify)
  const dev = await w.evaluate(async () => { const r = await Spicetify.Platform.LibraryAPI.contains('spotify:track:2'); return r; });
  ok(dev !== undefined, 'Questions to Spotify come back', dev);
  // toggle from Spotify's icon
  await sp.click('#fakeapp'); await sleep(800);
  const v2 = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible());
  ok(!v2 && !(await w.evaluate(() => window.__retro.isOpen())), 'Spotify icon hides the app player');
  ok(!(await sp.evaluate(() => window.__retro.isOpen())), 'and opens no floating window in Spotify');
  await sp.click('#fakeapp'); await sleep(1500);
  const v3 = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible());
  ok(v3 && await w.evaluate(() => window.__retro.isOpen()), 'and shows it again');
  await w.screenshot({ path: process.env.OUT || '/tmp/rp_app.png' });
  // the meters and the scrolling title keep going through every change of form and size, on every player
  const alive = () => w.evaluate(async () => {
    const st = window.__retro._internals.stage;
    const sig = () => Object.entries(st.parts).filter(([n]) => /bars|needle|levelPointer|^spec$/.test(n)).map(([n, p]) => { if (p.el.tagName === 'CANVAS') { const d = p.el.getContext('2d').getImageData(0, 0, p.el.width, p.el.height).data; let t = 0; for (let i = 3; i < d.length; i += 4) t += d[i]; return t; } return p.el.style.transform; }).join(';');
    const a = sig(); let moved = false; for (let i = 0; i < 12 && !moved; i++) { await new Promise((r) => setTimeout(r, 190)); if (sig() !== a) moved = true; }      // two moments alone can show the same bars by chance
    const mq = Object.values(st.parts).filter((p) => p.anim && p.l && p.l.marquee);
    return { meters: st.D && window.__retro.settings.form !== 'S' ? moved && a !== '' : true, scroll: mq.length > 0 && mq.every((p) => p.anim.playState === 'running') };
  });
  const bad = [];
  for (const md of ['silver', 'black84', 'bauhaus', 'dat']) {
    await w.evaluate((md) => window.__retro.setLook({ model: md, size: 1.2 }), md); await sleep(1500);
    for (const step of ['form:L', 'form:M', 'form:S', 'form:M', 'size:1.6', 'size:1', 'size:1.2']) {
      await w.evaluate((s) => { const [k, v] = s.split(':'); return k === 'form' ? window.__retro._internals.act(s) : window.__retro.setLook({ size: +v }); }, step);
      await sleep(1800);
      const r = await alive(); if (!r.meters || !r.scroll) bad.push([md, step, r]);
    }
  }
  ok(bad.length === 0, 'Meters and scrolling title keep going through every change of form and size (3 players)', bad.slice(0, 4));
  // and if they ever freeze, they are set going again within a second or two, and the app notes it in its log
  await w.evaluate(() => { const I = window.__retro._internals; for (const p of Object.values(I.stage.parts)) if (p.anim && p.l && p.l.marquee) { p.anim.play = () => {}; p.anim.pause(); } });      // (a line that will not start again by itself)
  await sleep(2500);
  const back = await alive();
  ok(back.meters && back.scroll, 'A stopped scroll is set going again', back);
  const logged = fs.existsSync(S + '/home/.config/Retro Player/retroplayer.log') ? fs.readFileSync(S + '/home/.config/Retro Player/retroplayer.log', 'utf8') : '';
  ok(/rescued: scroll/.test(logged), 'and the rescue is written to the app log', logged.split('\n').filter((l) => /rescued/.test(l)).slice(-1));
  // the 3D mode: its pictures are read from the app's own folder, under the page's own safety rules
  await w.evaluate(() => window.__retro.setLook({ form: 'M', model: 'black84', size: 1.2 })); await sleep(900);
  const flat = await w.evaluate(() => !window.__RETRO_3D);
  await w.evaluate(() => window.__retro._internals.act('opt:d3:on'));
  const d3 = await w.waitForFunction(() => window.__retro._internals.stage.look.d3, null, { timeout: 15000 }).then(() => true, () => false); await sleep(900);
  const c3 = await w.evaluate(() => { const e = window.__retro._internals.stage.parts.base.el, d = e.getContext('2d').getImageData(0, 0, e.width, e.height).data; let t = 0; for (let i = 0; i < d.length; i += 4) t += d[i + 1]; return Math.round(t / (d.length / 4)); });
  ok(flat && d3 && c3 > 15, 'The 3D mode loads its pictures only when switched on, and shows them', { flat, d3, c3 });
  const a3 = await alpha([[.5, -3], [.5, 40]]); ok(a3[0] < 90 && a3[1] === 255, '...still clear between the feet', a3);
  if (process.env.SHOT3D) fs.writeFileSync(process.env.SHOT3D, Buffer.from(await app.evaluate(async ({ BrowserWindow }) => (await BrowserWindow.getAllWindows()[0].webContents.capturePage()).toPNG().toString('base64')), 'base64'));
  // and so do the other three: each one's own pictures arrive, and stay for a quick way back until 3D is switched off
  for (const m of ['silver', 'bauhaus', 'dat']) {
    await w.evaluate((m) => window.__retro._internals.act('model:' + m), m);
    const on = await w.waitForFunction((m) => { const s = window.__retro._internals.stage; return s.look.d3 && s.look.model === m && !s.busy; }, m, { timeout: 15000 }).then(() => true, () => false); await sleep(700);
    const kept = await w.evaluate(() => Object.keys(RP3D.PACKS)); ok(on && [m, m + 'U', m === 'dat' ? 'dtapes' : 'tapes'].every((k) => kept.includes(k)), `...and ${m} has its own: deck, drawer and tapes`, kept);
    if (process.env.SHOT3D) fs.writeFileSync(process.env.SHOT3D.replace(/\.png$/, `_${m}.png`), Buffer.from(await app.evaluate(async ({ BrowserWindow }) => (await BrowserWindow.getAllWindows()[0].webContents.capturePage()).toPNG().toString('base64')), 'base64'));
  }
  await w.evaluate(() => window.__retro._internals.act('model:black84')); await sleep(1500);
  const forms = /D3_FORMS = '(\w+)'/.exec(fs.readFileSync(path.join(ROOT, 'player/runtime.js'), 'utf8'))[1];      // the sizes that have pictures
  for (const [f, name] of [['S', 'small player'], ['L', 'large player'], ['Z', 'slim strip']]) {
    await w.evaluate((f) => window.__retro._internals.act('form:' + f), f);
    const zz = await w.waitForFunction(([f, has]) => { const s = window.__retro._internals.stage; return s.look.form === f && !s.busy && s.look.d3 === has && has === !!RP3D.PACKS['black84' + f]; }, [f, forms.includes(f)], { timeout: 15000 }).then(() => true, () => false); ok(zz, `...and the ${name} ${forms.includes(f) ? 'has its own' : 'stays flat'}`);
  }
  await w.evaluate(() => window.__retro._internals.act('form:M')); await sleep(1500);
  await w.evaluate(() => window.__retro._internals.act('opt:d3:off')); 
  const gone = await w.waitForFunction(() => !Object.keys(RP3D.PACKS).length, null, { timeout: 9000 }).then(() => true, () => false); ok(gone, 'Switching 3D off lets all pictures go');
  // drag the player by its body with the mouse
  const g0 = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds());
  const iw = await w.evaluate(() => [innerWidth, innerHeight]);
  await w.mouse.move(iw[0] * 0.5, 14); await w.mouse.down();
  for (let i = 1; i <= 10; i++) { await w.mouse.move(iw[0] * 0.5 + i * 6, 14 + i * 4); await sleep(30); }
  await w.mouse.up(); await sleep(300);
  const g1 = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds());
  ok(Math.abs(g1.x - g0.x) >= 20, 'Dragging the player moves its window', [g0, g1]);
  // the player's own close key hides the window
  const cc = await w.evaluate(() => window.__retro._internals.where('close'));
  if (cc) { await w.mouse.click(cc[0], cc[1]); await sleep(800); ok(!(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible())), 'Its close key hides the window'); await sp.click('#fakeapp'); await sleep(1500); }
  // Spotify goes away and comes back
  await sp.close(); await sleep(800);
  ok(await w.evaluate(() => window.__retro.isOpen()), 'Player stays when Spotify closes');
  const sp2 = await br.newPage(); await sp2.goto('http://localhost:8765/player/harness.html');
  await sp2.waitForFunction(() => window.__retro && window.__retro.link().ok, null, { timeout: 30000 }); await sleep(800);
  ok(/Windowlicker/.test(await w.evaluate(() => window.__retro._internals.live.track.title) || ''), 'and picks Spotify up again when it is back');
  // standing free: a see-through margin round the player for its own shadow, clicks on the margin passing through
  {
    const g = await app.evaluate(({ BrowserWindow }) => { const b = BrowserWindow.getAllWindows()[0]; b.__ign = []; const f = b.setIgnoreMouseEvents.bind(b); b.setIgnoreMouseEvents = (on, o) => { b.__ign.push(on); return f(on, o); }; return b.getBounds(); });
    const pg = await w.evaluate(() => { const r = document.querySelector('.rp-root').getBoundingClientRect(), c = document.querySelector('.rp-cast'); return { iw: innerWidth, ih: innerHeight, sx: screenX, sy: screenY, rl: r.left, rt: r.top, rw: r.width, rh: r.height, cast: !!c && c.style.display !== 'none' }; });
    ok(g.width === pg.iw + 44 && g.height === pg.ih + 34 && Math.abs(pg.rl - 22) < 1 && Math.abs(pg.rt) < 1 && Math.abs(pg.rw - pg.iw) < 1.5 && Math.abs(pg.rh - pg.ih) < 1.5 && pg.sx === g.x + 22 && pg.sy === g.y, 'Free-standing: the window is the player plus a see-through margin, and the page measures the player alone', { g, pg });
    ok(pg.cast && !(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].hasShadow ? BrowserWindow.getAllWindows()[0].hasShadow() : false)), '...macOS\'s rectangle shadow is off and the player casts its own', pg.cast);
    // nothing drawn reaches the window's own edge (a shadow cut off there shows as a hard-edged box)
    // (seen on white: the capture here has no see-through, so the page is put on white and the edge must stay white)
    await w.evaluate(() => { document.documentElement.style.background = '#fff'; }); await sleep(300);
    const edge = await app.evaluate(async ({ BrowserWindow }) => { const b = BrowserWindow.getAllWindows()[0], im = await b.webContents.capturePage(), { width: W, height: H } = im.getSize(), px = im.toBitmap(); let min = 255;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (x > 1 && x < W - 2 && y < H - 2) continue; const i = (y * W + x) * 4; min = Math.min(min, px[i], px[i + 1], px[i + 2]); } return { min, W, H }; });
    if (process.env.SHOT) fs.writeFileSync(process.env.SHOT, Buffer.from(await app.evaluate(async ({ BrowserWindow }) => (await BrowserWindow.getAllWindows()[0].webContents.capturePage()).toPNG().toString('base64')), 'base64'));
    await w.evaluate(() => { document.documentElement.style.background = ''; });
    ok(edge.min > 248, '...nothing drawn reaches the edge of the window (no cut-off shadow)', edge);
    await w.mouse.move(8, pg.rh / 2); await sleep(300); await w.mouse.move(22 + pg.rw / 2, pg.rh / 3); await sleep(300);
    const ign = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].__ign);
    ok(ign.join() === 'true,false', '...the pointer over the margin lets clicks through, and back over the player takes them again', ign);
    await app.evaluate(({ Menu }) => { const it = Menu.getApplicationMenu().items[0].submenu.items.find((i) => i.label === 'Classic Window'); it.click(); });
    await sleep(800);
    const c = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds()), cp = await w.evaluate(() => [innerWidth, innerHeight, screenX, screenY, document.querySelector('.rp-root').getBoundingClientRect().left]);
    ok(c.width === cp[0] && c.height === cp[1] && c.x === cp[2] && cp[2] === pg.sx && cp[3] === pg.sy && Math.abs(cp[4]) < 1, 'Classic Window: exactly the player again, in the same place', { c, cp });
    await app.evaluate(({ Menu }) => { const it = Menu.getApplicationMenu().items[0].submenu.items.find((i) => i.label === 'Classic Window'); it.click(); });
    await sleep(800);
    const f2 = await w.evaluate(() => [screenX, screenY, innerWidth]);
    ok(f2[0] === pg.sx && f2[1] === pg.sy && f2[2] === pg.iw, '...and back to free-standing, nothing moved', f2);
  }
  ok(errs.length === 0, 'No script errors in the app', errs.slice(0, 5));
  // opened a second time while it runs: the second copy hands over and the first keeps the player
  const { spawnSync } = require('child_process');
  const t2s = Date.now(); const r2 = spawnSync(ELECTRON, ['--no-sandbox', S + '/appt'], { env: { ...process.env, HOME: S + '/home' }, timeout: 20000 });
  ok(r2.status === 0 && Date.now() - t2s < 15000 && await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible()), 'A second copy hands over to the running one and closes', { status: r2.status, ms: Date.now() - t2s });
  // the app is not running when Spotify's icon is pressed, and starts slowly: Spotify's floating window stands in,
  // then closes the moment the app answers. Never two players
  // the app's door: Spotify's own pages come in, websites and look-alikes do not
  const knock = (o) => new Promise((r) => { const q = http.request({ host: '127.0.0.1', port: 47391, path: '/spotify', headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': 13, 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==', ...(o ? { Origin: o } : {}) } }); q.on('upgrade', (a, s) => { s.destroy(); r(true); }); q.on('response', () => r(false)); q.on('error', () => r(false)); q.setTimeout(3000, () => { q.destroy(); r(false); }); q.end(); });
  const door = []; for (const o of ['https://open.spotify.com', 'https://xpui.app.spotify.com.evil.com', 'https://evil.com/xpui.app.spotify.com', 'http://xpui.app.spotify.com', 'https://evilapp.spotify.com', 'https://a.b.app.spotify.com', 'null', '', 'https://xpui.app.spotify.com', 'sp://xpui.app.spotify.com']) door.push(await knock(o));
  ok(door.slice(0, 8).every((x) => !x) && door[8] && door[9], "The app's door opens to Spotify's own pages only", door);
  await app.close(); await sleep(1500);
  await sp2.click('#fakeapp'); await sleep(5000);
  const stoodIn = await sp2.evaluate(() => window.__retro.isOpen());
  const app2 = await _electron.launch({ executablePath: ELECTRON, args: ['--no-sandbox', S + '/appt'], env: { ...process.env, RETROPLAYER_TEST_ORIGIN: 'http://localhost:8765', HOME: S + '/home' } });
  const w2 = await app2.firstWindow();
  await w2.waitForFunction(() => window.__retro && window.__retro.isOpen() && window.__retro._internals.stage, null, { timeout: 30000 }); await sleep(2500);
  const both = { standIn: stoodIn, spotifyStillOpen: await sp2.evaluate(() => window.__retro.isOpen()), app: await app2.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((b) => b.isVisible()).length) };
  ok(both.standIn && !both.spotifyStillOpen && both.app === 1, 'A slow app start: Spotify\'s stand-in window closes when the app opens', both);
  await app2.close();
  console.log(out.join('\n')); const nf = out.filter((l) => l.startsWith('FAIL')).length; console.log(`\n${out.length - nf}/${out.length} passed`); process.exitCode = nf ? 1 : 0;
  await br.close(); srv.close();
})().catch((e) => { console.error('ERR', e); process.exit(1); });
