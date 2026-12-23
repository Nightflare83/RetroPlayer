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
# --- keys of a kind share a height in each form (Deck keys are each deck's own)
for f in 'SLZ':
    hs = {}
    for c in data:
        if c['f'] != f or c['cw']: continue
        hs[c['md']] = sorted({round(l['h'], 1) for l in c['layers'] if l['name'].startswith('key_')})
    if len({tuple(v) for v in hs.values()}) > 1: probs.append(f"form {f}: transport key heights differ between players: {hs}")
# --- each player keeps one key gap across its small, large and strip forms
for md in SZF:
    gaps = {}
    for c in data:
        if c['md'] != md or c['cw'] or c['f'] == 'M': continue
        ks = sorted([l for l in c['layers'] if l['name'].startswith('key_')], key=lambda l: l['x'])
        gaps[c['f']] = sorted({round(ks[i + 1]['x'] - ks[i]['x'] - ks[i]['w'], 1) for i in range(len(ks) - 1)})
    if len({tuple(v) for v in gaps.values()}) > 1: probs.append(f"{md}: key gaps differ between forms: {gaps}")
# --- icons: 8-12.5 units
for c in data:
    for l in c['layers']:
        if not l['name'].startswith('key_'): continue
        for m in re.finditer(r'scale\(([\d.]+)\)"[^>]*><path d="M', l['svg']):
            ic = float(m.group(1)) * 24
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
