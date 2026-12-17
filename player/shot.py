import asyncio, sys
from playwright.async_api import async_playwright
import os
HERE = os.path.dirname(os.path.abspath(__file__))

OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/rp3.png"


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await (await b.new_context(viewport={"width": 1400, "height": 900}, device_scale_factor=2)).new_page()
        errs = []
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        await pg.goto("file://" + HERE + "/" + (sys.argv[2] if len(sys.argv) > 2 else "preview.html"))
        await pg.wait_for_function("document.body.dataset.done", timeout=120000)
        err = await pg.evaluate("document.body.dataset.err")
        if err:
            print("ERR", err)
        print("console errors:", errs[:5])
        await pg.screenshot(path=OUT, full_page=True)
        rects = await pg.evaluate("[...document.querySelectorAll('.win,.crop')].map(d=>{const r=d.getBoundingClientRect();return [r.left,r.top+scrollY,r.width,r.height]})")
        for i, r in enumerate(rects):
            await pg.screenshot(path=f"/tmp/rp3_{i}.png", clip={"x": r[0] - 6, "y": r[1] - 6, "width": r[2] + 12, "height": r[3] + 12}, full_page=True)
        print(len(rects), "crops")
        await b.close()

asyncio.run(main())
