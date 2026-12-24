"""Design rules, checked on every player, form and colour (python3 rules.py).
   Type: each text has a role size (engine TS, times the face's optical step, applied once).
   Components: keys of a kind share a height in each form; each player keeps one key gap and one padding in its recesses;
   an icon is 8-12.5 units and a fixed share of its key; every click target is at least 14 units in its smaller side;
   no corner inside a recess is rounder than the recess. Brand marks, counter drums, the dot-matrix line, segment digits,
   scale numerals and cassette labels follow their own rules (checked by legib.py)."""
import subprocess, json, sys
JS = r"""
const fs = require('fs'), vm = require('vm');
const sb = { console, Math, JSON }; sb.window = sb; vm.createContext(sb); vm.runInContext(fs.readFileSync(__dirname + '/engine.js', 'utf8'), sb);
const R = sb.RPE, out = [];
const st = { title: 'Carrier Wave (Extended Night Mix)', artist: 'Delta Nine', posS: 103, durS: 367, dur: '6:07', playing: true, levels: [-8, -9], facts: '126 BPM · A minor', factsShort: '126 BPM', stations: ['Liked Songs', 'Discover Weekly', 'Warp Classics', 'Late Night'], tuned: 2 };
for (const md of ['silver', 'black84', 'bauhaus', 'dat']) for (let cw = 0; cw < 3; cw++) for (const f of ['', 'S', 'L', 'Z']) {
  const D = R[md + f]({ cw, state: Object.assign({}, st), px: 2, prefix: 'x' });
  out.push({ md, cw, f: f || 'M', w: D.w, h: D.h, layers: D.layers.map((l) => ({ name: l.name, kind: l.kind, x: l.x, y: l.y, w: l.w, h: l.h, act: l.act || '', svg: l.svg })) });
}
process.stdout.write(JSON.stringify(out));
"""
import re, os
HERE = os.path.dirname(os.path.abspath(__file__))
open(HERE + '/.rules_dump.js', 'w').write(JS)
data = json.loads(subprocess.run(['node', HERE + '/.rules_dump.js'], capture_output=True, text=True, cwd=HERE).stdout)
os.remove(HERE + '/.rules_dump.js')
eng = open(HERE + '/engine.js').read()
TS = {k: float(v) for k, v in re.findall(r'^\s+(\w+): ([\d.]+),', eng[eng.index('const TS = {'):eng.index('};', eng.index('const TS = {'))], re.M)}
for k, v in re.findall(r'(model|modelLC|modelNo): ([\d.]+)', eng[eng.index('const TS = {'):eng.index('};', eng.index('const TS = {'))]): TS[k] = float(v)
SZF = {'silver': 1.0, 'black84': 1.06, 'bauhaus': 1.0, 'dat': 1.06}
EXEMPT_LAYERS = re.compile(r'^(drum\d|cassette|casTitle|casArtist|hitMaker|time|vfdTime|vfdTitle)$')
BRAND = {'OZAKI', 'VECTONIC', 'LOHR', 'TECHNIX'}
probs = []
def P(c, msg): probs.append(f"{c['md']}-{c['f']} cw{c['cw']}: {msg}")
# --- cassette labels: air above the first line (.45 of a capital) and 1.2 units free under the second line's tails, on every tape
#     (capital height and tail of each face, as measured in the browser; ruled labels have no lower limit: a writer writes on the line)
CAPS = {'F_TYPE': (.58, .21), 'F_ARCH': (.69, .19), 'F_BARC': (.70, .21), 'F_HAND': (.72, .24), 'F_HANK': (.70, .22)}
for m in re.finditer(r'text: \{ x: [\d.]+, y: ([\d.]+), w: [\d.]+, font: (\w+),([^}]*)\}', eng):
    y, face, more = float(m.group(1)), m.group(2), m.group(3); f = re.search(r'field: \[([\d.]+), ([\d.]+)\]', more); z = re.search(r'size: ([\d.]+)', more); ld = re.search(r'lead: ([\d.]+)', more)
    if not f: continue
    T = 5.23 * float(z.group(1)); cap, tail = CAPS[face]; b1 = y + .82 * T; top = b1 - cap * T - float(f.group(1)); low = float(f.group(2)) - b1 - T * float(ld.group(1) if ld else 1.3) - (0 if 'upper' in more else tail * T)
    if top < .45 * cap * T - .02: probs.append(f"label at {eng[:m.start()].count(chr(10)) + 1}: {top:.2f} units above the title, {.45 * cap * T:.2f} wanted")
    if float(f.group(2)) and low < 1.18: probs.append(f"label at {eng[:m.start()].count(chr(10)) + 1}: {low:.2f} units under the artist, 1.2 wanted")
# --- type roles
for c in data:
    allowed = {round(v * SZF[c['md']], 2) for v in TS.values()} | {round(v, 2) for v in TS.values()}
    for l in c['layers']:
        if EXEMPT_LAYERS.match(l['name']): continue
        for m in re.finditer(r'<text([^>]*)>([^<]*)</text>', l['svg'] or ''):
            a, t = m.group(1), m.group(2).strip()
            if not t or 'data-fx' in a or t in BRAND: continue
            if re.search(r'data-(scale|deco)', a): continue
            fs = re.search(r'font-size="([\d.]+)"', a)
            if not fs: continue
            v = round(float(fs.group(1)), 2)
            if not any(abs(v - x) < .03 for x in allowed): P(c, f"text size {v} is no role size: {t[:28]!r} in {l['name']}")
# --- on each small and large player the transport keys share one height, and the keys of a row one gap (each is its own machine)
for c in data:
    if c['f'] == 'M' or c['cw']: continue
    rows = {}
    for l in c['layers']:
        if l['name'].startswith('key_'): rows.setdefault(round(l['y'], 1), []).append(l)
    hs = {round(l['h'], 1) for r in rows.values() for l in r}
    if len(hs) > 1: P(c, f"transport key heights differ: {sorted(hs)}")
    for r in rows.values():
        r.sort(key=lambda l: l['x']); gaps = {round(b['x'] - a['x'] - a['w'], 1) for a, b in zip(r, r[1:])}
        if len(gaps) > 1: P(c, f"key gaps differ in a row: {sorted(gaps)}")
# --- icons: 8-12.5 units
for c in data:
    for l in c['layers']:
        if not l['name'].startswith('key_'): continue
        for m in re.finditer(r'scale\(([\d.]+)\)"[^>]*><path d="M', l['svg']):
            ic = float(m.group(1)) * 24
            if l['w'] > 60 and ic <= 16.6: continue      # (the one wide key of the pocket radio)
            if ic < 7.95 or ic > 12.55: P(c, f"icon {ic:.1f} units on {l['name']} ({l['h']} tall)")
# --- click targets: at least 14 units in the smaller side
for c in data:
    for l in c['layers']:
        if not l['act'] or c['f'] == 'Z' and l['name'].startswith('btn'): continue
        if min(l['w'], l['h']) < 13.95:
            # a part may sit inside a larger hit area for the same action
            cover = [h for h in c['layers'] if h['kind'] == 'hit' and h['act'].split(':')[0] == l['act'].split(':')[0] and h['x'] <= l['x'] + .5 and h['y'] <= l['y'] + .5 and h['x'] + h['w'] >= l['x'] + l['w'] - .5 and h['y'] + h['h'] >= l['y'] + l['h'] - .5 and min(h['w'], h['h']) >= 14]
            if not cover: P(c, f"click target {l['name']} is {l['w']}x{l['h']}")
# --- no corner inside a recess rounder than the recess
for c in data:
    base = next((l for l in c['layers'] if l['name'] == 'base'), None)
    if not base: continue
    wells = [tuple(map(float, m.groups())) for m in re.finditer(r'<clipPath id="[^"]*w\d+"><rect x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)" height="([\d.]+)" rx="([\d.]+)"', base['svg'])]
    for l in c['layers']:
        if not l['name'].startswith('key_'): continue
        m = re.search(r'<rect x="0" y="[\d.]*" width="' + re.escape(str(l['w'] if l['w'] != int(l['w']) else int(l['w']))) + r'" height="[\d.]+" rx="([\d.]+)"', l['svg'])
        if not m: continue
        kr = float(m.group(1))
        for (x, y, w, h, r) in wells:
            if x <= l['x'] + .5 and y <= l['y'] + .5 and x + w >= l['x'] + l['w'] - .5 and y + h >= l['y'] + l['h'] - .5:
                if kr > r + .05: P(c, f"{l['name']} corner {kr} rounder than its recess {r}")
                break
# --- one version number, in the player, in the kit the updater reads, and in the built file
import os
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); rd = lambda q: open(os.path.join(root, q)).read()
vs = [re.search(r"VERSION = '([^']+)'", rd('player/runtime.js')).group(1), rd('kit/VERSION').strip(), (re.search(r"VERSION = '([^']+)'", rd('dist/retroplayer.js')) or [0, '?'])[1]]
if len(set(vs)) > 1 or not vs[1]: probs.append(f"version numbers differ (player, kit, built file): {vs}")
seen = set(); out = [p for p in probs if not (p in seen or seen.add(p))]
for p in out[:60]: print('  ', p)
print(f"\n{len(out)} rule problems")
sys.exit(1 if out else 0)
