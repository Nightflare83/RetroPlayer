import asyncio, cv2, numpy as np
from playwright.async_api import async_playwright
import os
HERE = os.path.dirname(os.path.abspath(__file__))
MATS=['alu','walnut','plastic','acrylic','anod','enamel']; LIGHTS=['amber','ember','ice','rose','mint','pearl']
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":1500,"height":900},device_scale_factor=2); pg=await ctx.new_page()
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true})")
        await pg.goto("file://" + HERE + "/harness.html"); await pg.wait_for_timeout(500)
        await pg.evaluate("localStorage.setItem('retroplayer', JSON.stringify({inPos:[20,70], size:{S:1,M:1,L:1,Z:1}}))"); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')"); await pg.evaluate("Spicetify.Player.play(); Spicetify.Player.seek(100000)"); await pg.wait_for_timeout(800)
        shots={}
        for f in ['M','S','L','Z']:
            for i,m in enumerate(MATS):
                await pg.evaluate(f"__retro.setLook({{form:'{f}', mat:'{m}', light:'{LIGHTS[i]}'}})"); await pg.wait_for_timeout(700)
                el=await pg.query_selector('.rp-root'); path=f"/tmp/sw_{f}_{m}.png"; await el.screenshot(path=path); shots[(f,m)]=path
        # drawer open in each form
        for f in ['M','S','Z']:
            await pg.evaluate(f"__retro.setLook({{form:'{f}', mat:'alu', light:'amber'}})"); await pg.wait_for_timeout(600)
            await pg.evaluate("__retro._internals.act('drawer')"); await pg.wait_for_timeout(700)
            el=await pg.query_selector('.rp-root'); await el.screenshot(path=f"/tmp/sw_drawer_{f}.png")
            await pg.evaluate("__retro._internals.act('drawer')"); await pg.wait_for_timeout(500)
        print('errors', errs, await pg.evaluate("__retro.errors"))
        await b.close()
    for f in ['M','S','L','Z']:
        ims=[cv2.imread(f"/tmp/sw_{f}_{m}.png") for m in MATS]
        w=max(i.shape[1] for i in ims); ims=[cv2.copyMakeBorder(i,10,10,10,10+w-i.shape[1],cv2.BORDER_CONSTANT,value=(38,40,43)) for i in ims]
        rows=[np.hstack(ims[k:k+2]) for k in range(0,6,2)]
        cv2.imwrite(f"/tmp/sheet_{f}.jpg", cv2.resize(np.vstack(rows),None,fx=0.5,fy=0.5,interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY,90])
asyncio.run(main())
