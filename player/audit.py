"""Audit of Retro Player in a copy of Spotify that fails the way Spotify 1.3.13 +
Spicetify 2.46.7 does. Inside-Spotify mode tests every control; floating mode tests the
window (drag, snap, resizing without gaps); the last part measures CPU and memory."""
import asyncio, json, sys
from playwright.async_api import async_playwright
import os
HERE = os.path.dirname(os.path.abspath(__file__))

BASE = "file://" + HERE + "/harness.html"
results = []


def rep(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""), flush=True)


class P:
    def __init__(self, pg):
        self.pg = pg

    async def ev(self, js):
        return await self.pg.evaluate(js)

    async def where(self, act):
        return await self.ev(f"__retro._internals.where({json.dumps(act)})")

    async def click(self, act, wait=250, dx=0):
        w = await self.where(act)
        assert w, "no element for " + act
        await self.pg.mouse.click(w[0] + dx, w[1])
        await self.pg.wait_for_timeout(wait)

    async def hold(self, act, ms):
        w = await self.where(act)
        await self.pg.mouse.move(w[0], w[1]); await self.pg.mouse.down()
        await self.pg.wait_for_timeout(ms)
        await self.pg.mouse.up(); await self.pg.wait_for_timeout(300)

    async def drag(self, act, dx, dy, steps=10, pause=16, at=None):
        w = at or await self.where(act)
        await self.pg.mouse.move(w[0], w[1]); await self.pg.mouse.down()
        for i in range(1, steps + 1):
            await self.pg.mouse.move(w[0] + dx * i / steps, w[1] + dy * i / steps)
            await self.pg.wait_for_timeout(pause)
        await self.pg.mouse.up(); await self.pg.wait_for_timeout(300)

    async def log(self):
        return await self.ev("LOG.slice()")


async def open_inside(b, settings, q=""):
    ctx = await b.new_context(viewport={"width": 1400, "height": 860}, device_scale_factor=2)
    pg = await ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.add_init_script("Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true})")
    await pg.goto(BASE + q); await pg.wait_for_timeout(600)
    await pg.evaluate(f"localStorage.setItem('retroplayer', JSON.stringify({json.dumps(settings)}))")
    await pg.reload(); await pg.wait_for_timeout(700)
    return ctx, pg, errs


async def inside_deck(b):
    ctx, pg, errs = await open_inside(b, {"form": "M", "inPos": [40, 80], "size": {"S": 1.2, "M": 1.4, "L": 1}})
    p = P(pg)
    rep("Starts closed, does nothing until the icon is clicked", not await p.ev("__retro.isOpen()") and await p.ev("!document.querySelector('.rp-root')"))
    await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')", timeout=15000); await pg.wait_for_timeout(400)
    rep("Icon opens the player", await p.ev("__retro.isOpen()"))
    rep("Opens as the Cassette Deck", await p.ev("document.querySelector('.rp-root').dataset.form") == "M")
    await p.click("key:play", 500)
    rep("PLAY plays", await p.ev("Spicetify.Player._t.isPlaying()"))
    rep("PLAY key stays latched while playing", await p.ev("__retro._internals.stage.parts.key_play.svg.includes('translate(0 2.2)')"))
    await pg.wait_for_timeout(1500)
    rot = await p.ev("__retro._internals.stage.parts.reelLHub.anim.playState")
    rep("Reels turn while playing", rot == "running", rot)
    rates = await p.ev("[__retro._internals.stage.parts.reelLHub.rate, __retro._internals.stage.parts.reelRHub.rate]")
    rep("The full reel turns slower than the empty one", abs(rates[0]) < abs(rates[1]), str([round(r, 3) for r in rates]))
    n = await p.ev("__retro._internals.stage.parts.needle0.el.style.transform")
    rep("Meter needles move", "rotate" in n, n)
    await p.click("key:pause", 500)
    rep("PAUSE pauses", not await p.ev("Spicetify.Player._t.isPlaying()"))
    await pg.wait_for_timeout(400)
    rep("Reels stop when paused", await p.ev("__retro._internals.stage.parts.reelLHub.anim.playState") == "paused")
    await p.click("key:pause", 500)
    rep("PAUSE again resumes", await p.ev("Spicetify.Player._t.isPlaying()"))
    await p.click("key:ff", 500)
    rep("Tap fast-forward: next song", "Teardrop" in (await p.ev("Spicetify.Player.data.item.name")))
    await p.click("key:rew", 500)
    rep("Tap rewind: previous (Spotify's own rule)", any(l == "back" for l in await p.log()))
    await p.ev("Spicetify.Player.seek(20000)"); await pg.wait_for_timeout(300)
    await p.hold("key:ff", 1500)
    pos = await p.ev("Spicetify.Player.data.positionAsOfTimestamp")
    rep("Hold fast-forward winds through the song (one seek on release)", pos > 30000 and sum(1 for l in await p.log() if l.startswith("seek")) == 2, f"{pos/1000:.1f}s")
    await p.click("key:stop", 600)
    st = await p.ev("[Spicetify.Player._t.isPlaying(), Spicetify.Player.data.positionAsOfTimestamp]")
    rep("STOP pauses and returns to the start", st[0] is False and st[1] < 1500, str(st))
    liked0 = await p.ev("Spicetify.Player.data.item.uri")
    await p.click("key:heart", 600)
    rep("Heart likes the song in Spotify", any(l.startswith("like ") for l in await p.log()))
    rep("Heart glows when liked", await p.ev("__retro._internals.stage.parts.key_heart.svg.includes('M12 20.3 10.6 19C5.4') && !__retro._internals.stage.parts.key_heart.svg.includes('heartO')"))
    await p.click("key:heart", 600)
    rep("Heart again un-likes", any(l.startswith("unlike ") for l in await p.log()))
    await p.click("counter", 300)
    rep("Counter click: time left (lamp lit)", await p.ev("__retro.settings.counterLeft") and "#fff" in await p.ev("__retro._internals.stage.parts.lampLeft.svg"))
    await p.click("counter", 300)
    await p.click("switch:shuffle:1", 400)
    rep("Shuffle button ON", await p.ev("Spicetify.Player.data.shuffle") and not await p.ev("Spicetify.Player.data.smartShuffle"))
    rep("...it stays down and the other buttons come up", (await p.ev("__retro._internals.stage.parts.latch_shuffle.svg")).count("translate(0 2.2)") == 1)
    await p.click("switch:shuffle:2", 2000)
    rep("Shuffle button SMART", await p.ev("Spicetify.Player.data.smartShuffle"))
    await p.click("switch:shuffle:0", 500)
    rep("Shuffle button OFF", not await p.ev("Spicetify.Player.data.shuffle"))
    await p.click("switch:repeat:2", 400)
    rep("Repeat button ONE", await p.ev("Spicetify.Player.data.repeat") == 2)
    await p.click("switch:repeat:1", 400)
    rep("Repeat button ALL", await p.ev("Spicetify.Player.data.repeat") == 1)
    v0 = await p.ev("Spicetify.Player.getVolume()")
    await p.drag("knob:vol", 0, -60)
    v1 = await p.ev("Spicetify.Player.getVolume()")
    rep("Volume knob: drag up turns it up", v1 > v0 + 0.2, f"{v0:.2f} -> {v1:.2f}")
    await pg.wait_for_timeout(800)
    a1 = await p.ev("__retro._internals.stage.parts.knobPointer.el.style.transform")
    await pg.wait_for_timeout(800)
    a2 = await p.ev("__retro._internals.stage.parts.knobPointer.el.style.transform")
    rep("Volume knob stays where it was let go", a1 == a2, a1)
    w = await p.where("knob:vol")
    await pg.mouse.move(w[0], w[1]); await pg.mouse.wheel(0, 200); await pg.wait_for_timeout(300)
    rep("Scroll on the knob turns it down", await p.ev("Spicetify.Player.getVolume()") < v1)
    # drums
    await p.ev("Spicetify.Player.seek(59000); Spicetify.Player.play()"); await pg.wait_for_timeout(2600)
    tr = await p.ev("[0,1,2,3].map(i=>__retro._internals.stage.parts['drum'+i].el.style.transform)")
    rep("Counter drums roll to the right digits", tr[1] != "" and "translateY" in tr[3], str(tr))
    # ads lock the skip keys
    await p.ev("__setAd(true)"); await pg.wait_for_timeout(600)
    rep("During an ad the skip keys lock", await p.ev("__retro._internals.live.locked.includes('ff')") and 'opacity="0.3"' in await p.ev("__retro._internals.stage.parts.key_ff.svg"))
    n0 = sum(1 for l in await p.log() if l.startswith("next"))
    await p.click("key:ff", 400)
    rep("A locked key does nothing", sum(1 for l in await p.log() if l.startswith("next")) == n0)
    await p.ev("__setAd(false)"); await pg.wait_for_timeout(400)
    # drawer and looks
    await p.click("drawer", 500)
    rep("Settings drawer opens below the player", await p.ev("document.querySelector('.rp-root').classList.contains('drawer-in')"))
    rect = await p.ev("(()=>{const r=document.querySelector('.rp-root');return [r.offsetWidth,r.offsetHeight]})()")
    for m in ["black84", "bauhaus", "dat", "silver"]:
        await p.click("model:" + m, 1100)
    rep("Every player can be chosen", await p.ev("__retro.settings.model") == "silver" and not [e for e in errs])
    await p.click("model:black84", 1100)
    rep("Each player brings its own light", (lambda c: c[1] > c[0] + 60 and c[1] >= c[2])([int(float(v)) for v in (await p.ev("getComputedStyle(document.querySelector('.rp-root')).getPropertyValue('--lit')")).strip()[4:-1].split(",")]))
    await p.click("model:silver", 1100)
    rep("Drawer stays open while choosing", await p.ev("document.querySelector('.rp-root').classList.contains('drawer-in')"))
    await p.click("size:+", 900)
    rep("Size + makes it larger", await p.ev("__retro.settings.size.M") == 1.5)
    await p.click("size:-", 900)
    rep("Size − makes it smaller", await p.ev("__retro.settings.size.M") == 1.4)
    await p.click("drawer", 600)
    rep("Drawer closes", not await p.ev("document.querySelector('.rp-root').classList.contains('drawer-in')"))
    await p.click("form:S", 900)
    rep("S switches to the Pocket", await p.ev("document.querySelector('.rp-root').dataset.form") == "S")
    await p.click("form:L", 1200)
    rep("L switches to the Tuner", await p.ev("document.querySelector('.rp-root').dataset.form") == "L")
    await p.click("form:M", 900)
    rep("M switches back to the Deck", await p.ev("document.querySelector('.rp-root').dataset.form") == "M")
    # drag inside Spotify
    o = await p.ev("[parseFloat(document.getElementById('retro-host').style.left), parseFloat(document.getElementById('retro-host').style.top)]")
    w = await p.part("base") if hasattr(p, "part") else None
    await p.drag(None, 120, 60, at=[o[0] + 300, o[1] + 12])
    o2 = await p.ev("[parseFloat(document.getElementById('retro-host').style.left), parseFloat(document.getElementById('retro-host').style.top)]")
    rep("Drag moves it (inside Spotify)", abs(o2[0] - o[0] - 120) < 3 and abs(o2[1] - o[1] - 60) < 3, f"{o} -> {o2}")
    await p.ev("__setAd(false)")
    await pg.click('#fakeapp'); await pg.wait_for_timeout(500)
    rep("Icon closes it", not await p.ev("__retro.isOpen()") and await p.ev("!document.querySelector('.rp-root')"))
    rep("No script errors (Deck)", not errs and not await p.ev("__retro.errors.length"), str(errs[:3]) + str(await p.ev("__retro.errors.slice(0,3)")))
    await ctx.close()


async def inside_pocket(b):
    ctx, pg, errs = await open_inside(b, {"form": "S", "inPos": [40, 80]})
    p = P(pg)
    await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')", timeout=15000); await pg.wait_for_timeout(400)
    await p.click("key:playpause", 500)
    rep("Pocket: play/pause key plays", await p.ev("Spicetify.Player._t.isPlaying()"))
    await p.click("key:playpause", 500)
    rep("Pocket: play/pause key pauses", not await p.ev("Spicetify.Player._t.isPlaying()"))
    await p.click("key:ff", 700)
    rep("Pocket: next", "Teardrop" in await p.ev("Spicetify.Player.data.item.name"))
    await pg.wait_for_timeout(600)
    an = await p.ev("(()=>{const p=__retro._internals.stage.parts.title;return p.anim?p.anim.playState:'none'})()")
    rep("Pocket: a long title scrolls", an == "running", an)
    v0 = await p.ev("Spicetify.Player.getVolume()")
    await p.drag("knob:vol", 0, -50)
    rep("Pocket: volume knob turns the volume up", await p.ev("Spicetify.Player.getVolume()") > v0 + 0.15)
    await p.click("counter", 300)
    rep("Pocket: clicking the time shows time left", "−" in await p.ev("__retro._internals.stage.parts.time.svg"))
    await p.click("key:ff", 700)
    rep("Pocket: Arabic title is written right-to-left", 'direction="rtl"' in await p.ev("__retro._internals.stage.parts.title.svg"))
    rep("Pocket: nothing runs every frame while paused", not await p.ev("__retro.diag().rafOn"))
    rep("No script errors (Pocket)", not errs and not await p.ev("__retro.errors.length"), str(errs[:3]) + str(await p.ev("__retro.errors.slice(0,3)")))
    await ctx.close()


async def inside_tuner(b, q=""):
    ctx, pg, errs = await open_inside(b, {"form": "L", "inPos": [40, 80]}, q)
    p = P(pg)
    await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')", timeout=15000); await pg.wait_for_timeout(900)
    rep("Tuner: playlists (folders opened) are the stations" + q, await p.ev("__retro._internals.stations().length") == 8)
    rep("Tuner: the needle rests on the playing playlist" + q, abs(await p.ev("__retro._internals.ST.x") - 2 * 118) < 1)
    await p.drag("dial", -240, 0, steps=12)
    await pg.wait_for_timeout(2500)
    lg = await p.log()
    played = [l for l in lg if l.startswith("playUri")]
    at = round(await p.ev("__retro._internals.ST.x") / 118)
    rep("Tuner: dragging the dial tunes and plays the station it stops on" + q, bool(played) and at != 2 and f"spotify:playlist:p{at}" in played[-1], str(played[-1:]) + f" stopped on {at}")
    x0 = round(await p.ev("__retro._internals.ST.x") / 118)
    await p.drag("knob:tune", 0, -120, steps=10); await pg.wait_for_timeout(2500)
    x = await p.ev("__retro._internals.ST.x")
    at = x0
    rep("Tuner: dragging the tuning wheel up two notches moves two stations" + q, round(x / 118) == min(7, at + 2) and abs(x / 118 - round(x / 118)) < 0.01, f"from {at} to {x/118:.2f}")
    await p.click("dial", 2400, dx=-118 * 1 * 0)
    await p.click("source:1", 1400)
    rep("Tuner: clicking ALBUMS switches to albums" + q, await p.ev("__retro.settings.source") == 1 and await p.ev("__retro._internals.stations().length") == 2)
    await p.click("source:2", 1200)
    rep("Tuner: then liked songs" + q, await p.ev("__retro.settings.source") == 2 and await p.ev("__retro._internals.stations().length") == 3)
    await p.click("source:3", 1200)
    rep("Tuner: then radio" + q, await p.ev("__retro.settings.source") == 3)
    await p.drag("dial", -120, 0, steps=8); await pg.wait_for_timeout(5000)
    if "noradio" in q:
        rep("Tuner: radio that Spotify refuses is taken off the knob", await p.ev("__retro.caps.radio") is False and await p.ev("__retro.settings.source") != 3)
    else:
        rep("Tuner: a radio station plays", any("radio1" in l or "spotify:station:" in l for l in await p.log()))
    await p.click("key:play", 400)
    rep("Tuner: keys work here too" + q, await p.ev("Spicetify.Player._t.isPlaying()"))
    rep("No script errors (Tuner" + q + ")", not errs and not await p.ev("__retro.errors.length"), str(errs[:3]) + str(await p.ev("__retro.errors.slice(0,3)")))
    await ctx.close()


async def fallbacks(b):
    ctx, pg, errs = await open_inside(b, {"form": "M", "inPos": [40, 80]}, "?nosmart&noanalysis")
    p = P(pg)
    await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')", timeout=15000); await pg.wait_for_timeout(400)
    await p.click("key:play", 1500)
    rep("Without song analysis the needles still move", await p.ev("__retro.caps.analysis") is False and "rotate" in await p.ev("__retro._internals.stage.parts.needle0.el.style.transform"))
    await p.click("switch:shuffle:2", 2200)
    rep("If smart shuffle isn't available the switch settles on ON", await p.ev("Spicetify.Player.data.shuffle") and await p.ev("__retro._internals.view('shuffle')") == 1)
    rep("No script errors (fallbacks)", not errs, str(errs[:3]))
    await ctx.close()
    ctx, pg, errs = await open_inside(b, {"form": "M", "inPos": [40, 80]}, "?empty")
    p = P(pg)
    await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')", timeout=15000); await pg.wait_for_timeout(400)
    rep("Nothing playing: the cassette says so", "No tape" in await p.ev("(__retro._internals.stage.parts.casTitle || __retro._internals.stage.parts.cassette).svg"))
    rep("Nothing playing: the heart is locked", await p.ev("__retro._internals.live.locked.includes('heart')"))
    await p.click("form:S", 900)
    rep("Nothing playing: the Pocket says so", "Nothing playing" in await p.ev("__retro._internals.stage.parts.title.svg"))
    rep("No script errors (empty)", not errs and not await p.ev("__retro.errors.length"), str(await p.ev("__retro.errors.slice(0,3)")))
    await ctx.close()


async def floating(b):
    ctx = await b.new_context(viewport={"width": 1200, "height": 760}, device_scale_factor=2)
    pg = await ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(BASE); await pg.wait_for_timeout(600)
    await pg.evaluate("localStorage.setItem('retroplayer', JSON.stringify({form:'M', size:{S:1.2,M:1.2,L:1}}))")
    await pg.reload(); await pg.wait_for_timeout(700)
    ev = pg.evaluate
    await pg.click('#fakeapp'); await pg.wait_for_timeout(2500)
    rep("Floating window opens", await ev("__retro.isFloating()") and len(ctx.pages) == 2)
    pp = ctx.pages[1]
    pp.on("pageerror", lambda e: errs.append(str(e)))
    rep("Player is inside the floating window", await pp.evaluate("!!document.querySelector('.rp-root')"))
    await ev("""(()=>{const w=__retro.pipWindow(); window._mv=[]; window._rs=[]; const r0=w.document.querySelector('.rp-root'); let X=600,Y=300,IW=r0.offsetWidth,IH=r0.offsetHeight; window._bad=0; window._badd=[];
      Object.defineProperty(w,'screenX',{configurable:true,get:()=>X}); Object.defineProperty(w,'screenY',{configurable:true,get:()=>Y});
      Object.defineProperty(w,'innerWidth',{configurable:true,get:()=>IW}); Object.defineProperty(w,'innerHeight',{configurable:true,get:()=>IH});
      Object.defineProperty(w,'outerWidth',{configurable:true,get:()=>IW}); Object.defineProperty(w,'outerHeight',{configurable:true,get:()=>IH+28});
      Object.defineProperty(w,'screen',{configurable:true,get:()=>({availLeft:0,availTop:25,availWidth:1710,availHeight:1000})});
      w.moveTo=(x,y)=>{window._mv.push([x,y]); setTimeout(()=>{X=Math.max(0,Math.min(x,1710-IW));Y=Math.max(25,Math.min(y,1025-IH-28));},15);};      // like a real system: a little later, and never off the screen at the size it has then
      let fresh=true; w.addEventListener('pointerdown',()=>{fresh=true;},true); w.addEventListener('keydown',()=>{fresh=true;},true);      // like Chrome: each resize uses up the click that allowed it
      w.resizeTo=(a,b)=>{ if(!w.navigator.userActivation.isActive||!fresh) throw new DOMException("resizeTo() requires user activation in document picture-in-picture","NotAllowedError"); fresh=false; window._rs.push([a,b]); setTimeout(()=>{IW=a;IH=b-28;w.dispatchEvent(new Event('resize'));},30);};
      setInterval(()=>{const r=w.document.querySelector('.rp-root'); if(!r) return; const rw=r.offsetWidth, rh=r.offsetHeight; if(IW-rw>3||IH-rh>3){window._bad++; window._badd.push([IW,IH,rw,rh]);}},4);
    })()""")

    async def where(a):
        return await pg.evaluate(f"__retro._internals.where({json.dumps(a)})")

    async def pclick(a, wait=300):
        w = await where(a)
        await pp.mouse.click(w[0], w[1]); await pp.wait_for_timeout(wait)

    async def pdrag(dx, dy):
        b0 = await pg.evaluate("__retro._internals.part('base')")
        x, y = b0[0] - b0[2] / 2 + 150, b0[1] - b0[3] / 2 + 12
        await pp.mouse.move(x, y); await pp.mouse.down()
        for i in range(1, 9):
            await pp.mouse.move(x + dx * i / 8, y + dy * i / 8); await pp.wait_for_timeout(16)
        await pp.mouse.up(); await pp.wait_for_timeout(150)
        return await ev("[__retro.pipWindow().screenX, __retro.pipWindow().screenY]")

    r = await pdrag(100, 50)
    rep("Drag the floating window", r == [700, 350], str(r))
    r = await pdrag(-690, 0)
    rep("Snaps to the screen's left edge", r[0] == 8, str(r))
    W, H = await ev("[__retro.pipWindow().outerWidth, __retro.pipWindow().outerHeight]")
    r = await pdrag(1710 - 8 - W - 8 + 12, 1025 - 8 - H - 350 + 10)
    rep("Snaps into the bottom-right corner", r == [1710 - 8 - W, 1025 - 8 - H], str(r))
    await ev("window._mv=[]")
    await pclick("key:play", 400)
    n1 = await ev("(()=>{const p=__retro._internals.stage.parts;const q=p.needle0||p.bars||p.levelPointer;return q?(q.el.style.transform+q.el.innerHTML.length):''})()")
    await pp.wait_for_timeout(900)
    n2 = await ev("(()=>{const p=__retro._internals.stage.parts;const q=p.needle0||p.bars||p.levelPointer;return q?(q.el.style.transform+q.el.innerHTML.length):''})()")
    rep("The meters move in the floating window", n1 != n2 and n1 != '', f"{n1[:40]} / {n2[:40]}")
    rep("Play works in the floating window, without moving it", await ev("Spicetify.Player._t.isPlaying()") and await ev("window._mv.length") == 0)
    await ev("window._bad=0")
    for f in ["S", "L", "M", "L", "S", "M"]:
        await pclick("form:" + f, 1300)
    rep("Switching S/M/L resizes the window", len(await ev("window._rs")) >= 6, str((await ev("window._rs"))[-3:]))
    bad = await ev("window._bad")
    rep("No gap or empty strip while switching forms", bad == 0, f"{bad} moments; {(await ev('window._badd'))[:3]}")
    r = await ev("[__retro.pipWindow().screenX + __retro.pipWindow().outerWidth, __retro.pipWindow().screenY + __retro.pipWindow().outerHeight]")
    rep("Stays snapped in the corner as it changes size", r == [1710 - 8, 1025 - 8], str(r))
    seen = []
    for i in range(4):
        await pp.keyboard.press("t"); await pp.wait_for_timeout(1400)
        seen.append(await ev("[__retro.pipWindow().screenX + __retro.pipWindow().outerWidth, __retro.pipWindow().screenY + __retro.pipWindow().outerHeight]"))
    rep("Stays in the corner through players of different shapes (wide and short, then squarer)", all(x == [1710 - 8, 1025 - 8] for x in seen), str(seen))
    await ev("window._bad=0")
    await pclick("drawer", 600)
    await pclick("size:+", 1200); await pclick("size:+", 1200); await pclick("size:-", 1200)
    await pclick("model:bauhaus", 1300)
    await pclick("drawer", 700)
    bad = await ev("window._bad")
    rep("No gap while resizing, changing material or opening the drawer", bad == 0, f"{bad}; {(await ev('window._badd'))[:3]}")
    rep("Floating size settled exactly", await pp.evaluate("(()=>{const r=document.querySelector('.rp-root');return [r.offsetWidth,r.offsetHeight]})()") == await ev("[__retro.pipWindow().innerWidth, __retro.pipWindow().innerHeight]"))
    await pp.keyboard.press("Space"); await pp.wait_for_timeout(400)
    rep("Space bar plays/pauses in the floating window", not await ev("Spicetify.Player._t.isPlaying()"))
    await pg.click('#fakeapp'); await pg.wait_for_timeout(600)
    rep("Icon closes the floating window", not await ev("__retro.isOpen()") and len(ctx.pages) == 1)
    rep("No script errors (floating)", not errs and not await ev("__retro.errors.filter(e=>!/move window/.test(e)).length"), str(errs[:3]) + str(await ev("__retro.errors.slice(0,4)")))
    await ctx.close()


async def performance(b):
    ctx, pg, errs = await open_inside(b, {"form": "M", "inPos": [40, 80], "size": {"S": 1.2, "M": 1.4, "L": 1}})
    cdp = await ctx.new_cdp_session(pg)
    await cdp.send("Performance.enable")
    p = P(pg)

    async def busy(seconds):
        m0 = {m["name"]: m["value"] for m in (await cdp.send("Performance.getMetrics"))["metrics"]}
        await pg.wait_for_timeout(seconds * 1000)
        m1 = {m["name"]: m["value"] for m in (await cdp.send("Performance.getMetrics"))["metrics"]}
        return (m1["TaskDuration"] - m0["TaskDuration"]) / seconds * 100, (m1.get("ScriptDuration", 0) - m0.get("ScriptDuration", 0)) / seconds * 100

    idle_closed = await busy(4)
    rep("Closed: the player costs nothing", idle_closed[0] < 1.0, f"{idle_closed[0]:.2f}% busy")
    await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')", timeout=15000); await pg.wait_for_timeout(2500)
    paused = await busy(5)
    rep("Open and paused: next to nothing", paused[0] < 1.5, f"{paused[0]:.2f}% of one core busy (scripts {paused[1]:.2f}%)")
    await p.click("key:play", 1500)
    playing = await busy(6)
    rep("Deck playing: low cost", playing[0] < 18 and playing[1] < 2.5, f"{playing[0]:.2f}% of one core (headless, no graphics card; scripts {playing[1]:.2f}%)")
    heap0 = await p.ev("(gc && gc(), performance.memory.usedJSHeapSize)") if False else await p.ev("performance.memory.usedJSHeapSize")
    for i in range(20):
        await pg.click('#fakeapp'); await pg.wait_for_timeout(250)
    await pg.wait_for_timeout(500)
    await cdp.send("HeapProfiler.collectGarbage")
    await pg.wait_for_timeout(300)
    heap1 = await p.ev("performance.memory.usedJSHeapSize")
    rep("Memory comes back after 10 open/close cycles", heap1 - heap0 < 8e6, f"{heap0/1e6:.1f} MB -> {heap1/1e6:.1f} MB")
    t = await p.ev("(async()=>{const t0=performance.now(); await __retro.setLook({form:'L'}); return performance.now()-t0})()")
    rep("Switching to the Tuner (rebuild + bake) is quick", t < 400, f"{t:.0f} ms (headless, CPU only)")
    t = await p.ev("(async()=>{const t0=performance.now(); await __retro.setLook({form:'M', size:2.4}); return performance.now()-t0})()")
    rep("Largest Deck builds quickly", t < 900, f"{t:.0f} ms (headless, CPU only)")
    await ctx.close()


async def new_features(b):
    ctx, pg, errs = await open_inside(b, {"form": "M", "inPos": [40, 80], "size": {"S": 1.2, "M": 1.2, "L": 1, "Z": 1.2}})
    p = P(pg)
    await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')", timeout=15000); await pg.wait_for_timeout(400)
    await p.click("key:play", 400)
    w = await p.where("seek")
    await pg.mouse.click(w[0] - w[2] / 2 + 4 + (w[2] - 20) * 0.75 + 6, w[1]); await pg.wait_for_timeout(500)
    pos = await p.ev("Spicetify.Player.data.positionAsOfTimestamp / 367000")
    rep("Deck: clicking the tape-position fader seeks", 0.7 < pos < 0.8, f"{pos:.2f}")
    cap = await p.ev("__retro._internals.part('seekCap')")
    await p.drag(None, -(w[2] - 20) * 0.5, 0, at=[cap[0], cap[1]])
    pos = await p.ev("Spicetify.Player.data.positionAsOfTimestamp / 367000")
    rep("Deck: dragging the fader cap seeks (once, on release)", 0.2 < pos < 0.3 and sum(1 for l in await p.log() if l.startswith("seek")) == 2, f"{pos:.2f}")
    await p.ev("__setAd(true)"); await pg.wait_for_timeout(500)
    await pg.mouse.click(w[0], w[1]); await pg.wait_for_timeout(400)
    rep("Seeking is locked during an ad", sum(1 for l in await p.log() if l.startswith("seek")) == 2)
    await p.ev("__setAd(false)"); await pg.wait_for_timeout(400)
    await p.click("shade", 900)
    rep("Minimise button shrinks it to the slim strip", await p.ev("document.querySelector('.rp-root').dataset.form") == "Z")
    rep("The strip still plays and pauses", await p.where("key:playpause") is not None)
    await p.click("key:playpause", 400)
    rep("Strip: play/pause works", not await p.ev("Spicetify.Player._t.isPlaying()"))
    await p.click("unshade", 900)
    rep("Restore button brings back the same form", await p.ev("document.querySelector('.rp-root').dataset.form") == "M")
    o = await p.ev("__retro._internals.part('base')")
    await pg.mouse.dblclick(o[0] - o[2] / 2 + 150, o[1] - o[3] / 2 + 12); await pg.wait_for_timeout(900)
    rep("A double-click on the face no longer minimises (the – button does)", await p.ev("document.querySelector('.rp-root').dataset.form") == "M")
    await p.click("shade", 900)
    o = await p.ev("__retro._internals.part('base')")
    await pg.mouse.dblclick(o[0] - o[2] / 2 + 4, o[1]); await pg.wait_for_timeout(900)
    rep("A double-click on the strip leaves it as it is", await p.ev("document.querySelector('.rp-root').dataset.form") == "Z")
    await p.click("unshade", 900)
    for f in ["M", "S", "L", "Z"]:
        await p.ev(f"__retro.setLook({{form:'{f}'}})"); await pg.wait_for_timeout(600)
        await p.click("drawer", 600)
        # every row of every tab inside the drawer's visible box, top and bottom: content centred in too small a box spills out of both ends
        fits = []
        for t in ["look", "tape", "sound"]:
            await p.click("tab:" + t, 300)
            fits.append(await p.ev("(()=>{const d=document.querySelector('.rp-dr'), D=d.closest('.rp-tray').getBoundingClientRect(); const rows=[...d.querySelectorAll('.rp-g')].map(g=>g.getBoundingClientRect()); return d.scrollWidth<=d.clientWidth+1 && rows.every(r=>r.top>=D.top-.5 && r.bottom<=D.bottom+.5 && r.right<=D.right+.5)})()"))
        fit = fits
        rep(f"Drawer fits without cutting anything off, every tab ({f})", fit == [True, True, True], str(fit))
        await pg.keyboard.press("Escape") if False else await p.click("drawer", 500)
    await p.ev("__retro.setLook({form:'S'})"); await pg.wait_for_timeout(700)
    w = await p.where("seek")
    await pg.mouse.click(w[0] - w[2] / 2 + 4 + (w[2] - 8) * 0.25, w[1]); await pg.wait_for_timeout(500)
    pos = await p.ev("Spicetify.Player.data.positionAsOfTimestamp / 367000")
    rep("Pocket: clicking the lit line seeks", 0.2 < pos < 0.3, f"{pos:.2f}")
    await p.ev("__retro.setLook({form:'L'})"); await pg.wait_for_timeout(900)
    w = await p.where("seek")
    await pg.mouse.click(w[0] - w[2] / 2 + 4 + 6 + (w[2] - 20) * 0.5, w[1]); await pg.wait_for_timeout(500)
    pos = await p.ev("Spicetify.Player.data.positionAsOfTimestamp / 367000")
    rep("Tuner: the position fader seeks", 0.45 < pos < 0.55, f"{pos:.2f}")
    missing = await p.ev("""(async()=>{const out=[];for(const f of ['M','S','L','Z']){for(const m of ['silver','black84','bauhaus','dat']){
        const pr=__retro.setLook({form:f, model:m});
        for(let k=0;k<6;k++){ await new Promise(r=>setTimeout(r,25)); __retro._internals.refresh(true);
          const root=document.querySelector('.rp-root'); for(const s of root.querySelectorAll('.rp-l>svg')){ for(const mm of s.innerHTML.matchAll(/url\\(#([^)]+)\\)/g)){ if(!root.querySelector('[id="'+mm[1]+'"]')) out.push(f+m+':'+mm[1]); } } }
        await pr; }} return [...new Set(out)].slice(0,6)})()""")
    rep("While the look changes, every live part finds its textures and filters", not missing, str(missing))
    await p.click("close", 600)
    rep("Close button closes the player", not await p.ev("__retro.isOpen()"))
    # Lohr: at rest the level pointer lies on its stop, and the head carriage stays inside the cassette window
    if not await p.ev("__retro.isOpen()"): await p.ev("document.querySelector('#fakeapp').click()"); await asyncio.sleep(1.2)
    await p.ev("__retro.setLook({form:'M', model:'bauhaus'})"); await p.ev("Spicetify.Player.pause()"); await asyncio.sleep(1.8)
    q = await p.ev("(()=>{const s=__retro._internals.stage, h=s.parts.heads.wrap.getBoundingClientRect(), d=s.parts.door.wrap.getBoundingClientRect(); return [new DOMMatrix(s.parts.levelPointer.el.style.transform).e/s.sc, h.bottom-d.bottom, getComputedStyle(s.parts.heads.wrap).overflow]})()")
    rep("Lohr at rest: pointer on its stop, heads inside the window", q[0] < 4 and q[1] <= .6 and q[2] == 'hidden', str(q))
    rep("No script errors (new features)", not errs and not await p.ev("__retro.errors.length"), str(errs[:3]) + str(await p.ev("__retro.errors.slice(0,3)")))
    await ctx.close()


async def features2(b):
    ctx, pg, errs = await open_inside(b, {"form": "M", "inPos": [40, 80], "size": {"S": 1.2, "M": 1.2, "L": 1, "Z": 1.2}})
    p = P(pg)
    await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')", timeout=15000); await pg.wait_for_timeout(900)
    await p.click("key:play", 600)
    info = await p.ev("__retro._internals.stage.parts.info.svg")
    rep("Song facts on the Deck's display", "122 BPM · A minor" in info)
    rep("The cassette label is the tape maker's, not a second display (facts stay on the display)", "122 BPM" not in await p.ev("__retro._internals.stage.parts.cassette.svg"))
    await p.click("info", 1200)
    rep("Clicking the display switches to lyrics", "Line number 1" in await p.ev("__retro._internals.stage.parts.info.svg"))
    await p.ev("Spicetify.Player.seek(13000)"); await pg.wait_for_timeout(700)
    rep("Lyrics follow the song", "Line number 4" in await p.ev("__retro._internals.stage.parts.info.svg"))
    await p.ev("__retro.setLook({form:'S'})"); await pg.wait_for_timeout(800)
    t = await p.ev("[__retro._internals.stage.parts.title.svg, __retro._internals.stage.parts.artist.svg]")
    rep("Pocket shows the current and next lyric line", "Line number 4" in t[0] and "Line number 5" in t[1])
    await p.click("key:ff", 1500)
    rep("A song without lyrics says so", "No lyrics for this song" in await p.ev("__retro._internals.stage.parts.title.svg"))
    await p.click("info", 600)
    rep("Clicking again returns to title and artist", "Teardrop" in await p.ev("__retro._internals.stage.parts.title.svg"))
    await p.ev("__retro.setLook({form:'L'})"); await pg.wait_for_timeout(1200)
    await p.drag("dial", -300, 0, steps=8); await pg.wait_for_timeout(2600)
    await p.click("now", 1800)
    x = await p.ev("__retro._internals.ST.x")
    ctxu = await p.ev("Spicetify.Player.data.context.uri")
    idx = await p.ev(f"__retro._internals.stations().findIndex(s=>s.uri==={json.dumps(ctxu)})")
    rep("NOW puts the needle on the playlist that is playing", idx >= 0 and abs(x - idx * 118) < 1, f"x={x:.0f} idx={idx}")
    await p.ev("Spicetify.Player.playUri('spotify:album:zzz')"); await pg.wait_for_timeout(600)
    await p.click("now", 1800)
    rep("NOW makes a station for something not on the dial", await p.ev("__retro._internals.stations()[0].uri") == "spotify:album:zzz" and abs(await p.ev("__retro._internals.ST.x")) < 1)
    await p.ev("Spicetify.Player.playUri('spotify:playlist:p3')"); await pg.wait_for_timeout(600)
    await p.click("radio", 1500)
    lg = await p.log()
    rep("RADIO starts a radio from the playing playlist", "radio seed spotify:playlist:p3" in lg and any("radio1" in l for l in lg))
    await p.click("source:3", 1500)
    names = await p.ev("__retro._internals.stations().map(s=>s.name)")
    rep("Radio position offers song, artist, album and playlist radio", await p.ev("__retro.settings.source") == 3 and "Song radio" in names, str(names))
    await p.click("drawer", 1500)
    await p.click("tab:sound", 400)      # the speakers and key sounds have their own tab
    h = await p.ev("document.querySelector('.rp-dr').innerText")
    rep("Drawer lists the speakers", "MacBook Pro" in h and "Living room TV" in h, h.replace("\n", " | ")[:120])
    w = await p.where("dev:d2")
    await pg.mouse.click(w[0], w[1]); await pg.wait_for_timeout(1500)
    rep("Choosing a speaker moves the music there", any(l == "transfer d2" for l in await p.log()) and await p.ev("document.querySelector('[data-act=\"dev:d2\"]').classList.contains('on')"))
    await p.click("opt:sound:0", 400)
    rep("Key sounds can be switched off", await p.ev("__retro.settings.sound") is False)
    await p.click("opt:sound:1", 400)
    rep("And on again", await p.ev("__retro.settings.sound") is True)
    fit = await p.ev("(()=>{const d=document.querySelector('.rp-dr');return [d.scrollWidth<=d.clientWidth+1, d.scrollHeight<=d.clientHeight+1]})()")
    rep("Drawer with speakers still fits (Tuner)", fit == [True, True], str(fit))
    rep("No script errors (lyrics, facts, radio, speakers, sounds)", not errs and not await p.ev("__retro.errors.length"), str(errs[:3]) + str(await p.ev("__retro.errors.slice(0,3)")))
    await ctx.close()
    ctx, pg, errs = await open_inside(b, {"form": "M", "inPos": [40, 80]}, "?nofacts&noanalysis")
    p = P(pg)
    await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')", timeout=15000); await pg.wait_for_timeout(1200)
    rep("Without song facts the display shows the song instead", "Windowlicker" in await p.ev("__retro._internals.stage.parts.info.svg"))
    await p.click("key:play", 300)
    for _ in range(3):
        await p.click("key:ff", 1200)
    await pg.wait_for_timeout(3000)
    n = sum(1 for l in await p.log() if l == "facts req")
    rep("A refused request isn't repeated over and over", n <= 4, f"{n} requests over 4 songs and 7 s")
    st = await p.ev("__retro._internals.soundState()")
    rep("The sound engine goes to sleep when quiet", st in ("suspended", "none"), st)
    rep("No script errors (no facts)", not errs, str(errs[:3]))
    await ctx.close()


async def fixes3(b):
    ctx, pg, errs = await open_inside(b, {"form": "M", "inPos": [40, 80], "size": {"S": 1.2, "M": 1.2, "L": 1, "Z": 1.2}})
    p = P(pg)
    await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')", timeout=15000); await pg.wait_for_timeout(600)
    w = await p.where("switch:shuffle:1")
    await pg.mouse.dblclick(w[0], w[1]); await pg.wait_for_timeout(1200)
    rep("A quick double-click on a button never minimises the player", await p.ev("document.querySelector('.rp-root').dataset.form") == "M")
    rep("...and the button still pressed", await p.ev("Spicetify.Player.data.shuffle"))
    await p.ev("Spicetify.Player.setShuffle(false)"); await pg.wait_for_timeout(2800)
    w2 = await p.where("switch:shuffle:2")
    await pg.mouse.click(w2[0], w2[1] + w2[3] / 2 - 6); await pg.wait_for_timeout(2400)      # on the printed name, under the button
    rep("Clicking a printed name presses its button", await p.ev("__retro._internals.view('shuffle')") == 2)
    for f in range(6):
        ww = await p.where(f"switch:{'shuffle' if f % 2 else 'repeat'}:{f % 3}")
        await pg.mouse.click(ww[0], ww[1]); await pg.wait_for_timeout(140)
    rep("Fast clicking the switches never minimises either", await p.ev("document.querySelector('.rp-root').dataset.form") == "M")
    await p.drag("knob:vol", 0, 0)
    b0 = await p.ev("__retro._internals.part('base')")
    await pg.mouse.dblclick(b0[0] - b0[2] / 2 + 150, b0[1] - b0[3] / 2 + 12); await pg.wait_for_timeout(900)
    rep("A double-click on the bare panel doesn't minimise either", await p.ev("document.querySelector('.rp-root').dataset.form") == "M")
    await p.ev("__retro.setLook({form:'L'})"); await pg.wait_for_timeout(1200)
    leg = await p.ev("__retro._internals.stage.parts.srcLegend.svg")
    import re
    rep("Tuner: the chosen source is lit and stands out", leg.count('data-unlit') == 3 and leg.index('PLAYLISTS') < leg.index('data-unlit') and "filter=" in leg)
    await p.click("source:1", 1200)
    leg2 = await p.ev("__retro._internals.stage.parts.srcLegend.svg")
    import re
    names2 = [u for t, u in re.findall(r'<g( data-unlit="1")?>.*?>([A-Z]+)<', leg2) if not t]
    rep("Tuner: choosing ALBUMS moves the light there", names2[:1] == ["ALBUMS"], str(names2))
    w = await p.where("source:2")
    await pg.mouse.dblclick(w[0], w[1]); await pg.wait_for_timeout(900)
    rep("Double-clicking a source name doesn't minimise", await p.ev("document.querySelector('.rp-root').dataset.form") == "L")
    rep("No script errors (switch and source fixes)", not errs and not await p.ev("__retro.errors.length"), str(errs[:3]) + str(await p.ev("__retro.errors.slice(0,3)")))
    await ctx.close()


async def fixes4(b):
    ctx, pg, errs = await open_inside(b, {"form": "L", "inPos": [40, 80]})
    p = P(pg)
    await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')", timeout=15000); await pg.wait_for_timeout(1200)
    await p.ev("__retro._internals.act('model:black84')"); await pg.wait_for_timeout(1500)      # Vectonic has tuning buttons
    x0 = round(await p.ev("__retro._internals.ST.x") / 118)
    await p.click("tune:+", 1200)
    rep("Tuner: the ▶ button steps to the next station", round(await p.ev("__retro._internals.ST.x") / 118) == x0 + 1)
    await p.click("tune:-", 1200); await p.click("tune:-", 1200)
    rep("Tuner: the ◀ button steps back", round(await p.ev("__retro._internals.ST.x") / 118) == x0 - 1)
    await p.ev("__retro._internals.act('model:silver')"); await pg.wait_for_timeout(1500)      # ...and Ozaki a wheel
    w = await p.where("knob:tune")
    await pg.mouse.click(w[0] + w[2] * 0.3, w[1]); await pg.wait_for_timeout(1200)
    rep("Tuner: clicking the wheel's right half steps forward", round(await p.ev("__retro._internals.ST.x") / 118) == x0)
    await pg.mouse.click(w[0] - w[2] * 0.3, w[1]); await pg.wait_for_timeout(2500)
    rep("Tuner: ...and its left half steps back, then plays", round(await p.ev("__retro._internals.ST.x") / 118) == x0 - 1 and any(f"p{x0-1}" in l for l in await p.log() if l.startswith("playUri")))
    sizes = []
    await p.click("drawer", 800)
    for _ in range(3):
        await p.click("size:+", 900); sizes.append(await p.ev("__retro.settings.size.L"))
    rep("Size changes in 10 % steps", sizes == [1.3, 1.4, 1.5], str(sizes))
    rep("No script errors (tuning and sizes)", not errs and not await p.ev("__retro.errors.length"), str(errs[:3]) + str(await p.ev("__retro.errors.slice(0,3)")))
    await ctx.close()


async def capped(b, ratio=.8, form='L'):
    ctx = await b.new_context(viewport={"width": 1200, "height": 760}, device_scale_factor=2)
    pg = await ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(BASE); await pg.wait_for_timeout(600)
    await pg.evaluate("localStorage.setItem('retroplayer', JSON.stringify({form:'"+form+"', size:{S:1.2,M:1.2,L:1.2,Z:1.2}}))")
    await pg.reload(); await pg.wait_for_timeout(700)
    ev = pg.evaluate
    await pg.click('#fakeapp'); await pg.wait_for_timeout(2500)
    await ev("""(()=>{const w=__retro.pipWindow(); const r0=w.document.querySelector('.rp-root'); let X=300,Y=200,IW=r0.offsetWidth,IH=r0.offsetHeight;
      Object.defineProperty(w,'screenX',{configurable:true,get:()=>X}); Object.defineProperty(w,'screenY',{configurable:true,get:()=>Y});
      Object.defineProperty(w,'innerWidth',{configurable:true,get:()=>IW}); Object.defineProperty(w,'innerHeight',{configurable:true,get:()=>IH});
      Object.defineProperty(w,'outerWidth',{configurable:true,get:()=>IW}); Object.defineProperty(w,'outerHeight',{configurable:true,get:()=>IH+28});
      Object.defineProperty(w,'screen',{configurable:true,get:()=>({availLeft:0,availTop:25,availWidth:1262,availHeight:785})});
      w.moveTo=(x,y)=>{X=x;Y=y;};
      // like Chrome: a floating window is kept within 80 % of the screen's width and height (title bar included)
      w.resizeTo=(a,b)=>{ if(!w.navigator.userActivation.isActive) throw new DOMException("needs a click","NotAllowedError"); setTimeout(()=>{IW=Math.min(a,Math.floor(1262*""" + str(ratio) + """));IH=Math.min(b,Math.floor(785*.8))-28;w.dispatchEvent(new Event('resize'));},30);};
    })()""")
    pp = ctx.pages[1]
    async def pclick(a, wait=300):
        w = await pg.evaluate(f"__retro._internals.where({json.dumps(a)})")
        await pp.mouse.click(w[0], w[1]); await pp.wait_for_timeout(wait)
    await pclick("drawer", 900)
    for _ in range(5):
        await pclick("size:+", 1400)
    size = await ev("__retro.settings.size."+form)
    fit = await ev("(()=>{const w=__retro.pipWindow(), r=w.document.querySelector('.rp-root'); return [r.offsetWidth <= w.innerWidth + 1, w.innerWidth]})()")
    rep(f"A window the system won't widen ({int(ratio*100)} % of the screen, {form}): the player steps down to the largest size that fits", fit[0] and (size >= 1.4 or ratio < .8), f"size {size}, window {fit[1]}")
    await pclick("size:+", 1400)
    rep("...and + stops there instead of cutting the player off", await ev("__retro.settings.size."+form) == size, str(await ev("__retro.settings.size."+form)))
    vis = await ev("(()=>{const w=__retro.pipWindow(), d=w.document.querySelector('.rp-drawer'), R=d.parentNode.getBoundingClientRect(); const r=d.getBoundingClientRect(); return d.style.display==='block' && r.top - R.top < w.innerHeight - 10 && r.bottom <= R.bottom + 1})()")
    dbg = await ev("(()=>{const w=__retro.pipWindow(), d=w.document.querySelector('.rp-drawer'); const r=d.getBoundingClientRect(); const R=d.parentNode.getBoundingClientRect(); return [r.top, r.height, w.innerHeight, R.top, R.height, d.parentNode.style.transform, w.document.querySelectorAll('.rp-root').length, d.style.top]})()")
    rep("The drawer stays visible", vis, str(dbg))
    rep("No script errors (capped window)", not errs and not await ev("__retro.errors.filter(e=>!/move window/.test(e)).length"), str(errs[:3]) + str(await ev("__retro.errors.slice(0,4)")))
    await ctx.close()


async def big(b):
    """On an ordinary laptop screen the floating Deck reaches 200 %, even after the system turned one resize away."""
    ctx = await b.new_context(viewport={"width": 1200, "height": 760}, device_scale_factor=2)
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(BASE); await pg.wait_for_timeout(600)
    await pg.evaluate("localStorage.setItem('retroplayer', JSON.stringify({form:'M', model:'black84', size:{S:1.2,M:1.2,L:1.2,Z:1.2}}))")
    await pg.reload(); await pg.wait_for_timeout(700); ev = pg.evaluate
    await pg.click('#fakeapp'); await pg.wait_for_timeout(2500)
    await ev("""(()=>{const w=__retro.pipWindow(); const r0=w.document.querySelector('.rp-root'); let X=200,Y=120,IW=r0.offsetWidth,IH=r0.offsetHeight, refuse=1;
      Object.defineProperty(w,'screenX',{configurable:true,get:()=>X}); Object.defineProperty(w,'screenY',{configurable:true,get:()=>Y});
      Object.defineProperty(w,'innerWidth',{configurable:true,get:()=>IW}); Object.defineProperty(w,'innerHeight',{configurable:true,get:()=>IH});
      Object.defineProperty(w,'outerWidth',{configurable:true,get:()=>IW}); Object.defineProperty(w,'outerHeight',{configurable:true,get:()=>IH+28});
      Object.defineProperty(w,'screen',{configurable:true,get:()=>({availLeft:0,availTop:25,availWidth:1512,availHeight:920})});
      w.moveTo=(x,y)=>{X=x;Y=y;};
      w.resizeTo=(a,b)=>{ if(!w.navigator.userActivation.isActive || (window.__refuseOnce && refuse-- > 0)) throw new DOMException("needs a click","NotAllowedError"); setTimeout(()=>{IW=Math.min(a,Math.floor(1512*.8));IH=Math.min(b,Math.floor(920*.8))-28;w.dispatchEvent(new Event('resize'));},30);};
    })()""")
    pp = ctx.pages[1]
    async def pclick(a, wait=300):
        w = await pg.evaluate(f"__retro._internals.where({json.dumps(a)})")
        await pp.mouse.click(w[0], w[1]); await pp.wait_for_timeout(wait)
    await pclick("drawer", 900)
    await ev("window.__refuseOnce = true")
    for _ in range(9):
        await pclick("size:+", 1200)
    await pclick("drawer", 900); await pp.mouse.click(30, 30); await pp.wait_for_timeout(900)
    size = await ev("__retro.settings.size.M")
    fit = await ev("(()=>{const w=__retro.pipWindow(), r=w.document.querySelector('.rp-root'); return [Math.abs(r.offsetWidth - w.innerWidth) <= 2, r.offsetWidth, w.innerWidth]})()")
    rep("Floating Deck on a laptop screen: + goes all the way to 200 %", size == 2, f"size {size}")
    rep("...a resize the system turned away does not lock a smaller size, and the window catches up", fit[0], str(fit))
    rep("No script errors (200 %)", not errs and not await ev("__retro.errors.length"), str(errs[:2]) + str(await ev("__retro.errors.slice(0,3)")))
    await ctx.close()

async def keeps_reading(b):
    """The time, meters and scrolling title all hang on one reading of Spotify's state. It must survive the floating
    window being closed and opened again, and a stale copy of Spotify's state."""
    ctx = await b.new_context(viewport={"width": 1200, "height": 760}); pg = await ctx.new_page()
    await pg.goto(BASE); await pg.evaluate("localStorage.setItem('retroplayer', JSON.stringify({form:'M', model:'black84'}))"); await pg.reload(); await pg.wait_for_timeout(600)
    await pg.click('#fakeapp'); await pg.wait_for_timeout(2000)
    await pg.evaluate("Spicetify.Player.play()"); await pg.wait_for_timeout(800)
    sig = "JSON.stringify(__retro._internals.stage ? __retro._internals.stage.parts.vfdTime.svg : null)"
    moved = []
    for r in range(3):
        a = await pg.evaluate(sig); await pg.wait_for_timeout(2500); moved.append(a != await pg.evaluate(sig))
        if len(ctx.pages) > 1: await ctx.pages[-1].close()
        await pg.wait_for_timeout(300); await pg.click('#fakeapp'); await pg.wait_for_timeout(1500)
    rep("The time keeps running after the floating window is closed and opened again", all(moved), str(moved))
    # Spicetify's copy of the state frozen in the past: the newer copy is used
    await pg.evaluate("(()=>{const P=Spicetify.Player, g=Object.getOwnPropertyDescriptor(P,'data').get.bind(P), d=g(); Object.defineProperty(Spicetify.Platform.PlayerAPI,'_state',{configurable:true,get:g}); Object.defineProperty(P,'data',{configurable:true,get:()=>Object.assign({},d,{timestamp:1,positionAsOfTimestamp:0,isPaused:true})})})()")
    a = await pg.evaluate(sig); await pg.wait_for_timeout(2500)
    rep("...and when one copy of Spotify's state is stale", a != await pg.evaluate(sig))
    await ctx.close()

async def tapes(b):
    """Nine tapes: each player and colour has its own; random mode puts any of them in any player, one per song."""
    seen = {}
    for md in ["silver", "black84", "bauhaus", "dat"]:
        for i in range(3):
            ctx, pg, errs = await open_inside(b, {"form": "M", "inPos": [40, 80], "model": md, "cw": {md: i}})
            await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')", timeout=15000); await pg.wait_for_timeout(1200)
            seen[(md, i)] = await pg.evaluate("(RPE.CAS_FOR[__retro.settings.model]||RPE.DAT_FOR[__retro.settings.model])[__retro.settings.cw[__retro.settings.model]||0]")
            if (md, i) == ("bauhaus", 2):
                rep("Each tape's label lines are on the stage", await pg.evaluate("!!__retro._internals.stage.parts.casTitle"))
            await ctx.close()
    rep("Every player and colour loads its own tape (twelve different ones: nine cassettes, three DATs)", len(set(seen.values())) == 12, str(sorted(set(seen.values()))))
    ctx, pg, errs = await open_inside(b, {"form": "M", "inPos": [40, 80], "model": "dat", "tape": "random"})
    await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')", timeout=15000); await pg.wait_for_timeout(1200)
    dg = []
    for k in range(3):
        dg.append(await pg.evaluate("__retro._internals.stage.parts.cassette.svg.includes('DIGITAL AUDIO')"))
        await pg.evaluate("Spicetify.Player.next()"); await pg.wait_for_timeout(900)
    rep("Random tape in the DAT deck: always a DAT, never a compact cassette", all(dg) and not errs, str(dg))
    await ctx.close()
    ctx, pg, errs = await open_inside(b, {"form": "M", "inPos": [40, 80], "model": "black84", "tape": "random"})
    await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')", timeout=15000); await pg.wait_for_timeout(1200)
    got = []
    for k in range(3):
        got.append(await pg.evaluate("(()=>{const s=__retro._internals.stage.parts.cassette.svg; return [Spicetify.Player.data.item.uri, s.length]})()"))
        await pg.evaluate("Spicetify.Player.next()"); await pg.wait_for_timeout(900)
    lst = await pg.evaluate("RPE.CAS_LIST.length")
    rep("Random tape: a tape is drawn for every song", all(g[1] > 1000 for g in got) and lst == 12, str(got))
    again = await pg.evaluate("[Spicetify.Player.data.item.uri, __retro._internals.stage.parts.cassette.svg.length]")
    rep("...and the same song always gets the same tape", again == got[0] and len(set(g[1] for g in got)) > 1, f"{again} vs {got[0]}")
    rep("No errors with random tapes", not errs and not await pg.evaluate("__retro.errors.length"), str(errs[:2]))
    await ctx.close()

async def wear(b):
    """Lived-in: its own on/off switch; it adds wear to the hardware and never touches a text layer."""
    for md in ["silver", "black84", "bauhaus", "dat"]:
        ctx, pg, errs = await open_inside(b, {"form": "M", "inPos": [40, 80], "model": md})
        await pg.click('#fakeapp'); await pg.wait_for_function("document.querySelector('.rp-root')", timeout=15000); await pg.wait_for_timeout(1200)
        T = "JSON.stringify(Object.entries(__retro._internals.stage.parts).filter(([k,p])=>k!=='base'&&!/^(cas|vfdLegends|vfdTime)/.test(k)&&/<text|data-text/.test(p.svg||'')).map(([k,p])=>k+(p.svg||'').replace(/rp[01]u\\d+/g,'ID').replace(/rp[01]/g,'rp')))"
        t0 = await pg.evaluate(T); w0 = await pg.evaluate("!!__retro._internals.stage.parts.wear")
        await pg.evaluate("__retro._internals.act('drawer')"); await pg.wait_for_timeout(900)
        sw = await pg.evaluate("[...document.querySelectorAll('[data-act^=\"opt:condition\"]')].map(e=>e.textContent)")
        await pg.evaluate("__retro._internals.act('opt:condition:lived')"); await pg.wait_for_function("!!__retro._internals.stage.parts.wear", timeout=6000)
        t1 = await pg.evaluate(T); w1 = await pg.evaluate("!!__retro._internals.stage.parts.wear")
        rep(f"{md}: Lived-in is an on/off switch in the settings", sw == ["Off", "On"], str(sw))
        rep(f"{md}: switched on, the wear appears; off by default", (not w0) and w1)
        rep(f"{md}: ...and no text layer of the player changes (a tape's typed or written title may fade, and an old display shows burn-in, within the contrast rule)", t0 == t1)
        rep(f"{md}: no errors with Lived-in", not errs and not await pg.evaluate("__retro.errors.length"), str(errs[:2]))
        await ctx.close()

async def main():
    which = sys.argv[1:] or ["deck", "pocket", "tuner", "fall", "float", "perf", "new", "feat", "fix3", "fix4", "cap", "tape", "wear"]
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=["--js-flags=--expose-gc", "--enable-precise-memory-info"])
        if "deck" in which: await inside_deck(b)
        if "pocket" in which: await inside_pocket(b)
        if "tuner" in which:
            await inside_tuner(b)
            await inside_tuner(b, "?noradio")
        if "fall" in which: await fallbacks(b)
        if "float" in which: await floating(b)
        if "float" in which or "read" in which: await keeps_reading(b)
        if "perf" in which: await performance(b)
        if "new" in which: await new_features(b)
        if "feat" in which: await features2(b)
        if "fix3" in which: await fixes3(b)
        if "fix4" in which: await fixes4(b)
        if "cap" in which: await capped(b); await capped(b, .5, "M"); await big(b)
        if "tape" in which: await tapes(b)
        if "wear" in which: await wear(b)
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)}/{len(results)} passed"); sys.exit(1 if bad else 0)

asyncio.run(main())
