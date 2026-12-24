"""A motion in pictures: the player's own time runs 12 times slower, one picture every STEP ms of it.
   OUT=/tmp/motion python3 tools/slow.py silver M key:stop,key:eject eject 16 60
   (model, form, what to press: the last one is photographed, "press:key:stop" holds a key down; name, pictures, step).
   The first picture comes a little late; the meters have moved further in it than they would have"""
import asyncio,sys,json,os
H=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from playwright.async_api import async_playwright
md,f,acts,name,N,STEP=sys.argv[1:7]; N=int(N); STEP=int(STEP); O=os.environ.get('OUT','/tmp/motion')+'/'; os.makedirs(O,exist_ok=True); K=12
NM={'silver':'ozaki','black84':'vectonic','bauhaus':'lohr','dat':'technix'}[md]; FN={'S':'small','M':'medium','L':'large','Z':'slim'}
SLOW="""{const pn=performance.now.bind(performance),dn=Date.now.bind(Date),D0=dn()-pn(),st=setTimeout.bind(window),si=setInterval.bind(window),ra=requestAnimationFrame.bind(window);let k=1,r0=0,v0=0;
const now=()=>v0+(pn()-r0)/k;performance.now=now;Date.now=()=>D0+now();window.setTimeout=(f,t=0,...a)=>st(f,t*k,...a);window.requestAnimationFrame=(f)=>ra(()=>f(now()));window.setInterval=(f,t,...a)=>{let on=true;const go=()=>st(()=>{if(on){f(...a);go()}},t*k);go();return {off(){on=false}}};const ci=clearInterval.bind(window);window.clearInterval=(i)=>i&&i.off?i.off():ci(i);
window.__slow=(n)=>{v0=now();r0=pn();k=n}}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); g=await b.new_page(viewport={'width':1300,'height':900},device_scale_factor=2)
        await g.add_init_script(SLOW); await g.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true});window.__rp3dAnywhere=1;window.__rp3dSrc='file://"+H+"/dist/3d/';")
        U='file://'+H+'/player/harness.html'; act=lambda a:g.evaluate("a=>__retro._internals.act(a)",a)
        await g.goto(U); await g.evaluate("s=>localStorage.setItem('retroplayer',s)",json.dumps({'form':f,'model':md,'d3':True,'size':{f:1.5 if f!='L' else 1.3},'inPos':[20,20],'legs':False,'scroll':'off'})); await g.reload()
        await g.click('#fakeapp'); await g.wait_for_function("window.__retro&&__retro._internals.stage"); await g.wait_for_timeout(1200); await g.evaluate("Spicetify.Player.play()"); await g.wait_for_timeout(3500); await g.wait_for_function("!__retro._internals.stage.busy")
        A=acts.split(',')
        for a in A[:-1]: await act(a); await g.wait_for_timeout(3200)
        c=await g.context.new_cdp_session(g); await c.send('Animation.enable'); await c.send('Animation.setPlaybackRate',{'playbackRate':1/K}); await g.evaluate(f"__slow({K})")
        r=await g.evaluate("(()=>{const b=document.querySelector('.rp-root').getBoundingClientRect();return [b.x,b.y,b.width,b.height]})()"); clip=dict(x=r[0],y=r[1],width=r[2],height=r[3])
        t0=await g.evaluate("performance.now()"); a=A[-1]
        if a.startswith('press:'):
            w=await g.evaluate("a=>__retro._internals.where(a)",a[6:]); await g.mouse.move(*w[:2]); await g.mouse.down()
        else: await act(a)
        T=[]
        for j in range(N):
            left=t0+j*STEP-await g.evaluate("performance.now()")
            if left>0: await g.wait_for_timeout(left*K)
            t=round(await g.evaluate("performance.now()")-t0); T.append(t); await g.screenshot(path=f"{O}{NM}_{FN[f]}_{name}_{j:02d}_{t:04d}ms.png",clip=clip)
            if a.startswith('press:') and j==N//2: await g.mouse.up()
        print(md,f,name,T,await g.evaluate("__retro.errors.slice(0,3)")); await b.close()
asyncio.run(main())
