import asyncio, json, sys, collections
from playwright.async_api import async_playwright
URL = "file://" + __import__("os").path.abspath(__import__("os").path.join(__import__("os").path.dirname(__file__), "..", "harness.html"))
FORMS = sys.argv[1:] or ['M','S','L','Z']
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for md in ['silver','black84','bauhaus','dat']:
          for form in FORMS:
            ctx = await b.new_context(viewport={"width":1300,"height":800}); pg = await ctx.new_page()
            await pg.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true})")
            await pg.goto(URL); await pg.evaluate(f"localStorage.setItem('retroplayer', JSON.stringify({{form:'{form}', inPos:[40,80], model:'{md}', size:{{S:1.4,M:1.4,L:1.2,Z:1.4}}}}))"); await pg.reload()
            await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')"); 
            await pg.evaluate("Spicetify.Player.play(); Spicetify.Player.next()"); await pg.wait_for_timeout(2500)
            cdp = await ctx.new_cdp_session(pg)
            await cdp.send("Performance.enable"); await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", {"interval": 200})
            m0 = {m["name"]: m["value"] for m in (await cdp.send("Performance.getMetrics"))["metrics"]}
            await cdp.send("Profiler.start"); await pg.wait_for_timeout(6000); prof = (await cdp.send("Profiler.stop"))["profile"]
            m1 = {m["name"]: m["value"] for m in (await cdp.send("Performance.getMetrics"))["metrics"]}
            d = lambda k: (m1.get(k,0)-m0.get(k,0))
            # self time per function
            nodes = {n["id"]: n for n in prof["nodes"]}; cnt = collections.Counter(prof["samples"]); tot = sum(cnt.values())
            selft = collections.Counter()
            for nid, c in cnt.items():
                cf = nodes[nid]["callFrame"]; name = cf["functionName"] or '(anon)'
                if name in ('(idle)','(program)','(garbage collector)'): selft[name]+=c; continue
                selft[f"{name}:{cf['lineNumber']+1}"] += c
            top = [(k, round(v/tot*100,1)) for k,v in selft.most_common(9) if k!='(idle)']
            print(f"{md:8} {form}  task {d('TaskDuration')/6*100:5.1f}%  script {d('ScriptDuration')/6*100:4.1f}%  layout {d('LayoutDuration')/6*100:4.1f}% ({int(d('LayoutCount'))})  style {d('RecalcStyleDuration')/6*100:4.1f}% ({int(d('RecalcStyleCount'))})  heap {m1['JSHeapUsedSize']/1e6:.1f}MB nodes {int(m1['Nodes'])}")
            print('     ', top)
            await ctx.close()
        await b.close()
asyncio.run(main())
