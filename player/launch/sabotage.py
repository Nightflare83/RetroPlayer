"""Do the checks notice? Fifty things are broken on purpose, one at a time, in a copy, and the checks are run until one of them says so.
   A break that nobody notices is a hole in the checks. python3 launch/sabotage.py [2/3] [only words from the name]   python3 launch/sabotage.py list"""
import os,re,shutil,subprocess,sys,time
P=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T=os.environ.get('SAB_TMP') or '/tmp/rp-sabotage'
E,R,S,A='engine.js','runtime.js','studio.js','../app/shim.js'
Q=['launch/basics.py','behave.py keys','behave.py meters','behave.py faults','audit.py feat','collection_test.py 1','collection_test.py 2','collection_test.py 3','collection_test.py 4','collection_test.py 5','behave.py audit','behave.py launch','behave.py titles','behave.py tune','audit.py new','audit.py deck']      # (the quick ones first)
B=[# keys and what they do
 ('Pause does not pause',R,"pause: () => attempt(() => (SP().Player.pause(), 1)","pause: () => attempt(() => 1"),
 ('Next goes back',R,"next: () => attempt(() => (SP().Player.next(), 1)","next: () => attempt(() => (SP().Player.back(), 1)"),
 ('Stop leaves the song where it is',R,"stopMusic(); sp.seek(1); opt.posMs","stopMusic(); opt.posMs"),
 ('Eject opens on a running tape',R,"const was = view('playing') && S.form === 'M';","const was = false;"),
 ('Like takes away',R,"timeout(b ? L.add({ uris: [uri] }) : L.remove({ uris: [uri] }), 4000)","timeout(L.remove({ uris: [uri] }), 4000)"),
 ('Repeat jumps to the wrong place',R,"setRepeat: (n) => attempt(() => (SP().Player.setRepeat(n), 1)","setRepeat: (n) => attempt(() => (SP().Player.setRepeat(n ? 3 - n : 0), 1)"),
 ('Smart shuffle is only shuffle',R,"if (n === 2) return attempt(() => (P.setSmartShuffle(true), 1), () => (SP().Player.setSmartShuffle(true), 1));",""),
 ('A locked key works all the same',R,"if (live.locked.includes(n)) return;",""),
 ('The volume knob turns the wrong way',R,"setVolume: (v) => attempt(() => (SP().Player.setVolume(v), 1)","setVolume: (v) => attempt(() => (SP().Player.setVolume(1 - v), 1)"),
 ('Space does nothing',R,"if (e.key === ' ') { e.preventDefault(); keyAct('playpause'); }","if (e.key === ' ') { e.preventDefault(); }"),
 ('Arrow keys are swapped',R,"else if (e.key === 'ArrowRight') keyAct('ff');","else if (e.key === 'ArrowRight') keyAct('rew');"),
 ('Cmd+C changes the colour',R,"if (e.metaKey || e.ctrlKey || e.altKey ||","if (e.altKey ||"),
 # reading Spotify
 ('The clock does not run between two readings',R,"p += Math.max(0, Date.now() - s.timestamp) * (s.speed || 1);",""),
 ('The older of two states is believed',R,"if (t > bt) { best = c; bt = t; }","if (!best || t < bt) { best = c; bt = t; }"),
 ('The artist is missing',R,"filter(Boolean).join(', ') || m.artist_name ||","filter(Boolean).slice(0, 0).join(', ') ||"),
 ('A stopped deck says PAUSE',R,"if (!st.playing && (st.posS < .8 || !t.title) && !ui.wind && !ui.seek) st.posS = 0;",""),
 ('Repeat is read wrongly',R,"if (s && typeof s.repeat === 'number') return s.repeat;","if (s && typeof s.repeat === 'number') return 0;"),
 # moving parts
 ('The reels never run fuller',E,"return [Math.sqrt(a + (1 - prog) * (b - a)), Math.sqrt(a + prog * (b - a))];","return [Math.sqrt(a + .5 * (b - a)), Math.sqrt(a + .5 * (b - a))];"),
 ('The reels stand still',R,"p.el.style.transform = `rotate(${a}deg)`;","p.el.style.transform = `rotate(0deg)`;"),
 ('Needles swing by decibels, not volts',E,"Math.pow(10, (Math.min(db, 4) - 3) / 20)","clamp01((db + 39) / 43)"),
 ('The needles rest too far right',E,"VU_SWING * (f - .5)","VU_SWING * (f - .4)"),
 ('Calm motion is ignored',R,"const calm = () => RM || S.motion === 'calm';","const calm = () => false;"),
 ('Creeping parts glide all song long',R,"if (by < .34) return;\n      p.crept = [creep[0], sc]; jump = by > 1.5;","p.crept = [creep[0], sc]; jump = true;"),
 ('Titles stop scrolling',R,"if (x !== p.shown) { p.shown = x; p.el.style.transform = `translateX(${x}px)`; }",""),
 ('The dial dot stands still',R,"d.at = at; d.t = now; d.el.style.transform = `translateX(${(at * w * stage.sc).toFixed(2)}px)`;","d.at = at; d.t = now;"),
 ('Everything is drawn 60 times a second',R,"if (!(ts - shown < 28)) {","if (!(ts - shown < 2)) {",'behave.py audit'),
 ('The still pictures are never merged',R,"if (!visible) return; if (st.busy || ui.down || performance.now() - VIS.powerOn < 1500) return floorSoon(st);","return;",'behave.py audit'),
 # drawing
 ('A long recording loses its hours',E,"((st.durS || 0) >= 6000 ? 5 : 4)","4"),
 ('The line of the song runs too fast',E,"at = Math.round((n - 2) * (prog || 0))","at = Math.round((n - 2) * Math.min(1, (prog || 0) * 1.3))"),
 ('REMAIN lights when it is off',E,"add('lampLeft', 'part', cnt[0], cnt[1] + 60, 12, 12, lamp(P, L, !!st.counterLeft));","add('lampLeft', 'part', cnt[0], cnt[1] + 60, 12, 12, lamp(P, L, !st.counterLeft));"),
 ('SHUFFLE lights when it is off',E,"['SHUFFLE', 'switch:shuffle', !!st.shuffle]","['SHUFFLE', 'switch:shuffle', !st.shuffle]"),
 ('Keys do not sink',E,"const TRAVEL = { silver: 2.2, black84: 1.1, bauhaus: .9, dat: 1.3 };","const TRAVEL = { silver: 0, black84: 0, bauhaus: 0, dat: 0 };"),
 ('The tonearm head stands straight',E,"const ARM_HEAD = [20, 2.74];","const ARM_HEAD = [0, 0];"),
 ('The pinch roller is too large',E,"const PINCH = { x: 64.2, y: 61.55, r: 3.7,","const PINCH = { x: 64.2, y: 61.55, r: 6.7,"),
 ('A title is not made safe before it is drawn',E,"const esc = (","const esc = (s) => String(s), escWas = ("),
 ('An empty deck shows nothing at all',E,"['Nothing playing', 'Play a song']","['', '']"),
 # settings, size, sound
 ('Settings are forgotten',R,"localStorage.setItem(","(() => {})("),
 ('Feet stand under the small player',R,"&& (S.form === 'M' || S.form === 'L'));","&& S.form !== 'Z');"),
 ('Sounds cannot be switched off',R,"if (!S.sound","if (false && !S.sound"),
 # 3D
 ('The strip lamp does not reach the 3D metal',S,"strip: s.map((v) => v * st * .8)","strip: s.map((v) => 0)",'test3d.py silver:4'),
 ('The 3D picture is a third too dark',S,"const film = (x) => FILM[","const film = (x) => FILM[(x *= .6, 0) || ",'match.py silver'),
 ('No tinted parts in 3D',S,"const Z = dk.zones.filter(([t]) => F[t])","const Z = dk.zones.filter(([t]) => false)",'match.py bauhaus'),
 # the app's link
 ('The app may ask Spotify for anything',R,"if (!linkAllowed(m.p,","if (false && !linkAllowed(m.p,",'behave.py launch'),
 ('A heart may be put on a playlist through the app',R,"spotify:(track|episode|chapter|show|local):[","spotify:(track|playlist|episode|chapter|show|local):[",'behave.py launch'),
 ('VoiceOver hears no names',R,"put(e, 'aria-label', k === 'switch'","put(e, 'data-label', k === 'switch'",'launch/access.py silver'),
 ('Tab does not reach the keys',R,"put(e, 'tabindex', 0);","put(e, 'tabindex', -1);",'launch/access.py silver'),
 ('Any web page may join the app','../app/main.js',"if (!spotifyOrigin(origin) || ","if (",'APP'),
 ('The app window cannot be moved',A,"window.moveTo = (x, y) => { const b = A.move(x, y); if (b) Object.assign(B, b); };","window.moveTo = () => {};",'APP'),
]
def broken(b,src):
    n,f,old,new=b[:4]; t=open(os.path.join(src,f)).read(); return t.count(old)
def main():
    a=sys.argv[1:]; part=next((x for x in a if re.fullmatch(r'\d/\d',x)),None); words=[x for x in a if x not in(part,'list')]; L=[b for b in B if not words or any(w in b[0] for w in words)]
    if part: i,n=map(int,part.split('/')); L=L[i-1::n]
    if 'list' in a:
        for b in B: c=broken(b,P); print('  ok ' if c else 'GONE ',c,b[0])
        sys.exit(any(not broken(b,P) for b in B))
    d=os.path.join(T,(part or 'all').replace('/','of')); shutil.rmtree(d,ignore_errors=True); os.makedirs(d); held=0
    for x in('player','app','kit','dist'): shutil.copytree(os.path.join(P,'..',x),os.path.join(d,x),symlinks=True)
    shutil.copy(os.path.join(P,'..','CLAUDE.md'),d); w=os.path.join(d,'player')
    if subprocess.run(['python3','launch/basics.py'],cwd=w,capture_output=True).returncode: sys.exit('the unbroken copy already fails launch/basics.py: nothing can be told')
    for b in L:
        n,f,old,new=b[:4]; p=os.path.join(w,f); keep=open(p).read()
        if old not in keep: print('GONE  ',n,'(the line it breaks has changed: adapt sabotage.py)',flush=True); continue
        open(p,'w').write(keep.replace(old,new,1)); subprocess.run(['python3','build.py'],cwd=w,capture_output=True); t0=time.time(); by=None
        for q in list(b[4:])+Q:
            try: r=subprocess.run(['xvfb-run','-a','-s','-screen 0 1920x1080x24','node','tools/app_test.js'] if q=='APP' else ['python3',*q.split()],cwd=w,capture_output=True,text=True,timeout=400)
            except subprocess.TimeoutExpired: by=q+' (never ends)'; break
            if r.returncode: by=q+': '+next((l.strip()[:110] for l in (r.stdout+r.stderr).splitlines() if re.match(r'\s*(FAIL|!!|x |[A-Za-z]*Error)',l)),'exit %d'%r.returncode); break
        held+=bool(by); print(('  seen  ' if by else 'UNSEEN  ')+n+(f'  <- {by}' if by else ''),f'({time.time()-t0:.0f} s)',flush=True); open(p,'w').write(keep)
    print(f'{held} of {len(L)} noticed'); sys.exit(held<len(L))
main()
