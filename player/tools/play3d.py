"""Pictures of the 3D mode (every player's deck; "model" in the settings) in the test page. OUT=dir PACK=folder of the packs python3 tools/play3d.py NAME 'json of settings' ['js to run, or @what:to,press'] ...
Settings are the player's own (cw, lamp, tape, tapePick, condition, screen, drawer...); each triple is one picture."""
import asyncio, sys, json, os
from playwright.async_api import async_playwright
H = os.path.dirname(os.path.abspath(__file__)); URL = "file://" + os.path.join(H, "..", "harness.html")
OUT = os.environ.get("OUT", "/tmp"); PACK = "file://" + os.path.abspath(os.environ.get("PACK", os.path.join(H, "..", "..", "dist", "3d"))) + "/"; DSF = float(os.environ.get("DSF", "2"))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); a = sys.argv[1:]
        for i in range(0, len(a), 3):
            pg = await b.new_page(viewport={"width": 1240, "height": 1000}, device_scale_factor=DSF)
            await pg.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true});window.__rp3dAnywhere=window.__rpLegsAnywhere=1;window.__rp3dSrc=%s" % json.dumps(PACK))
            st = {"form": "M", "inPos": [20, 60], "model": "black84", "scroll": "off", "size": {"M": 2}, "d3": True, "legs": False}; st.update(json.loads(a[i + 1] or '{}'))
            if isinstance(st.get("cw"), int): st["cw"] = {st["model"]: st["cw"]}
            await pg.goto(URL); await pg.evaluate("s=>localStorage.setItem('retroplayer',s)", json.dumps(st)); await pg.reload()
            await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')"); await pg.wait_for_timeout(600)
            await pg.evaluate("Spicetify.Player.play()"); await pg.wait_for_timeout(1200)
            do = a[i + 2] if i + 2 < len(a) else ''
            if do.startswith('@'):      # press these, one after another: @key:eject,drawer,tab:3d
                for act in do[1:].split(','): await pg.click(f'[data-act="{act}"]', force=True); await pg.wait_for_timeout(700)
            elif do: await pg.evaluate(do)
            if do: await pg.wait_for_timeout(1500)
            await (await pg.query_selector('.rp-root')).screenshot(path=f"{OUT}/{a[i]}.png")
            e = await pg.evaluate("__retro.errors.slice()")
            if e: print(a[i], e[:4])
        await b.close()
asyncio.run(main())
