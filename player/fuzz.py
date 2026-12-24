"""Every control of every player and size, pressed in turn, plus old saved settings: nothing may throw.
   python3 fuzz.py [1 2 3]   (three sets of old settings that can run side by side; none = all)"""
import asyncio, os, random, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
URL = "file://" + HERE + "/harness.html"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        res = []
        for nr, old in enumerate([{"form": "L", "mat": "walnut", "light": "ice", "size": {"S": 1.0, "M": 1.4, "L": 0.9, "Z": 1}, "inPos": [40, 80]},
                    {"form": "S", "mat": "plastic", "drawer": True, "inPos": [40, 80], "lyrics": True, "sound": False},
                    {"form": "Z", "model": "nonsense", "scroll": "weird", "soundVol": 7, "snap": "x", "inPos": [40, 80]}], 1):
            if sys.argv[1:] and str(nr) not in sys.argv[1:]: continue
            ctx = await b.new_context(viewport={"width": 1400, "height": 900}); pg = await ctx.new_page()
            errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true})")
            await pg.goto(URL); await pg.evaluate(f"localStorage.setItem('retroplayer', JSON.stringify({old!r}))".replace("True", "true").replace("False", "false"))
            await pg.reload(); await pg.click('#fakeapp'); await pg.wait_for_timeout(1500)
            st = await pg.evaluate("[__retro.settings.model, __retro.settings.scroll, __retro.settings.soundVol, JSON.stringify(__retro.settings.snap)]")
            res.append(('old settings ' + old['form'], st))
            if old['form'] == 'Z': await pg.evaluate("__retro._internals.act('unshade')"); await pg.wait_for_timeout(800)
            for md in ['silver', 'black84', 'bauhaus', 'dat']:
                await pg.evaluate(f"__retro._internals.act('model:{md}')"); await pg.wait_for_timeout(700)
                for f in ['M', 'S', 'L']:
                    await pg.evaluate(f"__retro._internals.act('form:{f}')"); await pg.wait_for_timeout(900)
                    acts = await pg.evaluate("[...new Set([...document.querySelectorAll('.rp-root [data-act]')].map(e => e.dataset.act))]")
                    for a in acts:
                        if a in ('close', 'shade') or a.startswith('form:') or a.startswith('model:') or a == 'player:next': continue
                        pt = await pg.evaluate(f"__retro._internals.where({a!r})")
                        if not pt: continue
                        await pg.mouse.click(pt[0], pt[1]); await pg.wait_for_timeout(120)
                        if a in ('drawer', 'key:eject'):
                            await pg.wait_for_timeout(500)
                            if await pg.evaluate("__retro.settings.drawer"): await pg.evaluate("__retro._internals.act('drawer')"); await pg.wait_for_timeout(500)
            await pg.keyboard.press('t'); await pg.keyboard.press('1'); await pg.keyboard.press(' '); await pg.wait_for_timeout(600)
            e2 = await pg.evaluate("__retro.errors.slice(0, 5)")
            res.append(('errors', errs[:3] + e2))
            await ctx.close()
        for r in res: print(*r)
        await b.close()
    sys.exit(1 if any(r[0] == 'errors' and r[1] for r in res) else 0)
asyncio.run(main())
