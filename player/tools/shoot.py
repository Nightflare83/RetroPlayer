"""Pictures of every colour, new and lived-in, the settings and the feet, as the player really runs:
   OUT=/tmp/pic COVER=some.jpg python3 tools/shoot.py silver SM 3d     (model, forms, 2d or 3d)"""
import asyncio,sys,json,os
H=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); COVER=os.environ.get('COVER')
from playwright.async_api import async_playwright
md,forms,mode=sys.argv[1:4]; O=os.environ.get('OUT','/tmp/pic')+'/'; os.makedirs(O,exist_ok=True)
CW={'silver':['silver','champagne','gunmetal','cobalt'],'black84':['graphite','silver84','mocha','slate'],'bauhaus':['stone','anthracite','sage','doveblue'],'dat':['titanium','champagne','bronze','onyx']}; NM={'silver':'ozaki','black84':'vectonic','bauhaus':'lohr','dat':'technix'}[md]
FN={'S':'small','M':'medium','L':'large','Z':'slim'}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); g=await b.new_page(viewport={'width':1400,'height':1000},device_scale_factor=2)
        await g.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true});window.__rpLegsAnywhere=1;"+("window.__rp3dAnywhere=1;window.__rp3dSrc='file://"+H+"/dist/3d/';" if mode=='3d' else ''))
        if COVER: await g.route('https://i.scdn.co/**',lambda r:r.fulfill(path=COVER,content_type='image/jpeg',headers={'Access-Control-Allow-Origin':'*'}))
        U='file://'+H+'/player/harness.html'; act=lambda a:g.evaluate("a=>__retro._internals.act(a)",a)
        for f in forms:
            z=1.5 if f!='L' else 1.3
            await g.goto(U); await g.evaluate("s=>localStorage.setItem('retroplayer',s)",json.dumps({'form':f,'model':md,'d3':mode=='3d','size':{f:z},'inPos':[20,20],'legs':False,'condition':'mint','scroll':'off'})); await g.reload()
            await g.evaluate("()=>{const P=Spicetify.Player,d=Object.getOwnPropertyDescriptor(P,'data');Object.defineProperty(P,'data',{configurable:true,get(){const v=d.get?d.get.call(P):d.value;if(v&&v.item)v.item.metadata.image_url='https://i.scdn.co/image/x';return v}})}")
            await g.click('#fakeapp'); await g.wait_for_function("window.__retro&&__retro._internals.stage"); await g.wait_for_timeout(1500); await g.evaluate("Spicetify.Player.play()"); await g.wait_for_timeout(2600)
            async def ready(look='true'):      # look: what must be on the screen (a busy machine takes its time over a change)
                await g.wait_for_function('(()=>{const l=__retro._internals.stage.look;return '+look+'})()',timeout=60000); await g.wait_for_timeout(700); await g.wait_for_function("!__retro._internals.stage.busy&&document.querySelectorAll('.rp-root').length===1",timeout=60000); await g.wait_for_timeout(250)
            base=f'{NM}_{FN[f]}_{mode}'
            for c in ('mint','lived'):
                await act('opt:condition:'+c)
                for i in range(4):
                    await act(f'cw:{i}'); await ready(f"l.cw==={i}"); await g.mouse.move(2,2); await g.locator('.rp-root').last.screenshot(path=O+f'{base}_{CW[md][i]}_{c}.png')
            await act('opt:condition:mint'); await act('cw:0'); await ready(); await act('drawer'); await ready()
            for t in ['look']+(['3d'] if mode=='3d' else [])+['tape','sound']:
                await act('tab:'+t); await ready(); await g.locator('.rp-root').last.screenshot(path=O+f'{base}_settings-{t}.png')
            await act('drawer'); await ready()
            if f in 'ML': await act('opt:legs:on'); await ready(); await g.locator('.rp-root').last.screenshot(path=O+f'{base}_feet.png')
        print(md,forms,mode,await g.evaluate("__retro.errors.slice(0,4)")); await b.close()
asyncio.run(main())
