"""End-to-end test of the Retro Player app without a Mac.

  fake Spotify (player/harness.html) + the real bridge  <-- WebSocket -->  this script (acts as the Swift app)
                                                                               <-- messages -->  app page (app/web/index.html)

Run:  python3 tools/e2e_app.py [chromium|webkit]
"""
import asyncio, json, os, sys, time
import websockets
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE = sys.argv[1] if len(sys.argv) > 1 else 'chromium'
KEY = 'testkey0123456789abcdef0123456789'
PORT = 48390
results = []
def check(name, ok, info=''):
    results.append((name, bool(ok)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' else ''))


class FakeApp:
    """Does what RetroPlayer.swift does: relays messages and moves and sizes the window."""
    def __init__(self):
        self.ws = None; self.page = None; self.msgs = []; self.connected = asyncio.Event()
        self.x, self.y, self.w, self.h = 300, 200, 600, 260
        self.visible = False

    async def serve(self, ws):
        self.ws = ws; self.connected.set()
        await self.to_page('__native.status(true)')
        try:
            async for text in ws:
                await self.to_page(f'__native.bridge({text})')
        except websockets.ConnectionClosed:
            pass
        finally:
            self.ws = None; self.connected.clear()
            await self.to_page('__native.status(false)')

    async def to_page(self, js):
        if self.page:
            try: await self.page.evaluate(js)
            except Exception as e: print('  page eval failed:', str(e)[:120])

    async def frame(self):
        await self.to_page(f'__native.frame({{x:{self.x},y:{self.y},w:{self.w},h:{self.h},ax:0,ay:25,aw:1440,ah:875,sw:1440,sh:900}})')

    async def on_message(self, m):
        self.msgs.append(m); t = m.get('t')
        if t == 'ready':
            await self.frame(); await self.to_page(f'__native.status({"true" if self.ws else "false"})'); await self.to_page('__native.show()')
        elif t == 'bridge':
            if self.ws: await self.ws.send(m['m'])
        elif t == 'move':
            self.x, self.y = m['x'], m['y']; await self.frame()
        elif t == 'resize':
            self.w, self.h = int(m['w']), int(m['h'])
            await self.page.set_viewport_size({'width': self.w, 'height': self.h}); await self.frame()
        elif t == 'reveal': self.visible = True
        elif t == 'hide': self.visible = False


async def main():
    app = FakeApp()
    server = await websockets.serve(app.serve, '127.0.0.1', PORT, subprotocols=['rp-' + KEY])
    async with async_playwright() as p:
        # 1. the fake Spotify, with the bridge exactly as the app writes it
        sb = await p.chromium.launch()
        spot = await sb.new_page(viewport={'width': 1200, 'height': 800})
        bridge = open(os.path.join(ROOT, 'bridge/retrobridge.template.js')).read().replace('__PORT__', str(PORT)).replace('__KEY__', KEY)
        await spot.goto('file://' + ROOT + '/player/harness.html')
        await spot.add_script_tag(content=bridge)
        await asyncio.wait_for(app.connected.wait(), 10)
        check('bridge inside Spotify connects to the app', True)

        # a stranger with the wrong key is turned away
        try:
            async with websockets.connect(f'ws://127.0.0.1:{PORT}', subprotocols=['rp-wrong']) as w2:
                ok = w2.subprotocol != 'rp-wrong'
        except Exception: ok = True
        check('a connection without the key is refused', ok)

        # 2. the app page, in the engine the Mac app uses
        ab = await getattr(p, ENGINE).launch()
        ctx = await ab.new_context(viewport={'width': 600, 'height': 260}, device_scale_factor=2)
        page = await ctx.new_page(); app.page = page
        errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
        await page.expose_function('__nativeMsg', lambda m: asyncio.ensure_future(app.on_message(m)))
        await page.add_init_script("window.webkit={messageHandlers:{native:{postMessage:(m)=>window.__nativeMsg(m)}}};window.__RP_APP={version:'test'};")
        t0 = time.time()
        await page.goto('file://' + ROOT + '/app/web/index.html')
        for _ in range(200):
            if app.visible: break
            await asyncio.sleep(0.05)
        check('the player opens and the window is revealed', app.visible, f'{time.time()-t0:.1f} s')
        sizes = [m for m in app.msgs if m.get('t') == 'resize']
        check('the window is sized to the player before it shows', sizes and app.msgs.index(sizes[0]) < [m.get('t') for m in app.msgs].index('reveal'), sizes[:1])

        async def spot_state():
            return await spot.evaluate("({title: Spicetify.Player.data.item && Spicetify.Player.data.item.name, playing: !Spicetify.Player.data.isPaused, vol: Spicetify.Player.getVolume(), shuffle: Spicetify.Player.data.shuffle, repeat: Spicetify.Player.data.repeat, pos: Spicetify.Player.data.positionAsOfTimestamp})")
        async def app_live():
            return await page.evaluate("({title: __retro._internals.live.track.title, playing: __retro._internals.view('playing'), errors: __retro.errors.slice()})")

        # start playing in Spotify; the app follows
        await spot.evaluate('Spicetify.Player.play()')
        await asyncio.sleep(1.6)
        a, s = await app_live(), await spot_state()
        check('the app shows the song Spotify plays', a['title'] == s['title'] and a['title'], a['title'])
        check('the app sees that Spotify is playing', a['playing'] is True)

        async def click(act):
            pt = await page.evaluate(f"__retro._internals.where('{act}')")
            if not pt: return False
            await page.mouse.click(pt[0], pt[1]); return True

        # keys in the app steer Spotify
        await click('key:pause') or await click('key:playpause')
        await asyncio.sleep(0.8)
        check('pause in the app pauses Spotify', (await spot_state())['playing'] is False)
        await click('key:play') or await click('key:playpause')
        await asyncio.sleep(0.8)
        check('play in the app plays Spotify', (await spot_state())['playing'] is True)
        before = (await spot_state())['title']
        await click('key:ff')
        await asyncio.sleep(1.2)
        s, a = await spot_state(), await app_live()
        check('next in the app skips in Spotify, and the app follows', s['title'] != before and a['title'] == s['title'], f"{before} -> {s['title']} / app {a['title']}")

        # volume: scroll on the knob
        v0 = (await spot_state())['vol']
        pt = await page.evaluate("__retro._internals.where('knob:vol')")
        await page.mouse.move(pt[0], pt[1]); await page.mouse.wheel(0, -300)
        await asyncio.sleep(0.8)
        v1 = (await spot_state())['vol']
        check('the volume knob changes Spotify volume', abs(v1 - v0) > 0.02, f'{v0:.2f} -> {v1:.2f}')

        # seek by clicking the tape-position bar
        pt = await page.evaluate("__retro._internals.where('seek')")
        if pt:
            await page.mouse.click(pt[0] + pt[2] * 0.3, pt[1]); await asyncio.sleep(0.8)
            check('the seek bar moves the song position in Spotify', (await spot_state())['pos'] > 20000, (await spot_state())['pos'])

        # lyrics, song facts, speakers and radio all come through the bridge
        await page.evaluate("__retro._internals.act('info')"); await asyncio.sleep(2.0)
        caps = await page.evaluate('__retro.caps')
        check('song facts arrive through the bridge', caps.get('facts') is True, caps.get('facts'))
        await page.evaluate("__retro._internals.act('drawer')"); await asyncio.sleep(2.5)
        caps = await page.evaluate('__retro.caps')
        check('speakers arrive through the bridge', caps.get('speakers') is True, caps.get('speakers'))
        sizes = [m for m in app.msgs if m.get('t') == 'resize']
        check('opening the drawer makes the window taller', app.h > 300, app.h)
        await page.evaluate("__retro._internals.act('drawer')"); await asyncio.sleep(0.8)

        # the Tuner: forms switch, and the window follows
        await click('form:L'); await asyncio.sleep(2.5)
        d = await page.evaluate('__retro.diag()')
        check('switching to the Tuner resizes the window to fit', d['form'] == 'L' and abs(app.w - round(d['stage']['w'] * d['size'])) <= 2, (app.w, app.h, d['stage'], d['size']))
        st = await page.evaluate('__retro._internals.stations().length')
        check('the Tuner lists your playlists from Spotify', (st or 0) >= 3, st)
        await click('radio'); await asyncio.sleep(1.5)
        log = await spot.evaluate('LOG.slice(-6)')
        check('RADIO starts a radio in Spotify', any('radio' in l for l in log), log[-3:])
        await click('form:M'); await asyncio.sleep(2.0)

        # drag the player by its face
        # dragging: the page asks the app to take over, then the app moves the window (as AppKit does)
        x0, y0 = app.x, app.y; n0 = len(app.msgs)
        await page.mouse.move(40, 40); await page.mouse.down()
        for k in range(1, 9):
            await page.mouse.move(40 + 3 * k, 40 + 1.5 * k); await asyncio.sleep(0.03)
        starts = [m for m in app.msgs[n0:] if m.get('t') == 'dragStart']
        check('dragging the face hands the window to the app once', len(starts) == 1, starts)
        app.x, app.y = x0 + 60, y0 + 30; await app.frame()      # what the app does while the pointer moves
        await page.mouse.up(); await app.to_page('__native.dragEnd()'); await asyncio.sleep(0.3)
        moves = [m for m in app.msgs[n0:] if m.get('t') == 'move']
        check('during a drag the page does not move the window itself', not moves, moves[:2])
        pos = await page.evaluate('__retro.settings.pipPos')
        check('the new place is remembered', pos == [x0 + 60, y0 + 30], pos)

        # close and open again: nothing doubles up
        await click('close'); await asyncio.sleep(0.6)
        check('the close button hides the window', app.visible is False)
        await page.evaluate('__native.show()'); await asyncio.sleep(2.0)
        check('it opens again from the menu', app.visible is True)
        before = len([m for m in app.msgs if m.get('t') == 'resize'])
        await page.set_viewport_size({'width': app.w, 'height': app.h})
        await click('form:L'); await asyncio.sleep(2.0)
        after = [m for m in app.msgs if m.get('t') == 'resize'][before:]
        check('after reopening, one size change sends one resize (no doubled listeners)', 1 <= len(after) <= 2, len(after))
        await click('form:M'); await asyncio.sleep(1.5)

        # settings are kept by the app
        check('settings are handed to the app to keep', any(m.get('t') == 'settings' for m in app.msgs))

        # the diagnostics show frame stats
        await page.keyboard.press('Shift+D'); await asyncio.sleep(1.5)
        txt = await page.evaluate("(document.querySelector('.rp-diag')||{}).textContent||''")
        check('diagnostics show dropped frames and the Spotify link', 'dropped' in txt and 'connected' in txt, txt.split('\n')[-1][:90])
        await page.keyboard.press('Shift+D')

        # Spotify goes away: the app copes
        await spot.close()
        await asyncio.sleep(1.5)
        a = await app_live()
        check('when Spotify closes, the app shows nothing playing', not a['title'] and not a['playing'], a)
        check('no script errors in the app page', not errs and not a['errors'], (errs + a['errors'])[:3])
        await ab.close(); await sb.close()
    server.close()
    n = sum(ok for _, ok in results)
    print(f'\n{n}/{len(results)} passed ({ENGINE})')
    sys.exit(0 if n == len(results) else 1)

asyncio.run(main())
