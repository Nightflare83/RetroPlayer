import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page()
        await pg.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true})")
        await pg.goto("file://" + __import__("os").path.abspath(__import__("os").path.join(__import__("os").path.dirname(__file__), "..", "harness.html")))
        await pg.evaluate("localStorage.setItem('retroplayer', JSON.stringify({form:'M', inPos:[40,80], model:'silver', condition:'lived'}))"); await pg.reload()
        await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')"); await pg.wait_for_timeout(1000)
        R="(()=>{const a=__retro._internals.stage.parts.reelLHub.anim; return [a.playState, Math.round(a.playbackRate*1000)/1000]})()"
        print('stopped     ', await pg.evaluate(R))
        await pg.evaluate("__retro._internals.act('key:play')"); await pg.wait_for_timeout(120); print('play +0.12 s', await pg.evaluate(R))
        await pg.wait_for_timeout(600); print('play +0.72 s', await pg.evaluate(R))
        for i in range(6):
            await pg.wait_for_timeout(400); print('lived rate', await pg.evaluate(R))
        await pg.evaluate("__retro._internals.act('key:pause')"); await pg.wait_for_timeout(100); print('pause +0.1 s', await pg.evaluate(R))
        await pg.wait_for_timeout(600); print('pause +0.7 s', await pg.evaluate(R), 'heads lifted:', await pg.evaluate("__retro._internals.stage.parts.heads.el.style.transform"))
        print('errors', await pg.evaluate("__retro.errors.slice()"))
        await b.close()
asyncio.run(main())
