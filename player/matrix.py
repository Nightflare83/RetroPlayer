import asyncio, json
from playwright.async_api import async_playwright
import cv2, numpy as np
import os
HERE = os.path.dirname(os.path.abspath(__file__))
URL = "file://" + HERE + "/harness.html"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 1500, "height": 900}, device_scale_factor=2)
        pg = await ctx.new_page()
        await pg.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true})")
        await pg.goto(URL); await pg.wait_for_timeout(500)
        await pg.evaluate("localStorage.setItem('retroplayer', JSON.stringify({form:'M', inPos:[20,70], size:{S:1.2,M:1.2,L:1.2}}))")
        await pg.reload(); await pg.wait_for_timeout(600)
        await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')"); 
        await pg.evaluate("Spicetify.Player.seek(97000); Spicetify.Player.play()")
        await pg.wait_for_timeout(1200)
        for form in "SML":
            shots = []
            for mat in ["alu","walnut","plastic","acrylic","anod","enamel"]:
                light = {"alu":"amber","walnut":"ember","plastic":"ice","acrylic":"rose","anod":"mint","enamel":"pearl"}[mat]
                await pg.evaluate(f"__retro.setLook({{form:'{form}', mat:'{mat}', light:'{light}'}})")
                await pg.wait_for_timeout(700)
                r = await pg.evaluate("(()=>{const r=document.querySelector('.rp-root').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
                f = f"/tmp/m_{form}_{mat}.png"
                await pg.screenshot(path=f, clip={"x": r[0], "y": r[1], "width": r[2], "height": r[3]})
                shots.append(f)
            ims = [cv2.imread(s) for s in shots]
            w = max(i.shape[1] for i in ims)
            ims = [cv2.copyMakeBorder(i, 8, 8, 8, 8 + w - i.shape[1], cv2.BORDER_CONSTANT, value=(30, 30, 30)) for i in ims]
            cv2.imwrite(f"/tmp/matrix_{form}.png", np.vstack(ims))
        await b.close()
asyncio.run(main())
