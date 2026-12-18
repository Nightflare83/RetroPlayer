"""Picture of one or more players from the legibility page.  python3 look.py silver-M [black84-M ...]  -> /tmp/look_<id>.png"""
import asyncio, sys, os
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context(viewport={"width": 1640, "height": 1000}, device_scale_factor=2)).new_page()
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        for id in sys.argv[1:]:
            await pg.goto("file://" + HERE + "/legib.html?state=" + os.environ.get("STATE", "") + "&cw=" + os.environ.get("CW", "") + "&only=" + id); await pg.wait_for_function("window.READY", timeout=60000); await pg.wait_for_timeout(300)
            el = await pg.query_selector('.c > svg'); await el.screenshot(path=f"/tmp/look_{id}.png")
        print("errors", errs[:3]); await b.close()
asyncio.run(main())
