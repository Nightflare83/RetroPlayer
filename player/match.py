"""2D and 3D are one machine: the panel's colour in the middle, both ways. python3 match.py [silver black84 bauhaus dat]
   Fails above 8 steps of L* or .08 of saturation (Lohr's enamel and the metals alike). Prints every pair."""
import asyncio,json,sys,os,io,colorsys
from playwright.async_api import async_playwright
from PIL import Image
H=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def lab(c):
    f=lambda v:v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
    y=sum(k*f(v/255) for k,v in zip((.2126,.7152,.0722),c)); h,s,_=colorsys.rgb_to_hsv(*[v/255 for v in c]); return (116*y**(1/3)-16 if y>.008856 else 903.3*y),s,h*360
# a plain place on the panel, in units: x, y, w, h
AT={'silver':{'M':(200,240,180,5),'S':(170,130,130,4),'L':(196,156,90,4)},'black84':{'M':(100,238,120,6),'S':(30,269,110,4),'L':(170,17,130,5)},'bauhaus':{'M':(180,239,150,5),'S':(40,284,100,5),'L':(244,185,9,30)},'dat':{'M':(260,241,130,5),'L':(292,170,22,16)}}
# a coloured part: Lohr's orange play key has to be orange both ways (its lower edge, beside the symbol)
PART={'bauhaus':{'M':(259,228.6,17,2.4)}}
async def main():
    bad=0; n=0
    async with async_playwright() as p:
        b=await p.chromium.launch()
        async def one(md,f,cw,at=None):
            nonlocal bad,n; r=[]
            for d3 in (False,True):
                x=await b.new_context(viewport={'width':1300,'height':900}); g=await x.new_page()
                await g.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true});window.__rp3dAnywhere=1;window.__rp3dSrc='file://"+H+"/dist/3d/'")
                await g.goto('file://'+H+'/player/harness.html'); await g.evaluate("s=>localStorage.setItem('retroplayer',s)",json.dumps({'form':f,'model':md,'cw':{md:cw},'d3':d3,'size':{f:1.5},'inPos':[0,0],'motion':'off'})); await g.reload()
                await g.click('#fakeapp'); await g.wait_for_function("window.__retro&&__retro._internals.stage&&!__retro._internals.stage.busy"); await g.wait_for_timeout(900)
                q=await g.evaluate("(()=>{const b=[...document.querySelectorAll('.rp-root')].pop().getBoundingClientRect(),s=__retro._internals.stage;return [b.x,b.y,s.sc,b.height/s.sc]})()"); X,Y,W,Hh=at or AT[md][f]; s=q[2]
                im=Image.open(io.BytesIO(await g.screenshot(clip=dict(x=q[0]+X*s,y=q[1]+Y*s,width=W*s,height=Hh*s)))).convert('RGB'); r.append((im.resize((1,1),Image.BOX).getpixel((0,0)),q[3])); await x.close()
            (a,ha),(c,_)=r; A=lab(a); C=lab(c); dl=C[0]-A[0]; ds=C[1]-A[1]; ok=(abs(dl)<=8 and abs(ds)<=.08) if not at else all(v[1]>.55 and 5<v[2]<35 for v in (A,C)); n+=1; bad+=not ok
            print(('  ok  ' if ok else 'FAIL  ')+f"{md} {f} {cw}{' coloured key' if at else ''}: 2D #%02x%02x%02x"%a+f" L{A[0]:.0f} S{A[1]:.2f}   3D #%02x%02x%02x"%c+f" L{C[0]:.0f} S{C[1]:.2f} H{C[2]:.0f}   {dl:+.1f} {ds:+.2f}",flush=True)
        J=[one(m,f,c) for m in (sys.argv[1:] or list(AT)) for f in AT[m] for c in range(4)]+[one(m,f,c,v) for m in (sys.argv[1:] or list(AT)) for f,v in PART.get(m,{}).items() for c in (0,2)]
        for i in range(0,len(J),4): await asyncio.gather(*J[i:i+4])
        await b.close()
    print(f'{n-bad} of {n} pass'); sys.exit(1 if bad else 0)
asyncio.run(main())
