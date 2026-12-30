"""Shared by the launch audits: a stand-in Spotify that can be broken on purpose, or fed any kind of music."""
import json,os,zlib
H=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT=os.environ.get('OUT') or '/tmp/rp-launch-%08x'%zlib.crc32(H.encode()); os.makedirs(OUT,exist_ok=True)
def harness(patch='',name='h'):
    """the harness with a script of our own between the stand-in Spotify and the player"""
    t=open(H+'/player/harness.html').read(); a='<script src="../dist/retroplayer.js"></script>'; assert a in t
    p=f'{OUT}/{name}.html'; open(p,'w').write(t.replace(a,f'<script>{patch}</script>\n<script src="file://{H}/dist/retroplayer.js"></script>')); return 'file://'+p
INIT="Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true});window.__rp3dAnywhere=1;window.__rp3dSrc='file://"+H+"/dist/3d/';window.__un=[];addEventListener('unhandledrejection',e=>__un.push('unhandled: '+(e.reason&&e.reason.message||e.reason)));addEventListener('error',e=>__un.push('uncaught: '+e.message))"
async def open_page(ctx,url,settings,click=True):
    g=await ctx.new_page(); await g.add_init_script(INIT+';try{localStorage.setItem("retroplayer",'+json.dumps(json.dumps(settings))+')}catch(e){}'); await g.goto(url)
    if click:
        await g.wait_for_timeout(500); await g.click('#fakeapp')
    return g
class Tally:
    def __init__(s): s.n=0; s.bad=0
    def __call__(s,what,ok,more=''):
        s.n+=1; s.bad+=not ok; print(('  ok  ' if ok else 'FAIL  ')+what+('' if ok else '  '+str(more)[:500]),flush=True); return ok
    def end(s):
        print(f'{s.n-s.bad} of {s.n} pass',flush=True); raise SystemExit(1 if s.bad else 0)
