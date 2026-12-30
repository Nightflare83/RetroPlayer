"""The basics, one by one and directly, in under a minute: every key does what is printed on it, what Spotify says is what the player
   shows, what should move moves, settings stay. python3 launch/basics.py [keys reads moves draws]   (sabotage.py runs it first)"""
import asyncio,sys
from playwright.async_api import async_playwright
from common import harness,open_page,Tally
t=Tally(); J="window.I=__retro._internals;window.P=Spicetify.Player;window.zz=(ms)=>new Promise(r=>setTimeout(r,ms))"
async def pg(b,s,url=None,play=True,setup=''):
    c=await b.new_context(viewport={'width':1300,'height':900}); g=await open_page(c,url or harness(),{'form':'M','model':'silver','inPos':[10,60],**s}); await g.wait_for_function("window.__retro&&__retro._internals.stage"); await g.evaluate(J)
    if setup: await g.evaluate(setup)
    await g.wait_for_timeout(1600)
    if play: await g.evaluate("I.act('key:play')"); await g.wait_for_timeout(2600)
    return g
async def keys(b):
    g=await pg(b,{}); ev=lambda js:g.evaluate(js); act=lambda a,ms=900:g.evaluate("([a,ms])=>(I.act(a),zz(ms))",[a,ms])
    t('Play starts the music',await ev("playing")); await g.wait_for_function("pos>1200",timeout=15000); await act('key:pause'); a=await ev("pos"); t('Pause pauses it, where it is',await ev("!playing&&pos>=1200"),a); await act('key:play',400)
    try: await g.wait_for_function("a=>playing&&pos>a+300",arg=a,timeout=15000); t('Play goes on from there',True)
    except Exception as e: t('Play goes on from there',False,await ev("[playing,pos]"))
    await act('key:ff'); t('Next goes to the next song',await ev("ti")==1); await ev("P.seek(500)"); await act('key:rew'); t('Previous goes to the one before',await ev("ti")==0)
    await act('key:heart'); t('Like likes the song',await ev("liked.has(tracks[0].uri)")); await act('key:heart'); t('Like again takes it back',not await ev("liked.has(tracks[0].uri)"))
    got=[]
    for _ in range(3): await act('switch:repeat'); got.append(await ev("[repeat,I.viewState().repeat]"))
    t('Repeat goes ALL, ONE, OFF, and shows it',[x[0] for x in got]==[x[1] for x in got] and sorted(x[0] for x in got)==[0,1,2] and got[2][0]==0,got)
    got=[]
    for _ in range(3): await act('switch:shuffle'); got.append(await ev("[+!!shuffle,+!!smart]"))
    t('Shuffle goes ON, SMART, OFF',got==[[1,0],[1,1],[0,0]],got)
    await g.mouse.click(5,890); await ev("document.querySelector('.rp-root').focus()"); await ev("P.setVolume(.5)"); await g.wait_for_timeout(800)
    async def key(k,ms=900): await g.evaluate("([o,ms])=>{document.querySelector('.rp-root').dispatchEvent(new KeyboardEvent('keydown',Object.assign({bubbles:true,cancelable:true},o)));return zz(ms)}",[k if isinstance(k,dict) else {'key':k},ms])
    a=await ev("playing"); await key(' ',1200); t('Space pauses and starts',await ev("playing")!=a); await key(' ',1500)
    a=await ev("ti"); await key('ArrowRight'); r=await ev("ti"); await ev("P.seek(500)"); await key('ArrowLeft'); t('The arrows go to the next and the previous song',r==(a+1)%3 and await ev("ti")==a,(a,r))
    await key('ArrowUp'); t('Arrow up is louder',abs(await ev("vol")-.55)<.01,await ev("vol"))
    c=await ev("JSON.parse(localStorage.retroplayer||'{}').cw"); await key({'key':'c','metaKey':True}); t('Cmd+C copies, it does not change the colour',c==await ev("JSON.parse(localStorage.retroplayer||'{}').cw"))
    await ev("P.play()"); await g.wait_for_timeout(1500); await ev("window.w=[];const p0=P.pause;P.pause=function(){w.push(['pause',!!I.stage.root&&0]);return p0.call(P)};const T=performance.now();window.door=new Promise(r=>{const f=()=>{if(I.ui.doorOpen&&!w.some(x=>x[0]==='door'))w.push(['door']);performance.now()-T>1800?r(w.map(x=>x[0])):requestAnimationFrame(f)};f()});I.act('key:eject')"); r=await ev("door"); t('Eject stops the tape first, then opens',r==['pause','door'],r)
    await ev("I.act('key:play')"); await g.wait_for_timeout(2500); await act('key:stop',2400); t('Stop goes back to the start',await ev("!playing&&pos<800"),await ev("pos")); st=await ev("I.viewState()"); t('and stopped is not paused',not st['posS'],st['posS'])
    await ev("window.__setAd(true);emit('songchange')"); await g.wait_for_timeout(1800); await ev("P.play();window.nx=0;const n0=P.next;P.next=function(){nx++;return n0.call(P)};0"); await g.wait_for_timeout(600); await act('key:ff'); t('In an advert Next is locked',await ev("nx")==0,await ev("[nx,ad,I.live.locked,playing,pos,ti,LOG.slice(-6)]"))
    await g.context.close()
async def reads(b):
    # a state that is five seconds old, and an older one beside it
    fix="const t0=window.__t0=Date.now();const A={item:item(),isPaused:false,positionAsOfTimestamp:60000,timestamp:Date.now()-5000,duration:{milliseconds:367000},shuffle:false,repeat:2,speed:1,context:{uri:ctx},restrictions:{}};Object.defineProperty(Spicetify.Player,'data',{configurable:true,get:()=>A});Spicetify.Platform.PlayerAPI._state=Object.assign({},A,{positionAsOfTimestamp:200000,timestamp:Date.now()-90000,isPaused:true})"
    g=await pg(b,{},harness(fix,'basics_old'),False); await g.wait_for_timeout(1200); st,run=await g.evaluate("[I.viewState(),(Date.now()-__t0)/1000]")
    t('The clock runs on between two readings, and the newer state counts',st['playing'] and abs(st['posS']-65-run)<2.5,(st['playing'],st['posS'],run)); t('Repeat ONE is read as ONE',st['repeat']==2,st['repeat']); t('Song and artist',st['title']=='Windowlicker' and st['artist']=='Aphex Twin',(st['title'],st['artist'])); await g.context.close()
    g=await pg(b,{},'file://'+__import__('common').H+'/player/harness.html?empty',False); r=await g.evaluate("Object.values(I.stage.parts).map(p=>p.svg||'').join('')"); t('An empty deck says so','Nothing playing' in r); await g.context.close()
    g=await pg(b,{'form':'S','model':'black84'},None,True,"tracks.forEach(x=>{x.title='<b id=\"evil\">T&T</b><img src=x>'})"); t('A title is only ever text',not await g.evaluate("document.querySelectorAll('#evil,img[src=x]').length+!Object.values(I.stage.parts).some(p=>/&lt;b id=/i.test(p.svg||''))")); await g.context.close()
async def moves(b):
    g=await pg(b,{}); ev=lambda js:g.evaluate(js); T="(n)=>I.stage.parts[n].el.style.transform||getComputedStyle(I.stage.parts[n].el).transform"
    a=await ev(f"({T})('reelLHub')"); await g.wait_for_timeout(700); b2=await ev(f"({T})('reelLHub')"); t('The reels turn',a!=b2,(a,b2))
    await ev("P.seek(5000)"); await g.wait_for_timeout(1500); S="[I.stage.parts.reelLPack,I.stage.parts.reelRPack].map(p=>+((p.el.style.transform||'').match(/scale\\(([\\d.]+)/)||[0,0])[1])"; a=await ev(S); await ev("P.seek(350000)"); await g.wait_for_timeout(2500); c=await ev(S); t('The tape goes from one reel to the other',c[0]<a[0]-.1 and c[1]>a[1]+.1,(a,c))
    n=await ev("(async()=>{P.seek(100000);await zz(3500);let k=0;for(let i=0;i<30;i++){k+=I.stage.parts.reelLPack.el.getAnimations().length>0;await zz(100)}return k})()"); t('The growing reel does not glide all song long',n<8,n)
    n=await ev("(async()=>{const o=window.requestAnimationFrame;let k=0;window.requestAnimationFrame=f=>{k++;return o.call(window,f)};await zz(3000);window.requestAnimationFrame=o;return k/3})()"); t('The screen is asked for about 30 times a second, not 60',15<n<50,round(n,1))
    n=await ev("[document.querySelectorAll('.rp-root .rp-floor').length,document.querySelectorAll('.rp-root .rp-flat').length]"); t('The still pictures lie in one',n[0]==1 and n[1]>=3,n)
    await ev("P.next()"); await g.wait_for_timeout(1200); await g.context.close()
    g=await pg(b,{'model':'black84','form':'S'},None,True,"ti=1"); M="(()=>{const p=I.stage.parts.vfdTitle||I.stage.parts.title;const e=p.el;return [...e.querySelectorAll('*'),e].map(x=>x.style&&x.style.transform||'').join()+e.innerHTML.length+(e.toDataURL?e.toDataURL().length:'')})()"; r=await g.evaluate("(async()=>{const o=new Set();for(let i=0;i<40;i++){o.add("+M+");await zz(150)}return o.size})()"); t('A long title scrolls',r>5,r); await g.context.close()
    g=await pg(b,{'model':'black84','form':'L'}); r=await g.evaluate("(async()=>{I.act('tune:+');const o=new Set();for(let i=0;i<20;i++){const m=/translateX\\(([-\\d.]+)/.exec(I.stage.parts.dialDot.el.style.transform);if(m)o.add(+m[1]);await zz(60)}return o.size})()"); t('The bright dot travels to the next station',r>2,r); await g.context.close()
    g=await pg(b,{'motion':'calm'}); a=await g.evaluate(f"({T})('reelLHub')"); await g.wait_for_timeout(700); c=await g.evaluate("I.stage.parts.reelLHub&&document.querySelector('.rp-root').classList.contains('calm')"); t('Calm motion is calm',c); await g.context.close()
async def draws(b):
    c=await b.new_context(); await c.add_init_script("window.__rpLegsAnywhere=1"); g=await open_page(c,harness(),{'form':'M','model':'silver','legs':True,'sound':True,'soundVol':.5,'inPos':[10,60]}); await g.wait_for_function("window.__retro&&__retro._internals.stage"); await g.evaluate(J); ev=lambda js:g.evaluate(js); await g.wait_for_timeout(800)
    r=await ev("""(()=>{const E=window.RPE,D=(m,f,s)=>Object.fromEntries(E[f==='M'?m:m+f]({cw:0,px:2,state:Object.assign({title:'T',artist:'A',playing:true,posS:100,durS:300,prog:.33,shuffle:0,repeat:0,levels:[-20,-20],peaks:[-18,-18]},s)}).layers.map(l=>[l.name,l])),o={};
      o.vu=[-60,-10,0,3].map(x=>Object.values(D('silver','M',{levels:[x,x]})).filter(q=>/needle/i.test(q.name)).map(q=>q.rotate));
      const sv=(m,f,s,n)=>D(m,f,s)[n].svg,bright=(s)=>Math.max(...[...s.matchAll(/(?:rgba?\\(|#)([^)"]*)/g)].map(()=>0),s.length);
      o.left=[sv('silver','M',{},'lampLeft').length,sv('silver','M',{counterLeft:true},'lampLeft').length,sv('silver','M',{playing:false},'lampLeft').length];
      const all=(m,f,s)=>JSON.stringify(Object.entries(D(m,f,s)).map(([n,l])=>[n,l.svg])),dif=(m,f,a,b)=>{const x=D(m,f,a),y=D(m,f,b);return Object.keys(x).filter(n=>x[n].svg!==(y[n]||{}).svg)};
      o.shuf=dif('black84','M',{shuffle:0},{shuffle:1}).map(n=>[n,D('black84','M',{shuffle:0})[n].svg.length,D('black84','M',{shuffle:1})[n].svg.length]);
      o.hours=['silver','black84','dat','bauhaus'].map(m=>[m,dif(m,m==='silver'?'S':'M',{durS:7000,posS:500},{durS:7000,posS:6500})]);
      o.line=['silver','black84'].map(m=>dif(m,'S',{prog:.8,posS:240},{prog:.95,posS:240}));
      o.travel=Object.values(E.TRAVEL);o.head=E.ARM_HEAD[0];o.pinch=E.PINCH.r*2;return o})()""")
    n=[x[0] for x in r['vu']]; t('The needles follow the voltage: 0 VU stands at 71 % of the swing, both ends are even',abs(n[0]+n[3])<.2 and n[3]>30 and abs((n[2]-n[0])/(n[3]-n[0])-.71)<.02 and -22<n[1]<-17,n)
    t('REMAIN lights only when it is on',r['left'][1]>r['left'][0]==r['left'][2],r['left']); t('SHUFFLE lights only when it is on',len(r['shuf'])>1 and all(x[2]>x[1] for x in r['shuf']),r['shuf'])
    t('A recording of two hours shows its hours',all(x[1] for x in r['hours']),r['hours']); t('The line of the song still moves near its end',all(r['line']),r['line'])
    t('Keys have their travel',min(r['travel'])>=.8,r['travel']); t('The tonearm\'s head stands along the groove',18<=r['head']<=23,r['head']); t('The pinch roller has its size',7<=r['pinch']<=8,r['pinch'])
    f=lambda:ev("(()=>{const h=I.stage.root?0:0;return Math.round(document.querySelector('.rp-root').getBoundingClientRect().height/I.stage.sc-I.stage.D.h)})()")
    m=await f(); await ev("I.act('form:S')"); await g.wait_for_timeout(1500); s=await f(); t('Feet under the deck, none under the small player',m>4 and abs(s)<2,(m,s))
    a=await ev("[I.sound('small'),I.soundState()]"); await ev("I.act('opt:sound:0')"); r=await ev("(()=>{let n=0;const o=AudioContext.prototype.createBufferSource;AudioContext.prototype.createBufferSource=function(){n++;return o.call(this)};I.act('key:play');I.sound('small');I.sound('press','play');const k=n;I.act('opt:sound:1');I.act('sound');n=0;I.act('key:play');I.sound('small');I.sound('press','play');return n+k})()"); t('Key sounds can be switched off',r==0 and a[1]!='none',(a,r))
    await ev("I.act('opt:counter:left')"); await g.wait_for_timeout(300); v=await ev("JSON.parse(localStorage.retroplayer||'{}')"); t('Settings stay',v.get('counterLeft') is True and v.get('form')=='S',v)
    await g.context.close()
async def main():
    W=sys.argv[1:] or ['keys','reads','moves','draws']
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--allow-file-access-from-files']); await asyncio.gather(*[globals()[w](b) for w in W]); await b.close()
    t.end()
asyncio.run(main())
