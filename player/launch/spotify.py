"""When Spotify changes: every part of Spotify the player uses is taken away, made to throw, never to answer, or to answer nonsense, one at a time.
   The player must open, stay alive and answer its keys. python3 launch/spotify.py [part/parts, e.g. 1/3]"""
import asyncio,sys,json
from playwright.async_api import async_playwright
from common import *
PARTS=['Player.data','Player.play','Player.pause','Player.next','Player.back','Player.seek','Player.getVolume','Player.setVolume','Player.setShuffle','Player.setRepeat','Player.playUri','Player.addEventListener',
 'Platform.PlayerAPI','Platform.PlaybackAPI','Platform.LibraryAPI','Platform.LibraryAPI.contains','Platform.LibraryAPI.add','Platform.LibraryAPI.getContents','Platform.LibraryAPI.getTracks','Platform.RootlistAPI','Platform.RootlistAPI.getContents','Platform.ConnectAPI','Platform.History',
 'CosmosAsync','CosmosAsync.get','CosmosAsync.put','getAudioData','showNotification','Player','Platform']
MODES=['missing','throws','silent','nonsense']
PATCH="""(()=>{const path=%s,mode=%s,k=path.split('.'),n=k.pop();let o=window.Spicetify;for(const x of k){if(o[x]==null)o[x]={};o=o[x]}
 const nons=[null,'x',{items:null},{segments:'no',lyrics:{lines:7}}];let i=0;
 const V={missing:undefined,throws:()=>{throw new Error('Spotify changed')},silent:()=>new Promise(()=>{}),nonsense:()=>nons[i++%%4]};
 delete o[n]; if(mode==='missing')return;
 if(n==='data')Object.defineProperty(o,n,{configurable:true,get(){if(mode==='throws')throw new Error('Spotify changed');return mode==='silent'?null:{item:'x',isPaused:'no',duration:7,context:3,restrictions:null}}});
 else if(/^[A-Z]\\w*API$|^CosmosAsync$|^History$/.test(n))o[n]=mode==='nonsense'?{getContents:3,contains:'x',get:null}:mode==='throws'?new Proxy({},{get(){throw new Error('Spotify changed')}}):new Proxy({},{get:()=>V.silent});
 else o[n]=V[mode]})()"""
ACTS={'M':['key:play','key:heart','switch:shuffle:1','switch:repeat:1','vol:+','key:ff','key:rew','drawer','opt:display:lyrics','drawer','key:eject','key:play','key:stop','key:play'],
      'L':['key:play','source:1','tune:+','source:2','preset:1','source:3','radio','now','drawer','key:pause']}
async def one(b,t,part,mode,form,md):
    ctx=await b.new_context(viewport={'width':1200,'height':800}); lab=f'{part} {mode} ({md} {form})'
    try:
        url=harness(PATCH%(json.dumps(part),json.dumps(mode)),f'sp_{part}_{mode}_{form}'); g=await open_page(ctx,url,{'form':form,'model':md,'inPos':[10,10],'size':{form:1}})
        try: await g.wait_for_function("window.__retro&&__retro._internals.stage",timeout=6000)
        except Exception:
            said=await g.evaluate("[!!window.__retro,document.body.innerText.slice(-200),__un]")
            # without the whole of Player or Platform there is no Spotify to play: waiting quietly is right
            t(lab+(': waits, no player' if part in('Player','Platform') else ': the player opens'),part in('Player','Platform') and not said[2],said); return
        await g.evaluate("window.__fr=0;const _c=CanvasRenderingContext2D.prototype,_d=_c.drawImage;_c.drawImage=function(...a){__fr++;return _d.apply(this,a)};0")
        for a in ACTS[form]:
            await g.evaluate("a=>{try{__retro._internals.act(a)}catch(e){__un.push(a+': '+e.message)}}",a); await g.wait_for_timeout(260)
        await g.wait_for_timeout(700)
        r=await g.evaluate("(async()=>{const d=__retro.diag();d.errors=d.errors.filter(e=>!/ listeners?: /.test(e));const a=performance.now();await new Promise(r=>setTimeout(r,150));const P=__retro._internals.pollInfo();return {err:d.errors,un:__un,age:P.age,on:P.on,open:__retro.isOpen(),st:!!__retro._internals.stage,note:LOG.filter(l=>/^notify/.test(l)),bad:[...document.querySelectorAll('.rp-root text,.rp-root [data-text]')].map(e=>e.dataset.text||e.textContent).filter(s=>/undefined|NaN|\\[object|null\\b/.test(s)).slice(0,4)}})()")
        t(lab,not r['err'] and not r['un'] and r['open'] and r['st'] and r['age']<2000 and not r['bad'],{k:v for k,v in r.items() if v and k not in('open','st','age','on','note')})
        if r['note']: print('        said: '+' | '.join(dict.fromkeys(r['note']))[:260])
    except Exception as e: t(lab,False,repr(e)[:300])
    finally: await ctx.close()
async def main():
    a=(sys.argv[1] if len(sys.argv)>1 else '1/1').split('/'); t=Tally()
    J=[(p,m,f,md) for p in PARTS for m in MODES for f,md in (('M','black84'),('L','silver')) if not(f=='L' and p in('Player.back','Player.seek','Player.setShuffle','Player.setRepeat','Platform.History'))]; J=J[int(a[0])-1::int(a[1])]
    async with async_playwright() as p:
        b=await p.chromium.launch(); q=asyncio.Semaphore(4)
        async def run(j):
            async with q: await one(b,t,*j)
        await asyncio.gather(*[run(j) for j in J])
    t.end()
asyncio.run(main())
