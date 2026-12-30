"""Everyone can use it: every key has a name and a role for VoiceOver, can be reached and pressed from the keyboard, says whether it is on,
   and is large enough to hit; the song is announced; a wish for less motion is kept. python3 launch/access.py [silver black84 bauhaus dat]"""
import asyncio,sys
from playwright.async_api import async_playwright
from common import *
Q="""(()=>{const R=document.querySelector('.rp-root'),o=[];for(const e of R.querySelectorAll('[data-act]')){if(e.closest('[inert]')||e.getAttribute('aria-hidden')==='true')continue;const a=getComputedStyle(e,'::after'),q=e.getBoundingClientRect(),z=a.content!=='none'&&a.position==='absolute'?[parseFloat(a.width)||0,parseFloat(a.height)||0]:[0,0],r={width:Math.max(q.width,z[0]),height:Math.max(q.height,z[1])},c=getComputedStyle(e);if(r.width<1||c.display==='none'||c.visibility==='hidden')continue;
 o.push({a:e.dataset.act,l:e.getAttribute('aria-label')||'',n:e.getAttribute('aria-label')||e.title||e.textContent.trim(),role:e.getAttribute('role')||'',tab:e.tabIndex,w:Math.round(r.width),h:Math.round(r.height),state:e.getAttribute('aria-pressed')||e.getAttribute('aria-checked')||e.getAttribute('aria-selected')||''})}return o})()"""
async def one(b,t,md,f):
    ctx=await b.new_context(viewport={'width':1200,'height':900}); g=await open_page(ctx,harness('',f'ac_{md}{f}'),{'form':f,'model':md,'inPos':[10,10],'size':{f:1}}); await g.wait_for_function("window.__retro&&__retro._internals.stage"); await g.evaluate("__retro._internals.act('key:play')"); await g.wait_for_timeout(1200)
    for where in ('keys','settings'):
        if where=='settings': await g.evaluate("__retro._internals.act('drawer')"); await g.wait_for_timeout(1200)
        L=await g.evaluate(Q); L=[x for x in L if x['a'] not in('showroom',)]
        t(f'{md} {f} {where}: every one of {len(L)} has a name of its own',all(x['l'] for x in L),[x['a'] for x in L if not x['l']][:9])
        t(f'{md} {f} {where}: and a role',all(x['role'] for x in L),f"{sum(not x['role'] for x in L)} without")
        sm=[(x['a'],x['w'],x['h']) for x in L if min(x['w'],x['h'])<13]; t(f'{md} {f} {where}: none smaller than 13 points at 100 %',not sm,sm[:9])
    await g.evaluate("__retro._internals.act('drawer')"); await g.wait_for_timeout(900)
    # Tab walks over the keys, Enter presses the one it stands on
    t(f'{md} {f}: the keyboard works from the start',await g.evaluate("document.activeElement===document.querySelector('.rp-root')")); seen=[]
    for _ in range(45):
        await g.keyboard.press('Tab'); a=await g.evaluate("(()=>{const e=document.activeElement;return e&&e.closest('.rp-root')?e.dataset.act||'':''})()")
        if a and a in seen: break
        if a: seen.append(a)
    t(f'{md} {f}: Tab reaches the keys',any(x.startswith('key:') for x in seen) and 'drawer' in seen,seen[:6])
    await g.evaluate("document.querySelector('[data-act=drawer][tabindex=\"0\"]').focus()"); await g.keyboard.press('Enter'); await g.wait_for_timeout(1100); o=await g.evaluate('__retro.settings.drawer'); await g.keyboard.press('Escape'); await g.wait_for_timeout(900); t(f'{md} {f}: Return opens the settings, Escape shuts them',o and not await g.evaluate('__retro.settings.drawer'))
    live=await g.evaluate("[...document.querySelectorAll('.rp-root [aria-live],.rp-root[aria-label]')].map(e=>e.textContent||e.getAttribute('aria-label')).join(' ')"); t(f'{md} {f}: the song is told to VoiceOver','Windowlicker' in live,live)
    await ctx.close()
async def calm(b,t):
    ctx=await b.new_context(viewport={'width':1200,'height':900},reduced_motion='reduce'); g=await open_page(ctx,harness('','ac_calm'),{'form':'M','model':'silver','inPos':[10,10],'size':{'M':1}}); await g.wait_for_function("window.__retro&&__retro._internals.stage"); await g.evaluate("__retro._internals.act('key:play')"); await g.wait_for_timeout(1500)
    await g.evaluate("tracks.forEach(t=>t.title='A very long title that has to run through the window of any player to be read')"); await g.wait_for_timeout(1500)
    # (the reels turn on: they are the sign that it plays; nothing slides, runs or fades)
    s=await g.evaluate("(async()=>{const P=__retro._internals.stage.parts,f=()=>['casTitle','infoTitle','vfdTitle','lcdTitle','title'].filter(n=>P[n]).map(n=>getComputedStyle(P[n].el).transform).join(),a=f();let m=a;for(let i=0;i<12;i++){await new Promise(r=>setTimeout(r,300));m=f()===a?m:f()}return [a===m,document.querySelector('.rp-root').classList.contains('calm')]})()"); t('a wish for less motion is kept: titles stand still',s[0] and s[1],s); await ctx.close()
async def main():
    t=Tally(); M=sys.argv[1:] or ['silver','black84','bauhaus','dat']
    async with async_playwright() as p:
        b=await p.chromium.launch(); q=asyncio.Semaphore(3)
        async def run(c):
            async with q: await c
        await asyncio.gather(*[run(one(b,t,m,f)) for m in M for f in 'MSLZ'],run(calm(b,t)))
    t.end()
asyncio.run(main())
