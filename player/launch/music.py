"""Every kind of music and every kind of title. python3 launch/music.py [kinds|scripts|hostile]
   Pictures of all of them go to OUT; what a script can judge (nothing spills, nothing says undefined, nothing runs as code) is checked here."""
import asyncio,sys,json
from playwright.async_api import async_playwright
from common import *
IMG="data:image/svg+xml,"+"%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Crect width='300' height='300' fill='%23c64'/%3E%3Ccircle cx='150' cy='150' r='90' fill='%23246'/%3E%3C/svg%3E"
def it(uri,name,artist,dur=240000,type=None,**kw): return dict(uri=uri,name=name,type=type or uri.split(':')[1],artists=[{'name':artist,'uri':'spotify:artist:a'}] if artist else [],album={'uri':'spotify:album:b','name':'Album'},metadata={'image_url':IMG,'title':name,**({'artist_name':artist} if artist else {})},duration={'milliseconds':dur},**kw)
T='spotify:track:'
KINDS={'podcast':dict(it('spotify:episode:e1','#412 The Long Interview, Part Two','',5025000),show={'name':'The Morning Show','uri':'spotify:show:s'},metadata={'title':'#412 The Long Interview, Part Two','album_title':'The Morning Show','image_url':IMG}),
 'local':it('spotify:local:Demo+Band:Tape:Take+3:200','Take 3 (rough).mp3','Demo Band',200000),
 'localbare':it('spotify:local:::untitled:95','untitled','',95000),
 'advert':it('spotify:ad:xyz','Advertisement','Spotify',30000),
 'audiobook':it('spotify:episode:c7','Chapter 7','Jane Reader',2400000,'chapter'),
 'video':dict(it(T+'v1','Live at the Hall','Some Band'),mediaType='video'),
 'nocover':dict(it(T+'n1','Plain Song','Plain Singer'),metadata={'title':'Plain Song'}),
 'noname':dict(uri=T+'z',type='track',metadata={},duration={'milliseconds':200000}),
 'nolength':it(T+'l0','Live Stream','A Station',0),
 'tenhours':it(T+'l9','White Noise 10 Hours','Sleep Sounds',36000000),
 'none':None}
SCRIPTS={'japanese':('夜に駆ける','YOASOBI'),'korean':('봄날','방탄소년단'),'chinese':('月亮代表我的心','鄧麗君'),'russian':('Группа крови','Кино'),'greek':('Ζορμπάς ο Έλληνας','Μίκης Θεοδωράκης'),'hebrew':('ירושלים של זהב','נעמי שמר'),'hindi':('तुम ही हो','अरिजीत सिंह'),'thai':('ขอบใจจริงๆ','เบิร์ด ธงไชย'),'turkish':('Şıkıdım İğde Ağacı','Tarkan Çağlayan'),'polish':('Dziwny jest ten świat – Łódź','Czesław Niemen'),'vietnamese':('Diễm Xưa','Trịnh Công Sơn'),'icelandic':('Hoppípolla Þú ert æði ðß','Sigur Rós'),
 'emoji':('💔🔥 sad song ✨','🎧 dj 😴'),'mixed':('نور العين feat. DJ 2','عمرو دياب & Friends'),'symbols':('F♯ A♯ ∞ … ½ № 5 — ¿Qué? «Où»','†††'),'lower':('dlp 1.1','william basinski')}
X="window.__pwn=1"
HOSTILE={'img':(f'<img src=x onerror={X}>',f'<svg onload={X}>'),'text':(f'</text><script>{X}</script><text>',"\"><g onclick='x'>"),'attr':(f'" onmouseover="{X}" x="',f"' onload='{X}' y='"),'entity':('&lt;b&gt; &amp;amp; &#0; ]]> <!-- --','<![CDATA[ & </svg>'),
 'long':('Very long title without end '*60,'Artist '*200),'oneword':('A'*900,'B'*900),'control':('Line one\nline two\ttab\u0000\u0007\ud800 x','\u202egnihtemos\u202c'),'spaces':('   ','\u00a0'),'cover':('Cover','Attack')}
COMBO=[('black84','M'),('silver','M'),('bauhaus','M'),('dat','M'),('black84','L'),('silver','L'),('bauhaus','L'),('dat','L'),('black84','S'),('silver','S'),('bauhaus','S'),('dat','S'),('black84','Z'),('silver','Z'),('bauhaus','Z'),('dat','Z')]
BAD="""(()=>{const R=document.querySelector('.rp-root'),I=__retro._internals,o=[];if(!R)return ['no player'];
 for(const e of R.querySelectorAll('text,[data-text]')){const s=e.dataset&&e.dataset.text||e.textContent;if(/undefined|NaN|\\[object|\\bnull\\b/.test(s))o.push('says '+s.slice(0,40))}
 if(R.querySelector('script,img[onerror],[onload],[onerror],[onmouseover],[onclick]'))o.push('markup got in');if(window.__pwn)o.push('CODE RAN');
 return o.concat(__retro.errors.slice(0,3),__un.slice(0,3))})()"""
async def main():
    what=sys.argv[1] if len(sys.argv)>1 else 'kinds'; t=Tally(); part=(sys.argv[2] if len(sys.argv)>2 else '1/1').split('/')
    items=KINDS if what=='kinds' else {k:it(T+k,v[0],v[1]) for k,v in (SCRIPTS if what=='scripts' else HOSTILE).items()}
    if what=='hostile':
        items['cover']['metadata']['image_url']=f'x" onerror="{X}'; items['cover2']=it(T+'c2','Cover2','A'); items['cover2']['metadata']['image_url']=f'javascript:{X}'
    from PIL import Image,ImageDraw
    import io
    async with async_playwright() as p:
        b=await p.chromium.launch(); q=asyncio.Semaphore(4); shots={}
        async def look(md,f):
            async with q:
                ctx=await b.new_context(viewport={'width':1100,'height':700},device_scale_factor=1.5)
                url=harness("window.__item=null;window.item=()=>window.__item;Object.defineProperty(Spicetify.Player,'data',{configurable:true,get(){const i=window.__item;return {item:i,isPaused:!playing||!i,positionAsOfTimestamp:pos,timestamp:Date.now(),duration:{milliseconds:i&&i.duration?i.duration.milliseconds:0},shuffle,repeat,speed:1,context:{uri:ctx},restrictions:{}}}})",f'mu_{md}_{f}_{what}')
                g=await open_page(ctx,url,{'form':f,'model':md,'inPos':[10,10],'size':{f:1},'motion':'off'}); await g.wait_for_function("window.__retro&&__retro._internals.stage"); await g.evaluate("document.getElementById('topbar').style.display='none';document.getElementById('log').style.display='none'")
                for k,i in items.items():
                    await g.evaluate("i=>{__retro.errors.length=0;__un.length=0;window.__item=i;Player._t;playing=true;pos=i&&i.duration?Math.min(61000,i.duration.milliseconds*.3):0;emit('songchange');emit('onplaypause')}",i); await g.wait_for_timeout(1150)
                    bad=await g.evaluate(BAD); t(f'{what} {k}: {md} {f}',not bad,bad)
                    shots[k,md,f]=await g.locator('.rp-root').first.screenshot()
                await ctx.close()
        C=COMBO[int(part[0])-1::int(part[1])]; await asyncio.gather(*[look(*c) for c in C])
        for k in items:
            ims=[(c,Image.open(io.BytesIO(shots[(k,)+c])).convert('RGB')) for c in C]; W=max(i.width for _,i in ims)*2+20; rows=[ims[i:i+2] for i in range(0,len(ims),2)]; Hh=sum(max(i.height for _,i in r)+24 for r in rows); S=Image.new('RGB',(W,Hh),(90,90,90)); d=ImageDraw.Draw(S); y=0
            for r in rows:
                x=0
                for c,i in r: d.text((x+4,y+4),f'{k} {c[0]} {c[1]}',(255,255,255)); S.paste(i,(x,y+18)); x+=W//2
                y+=max(i.height for _,i in r)+24
            S.save(f'{OUT}/{what}_{k}_{part[0]}.png')
    t.end()
asyncio.run(main())
