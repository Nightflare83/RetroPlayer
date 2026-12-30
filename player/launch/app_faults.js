// The Mac app when things go wrong, and when it runs for days: real Electron against the stand-in Spotify.
//   xvfb-run -a -s "-screen 0 1920x1080x24" node launch/app_faults.js lost|sleep|songs|looks
// lost: no Spotify, Spotify quits while it plays and comes back, the app's door is taken; sleep: the Mac sleeps and wakes;
// songs, looks: thousands of songs, hundreds of changes of player, and what is left in memory afterwards
const { _electron, chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../..'), OUT = process.env.OUT || '/tmp/rp-launch', what = process.argv[2] || 'lost'; fs.mkdirSync(OUT, { recursive: true });
const S = fs.mkdtempSync(path.join(os.tmpdir(), 'rp-appf-')), EL = process.env.ELECTRON || '/tmp/rp-electron/node_modules/electron/dist/electron';
fs.cpSync(path.join(ROOT, 'app'), S + '/appt', { recursive: true }); fs.copyFileSync(path.join(ROOT, 'dist/retroplayer.js'), S + '/appt/retroplayer.js'); fs.cpSync(path.join(ROOT, 'dist/3d'), S + '/appt/3d', { recursive: true }); fs.mkdirSync(S + '/home');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let n = 0, bad = 0;
const ok = (c, m, x) => { n++; if (!c) bad++; console.log((c ? '  ok  ' : 'FAIL  ') + m + (x === undefined ? '' : '  ' + JSON.stringify(x).slice(0, 400))); };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'text/javascript' }); r.end(d); }); });
let br, app, w;
const start = async () => { app = await _electron.launch({ executablePath: EL, args: ['--no-sandbox', S + '/appt'], env: { ...process.env, RETROPLAYER_TEST_ORIGIN: 'http://localhost:' + srv.address().port, HOME: S + '/home' } }); w = await app.firstWindow(); w.errs = []; w.on('pageerror', (e) => w.errs.push(e.message)); };
const spotify = async () => { const p = await br.newPage(); await p.goto('http://localhost:' + srv.address().port + '/player/harness.html'); return p; };
const linked = (p, ms = 30000) => p.waitForFunction(() => window.__retro && window.__retro.link().ok, null, { timeout: ms }).then(() => true, () => false);
const open = (ms = 15000) => w.waitForFunction(() => window.__retro && window.__retro.isOpen() && window.__retro._internals.stage && !window.__retro._internals.stage.busy, null, { timeout: ms }).then(() => true, () => false);
const says = () => w.evaluate(() => { const I = __retro._internals; return { playing: I.view('playing'), pos: I.pollInfo().pos, title: I.live.track.title, text: [...document.querySelectorAll('.rp-root [data-text],.rp-root text')].map((e) => e.dataset.text || e.textContent).filter((t) => /[a-z]{3}/i.test(t)).slice(0, 60).join('|'), err: __retro.errors.slice(0, 3) }; });
const shot = (nm) => app.evaluate(async ({ BrowserWindow }) => (await BrowserWindow.getAllWindows()[0].webContents.capturePage()).toPNG().toString('base64')).then((b) => fs.writeFileSync(`${OUT}/app_${nm}.png`, Buffer.from(b, 'base64')));
const mem = async () => { const c = await w.context().newCDPSession(w); await c.send('HeapProfiler.collectGarbage'); await sleep(400); await c.send('HeapProfiler.collectGarbage'); const d = await c.send('Memory.getDOMCounters'), h = await c.send('Runtime.getHeapUsage'); await c.detach(); const m = await app.evaluate(({ app }) => app.getAppMetrics().map((p) => [p.type, Math.round(p.memory.workingSetSize / 1024)])); return { heapMB: +(h.usedSize / 1e6).toFixed(1), nodes: d.nodes, listeners: d.jsEventListeners, procs: m }; };
const RUN = {
  async lost() {
    await start(); const o = await open(12000); await sleep(3000); await shot('nospotify'); const a = o ? await says() : null;
    ok(o, 'without Spotify the player still opens'); ok(a && /spotify/i.test(a.text.replace(/PLAY SOMETHING IN SPOTIFY|Play something in Spotify/g, '')), 'and says that Spotify is not there', a && a.text.slice(0, 200));
    let sp = await spotify(); ok(await linked(sp), 'Spotify started later connects'); await w.evaluate(() => __retro._internals.act('key:play')); await sleep(2500); const b = await says(); ok(b.playing && /Window/i.test(b.title), 'and plays', b.title);
    await sp.close(); await sleep(4000); const c = await says(); await sleep(3000); const d = await says(); await shot('quit');
    ok(!d.playing && Math.abs(d.pos - c.pos) < 300, 'Spotify quits while it plays: the tape stops', { playing: d.playing, moved: d.pos - c.pos });
    ok(/spotify/i.test(d.text.replace(/PLAY SOMETHING IN SPOTIFY|Play something in Spotify/g, '')), 'and the player says why', d.text.slice(0, 200));
    await w.evaluate(() => __retro._internals.act('key:play')); await sleep(600);
    const t0 = Date.now(); sp = await spotify(); const re = await linked(sp, 20000); ok(re && Date.now() - t0 < 6000, 'Spotify comes back: connected again after', Date.now() - t0); await sleep(1500);
    ok(!(await says()).err.length && !w.errs.length, 'no errors', [(await says()).err, w.errs]);
    await app.evaluate(({ app }) => { app.quitting = true; app.exit(0); }).catch(() => {}); await sp.close(); await sleep(800);
    // something else already listens at the app's door
    const thief = http.createServer((q, r) => r.end('x')); await new Promise((r) => thief.listen(47391, '127.0.0.1', r)); await start(); await open(9000); await sleep(3500); await shot('doortaken'); const e = await says().catch(() => null);
    ok(e && /spotify|port|connect/i.test(e.text.replace(/PLAY SOMETHING IN SPOTIFY|Play something in Spotify/g, '')), 'its door taken by another program: the player says it cannot reach Spotify', e && e.text.slice(0, 160)); thief.close();
  },
  async sleep() {
    await start(); const sp = await spotify(); await linked(sp); await open(); await w.evaluate(() => __retro._internals.act('key:play')); await sleep(2500);
    const pids = await app.evaluate(({ app }) => app.getAppMetrics().map((p) => p.pid)); pids.forEach((p) => { try { process.kill(p, 'SIGSTOP'); } catch (e) {} }); await sleep(25000); pids.forEach((p) => { try { process.kill(p, 'SIGCONT'); } catch (e) {} });
    await sleep(1500); const a = await says(), real = await sp.evaluate(() => pos); ok(a.playing && Math.abs(a.pos - real) < 900, 'after a sleep of 25 s the clock is right within 1.5 s', { shows: a.pos, real: Math.round(real) }); await sleep(1500);
    const f = await w.evaluate(async () => { const g = () => __retro._internals.stage.parts.reelLHub, s = () => getComputedStyle(g().el).transform + g().wrap.innerHTML.length + (g().at3 || ''); const x = []; for (let i = 0; i < 6; i++) { x.push(s() + performance.now()); await new Promise((r) => setTimeout(r, 120)); } return __retro.diag().fps; }); ok(f >= 20, 'and it moves again, frames a second', f); ok(!w.errs.length, 'no errors', w.errs);
  },
  async songs() {
    await start(); const sp = await spotify(); await linked(sp); await open(); await w.evaluate(() => __retro._internals.act('key:play')); await sleep(6000);
    await sp.evaluate(() => { window.__n = 0; window.__songs = (many) => new Promise((res) => { const t = setInterval(() => { for (let i = 0; i < 3; i++) tracks[i] = { uri: 'spotify:track:' + (++__n) + 'x', title: 'Song number ' + __n + ' with a name of some length', artist: 'Artist ' + (__n % 97), dur: 200000 + __n, img: '' }; Player.next(); if (__n > many * 3) { clearInterval(t); res(); } }, 110); }); });
    await sp.evaluate(() => __songs(200)); await sleep(5000); const a = await mem(); await sp.evaluate(() => { __n = 0; return __songs(700); }); await sleep(5000); const b = await mem(); console.log('      after 200 songs', JSON.stringify(a), '\n      after 700 more ', JSON.stringify(b));
    ok(b.heapMB - a.heapMB < 6, '700 songs leave no more than 6 MB behind', [a.heapMB, b.heapMB]); ok(b.nodes < a.nodes * 1.25 + 200, 'and no pile of old parts', [a.nodes, b.nodes]); ok(!(await says()).err.length && !w.errs.length, 'no errors', w.errs);
  },
  async looks() {
    await start(); const sp = await spotify(); await linked(sp); await open(); await w.evaluate(() => __retro._internals.act('key:play')); await sleep(3000);
    const turn = (k) => w.evaluate(async (k) => { const M = ['silver', 'black84', 'bauhaus', 'dat'], F = ['M', 'S', 'L', 'Z']; for (let i = 0; i < k; i++) { await __retro.setLook({ model: M[i % 4], form: F[(i >> 2) % 4], cw: (i >> 4) % 4 }); if (i % 5 === 0) { __retro._internals.act('drawer'); await new Promise((r) => setTimeout(r, 120)); __retro._internals.act('drawer'); } await new Promise((r) => setTimeout(r, 60)); } }, k);
    await turn(32); await sleep(4000); const a = await mem(); await turn(48); await sleep(4000); const b = await mem(); console.log('      after 32 changes ', JSON.stringify(a), '\n      after 48 more   ', JSON.stringify(b));
    ok(b.heapMB - a.heapMB < 8, '48 changes of player leave no more than 8 MB behind', [a.heapMB, b.heapMB]); ok(b.nodes < a.nodes * 1.3 + 400, 'and no pile of old parts', [a.nodes, b.nodes]); ok(b.listeners < a.listeners * 1.3 + 40, 'nor of listeners', [a.listeners, b.listeners]); ok(!(await says()).err.length && !w.errs.length, 'no errors', [(await says()).err, w.errs]);
  },
};
(async () => {
  await new Promise((r) => srv.listen(0, r)); br = await chromium.launch(); let died = null;
  try { await RUN[what](); } catch (e) { died = e; ok(false, 'the audit itself ran to its end', String(e.stack || e).slice(0, 500)); }
  await app.evaluate(({ app }) => { app.quitting = true; app.exit(0); }).catch(() => {}); await br.close(); srv.close(); fs.rmSync(S, { recursive: true, force: true }); console.log(`${n - bad} of ${n} pass`); process.exit(bad ? 1 : 0);
})();
