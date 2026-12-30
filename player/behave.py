"""How the players behave: what must happen in which order. python3 behave.py [tune meters titles arm keys colour faults slim audit]
   tune: after tuning the dial shows the new station, never the old one again; meters: silent until the door is shut and the heads
   are up; titles: a long line that stands still is shortened, whole while it moves; arm: Lohr's needle lifts before the record
   stops and comes down after it runs; keys: in 3D a key that is down stands lower, and so does its symbol;
   faults: what the code review of version 5 found and mended; slim: the four slim players, each its own, and the counter's five wheels;
   audit: what the outside audit of 5.1 found (stopped is not paused, the DAT's tape in its open mouth, one set of names on the dial, the needle along the groove)"""
import asyncio,json,sys,os
from playwright.async_api import async_playwright
H=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); bad=0; n=0
def check(what,ok,more=''):
    global bad,n; n+=1
    if not ok: bad+=1
    print(('  ok  ' if ok else 'FAIL  ')+what+('' if ok else '  '+str(more)[:400]),flush=True)
async def page(p,md,f,d3,**kw):
    b=await p.chromium.launch(); g=await b.new_page(viewport={'width':1300,'height':900},device_scale_factor=1)
    await g.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true});window.__rp3dAnywhere=1;window.__rp3dSrc='file://"+H+"/dist/3d/'")
    await g.goto('file://'+H+'/player/harness.html'); await g.evaluate("s=>localStorage.setItem('retroplayer',s)",json.dumps({'form':f,'model':md,'d3':d3,'size':{f:1.2},'inPos':[10,10],**kw})); await g.reload()
    await g.click('#fakeapp'); await g.wait_for_function("window.__retro&&__retro._internals.stage"); await g.evaluate("window.I=__retro._internals;window.trace=async(ms,f)=>{const o=[],t0=performance.now();let l;while(performance.now()-t0<ms){await new Promise(requestAnimationFrame);const v=f();const k=JSON.stringify(v);if(k!==l){l=k;o.push([Math.round(performance.now()-t0),v])}}return o}")
    await g.wait_for_timeout(1500); await g.evaluate("Spicetify.Player.play()"); await g.wait_for_timeout(2500); await g.wait_for_function("!I.stage.busy")
    g.act=lambda a:g.evaluate("a=>I.act(a)",a); g.done=b.close; return g
async def tune(p,md):
    g=await page(p,md,'L',False)
    r=await g.evaluate("(()=>{const t=trace(3200,()=>{const s=I.stage.parts.dialStrip.el,q=[...s.querySelectorAll('text')].filter(t=>t.getAttribute('font-weight')==='700').map(t=>t.textContent).concat([...s.querySelectorAll('[data-name=on] [data-text]')].map(t=>t.dataset.text));return [q.join('|'),I.ST.mode,I.ST.pending?1:0]});I.act('tune:+');return t})()")
    lit=[]; [lit.append(v[0]) for _,v in r if not lit or lit[-1]!=v[0]]
    check(f'{md}: after tuning the light goes to the new station and stays there',len(lit)<=2 and r[-1][1][1]=='rest' and not r[-1][1][2],r)
    # the player is changed before Spotify has answered: the dial keeps the station just chosen
    o='silver' if md!='silver' else 'black84'
    r=await g.evaluate("(async([o,md])=>{const at=()=>Math.round(I.ST.x/118*10)/10,w=(ms)=>new Promise(r=>setTimeout(r,ms));await w(1500);I.act('tune:-');await w(750);const a=at(),p=!!I.ST.pending;I.act('model:'+o);await w(1100);const b=at();I.act('model:'+md);await w(3000);return [a,b,at(),p]})",[o,md])
    check(f'{md}: a change of player keeps the station just chosen',r[0]==r[1]==r[2],r)
    # Spotify that does not answer: the dial goes back
    r=await g.evaluate("(()=>{const P=Spicetify.Player,q=Spicetify.Platform.PlayerAPI||{};for(const o of [P,q]){for(const k of ['playUri','play'])if(o[k]&&k==='playUri'||o===q&&o[k])o[k]=async()=>{}}const t=trace(6600,()=>[I.ST.mode,Math.round(I.ST.x/118*10)/10,I.ST.pending?1:0]);I.act('tune:+');return t})()")
    a=r[0][1][1]; check(f'{md}: not taken by Spotify, the dial goes back to what plays',abs(r[-1][1][1]-round(a))<.05 and max(v[1] for _,v in r)>=round(a)+.95 and not r[-1][1][2],[r[0],r[-3:]])
    check(f'{md}: no errors',not await g.evaluate("__retro.errors.length"),await g.evaluate("__retro.errors")); await g.done()
async def colour(p,md,d3):
    # a new colour: the key shows at once that it was understood, then one short fade; the old lettering is gone from its first moment
    g=await page(p,md,'M',d3,condition='lived'); await g.act('drawer'); await g.wait_for_timeout(1400)
    r=await g.evaluate("(()=>{const st0=I.stage,t=trace(4500,()=>{const R=[...document.querySelectorAll('.rp-root')],on=document.querySelector('.rp-root:first-of-type [data-act=\"cw:2\"]'),old=R.length>1?R[1]:null;return [R.some(x=>{const e=x.querySelector('[data-act=\"cw:2\"]');return e&&e.classList.contains('on')})?1:0,R.length,old?Object.entries(st0.parts).filter(([n,p])=>/^(cas(Title|Artist)|title|artist|info|vfd(?!Back)|time)/.test(n)&&getComputedStyle(p.wrap).visibility!=='hidden').map(([n])=>n):[]]});I.act('cw:2');return t})()")
    seen=next((t for t,v in r if v[0]),None); two=[t for t,v in r if v[1]>1]; end=next((t for t,v in r if two and t>two[0] and v[1]==1),None); worst=[v[2] for t,v in r if v[1]>1 and v[2]]
    check(f"{md}{' 3D' if d3 else ''}: the key answers after {seen} ms, the fade takes {end and end-two[0]} ms, old lettering in it: {worst}",seen is not None and seen<150 and end and end-two[0]<340 and not worst,r); await g.done()
async def meters(p,md,d3):
    g=await page(p,md,'M',d3); await g.act('key:stop'); await g.wait_for_timeout(1500); await g.act('key:eject'); await g.wait_for_timeout(1800)
    r=await g.evaluate("(()=>{const t=trace(1600,()=>{const s=I.stage,d=getComputedStyle(s.parts.door.wrap).transform;return [+(d==='none'?1:new DOMMatrix(d).m22).toFixed(3),I.VIS.df.map(v=>+v.toFixed(2)),Math.max(...I.VIS.dl)>-36?1:0,playing?1:0]});I.act('key:play');return t})()")
    shut=next(t for t,v in r if v[0]==1); first=next((t for t,v in r if max(v[1])>.02 or v[2]),None); play=next((t for t,v in r if v[3]),None)
    check(f"{md}{' 3D' if d3 else ''}: the meters wait for the door ({shut} ms) and the heads: {first} ms; the music starts at {play} ms",first is not None and first>=shut+60 and first<900 and play is not None and play>=shut,r[:12]); 
    await g.act('key:pause'); await g.wait_for_timeout(1500)
    r=await g.evaluate("(()=>{const t=trace(900,()=>[I.VIS.df.map(v=>+v.toFixed(2)),Math.max(...I.VIS.dl)>-36?1:0]);I.act('key:play');return t})()"); first=next((t for t,v in r if max(v[0])>.02 or v[1]),None)
    check(f'{md}: with the door shut they move at once',first is not None and first<400,r[:6]); await g.done()
async def titles(p,md,f,part):
    g=await page(p,md,f,False,scroll='normal'); T='Everything In Its Right Place Again And Again (Long Version Of The Song)'
    q="((n)=>{const p=I.stage.parts[n],u=p.el.querySelector('[data-text]'),t=u?u.dataset.text:p.el.textContent;return [t.length,/…$/.test(t)||/\\.\\.\\.$/.test(t),p.el.style.transform]})"
    await g.evaluate("t=>{const s=tracks[ti];s.title=t}",T); await g.wait_for_timeout(900)
    a=await g.evaluate(q+f"('{part}')"); await g.wait_for_timeout(2600); b=await g.evaluate(q+f"('{part}')")
    check(f'{md} {f} {part}: shortened while it stands, whole while it moves',a[1] and not b[1] and b[0]>a[0],[a,b])
    w=await g.evaluate(f"(()=>{{const p=I.stage.parts.{part},r=p.wrap.getBoundingClientRect();return [r.left,r.right]}})()")
    await g.done()
async def arm(p,d3):
    g=await page(p,'bauhaus','L',d3)
    st="()=>{const a=I.stage.parts.arm,r=I.stage.parts.record,c=getComputedStyle(a.el);return [c.scale==='none'?1:+(+c.scale).toFixed(3),+(r.anim.playState==='running'?r.cur||r.rate:0).toFixed(2),Math.round(I.angle(a.el))]}"
    await g.evaluate("void (I.angle=(e)=>{const m=new DOMMatrix(getComputedStyle(e).transform);return Math.atan2(m.b,m.a)*180/Math.PI})")
    r=await g.evaluate(f"(()=>{{const t=trace(2200,{st});I.act('key:pause');return t}})()"); up=next((t for t,v in r if v[0]>1.02),9999); stop=next((t for t,v in r if v[1]==0),None)
    check(f"Lohr{' 3D' if d3 else ''}: Pause lifts the arm ({up} ms) before the record stands still ({stop} ms)",up<400 and stop and stop>up+500 and r[-1][1][0]>1.02,r[-3:])
    r=await g.evaluate(f"(()=>{{const t=trace(2200,{st});I.act('key:play');return t}})()"); dn=next((t for t,v in r if v[0]<1.002),9999); run=next((t for t,v in r if v[1]>.4),9999)
    check(f'Lohr: Play: the record runs ({run} ms), then the needle comes down ({dn} ms)',run<dn and dn<1400,[r[0],r[-2:]])
    r=await g.evaluate(f"(()=>{{const t=trace(3000,{st});I.act('key:ff');return t}})()"); mv=[v for _,v in r]; lifted=all(v[0]>1.005 for i,v in enumerate(mv) if i and abs(v[2]-mv[i-1][2])>1)
    check('Lohr: on a skip the arm is up while it swings',any(v[0]>1.02 for v in mv) and mv[-1][0]<1.002 and lifted,r[-4:]); 
    check('Lohr: no errors',not await g.evaluate("__retro.errors.length"),await g.evaluate("__retro.errors")); await g.done()
async def keys(p,md,f):
    # in 3D: what is latched, or held, stands lower than its neighbours, picture and symbol
    g=await page(p,md,f,True)
    await g.evaluate("""void (I.depth=(n)=>{const S=I.stage,c=S.parts['cell_'+n],k=S.parts[n],d=c.l.d3,q=c.el.width/c.l.w,x=Math.round((d.cap[0]-c.l.x+d.cap[2]*.3)*q),w=Math.round(d.cap[2]*.4*q),y=Math.round((d.cap[1]-c.l.y+.7)*q),h=Math.max(1,Math.round(.8*q)),a=c.el.getContext('2d').getImageData(x,y,w,h).data;let m=0;for(let i=0;i<a.length;i+=4)m+=Math.max(a[i],a[i+1],a[i+2]);
      return {ink:+((parseFloat((getComputedStyle(k.el).translate.split(' ')[1])||'0'))/S.sc).toFixed(2),edge:Math.round(m/(a.length/4)),go:d.go,down:!!d.down}})""")
    n='key_playpause' if await g.evaluate("!!I.stage.parts.key_playpause") else 'key_play'; o='key_ff'; go=0
    up=await g.evaluate("n=>I.depth(n)",o)
    if n=='key_play':
        a=await g.evaluate("n=>I.depth(n)",n); go=a['go']
        check(f'{md} {f}: PLAY is down while the tape runs',a['down'] and abs(a['ink']-go)<.1 and a['edge']<up['edge']*.75,[a,up])
        await g.act('key:pause'); await g.wait_for_timeout(700); b=await g.evaluate("n=>I.depth(n)",n); c=await g.evaluate("n=>I.depth(n)",'key_pause')
        check(f'{md} {f}: PAUSE goes down, PLAY comes up',b['ink']==0 and c['ink']>go*.9 and b['edge']>a['edge']*1.2,[a,b,c])
    w=await g.evaluate("a=>I.where(a)",o.replace('_',':')); await g.mouse.move(w[0],w[1]); await g.mouse.down(); await g.wait_for_timeout(260); d=await g.evaluate("n=>I.depth(n)",o); await g.mouse.up(); await g.wait_for_timeout(600); e=await g.evaluate("n=>I.depth(n)",o)
    check(f'{md} {f}: a key goes down under the finger and comes up again',d['ink']>.8 and d['edge']<up['edge']*.75 and e['ink']==0 and abs(e['edge']-up['edge'])<=3,[up,d,e])
    check(f'{md} {f}: no errors',not await g.evaluate("__retro.errors.length"),await g.evaluate("__retro.errors")); await g.done()
async def faults(p,md):
    # what the code review of version 5 found, so that it stays mended
    if md=='bauhausL':
        g=await page(p,'bauhaus','L',False,soundVol=1)
        r=await g.evaluate("""(async()=>{const w=(ms)=>new Promise(r=>setTimeout(r,ms)),el=document.querySelector('[data-act=seek]'),b=el.getBoundingClientRect(),y=b.top+b.height/2,ev=(t,x)=>el.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:1,clientX:x,clientY:y,button:0,buttons:1}));
          const a=I.stage.parts.arm;let n=0,up=!!a.raised,min=9;Object.defineProperty(a,'raised',{get:()=>up,set:(v)=>{if(v&&!up)n++;up=v}});
          ev('pointerdown',b.left+20);for(let i=0;i<40;i++){ev('pointermove',b.left+20+i*(b.width-40)/40);await w(25);if(i>14){const c=getComputedStyle(a.el).scale;min=Math.min(min,c==='none'?1:+c)}}
          ev('pointerup',b.left+b.width-20);await w(2600);const c=getComputedStyle(a.el).scale;return [n,min,c==='none'?1:+c,up]})()""")
        check('Lohr: while the position is dragged the needle lifts once, stays up, and comes down after it',r[0]==1 and r[1]>1.015 and r[2]<1.002 and not r[3],r)
    elif md=='door':
        for m in ('silver','black84','bauhaus'):
            g=await page(p,m,'M',False)
            for how in ("I.act('key:pause')","I.act('key:playpause')","I.act('tape:1')"):
                await g.evaluate("I.act('key:eject')"); await g.wait_for_timeout(1900)
                r=await g.evaluate("(async()=>{const t0=performance.now(),o=await new Promise((ok)=>{const h=Player.addEventListener;const q=setInterval(()=>{if(playing){clearInterval(q);ok(performance.now()-t0)}},8);setTimeout(()=>{clearInterval(q);ok(null)},3000);"+how+"});return [o,document.querySelector('.rp-root').classList.contains('door-open')]})()")
                check(f'{m}: {how} with the door open: the music starts after it is shut',r[0] is not None and 300<r[0]<900 and not r[1],r); await g.wait_for_timeout(900)
            await g.evaluate("I.act('key:eject')"); await g.wait_for_timeout(1900); await g.evaluate("Player.play()"); await g.wait_for_timeout(900)
            check(f'{m}: music started in Spotify shuts the door',not await g.evaluate("document.querySelector('.rp-root').classList.contains('door-open')")); await g.done()
        return
    elif md=='text':
        g=await page(p,'silver','M',False); q="(I.stage.parts.matrix?I.stage.parts.matrix.svg.length:-1)"
        await g.evaluate("(()=>{Spicetify.CosmosAsync.get=async()=>{throw new Error('none')};tracks.forEach((t,i)=>{t.uri='spotify:track:x'+i});Player.next()})()"); await g.wait_for_timeout(1500); a=await g.evaluate(q); await g.evaluate("Player.next()"); await g.wait_for_timeout(1500); b=await g.evaluate(q); await g.evaluate("Player.next()"); await g.wait_for_timeout(1500); c=await g.evaluate(q)
        check('Ozaki: the grid of unlit dots is there behind dots and gone behind Arabic type',a>100 and b==0 and c>100,[a,b,c])
        # names that hold code are shown as they are written, never run
        await g.evaluate("""(()=>{const x='<img src=x onerror="window.__bad=1"><b id=bad>&amp;</b>';for(const t of tracks){t.title=x;t.artist=x}for(const l of playlists)l.name=x;Player.next()})()""")
        for a in ('drawer','drtab:tape','drawer','key:eject','model:black84','form:L','source:1','source:0','model:bauhaus','model:dat','form:S','model:silver','form:Z','form:M'): await g.evaluate("a=>I.act(a)",a); await g.wait_for_timeout(700)
        check('names with code in them are only shown',not await g.evaluate("!!window.__bad||!!document.querySelector('.rp-root img,.rp-root #bad')"))
        await g.evaluate("(()=>{for(const t of tracks){t.title='Long';t.artist='A';t.dur=7530000}Player.seek(6100000)})()"); await g.evaluate("I.act('model:dat')"); await g.wait_for_timeout(2500)
        d=await g.evaluate("[I.stage.parts.vfdTime.el.querySelectorAll('g:last-of-type > *').length]"); check('a recording of over 100 minutes has its fifth digit',d[0]>15,d)
        r=await g.evaluate("""(async()=>{const e=document.querySelector('.rp-root'),k=(o)=>document.dispatchEvent(new KeyboardEvent('keydown',Object.assign({bubbles:true},o))),q=()=>JSON.parse(localStorage.getItem('retroplayer')).cw.dat;for(let h=e;h;h=h.parentElement)if(h.tabIndex>=0||h.parentElement===document.body){h.tabIndex=0;h.focus();break}const a=q();k({key:'c',metaKey:true});const b=q();k({key:'c'});await new Promise(r=>setTimeout(r,300));return [a,b,q()]})()"""); check("the C key changes the colour, Cmd+C does not",r[0]==r[1]!=r[2],r)
    elif md=='dat':
        g=await page(p,'dat','M',False); await g.evaluate("I.act('key:stop')"); await g.wait_for_timeout(3000)
        r=await g.evaluate("(()=>{const t=trace(2600,()=>{const s=I.stage.parts.vfdLegends.el.textContent;return [/LOADING/.test(s),/START ID/.test(s)]});I.act('key:play');return t})()")
        check('Technix: LOADING first, then START ID, never both',any(v[0] for _,v in r) and r[-1][1][1] and not any(v[0] and v[1] for _,v in r),r)
    elif md=='link':
        import re
        rt=open(H+'/player/runtime.js').read(); sh=open(H+'/app/shim.js').read(); have=set(' '.join(re.findall(r"'([^']*)'",rt.split('LINK_CALLS = new Set(')[1].split(".split(' ')")[0])).split()); want=set(re.findall(r"(?:fire|asy)\('([\w.]+)'\)",sh))
        check('the app may ask of Spotify what its stand-in knows, no more and no less',have==want and len(want)>20,have^want); return
    check(f'{md}: no errors',not await g.evaluate("__retro.errors.length"),await g.evaluate("__retro.errors")); await g.done()
async def launch(p,md):
    # what the audits before the launch found, so that it stays mended
    if md=='link':
        g=await page(p,'silver','M',False); I2='0123456789ABCDEFGHIJKL'; S='https://spclient.wg.spotify.com/'
        yes=[['CosmosAsync.get','sp://core-collection/unstable/@/list/tracks/all?responseFormat=protobufJson'],['CosmosAsync.get','https://api.spotify.com/v1/me/player/devices'],['CosmosAsync.get',S+f'audio-attributes/v1/audio-analysis/{I2}?format=json'],['CosmosAsync.get',S+f'audio-attributes/v1/audio-features/{I2}?format=json'],['CosmosAsync.get',S+f'color-lyrics/v2/track/{I2}?format=json&vocalRemoval=false&market=from_token'],['CosmosAsync.get',S+f'inspiredby-mix/v2/seed_to_playlist/spotify:album:{I2}?response-format=json'],
          ['CosmosAsync.put','https://api.spotify.com/v1/me/player',{'device_ids':['d'],'play':True}],['Platform.LibraryAPI.add',{'uris':['spotify:track:'+I2]}],['Platform.LibraryAPI.remove',{'uris':['spotify:episode:'+I2]}],['Player.playUri','spotify:playlist:'+I2],['Platform.PlayerAPI.play',{'uri':'spotify:album:'+I2},{},{}],['Player.pause'],['Player.setVolume',.4]]
        no=[['CosmosAsync.get','https://api.spotify.com/v1/me'],['CosmosAsync.get','sp://oauth/v2/token'],['CosmosAsync.get','https://api.spotify.com/v1/me/player/devices/../../playlists'],['CosmosAsync.put','https://api.spotify.com/v1/playlists/P/tracks',{'uris':[]}],['CosmosAsync.put','https://api.spotify.com/v1/me/player',{'device_ids':['d'],'play':True,'x':1}],['CosmosAsync.put','https://api.spotify.com/v1/me/player',{'device_ids':['d','e'],'play':True}],['CosmosAsync.post','https://api.spotify.com/v1/me/player'],
          ['Platform.LibraryAPI.remove',{'uris':['spotify:playlist:'+I2]}],['Platform.LibraryAPI.remove',{'uris':['spotify:track:a','spotify:track:b']}],['Platform.LibraryAPI.add',{'uris':['spotify:user:me']}],['Player.playUri','https://x.example'],['Platform.PlayerAPI.play',{'uri':'spotify:track:a','x':1}],['constructor','x'],['Platform.UserAPI.getUser']]
        r=await g.evaluate("([y,n])=>[y,n].map(L=>L.filter(([p,...a])=>I.linkAllowed(p,a)).map(x=>x.slice(0,2)))",[yes,no]); check('the app may ask what the player itself asks',len(r[0])==len(yes),[y for y in yes if y[:2] not in r[0]]); check('and nothing else',not r[1],r[1]); await g.done(); return
    # a volume knob taken by its rim follows the finger round; taken in its middle, up is louder
    for f in {'silver':'MSLZ','black84':'M','bauhaus':'MSLZ','dat':'ML'}[md]:
        g=await page(p,md,f,False); import math
        b=await g.evaluate("(()=>{const r=[...document.querySelectorAll('[data-act=\"knob:vol\"]')].map(e=>e.getBoundingClientRect()).sort((a,b)=>b.width-a.width)[0];return r&&[r.x+r.width/2,r.y+r.height/2,Math.min(r.width,r.height)/2]})()")
        if not b: await g.done(); continue
        V="Spicetify.Player.getVolume()"; x,y,r=b
        async def turn(d0,d1,rad):
            await g.evaluate("Spicetify.Player.setVolume(.5)"); await g.wait_for_timeout(700); at=lambda d:(x+rad*math.sin(math.radians(d)),y-rad*math.cos(math.radians(d))); await g.mouse.move(*at(d0)); await g.mouse.down()
            for i in range(1,11): await g.mouse.move(*at(d0+(d1-d0)*i/10)); await g.wait_for_timeout(20)
            await g.mouse.up(); await g.wait_for_timeout(500); return round(await g.evaluate(V),3)
        sw=300 if (md,f)==('bauhaus','M') else 270
        if r>=16:
            u,d,over=await turn(150,210,r*.8),await turn(0,-60,r*.8),await turn(150,390,r*.8); check(f'{md} {f}: the volume knob turns with the finger',abs(u-.5-60/sw)<.03 and abs(d-.5+60/sw)<.03 and over>.99,(u,d,over,60/sw))
        await g.evaluate("Spicetify.Player.setVolume(.5)"); await g.wait_for_timeout(700); await g.mouse.move(x,y); await g.mouse.down(); await g.mouse.move(x,y-20); await g.mouse.move(x,y-40); await g.mouse.up(); await g.wait_for_timeout(500); v=await g.evaluate(V); check(f'{md} {f}: dragged up from its middle it gets louder',abs(v-.75)<.03,v); await g.done()
    for f in 'MSLZ':
        g=await page(p,md,f,False); T="""(()=>{const s=I.stage.parts;return ['vfdTitle','info','title','artist','casTitle'].filter(n=>s[n]).map(n=>[...s[n].svg.matchAll(/data-text="([^"]*)"/g)].map(m=>m[1])[0]||[...s[n].svg.matchAll(/<text[^>]*>([^<]*)</g)].map(m=>m[1])[0]||'')})()"""
        async def look(js): await g.evaluate(js); await g.wait_for_timeout(1300); return await g.evaluate(T)
        if md=='bauhaus' and f=='M': await g.done(); continue      # (its deck has no window for names)
        r=await look("(()=>{const o=Spicetify.Player.data;window.__it=o.item;Object.defineProperty(Spicetify.Player,'data',{configurable:true,get:()=>({isPaused:true,item:null,timestamp:Date.now()+1e6,positionAsOfTimestamp:900})})})()")
        check(f'{md} {f}: with nothing playing its lines are whole',r and not any('…' in x for x in r) and not any(x.lower().startswith('play s') for x in r),r); s=await g.evaluate("[I.viewState().posS,I.viewState().playing]"); check(f'{md} {f}: and it is stopped, not paused',s==[0,False],s)
        st=lambda it:"Object.defineProperty(Spicetify.Player,'data',{configurable:true,get:()=>({isPaused:false,item:"+it+",timestamp:Date.now()+2e6,positionAsOfTimestamp:1000})})"
        r=await look(st("{uri:'spotify:track:x',name:'',metadata:{}}")); check(f'{md} {f}: a song without a name is Untitled, with no stray dash',any('untitled' in x.lower() for x in r) and not any(x.rstrip().endswith(('—','-','·')) for x in r),r)
        r=await look(st("{uri:'spotify:episode:x',type:'episode',name:'Part 1',show:{name:'Tape Talk'},metadata:{}}")); check(f'{md} {f}: a podcast names its show',any('tape talk' in x.lower() for x in r),r)
        r=await look(st("{uri:'spotify:track:y',name:'\u0141\u00f3d\u017a \u00d8re',artists:[{name:'B\u0001 \u00c6 C'}],metadata:{}}"));
        if md!='bauhaus': check(f'{md} {f}: letters like \u0141 and \u00d8 are written in dots',any('data-text' in x for x in await g.evaluate("['vfdTitle','title'].filter(n=>I.stage.parts[n]).map(n=>I.stage.parts[n].svg)")) or 'info' in await g.evaluate("Object.keys(I.stage.parts)"),r)
        check(f'{md} {f}: no errors',not await g.evaluate("__retro.errors.length"),await g.evaluate("__retro.errors")); await g.done()
SLIM={'silver':('needle0','hit_knob'),'black84':('bars','vol1'),'bauhaus':('songPointer','hit_knob'),'dat':('slotTape','stateWord')}
async def slim(p,md,d3):
    g=await page(p,md,'Z',d3); nm=md+(' 3D' if d3 else '')
    r=await g.evaluate("[I.stage.D.w,I.stage.D.h,I.stage.D.layers.filter(l=>l.act).map(l=>l.act),Object.keys(I.stage.parts)]")
    check(f'{nm}: slim, with its keys and its own parts',r[1]<=60 and all(a in r[2] for a in ('key:rew','key:playpause','key:ff','drawer','unshade','close')) and all(x in r[3] or x in ('hit_knob',) and 'knob:vol' in r[2] for x in SLIM[md]),r)
    if md in('silver','black84'):
        m=await g.evaluate("trace(900,()=>I.VIS.df.map(v=>+v.toFixed(2)))"); check(f'{nm}: its meter moves',len(m)>8,m[:4])
    if md!='silver':
        w=await g.evaluate("I.where('seek')"); await g.mouse.click(w[0],w[1]); await g.wait_for_timeout(700); q=await g.evaluate("Spicetify.Player.data.positionAsOfTimestamp/tracks[ti].dur"); check(f'{nm}: a click in the middle of the line goes to the middle of the song',abs(q-.5)<.03,q)
    if md in('black84','dat'):      # the line is made of the display's dots, and moves from dot to dot
        s=await g.evaluate("(()=>{const e=I.stage.parts.seekLine.el;return [e.querySelectorAll('pattern').length,[...e.querySelectorAll('svg > rect')].map(q=>+q.getAttribute('width'))]})()"); check(f'{nm}: the line is made of dots',s[0]==3 and all(abs(v/1.1-round(v/1.1))<.02 for v in s[1]),s)
    if md=='bauhaus':
        v=await g.evaluate("(()=>{const l=I.stage.D.layers,p=l.find(q=>q.name==='songPointer'),h=l.find(q=>q.act==='seek');return [p.shiftX/h.seek.w,Spicetify.Player.data.positionAsOfTimestamp/tracks[ti].dur]})()"); check(f'{nm}: the pointer stands where the song is',abs(v[0]-v[1])<.03,v)
    await g.act('key:playpause'); await g.wait_for_timeout(500); check(f'{nm}: it pauses',not await g.evaluate('playing'))
    if md=='dat': check(f'{nm}: and says so',await g.evaluate("I.stage.parts.stateWord.el.textContent.includes('PAUSE')"))
    await g.act('unshade'); await g.wait_for_timeout(900); check(f'{nm}: and back to the deck',await g.evaluate("document.querySelector('.rp-root').dataset.form")=='M'); check(f'{nm}: no errors',not await g.evaluate("__retro.errors.length"),await g.evaluate("__retro.errors")); await g.done()
async def wheels(p):
    g=await page(p,'silver','M',False); await g.evaluate("(()=>{for(const t of tracks)t.dur=7530000;Player.seek(6100500)})()"); await g.evaluate("Player.pause()"); await g.wait_for_timeout(1500)
    d=await g.evaluate("[0,1,2,3,4].map(i=>Math.round(-I.stage.D.layers.find(l=>l.name==='drum'+i).shiftY/17)-1)"); check('Ozaki: 101 minutes and 40 seconds on five wheels',d[:4]==[1,0,1,4],d); await g.done()
async def stopped(p,md,f):
    # Stop leaves the tape at its start: no key, lamp, word or tonearm may take that for a pause, not even seconds later. A real pause holds
    g=await page(p,md,f,False); say="(()=>{const s=I.stage,q=s.parts.key_pause,w=s.parts.stateWord,v=s.parts.vfdLegends;return [q?q.svg:'',w?w.el.textContent:'',v?v.svg:'',s.parts.arm?s.parts.arm.l.rotate:0]})()"
    p0=await g.evaluate(say); await g.act('key:stop'); await g.wait_for_timeout(2600); a=await g.evaluate(say); await g.act('key:heart'); await g.wait_for_timeout(500); b=await g.evaluate(say)
    check(f'{md} {f}: after Stop nothing says PAUSE',a[0]==p0[0]==b[0] and 'PAUSE' not in b[1] and b[2]==a[2] and b[3]==0,[x[:60] if isinstance(x,str) else x for x in a+b])
    await g.act('key:play' if f!='S' else 'key:playpause'); await g.wait_for_timeout(2600); await g.act('key:pause' if f!='S' else 'key:playpause'); await g.wait_for_timeout(1200); c=await g.evaluate(say)
    check(f'{md} {f}: after Pause it does',(c[0]!=a[0] if a[0] else True) and (not c[1] or 'PAUSE' in c[1]) and (f!='L' or md!='bauhaus' or c[3]>5),[str(x)[:60] for x in c])
    if f=='S' and md=='dat':
        q="(()=>I.stage.parts.mouthTape.el.querySelector('path').getAttribute('d').split('L').length)()"; still=await g.evaluate(q); await g.act('key:playpause'); await g.wait_for_timeout(1200); run=await g.evaluate(q)
        check('Technix small: the tape lies across the cassette\'s mouth, and is drawn out when it plays',still==8 and run==10,[still,run])
    check(f'{md} {f}: no errors',not await g.evaluate("__retro.errors.length"),await g.evaluate("__retro.errors")); await g.done()
async def names(p,md):
    g=await page(p,md,'L',False)
    r=await g.evaluate("(()=>{const t=trace(1500,()=>{const w=I.stage.parts.dialStrip.wrap,h=w.querySelector('.rp-ghost');if(!h)return null;const u=[...h.querySelectorAll('use')].map(e=>e.getAttribute('href').slice(1)),own=new Set([...h.querySelectorAll('[id]')].map(e=>e.id));return [u.length,u.filter(x=>!own.has(x)).length]});I.act('tune:+');return t})()"); s=[v for _,v in r if v]
    check(f'{md}: the names that go dark on the dial are the old ones',s and all(v[0]>0 and v[1]==0 for v in s),r[:6]); await g.done()
async def small(p):
    g=await page(p,'black84','Z',False); r=await g.evaluate("(()=>{const b=I.stage.D.layers.find(l=>l.name==='bars'),s=I.stage.D.layers.find(l=>l.name==='base').svg,x=[...s.matchAll(/<rect x=\"([\\d.]+)\" y=\"([\\d.]+)\" width=\"([\\d.]+)\" height=\"([\\d.]+)\"/g)].filter(m=>Math.abs(m[4]-b.h*6/17)<.02).map(m=>[+m[1],+m[2]]).filter(v=>v[1]===b.y);return [b.w/b.segs,x.map(v=>+(v[0]-b.x).toFixed(1))]})()")
    check('Vectonic slim: the unlit bars lie where the lit ones shine',len(r[1])==10 and all(abs(v-i*r[0])<.06 for i,v in enumerate(r[1])),r); await g.done()
    # the needle's head along the groove: the angle between the tube and the head makes it so from the first groove to the last (the arm's geometry, worked out as the engine does)
    import math
    F=json.loads('{'+open(H+'/player/engine.js').read().split('/*FORMDEF*/')[1].split('/*END*/')[0].strip().strip('{}').rstrip(',')+'}')['bauhausL']; (cx,cy,R),(px,py,l)=F['rec'],F['arm']; L=math.hypot(l-3.5,2.74); D=math.hypot(cx-px,cy-py); e=[]
    for q in (.955,.8,.657):
        d=R*q; e.append(90-math.degrees(math.acos((L*L+d*d-D*D)/(2*L*d)))-20-math.degrees(math.atan2(2.74,l-3.5)))
    check('Lohr: the needle\'s head stands within 5 degrees of the groove, all along the record',max(abs(v) for v in e)<5,[round(v,1) for v in e])
async def turns(p,md):
    # the two sides of a deck take turns: what moves on the left and the display on the right are never drawn in the same frame (it would cost the whole width between them)
    g=await page(p,md,'M',True); await g.wait_for_timeout(4000)
    r=await g.evaluate("""async(R)=>{const s=I.stage.parts,own=new Map();for(const n in s)for(const e of [s[n].el,s[n].wrap])if(e)own.set(e,n);const nm=(e)=>{for(;e;e=e.parentElement)if(own.has(e))return own.get(e);return ''};let cur=new Set();const P=CanvasRenderingContext2D.prototype,F=[];
      for(const k of ['drawImage','clearRect','putImageData']){const o=P[k];P[k]=function(...a){if(this.canvas.isConnected)cur.add(nm(this.canvas));return o.apply(this,a)}}
      const t0=performance.now();while(performance.now()-t0<3000){await new Promise(requestAnimationFrame);await 0;if(cur.size)F.push([...cur]);cur=new Set()}
      const L=['motor','reelLHub','reelRHub'];return [F.filter(f=>f.includes(R)&&f.some(n=>L.includes(n))).length,F.filter(f=>f.includes(R)).length,F.filter(f=>f.some(n=>L.includes(n))).length]}""",'spec' if md=='dat' else 'bars')
    check(f"{md}: the display is renewed {r[1]} times in 3 s, what turns {r[2]} times, both at once {r[0]} times",r[1]>20 and r[2]>20 and (r[0]<=4 if md=='dat' else r[1]<.65*r[2]),r)
    s=await g.evaluate("(()=>{const s=I.stage.parts,w=(e)=>Math.max(0,...[...e.el.querySelectorAll('pattern')].map(q=>+q.getAttribute('width')));return [s.vfdSeek.el.querySelectorAll('pattern').length,w(s.vfdSeek)]})()")
    check(f'{md}: the deck\'s line of the song is made of dots as large as the title\'s',s[0]==3 and s[1]>1.3,s); check(f'{md}: no errors',not await g.evaluate("__retro.errors.length"),await g.evaluate("__retro.errors")); await g.done()
async def main():
    W=sys.argv[1:] or ['tune','meters','titles','arm','keys','colour','faults','slim','audit','launch']; J=[]
    async with async_playwright() as p:
        if 'tune' in W: J+=[tune(p,m) for m in ('silver','black84','bauhaus','dat')]
        if 'meters' in W: J+=[meters(p,m,m=='silver') for m in ('silver','black84','bauhaus')]
        if 'titles' in W: J+=[titles(p,*a) for a in (('silver','M','casTitle'),('black84','M','vfdTitle'),('dat','M','vfdTitle'),('bauhaus','L','title'),('silver','S','title'),('black84','Z','title'))]
        if 'arm' in W: J+=[arm(p,False),arm(p,True)]
        if 'keys' in W: J+=[keys(p,m,f) for m in ('silver','black84','bauhaus','dat') for f in 'MSL']
        if 'colour' in W: J+=[colour(p,m,d) for m,d in (('black84',False),('black84',True),('silver',True),('bauhaus',False))]
        if 'faults' in W: J+=[faults(p,m) for m in ('bauhausL','door','text','dat','link')]
        if 'slim' in W: J+=[slim(p,m,d) for m in ('silver','black84','bauhaus','dat') for d in (False,True)]+[wheels(p)]
        if 'audit' in W: J+=[stopped(p,m,f) for m in ('silver','black84','bauhaus','dat') for f in 'MLS']+[names(p,m) for m in ('black84','dat')]+[small(p)]+[turns(p,m) for m in ('dat','black84')]
        if 'launch' in W: J+=[launch(p,m) for m in ('link','silver','black84','bauhaus','dat')]
        for i in range(0,len(J),3): await asyncio.gather(*J[i:i+3])
    print(f'{n-bad} of {n} pass'); sys.exit(1 if bad else 0)
if __name__=='__main__': asyncio.run(main())
