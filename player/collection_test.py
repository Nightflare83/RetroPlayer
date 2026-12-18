"""Checks the four players inside the stand-in Spotify: each one opens, its controls work, nothing errors.
   python3 collection_test.py   (pictures go to /tmp/ct_<model>.png)"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
URL = "file://" + HERE + "/harness.html"
results = []
def check(name, ok, info=''):
    results.append(ok); print(('PASS ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' else ''))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 1400, "height": 900}, device_scale_factor=2)
        pg = await ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true})")
        await pg.goto(URL); await pg.wait_for_timeout(600)
        await pg.evaluate("localStorage.setItem('retroplayer', JSON.stringify({form:'M', inPos:[40,80], mat:'enamel'}))")
        await pg.reload(); await pg.wait_for_timeout(600)
        await pg.click('#fakeapp')
        await pg.wait_for_function("__retro.isOpen() && document.querySelector('.rp-root')", timeout=15000)
        await pg.evaluate("Spicetify.Player.play()"); await pg.wait_for_timeout(1500)
        check('an old material setting picks its player (cream enamel -> Bauhaus)', await pg.evaluate("__retro.settings.model") == 'bauhaus')

        async def where(a): return await pg.evaluate(f"__retro._internals.where('{a}')")
        async def click(a):
            pt = await where(a)
            if not pt: return False
            await pg.mouse.click(pt[0], pt[1]); await pg.wait_for_timeout(350); return True
        async def state(): return await pg.evaluate("({sh: __retro._internals.view('shuffle'), rp: Spicetify.Player.data.repeat, vol: Spicetify.Player.getVolume(), playing: !Spicetify.Player.data.isPaused, title: Spicetify.Player.data.item && Spicetify.Player.data.item.name})")
        async def model(k):
            await pg.evaluate(f"__retro._internals.act('model:{k}')"); await pg.wait_for_timeout(1400)

        for k in ['silver', 'black84', 'glass', 'bauhaus']:
            await model(k)
            d = await pg.evaluate("__retro.diag()")
            parts = await pg.evaluate("Object.keys(document.querySelector('.rp-root') ? __retro._internals.stage.parts : {})")
            check(f'{k}: opens as its own player', await pg.evaluate("__retro.settings.model") == k and 'reelLHub' in parts, f"{d['stage']}")
            await pg.wait_for_timeout(900)
            await pg.screenshot(path=f"/tmp/ct_{k}.png", clip={"x": 30, "y": 70, "width": 820, "height": 360})
            # play / pause
            s0 = (await state())['playing']
            await click('key:pause') or await click('key:play')
            await pg.wait_for_timeout(500)
            check(f'{k}: pause key steers Spotify', (await state())['playing'] != s0)
            await click('key:play'); await pg.wait_for_timeout(400)
            # shuffle and repeat: toggles, lit keys, the mode knob or the sliders
            before = await state()
            if k == 'glass':
                await click('knob:mode'); await pg.wait_for_timeout(500)
                after = await state()
                check('glass: the MODE knob steps shuffle/repeat', (after['sh'], after['rp']) != (before['sh'], before['rp']), (before, after))
            else:
                await click('switch:shuffle'); await pg.wait_for_timeout(500)
                after = await state()
                check(f'{k}: shuffle control changes shuffle', after['sh'] != before['sh'], (before['sh'], after['sh']))
                b2 = await state(); await click('switch:repeat'); await pg.wait_for_timeout(500)
                check(f'{k}: repeat control changes repeat', (await state())['rp'] != b2['rp'])
            # volume
            v0 = (await state())['vol']
            if k == 'black84':
                await click('vol:+'); await click('vol:+')
                txt = await pg.evaluate("__retro._internals.stage.parts.vfdTitle.svg")
                check("black84: VOL + raises volume and shows it on the display", (await state())['vol'] > v0 and 'VOLUME' in txt)
            else:
                pt = await where('knob:vol')
                await pg.mouse.move(pt[0], pt[1]); await pg.mouse.wheel(0, -200); await pg.wait_for_timeout(500)
                check(f'{k}: volume control changes Spotify volume', abs((await state())['vol'] - v0) > .02)
            # meters move
            await pg.wait_for_timeout(600)
            moved = await pg.evaluate("""(() => { const p = __retro._internals.stage.parts;
              if (p.bars) return p.bars.el.innerHTML.length > 200;
              if (p.levelPointer) return /translateX\\((?!0px)/.test(p.levelPointer.el.style.transform);
              return /rotate/.test(p.needle0.el.style.transform); })()""")
            check(f'{k}: meters follow the music', moved)
        # eject: the tapes come up, one plays
        await model('silver')
        await click('key:eject'); await pg.wait_for_timeout(1500)
        tapes = await pg.evaluate("[...document.querySelectorAll('[data-act^=\"tape:\"]')].map(e => e.textContent)")
        check('Eject shows your playlists as tapes', len(tapes) >= 2, tapes[:3])
        if tapes:
            r = await pg.evaluate("(() => { const b = document.querySelector('[data-act=\"tape:1\"]').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()")
            await pg.mouse.click(r[0], r[1])
            await pg.wait_for_timeout(1200)
            log = await pg.evaluate("LOG.slice(-4)")
            check('choosing a tape plays it', any('playUri' in l for l in log), log[-2:])
        # the player button steps through the four players; keys 1 to 4 pick one; the old look fades out and is gone
        await model('silver')
        seq = []
        for i in range(4):
            await click('player:next'); await pg.wait_for_timeout(700); seq.append(await pg.evaluate("__retro.settings.model"))
        check('The player button steps through all four players', seq == ['black84', 'glass', 'bauhaus', 'silver'], seq)
        check('...and the old look is removed after its fade', await pg.evaluate("document.querySelectorAll('.rp-root').length") == 1)
        await pg.evaluate("document.querySelector('.rp-root').focus()")
        await pg.keyboard.press('3'); await pg.wait_for_timeout(800)
        check('Key 3 picks Black glass', await pg.evaluate("__retro.settings.model") == 'glass')
        await pg.keyboard.press('t'); await pg.wait_for_timeout(800)
        check('Key T moves to the next player', await pg.evaluate("__retro.settings.model") == 'bauhaus')
        t2 = await pg.evaluate("(async()=>{const t0=performance.now(); await __retro.setLook({model:'glass'}); return performance.now()-t0})()")
        check('A player seen before comes back at once', t2 < 40, f"{t2:.0f} ms")
        # snapped to the top-right corner, the player stays there through every change of player and size; the player button doesn't move
        host = await pg.evaluate("(() => { const h = document.getElementById('retro-host'); return [h.offsetLeft, h.offsetTop, h.offsetWidth]; })()")
        hb = await pg.evaluate("(() => { const r = document.getElementById('retro-host').getBoundingClientRect(); return [r.left + 46, r.top + 34]; })()")
        await pg.mouse.move(hb[0], hb[1]); await pg.mouse.down(); await pg.mouse.move(hb[0] + 2000, hb[1] - 2000, steps=8); await pg.mouse.up(); await pg.wait_for_timeout(400)
        snap = await pg.evaluate("__retro.settings.snap")
        check('Dragging to the top-right corner snaps there', snap == ['R', 'T'], snap)
        spots = []
        for k in ['black84', 'glass', 'bauhaus', 'silver']:
            await click('player:next'); await pg.wait_for_timeout(900)
            r = await pg.evaluate("(() => { const h = document.getElementById('retro-host'); return [innerWidth - (h.offsetLeft + h.offsetWidth), h.offsetTop]; })()")
            bp = await where('player:next'); spots.append((r[0], r[1], round(bp[0]), round(bp[1])))
        for f in ['S', 'L', 'M']:
            await pg.evaluate(f"__retro._internals.act('form:{f}')"); await pg.wait_for_timeout(1300)
            r = await pg.evaluate("(() => { const h = document.getElementById('retro-host'); return [innerWidth - (h.offsetLeft + h.offsetWidth), h.offsetTop]; })()")
            bp = await where('player:next'); spots.append((r[0], r[1], round(bp[0]), round(bp[1])))
        check('...it stays in the corner for every player and size', len({(a, b) for a, b, _, _ in spots}) == 1, spots)
        check('...and the player button stays on the same spot', len({(c, d) for _, _, c, d in spots}) == 1, spots)
        await pg.evaluate("__retro._internals.act('drawer')"); await pg.wait_for_timeout(900)
        r = await pg.evaluate("(() => { const h = document.getElementById('retro-host'); return [innerWidth - (h.offsetLeft + h.offsetWidth), h.offsetTop]; })()")
        check('...also with the drawer open', (r[0], r[1]) == spots[0][:2], r)
        await pg.evaluate("__retro._internals.act('opt:scroll:off')"); await pg.wait_for_timeout(300)
        check('Settings: title scrolling can be turned off', await pg.evaluate("__retro.settings.scroll") == 'off')
        await pg.evaluate("__retro._internals.act('opt:scroll:normal')"); await pg.evaluate("__retro._internals.act('opt:sound:.45')")
        check('Settings: key sounds can be quiet', await pg.evaluate("__retro.settings.soundVol") == .45)
        await pg.evaluate("__retro._internals.act('opt:counter:left')"); await pg.wait_for_timeout(300)
        check('Settings: the counter can show time left', await pg.evaluate("__retro.settings.counterLeft") is True)
        await pg.evaluate("__retro._internals.act('opt:counter:played')")
        await pg.evaluate("__retro._internals.act('drawer')"); await pg.wait_for_timeout(900)
        # three colourways for every player, in every size; key C steps through them
        cwok = True
        for k in ['silver', 'black84', 'glass', 'bauhaus']:
            await pg.evaluate(f"__retro._internals.act('model:{k}')"); await pg.wait_for_timeout(700)
            for c in [1, 2, 0]:
                await pg.evaluate(f"__retro._internals.act('cw:{c}')"); await pg.wait_for_timeout(700)
                got = await pg.evaluate("[__retro.settings.cw[__retro.settings.model], __retro._internals.stage.look.cw]")
                if got != [c, c]: cwok = False
        check('Every player has three colourways that draw', cwok)
        await pg.evaluate("document.querySelector('.rp-root').focus()")
        await pg.keyboard.press('c'); await pg.wait_for_timeout(800)
        check('Key C moves to the next colour', await pg.evaluate("__retro.settings.cw.bauhaus") == 1)
        await pg.evaluate("__retro._internals.act('drawer')"); await pg.wait_for_timeout(900)
        names = await pg.evaluate("[...document.querySelectorAll('[data-act^=\"cw:\"]')].map(e => e.textContent)")
        check('The drawer lists the colours by name', names == ['Stone', 'Anthracite', 'Sage'], names)
        await pg.evaluate("__retro._internals.act('drawer')"); await pg.wait_for_timeout(900)
        await pg.evaluate("__retro._internals.act('cw:0')"); await pg.wait_for_timeout(700)
        # Eject opens the cassette door: the door tilts on its hinge and the tape rises
        await model('silver')
        await click('key:eject'); await pg.wait_for_timeout(900)
        door = await pg.evaluate("[__retro._internals.stage.parts.door.wrap.style.scale, __retro._internals.stage.parts.cassette.wrap.style.translate]")
        check('Eject opens the cassette door and lifts the tape', door[0] == '1 0.5' and door[1].startswith('0px -'), door)
        await click('drawer'); await pg.wait_for_timeout(900)
        door = await pg.evaluate("[__retro._internals.stage.parts.door.wrap.style.scale, __retro._internals.stage.parts.cassette.wrap.style.translate]")
        check('Closing the drawer closes the door again', door == ['', ''], door)
        # every player has its own small and large version, and they work
        for k in ['silver', 'black84', 'glass', 'bauhaus']:
            await model(k)
            for f in ['S', 'L']:
                await pg.evaluate(f"__retro._internals.act('form:{f}')"); await pg.wait_for_timeout(1500)
                D = await pg.evaluate("[__retro._internals.stage.D.model, __retro._internals.stage.D.form, Object.keys(__retro._internals.stage.parts).length]")
                check(f'{k}: {f} is its own version', D[0] == k and D[1] == f, D)
                await pg.screenshot(path=f"/tmp/ct_{k}_{f}.png", clip={"x": 30, "y": 70, "width": 820, "height": 330})
                s0 = (await state())['playing']
                await click('key:playpause' if f == 'S' else 'key:pause') or True
                await pg.wait_for_timeout(500)
                if f == 'S': check(f'{k} S: play/pause key works', (await state())['playing'] != s0)
                await click('key:play'); await pg.wait_for_timeout(300)
                if f == 'S' and k == 'black84':
                    v0 = (await state())['vol']; await click('vol:+')
                    check(f'{k} S: VOL + works', (await state())['vol'] > v0)
                elif f == 'S':
                    pt = await where('knob:vol'); v0 = (await state())['vol']
                    await pg.mouse.move(pt[0], pt[1]); await pg.mouse.wheel(0, 200 if v0 > .5 else -200); await pg.wait_for_timeout(400)
                    check(f'{k} S: volume knob works', abs((await state())['vol'] - v0) > .02)
                if f == 'L':
                    x0 = await pg.evaluate("__retro._internals.ST.x")
                    await click('tune:+'); await pg.wait_for_timeout(1400)
                    check(f'{k} L: next station moves the dial', await pg.evaluate("__retro._internals.ST.x") != x0)
                    s1 = await pg.evaluate("__retro.settings.source"); await click('knob:source'); await pg.wait_for_timeout(900)
                    check(f'{k} L: the source names switch the source', await pg.evaluate("__retro.settings.source") != s1)
                    await pg.evaluate("__retro._internals.act('form:M')"); await pg.wait_for_timeout(1200)
        # Tuner and Pocket still follow the chosen player's look
        await model('black84')
        await pg.evaluate("__retro._internals.act('form:L')"); await pg.wait_for_timeout(1500)
        check('the Tuner follows the player (Black \'84 -> black anodised)', await pg.evaluate("__retro.settings.mat") == 'anod')
        await pg.evaluate("__retro._internals.act('form:M')"); await pg.wait_for_timeout(1200)
        errors = await pg.evaluate("__retro.errors.slice()")
        check('no script errors', not errs and not errors, (errs + errors)[:4])
        await b.close()
    print(f"\n{sum(results)}/{len(results)} passed")
asyncio.run(main())
