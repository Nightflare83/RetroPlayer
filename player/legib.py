"""Legibility check: every text in every player and form, at its default size.
   Reports: too small, too little contrast against what is actually behind it, texts overlapping, texts outside the player.
   python3 legib.py [filter]        e.g.  python3 legib.py silver-M"""
import asyncio, json, os, sys, io
from playwright.async_api import async_playwright
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
ONLY = sys.argv[1] if len(sys.argv) > 1 else ''
STATE = os.environ.get('STATE', '')
URL = "file://" + HERE + "/legib.html?cw=" + os.environ.get("CW", "") + "&state=" + STATE + "&cond=" + os.environ.get("COND", "") + "&screen=" + os.environ.get("SCREEN", "") + (f"&only={ONLY}" if ONLY else '')
MIN_CAPS, MIN_MIXED = 9.0, 10.5          # CSS px at the default size: all-capital labels, mixed-case text
MIN_CONTRAST, MIN_CONTRAST_LABEL = 4.5, 3.0

def lum(c):
    def ch(v):
        v /= 255
        return v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4
    return .2126 * ch(c[0]) + .7152 * ch(c[1]) + .0722 * ch(c[2])
def ratio(a, b):
    la, lb = lum(a), lum(b); return (max(la, lb) + .05) / (min(la, lb) + .05)

COLLECT = r"""() => {
  const out = [];
  const parse = (s) => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = '#000'; c.fillStyle = s; const v = c.fillStyle;
    if (v[0] === '#') return [parseInt(v.slice(1,3),16), parseInt(v.slice(3,5),16), parseInt(v.slice(5,7),16), 1];
    const m = v.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2], m[3] == null ? 1 : m[3]]; };
  for (const div of document.querySelectorAll('.c')) {
    const sr = div.firstElementChild.getBoundingClientRect();
    for (const t of div.querySelectorAll('text')) {
      if (t.closest('defs,clipPath,mask,pattern')) continue;
      if (t.closest('[filter]') || t.dataset.fx) continue;
      const txt = t.textContent.trim(); if (!txt) continue;
      let a = 1, e = t; while (e && e.tagName !== 'svg') { const o = e.getAttribute && e.getAttribute('opacity'); if (o != null) a *= parseFloat(o); const fo = e.getAttribute && e.getAttribute('fill-opacity'); if (fo != null) a *= parseFloat(fo); e = e.parentNode; }
      const fill = parse(t.getAttribute('fill') || '#000'); a *= fill[3];
      if (a === 0) continue;      // hidden until the player shows it (the power-on test): not read as it stands
      // what is visible: the text's box, cut by any clip on the way up
      let r = t.getBoundingClientRect(); let box = [r.left, r.top, r.right, r.bottom];
      let g = t.parentNode;
      while (g && g.tagName !== 'svg') { const cp = g.getAttribute && g.getAttribute('clip-path'); if (cp) { const id = cp.match(/#([^)]+)/)[1]; const rect = div.querySelector('[id="' + id + '"] rect'); if (rect) { const M = g.getScreenCTM(), sx = window.scrollX, sy = window.scrollY, X = rect.x.baseVal.value, Y = rect.y.baseVal.value, W = rect.width.baseVal.value, H = rect.height.baseVal.value;
            const p0 = new DOMPoint(X, Y).matrixTransform(M), p1 = new DOMPoint(X + W, Y + H).matrixTransform(M);
            box = [Math.max(box[0], Math.min(p0.x, p1.x) - sx), Math.max(box[1], Math.min(p0.y, p1.y) - sy), Math.min(box[2], Math.max(p0.x, p1.x) - sx), Math.min(box[3], Math.max(p0.y, p1.y) - sy)]; } } g = g.parentNode; }
      const fs = parseFloat(t.getAttribute('font-size')) * t.getScreenCTM().a;
      const ls = parseFloat(t.getAttribute('letter-spacing') || 0);
      out.push({ id: div.dataset.id, txt, fs, a, fill: fill.slice(0, 3), box, svg: [sr.left, sr.top, sr.right, sr.bottom], unlit: !!t.closest('[data-unlit]'), scale: !!t.closest('[data-scale]'), deco: !!t.closest('[data-deco]'), visible: box[2] - box[0] > 1 && box[3] - box[1] > 1 });
    }
  }
  return out;
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await (await b.new_context(viewport={"width": 1640, "height": 1000}, device_scale_factor=2)).new_page()
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_function("window.READY", timeout=60000); await pg.wait_for_timeout(400)
        items = await pg.evaluate(COLLECT)
        await pg.add_style_tag(content="text{visibility:hidden}")
        await pg.wait_for_timeout(200)
        shot = Image.open(io.BytesIO(await pg.screenshot(full_page=True))).convert('RGB')
        bad = {}
        for it in items:
            if not it['visible']: continue
            x0, y0, x1, y1 = [int(v * 2) for v in it['box']]
            # the background: the middle band of the box (where the letters are), median colour
            crop = shot.crop((x0, y0 + (y1 - y0) // 4, max(x0 + 1, x1), max(y0 + 1, y1 - (y1 - y0) // 4)))
            px = sorted(list(crop.getdata()) if not hasattr(crop,'get_flattened_data') else crop.get_flattened_data(), key=lambda c: lum(c))
            bg = px[len(px) // 2] if px else (128, 128, 128)
            col = [it['fill'][i] * it['a'] + bg[i] * (1 - it['a']) for i in range(3)]
            cr = ratio(col, bg)
            caps = it['txt'] == it['txt'].upper()
            label = caps and len(it['txt']) <= 24
            need_fs = MIN_CAPS if caps else MIN_MIXED
            if it['scale']: need_fs = 7.5
            need_cr = MIN_CONTRAST_LABEL if label or it['fs'] >= 18.5 else MIN_CONTRAST
            probs = []
            if it['unlit'] or it['deco']: need_cr = 1.5
            if it['fs'] < need_fs and not it['deco']: probs.append(f"size {it['fs']:.1f}px < {need_fs}")
            if cr < need_cr: probs.append(f"contrast {cr:.1f} < {need_cr}")
            s = it['svg']
            if it['box'][0] < s[0] - .5 or it['box'][2] > s[2] + .5 or it['box'][1] < s[1] - .5 or it['box'][3] > s[3] + .5: probs.append("outside the player")
            it['cr'] = cr
            if probs: bad.setdefault(it['id'], []).append(f"   {it['txt'][:34]!r:38} {it['fs']:.1f}px  {', '.join(probs)}")
        # overlaps between visible texts of one player
        by = {}
        for it in items:
            if it['visible'] and not it['deco']: by.setdefault(it['id'], []).append(it)
        for k, lst in by.items():
            for i in range(len(lst)):
                for j in range(i + 1, len(lst)):
                    A, B = lst[i]['box'], lst[j]['box']
                    ix = min(A[2], B[2]) - max(A[0], B[0]); iy = min(A[3], B[3]) - max(A[1], B[1])
                    if ix > 1.5 and iy > .3 * min(A[3] - A[1], B[3] - B[1]) and lst[i]['txt'] != lst[j]['txt']:
                        bad.setdefault(k, []).append(f"   overlap: {lst[i]['txt'][:20]!r} and {lst[j]['txt'][:20]!r}")
        ids = sorted({it['id'] for it in items})
        total = 0
        for k in ids:
            n = len(bad.get(k, [])); total += n
            print(f"{k:14} {'OK' if not n else str(n) + ' problems'}")
            for line in bad.get(k, [])[:40]: print(line)
        print(f"\n{total} problems in {len(ids)} players/forms; {len(items)} texts checked", "errors:" if errs else "", errs[:3])
        await b.close()
    sys.exit(1 if total or errs else 0)
asyncio.run(main())
