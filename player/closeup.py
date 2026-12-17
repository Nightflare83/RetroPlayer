import asyncio, sys, base64
from playwright.async_api import async_playwright
import os
HERE = os.path.dirname(os.path.abspath(__file__))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={"width": 800, "height": 600})
        for q in sys.argv[1:]:
            await pg.goto("file://" + HERE + "/closeup.html?" + q); await pg.wait_for_function("document.body.dataset.done", timeout=60000)
            d = await pg.evaluate("document.querySelector('canvas').toDataURL()")
            open('/tmp/cu_' + q.replace('&', '_').replace('=', '') + '.png', 'wb').write(base64.b64decode(d.split(',')[1]))
        await b.close()
asyncio.run(main())
