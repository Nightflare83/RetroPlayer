"""Checks the three players inside the stand-in Spotify: each one opens, its controls work, nothing errors.
   python3 collection_test.py [1 2 3 4 5]   (pictures go to /tmp/ct_<model>.png)"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
URL = "file://" + HERE + "/harness.html"
results = []
PARTS = [int(a) for a in sys.argv[1:]]      # five parts that can run side by side; none named: all of them
want = lambda n: not PARTS or n in PARTS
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

        if want(1):
            for k in ['silver', 'black84', 'bauhaus']:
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
                latch = k == 'silver'      # Ozaki: rows of interlocking buttons, one per position
                await click(f"switch:shuffle:{1 if before['sh'] != 1 else 0}" if latch else 'switch:shuffle'); await pg.wait_for_timeout(500)
                after = await state()
                check(f'{k}: shuffle control changes shuffle', after['sh'] != before['sh'], (before['sh'], after['sh']))
                b2 = await state(); await click(f"switch:repeat:{1 if b2['rp'] != 1 else 0}" if latch else 'switch:repeat'); await pg.wait_for_timeout(500)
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
                  if (p.bars) { const c = p.bars.cv; if (!c) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let lit = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) lit++; return lit > 50; }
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
            # the maker's name opens the showroom; a card or a colour in it picks the player; keys pick one too; the old look fades out and is gone
            await model('silver')
            seq = []
            for k in ['black84', 'bauhaus', 'dat', 'silver']:
                await click('showroom'); await pg.wait_for_timeout(500)
                shown = await pg.evaluate("document.querySelectorAll('.rp-show .rp-card').length")
                card = await pg.evaluate(f"(()=>{{const e=document.querySelector('.rp-card[data-act^=\"look:{k}:\"] img');const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}})()")
                await pg.mouse.click(card[0], card[1]); await pg.wait_for_timeout(900); seq.append((shown, await pg.evaluate("__retro.settings.model")))
            check("The maker's name opens the showroom, and a card picks the player", seq == [(4, 'black84'), (4, 'bauhaus'), (4, 'dat'), (4, 'silver')], seq)
            await click('showroom'); await pg.wait_for_timeout(500)
            sw = await pg.evaluate("(()=>{const e=document.querySelector('.rp-sw[data-act=\"look:bauhaus:2\"]');const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
            await pg.mouse.click(sw[0], sw[1]); await pg.wait_for_timeout(900)
            check('...and a colour under a card picks that player in that colour', await pg.evaluate("[__retro.settings.model, __retro.settings.cw.bauhaus]") == ['bauhaus', 2])
            await pg.evaluate("__retro._internals.act('cw:0')"); await pg.wait_for_timeout(700)
            await click('showroom'); await pg.wait_for_timeout(400); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
            check('Escape closes the showroom', await pg.evaluate("!document.querySelector('.rp-show')"))
            await model('silver')
            check('...and the old look is removed after its fade', await pg.evaluate("document.querySelectorAll('.rp-root').length") == 1)
            await pg.evaluate("document.querySelector('.rp-root').focus()")
            await pg.keyboard.press('2'); await pg.wait_for_timeout(800)
            check("Key 2 picks Black '84", await pg.evaluate("__retro.settings.model") == 'black84')
            await pg.keyboard.press('t'); await pg.wait_for_timeout(800)
            check('Key T moves to the next player', await pg.evaluate("__retro.settings.model") == 'bauhaus')
            t2 = await pg.evaluate("(async()=>{const t0=performance.now(); await __retro.setLook({model:'black84'}); return performance.now()-t0})()")
            check('A player seen before comes back at once', t2 < 40, f"{t2:.0f} ms")
            # snapped to the top-right corner, the player stays there through every change of player and size; the player button doesn't move
            host = await pg.evaluate("(() => { const h = document.getElementById('retro-host'); return [h.offsetLeft, h.offsetTop, h.offsetWidth]; })()")
            hb = await pg.evaluate("(() => { const r = document.getElementById('retro-host').getBoundingClientRect(); return [r.left + 10, r.top + 70]; })()")      # plain panel, clear of the maker's name
            await pg.mouse.move(hb[0], hb[1]); await pg.mouse.down(); await pg.mouse.move(hb[0] + 2000, hb[1] - 2000, steps=8); await pg.mouse.up(); await pg.wait_for_timeout(400)
            snap = await pg.evaluate("__retro.settings.snap")
            check('Dragging to the top-right corner snaps there', snap == ['R', 'T'], snap)
            spots = []
            for k in ['black84', 'bauhaus', 'silver']:
                await pg.evaluate(f"__retro._internals.act('model:{k}')"); await pg.wait_for_timeout(900)
                r = await pg.evaluate("(() => { const h = document.getElementById('retro-host'); return [innerWidth - (h.offsetLeft + h.offsetWidth), h.offsetTop]; })()")
                bp = await where('drawer'); spots.append((r[0], r[1], round(bp[0]), round(bp[1])))
            for f in ['S', 'L', 'M']:
                await pg.evaluate(f"__retro._internals.act('form:{f}')"); await pg.wait_for_timeout(1300)
                r = await pg.evaluate("(() => { const h = document.getElementById('retro-host'); return [innerWidth - (h.offsetLeft + h.offsetWidth), h.offsetTop]; })()")
                bp = await where('drawer'); spots.append((r[0], r[1], round(bp[0]), round(bp[1])))
            check('...it stays in the corner for every player and size', len({(a, b) for a, b, _, _ in spots}) == 1, spots)
            # Lohr's stand in line with its own right margin, 12 units further in than the others'
            check('...and the window buttons stay on the same spot (one for the decks, Lohr a little further in, one for the small and large players)', len({(c, d) for _, _, c, d in [spots[0]] + spots[2:3] + spots[5:]}) == 1 and spots[1][3] == spots[0][3] and 0 < spots[0][2] - spots[1][2] <= 20 and len({(c, d) for _, _, c, d in spots[3:5]}) == 1, spots)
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
        if want(2):
            # four colourways for every player, in every size; key C steps through them
            cwok = True
            for k in ['silver', 'black84', 'dat', 'bauhaus']:
                await pg.evaluate(f"__retro._internals.act('model:{k}')"); await pg.wait_for_timeout(700)
                for c in [1, 2, 3, 0]:
                    await pg.evaluate(f"__retro._internals.act('cw:{c}')"); await pg.wait_for_timeout(700)
                    got = await pg.evaluate("[__retro.settings.cw[__retro.settings.model], __retro._internals.stage.look.cw]")
                    if got != [c, c]: cwok = False
            check('Every player has four colourways that draw', cwok)
            await pg.evaluate("document.querySelector('.rp-root').focus()")
            await pg.keyboard.press('c'); await pg.wait_for_timeout(800)
            check('Key C moves to the next colour', await pg.evaluate("__retro.settings.cw.bauhaus") == 1)
            await pg.evaluate("__retro._internals.act('drawer')"); await pg.wait_for_timeout(900)
            names = await pg.evaluate("[...document.querySelectorAll('[data-act^=\"cw:\"]')].map(e => e.textContent)")
            check('The drawer lists the colours by name', names == ['Stone', 'Anthracite', 'Sage', 'Dove blue'], names)
            await pg.evaluate("__retro._internals.act('drawer')"); await pg.wait_for_timeout(900)
            await pg.evaluate("__retro._internals.act('cw:0')"); await pg.wait_for_timeout(700)
        if want(3):
            # Eject: the door swings forward on its bottom hinge and the tape, in the door's holder, tilts out with it
            await model('silver')
            await click('key:eject'); await pg.wait_for_timeout(900)
            door = await pg.evaluate("(()=>{const P=__retro._internals.stage.parts, d=P.door.wrap, c=P.cassette.wrap; const hy=(w)=>parseFloat(w.style.top)+parseFloat(w.style.transformOrigin.split(' ')[1]); return [d.style.transform, c.style.transform, Math.abs(hy(d)-hy(c)) < .5]})()")
            check('Eject swings the door open on its hinge, the tape tilting with it', 'rotateX(-24deg)' in door[0] and door[0] == door[1] and door[2], door)
            await click('drawer'); await pg.wait_for_timeout(900)
            door = await pg.evaluate("[__retro._internals.stage.parts.door.wrap.style.transform, __retro._internals.stage.parts.cassette.wrap.style.transform]")
            check('Closing the drawer closes the door again', door == ['', ''], door)
            # keys travel under the finger and come back; the VU scale is a voltmeter's
            for k in ['silver', 'black84', 'bauhaus', 'dat']:
                await model(k); await pg.wait_for_timeout(500)
                off = "parseFloat((getComputedStyle(__retro._internals.stage.parts.key_ff.el).translate.split(' ')[1]) || 0)"
                pt = await where('key:ff'); await pg.mouse.move(pt[0], pt[1]); await pg.mouse.down(); await pg.wait_for_timeout(150); d1 = await pg.evaluate(off)
                await pg.mouse.up(); await pg.wait_for_timeout(450); d2 = await pg.evaluate(off)
                check(f'{k}: a key goes down under the finger and springs back', d1 > .5 and abs(d2) < .05, [d1, d2])
            await model('black84'); await pg.evaluate("Spicetify.Player.play()"); await pg.wait_for_timeout(1200); await pg.evaluate("Spicetify.Player.pause()"); await pg.wait_for_timeout(5500)
            lit = await pg.evaluate("(() => { const c = __retro._internals.stage.parts.bars.cv, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) n++; return n; })()")
            check('black84: the level bars go dark after a pause, held peaks too', lit == 0, lit)
            fr = await pg.evaluate("[-20, 0, 3].map((v) => +(__retro._internals.RPE || window.RPE).vuFrac(v).toFixed(3))")
            check('VU meters follow the voltage: 0 VU at 71 % of the swing', fr == [.071, .708, 1], fr)
            snd = await pg.evaluate("(async () => { const o = []; for (const m of ['silver', 'black84', 'bauhaus', 'dat']) { const d = await __retro._internals.sfxChain('wind', m); o.push(Math.max(...d[0].map(Math.abs))); } return o; })()")
            check('winding is heard on every player, never loud', all(.02 < q < .4 for q in snd), [round(q, 2) for q in snd])
        if want(4):
            # the transport behaves like a machine: Eject stops the tape before the door opens, Play pushes the door shut, one sound for each action
            V = "[__retro._internals.view('playing'), !!__retro._internals.ui.doorOpen]"
            for k, tape in [('silver', 'umi'), ('black84', 'kestrel'), ('bauhaus', 'nordOrange'), ('dat', 'meri')]:
                await model(k); await pg.evaluate("__retro._internals.act('cw:3')"); await pg.wait_for_timeout(900)
                check(f'{k}: the fourth colour has its own tape', await pg.evaluate("__retro._internals.stage.D && (__retro._internals.RPE || window.RPE)[__retro.settings.model === 'dat' ? 'DAT_FOR' : 'CAS_FOR'][__retro.settings.model][3]") == tape)
                await click('key:play'); await pg.wait_for_timeout(900 if k != 'dat' else 4000)
                a0 = await pg.evaluate(V)
                if k != 'dat':
                    up = "__retro._internals.stage.parts.nip.el.classList.contains('rp-up') || !!__retro._internals.stage.parts.nip.el.querySelector('.rp-up') || __retro._internals.stage.parts.nip.wrap.classList.contains('rp-up')"
                    await pg.evaluate("window._heads = []; window._ht = setInterval(() => window._heads.push(%s), 30)" % up)
                    await pg.wait_for_timeout(150); await click('key:ff'); await pg.wait_for_timeout(1300)
                    hs = await pg.evaluate("(clearInterval(window._ht), window._heads)"); h0, h1, h2 = hs[0], (False if False in hs else True), hs[-1]
                    check(f'{k}: the heads leave the tape for a skip and come back', h0 and h2 and not h1, [h0, h1, h2])
                await click('key:eject'); await pg.wait_for_timeout(120); a1 = await pg.evaluate(V)
                await pg.wait_for_timeout(1500 if k != 'dat' else 2600); a2 = await pg.evaluate(V)
                check(f'{k}: Eject stops the song first, then opens', a0 == [True, False] and not a1[0] and a2 == [False, True], [a0, a1, a2])
                await click('key:play'); await pg.wait_for_timeout(1200 if k != 'dat' else 4400); a3 = await pg.evaluate(V)
                check(f'{k}: Play shuts the door and plays', a3 == [True, False], a3)
                await pg.evaluate("__retro._internals.act('cw:0')"); await pg.wait_for_timeout(700)
        if want(5):
            # every player has its own small and large version, and they work
            for k in ['silver', 'black84', 'bauhaus', 'dat']:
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
                    turn = "__retro._internals.turn"
                    if f == 'S' and k != 'bauhaus':      # the portables hold a tape, and it turns
                        if not (await state())['playing']: await click('key:playpause'); await pg.wait_for_timeout(700)
                        r = await pg.evaluate(turn + "('reelLHub')"); check(f'{k} S: the tape turns while it plays', r and r[0] == 'running', r)
                    if k == 'bauhaus' and f == 'L':      # the record player: the record turns, the arm swings over; both rest after Stop
                        await pg.wait_for_timeout(1500); r = await pg.evaluate(f"[{turn}('record'), {turn}('arm')]")
                        await click('key:stop'); await pg.wait_for_timeout(2200); r2 = await pg.evaluate(f"[{turn}('record'), {turn}('arm')]")
                        check('bauhaus L: record and tonearm play and come to rest', r[0][0] == 'running' and abs(r[0][1] - .75) < .02 and 'rotate' in r[1][0] and r2[0][0] == 'paused' and 'rotate' not in r2[1][0], [r, r2])
                        await click('key:play'); await pg.wait_for_timeout(300)
                    if f == 'S' and k in ('black84', 'dat'):
                        v0 = (await state())['vol']; await click('vol:+')
                        check(f'{k} S: VOL + works', (await state())['vol'] > v0)
                    elif f == 'S':
                        pt = await where('knob:vol'); v0 = (await state())['vol']
                        await pg.mouse.move(pt[0], pt[1]); await pg.mouse.wheel(0, 200 if v0 > .5 else -200); await pg.wait_for_timeout(400)
                        check(f'{k} S: volume knob works', abs((await state())['vol'] - v0) > .02)
                    if f == 'L':
                        x0 = await pg.evaluate("__retro._internals.ST.x")
                        await click('tune:+') or await click('preset:0' if x0 > 60 else 'preset:1') or await pg.mouse.click((lambda w: w[0] + w[2] * .3)(await where('knob:tune')), (await where('knob:tune'))[1]); await pg.wait_for_timeout(1400)
                        check(f'{k} L: next station moves the dial', await pg.evaluate("__retro._internals.ST.x") != x0)
                        s1 = await pg.evaluate("__retro.settings.source"); await click('source:2' if s1 != 2 else 'source:0'); await pg.wait_for_timeout(900)
                        check(f'{k} L: the source names switch the source', await pg.evaluate("__retro.settings.source") != s1)
                        await pg.evaluate("__retro._internals.act('form:M')"); await pg.wait_for_timeout(1200)
            # Tuner and Pocket still follow the chosen player's look
            await model('black84')
            await pg.evaluate("__retro._internals.act('form:L')"); await pg.wait_for_timeout(1500)
            check('the Tuner follows the player (Black \'84 -> black anodised)', await pg.evaluate("__retro._internals.stage.D.model") == 'black84')
            await pg.evaluate("__retro._internals.act('form:M')"); await pg.wait_for_timeout(1200)
        errors = await pg.evaluate("__retro.errors.slice()")
        check('no script errors', not errs and not errors, (errs + errors)[:4])
        await b.close()
    print(f"\n{sum(results)}/{len(results)} passed"); sys.exit(0 if all(results) else 1)
asyncio.run(main())
