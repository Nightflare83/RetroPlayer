"""sounds.py: what the outside review of the sounds found (December 2026), held down by measuring. Nobody hears here: whether a sound is
beautiful only an ear can tell. python3 launch/sounds.py [silver black84 bauhaus dat]"""
import asyncio,sys,os
import numpy as np
from playwright.async_api import async_playwright
H=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); n=bad=0
def t(w,ok,x=''):
    global n,bad; n+=1; bad+=not ok; print(('  ok  ' if ok else 'FAIL  ')+w,x)
db=lambda v:20*np.log10(np.sqrt(np.mean(v**2))+1e-9); ms=lambda d,a,b:d[int(a*48):int(b*48)]
STOP={'doorOpen_silver':130,'doorOpen_black84':980,'doorOpen_dat':780,'doorClose_silver':235,'doorClose_black84':330,'doorClose_dat':720,'doorClose_bauhaus':190,'datLoad':1320,'drawerOpen':300,'drawerClose':200}
async def one(p,md):
    b=await p.chromium.launch(); g=await b.new_page(); await g.goto('file://'+H+'/player/harness.html'); await g.wait_for_timeout(700)
    snd=lambda i:g.evaluate(f"__retro._internals.sfxChain('{i}','{md}').then(d=>[...d[0]].map((v,k)=>(v+d[1][k])/2))"); ids=await g.evaluate("__retro._internals.sfxList()"); L={}
    for i in ids: L[i]=np.array(await snd(i))
    for i,s in STOP.items():
        if not (i.endswith('_'+md) or '_' not in i and (not i.startswith('dat') or md=='dat')): continue
        d=L[i]; run,end=db(ms(d,s*.4,s*.6)),db(ms(d,s-45,s-15)); t(f'{md} {i}: what moves is heard until it arrives',end>run-7,(round(run,1),round(end,1)))
    w=np.array(await snd('wind')); lv=[db(ms(w,a,a+250)) for a in range(0,1500,250)]; t(f'{md} winding: the loop does not swell at its turn',lv[0]-np.mean(lv[1:])<.9,[round(v,1) for v in lv])
    loud={i:max(db(d[k:k+2400]) for k in range(0,len(d)-2400,600)) for i,d in L.items()}; key=max(loud[i] for i in {'silver':['pianoDown'],'black84':['softDown'],'bauhaus':['flushDown'],'dat':['capDown']}[md])
    t(f'{md}: the settings slide out no louder than a key falls',max(loud['drawerOpen'],loud['drawerClose'])<=key+1,[round(loud[i],1) for i in ('drawerOpen','drawerClose')]+[round(key,1)])
    t(f'{md}: nothing is cut off at full scale',max(abs(d).max() for d in L.values())<.9)
    if md=='dat':
        d=L['datSpinDown']; e=[db(ms(d,a,a+100)) for a in range(100,1300,100)]; t('dat: the drum only gets quieter as it runs down',max(b-a for a,b in zip(e,e[1:]))<1.5,[round(v) for v in e])
        d=L['datLoad'][:62000]; f=abs(np.fft.rfft(d))**2; q=np.fft.rfftfreq(len(d),1/48000); t('dat: loading is a gear motor, not a hum',f[q<130].sum()/f.sum()<.5,round(float(f[q<130].sum()/f.sum()),2))
    if md=='bauhaus':
        d=np.diff(L['needleDown'],2); c=[(abs(ms(d,a,a+4)).max()/np.sqrt(np.mean(ms(d,a-30,a-5)**2))) for a in (130,210,340,390,550)]; t('bauhaus: the run-in crackles',sum(v>5 for v in c)>=4,[round(float(v),1) for v in c])
    await b.close()
async def main():
    async with async_playwright() as p: await asyncio.gather(*[one(p,m) for m in (sys.argv[1:] or ['silver','black84','bauhaus','dat'])])
    print(f'{n-bad} of {n} pass'); sys.exit(1 if bad else 0)
asyncio.run(main())
