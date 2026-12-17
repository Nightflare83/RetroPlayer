import asyncio, sys
from playwright.async_api import async_playwright
import os
HERE = os.path.dirname(os.path.abspath(__file__))
URL = "file://" + HERE + "/harness.html"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 1300, "height": 800}, device_scale_factor=2)
        pg = await ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        await pg.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true})")
        await pg.goto(URL); await pg.wait_for_timeout(800)
        form = sys.argv[1] if len(sys.argv) > 1 else 'M'
        await pg.evaluate(f"localStorage.setItem('retroplayer', JSON.stringify({{form:'{form}', inPos:[40,80]}}))")
        await pg.reload(); await pg.wait_for_timeout(800)
        t0 = await pg.evaluate("performance.now()")
        await pg.click('#fakeapp'); 
        await pg.wait_for_function("__retro.isOpen() && document.querySelector('.rp-root')", timeout=15000)
        t1 = await pg.evaluate("performance.now()")
        await pg.evaluate("Spicetify.Player.play()")
        await pg.wait_for_timeout(2500)
        print("open ms", round(t1 - t0), "diag", await pg.evaluate("JSON.stringify(__retro.diag())"))
        await pg.screenshot(path=f"/tmp/smoke_{form}.png", clip={"x": 30, "y": 70, "width": 800, "height": 340})
        print("errors", errs[:8])
        await b.close()
asyncio.run(main())
