"""Layout check: nothing too close to a player's edge, nothing crowding its neighbour.
   Every piece of a drawing is measured: texts, recesses (screens, key beds, meters), knobs and moving parts.
   python3 layout.py [filter]"""
import asyncio, os, sys, json
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
ONLY = sys.argv[1] if len(sys.argv) > 1 else ''
STATE = os.environ.get('STATE', '')
URL = "file://" + HERE + "/legib.html?cw=" + os.environ.get("CW", "") + "&state=" + STATE + (f"&only={ONLY}" if ONLY else '')
EDGE = 10.0      # design units: the least room between anything and the panel's edge (12 px at the default size)
GAP = 3.0        # design units: the least room between a label and a box it doesn't belong to

COLLECT = r"""(EDGE) => {
  const out = [];
  for (const div of document.querySelectorAll('.c')) {
    const svg = div.firstElementChild, vb = svg.viewBox.baseVal, S = svg.getBoundingClientRect(), k = S.width / vb.width;
    const id = div.dataset.id, inset = JSON.parse(div.dataset.inset || '[0,0,0,0]');
    const L = S.left + inset[0] * k, T = S.top + inset[1] * k, R = S.right - inset[2] * k, B = S.bottom - inset[3] * k;
    const toU = (v) => v / k;
    const items = [], boxes = [];
    const vis = (el) => { for (let e = el; e && e !== svg; e = e.parentNode) { if (e.getAttribute && (e.getAttribute('opacity') === '0' || e.dataset && (e.dataset.edge || e.dataset.deco))) return false; } return true; };
    // every drawn thing
    for (const el of svg.querySelectorAll('text,rect,circle,ellipse,path,line,polygon,image')) {
      if (el.closest('defs,clipPath,mask,pattern,linearGradient,radialGradient,filter')) continue;
      if (!vis(el)) continue;
      const lay = el.closest('[data-layer]'); if (!lay) continue;
      let r0 = el.getBoundingClientRect();
      if (el.tagName === 'circle') {      // a turned circle is still the same circle: measure it from its centre
        const M = el.getScreenCTM(), c = new DOMPoint(el.cx.baseVal.value, el.cy.baseVal.value).matrixTransform(M), rr = el.r.baseVal.value * Math.hypot(M.a, M.b);
        r0 = { left: c.x - rr - scrollX, top: c.y - rr - scrollY, right: c.x + rr - scrollX, bottom: c.y + rr - scrollY, width: 2 * rr, height: 2 * rr };
      }
      let r = { left: r0.left, top: r0.top, right: r0.right, bottom: r0.bottom, width: r0.width, height: r0.height };
      // what a clip hides doesn't count: cut the box to every clip on the way up
      for (let g = el.parentNode; g && g !== svg; g = g.parentNode) {
        const cp = g.getAttribute && g.getAttribute('clip-path'); if (!cp) continue;
        const rect = svg.querySelector('[id="' + cp.match(/#([^)]+)/)[1] + '"] rect'); if (!rect) continue;
        const M = g.getScreenCTM(), X = rect.x.baseVal.value, Y = rect.y.baseVal.value, W = rect.width.baseVal.value, H = rect.height.baseVal.value;
        const p0 = new DOMPoint(X, Y).matrixTransform(M), p1 = new DOMPoint(X + W, Y + H).matrixTransform(M);
        r.left = Math.max(r.left, p0.x - scrollX); r.top = Math.max(r.top, p0.y - scrollY); r.right = Math.min(r.right, p1.x - scrollX); r.bottom = Math.min(r.bottom, p1.y - scrollY);
      }
      r.width = r.right - r.left; r.height = r.bottom - r.top;
      if (r.width < .5 || r.height < .5) continue;
      // the body itself, full-width rules, trims and end caps are the edge, not content
      if (r.width > (R - L) * .6 || r.height > (B - T) * .6) continue;
      if (el.hasAttribute('filter')) continue;       // soft shadows and glows spill on purpose
      const op = parseFloat(el.getAttribute('opacity') || 1); if (op < .08 && el.tagName !== 'text') continue;
      items.push({ tag: el.tagName, layer: lay.dataset.layer, txt: el.tagName === 'text' ? el.textContent.trim().slice(0, 24) : '', r: [r.left, r.top, r.right, r.bottom] });
    }
    // recesses (screens, key beds, meters) are the clip rects of wells; moving parts are their layer boxes
    for (const cp of svg.querySelectorAll('clipPath')) {
      if (!/w\d+$/.test(cp.id)) continue;
      const rect = cp.querySelector('rect'); const g = svg.querySelector(`[clip-path="url(#${cp.id})"]`); if (!rect || !g) continue;
      const M = g.getScreenCTM(), X = rect.x.baseVal.value, Y = rect.y.baseVal.value, W = rect.width.baseVal.value, H = rect.height.baseVal.value;
      const p0 = new DOMPoint(X, Y).matrixTransform(M), p1 = new DOMPoint(X + W, Y + H).matrixTransform(M);
      boxes.push({ what: 'recess', r: [p0.x - scrollX, p0.y - scrollY, p1.x - scrollX, p1.y - scrollY] });
    }
    for (const g of svg.querySelectorAll('[data-layer]')) {
      const n = g.dataset.layer, kind = g.dataset.kind;
      if (kind !== 'part' || /^(title|artist|time|info|vfdTitle|stripText|dialStrip|bars|needle\d|reel|drum|seekLine|vfdSeek|stripSeek|levelPointer|art|cassette|legends|vfdLegends|modeLegends|srcLegend|dialSource|lampPlay|lampLeft|lampTuned|toggleNames|swName|vfdPlay|led_|fled|casTitle|casArtist)/.test(n)) continue;
      const [bx, by, bw, bh] = g.dataset.box.split(' ').map(Number), M = svg.getScreenCTM();
      const p0 = new DOMPoint(bx, by).matrixTransform(M), p1 = new DOMPoint(bx + bw, by + bh).matrixTransform(M);
      boxes.push({ what: n, r: [p0.x - scrollX, p0.y - scrollY, p1.x - scrollX, p1.y - scrollY], round: /Skirt$|^disc$/.test(n) });
    }
    out.push({ id, k, edge: [L, T, R, B], items, boxes });
  }
  return out;
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await (await b.new_context(viewport={"width": 1640, "height": 1000})).new_page()
        await pg.goto(URL); await pg.wait_for_function("window.READY", timeout=60000)
        data = await pg.evaluate(COLLECT, EDGE)
        total = 0
        for c in data:
            k = c['k']; L, T, R, B = c['edge']; probs = []
            EDGE_ = 5.0 if c['id'].endswith('-Z') else EDGE       # the minimised strip is a slim bar by design
            seen = set()
            for it in c['items']:
                x0, y0, x1, y1 = it['r']
                d = min((x0 - L), (y0 - T), (R - x1), (B - y1)) / k
                if d < EDGE_ - .25:
                    side = ['left', 'top', 'right', 'bottom'][[x0 - L, y0 - T, R - x1, B - y1].index(min(x0 - L, y0 - T, R - x1, B - y1))]
                    key = (it['layer'], side)
                    if key in seen: continue
                    seen.add(key)
                    probs.append(f"   edge {side:6} {d:5.1f}u  {it['layer']}{(' ' + repr(it['txt'])) if it['txt'] else ' (' + it['tag'] + ')'}")
            # labels crowding a box they don't sit in
            for it in c['items']:
                if it['tag'] != 'text': continue
                x0, y0, x1, y1 = it['r']
                for bx in c['boxes']:
                    X0, Y0, X1, Y1 = bx['r']
                    inside = x0 >= X0 - 2 and x1 <= X1 + 2 and y0 >= Y0 - 2 and y1 <= Y1 + 2
                    if inside: continue
                    if it['layer'] == bx['what']: continue
                    # gap between the two boxes (negative = overlap); text boxes carry ~20% air above and below the letters
                    pad = (y1 - y0) * .18
                    gx = max(X0 - x1, x0 - X1); gy = max(Y0 - (y1 - pad), (y0 + pad) - Y1)
                    gap = max(gx, gy) / k
                    if bx.get('round'):      # a knob is a circle: measure from its rim
                        cx, cy, rr = (X0 + X1) / 2, (Y0 + Y1) / 2, (X1 - X0) / 2
                        nx, ny = min(max(cx, x0), x1), min(max(cy, y0 + pad), y1 - pad)
                        gap = (((nx - cx) ** 2 + (ny - cy) ** 2) ** .5 - rr) / k
                    if gap < GAP and not (gx < 0 and gy < 0 and (x0 < X0 - 2 or x1 > X1 + 2 or y0 < Y0 - 2 or y1 > Y1 + 2) and False):
                        probs.append(f"   crowd {gap:5.1f}u  {it['txt']!r} next to {bx['what']}")
                        break
            total += len(probs)
            print(f"{c['id']:12} {'OK' if not probs else str(len(probs)) + ' problems'}")
            for l in probs[:30]: print(l)
        print(f"\n{total} layout problems")
        await b.close()
    sys.exit(1 if total else 0)
asyncio.run(main())
