/* The studio: the players' 3D mode. The decks were modelled and rendered once, every lamp on its own (player/3d); here
   those pictures are added up again as light really adds up, each lamp as strong as the settings say, the metal takes
   its colour and its brushing, the print its light, and a film curve turns the sum into a picture. It is worked out when
   something changes, never while nothing does: only the two hubs are redrawn as they turn. */
(function (G) {
'use strict';
const K = 1.72, CX = 33.656, CY = 63.132, CW_ = 100.4, CH_ = 63.8, HUBS = [[28.8, 27.6], [71.6, 27.6]];
const EYE = 1600, CASR = [CX - 3, CY - 3, CW_ * K + 6, CH_ * K + 6];
// the camera stands in front of the middle of the deck, 1600 units away: what lies deeper is drawn a little nearer the middle
const deep = (z) => EYE / (EYE - z), px_ = (x, z) => 280 + (x - 280) * deep(z), py_ = (y, z) => 125 + (y - 125) * deep(z), HZ = -9.4, PZ = -10.2, RZ = -14, SZ = -5.5;
const lin = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }, hex = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16)));
/* what each colourway is made of: the tints of its parts, how much the brushing shows, how far the lens is opened, how
   strong the soft light over it is. bare: bright metal, whose streaks need no taming */
const BTNS = [[386, 13, 90.4, 16.4], [485, 13, 42.6, 16.4]], BTNR = BTNS.map((r) => [r[0] + 14, ...r.slice(1)]), BARE = { bare: true, open: .62, amb: .92 };
/* Lohr's small keys stand in trays of the case's own paint, so each key is a zone of its own: the outline of its cap as the camera sees it, with
   the side it shows towards the middle (from what stands out of the tray, 2.2, down to its floor, -3.4) */
const caps = (list, W, H) => list.map(([x, y, w]) => { const s = (v, m, z) => m + (v - m) * deep(z), a = [2.2, -3.4].map((z) => [s(x + .25, W / 2, z), s(y + .2, H / 2, z), s(x + w - .25, W / 2, z), s(y + 13.6, H / 2, z)]), l = Math.min(a[0][0], a[1][0]), t = Math.min(a[0][1], a[1][1]); return ['btn', [l, t, Math.max(a[0][2], a[1][2]) - l, Math.max(a[0][3], a[1][3]) - t, 2]]; });
const row6 = (x, y) => [[x, y, 20], [x + 21, y, 20], [x + 42, y, 20], [x + 64, y, 18], [x + 86, y, 18], [x + 105, y, 18]], row3 = (x, y) => [0, 20, 40].map((d) => [x + d, y, 18]);
const enamel = (body, key, knob, lid, more) => Object.assign({ face: hex(body), key: hex(key), btn: hex(key), knob: hex(knob), door: hex(lid), play: hex('#e2521f'), grain: 0, bare: true, open: .80, amb: 1, gloss: .8 }, more);
const DT = G.RPE.DG, BS = G.RPE.BAY[0], BX = (x) => G.RPE.BAY[1] + x * BS, BY = (y) => G.RPE.BAY[2] + y * BS;      // the Technix: its keys, and where its transport stands (engine.js)
const BRASS = [1.85, 1.24, .55], COPPER = [2.25, 1.02, .5];
// the Technix's motor: through the six holes of its rotor (turned by deg, clockwise) the copper shows
const rotor = (deg) => [0, 1, 2, 3, 4, 5].map((i) => { const a = (i * 60 + deg) * Math.PI / 180; return [BX(43 + 7.21 * Math.cos(a)), BY(112 + 7.21 * Math.sin(a)), 1.66 * BS, COPPER]; });
const DECK = {
  // cas: how far this deck's cassette lies from Vectonic's. door: its picture, and its outline [x, y, w, h, r].
  // zones: [the tint, a rectangle or a circle]; everything else that takes a tint is the face
  black84: { led: .55, low: .4, cas: [0, 0], door: [15, 39, 210, 156], out: [17.05, 41.05, 205.9, 151.9, 5], logo: [18, 13, 66, 17], zones: BTNR.map((r) => ['btn', r]), pane: .86, room: 1, finish: [
    { face: [.052, .0545, .060], door: [.043, .045, .050], btn: [.078, .081, .088], logo: [.80, .815, .84], grain: .105, open: 1, amb: 1 },
    { face: [.58, .59, .605], door: [.36, .37, .385], btn: [.60, .61, .625], logo: [.030, .032, .036], bare: true, grain: .050, open: .62, amb: .92, bay: .8 },
    { face: [.072, .0615, .0535], door: [.058, .050, .0435], btn: [.103, .089, .078], logo: [.93, .88, .82], grain: .10, open: 1, amb: 1 },
    { face: [.079, .091, .106], door: [.063, .073, .085], btn: [.110, .126, .145], logo: [1.04, 1.07, 1.11], grain: .10, open: 1, amb: 1 } ] },
  silver: { led: .3, lens: true, cas: [11, 0], door: [18, 38, 226, 156], out: [19.65, 39.65, 222.7, 152.7, 5.2], zones: [...BTNR.map((r) => ['btn', r]), ['key', [21, 204, 314, 32]], ['key', [258, 150, 88, 24]], ['key', [362, 150, 88, 24]], ['knob', [500, 164, 31.6]]], pane: .88, room: 1, finish: [
    Object.assign({ face: [.50, .51, .525], door: [.60, .61, .625], btn: [.66, .67, .685], key: [.66, .67, .685], knob: [.60, .61, .625], grain: .085, bay: .8 }, BARE),
    Object.assign({ face: [.525, .447, .335], door: [.54, .454, .335], btn: [.66, .575, .43], key: [.66, .575, .43], knob: [.60, .48, .30], grain: .075, bay: .8 }, BARE),
    { face: [.060, .064, .071], door: [.088, .093, .102], btn: [.125, .130, .140], key: [.125, .130, .140], knob: [.215, .222, .238], grain: .10, open: 1, amb: 1 },
    { face: [.045, .062, .095], door: [.060, .080, .118], btn: [.40, .41, .425], key: [.40, .41, .425], knob: [.36, .37, .385], grain: .09, open: .92, amb: 1, soft: true } ] },
  bauhaus: { cas: [198, -15], door: [218, 34, 200, 138], out: [220.65, 36.65, 194.7, 132.7, 5.2], two: true, led: .26, lens: true, zones: [...caps([[3, 20], [25, 20], [47, 20], [71, 18], [102, 18], [122, 18]].map(([d, w]) => [385 + d, 14, w]), 560, 250), ...[0, 2, 3, 4, 5].map((i) => ['key', [222.35 + 33.4 * i, 209.35, 24.3, 24.3, 2.1]]), ['play', [255.75, 209.35, 24.3, 24.3, 2.1]], ['knob', [495, 92, 31.6]]], pane: .90, room: 2.1, finish: [
    enamel('#d9d5cb', '#e6e1d6', '#e6e3db', '#e0dcd2'), enamel('#3c3a39', '#555352', '#575554', '#464443', { open: 1, dark: true, gloss: .04 }), enamel('#aebaa0', '#d8dfcd', '#cfd7c3', '#b9c4ab', { tinted: true, gloss: .6 }), enamel('#9fb2c0', '#d2dbe1', '#c8d2da', '#abbdca', { tinted: true, gloss: .6 }) ] },
  dat: { cs: [BX(73.2), BY(20), 1.2 * BS], cas: [0, 0], zones: [...DT.keys.map(([, x, w]) => ['key', [x - .4, DT.keyY - .6, w + .8, DT.keyH + .6]]), ...[0, 1, 2, 3].map((i) => ['key', [15.6 + 62 * i, DT.rowY - .5, 58.8, DT.rowH + 1]]), ...BTNS.map((r) => ['btn', [r[0] - 114, r[1] + DT.rowY - 14, r[2], r[3]]])], room: 1, lamp: [.84, .93, 1.05], led: .30, bay: 2.1, bed: 7, smoke: [BX(14), BY(14), 206 * BS, 140 * BS, 5 * BS, [.20, .213, .232]], pane2: .62, hue: [[...DT.jack, 7.4, [1.55, 1.10, .52]], ...[[43, 112, 15.3, COPPER, 11.75], [43, 112, 3.25, BRASS], [187, 112.4, 6.9, BRASS], [117, 118, 4.05, BRASS, 1.8]].map(([x, y, a, c, b]) => [BX(x), BY(y), a * BS, c, b && b * BS])], finish: [
    { face: [.118, .121, .127], key: [.184, .188, .196], btn: [.192, .196, .204], grain: .10, open: 1, amb: 1, top: 1.45 },
    { face: [.50, .425, .30], key: [.57, .49, .355], btn: [.57, .49, .355], grain: .075, bare: true, open: .80, amb: .92 },
    { face: [.142, .115, .089], key: [.212, .174, .137], btn: [.212, .174, .137], grain: .075, open: 1, amb: .95, top: 1.7, tray: [.110, .090, .071] },
    { face: [.0285, .0291, .0308], key: [.060, .061, .0655], btn: [.070, .071, .076], grain: .11, open: 1.05, amb: 1.05 } ] },
};
/* the three other sizes: the same finishes on the forms of player/3d/forms.py. Each is an entry of its own (silverS ...),
   with its own pictures and its own places of what takes a tint */
for (const md of Object.keys(DECK)) for (const f of 'SLZ') {
  const D = DECK[md], lohr = md === 'bauhaus', soft = md === 'black84', dat = md === 'dat', X = G.RPE.FORMDEF[md + f], btn = [], W = X.win;
  { const [x, y] = X.tools; btn.push([x - 1, y - 1, X.mini ? 60 : 125, 16.4]); }
  if (X.tune) { const [x, y] = X.tune; btn.push([x - 1, y - 1, 104, 16.4]); }
  const keys = soft ? [] : [...X.keys, ...(X.vol || []), ...(X.pads || [])].map(([n, x, y, w, h]) => [lohr && /^play/.test(n) ? 'play' : 'key', [x, y, w, h, 2]]);
  DECK[md + f] = Object.assign({}, D, { W: X.W, H: X.H, cs: null, door: null, out: null, hue: null, smoke: null, bed: 1, bay: 1, logo: soft && X.logo ? [X.logo[0] - 2, X.logo[1] - 13, 66, 17] : null, lowIn: X.beds.map((b) => b.slice(0, 4)), sheetH: X.strip || X.H,
    zones: [...(lohr ? caps([...(X.mini ? row3 : row6)(...X.tools), ...(X.tune ? [[X.tune[0], X.tune[1], 56], [X.tune[0] + 58, X.tune[1], 44]] : [])], X.W, X.H) : btn.map((r) => ['btn', r])), ...keys, ...(dat ? [] : X.knobs.map(([x, y, d]) => ['knob', [x, y, d / 2 + (lohr ? .3 : 1)]]))],
    finish: D.finish.map((F) => Object.assign({}, F, soft ? { key: F.btn, knob: F.btn.map((v) => v * 1.7) } : null)) });
  if (W) {      // a small player with a cassette: cs is where that lies in its window (x, y, units to a millimetre); the window never opens
    const k = X.cas, cw = dat ? 73 : CW_, ch = dat ? 54 : CH_; Object.assign(DECK[md + f], { cs: [W[0] + (W[2] - cw * k) / 2, W[1] + (W[3] - ch * k) / 2, k] }, dat ? null : { door: [W[0] - 2, W[1] - 2, W[2] + 4, W[3] + 4], out: [W[0] + .35, W[1] + .35, W[2] - .7, W[3] - .7, 4.7] });
    if (dat) Object.assign(DECK[md + f], { smoke: [...W, 4, [.52, .54, .57]], bay: 1.5 });
  }
}
// where this player's cassette lies on the screen, for pictures rendered in the deck's place: pixels to a unit there, and how far off (x, y)
const seat = (dk, q, dat) => { const c = dk.cs; if (!c) return [q, dat ? 0 : dk.cas[0] * q, dat ? 0 : dk.cas[1] * q]; const z = q * c[2] / (dat ? DK : K); return [z, c[0] * q - (dat ? DX : CX) * z, c[1] * q - (dat ? DY : CY) * z]; };
/* the cassettes: which moulding, the plastic's colour, how much light it lets through */
const SHELL = {
  maruno: { cls: 'O1' }, umi: { cls: 'O1' }, nordIvory: { cls: 'O1' }, vecSAX: { cls: 'O2' }, nordBlack: { cls: 'O3' }, nordOrange: { cls: 'O3' }, nordGrey: { cls: 'O4' },
  akita: { cls: 'C1', tint: [.70, .435, .222] }, vecClear: { cls: 'C2', tint: [.90, .955, .96] }, rubin: { cls: 'C2', tint: [.46, .31, .20] }, kestrel: { cls: 'C2', tint: [.42, .46, .45] }, kaido: { cls: 'C3', tint: [.60, .63, .66] },
};
const WOUND = { ferric: [.27, .145, .085], chrome: [.115, .072, .054], metal: [.088, .090, .096] }, RUN = { ferric: [.20, .105, .06], chrome: [.10, .062, .045], metal: [.075, .077, .082] };
const HUBC = { white: [.92, .895, .84], cream: [.80, .735, .635], black: [.07, .07, .074] };
const SRGB = new Float32Array(256); for (let i = 0; i < 256; i++) SRGB[i] = lin(i);
/* the film: a soft shoulder, so highlights roll off instead of burning out, and a toe that keeps black black.
   Looked up by the square root of the light, so there are enough steps in the dark */
const FN = 4096, FMAX = 9, FILM = new Float32Array(FN + 1), FK = FN / Math.sqrt(FMAX);
for (let i = 0; i <= FN; i++) { const x = Math.pow(i / FN, 2) * FMAX * .92, y = x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), t = Math.min(1, y); FILM[i] = 255 * (t <= .0031308 ? t * 12.92 : 1.055 * Math.pow(t, 1 / 2.4) - .055); }
const film = (x) => FILM[x <= 0 ? 0 : x >= FMAX ? FN : Math.sqrt(x) * FK | 0];
/* a fine, even grain of half a step, the same everywhere: it hides the steps of eight bits, and cannot itself be seen */
const DN = 128, DITH = new Float32Array(DN * DN);
{ let s = 7; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647, a = new Float32Array(DN * DN); for (let i = 0; i < a.length; i++) a[i] = rn(); // high-passed, so that no clumps are left
  for (let y = 0; y < DN; y++) for (let x = 0; x < DN; x++) { let m = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) m += a[((y + j) & 127) * DN + ((x + i) & 127)]; DITH[y * DN + x] = Math.max(-.85, Math.min(.85, (a[y * DN + x] - m / 9) * 1.35)); } }

// the light that the film turns into this value (0 to 255): for what must come out in exactly its own colour
const unfilm = (v) => { let a = 0, b = FN; while (b - a > 1) { const m = a + b >> 1; if (FILM[m] < v) a = m; else b = m; } return Math.pow(b / FN, 2) * FMAX; };
/* a small bulb behind a coloured lens, laid over the picture of the panel (im). n: where the render saw the lens shine; its
   middle is hot, its body the lamp's own colour, its edge darker, and a breath of its light lies on the metal round it */
function lens(d, w, h, q, n, c, glow, quiet) {
  let X = 0, Y = 0, t = 0; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const v = Math.min(1, n[i] / 5); if (v > .2) { X += v * x; Y += v * y; t += v; } } if (!t) return; X /= t; Y /= t;
  const R = Math.sqrt(t / Math.PI), hot = c.map((v, i) => v + ([255, 243, 222][i] - v) * (quiet ? .38 : .66)), far = 3.6 * q, sm = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  for (let y = 0, i = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, i++, k += 4) {
    const r = Math.sqrt((x + .5 - X) ** 2 + (y + .5 - Y) ** 2), m = Math.min(1, n[i] / 4), e = Math.min(1, (Math.min(x, y, w - 1 - x, h - 1 - y) + .5) / (1.5 * q));
    if (m < 1 && r < R + far) { const f = Math.max(0, 1 - Math.max(0, r - R * .9) / far), g = .27 * Math.min(1.5, glow) * f * f * e; for (let j = 0; j < 3; j++) d[k + j] += (255 - d[k + j]) * g * c[j] / 255 + (g > .004 ? DITH[((y & 127) * DN + ((x + 31 * j) & 127))] * .6 : 0); }
    if (m > 0) { const u = r / R, a = 1 - sm(.12, .72, u), b = .25 * sm(.6, 1.02, u); for (let j = 0; j < 3; j++) d[k + j] += ((c[j] + (hot[j] - c[j]) * a) * (1 - b) - d[k + j]) * m; }
  }
}
// is what shines there a small round lamp, or a bar?
function dotty(n, w, h, q) { let a = w, b = 0, c = h, d = 0; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (n[i] > 2) { if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; } const W = b - a + 1, H = d - c + 1; return W > 0 && H > 0 && Math.max(W, H) < 6 * q && Math.max(W, H) < 1.5 * Math.min(W, H) + 1; }
/* a bar of light behind a coloured window: the lamp's own colour, never washed out to white, a little paler along its middle, and a breath of it on
   what lies round it */
function bar(d, w, h, q, n, c, glow) {
  for (let i = 0, k = 0; i < w * h; i++, k += 4) {
    const x = i % w, y = (i - x) / w, m = Math.min(1, n[i] / 3), e = Math.min(1, (Math.min(x, y, w - 1 - x, h - 1 - y) + .5) / (1.5 * q)); if (!(n[i] > .004)) continue;
    const g = (1 - m) * Math.min(.34, n[i] * .5) * Math.min(1.5, glow) * e, top = .16 * Math.max(0, Math.min(1, (n[i] - 5) / 4));
    for (let j = 0; j < 3; j++) { d[k + j] += (255 - d[k + j]) * g * c[j] / 255; d[k + j] += (c[j] + (255 - c[j]) * top - d[k + j]) * m; }
  }
}
/* the picture packs: one for each deck, one for the compact cassettes, one for the DAT cassettes. A pack is read when it is
   first needed and kept (they are packed small) until the 3D mode is switched off (drop) */
const PACKS = {}, idOf = (o) => o.model + (o.form && o.form !== 'M' ? o.form : ''), need = (md) => (/[SLZ]$/.test(md) ? [md, ...(DECK[md].cs ? [md === 'datS' ? 'dtapes' : 'tapes'] : []), md.slice(0, -1) + 'U'] : [md, md === 'dat' ? 'dtapes' : 'tapes', md + 'U']), has = (md) => need(md).every((n) => PACKS[n] && PACKS[n].img);
const LIVE = /^(d?hub_|[tm]_|[up]_|b_mask$|i_amb$)/;
function read(n, base, doc) {
  if (PACKS[n]) return PACKS[n].wait;
  const p = PACKS[n] = {}; let whole, broke; p.all = new Promise((ok, no) => { whole = ok; broke = no; }); p.all.catch(() => {});
  return p.wait = new Promise((ok, no) => {
    const s = doc.createElement('script'); s.src = base + n + '.js'; s.onload = () => { s.remove(); G.__RETRO_3D && G.__RETRO_3D[n] ? ok() : no(new Error('3D pictures: empty')); }; s.onerror = () => { s.remove(); no(new Error('3D pictures: not found')); }; (doc.head || doc.documentElement).appendChild(s);
  }).then(async () => {
    const P = G.__RETRO_3D[n], img = {}; delete G.__RETRO_3D[n];      // once unpacked, the text is not needed
    // what turns or lies in the drawer must be there at once; the rest is unpacked beside it (all): a picture that was kept from last time does not need it
    const now = [], rest = [];
    for (const [k, [r, max, url]] of Object.entries(P.img)) {
      const i = new Image(); i.src = url; (LIVE.test(k) ? now : rest).push(i.decode());
      const g = /_(mask|t|a)$/.test(k) ? 1 : 2.4, lut = new Float32Array(256); for (let v = 0; v < 256; v++) lut[v] = Math.pow(v / 255, g) * max;
      img[k] = { i, r, lut };
    }
    Promise.all([...now, ...rest]).then(whole, broke); await Promise.all(now);
    Object.assign(p, { keys: P.keys, hub: P.hub, knob: P.knob, gears: P.gears, motor: P.motor, ui: P.ui, img });
  }).catch((e) => { delete PACKS[n]; broke(e); throw e; });
}
const all = (md) => Promise.all(need(md).map((n) => (PACKS[n] ? PACKS[n].all : Promise.reject(new Error('3D pictures: gone')))));
const load = (md, base, doc) => Promise.all(need(md).map((n) => read(n, base, doc))).then(() => true);
const drop = () => { for (const n in PACKS) delete PACKS[n]; VIEW.md = null; VIEW.x = null; TRAY.clear(); dropPlanes(); HAIR = null; };
// one deck with its cassettes, for a whole job: a job that is still running when the player changes keeps its own pictures
const VIEW = { md: null, x: null };
function view(o) { const id = idOf(o); if (o.V) return o.V; if (VIEW.md === id) return VIEW.x; const [a, b] = need(id).map((n) => PACKS[n]), dk = DECK[id]; VIEW.md = id; return VIEW.x = { md: id, dk, W: dk.W || 560, H: dk.H || 250, img: Object.assign({}, b && b.img, a.img), keys: a.keys, knob: a.knob, gears: a.gears, motor: a.motor, hub: b && b.hub }; }
// lets the page draw a frame between two pieces of work (a timer would be held back in a hidden window)
const BR = [], CH = new MessageChannel(); CH.port1.onmessage = () => { const f = BR.shift(); if (f) f(); };
const breathe = () => new Promise((r) => { BR.push(r); CH.port2.postMessage(0); });
const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
let scratch = null;
/* when the whole deck is lit anew, its pictures are brought to the size in use once and kept until a moment after: every
   key then takes its part from them, which is far quicker than fetching each from the large originals */
const PLANE = { V: null, q: 0, m: {}, br: [], t: null };
const dropPlanes = () => { PLANE.V = null; PLANE.m = {}; PLANE.br = []; };
async function warm(o, q, alive) {
  const V = view(o), a = { L: 'L', C: 'C', R: 'R' }[o.from] || 'L', w = Math.round(V.W * q), h = Math.round(V.H * q);
  if (PLANE.V !== V || PLANE.q !== q) { dropPlanes(); PLANE.V = V; PLANE.q = q; }
  clearTimeout(PLANE.t); PLANE.t = setTimeout(dropPlanes, 4000);
  for (const n of ['b_amb', 'b_' + a, 'b_damb', 'b_d' + a, 'b_mask', 'b_vfd', 'i_amb', 'i_' + a, 'i_vfd']) {
    if (!V.img[n] || PLANE.m[n]) continue;
    const p = bytes(V, n, 0, 0, w, h, q); if (PLANE.V === V && PLANE.q === q) PLANE.m[n] = { d: p.d, w, h };
    await breathe(); if (alive && !alive()) return;
  }
}
/* one picture's values over a rectangle of the deck (x, y in output pixels, q pixels to a unit), one byte per pixel */
function bytes(V, n, x0, y0, w, h, q, at) {
  const m = V.img[n], r = at || m.r, P = !at && PLANE.V === V && PLANE.q === q && PLANE.m[n];
  if (P && x0 >= 0 && y0 >= 0 && x0 + w <= P.w && y0 + h <= P.h) {
    if (x0 === 0 && w === P.w) return { d: P.d.subarray(y0 * w, (y0 + h) * w), l: m.lut };
    const o = new Uint8Array(w * h); for (let y = 0; y < h; y++) o.set(P.d.subarray((y0 + y) * P.w + x0, (y0 + y) * P.w + x0 + w), y * w); return { d: o, l: m.lut };
  }
  if (!scratch || scratch.width < w || scratch.height < h) { scratch = cvs(Math.max(w, scratch ? scratch.width : 0), Math.max(h, scratch ? scratch.height : 0)); scratch.x = scratch.getContext('2d', { willReadFrequently: true }); }
  const c = scratch.x; c.globalCompositeOperation = 'copy'; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
  c.drawImage(m.i, r[0] * q - x0, r[1] * q - y0, r[2] * q, r[3] * q);
  const d = c.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h); for (let i = 0, j = 1; i < o.length; i++, j += 4) o[i] = d[j]; return { d: o, l: m.lut };
}
/* light print on a dark ground. Its soft edge is blended here in real light, where half covered already looks nearly full: the letters
   would come out fat, with a spur under every round one. So a light letter's edge is thinned (never its middle, nor a print that is faint as a whole) */
function fine(p, w, h) {
  const src = new Uint8Array(w * h); let any = 0; for (let i = 0, k = 3; i < src.length; i++, k += 4) any |= src[i] = p[k]; if (!any) return p;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const a = src[i]; if (!a || a > 250) continue; const k = i * 4; if (.3 * p[k] + .59 * p[k + 1] + .11 * p[k + 2] < 130) continue;
    let m = a; for (let v = y ? -1 : 0; v <= (y < h - 1 ? 1 : 0); v++) for (let u = x ? -1 : 0; u <= (x < w - 1 ? 1 : 0); u++) { const n = src[i + v * w + u]; if (n > m) m = n; }
    if (m > a) p[k + 3] = m * Math.pow(a / m, 1.8);
  }
  return p;
}
function pixels(c, x, y, w, h) { return c.getContext('2d', { willReadFrequently: true }).getImageData(x, y, w, h).data; }
/* brushing: hairlines of three lengths laid along the metal, worked out line by line */
const hash = (y) => { let t = Math.imul(y ^ 0x5bd1e995, 0x27d4eb2d); t ^= t >>> 15; t = Math.imul(t, 0x85ebca6b); return (t ^ t >>> 13) >>> 0 || 1; };
function brushLine(o, at, y, w, q) {
  let s = hash(y + 11), a = 0, b = 0, c = 0; const rn = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296 - .5; };
  const ka = Math.exp(-1 / (26 * q)), kb = Math.exp(-1 / (5 * q)), kc = Math.exp(-1 / (.9 * q)), na = Math.sqrt(1 - ka * ka) * 3.4, nb = Math.sqrt(1 - kb * kb) * 3.4, nc = Math.sqrt(1 - kc * kc) * 3.4;
  a = rn() * 3.4; b = rn() * 3.4;
  for (let x = 0; x < w; x++) { a = a * ka + rn() * na; b = b * kb + rn() * nb; c = c * kc + rn() * nc; o[at + x] = a * .58 + b * .34 + c * .16; }
}

// a turned part has its hairlines in rings: one value for every half pixel of its radius
let RING = null;
function turnedLines(q) { if (RING && RING.q === q) return RING.l; const l = new Float32Array(Math.ceil(120 * q)); brushLine(l, 0, 40961, l.length, .8 * q); RING = { q, l }; return l; }

/* the settings as lamps: [name, red, green, blue] */
const mixT = (a, b, f, o) => { for (let i = 0; i < 3; i++) o[i] = a[i] + (b[i] - a[i]) * f; return o; };
function lamps(o) {
  const dk = o.V ? o.V.dk : DECK[idOf(o)], F = dk.finish[o.cw] || dk.finish[0], w = { cool: -1, neutral: 0, warm: 1 }[o.warm] || 0, tone = (r, g, b) => [r * (1 + .085 * w), g * (1 + .012 * w), b * (1 - .13 * w)];
  const am = o.light * F.open * F.amb * 1.12, st = o.refl * F.open * Math.pow(o.light, .5) * (F.gloss || 1), s = tone(1, .996, .985), a = tone(1, .994, .982), ang = { L: 'L', C: 'C', R: 'R' }[o.from] || 'L', gl = o.L.map((v) => SRGB[v] * o.glow);
  return { F, dk, ang, amb: a.map((v) => v * am), strip: s.map((v) => v * st * .8), flat: s.map((v) => v * o.light * F.open * .55), sheen: .20, room: a.map((v) => v * am * .045), bay: (dk.lamp || [1, .90, .74]).map((v) => v * 3.1 * o.bay * (F.bay || 1) * (dk.bay || 1)), glow: gl };
}
// the tint of every pixel of a line: 0 the face, else a zone's number; cv: how much of the pixel lies in it, so a zone's edge is never a stair
function zoning(dk, F, aged) {
  const Z = dk.zones.filter(([t]) => F[t]), T = [F.face, ...Z.map(([t]) => F[t])];
  return { T, line(id, cv, v, x0, w, q) { id.fill(0); for (let i = 0; i < Z.length; i++) {
    const r = Z[i][1], round = r.length === 3, c = round ? r[2] : r[4] || 0, hw = round ? c : r[2] / 2, hh = round ? c : r[3] / 2, mx = round ? r[0] : r[0] + hw, my = round ? r[1] : r[1] + hh, dy = Math.abs(v - my) - hh + c, out = (dy - c) * q; if (out >= .5) continue;
    const x1 = Math.max(0, Math.floor((mx - hw) * q - x0 - 1)), x2 = Math.min(w - 1, Math.ceil((mx + hw) * q - x0 + 1)), flat = hw * q - c * q - 1;
    for (let x = x1; x <= x2; x++) {
      const px = Math.abs(x + x0 + .5 - mx * q); let e; if (px < flat) e = out; else { const dx = px / q - hw + c; e = (dx > 0 && dy > 0 ? Math.sqrt(dx * dx + dy * dy) : Math.max(dx, dy)) * q - c * q; }
      const k = .5 - e; if (k <= 0) continue; id[x] = i + 1; cv[x] = k < 1 ? k : 1;
    }
  } } };
}
// a colour printed on it: the ink's own colour under the light that falls there
function inkOver(px, k, r, g, b, er, eg, eb, out) { const al = px[k + 3] / 255; if (!al) { out[0] = r; out[1] = g; out[2] = b; return; } const m = 1 - al; out[0] = r * m + al * SRGB[px[k]] * er; out[1] = g * m + al * SRGB[px[k + 1]] * eg; out[2] = b * m + al * SRGB[px[k + 2]] * eb; }
// anodised metal scatters what it mirrors: its brightest streak levels off, so the lettering on it stays readable
const TOP = [.05, .075], level = (F, t, r, g, b) => { if (F.bare || t[1] > .2) return 1; const l = 5 * (.2126 * t[0] * r + .7152 * t[1] * g + .0722 * t[2] * b), p = (t === F.face ? 1 : .72) * (F.top || 1), a = TOP[0] * p, e = l - a; return e <= 0 ? 1 : (a + e / (1 + e / (TOP[1] * p))) / l; };
/* the lamp stands on one side, so the far end of a wide player would fall into the dark, and keys of one row look like keys of
   two materials. The broad fall-off is taken back to what the eye allows (OFF, as a logarithm: some eight steps of L*),
   the streaks keep their place. A factor for every column of the deck, or null. p: the light at some places across */
const OFF = .34, FALL = new WeakMap();
function evenly(p, off, wide) {
  const n = p.length, at = p.map((v, i) => [i, v]).filter(([i, v]) => v > 0 && i > n * .025 && i < n * .975).map(([i, v]) => [i, Math.log(v)]); if (at.length < 4) return null;
  // the broad course: a straight line through what lies near, the nearer the more
  const S = p.map((_, i) => { let a = 0, b = 0, c = 0, d = 0, e = 0; for (const [j, v] of at) { const x = (j - i) / n, w = Math.exp(-x * x / (2 * wide * wide)); a += w; b += w * x; c += w * x * x; d += w * v; e += w * x * v; } const q = a * c - b * b; return q > 1e-9 ? (d * c - b * e) / q : d / a; }), on = S.slice(at[0][0], at[at.length - 1][0] + 1), lo = Math.min(...on), hi = Math.max(...on), k = Math.max(0, 1 - off / (hi - lo)), m = on.reduce((a, b) => a + b, 0) / on.length;
  return k > .02 ? S.map((v) => Math.exp(-k * (Math.max(lo, Math.min(hi, v)) - m))) : null;
}
function fall(V, LA) {
  if (LA.dk.two) return null; const key = V.img.b_amb, id = LA.ang + (LA.strip[1] / LA.amb[1]).toFixed(2); let c = FALL.get(key); if (!c) FALL.set(key, c = {}); if (id in c) return c[id];
  const q = 128 / V.W, w = 128, h = Math.round(V.H * q), A = bytes(V, 'b_amb', 0, 0, w, h, q), S = bytes(V, 'b_' + LA.ang, 0, 0, w, h, q), M = bytes(V, 'b_mask', 0, 0, w, h, q), p = [];
  for (let x = 0; x < w; x++) { const l = []; for (let y = 1; y < h - 1; y++) { const i = y * w + x; if (M.d[i] > 250) l.push(A.l[A.d[i]] * LA.amb[1] + S.l[S.d[i]] * LA.sheen * LA.strip[1]); } p.push(l.length < 3 ? 0 : l.sort((a, b) => a - b)[l.length >> 1]); }
  return c[id] = evenly(p, OFF, .13);
}
// that factor at x units
const fallAt = (f, V, X) => { if (!f) return 1; const p = X / V.W * f.length - .5, i = Math.max(0, Math.min(f.length - 2, Math.floor(p))), t = Math.max(0, Math.min(1, p - i)); return f[i] * (1 - t) + f[i + 1] * t; };
const LT = [0, 0, 0], ZT = [0, 0, 0], LN0 = new Float32Array(16384);
const E = (V, x0, y0, w, h, q, LA) => ({ a: bytes(V, 'i_amb', x0, y0, w, h, q), s: bytes(V, 'i_' + LA.ang, x0, y0, w, h, q), v: V.img.i_vfd ? bytes(V, 'i_vfd', x0, y0, w, h, q) : null, b: V.img.i_bay ? bytes(V, 'i_bay', x0, y0, w, h, q) : null });
/* a piece of the front, w x h pixels from x0, y0. src: which pictures (b_ as it stands, k_ keys pressed, n_ the knob turned),
   at: where they lie; ink: the print over it; cards: the rectangles where the print is a card behind glass, lamp: that card's
   own lamps are on; up: the still picture it melts into at its edges */
function area(V, o, q, LA, x0, y0, w, h, { src = 'b_', at = () => null, ink = null, cards = null, lamp = false, up = null, turned = null, hues: more = null } = {}) {
  const { F, dk } = LA, im = new ImageData(w, h), d = im.data, get = (n) => bytes(V, src + n, x0, y0, w, h, q, at(src + n)), two = dk.two, ga = F.grain * Math.min(1.15, .55 + q * .14), lg = dk.logo;
  const A = get('amb'), S = get(LA.ang), DA = two ? get('damb') : null, DS = two ? get('d' + LA.ang) : null, V_ = V.img.b_vfd && V.img[src + 'vfd'] ? get('vfd') : null, M = two ? null : bytes(V, 'b_mask', x0, y0, w, h, q), br = V.img.b_bay && V.img.b_bay.r, B = br && src === 'b_' && y0 + h > br[1] * q && y0 < (br[1] + br[3]) * q && x0 + w > br[0] * q && x0 < (br[0] + br[2]) * q ? bytes(V, 'b_bay', x0, y0, w, h, q) : src === 't_' || src === 'm_' ? get('bay') : null;
  const e = ink ? E(V, x0, y0, w, h, q, LA) : null, own = PLANE.V === V && PLANE.q === q ? PLANE.br : null, id = new Uint8Array(w), cv = new Float32Array(w), Z = zoning(dk, F), tmp = [0, 0, 0], U = up && ['amb', LA.ang, ...(two ? ['damb', 'd' + LA.ang] : [])].map((n) => bytes(V, 'b_' + n, x0, y0, w, h, q));
  const [ar, ag, ab] = LA.amb, [sr, sg, sb] = LA.strip, [fr, fg, fb] = LA.flat, [gr, gg, gb] = LA.glow.map((v) => v * 70), [b0, b1, b2] = LA.bay.map((v) => v * (dk.bed || 1)), [r0, r1, r2] = LA.room, hue = dk.hue && [...dk.hue, ...(more || (dk.smoke ? rotor(0) : []))], ring = turned && ga ? turnedLines(q) : null, sm = dk.smoke, st = sm && sm[5], sheet = dk.pane2 && (V.md === 'dat' ? DT.glassH : dk.sheetH || V.H), low = dk.low && (dk.lowIn || [[0, 150, 1e3, 1e3]]), fo = fall(V, LA), fc = fo && Float32Array.from({ length: w }, (_, x) => fallAt(fo, V, (x0 + x + .5) / q)), mel = 1.8 * q, old = o.aged && two && !F.dark ? (F.tinted ? .4 : 1) : 0, dirt = o.aged ? (e ? e.a : bytes(V, 'i_amb', x0, y0, w, h, q)) : null;
  for (let y = 0; y < h; y++) {
    const Y = y0 + y, u = Y / q, inL = lg && u > lg[1] && u < lg[1] + lg[3], hues = hue && hue.filter((c) => Math.abs(u - c[1]) < c[2]), lows = low && low.filter((c) => u > c[1] && u < c[1] + c[3]), inLow = (x) => { for (const c of lows) if (x > c[0] && x < c[0] + c[2]) return true; return false; }, row = cards && cards.filter((c) => u >= c[1] && u < c[1] + c[3]), ye = old * (.155 - .035 * u / V.H); let line = own ? own[Y] : LN0; if (ga && (!own || !line)) { const n = own ? Math.round(V.W * q) : x0 + w; line = new Float32Array(n); brushLine(line, 0, Y, n, q); if (own) own[Y] = line; } if (!line) line = LN0; Z.line(id, cv, (Y + .5) / q, x0, w, q);
    for (let x = 0, i = y * w, k = i * 4; x < w; x++, i++, k += 4) {
      const X = (x0 + x) / q; let a = A.l[A.d[i]], s = S.l[S.d[i]], da = 0, ds = 0, r, g, b, t = Z.T[id[x]]; if (id[x] && cv[x] < 1) t = mixT(F.face, t, cv[x], ZT); const v = V_ ? V_.l[V_.d[i]] * (low && inLow(X) ? dk.low : 1) : 0, bv = B ? B.l[B.d[i]] : 0;
      if (two) { da = DA.l[DA.d[i]]; ds = DS.l[DS.d[i]]; }
      if (U) { const f = Math.min(1, (Math.min(x, w - 1 - x) + .5) / mel) * Math.min(1, (Math.min(y, h - 1 - y) + .5) / mel); if (f < 1) { a += (U[0].l[U[0].d[i]] - a) * (1 - f); s += (U[1].l[U[1].d[i]] - s) * (1 - f); if (two) { da += (U[2].l[U[2].d[i]] - da) * (1 - f); ds += (U[3].l[U[3].d[i]] - ds) * (1 - f); } } }      // beside the key the well melts into the still picture
      if (fc) { a *= fc[x]; s *= fc[x]; }
      if (two) {
        const y1 = ye && Z.T[id[x]] !== F.play ? ye : 0, tb = t[2] * (1 - y1 * 1.15), tg = t[1] * (1 - y1 * .35), tr = t[0] * (1 - y1 * .12);
        r = a * ar + s * sr + (da * ar + ds * fr) * tr; g = a * ag + s * sg + (da * ag + ds * fg) * tg; b = a * ab + s * sb + (da * ab + ds * fb) * tb;
        if (dirt && id[x] === 0) { const f = Math.min(1, Math.max(0, .86 - dirt.l[dirt.d[i]] / .66) * 1.35) * .3; r *= 1 - f * .62; g *= 1 - f * .74; b *= 1 - f; }
      } else {
        let m = M.d[i] / 255, lf = 1; const il = inL && X < lg[0] + lg[2] && X > lg[0]; if (il) { lf = Math.max(0, 2 * m - 1); t = mixT(F.logo, F.face, lf, LT); m = Math.min(1, m * 2); }
        if (sheet && u < sheet && m < .5) s *= dk.pane2; s *= 1 - m * (1 - LA.sheen); r = a * ar + s * sr + v * gr + bv * b0; g = a * ag + s * sg + v * gg + bv * b1; b = a * ab + s * sb + v * gb + bv * b2;
        if (low && m < .5 && inLow(X)) { const l = .2126 * r + .7152 * g + .0722 * b, e = l - .09; if (e > 0) { const f = (.09 + e / (1 + e / .17)) / l; r *= f; g *= f; b *= f; } }      // so do the rubber keys
        if (m > 0) { const z = 1 - m; r += m * r0; g += m * r1; b += m * r2; const n = (1 + (dirt && id[x] ? ga * .55 : ga) * (ring ? .8 * ring[Math.min(ring.length - 1, Math.sqrt((X - turned[0]) ** 2 + (u - turned[1]) ** 2) * q * 2 | 0)] : line[x0 + x])) * (il ? 1 + (level(F, F.face, r, g, b) - 1) * lf : level(F, t, r, g, b)); r *= z + m * t[0] * 5 * n; g *= z + m * t[1] * 5 * n; b *= z + m * t[2] * 5 * n;
          if (dirt) { const face = id[x] === 0, c = face ? Math.min(1, Math.max(0, .86 - dirt.l[dirt.d[i]] / .62) * 1.35) : 0, f = m * (.05 + c * .55 * (1.12 - .24 * line[x0 + x] * (ga ? .5 : 0))); r *= 1 - f * .62; g *= 1 - f * .74; b *= 1 - f; } }
      }
      if (sm && inside(sm, X, u)) { r *= st[0]; g *= st[1]; b *= st[2]; }
      if (hues) for (const c of hues) { const e2 = (X - c[0]) ** 2 + (u - c[1]) ** 2; if (e2 < c[2] * c[2] && !(c[4] && e2 < c[4] * c[4])) { r *= c[3][0]; g *= c[3][1]; b *= c[3][2]; } }
      if (ink && ink[k + 3]) {
        const fe = fc ? fc[x] : 1, ea = e.a.l[e.a.d[i]] * fe, es = e.s.l[e.s.d[i]] * fe, wr = 1 + .25 * ga * line[x0 + x], eb = e.b ? e.b.l[e.b.d[i]] : 0; let R = (ea * ar + es * (two ? fr : sr)) * wr + eb * b0, V1 = (ea * ag + es * (two ? fg : sg)) * wr + eb * b1, Q = (ea * ab + es * (two ? fb : sb)) * wr + eb * b2;
        if (row && row.length && row.some((c) => X >= c[0] && X < c[0] + c[2])) { const al = ink[k + 3] / 255; if (lamp) { const f = lamp(X, u); const z = .16; R = Math.min(R, 1.2) * z + f * lamp.c[0]; V1 = Math.min(V1, 1.2) * z + f * lamp.c[1]; Q = Math.min(Q, 1.2) * z + f * lamp.c[2]; } r += al * SRGB[ink[k]] * R; g += al * SRGB[ink[k + 1]] * V1; b += al * SRGB[ink[k + 2]] * Q; }      // behind glass: the card's light comes through what the glass mirrors
        else { if (!two && SRGB[ink[k + 1]] < .08) { R *= .5; V1 *= .5; Q *= .5; } else if (sheet && u > sheet) { const l = V1 / ag, f = l < 1 ? (1 - (1 - l) * .2) / l : 1; R *= f; V1 *= f; Q *= f; }      // (the light print on the Technix's strip stays readable where less light falls)
          inkOver(ink, k, r, g, b, R, V1, Q, tmp); r = tmp[0]; g = tmp[1]; b = tmp[2]; }
      }
      const dt = DITH[(Y & 127) * DN + ((x0 + x) & 127)]; d[k] = film(r) + dt + .5; d[k + 1] = film(g) + dt + .5; d[k + 2] = film(b) + dt + .5; d[k + 3] = 255;
    }
  }
  return im;
}
const inside = (r, x, y) => { const a = Math.min(x - r[0], r[0] + r[2] - x), b = Math.min(y - r[1], r[1] + r[3] - y), c = r[4]; return a > 0 && b > 0 && (a > c || b > c || (c - a) * (c - a) + (c - b) * (c - b) < c * c); };
// the light as it is behind the smoked glass
const behind = (LA) => { const t = LA.dk.smoke && LA.dk.smoke[5], m = (v) => v.map((x, i) => x * t[i]); return t ? Object.assign({}, LA, { amb: m(LA.amb), strip: m(LA.strip), bay: m(LA.bay), room: m(LA.room), flat: m(LA.flat) }) : LA; };
/* the whole front. ink: a canvas of the same size with the lettering, or null; cards: where that is a card behind glass */
async function body(o, q, ink, alive, cards) {
  const V = view(o), LA = lamps(o), w = Math.round(V.W * q), h = Math.round(V.H * q), out = cvs(w, h), cx = out.getContext('2d'), BAND = Math.max(12, Math.round(5e4 / w));
  for (let y0 = 0; y0 < h; y0 += BAND) {
    const bh = Math.min(BAND, h - y0); cx.putImageData(area(V, o, q, LA, 0, y0, w, bh, { ink: ink ? fine(pixels(ink, 0, y0, w, bh), w, bh) : null, cards }), 0, y0);
    if (alive) { await breathe(); if (!alive()) return null; }
  }
  return out;
}
const pxOf = (r, q) => { const x = Math.round(r[0] * q), y = Math.round(r[1] * q); return [x, y, Math.round((r[0] + r[2]) * q) - x, Math.round((r[1] + r[3]) * q) - y]; };
/* one key's place in the front, pressed or not, its lamp lit or not (L: the lamp's colour, else the player's own) */
function cell(o, q, rect, down, lit, L, cap, go) {
  const V = view(o), LA = lamps(o), [x0, y0, w, h] = pxOf(rect, q), st = V.keys.find((k) => rect[0] >= k[0] - .01 && rect[0] + rect[2] <= k[0] + k[2] + .01 && rect[1] >= k[1] - .01 && rect[1] + rect[3] <= k[1] + k[3] + .01), at = (n) => { const r = V.img[n].r; return [st[0], st[1] - st[4], r[2], r[3]]; };
  const ln = down ? 'l_dn' : 'l_up', out = cvs(w, h);
  out.getContext('2d').putImageData(area(V, o, q, LA, x0, y0, w, h, { src: down ? 'k_' : 'b_', at: down ? at : undefined, up: down, }), 0, 0);
  if (lit) { const c = out.getContext('2d'), im = c.getImageData(0, 0, w, h), N = bytes(V, ln, x0, y0, w, h, q, at(ln)), n = Float32Array.from(N.d, (v) => N.l[v]); (LA.dk.lens || dotty(n, w, h, q) ? lens : bar)(im.data, w, h, q, n, L || o.L, o.glow, LA.dk.two || !LA.dk.lens); c.putImageData(im, 0, 0); }
  return down && cap ? sunk(LA, out, cap.map((v, i) => (i < 2 ? v - [x0, y0][i] / q : v)), go * (down > 1 ? 1.35 : 1), q, { black84: .55, bauhaus: .3, silver: -.2 }[o.model] || 0, LA.dk.two && rect[3] < 18) : out;
}
/* a key that is down, as the eye sees it from a little above: its cap has gone down in its opening, the opening's upper edge
   throws its shadow on it, and less light reaches its face. cap: where it stands when it is up (units, in this picture) */
function sunk(LA, pic, [x, y, w, h], go, q, e, tray) {
  const c = cvs(pic.width, pic.height), g = c.getContext('2d'), d = Math.max(1, Math.round(go * q)), X = (x + e) * q, Y = (y + e) * q, W = (w - 2 * e) * q, H = (h - e + .1) * q, r = (2.1 - e) * q, deep = Math.min(2.4, .9 + go * .75) * q; g.drawImage(pic, 0, 0);
  const box = (dy, hh) => { g.beginPath(); g.roundRect(X, Y + dy, W, hh, r); };
  // the well behind the cap's upper edge: dark
  g.save(); g.beginPath(); g.roundRect(X, Y, W, H, r); g.clip(); const k = g.createLinearGradient(0, Y, 0, Y + d + 1.2 * q); const sh = tray ? LA.F.face.map((v) => film(v * LA.amb[1] * .30) | 0) : [6, 6, 7]; k.addColorStop(0, `rgba(${sh},.96)`); k.addColorStop(1, `rgba(${sh},.86)`);      // (Lohr's small keys stand in painted trays: there it is the paint in the key's shadow)
  g.fillStyle = k; g.fillRect(X, Y, W, d + 2 * q);
  // the cap itself, lower by its travel, cut off by the opening's lower edge
  box(d, H + 4 * q); g.clip(); g.drawImage(pic, 0, d);
  g.fillStyle = 'rgba(0,0,0,.075)'; g.fillRect(X, Y, W, H);
  const s = g.createLinearGradient(0, Y + d, 0, Y + d + deep); s.addColorStop(0, 'rgba(0,0,0,.46)'); s.addColorStop(.35, 'rgba(0,0,0,.24)'); s.addColorStop(.7, 'rgba(0,0,0,.07)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(X, Y + d, W, deep);
  const side = { L: 1, R: -1 }[LA.ang]; if (side) { const x0 = side > 0 ? X : X + W, z = g.createLinearGradient(x0, 0, x0 + side * deep * .7, 0); z.addColorStop(0, 'rgba(0,0,0,.26)'); z.addColorStop(.5, 'rgba(0,0,0,.08)'); z.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = z; g.fillRect(X, Y + d, W, H); }
  g.restore(); return c;
}
/* a card behind glass with its own lamps on (a meter's face). ink: its print, a canvas of the same size */
function card(o, q, rect, ink) {
  const V = view(o), LA = lamps(o), [x0, y0, w, h] = pxOf(rect, q), out = cvs(w, h), [rx, ry, rw, rh] = rect;
  // two small bulbs behind the lower edge, run under their voltage: the paper is brightest just below the scale's arc and falls
  // into a warm dusk towards the upper corners. c: what the light must be for the paper to come out in that colour
  const L = o.L[0] < 250 ? o.L.map((v, i) => v + ([255, 190, 110][i] - v) * .5) : o.L, PAPER = [243, 233, 208], c = [1, 1.010, .905].map((p, i) => unfilm(241 * Math.min(1, .94 + .06 * o.glow) * (.65 * p + .35 * L[i] / 255)) / SRGB[PAPER[i]] * .86), lamp = (X, u) => { const x = (X - rx) / rw - .5, y = (u - ry) / rh - .60, k = x * x / .34 + y * y / (y < 0 ? .42 : 1.1); return Math.exp(-k * 1.05); }; lamp.c = c;
  out.getContext('2d').putImageData(area(V, o, q, LA, x0, y0, w, h, { ink: pixels(ink, 0, 0, w, h), cards: [rect], lamp }), 0, 0); return out;
}
/* the volume knob turned to deg: its knurls look the same again after one of them has passed, so a few positions are all
   there are; the light stays where it is */
const knobAt = (o, deg) => { const [n, st] = view(o).knob; return ((Math.round(deg / (st / n)) % n) + n) % n; };
function knob(o, q, rect, i, rad, name = 'n_') {
  const V = view(o), LA = lamps(o), [x0, y0, w, h] = pxOf(rect, q), n = V.knob[0], out = cvs(w, h), c = out.getContext('2d');
  c.putImageData(area(V, o, q, LA, x0, y0, w, h, { src: name, turned: [rect[0] + rect[2] / 2, rect[1] + rect[3] / 2], at: (k) => { const r = V.img[k].r; return [r[0], r[1] - i * r[3] / n, r[2], r[3]]; } }), 0, 0);
  c.globalCompositeOperation = 'destination-in'; c.beginPath(); c.arc((rect[0] + rect[2] / 2) * q - x0, (rect[1] + rect[3] / 2) * q - y0, rad * q, 0, 7); c.fill(); return out;
}
/* the Technix's loading gears (or, of: 'motor', its reel motor) in position i of all there are, with the plate behind them */
function gears(o, q, rect, i, of = 'gears') {
  const V = view(o), LA = lamps(o), [x0, y0, w, h] = pxOf(rect, q), n = V[of], mot = of === 'motor', out = cvs(w, h), k = ((i % n) + n) % n;
  out.getContext('2d').putImageData(area(V, o, q, LA, x0, y0, w, h, { src: mot ? 'm_' : 't_', hues: mot ? rotor(k * 2) : null, at: (m) => { const r = V.img[m].r; return [r[0], r[1] - k * r[3] / n, r[2], r[3]]; } }), 0, 0);
  // the outermost pixels may reach past the picture's edge into nothing or into the next position; the deck below shows the same there
  const c = out.getContext('2d'); c.globalCompositeOperation = 'destination-in'; c.fillRect(2, 2, w - 4, h - 4); return out;
}
/* a small part that slides: a picture of its own with its shadow. name: c (a cap), post, roller, arm; high: how far above
   the front it stands (the shadow falls that much further off, and softer) */
function sprite(o, q, name, tint, flat, high) {
  const V = view(o), LA = behind(lamps(o)), I = V.img, r = I[name + '_a'].r, w = Math.ceil(r[2] * q), h = Math.ceil(r[3] * q), x0 = r[0] * q, y0 = r[1] * q, get = (n) => (I[name + '_' + n] ? bytes(V, name + '_' + n, x0, y0, w, h, q) : null), A = get('amb'), S = get(LA.ang), B = get('bay'), DA = get('damb'), DS = get('d' + LA.ang), M = get('a'), c = cvs(w, h), cx = c.getContext('2d'), im = cx.createImageData(w, h), d = im.data, t = tint && LA.F[tint], v = (p, i) => (p ? p.l[p.d[i]] : 0), C = [0, 0, 0];
  for (let i = 0, k = 0; i < w * h; i++, k += 4) {
    const al = M.d[i]; if (!al) continue; const z = 255 / al, a = v(A, i) * z, s = v(S, i) * z, b = v(B, i) * z, da = v(DA, i) * z, ds = v(DS, i) * z;
    for (let j = 0; j < 3; j++) C[j] = DA ? a * LA.amb[j] + s * LA.strip[j] + (da * LA.amb[j] + ds * LA.flat[j]) * t[j] : t ? (a * LA.amb[j] + s * LA.strip[j] * LA.sheen + LA.room[j]) * t[j] * 5 : a * LA.amb[j] + s * LA.strip[j] + b * LA.bay[j];
    d[k] = film(C[0]) + .5; d[k + 1] = film(C[1]) + .5; d[k + 2] = film(C[2]) + .5; d[k + 3] = al;
  }
  cx.putImageData(im, 0, 0); const at = { pic: c, x: r[0], y: r[1], w: w / q, h: h / q }; if (flat) return at; const out = cvs(w, h), g = out.getContext('2d'), u = high || 1; g.shadowColor = `rgba(0,0,0,${high ? (.62 - .05 * u).toFixed(2) : .55})`; g.shadowBlur = 1.8 * q * (high ? .6 + u * .4 : 1); g.shadowOffsetY = 1.1 * q * u; g.shadowOffsetX = ({ L: .8, C: 0, R: -.8 })[LA.ang] * q * u; g.drawImage(c, 0, 0); at.pic = out; return at;
}
/* the light on a round label that turns: it lies over the label and stands still, dark where little falls, a breath of white
   where there is more than its print was drawn for */
function shade(o, q, rect) {
  const V = view(o), LA = lamps(o), [x0, y0, w, h] = pxOf(rect, q), e = E(V, x0, y0, w, h, q, LA), c = cvs(w, h), cx = c.getContext('2d'), im = cx.createImageData(w, h), d = im.data, C = .30, own = film(C);
  for (let y = 0, i = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, i++, k += 4) { const f = film(C * (e.a.l[e.a.d[i]] * LA.amb[1] + e.s.l[e.s.d[i]] * LA.flat[1])) / own, n = DITH[(y & 127) * DN + (x & 127)] + .5; if (f < 1) d[k + 3] = (1 - f) * 255 + n; else { d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = Math.min(.3, (f - 1) * .45) * 255 + n; } }
  cx.putImageData(im, 0, 0); cx.globalCompositeOperation = 'destination-in'; cx.beginPath(); cx.arc(w / 2, h / 2, w / 2 - .3 * q, 0, 7); cx.fill(); return c;
}
// what the player's own glass mirrors in one place of it, to lie over a picture that stands behind it (the cover)
function pane(o, q, rect) {
  const V = view(o), LA = lamps(o), [x0, y0, w, h] = pxOf(rect, q), A = bytes(V, 'b_amb', x0, y0, w, h, q), S = bytes(V, 'b_' + LA.ang, x0, y0, w, h, q), k = LA.strip[1] * (LA.dk.pane2 || 1), c = cvs(w, h), im = new ImageData(w, h), d = im.data;
  for (let y = 0, i = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, i++, j += 4) { d[j] = d[j + 1] = d[j + 2] = 255; d[j + 3] = Math.max(0, film(A.l[A.d[i]] * LA.amb[1] + S.l[S.d[i]] * k) + DITH[((y0 + y) & 127) * DN + ((x0 + x) & 127)] + .5); }
  c.getContext('2d').putImageData(im, 0, 0); return c;
}
/* what a sheet of glass mirrors, to lie over things that move behind it: white, as dense as the light is strong */
function glass(o, q, rad) {
  const V = view(o), LA = lamps(o), r = V.img.g_amb.r, [x0, y0, w, h] = pxOf(r, q), A = bytes(V, 'g_amb', x0, y0, w, h, q), S = bytes(V, 'g_' + LA.ang, x0, y0, w, h, q), c = cvs(w, h), cx = c.getContext('2d'), im = cx.createImageData(w, h), d = im.data;
  for (let y = 0, i = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, i++, k += 4) { const v = A.l[A.d[i]] * LA.amb[1] + S.l[S.d[i]] * LA.strip[1] * (LA.dk.pane2 || 1); d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = Math.max(0, film(v) * .8 + DITH[(y & 127) * DN + (x & 127)] + .5); }
  cx.putImageData(im, 0, 0); cx.globalCompositeOperation = 'destination-in'; cx.beginPath(); cx.roundRect(0, 0, w, h, rad * q); cx.fill(); return c;
}
/* the closed door with the cassette behind its pane. art: a canvas of the cassette's own print (100.4 x 63.8 mm);
   t: {id, d (the tape's data), radii (mm), runs (the tape's path)}. Returns the picture and what the turning hubs need */
async function door(o, q, art, t, alive) {
  const V = view(o), LA = lamps(o), { F, dk } = LA, two = dk.two, room = dk.room, [z, ox, oy] = seat(dk, q), [x0, y0, w, h] = pxOf(dk.door, q), out = cvs(w, h), cx = out.getContext('2d');      // the cassette is worked out where Vectonic has it; z, ox, oy: how large and how far away this player's lies
  const [ar, ag, ab] = LA.amb, [sr, sg, sb] = LA.strip, [br_, bg_, bb_] = LA.bay, ga = F.grain * .9 * Math.min(1.15, .55 + q * .14), N3 = w * h * 3, acc = new Float32Array(N3);
  const V0 = V;
  { // the door itself: its frame, its pane with what is mirrored in it, the dark holder behind
    const get = (n) => bytes(V, 'd_' + n, x0, y0, w, h, q), A = get('amb'), S = get(LA.ang), B = two ? null : get('bay'), M = two ? null : get('mask'), DA = two && get('damb'), DS = two && get('d' + LA.ang), full = new Float32Array(x0 + w), fo = fall(V, LA), t = F.door.slice(); if (two && o.aged && !F.dark) { const e = F.tinted ? .07 : .17; t[0] *= 1 - e * .12; t[1] *= 1 - e * .35; t[2] *= 1 - e * 1.15; }
    if (two) for (let i = 0, k = 0; i < w * h; i++, k += 3) { const a = A.l[A.d[i]], s = S.l[S.d[i]], da = DA.l[DA.d[i]], ds = DS.l[DS.d[i]]; for (let j = 0; j < 3; j++) acc[k + j] = a * LA.amb[j] + s * LA.strip[j] + (da * LA.amb[j] + ds * LA.flat[j]) * t[j]; }
    else for (let y = 0, i = 0, k = 0; y < h; y++) { brushLine(full, 0, 7000 + y, x0 + w, q); for (let x = 0; x < w; x++, i++, k += 3) { const m = M.d[i] / 255, fe = fo ? fallAt(fo, V0, (x0 + x + .5) / q) : 1, a = A.l[A.d[i]] * fe, s = S.l[S.d[i]] * fe * (1 - m * (1 - LA.sheen)), b = B.l[B.d[i]] * .8; let R = a * ar + s * sr + b * br_, V = a * ag + s * sg + b * bg_, Z = a * ab + s * sb + b * bb_; if (m > 0) { const z = 1 - m; R += m * LA.room[0]; V += m * LA.room[1]; Z += m * LA.room[2]; const n = (1 + ga * full[x0 + x]) * level(F, F.door, R, V, Z); R *= z + m * F.door[0] * 5 * n; V *= z + m * F.door[1] * 5 * n; Z *= z + m * F.door[2] * 5 * n; } acc[k] = R; acc[k + 1] = V; acc[k + 2] = Z; } }
  }
  if (alive) { await breathe(); if (!alive()) return null; }
  const C = SHELL[t.id] || SHELL.vecClear, d = t.d, cl = C.cls[0] === 'C', c1 = Math.round(CASR[0] * z + ox), r1 = Math.round(CASR[1] * z + oy), cw = Math.round((CASR[0] + CASR[2]) * z + ox) - c1, ch = Math.round((CASR[1] + CASR[3]) * z + oy) - r1, c0 = c1 - ox, r0 = r1 - oy, get = (n) => bytes(V, n, c0, r0, cw, ch, z), at = (n, r) => bytes(V, n, c0, r0, cw, ch, z, r);
  const I = get(cl ? 'inC_amb' : 'inO_amb'), Ib = get(cl ? 'inC_bay' : 'inO_bay'), T = get('s_' + C.cls + '_t'), Sa = get('s_' + C.cls + '_amb'), Sc = get('s_' + C.cls + '_C'), Sb = get('s_' + C.cls + '_bay'), Da = cl ? null : get('s_' + C.cls + '_damb'), Db = cl ? null : get('s_' + C.cls + '_dbay'), Ea = get('ci_amb'), Ec = get('ci_C'), Eb = get('ci_bay');
  // the wound tape on both reels, cut to their size, and the straight runs of tape in a clear shell
  const mk = cvs(cw, ch), mx = mk.getContext('2d', { willReadFrequently: true }), hubAt = HUBS.map(([x, y]) => [px_(CX + x * K, PZ) * z - c0, py_(CY + y * K, PZ) * z - r0]);
  mx.fillStyle = '#f00'; HUBS.forEach((_, i) => { mx.beginPath(); mx.arc(hubAt[i][0], hubAt[i][1], t.radii[i] * K * z * deep(PZ), 0, 7); mx.fill(); });
  const wind = pixels(mk, 0, 0, cw, ch); let runs = null;
  if (cl && t.runs) { mx.globalCompositeOperation = 'copy'; mx.setTransform(K * z * deep(RZ), 0, 0, K * z * deep(RZ), px_(CX, RZ) * z - c0, py_(CY, RZ) * z - r0); mx.strokeStyle = '#f00'; mx.lineWidth = .62; mx.lineJoin = 'round'; mx.stroke(new Path2D(t.runs)); mx.setTransform(1, 0, 0, 1, 0, 0); runs = pixels(mk, 0, 0, cw, ch); }
  const pr = V.img.pack_amb.r, packs = HUBS.map(([x]) => { const r = [pr[0] + (x - HUBS[0][0]) * K * deep(PZ), pr[1], pr[2], pr[3]]; return [at('pack_amb', r), at('pack_bay', r)]; });
  const hr = V.img.hub_a.r, tw = WOUND[d.tape] || WOUND.ferric, tr = RUN[d.tape] || RUN.ferric, sh = (d.shell || [200, 200, 200]).map((v) => SRGB[v]), tint = C.tint, met = C.cls === 'C3', ap = art ? fine(pixels(art, 0, 0, cw, ch), cw, ch) : null;
  const half = (hubAt[0][0] + hubAt[1][0]) / 2, under = new Float32Array(cw * ch * 3), Tr = new Float32Array(cw * ch * 3), Ad = new Float32Array(cw * ch * 3), tmp = [0, 0, 0], paneT = dk.pane;
  const cEdge = 2.6 * z;
  for (let y = 0, i = 0, k = 0; y < ch; y++) { if (alive && y && !(y & 31)) { await breathe(); if (!alive()) return null; } for (let x = 0; x < cw; x++, i++, k += 3) {
    let ia = I.l[I.d[i]], ib = Ib.l[Ib.d[i]]; ia *= (cl ? .72 : .42) * room; ib *= cl ? .8 : .6;
    let r = ia * ar + ib * br_, g = ia * ag + ib * bg_, b = ia * ab + ib * bb_;
    if (runs && runs[i * 4 + 3]) { const m = runs[i * 4 + 3] / 255, e = Ea.l[Ea.d[i]] * .75 * room, e2 = Eb.l[Eb.d[i]] * .4; r += m * (tr[0] * (e * ar + e2 * br_) - r); g += m * (tr[1] * (e * ag + e2 * bg_) - g); b += m * (tr[2] * (e * ab + e2 * bb_) - b); }
    const wm = wind[i * 4 + 3] / 255;
    if (wm) { const p = packs[x < half ? 0 : 1], a = p[0].l[p[0].d[i]] * 5 * room, s = p[1].l[p[1].d[i]] * 5; r += wm * (tw[0] * (a * ar + s * br_) - r); g += wm * (tw[1] * (a * ag + s * bg_) - g); b += wm * (tw[2] * (a * ab + s * bb_) - b); }
    under[k] = r; under[k + 1] = g; under[k + 2] = b;
    const th = T.l[T.d[i]], sa = Sa.l[Sa.d[i]], sc = Sc.l[Sc.d[i]], sB = Sb.l[Sb.d[i]]; let R = sa * ar + sc * sr * .8 + sB * br_, V = sa * ag + sc * sg * .8 + sB * bg_, Z = sa * ab + sc * sb * .8 + sB * bb_, t0 = th, t1 = th, t2 = th;
    if (cl) { if (met) { R *= .46; V *= .475; Z *= .5; } else { const m = .35; R *= m + (1 - m) * tint[0]; V *= m + (1 - m) * tint[1]; Z *= m + (1 - m) * tint[2]; } if (th < .985) { t0 *= tint[0]; t1 *= tint[1]; t2 *= tint[2]; } }
    else { R *= .42; V *= .42; Z *= .42; const a = Da.l[Da.d[i]] * .8 * room, s = Db.l[Db.d[i]] * .8; R += sh[0] * (a * ar + s * br_ + sc * 0); V += sh[1] * (a * ag + s * bg_); Z += sh[2] * (a * ab + s * bb_); }
    if (ap) { const al = ap[i * 4 + 3] / 255; if (al) { const up = y > 0 ? ap[(i - cw) * 4 + 3] : 0, dn = y < ch - 1 ? ap[(i + cw) * 4 + 3] : 0, ed = 1 + (dn - up) / 255 * .22, ea = Ea.l[Ea.d[i]] * .62 * room * ed, ec = Ec.l[Ec.d[i]] * .2 * ed, eb = Eb.l[Eb.d[i]] * .8 * ed, m = 1 - al; inkOver(ap, i * 4, R, V, Z, ea * ar + ec * sr + eb * br_, ea * ag + ec * sg + eb * bg_, ea * ab + ec * sb + eb * bb_, tmp); R = tmp[0]; V = tmp[1]; Z = tmp[2]; t0 *= m; t1 *= m; t2 *= m; } }
    const pT = paneT;
    // round the shell the view of the bay melts into the door's own picture of it: no seam
    const X = x + c1 - x0, Y = y + r1 - y0, j = (Y * w + X) * 3, e0 = Math.min(x, y, cw - 1 - x, ch - 1 - y) / cEdge , f = e0 >= 1 ? 1 : e0 * e0 * (3 - 2 * e0);
    Tr[k] = t0 * pT * f; Tr[k + 1] = t1 * pT * f; Tr[k + 2] = t2 * pT * f; Ad[k] = R * pT * f + acc[j]; Ad[k + 1] = V * pT * f + acc[j + 1]; Ad[k + 2] = Z * pT * f + acc[j + 2];
    acc[j] = r * Tr[k] + Ad[k]; acc[j + 1] = g * Tr[k + 1] + Ad[k + 1]; acc[j + 2] = b * Tr[k + 2] + Ad[k + 2];
  } }
  const im = cx.createImageData(w, h), dd = im.data; for (let i = 0, k = 0, y = 0; y < h; y++) for (let x = 0; x < w; x++, i += 3, k += 4) { const dt = DITH[(y & 127) * DN + (x & 127)]; dd[k] = film(acc[i]) + dt + .5; dd[k + 1] = film(acc[i + 1]) + dt + .5; dd[k + 2] = film(acc[i + 2]) + dt + .5; dd[k + 3] = 255; }
  cx.putImageData(im, 0, 0);
  // the door's own outline, everything outside it is the front
  cx.globalCompositeOperation = 'destination-in'; cx.beginPath(); const u = dk.out; cx.roundRect(u[0] * q - x0, u[1] * q - y0, u[2] * q, u[3] * q, u[4] * q); cx.fill(); cx.globalCompositeOperation = 'source-over';
  // what each hub's own patch needs: what is under it, what the shell lets through and adds
  const n = Math.round(hr[2] * z), hubs = HUBS.map(([hx]) => { const X = Math.round((hr[0] + (hx - HUBS[0][0]) * K * deep(HZ)) * z + ox), Y = Math.round(hr[1] * z + oy), u = new Float32Array(n * n * 3), tq = new Float32Array(n * n * 3), a = new Float32Array(n * n * 3); for (let y = 0; y < n; y++) for (let x = 0; x < n * 3; x++) { const s = ((Y - r1 + y) * cw + X - c1) * 3 + x, e = y * n * 3 + x; u[e] = under[s]; tq[e] = Tr[s]; a[e] = Ad[s]; } return { x: X / q, y: Y / q, n, u, t: tq, a }; });
  return { pic: out, x: x0 / q, y: y0 / q, hubs, LA, V, room, fr: V.hub, pre: 'hub_', turns: true, mid: [(px_(CX + HUBS[0][0] * K, HZ) - hr[0]) * z, (py_(CY + HUBS[0][1] * K, HZ) - hr[1]) * z], hole: 3.45 * K * z, rim: 5.15 * K * z, u: K * z, col: HUBC[d.hub] || HUBC.white };
}
// a door's (or DAT cassette's) picture that was kept from last time, given back what its turning hubs need
function revive(o, r, dat) { const V = view(o), LA = lamps(o); return Object.assign(r, { V, LA: dat ? behind(LA) : LA, fr: V.hub }); }
/* the hubs' sixty positions, two degrees apart (three fins and six teeth look the same every 120 degrees), as bytes at
   this size */
let HF = {};
function hubFrames(dr, n) {
  const I = dr.V.img, P = dr.pre; if (HF.n === n && HF.P === P) return HF;
  const [N, cols] = dr.fr, c = cvs(n, n), x = c.getContext('2d', { willReadFrequently: true }), f = [], green = () => { const d = x.getImageData(0, 0, n, n).data, o = new Uint8Array(n * n); for (let k = 0, j = 1; k < o.length; k++, j += 4) o[k] = d[j]; return o; };
  const take = (m, i) => { const s = m.i.width / cols; x.imageSmoothingQuality = 'high'; x.drawImage(m.i, i % cols * s, Math.floor(i / cols) * s, s, s, 0, 0, n, n); return green(); };
  for (let i = 0; i < N; i++) f.push([take(I[P + 'amb'], i), take(I[P + 'bay'], i)]);
  x.clearRect(0, 0, n, n); x.fillRect(0, 0, n, n); x.drawImage(I[P + 'a'].i, 0, 0, n, n);
  return HF = { n, P, f, a: green(), la: I[P + 'amb'].lut, lb: I[P + 'bay'].lut };
}
/* one hub, turned to deg (clockwise), into its canvas. out: the door is open, the spindle has stayed in the deck */
function hub(canvas, dr, i, deg, out) {
  const P = dr.hubs[i], n = P.n, H_ = hubFrames(dr, n), N = H_.f.length, a = ((deg % 360) + 360) % 360, f = H_.f[Math.round(a / 2) % N], A = H_.a, { la, lb } = H_, c = dr.col, [ar, ag, ab] = dr.LA.amb, [br_, bg_, bb_] = dr.LA.bay, room = dr.room, turns = dr.turns;
  if (canvas.width !== n) { canvas.width = canvas.height = n; canvas.im = null; }
  const x = canvas.getContext('2d'), im = canvas.im || (canvas.im = x.createImageData(n, n)), d = im.data, u = P.u, t = P.t, ad = P.a, [mid, midy] = dr.mid, U = dr.u, hole = dr.hole * dr.hole, r2 = dr.rim * dr.rim;
  // the clamp that holds the tape's end, and two moulding marks: they show that it turns
  const th = a * Math.PI / 180, marks = [[-.27, .035], [.27, .035]], rin = 7.7 * U, rout = 10.2 * U, dots = turns ? [[2.1, 8.8], [4.2, 8.8]].map(([g, r]) => [mid + Math.sin(g + th) * r * U, midy - Math.cos(g + th) * r * U]) : [], dr_ = Math.pow(.62 * U, 2);
  for (let y = 0, k = 0, o = 0, j = 0; y < n; y++) for (let X = 0; X < n; X++, k++, o += 3, j += 4) {
    const al = A[k] / 255; if (!al) { d[j + 3] = 0; continue; }
    const dx = X + .5 - mid, dy = y + .5 - midy, rr = dx * dx + dy * dy; let va = la[f[0][k]] * room, vb = lb[f[1][k]], cr = c[0], cg = c[1], cb = c[2];
    if (rr < hole && turns && c[0] > .5) cr = cg = cb = .86;
    if (out && turns && rr < hole) { va *= .03; vb *= .03; }
    if (rr > rin * rin && rr < rout * rout) { const g = Math.atan2(dx, -dy) - th; let e = 1; for (const [m, wd] of marks) { let z = g - m; z -= Math.round(z / 6.283185) * 6.283185; const s = Math.abs(z) * Math.sqrt(rr) / (.22 * U); if (s < 1) e *= 1 - .34 * (1 - s); } for (const [px, py] of dots) { const s = ((X + .5 - px) ** 2 + (y + .5 - py) ** 2) / dr_; if (s < 1.25) e *= s > .55 ? .8 : .95; } va *= e; vb *= e; }
    const m = 1 - al, r = (va * ar + vb * br_) * cr, g = (va * ag + vb * bg_) * cg, b = (va * ab + vb * bb_) * cb, dt = DITH[(y & 127) * DN + (X & 127)];
    d[j] = film((r + u[o] * m) * t[o] + ad[o]) + dt + .5; d[j + 1] = film((g + u[o + 1] * m) * t[o + 1] + ad[o + 1]) + dt + .5; d[j + 2] = film((b + u[o + 2] * m) * t[o + 2] + ad[o + 2]) + dt + .5; d[j + 3] = 255;
  }
  x.putImageData(im, 0, 0);
}
/* the DAT cassette in the Technix, lying in its tray: shell, reels and label. art: a canvas of its label's print; t: {d,
   radii (units), runs (the tape's path in millimetres)}; shut: only its lid, closed as it is outside the deck */
const DR = [70.2, 17, 93.6, 70.8], DK = 1.2, DX = 73.2, DY = 20, DH = [[21.2, 25.2], [51.8, 25.2]], LIDY = 44.2;
function dcas(o, q, art, t, shut) {
  const V = view(o), LA = behind(lamps(o)), d = t.d, cl = !!d.clear, [z0, ox, oy] = seat(LA.dk, q, true), S_ = z0 / q, C_ = LA.dk.cs, [x0, y0, w, h] = pxOf(C_ ? [C_[0] - 3 * S_, C_[1] - 3 * S_, DR[2] * S_, DR[3] * S_] : DR, q), c0 = x0 - ox, r0 = y0 - oy, n = 'ds_' + (cl ? 'C' : 'D') + (shut ? 'shut_' : 'open_'), get = (k) => bytes(V, k, c0, r0, w, h, z0), [ar, ag, ab] = LA.amb, [sr, sg, sb] = LA.strip, [b0, b1, b2] = LA.bay, N3 = w * h * 3, tmp = [0, 0, 0];
  const T = get(n + 't'), Al = get(cl ? n.replace('_C', '_D') + 'a' : n + 'a'), Sa = get(n + 'amb'), Sc = get(n + 'C'), Sb = get(n + 'bay'), Da = cl ? null : get(n + 'damb'), Db = cl ? null : get(n + 'dbay'), Ea = get('di_amb'), Eb = get('di_bay'), at = DH.map(([x, y]) => [(DX + x * DK) * z0 - c0, (DY + y * DK) * z0 - r0]);
  const mk = cvs(w, h), mx = mk.getContext('2d', { willReadFrequently: true }); mx.fillStyle = '#f00'; at.forEach(([x, y], i) => { mx.beginPath(); mx.arc(x, y, t.radii[i] * z0, 0, 7); mx.fill(); }); const wind = pixels(mk, 0, 0, w, h); let runs = null;
  if (cl && t.runs) { mx.globalCompositeOperation = 'copy'; mx.setTransform(DK * z0, 0, 0, DK * z0, DX * z0 - c0, DY * z0 - r0); mx.strokeStyle = '#f00'; mx.lineWidth = .5; mx.lineJoin = 'round'; mx.stroke(new Path2D(t.runs)); mx.setTransform(1, 0, 0, 1, 0, 0); runs = pixels(mk, 0, 0, w, h); }
  const pr = V.img.dpack_amb.r, step = (DH[1][0] - DH[0][0]) * DK, packs = [0, 1].map((i) => { const r = [pr[0] + i * step, pr[1], pr[2], pr[3]]; return [bytes(V, 'dpack_amb', c0, r0, w, h, z0, r), bytes(V, 'dpack_bay', c0, r0, w, h, z0, r)]; });
  const tw = WOUND[d.tape] || WOUND.metal, sh = d.shell.map((v) => SRGB[v]), hi = Math.max(...sh), tint = cl ? sh.map((v) => .22 + .70 * v / hi) : null, dens = cl ? .62 : 1, ap = art ? fine(pixels(art, 0, 0, w, h), w, h) : null, half = (at[0][0] + at[1][0]) / 2, under = new Float32Array(N3), Tr = new Float32Array(N3), Ad = new Float32Array(N3), out = cvs(w, h), cx = out.getContext('2d'), im = cx.createImageData(w, h), dd = im.data;
  for (let y = 0, i = 0, k = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, i++, k += 3, j += 4) {
    const al = Al.d[i]; if (!al) continue; const z = cl ? 1 : 255 / al, ea = Ea.l[Ea.d[i]], eb = Eb.l[Eb.d[i]], fl = cl ? .055 : .012; let r = fl * (ea * ar + eb * b0), g = fl * (ea * ag + eb * b1), b = fl * (ea * ab + eb * b2);
    if (runs && runs[j + 3]) { const m = runs[j + 3] / 255; r += m * (tw[0] * .8 * (ea * ar + eb * b0) - r); g += m * (tw[1] * .8 * (ea * ag + eb * b1) - g); b += m * (tw[2] * .8 * (ea * ab + eb * b2) - b); }
    const wm = wind[j + 3] / 255; if (wm) { const p = packs[x < half ? 0 : 1], a = p[0].l[p[0].d[i]] * 5, s = p[1].l[p[1].d[i]] * 5; r += wm * (tw[0] * (a * ar + s * b0) - r); g += wm * (tw[1] * (a * ag + s * b1) - g); b += wm * (tw[2] * (a * ab + s * b2) - b); }
    under[k] = r; under[k + 1] = g; under[k + 2] = b;
    const th = Math.min(1, T.l[T.d[i]] * z) * dens, sa = Sa.l[Sa.d[i]] * z * (cl ? .30 : .55), sc = Sc.l[Sc.d[i]] * z * .22, sB = Sb.l[Sb.d[i]] * z * (cl ? .5 : .8); let R = sa * ar + sc * sr + sB * b0, V1 = sa * ag + sc * sg + sB * b1, Z = sa * ab + sc * sb + sB * b2, t0 = th, t1 = th, t2 = th;
    if (cl) { const c = .09 * (ea + eb); R += c * tint[0] * ar; V1 += c * tint[1] * ag; Z += c * tint[2] * ab; if (T.l[T.d[i]] * z < .97) { t0 *= tint[0]; t1 *= tint[1]; t2 *= tint[2]; } }
    else { const a = Da.l[Da.d[i]] * z * .8, s = Db.l[Db.d[i]] * z * .8; R += sh[0] * (a * ar + s * b0); V1 += sh[1] * (a * ag + s * b1); Z += sh[2] * (a * ab + s * b2); }
    if (ap && ap[j + 3]) { const m = 1 - ap[j + 3] / 255; inkOver(ap, j, R, V1, Z, ea * .8 * ar + eb * .8 * b0, ea * .8 * ag + eb * .8 * b1, ea * .8 * ab + eb * .8 * b2, tmp); R = tmp[0]; V1 = tmp[1]; Z = tmp[2]; t0 *= m; t1 *= m; t2 *= m; }
    Tr[k] = t0; Tr[k + 1] = t1; Tr[k + 2] = t2; Ad[k] = R; Ad[k + 1] = V1; Ad[k + 2] = Z; const dt = DITH[(y & 127) * DN + (x & 127)];
    dd[j] = film(r * t0 + R) + dt + .5; dd[j + 1] = film(g * t1 + V1) + dt + .5; dd[j + 2] = film(b * t2 + Z) + dt + .5; dd[j + 3] = al;
  }
  cx.putImageData(im, 0, 0); if (shut) { cx.clearRect(0, 0, w, Math.round((DY + LIDY * DK) * z0 - r0)); return { pic: out }; }
  const hr = V.img.dhub_a.r, m = Math.round(hr[2] * z0), hubs = [0, 1].map((e) => { const X = Math.round((hr[0] + e * step) * z0 + ox), Y = Math.round(hr[1] * z0 + oy), u = new Float32Array(m * m * 3), tq = new Float32Array(m * m * 3), a = new Float32Array(m * m * 3); for (let y = 0; y < m; y++) for (let x = 0; x < m * 3; x++) { const s = ((Y - y0 + y) * w + X - x0) * 3 + x, f = y * m * 3 + x; u[f] = under[s]; tq[f] = Tr[s]; a[f] = Ad[s]; } return { x: X / q, y: Y / q, n: m, u, t: tq, a }; });
  return { pic: out, hubs, LA, V, room: 1, fr: V.hub, pre: 'dhub_', turns: false, mid: [m / 2, m / 2], hole: 0, rim: 0, u: DK * .56 * z0, col: d.hub === 'clear' ? [.5, .52, .54] : HUBC[d.hub] || HUBC.white };
}
/* the head block and the pinch roller, each a picture of its own that rises into the tape and drops */
function heads(o, q, n = 'heads') {
  const V = view(o), LA = lamps(o), rm = LA.dk.room, [z0] = seat(LA.dk, q), r = V.img[n + '_a'].r, w = Math.round(r[2] * z0), h = Math.round(r[3] * z0), x0 = r[0] * z0, y0 = r[1] * z0, A = bytes(V, n + '_amb', x0, y0, w, h, z0), B = bytes(V, n + '_bay', x0, y0, w, h, z0), M = bytes(V, n + '_a', x0, y0, w, h, z0), c = cvs(w, h), cx = c.getContext('2d'), im = cx.createImageData(w, h), d = im.data;
  for (let i = 0, k = 0; i < w * h; i++, k += 4) { const al = M.d[i]; if (!al) continue; const z = 255 / al * .86, a = A.l[A.d[i]] * z * rm, b = B.l[B.d[i]] * z; d[k] = film(a * LA.amb[0] + b * LA.bay[0]) + .5; d[k + 1] = film(a * LA.amb[1] + b * LA.bay[1]) + .5; d[k + 2] = film(a * LA.amb[2] + b * LA.bay[2]) + .5; d[k + 3] = al; }
  cx.putImageData(im, 0, 0); return { pic: c, x: r[0], y: r[1], w: w / q, h: h / q };
}
/* the settings drawer: the player's own panel with wells and keys in it, w x h pixels. items: { x, y, w, h (units), kind:
   'well', 'up' or 'down' }. The pieces are stretched round the words in nine slices (their edges keep their size) and take
   the light of the place where they stand. Gives the picture and how bright (0 to 1) the panel and the keys came out */
const TRAY = new Map(), KEYS = new Map();      // the bare panels and the keys and wells drawn last
const keepLast = (m, n) => { while (m.size > n) m.delete(m.keys().next().value); };
function floats(m) { if (!m.f) { const c = cvs(m.i.width, m.i.height), x = c.getContext('2d'); x.drawImage(m.i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; m.f = new Float32Array(c.width * c.height); for (let i = 0; i < m.f.length; i++) m.f[i] = m.lut[d[i * 4]]; m.fw = c.width; m.fh = c.height; } return m; }
// how bright (0 to 1) a rectangle of an image's data is; read here, before it is a canvas: reading a canvas back from the graphics chip takes long
const lumOf = (d, w, x0, y0, rw, rh) => { let t = 0, n = 0; for (let y = Math.max(0, Math.round(y0)); y < Math.round(y0 + rh); y++) for (let x = Math.max(0, Math.round(x0)); x < Math.round(x0 + rw); x++, n++) { const i = (y * w + x) * 4; t += .2126 * SRGB[d[i]] + .7152 * SRGB[d[i + 1]] + .0722 * SRGB[d[i + 2]]; } return n ? t / n : 0; };
// the panel's hairlines, line by line, the same for every colour and for all that is set into it: worked out once for each size
let HAIR = null;
function hair(y, w, h, q) { const k = w + 'x' + h + '@' + q; if (!HAIR || HAIR.k !== k) HAIR = { k, l: [] }; return HAIR.l[y] || (HAIR.l[y] = (() => { const l = new Float32Array(w); brushLine(l, 0, y + 977, w, q); return l; })()); }
const trayKey = (o, q, w, h) => [o.model, w, h, q, o.cw, o.light, o.refl, o.from, o.warm, o.aged].join(), trayReady = (o, q, w, h) => TRAY.has(trayKey(o, q, w, h));
async function trayAhead(o, q, w, h, alive) { return tray(o, q, w, h, null, alive); }
function tray(o, q, w, h, items, alive) {
  const dk = DECK[o.model], U = PACKS[o.model + 'U'], LA = lamps(Object.assign({}, o, { form: 'M', V: null })), { ang } = LA, F = LA.F.tray ? Object.assign({}, LA.F, { face: LA.F.tray, btn: LA.F.tray.map((v) => v * 1.25), top: 1.2 }) : LA.F,      // (a middling metal is darker under the words: neither light nor dark ink would read on it)
    two = dk.two, old = o.aged && two && !F.dark ? (F.tinted ? .4 : 1) * .12 : 0, V = { md: 'U', img: U.img };
  const [ar, ag, ab] = LA.amb, [sr, sg, sb] = LA.strip, [fr, fg, fb] = LA.flat, [r0, r1, r2] = LA.room, ga = F.grain * Math.min(1.15, .55 + q * .14), names = ['amb', ang, ...(two ? ['damb', 'd' + ang] : [])], n = names.length, px = [0, 0, 0]; let line = new Float32Array(w);
  const shade = (m, t, v, x, y, d, k) => {      // the same sums as for the deck itself
    let r, g, b; const a = v[0], s = v[1];
    if (two) { const y1 = old; r = a * ar + s * sr + (v[2] * ar + v[3] * fr) * t[0] * (1 - y1 * .12); g = a * ag + s * sg + (v[2] * ag + v[3] * fg) * t[1] * (1 - y1 * .35); b = a * ab + s * sb + (v[2] * ab + v[3] * fb) * t[2] * (1 - y1 * 1.15); }
    else { const s1 = s * (1 - m * (1 - LA.sheen)); r = a * ar + s1 * sr; g = a * ag + s1 * sg; b = a * ab + s1 * sb; if (m > 0) { r += m * r0; g += m * r1; b += m * r2; const z = 1 - m, l = m * 5 * (1 + ga * line[x]) * level(F, t, r, g, b); r *= z + l * t[0]; g *= z + l * t[1]; b *= z + l * t[2]; } }
    const dt = DITH[(y & 127) * DN + (x & 127)] + .5; d[k] = film(r) + dt; d[k + 1] = film(g) + dt; d[k + 2] = film(b) + dt; d[k + 3] = 255; return px;
  };
  const key = trayKey(o, q, w, h); let T = TRAY.get(key);
  if (T) { TRAY.delete(key); TRAY.set(key, T); }
  if (!T) {      // the bare panel, kept while only keys change
    const P = names.map((k) => floats(U.img['p_' + k])), pw = P[0].fw, ph = P[0].fh, im = new ImageData(w, h), v = [0, 0, 0, 0], c = cvs(w, h);
    const X0 = new Int32Array(w), TX = new Float32Array(w), row = new Float32Array(n * w), lum = new Float32Array(n * w), D_ = im.data; for (let x = 0; x < w; x++) { const fx = (x + .5) / w * (pw - 1.001); X0[x] = fx | 0; TX[x] = fx - X0[x]; }
    // the light across the panel, evened out as on the deck; enamel has no streaks at all
    const mr = (ph >> 1) * pw, pf = Array.from({ length: pw }, (_, i) => (two ? P[2].f[mr + i] * ag + P[3].f[mr + i] * fg : P[0].f[mr + i] * ag + P[1].f[mr + i] * LA.sheen * sg)), across = (e) => e && Float32Array.from({ length: w }, (_, x) => e[X0[x]] * (1 - TX[x]) + e[X0[x] + 1] * TX[x]), ev = across(evenly(pf, two ? .05 : OFF, two ? .02 : .05)),
      evm = two ? across(evenly(Array.from({ length: pw }, (_, i) => P[0].f[mr + i] * ag + P[1].f[mr + i] * sg), .12, .02)) : ev;      // (what the enamel mirrors, by itself: evened out together, the band would keep its paler colour)
    // (the panel is lit from above, so only x matters to what stands in it)
    const band = (y, y9) => { for (; y < y9; y++) {
      const fy = Math.min(ph - 1.001, (y + .5) / q / 170 * ph), y0 = fy | 0, ty = fy - y0; if (ga) line = hair(y, w, h, q);
      for (let j = 0; j < n; j++) { const f = P[j].f, r = j * w, a = y0 * pw; for (let x = 0; x < w; x++) { const tx = TX[x], i = a + X0[x], t = f[i] * (1 - tx) + f[i + 1] * tx; row[r + x] = t + (f[i + pw] * (1 - tx) + f[i + pw + 1] * tx - t) * ty; } }
      for (let j = 0; j < n; j++) { const e = j < 2 ? evm : ev; for (let x = 0; e && x < w; x++) row[j * w + x] *= e[x]; }
      if (y === h >> 1) lum.set(row);
      for (let x = 0, k = y * w * 4; x < w; x++, k += 4) { v[0] = row[x]; v[1] = row[w + x]; if (two) { v[2] = row[2 * w + x]; v[3] = row[3 * w + x]; } shade(1, F.face, v, x, y, D_, k); }
    } };
    const done = () => { const top = lumOf(D_, w, 4 * q, 6 * q, w - 8 * q, 3 * q); c.getContext('2d').putImageData(im, 0, 0); T = { c, top, lum, mid: names.map((k, j) => { let t = 0; for (let x = 0; x < w; x++) t += lum[j * w + x]; return t / w; }) }; TRAY.set(key, T); keepLast(TRAY, 6); };
    if (alive) return (async () => { for (let y = 0; y < h; y += 24) { band(y, Math.min(h, y + 24)); await breathe(); if (!alive()) return; } done(); })();      // ahead of time, a little at a time
    band(0, h); done();
  }
  if (!items) return null;
  const out = cvs(w, h), cx = out.getContext('2d'); cx.drawImage(T.c, 0, 0);
  const uw = Math.round(220 * q), uh = Math.round(44 * q), src = U.q === q && U.src && U.srcA === ang ? U.src : names.map((k) => bytes(V, 'u_' + k, 0, 0, uw, uh, q)), M = two ? null : U.q === q && U.srcM || bytes(V, 'u_mask', 0, 0, uw, uh, q); U.q = q; U.src = src; U.srcA = ang; U.srcM = M;
  const map = (D, S0, S, m) => { const r = new Int32Array(D), e = Math.min(m, D / 2 | 0); for (let i = 0; i < D; i++) r[i] = Math.round(S0 + (i < e ? i : i >= D - e ? S - (D - i) : m + (i - e) * (S - 2 * m) / Math.max(1, D - 2 * e))); return r; };
  const v = [0, 0, 0, 0];
  for (const it of items) {
    const g = it.kind === 'well' ? .5 : .2, R = it.kind === 'well' ? U.ui.well[0] : U.ui.key[it.kind === 'down' ? 1 : 0], X = Math.round((it.x - g) * q), Y = Math.round((it.y - g) * q), W = Math.round((it.w + 2 * g) * q), H = Math.round((it.h + 2 * g) * q);
    const kk = [key, it.kind, X, Y, W, H].join(); let c = KEYS.get(kk);
    if (c) KEYS.delete(kk); else {
    const mx = map(W, (R[0] - g) * q, (R[2] + 2 * g) * q, Math.round(5 * q)), my = map(H, (R[1] - g) * q, (R[3] + 2 * g) * q, Math.round(5 * q)), t = it.kind === 'well' ? F.face : F.btn, im = new ImageData(W, H);
    for (let y = 0; y < H; y++) { if (ga) line = hair(y + Y, w, h, q); for (let x = 0; x < W; x++) {
      const i = my[y] * uw + mx[x], ax = Math.max(0, Math.min(w - 1, X + x)); for (let j = 0; j < n; j++) { const b = src[j]; v[j] = b.l[b.d[i]] * (.45 + .55 * T.lum[j * w + ax] / (T.mid[j] || 1)); }
      shade(M ? M.d[i] / 255 : 1, t, v, ax, Y + y, im.data, (y * W + x) * 4);
    } }
    c = cvs(W, H); c.getContext('2d').putImageData(im, 0, 0); c = { c, lum: lumOf(im.data, W, (2 + g) * q, (3 + g) * q, (it.w - 4) * q, (it.h - 6) * q) }; }
    it.lum = c.lum; KEYS.set(kk, c); keepLast(KEYS, 120);
    // the corners are round: what lies outside them is the panel, or the well, that is there already
    const r = (it.kind === 'well' ? 3.4 : 2) * q; cx.save(); cx.beginPath(); cx.roundRect(X, Y, W, H, r); cx.clip(); cx.drawImage(c.c, X, Y); cx.restore();
  }
  const first = (k) => { const l = items.filter((i) => i.kind === k).map((i) => i.lum); return l.length ? [Math.min(...l), Math.max(...l)] : null; };
  return { cv: out, panel: T.top, up: first('up'), down: first('down') };
}
G.RP3D = { load, all, revive, drop, trayAhead, trayReady, casQ: (o, q) => seat(DECK[idOf(o)], q)[0], has, idOf, tray, deep, at: (x, y, z) => [px_(x, z), py_(y, z)], SZ, RZ, body, cell, card, knob, knobAt, gears, sprite, glass, pane, shade, door, dcas, hub, heads, warm, breathe, DECK, SHELL, CASR, DR, K, CX, CY, film, PACKS, PLANE };
})(typeof window !== 'undefined' ? window : globalThis);
