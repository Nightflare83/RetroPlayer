"""The 3D mode, tested in the stand-in Spotify: python3 test3d.py [black84|silver|bauhaus|dat ...]  (a deck's two halves: silver:1 silver:2, its small and large player: silver:3, its slim one: silver:5, its settings while things change: silver:4; pictures: tools/play3d.py)"""
import asyncio, json, os, re, sys
from playwright.async_api import async_playwright
H = os.path.dirname(os.path.abspath(__file__)); URL = "file://" + H + "/harness.html"
PACK = "file://" + os.path.abspath(os.environ.get("PACK", H + "/../dist/3d")) + "/"; res = []; MD = ''
FORMS = re.search(r"D3_FORMS = '(\w+)'", open(H + '/runtime.js').read()).group(1)      # the sizes that have pictures
AT = json.loads(open(H + '/engine.js').read().split('/*FORMDEF*/')[1].split('/*END*/')[0])      # where everything lies on them
# what differs from deck to deck: how many tapes it takes, where its lettering stands, what its colours measure
SPEC = {
    'black84': dict(tapes=12, ink={'TC-K84': [95, 17, 31, 9], 'LOGIC CONTROL': [140, 18, 59, 8], 'OPEN / CLOSE': [92, 219, 48, 8], 'VOLUME': [496, 144, 27, 8]}, cw=lambda c: c[1]['g'] > 1.7 * c[0]['g'] and c[2]['r'] > 1.12 * c[2]['b'] and c[3]['b'] > 1.12 * c[3]['r']),
    'silver': dict(tapes=12, ink={'OZAKI': [22, 16, 42, 9], 'STEREO CASSETTE DECK': [80, 18, 164, 7], 'COUNTER': [474, 69, 46, 8], 'VOLUME': [480, 203, 39, 8], 'SHUFFLE': [257, 137, 43, 8], 'TAPE POSITION': [362, 231, 74, 8]}, cw=lambda c: c[1]['r'] > 1.12 * c[1]['b'] and c[2]['g'] < .6 * c[0]['g'] and 1.15 * c[3]['r'] < c[3]['b'] < 1.4 * c[3]['r']),
    'bauhaus': dict(tapes=12, ink={'LOHR': [24, 21, 34, 10], 'tc 600': [70, 22, 27, 9], 'cassette player': [102, 22, 62, 10], 'volume': [471, 132, 30, 8], 'level': [222, 194, 19, 8], 'repeat': [461, 196, 27, 9]}, cw=lambda c: c[1]['g'] < .65 * c[0]['g'] and c[2]['g'] > 1.02 * c[2]['r'] and c[3]['b'] > 1.03 * c[3]['r']),
    'dat': dict(tapes=5, ink={'TECHNIX': [236, 19, 73, 10], 'DTR-90': [510, 20, 34, 9], 'ROTARY HEAD': [68, 161, 128, 9], 'POWER': [17, 212, 26, 8], 'PLAY': [217, 212, 19, 8], 'PHONES': [435, 212, 30, 8], 'OUTPUT': [503, 229, 30, 8]}, cw=lambda c: c[1]['r'] > 1.15 * c[1]['b'] and 1.15 * c[2]['b'] < c[2]['r'] < 1.3 * c[2]['b'] and c[2]['r'] < .75 * c[1]['r'] and c[3]['g'] < .8 * c[0]['g']),
}
KEYS = ('rew', 'play', 'pause', 'stop', 'ff', 'eject', 'heart', 'power')
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + MD + ': ' + n + (f'  [{info}]' if info != '' else ''))
JS = """window.T={st:()=>__retro._internals.stage, I:()=>__retro._internals,
 sum:(n)=>{const e=T.st().parts[n].el,d=e.getContext('2d').getImageData(0,0,e.width,e.height).data;let r=0,g=0,b=0,h=7,z=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2];z+=d[i+3]<255;h=(Math.imul(h,31)+d[i]+d[i+1]*3+d[i+2]*7)|0}const k=d.length/4;return{r:r/k,g:g/k,b:b/k,h,clear:z/k}}}"""
# how far lettering and key symbols stand out from what is beside them
CON = """(R)=>{const s=T.st(),q=s.sc*s.dpr,L=(v)=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4},o={};
          const con=(el,r,a)=>{const d=el.getContext('2d').getImageData(...r.map(v=>Math.round(v*q))).data,l=[];for(let i=0;i<d.length;i+=4)l.push(.2126*L(d[i])+.7152*L(d[i+1])+.0722*L(d[i+2]));l.sort((a,b)=>a-b);const N=l.length,m=l[N>>1],hi=l[N*(1-a)|0],lo=l[N*a|0];return +Math.max((hi+.05)/(m+.05),(m+.05)/(lo+.05)).toFixed(1)};
          for(const [n,r] of Object.entries(R))o[n]=con(s.parts.base.el,r,.03);
          for(const [n,p] of Object.entries(s.parts))if(/^cell_key_/.test(n)){const k=s.parts[n.slice(5)];const h=9,w=11,x=k.l.x+k.l.w/2-p.l.x-w/2,y=k.l.y+k.l.h/2-p.l.y-h/2,e=[...k.el.querySelectorAll('[fill],[stroke]')].map(e=>{const c=getComputedStyle(e);return c.fill!=='none'?c.fill:c.stroke}).find(c=>/^rgb\\(/.test(c)),v=e&&e.match(/[\\d.]+/g).map(Number);if(!v){o[n.slice(9)]=0;continue}
        const i=.2126*L(v[0])+.7152*L(v[1])+.0722*L(v[2]),d=p.el.getContext('2d').getImageData(...[x,y,w,h].map(v=>Math.round(v*q))).data,l=[];for(let j=0;j<d.length;j+=4){const b=.2126*L(d[j])+.7152*L(d[j+1])+.0722*L(d[j+2]);l.push((Math.max(b,i)+.05)/(Math.min(b,i)+.05))}l.sort((a,b)=>a-b);o[n.slice(9)]=+l[l.length*.05|0].toFixed(1)}return o}"""
# the small, the large and the slim player: whole, legible in every colour and light, keys that move, a tape or a record that turns
WORDS = """()=>{const s=T.st(),b=s.parts.base.l,e=document.createElementNS('http://www.w3.org/2000/svg','svg'),o={};e.setAttribute('width',b.w);e.setAttribute('height',b.h);e.setAttribute('viewBox',`0 0 ${b.w} ${b.h}`);e.style.cssText='position:fixed;left:0;top:0;visibility:hidden';e.innerHTML=b.svg;document.body.appendChild(e);
  for(const t of e.querySelectorAll('text')){if(t.dataset.scale)continue;const r=t.getBoundingClientRect(),n=t.textContent.trim();if(n&&r.width>3)o[n]=[r.x,r.y+r.height*.2,r.width,r.height*.62]}e.remove();return o}"""
# the names in the dial at rest: the tuned one and its neighbours. gap: the least room between two, out: how far one reaches into the faded end
DIAL = """()=>{const p=T.st().parts.dialStrip,b=p.wrap.getBoundingClientRect(),r=[...p.el.querySelectorAll(p.l.digital?'[data-name]':'text:not([data-scale])')].map(e=>e.getBoundingClientRect()).filter(r=>r.x+r.width/2>b.x&&r.x+r.width/2<b.right).sort((a,c)=>a.x-c.x),f=b.width*(p.l.fade||0)/100*.55;
  return {n:r.length,line:r.every(k=>Math.abs(k.y-r[0].y)<1),gap:+Math.min(...r.slice(1).map((k,i)=>k.x-r[i].right)).toFixed(1),out:+Math.max(...r.map(k=>Math.max(b.x+f-k.x,k.right-b.right+f))).toFixed(1)}}"""
async def forms(pg, md, boot, quiet, upto, base, only=''):
    ev = pg.evaluate; act = lambda a: ev("a=>T.I().act(a)", a); pause = pg.wait_for_timeout; dat = md == 'dat'
    for f in [f for f in (only or 'SL') if f in FORMS]:
        n = {'S': 'small', 'L': 'large', 'Z': 'slim'}[f]
        await boot(PACK, dict(base, d3=True, form=f, size={f: 1.2})); check(f'{n}: opens in 3D', await upto("T.st().look.d3")); await quiet()
        check(f'{n}: the front is whole', (await ev("T.sum('base')"))['clear'] < .02)
        words = await ev(WORDS)
        if md == 'black84': x, y = AT[md + f]['logo']; words['VECTONIC'] = [x + .5, y - 9.5, 56, 9]      # its name is no print but cut from metal and pinned on: part of the picture (on the slim one the only word there is)
        check(f'{n}: its lettering is found', len(words) >= 1, list(words)); sums = []
        for i in range(4):
            await act(f'cw:{i}'); await upto(f"T.st().look.cw==={i}"); await quiet(); sums.append((await ev("T.sum('base')"))['h']); lows = []; nm = await ev(f"RPE.CW['{md}'][{i}].name")
            for kv in ('', 'light:bright', 'light:dim', 'refl:strong', 'from:C', 'from:R', 'warm:warm'):
                if kv: await act("lamp:" + kv); await quiet()
                c = await ev(CON, words); lows += [f'{kv or "normal"} {w} {v}' for w, v in c.items() if v < (2 if kv else 3) + (1 if kv else 1.5) * (w in words)]
                if kv: await act({'light': 'lamp:light:normal', 'refl': 'lamp:refl:medium', 'from': 'lamp:from:L', 'warm': 'lamp:warm:neutral'}[kv.split(':')[0]])
                else: c0 = c
            check(f'{n}: lettering is legible: {nm}', not lows, lows or c0)
        check(f'{n}: four colours', len(set(sums)) == 4); await act('cw:0'); await quiet(); await pg.mouse.move(2, 2)
        key = 'play' if f == 'L' else 'playpause'; c0 = await ev(f"T.sum('cell_key_{key}').h"); w = (await ev(f"T.I().where('key:{key}')"))[:2]; await pg.mouse.move(*w); await pg.mouse.down(); await pause(220); c1 = await ev(f"T.sum('cell_key_{key}').h"); await pg.mouse.up(); await pause(900)
        check(f'{n}: PLAY goes in under the finger and plays', c0 != c1 and await ev("!Spicetify.Player.data.isPaused"))
        if f == 'S' and md != 'bauhaus':
            await pause(900); h = len({(await ev("T.sum('reelLHub').h"), await pause(120))[0] for _ in range(6)}); check('small: the hubs turn', h >= 5, h)
            seen = set(); pic = 'cassette' if dat else 'casPic'
            for _ in range(SPEC[md]['tapes']): await act('opt:tapepick:1'); await quiet(); seen.add(await ev(f"T.sum('{pic}').h"))
            check(f"small: all {SPEC[md]['tapes']} tapes have their own picture", len(seen) == SPEC[md]['tapes'], len(seen)); await act('opt:tape:matched'); await quiet()
        if f == 'L': d = await ev(DIAL); check('large: the stations stand whole, apart and on one line', d['n'] >= 3 and d['line'] and d['gap'] > 6 and d['out'] <= 0, d)
        if f == 'L' and not md == 'bauhaus': check('large: the glass lies over the cover', await ev("(()=>{const c=T.st().parts.artGlass.el,d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let a=0,b=255;for(let i=3;i<d.length;i+=4){a=Math.max(a,d[i]);b=Math.min(b,d[i])}return a-b>8&&a<150})()"))
        if f == 'L' and md == 'bauhaus': check('large: the arm is over the record', await upto("Math.abs(parseFloat((T.st().parts.arm.el.style.transform.match(/rotate\\(([-.\\d]+)/)||[0,0])[1]))>10") and await ev("T.sum('recLight').z!==0"))
        for z in (.8, 2):
            await ev("z=>__retro.setLook({size:z})", z); await quiet(); r = await ev("""()=>{const s=T.st(),q=s.sc*s.dpr,b=s.parts.base,h=s.parts.reelLHub,d=h?(parseFloat(h.wrap.style.left)*s.dpr)%1:0;return [b.el.width===Math.round(b.l.w*q)&&b.el.height===Math.round(b.l.h*q),Math.abs(d-Math.round(d))<.01]}"""); check(f'{n}, size {z}: drawn at the exact size', all(r), r)
        await ev("__retro.setLook({size:1})"); await quiet(); b1 = await ev("T.sum('base').h"); await act('opt:condition:lived'); check(f'{n}: Lived-in shows', await upto(f"T.sum('base').h!=={b1}")); await act('opt:condition:mint'); await quiet()
# the settings, left open while the player, its colour or its size changes: in every single frame they lie on something solid
# (the studio's metal, painted, or the flat panel), and every word on them can be read
WATCH = """()=>{window.W={bad:0,n:0,on:true};const solid=()=>{const r=document.querySelector('.rp-root'),c=r.querySelector('.rp-metal'),t=r.querySelector('.rp-tray');if(!t)return true;
  if(r.classList.contains('d3')){if(!c||c.width<400)return false;const x=c.getContext('2d');return [.1,.5,.9].every(k=>x.getImageData(c.width*k|0,c.height*.6|0,1,1).data[3]>250)}
  return [t,...t.querySelectorAll('*'),r.querySelector('.rp-drawer')].some(e=>getComputedStyle(e).backgroundImage!=='none'||e.tagName==='svg')};
  const f=()=>{if(!W.on)return;W.n++;if(!solid())W.bad++;requestAnimationFrame(f)};f()}"""
READ = """()=>{const r=document.querySelector('.rp-root'),c=r.querySelector('.rp-metal'),L=(v)=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4},b=c.getBoundingClientRect(),q=c.width/b.width,x=c.getContext('2d'),low=[];let n=0;
  const w=document.createTreeWalker(r.querySelector('.rp-in'),4);while(w.nextNode()){const t=w.currentNode,e=t.parentElement;if(!t.textContent.trim())continue;const g=document.createRange();g.selectNodeContents(t);const k=g.getBoundingClientRect();if(k.width<4||k.left<b.left||k.right>b.right||k.top<b.top||k.bottom>b.bottom||getComputedStyle(e).visibility==='hidden')continue;
    let o=1;for(let a=e;a&&a!==r;a=a.parentElement)o*=+getComputedStyle(a).opacity;const cl=getComputedStyle(e).color,v=cl.match(/[\\d.]+/g).map(Number).map((k,i)=>/^color/.test(cl)&&i<3?k*255:k),d=x.getImageData((k.left-b.left)*q|0,(k.top-b.top)*q|0,Math.max(1,k.width*q|0),Math.max(1,k.height*q|0)).data,m=[0,0,0];for(let i=0;i<d.length;i+=4)for(let j=0;j<3;j++)m[j]+=d[i+j]*4/d.length;
    const al=(v[3]==null?1:v[3])*o,A=.2126*L(v[0]*al+m[0]*(1-al))+.7152*L(v[1]*al+m[1]*(1-al))+.0722*L(v[2]*al+m[2]*(1-al)),B=.2126*L(m[0])+.7152*L(m[1])+.0722*L(m[2]),y=(Math.max(A,B)+.05)/(Math.min(A,B)+.05);n++;if(y<4)low.push(t.textContent.trim()+' '+y.toFixed(1))}return {n,low}}"""
async def drawer(pg, md, boot, quiet, upto, base):
    ev = pg.evaluate; act = lambda a: ev("a=>T.I().act(a)", a)
    await boot(PACK, dict(base, d3=True)); await upto("T.st().look.d3"); await quiet(); await act('drawer'); check('settings: they open', await upto("document.querySelector('.rp-root').classList.contains('drawer-in')")); await quiet(); await ev(WATCH)
    rows = [(f'cw:{i}', f'T.st().look.cw==={i}') for i in (1, 2, 3)] + [('form:Z', "T.st().look.form==='Z'"), ('form:M', "T.st().look.form==='M'")] + [('model:' + m, f"T.st().look.model==='{m}'") for m in SPEC if m != md] + [('model:' + md, f"T.st().look.model==='{md}'")]
    low = []; late = []
    for a, done in rows:
        await act(a)
        if not await upto(f'T.st().look.d3&&{done}'): late.append(a)
        await quiet()
        if a != 'form:Z':
            if not await ev("document.querySelector('.rp-root').classList.contains('drawer-in')"): await act('drawer'); await quiet()
            for t in ('look', 'tape', '3d', 'sound'):
                await act('tab:' + t); await pg.wait_for_timeout(260); k = await ev(READ)
                if k['low'] or k['n'] < 4: low.append([a, t, k])
            await act('tab:look')
    # in every size every setting lies whole inside the drawer, and none over another
    off = []
    for f in 'SMLZ':
        await act('form:' + f); await upto(f"T.st().look.form==='{f}'"); await quiet()
        if not await ev("document.querySelector('.rp-root').classList.contains('drawer-in')"): await act('drawer'); await quiet()
        for t in ('look', 'tape', '3d', 'sound'):
            await act('tab:' + t); await pg.wait_for_timeout(200); off += [[f, t] + k for k in await ev("""()=>{const d=document.querySelector('.rp-dr'),T=d.closest('.rp-tray').getBoundingClientRect(),g=[...d.querySelectorAll('.rp-g')].map(e=>{const k=[...e.children].map(c=>c.getBoundingClientRect()).filter(r=>r.width);return {n:e.textContent.slice(0,12),l:Math.min(...k.map(r=>r.x)),r:Math.max(...k.map(r=>r.right)),t:Math.min(...k.map(r=>r.y)),b:Math.max(...k.map(r=>r.bottom))}}),o=[];
              for(const a of g){if(a.l<T.x||a.r>T.right-2||a.b>T.bottom+1)o.push([a.n,'out']);for(const c of g)if(a!==c&&a.l<c.r-1&&c.l<a.r-1&&a.t<c.b-1&&c.t<a.b-1)o.push([a.n,c.n])}return o}""")]
    check('settings: whole and apart in every size', not off, off[:4])
    w = await ev("(W.on=false,W)"); check('settings: every switch is made', not late, late); check('settings: solid behind the words in every frame', w['n'] > 100 and w['bad'] == 0, w); check('settings: every word can be read on every player and colour', not low, low[:3])
async def deck(p, md, half):
    global MD
    MD = md; X = SPEC[md]; dat = md == 'dat'; lohr = md == 'bauhaus'
    b = await p.chromium.launch(); pg = await b.new_page(viewport={"width": 1240, "height": 900}, device_scale_factor=2); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    async def boot(src, st):
        await pg.goto(URL); await pg.evaluate("s=>localStorage.setItem('retroplayer',s)", json.dumps(st)); await pg.reload(); await pg.evaluate("s=>{window.__rp3dAnywhere=1;window.__rp3dSrc=s}", src)
        await pg.click('#fakeapp'); await pg.wait_for_function("window.__retro&&__retro._internals.stage"); await pg.evaluate(JS); await pg.wait_for_timeout(500)
    ev = pg.evaluate; act = lambda a: ev("a=>T.I().act(a)", a); pause = pg.wait_for_timeout
    async def upto(js, ms=6000):
        try: await pg.wait_for_function(js, timeout=ms); return True
        except Exception: return False
    async def quiet(): await pause(350); await upto("!T.st().busy"); await pause(250)
    async def hubs(n): return len({(await ev("T.sum('reelLHub').h"), await pause(120))[0] for _ in range(n)})
    pic = 'cassette' if dat else 'door'          # where the tape's picture is
    await pg.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true})")
    base = {"form": "M", "inPos": [20, 60], "model": md, "size": {"M": 1.2}, "scroll": "off"}
    if half in ('', '1'):
        # the pictures missing: the flat deck stays, and it says so
        await boot(PACK + 'none/', dict(base, d3=True)); await upto("!__retro.settings.d3")
        check('pictures missing: the usual deck opens instead', await ev("!T.st().look.d3 && !__retro.settings.d3 && LOG.some(l=>/3D pictures are missing/.test(l))"))
        await boot(PACK, base)
        check('off by default, and nothing is loaded', await ev("!T.st().look.d3 && !Object.keys(RP3D.PACKS||{}).length"))
        await act('drawer'); await act('tab:3d'); await pause(500)
        await pg.click('[data-act="opt:d3:on"]'); ok = await upto("T.st().look.d3"); check('the switch turns it on', ok); await quiet()
        check('one row for each lamp', await ev("document.querySelectorAll('.rp-g').length") == (6 if lohr else 7)); await quiet()
        check('the front is whole: no clear pixel', (await ev("T.sum('base')"))['clear'] == 0)
        # every lamp changes the picture, and comes back exactly
        s0 = await ev("T.sum('base')"); lit = 'base' if dat else 'door'; d0 = await ev(f"T.sum('{lit}')")
        for k, v, back in (('light', 'bright', 'normal'), ('light', 'dim', 'normal'), ('from', 'R', 'L'), ('from', 'C', 'L'), ('refl', 'off', 'medium'), ('refl', 'strong', 'medium'), ('warm', 'warm', 'neutral'), ('warm', 'cool', 'neutral')) + (() if lohr else (('bay', 'off', 'on'),)):
            await pg.click(f'[data-act="lamp:{k}:{v}"]'); await quiet(); s, d = await ev("T.sum('base')"), await ev(f"T.sum('{lit}')"); await pg.click(f'[data-act="lamp:{k}:{back}"]'); await quiet(); s1 = await ev("T.sum('base')")
            good = s['h'] != s0['h'] and s1['h'] == s0['h'] if k != 'bay' else d['r'] < d0['r'] - (1 if dat else 2)
            if v == 'bright': good = good and s['g'] > s0['g'] + 5
            if v == 'dim': good = good and s['g'] < s0['g'] - 5
            if v == 'warm': good = good and s['r'] / s['b'] > s0['r'] / s0['b'] * 1.03
            if v == 'cool': good = good and s['r'] / s['b'] < s0['r'] / s0['b'] * .97
            check(f'lamp {k}: {v}', good, [round(s['r'], 1), round(s0['r'], 1)])
        await pg.click('[data-act="lamp:glow:strong"]'); await quiet(); check('glow is kept', await ev("JSON.parse(localStorage.retroplayer).lamp.glow") == 'strong'); await pg.click('[data-act="lamp:glow:normal"]')
        await act('drawer'); await pause(500)
        # playing: the key goes in, the hubs turn, the picture of the front is left alone
        key = 'cell_key_play'; stays = md == 'black84'
        await pg.mouse.move(2, 2); c0 = await ev(f"T.sum('{key}')"); b0 = await ev("T.sum('base').h"); w = (await ev("T.I().where('key:play')"))[:2]; await pg.mouse.move(*w); await pg.mouse.down(); await pause(200); c1 = await ev(f"T.sum('{key}')"); await pg.mouse.up(); await pause(900)
        c2 = await ev(f"T.sum('{key}')"); check('PLAY goes in under the finger', c1['h'] != c0['h']); check('and the music plays', await ev("!Spicetify.Player.data.isPaused"))
        if stays: check('it stays in with its lamp lit', c2['g'] > c1['g'] + 1, [round(c1['g'], 1), round(c2['g'], 1)])
        if dat:      # the drum runs up and the tape is threaded first: the loading gears turn meanwhile, and stand still after
            gs = [];
            for _ in range(24): gs.append((await ev("T.sum('gears')"))['h']); await pause(110)
            await pause(900); e0 = await ev("T.sum('gears').h"); await pause(500); e1 = await ev("T.sum('gears').h"); check('the gears turn while the tape is threaded, then stand', len(set(gs)) >= 5 and e0 == e1, len(set(gs)))
            ms = [];
            for _ in range(8): ms.append((await ev("T.st().parts.motor.at3"))); await pause(90)
            check('the motor turns while the tape runs', len(set(ms)) >= 5, ms)
            rim = await ev("(()=>{const c=T.st().parts.motor.el,w=c.width,h=c.height,d=c.getContext('2d').getImageData(0,0,w,h).data;let n=0;for(let i=0;i<w;i++)n+=d[i*4+3]+d[((h-1)*w+i)*4+3];for(let i=0;i<h;i++)n+=d[i*w*4+3]+d[(i*w+w-1)*4+3];return [n,d[((h>>1)*w+(w>>1))*4+3]]})()"); check('no hairline square round the motor', rim[0] == 0 and rim[1] == 255, rim)
        n = await hubs(6); check('the hubs turn', n >= 5, n)
        deg = await ev("""async()=>{const a=T.st().parts.reelLHub,g=()=>{const e=a.anim;return -360*((e.currentTime/1000)%1)};const r=[];let l=g();for(let i=0;i<20;i++){await new Promise(q=>setTimeout(q,40));let n=g(),d=n-l;if(d>180)d-=360;if(d<-180)d+=360;r.push(d);l=n}return r}"""); check('and all one way, as the tape runs', all(d <= .01 for d in deg) and sum(deg) < -3, round(sum(deg)))
        cost = await ev("""async()=>{const D=RP3D.hub;let t=0,n=0;RP3D.hub=(...a)=>{const s=performance.now();D(...a);t+=performance.now()-s;n++};await new Promise(r=>setTimeout(r,3000));RP3D.hub=D;return [t/30,n]}"""); check('turning them costs under 6 % of one core', cost[0] < 6, [round(cost[0], 2), cost[1]])
        w = (await ev("T.I().where('key:pause')"))[:2]; await pg.mouse.click(*w); await pause(1100); await quiet(); await pause(300)
        if stays: c3 = await ev(f"T.sum('{key}')"); off = lambda a: max(abs(a[k] - c0[k]) for k in 'rgb'); check('PAUSE frees PLAY', off(c3) < .5 < 3 * .5 < off(c2), [round(off(c3), 2), round(off(c2), 2)])      # a piece scaled by itself differs from the whole picture by a hair
        n = await hubs(4); check('on PAUSE the hubs stand still', n == 1, n)
        if dat: m0 = await ev("[T.st().parts.motor.at3,T.sum('motor').h]+''"); await pause(400); m1 = await ev("[T.st().parts.motor.at3,T.sum('motor').h]+''"); check('and so does the motor', m0 == m1)
        # the door
        hb = await ev("T.sum('reelLHub')"); await act('key:eject'); await pause(2600 if dat else 1500)
        if dat:
            check('EJECT: the lid shuts over the tape, the posts are gone from it', await ev("T.st().parts.datLid.el.style.opacity==='1' && T.st().parts.post0.wrap.style.opacity==='0' && !/Infinity|NaN/.test(T.st().parts.cassette.wrap.style.transform)"))
            await act('key:eject'); await pause(1500); check('and it is put back open', await ev("T.st().parts.datLid.el.style.opacity==='0' && T.st().parts.post0.wrap.style.opacity!=='0'"))
        else:
            check('EJECT: the door tilts out with the tape, the heads and spindles stay', await ev("/rotateX/.test(T.st().parts.door.wrap.style.transform)&&/rotateX/.test(T.st().parts.reelLHub.wrap.style.transform)&&T.st().parts.heads.wrap.style.opacity==='0'") and (await ev("T.sum('reelLHub')"))['h'] != hb['h'])
            FL = "[...document.querySelectorAll('.rp-root .rp-l')].filter(e=>/rotateX/.test(e.style.transform)&&(e.style.filter||getComputedStyle(e).overflow!=='visible')).length"
            check('nothing on the tilted door is filtered or cut to a frame (it would be drawn coarsely); a shade lies over it', await ev(FL) == 0 and await ev("getComputedStyle(T.st().shade.wrap).opacity") == '0.2')
            await act('key:eject'); await pause(900); check('and closes again', await ev("getComputedStyle(T.st().shade.wrap).opacity==='0' && getComputedStyle(T.st().parts.casTitle.wrap).overflow==='hidden' && !T.st().parts.door.wrap.style.transform && T.st().parts.heads.wrap.style.opacity!=='0'"))
        # every tape and colour
        seen = set()
        for i in range(X['tapes']): await act('opt:tapepick:1'); await quiet(); seen.add(await ev(f"T.sum('{pic}').h"))
        check(f"all {X['tapes']} tapes have their own picture", len(seen) == X['tapes'], len(seen)); await act('opt:tape:matched')
    if half in ('', '4'): await drawer(pg, md, boot, quiet, upto, base)
    if half in ('', '4'):      # started anew, the deck's pictures come from the disk: exactly the same ones, and none is worked out again
        await boot(PACK, dict(base, d3=True)); await upto("T.st().look.d3"); await quiet(); s0 = await ev("[T.sum('base').h,T.sum('%s').h]" % pic); await pause(6500)
        await pg.add_init_script("{let v;window.__drawn=0;Object.defineProperty(window,'RP3D',{configurable:true,get:()=>v,set:(x)=>{const b=x.body;x.body=(o,...a)=>{if(o.model==='%s'&&o.form==='M')window.__drawn++;return b(o,...a)};v=x}})}" % md); await boot(PACK, dict(base, d3=True)); await upto("T.st().look.d3"); await quiet()
        check('a new start takes its pictures from the disk', await ev("window.__drawn") == 0 and await ev("[T.sum('base').h,T.sum('%s').h]" % pic) == s0)
    if half in ('', '3'): await forms(pg, md, boot, quiet, upto, base)
    if half in ('', '5'): await forms(pg, md, boot, quiet, upto, base, 'Z')
    if half in ('', '2'):
        await boot(PACK, dict(base, d3=True)); await upto("T.st().look.d3"); await quiet()
        # the lettering on the front against what is beside it, and the symbols on the keys, under every lamp, in every colour
        # (WCAG contrast: 4.5 for words and 3 for symbols as it comes; 3 and 2 when a lamp is set to an extreme)
        cs = []
        for i in range(4):
            await act(f'cw:{i}'); await upto(f"T.st().look.cw==={i}"); await quiet(); cs.append(await ev("T.sum('base')")); lows = []; nm = await ev(f"RPE.CW['{md}'][{i}].name")
            for kv in ('', 'light:bright', 'light:dim', 'refl:strong', 'from:C', 'from:R', 'warm:warm'):
                if kv: await act("lamp:" + kv); await quiet()
                c = await ev(CON, X['ink']); lows += [f'{kv or "normal"} {n} {v}' for n, v in c.items() if v < (2 if kv else 3) + (0 if n in KEYS else 1 if kv else 1.5)]
                if kv: await act({'light': 'lamp:light:normal', 'refl': 'lamp:refl:medium', 'from': 'lamp:from:L', 'warm': 'lamp:warm:neutral'}[kv.split(':')[0]])
                else: c0 = c
            check(f'lettering is legible: {nm}', not lows, lows or c0)
        check('four colours', X['cw'](cs), [[round(c[k]) for k in 'rgb'] for c in cs]); await act('cw:0'); await quiet()
        for z in (.8, 1.5, 2):
            await ev("z=>__retro.setLook({size:z})", z); await quiet(); r = await ev("""()=>{const s=T.st(),q=s.sc*s.dpr,b=s.parts.base.el,h=s.parts.reelLHub,d=(parseFloat(h.wrap.style.left)*s.dpr)%1;return [b.width===Math.round(560*q)&&b.height===Math.round(250*q),Math.abs(d-Math.round(d))<.01]}"""); check(f'size {z}: drawn at the exact size, hubs on whole pixels', all(r), r)
        await ev("__retro.setLook({size:1})"); await quiet(); b1 = await ev("T.sum('base').h"); await act('opt:condition:lived'); check('Lived-in shows on the front', await upto(f"T.sum('base').h!=={b1}")); await act('opt:condition:mint'); check('and as new again', await upto(f"T.sum('base').h==={b1}"))
        # every size has it, and so does the next player; the pictures are kept until 3D is switched off, so that going back is quick
        a = []
        for f in 'SL': await act('form:' + f); a.append(await upto(f"{'' if f in FORMS else '!'}T.st().look.d3&&T.st().look.form==='{f}'")); await quiet(); a.append(await ev("(()=>{const b=T.st().parts.base.el,d=b.getContext&&b.getContext('2d').getImageData(b.width/2,6,1,1).data;return !!d&&d[3]>200})()"))
        await act('form:Z'); z = await upto("T.st().look.d3&&T.st().look.form==='Z'"); await quiet(); z = z and await ev("(()=>{const b=T.st().parts.base.el,d=b.getContext&&b.getContext('2d').getImageData(4,4,1,1).data;return !!d&&d[3]>200})()"); check('the slim strip has it', z)
        await act('form:M'); ok = await upto("T.st().look.d3&&T.st().look.form==='M'"); check('the small and the large one have it too, and the deck comes back', all(a) and ok, [a, ok])
        # the drawer is made of the same metal: its front, its keys and their wells are the studio's
        await quiet(); await act('drawer'); await upto("document.querySelector('.rp-root').classList.contains('drawer-in')"); t = await upto("(()=>{const c=document.querySelector('.rp-metal'); if(!c||c.width<900)return false; const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data, q=new Set(); for(let i=0;i<d.length;i+=4*997)q.add(d[i]); return d[3]>200&&q.size>%d})()" % (8 if md == 'bauhaus' else 25))      # (enamel is even, brushed metal is not)
        check('the drawer is drawn in 3D', t); await act('drawer'); await quiet()
        nx = 'dat' if md == 'silver' else 'silver'; await act('model:' + nx); ok = await upto(f"T.st().look.d3&&T.st().look.model==='{nx}'"); await quiet(); check('the next player opens in 3D too', ok)
        await act('model:' + md); await upto(f"T.st().look.d3&&T.st().look.model==='{md}'"); await ev("__retro._internals.act('opt:d3:off')"); check('and off again', await upto("!T.st().look.d3")); check('switched off, all pictures are let go', await upto("!Object.keys(RP3D.PACKS).length", 9000))
    e = await ev("__retro.errors.slice()"); check('no errors', not errs and not [x for x in e if 'not found' not in x], (errs + e)[:4]); await b.close()
async def main():
    async with async_playwright() as p:
        for a in sys.argv[1:] or SPEC: await deck(p, *(a.split(':') + [''])[:2])
    print(f'\n{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
asyncio.run(main())
