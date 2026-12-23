"""The 3D mode, tested in the stand-in Spotify: python3 test3d.py  (pictures: tools/play3d.py)"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
H = os.path.dirname(os.path.abspath(__file__)); URL = "file://" + H + "/harness.html"
PACK = "file://" + os.path.abspath(os.environ.get("PACK", H + "/../dist/deck3d.js")); res = []
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + n + (f'  [{info}]' if info != '' else ''))
JS = """window.T={st:()=>__retro._internals.stage, I:()=>__retro._internals,
 sum:(n)=>{const e=T.st().parts[n].el,d=e.getContext('2d').getImageData(0,0,e.width,e.height).data;let r=0,g=0,b=0,h=7,z=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2];z+=d[i+3]<255;h=(Math.imul(h,31)+d[i]+d[i+1]*3+d[i+2]*7)|0}const k=d.length/4;return{r:r/k,g:g/k,b:b/k,h,clear:z/k}}}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={"width": 1240, "height": 900}, device_scale_factor=2); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        async def boot(src, st):
            await pg.goto(URL); await pg.evaluate("s=>localStorage.setItem('retroplayer',s)", json.dumps(st)); await pg.reload(); await pg.evaluate("s=>{window.__rp3dAnywhere=1;window.__rp3dSrc=s}", src)
            await pg.click('#fakeapp'); await pg.wait_for_function("window.__retro&&__retro._internals.stage"); await pg.evaluate(JS); await pg.wait_for_timeout(500)
        ev = pg.evaluate; act = lambda a: ev("a=>T.I().act(a)", a)
        async def upto(js, ms=6000):
            try: await pg.wait_for_function(js, timeout=ms); return True
            except Exception: return False
        async def quiet(): await pg.wait_for_timeout(700)
        await pg.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true})")
        base = {"form": "M", "inPos": [20, 60], "model": "black84", "size": {"M": 1.2}, "scroll": "off"}
        # the pictures missing: the flat deck stays, and it says so
        await boot(PACK + '.none', dict(base, d3=True))
        check('pictures missing: the usual deck opens instead', await ev("!T.st().look.d3 && !__retro.settings.d3 && LOG.some(l=>/3D pictures are missing/.test(l))"))
        await boot(PACK, base)
        check('off by default, and nothing is loaded', await ev("!T.st().look.d3 && !window.__RETRO_3D"))
        await act('drawer'); await act('tab:3d'); await pg.wait_for_timeout(500)
        check('the drawer has a 3D tab', await ev("!!document.querySelector('[data-act=\"opt:d3:on\"]')"))
        await pg.click('[data-act="opt:d3:on"]'); ok = await upto("T.st().look.d3"); check('the switch turns it on', ok); await quiet()
        check('one row for each lamp', await ev("document.querySelectorAll('.rp-g').length") == 7); await quiet()
        check('the front is whole: no clear pixel', (await ev("T.sum('base')"))['clear'] == 0)
        # every lamp changes the picture, and comes back exactly
        s0 = await ev("T.sum('base')"); d0 = await ev("T.sum('door')")
        for k, v, back in (('light', 'bright', 'normal'), ('light', 'dim', 'normal'), ('from', 'R', 'L'), ('from', 'C', 'L'), ('refl', 'off', 'medium'), ('refl', 'strong', 'medium'), ('warm', 'warm', 'neutral'), ('warm', 'cool', 'neutral'), ('bay', 'off', 'on')):
            await pg.click(f'[data-act="lamp:{k}:{v}"]'); await quiet(); s, d = await ev("T.sum('base')"), await ev("T.sum('door')"); await pg.click(f'[data-act="lamp:{k}:{back}"]'); await quiet(); s1 = await ev("T.sum('base')")
            good = s['h'] != s0['h'] and s1['h'] == s0['h'] if k != 'bay' else d['r'] < d0['r'] - 2
            if v == 'bright': good = good and s['g'] > s0['g'] + 5
            if v == 'dim': good = good and s['g'] < s0['g'] - 5
            if v == 'warm': good = good and s['r'] / s['b'] > s0['r'] / s0['b'] * 1.03
            if v == 'cool': good = good and s['r'] / s['b'] < s0['r'] / s0['b'] * .97
            check(f'lamp {k}: {v}', good, [round(s['r'], 1), round(s0['r'], 1)])
        await pg.click('[data-act="lamp:glow:strong"]'); await quiet(); check('glow is kept', await ev("JSON.parse(localStorage.retroplayer).lamp.glow") == 'strong'); await pg.click('[data-act="lamp:glow:normal"]')
        await act('drawer'); await pg.wait_for_timeout(500)
        # playing: the key stays in, its lamp lights, the hubs turn, the picture of the front is left alone
        c0 = await ev("T.sum('cell_key_play')"); w = (await ev("T.I().where('key:play')"))[:2]; await pg.mouse.move(*w); await pg.mouse.down(); await pg.wait_for_timeout(200); c1 = await ev("T.sum('cell_key_play')"); await pg.mouse.up(); await pg.wait_for_timeout(900)
        c2 = await ev("T.sum('cell_key_play')"); check('PLAY goes in under the finger', c1['h'] != c0['h']); check('and stays in with its lamp lit', c2['g'] > c1['g'] + 1 and await ev("!Spicetify.Player.data.isPaused"), [round(c1['g'], 1), round(c2['g'], 1)])
        h = [(await ev("T.sum('reelLHub').h"), await pg.wait_for_timeout(120))[0] for _ in range(6)]; check('the hubs turn', len(set(h)) >= 5, len(set(h)))
        deg = await ev("""async()=>{const a=T.st().parts.reelLHub,g=()=>{const e=a.anim;return -360*e.effect.getComputedTiming().progress};const r=[];let l=g();for(let i=0;i<20;i++){await new Promise(q=>setTimeout(q,40));let n=g(),d=n-l;if(d>180)d-=360;r.push(d);l=n}return r}"""); check('and all one way, as the tape runs', all(d <= 0 for d in deg) and sum(deg) < -5, round(sum(deg)))
        cost = await ev("""async()=>{const D=RP3D.hub;let t=0,n=0;RP3D.hub=(...a)=>{const s=performance.now();D(...a);t+=performance.now()-s;n++};await new Promise(r=>setTimeout(r,3000));RP3D.hub=D;return [t/30,n]}"""); check('turning them costs under 6 % of one core', cost[0] < 6, [round(cost[0], 2), cost[1]])
        w = (await ev("T.I().where('key:pause')"))[:2]; await pg.mouse.click(*w); await pg.wait_for_timeout(900); c3 = await ev("T.sum('cell_key_play')"); check('PAUSE frees PLAY', c3['h'] == c0['h'])
        h = [(await ev("T.sum('reelLHub').h"), await pg.wait_for_timeout(120))[0] for _ in range(4)]; check('and the hubs stand still', len(set(h)) == 1)
        # the door
        hb = await ev("T.sum('reelLHub')"); await act('key:eject'); await pg.wait_for_timeout(1500)
        check('EJECT: the door tilts out with the tape, the heads and spindles stay', await ev("/rotateX/.test(T.st().parts.door.wrap.style.transform)&&/rotateX/.test(T.st().parts.reelLHub.wrap.style.transform)&&T.st().parts.heads.wrap.style.opacity==='0'") and (await ev("T.sum('reelLHub')"))['g'] < hb['g'])
        await act('key:eject'); await pg.wait_for_timeout(900); check('and closes again', await ev("!T.st().parts.door.wrap.style.transform && T.st().parts.heads.wrap.style.opacity!=='0'"))
        # every tape and colour
        seen = set()
        for i in range(12): await act('opt:tapepick:1'); await quiet(); seen.add(await ev("T.sum('door').h"))
        check('all twelve tapes have their own picture', len(seen) == 12, len(seen))
        cs = []
        for i in range(4): await act(f'cw:{i}'); await upto(f"T.st().look.cw==={i}"); await quiet(); cs.append(await ev("T.sum('base')"))
        check('four colours', cs[1]['g'] > 1.7 * cs[0]['g'] and cs[2]['r'] > 1.6 * cs[2]['g'] and cs[3]['g'] > 1.3 * cs[3]['r'], [[round(c[k]) for k in 'rgb'] for c in cs]); await act('cw:0'); await quiet()
        # the lettering on the metal, against the metal beside it, under every lamp (WCAG contrast; 4.5 as it comes, 3 when set to an extreme)
        CON = """()=>{const s=T.st(),q=s.sc*s.dpr,x=s.parts.base.el.getContext('2d'),L=(v)=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4},o={};
          for(const [n,r] of Object.entries({'TC-K84':[95,17,31,9],'LOGIC CONTROL':[140,18,59,8],'OPEN / CLOSE':[92,219,48,8],VOLUME:[496,144,27,8]})){const d=x.getImageData(...r.map(v=>Math.round(v*q))).data,l=[];for(let i=0;i<d.length;i+=4)l.push(.2126*L(d[i])+.7152*L(d[i+1])+.0722*L(d[i+2]));l.sort((a,b)=>a-b);const N=l.length,m=l[N>>1],hi=l[N*.97|0],lo=l[N*.03|0],c=Math.max((hi+.05)/(m+.05),(m+.05)/(lo+.05));o[n]=+c.toFixed(1)}return o}"""
        for i, nm in enumerate(('graphite', 'silver', 'wine', 'pine')):
            await act(f'cw:{i}'); await upto(f"T.st().look.cw==={i}"); await quiet(); lows = []
            for kv in ('', 'light:bright', 'light:dim', 'refl:strong', 'from:C', 'from:R', 'warm:warm'):
                if kv: await act('lamp:' + kv); await pg.wait_for_timeout(450)
                c = await ev(CON); lows += [f'{kv or "normal"} {n} {v}' for n, v in c.items() if v < (3 if kv else 4.5)]
                if kv: await act({'light': 'lamp:light:normal', 'refl': 'lamp:refl:medium', 'from': 'lamp:from:L', 'warm': 'lamp:warm:neutral'}[kv.split(':')[0]])
                if not kv: c0 = c
            check(f'lettering is legible: {nm}', not lows, lows or c0)
        await act('cw:0'); await quiet()
        for z in (.8, 1.5, 2):
            await ev("z=>__retro.setLook({size:z})", z); await quiet(); r = await ev("""()=>{const s=T.st(),q=s.sc*s.dpr,b=s.parts.base.el,h=s.parts.reelLHub,d=s.d3door.hubs[0];return [b.width===Math.round(560*q)&&b.height===Math.round(250*q),Math.abs(parseFloat(h.wrap.style.left)*s.dpr-Math.round(parseFloat(h.wrap.style.left)*s.dpr))<.01]}"""); check(f'size {z}: drawn at the exact size, hubs on whole pixels', all(r), r)
        # the other players and forms do not have it, and it is still on when one comes back
        await act('model:silver'); await upto("T.st().look.model==='silver'"); await quiet(); a = await ev("!T.st().look.d3 && !document.querySelector('[data-act=\"tab:3d\"]')"); await act('form:S'); await quiet(); await act('model:black84'); await quiet(); c = await ev("!T.st().look.d3"); await act('form:M'); ok = await upto("T.st().look.d3&&T.st().look.form==='M'"); check('only Vectonic\'s deck has it, and it comes back on', a and c and ok, [a, c, ok])
        await ev("__retro._internals.act('opt:d3:off')"); check('and off again', await upto("!T.st().look.d3"))
        e = await ev("__retro.errors.slice()"); check('no errors', not errs and not [x for x in e if 'not found' not in x], (errs + e)[:4]); await b.close()
    print(f'\n{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
asyncio.run(main())
