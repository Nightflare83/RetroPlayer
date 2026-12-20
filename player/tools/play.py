import asyncio, sys, json
from playwright.async_api import async_playwright
URL = "file://" + __import__("os").path.abspath(__import__("os").path.join(__import__("os").path.dirname(__file__), "..", "harness.html"))
OUT = __import__("os").environ.get("OUT", "/tmp")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={"width": 1400, "height": 900}, device_scale_factor=2)
        await pg.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true})")
        await pg.goto(URL)
        for md in (sys.argv[2].split(',') if len(sys.argv)>2 else ['silver', 'black84', 'bauhaus', 'dat']):
            for cw in range(int(sys.argv[1]) if len(sys.argv)>1 else 3):
                for cond in ['mint', 'lived']:
                    st = {"form": "M", "inPos": [20, 60], "model": md, "cw": {md: cw}, "scroll": "off", "size": {"M": 2}, "condition": cond}
                    await pg.evaluate(f"localStorage.setItem('retroplayer', JSON.stringify({json.dumps(st)}))"); await pg.reload()
                    await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')"); await pg.wait_for_timeout(900)
                    await pg.evaluate("Spicetify.Player.play()"); await pg.wait_for_timeout(1500)
                    await (await pg.query_selector('.rp-root')).screenshot(path=f"{OUT}/pl_{md}{cw}_{cond}.png", animations="disabled")
                    e = await pg.evaluate("__retro.errors.slice()")
                    if e: print(md, cw, cond, e[:2])
        await b.close()
asyncio.run(main())
