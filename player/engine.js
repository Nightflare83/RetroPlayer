/* Retro Player drawing engine.
   Pure functions that return SVG in design units. The same code draws the approval
   pictures and the running player: the player bakes the still layers into bitmaps
   once per look/size, and moves only the small part layers. */
(function (G) {
'use strict';

const LIGHTS = {
  amber: { name: 'Bulb amber', c: [255, 172, 76] },     // a small bulb behind an amber filter
  ice:   { name: 'Ice blue',   c: [128, 196, 255] },    // 1980s Japanese blue display
  mint:  { name: 'VFD teal',   c: [76, 238, 204] },     // vacuum fluorescent display
  rose:  { name: 'LED red',    c: [255, 64, 56] },      // 1970s red LED digits
  ember: { name: 'Neon orange', c: [255, 112, 44] },    // neon and Nixie tubes
  pearl: { name: 'Warm white', c: [248, 232, 204] },    // a frosted bulb
  dial:  { name: 'Dial blue',  c: [86, 166, 255] },     // a tuner dial lit through blue filters
};

/* Each material changes the hardware, not just the colour. */
const MATS = {
  glass: { name: 'Black glass', face: { glass: true }, ink: '#a8d4ff', hi: null, engraved: false, legendGlow: [168, 212, 255],
    lip: 'rgba(255,255,255,.12)', lipDark: 'rgba(0,0,0,.7)', edge: .28,
    key: { acrylic: true, icon: '#b4daff' },
    knob: { skirt: 'chrome', face: 'cap', capC: ['#2c3a52', '#070d18'], pointer: '#eef4fb' },
    slider: { chrome: true }, screw: 'black', light: 'dial' },
  alu: { name: 'Brushed aluminium', metal: true, face: { tex: 'alu' }, ink: '#373b3f', hi: 'rgba(255,255,255,.72)', engraved: true,
    lip: 'rgba(255,255,255,.85)', lipDark: 'rgba(0,0,0,.30)', edge: .85,
    key: { tex: 'alu', icon: '#34373b', iconHi: 'rgba(255,255,255,.75)' },
    knob: { skirt: 'knurl', skirtC: ['#26282b', '#8b9096'], face: 'spun', pointer: '#26292c' },
    slider: { tex: 'alu' }, screw: 'metal', light: 'amber' },
  plastic: { name: '1980s matte plastic', face: { tex: 'plastic_dark' }, ink: '#d9d5cd', hi: null, engraved: false,
    lip: 'rgba(255,255,255,.13)', lipDark: 'rgba(0,0,0,.55)', edge: .22, accent: '#d2552c',
    key: { fill: ['#3e3f42', '#2b2c2e'], icon: '#e2ded6', soft: true },
    knob: { skirt: 'ribs', skirtC: ['#1c1d1f', '#4a4c50'], face: 'cap', capC: ['#3a3b3e', '#202123'], insert: '#aeb2b7', pointer: '#ece8e0' },
    slider: { fill: ['#55575b', '#36373a'] }, screw: 'black', light: 'ice' },
  walnut: { name: 'Walnut and brass', metal: true, caseTex: 'walnut', face: { tex: 'champ' }, ink: '#3f3122', hi: 'rgba(255,248,232,.7)', engraved: true,
    lip: 'rgba(255,246,226,.85)', lipDark: 'rgba(40,24,8,.35)', edge: .8,
    key: { tex: 'champ', icon: '#3d3021', iconHi: 'rgba(255,248,232,.7)' },
    knob: { skirt: 'knurl', skirtC: ['#4a3714', '#c9a560'], face: 'spun_brass', pointer: '#3b2a10' },
    slider: { tex: 'champ' }, screw: 'brass', light: 'amber' },
  acrylic: { name: 'Smoked acrylic', face: { acrylic: true }, ink: '#e7e3db', hi: null, engraved: false, under: true,
    lip: 'rgba(255,255,255,.16)', lipDark: 'rgba(0,0,0,.6)', edge: .35, glowEdge: true,
    key: { acrylic: true, icon: '#ece8e0' },
    knob: { skirt: 'chrome', face: 'spun', pointer: '#1d1e20' },
    slider: { chrome: true }, screw: 'chrome', light: 'rose' },
  anod: { name: 'Black anodised', metal: true, face: { tex: 'anod' }, ink: '#cdd0d4', hi: null, engraved: false, etched: true,
    lip: 'rgba(255,255,255,.22)', lipDark: 'rgba(0,0,0,.5)', edge: .32,
    key: { tex: 'anod', icon: '#d3d6da' },
    knob: { skirt: 'knurl', skirtC: ['#161718', '#5c6066'], face: 'spun_dark', chamfer: true, pointer: '#eceeef' },
    slider: { tex: 'anod' }, screw: 'black', light: 'mint' },
  enamel: { name: 'Cream enamel', face: { tex: 'enamel' }, ink: '#4a382a', hi: 'rgba(255,255,255,.55)', engraved: false,
    lip: 'rgba(255,255,255,.9)', lipDark: 'rgba(60,40,20,.28)', edge: .9, accent: '#3d8a57', gloss: true,
    key: { fill: ['#f4eee0', '#ddd3bd'], icon: '#4a382a', gloss: true },
    knob: { skirt: 'smooth', skirtC: ['#2c211a', '#6b5444'], face: 'bakelite', pointer: '#efe5d0' },
    slider: { fill: ['#f2ecdd', '#d5cab2'] }, screw: 'metal', light: 'pearl' },
};

/* the five models: each a whole set, not a skin. What differs: material, light, meters, keys, counter, lettering */

let TEX = {};          // name -> url (data: in pictures, blob: in the player)
// recoloured textures: base texture and colour layers over it (colour, opacity, blend)
const TEXV = {
  alu_champ: ['alu', [['#cfae78', .62, 'multiply'], ['#fff0d0', .24, 'screen']]],
  alu_gun: ['alu', [['#41444a', .88, 'multiply'], ['#9a9ea4', .11, 'screen']]],
  alu_ti: ['alu', [['#4e5155', .88, 'multiply'], ['#bcb8b1', .13, 'screen']]],
  alu_bronze: ['alu', [['#684f38', .87, 'multiply'], ['#e4c19b', .155, 'screen']]],
  alu_gunKey: ['alu', [['#5c6067', .84, 'multiply'], ['#b6b9be', .17, 'screen']]],
  alu_pale: ['alu', [['#e8ecf0', .25, 'screen']]],
  anod_mocha: ['anod', [['#584b41', .6, 'color'], ['#8f857b', .5, 'multiply'], ['#5c5047', .2, 'screen']]],
  alu_cobalt: ['alu', [['#2b466c', .9, 'multiply'], ['#86a4c8', .1, 'screen']]],
  alu_onyx: ['alu', [['#17181a', .96, 'multiply'], ['#8a8d92', .035, 'screen']]],
  alu_onyxKey: ['alu', [['#2b2d30', .93, 'multiply'], ['#a2a5aa', .07, 'screen']]],
  anod_slate: ['anod', [['#4f5b68', .6, 'color'], ['#a3aab2', .4, 'multiply'], ['#5d6b7a', .36, 'screen']]],
  anod_brown: ['anod', [['#3a2416', .7, 'color'], ['#5a4436', .62, 'multiply'], ['#2a1a10', .1, 'screen']]],
};
let FONTCSS = '';      // @font-face rules with data urls, for SVG drawn as images
// only the faces a drawing names (the showroom draws nine players; each carrying all fonts made it slow)
const fontsIn = (body) => { const r = FONTCSS.match(/@font-face\{font-family:'([^']+)'[^}]*\}/g) || []; const u = r.filter((x) => body.includes(x.slice(24, x.indexOf("'", 24)))); return (u.length ? u : r).join(''); };
const ARABIC = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;

let UID = 0;
const U = (p) => `${p}u${UID++}`;
const r3 = (v) => Math.round(v * 1000) / 1000;
const r2 = (n) => Math.round(n * 100) / 100;
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
/* each player is lettered in its own typeface, as the real makers did; Arabic always falls back to IBM Plex Sans Arabic */
const FACE = {
  jost: `Jost,'IBM Plex Sans Arabic',sans-serif`,
  silver: `Archivo,Jost,'IBM Plex Sans Arabic',sans-serif`,                   // a late-70s deck: wide grotesque capitals
  black84: `'Barlow Condensed',Jost,'IBM Plex Sans Arabic',sans-serif`,       // the 80s: tight technical capitals
  bauhaus: `'Hanken Grotesk',Jost,'IBM Plex Sans Arabic',sans-serif`,        // small lowercase grotesque
  dat: `'Barlow Condensed',Jost,'IBM Plex Sans Arabic',sans-serif`,           // the late 80s: the same tight technical capitals
};
const TFACE = { jost: FACE.jost, silver: FACE.silver, black84: FACE.black84, bauhaus: FACE.bauhaus, dat: FACE.dat };
// letter spacing as each face wants it (wide faces need less), and a size step for the narrow one
const LSF = { jost: 1, silver: 1.1, black84: .85, bauhaus: 1, dat: .85 }, SZF = { jost: 1, silver: 1, black84: 1.06, bauhaus: 1, dat: 1.06 };
let FONT = FACE.jost, TFONT = FACE.jost, FACEK = 'jost';
const fz = (v) => r2(v * SZF[FACEK]);
/* the type roles: one size for each job, the same job the same size in every player (each face's optical step, SZF, is
   applied once on top). Brand marks, counter drums, the dot-matrix line and the cassette labels have their own rules */
const TS = {
  scale: 6.4,          // numerals on meter and dial scales
  label: 7.6,          // printed labels in capitals; words on keys
  legend: 8,           // single letters on keys (S M L) and on meter faces (VU)
  labelLC: 8.8,        // printed labels in lowercase (Lohr): the same cap height as the capitals
  model: 7.6, modelLC: 9, modelNo: 9.5,
  read1: 10.5,         // a display's main line: title, station names
  read2: 9,            // a display's second line: artist, facts, small time
  time: 11.5,          // the time readout
};
/* spacing: a label sits 5 units from the control it names (its outer edge, scale included), 10 under a knob's scale;
   it lines up with the control's edge or centre; controls side by side share a bottom edge; nothing comes nearer than
   10 units to a panel's edge (5 on the slim strip) or 3 to a box that isn't its own */
// a body's corner: its own, or the floating window's when the system rounds the window
let BODY_R = null, BLEED = false;
/* the finish: each player's own imperfections, seeded so they are the same every time it is drawn, and the condition
   (mint, or lived-in with the wear of years). Treatments draw only in light and shade (white and black at low opacity,
   or blend modes), never in fixed colours, so every colourway gets the same material in its own tones */
let COND = 'mint', AGE_Y = false;      // AGE_Y: lived-in on a light body, whose white plastic has yellowed
const SEED = { silver: 1977, black84: 1984, bauhaus: 1971, dat: 1989 };
function rnd(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }      // BLEED: in a floating window the body runs to the window's edge and the system draws the corner and border
const br = (def) => (BLEED ? 0 : BODY_R != null ? BODY_R : def);
const useFace = (md) => { FACEK = FACE[md] ? md : 'jost'; FONT = FACE[FACEK]; TFONT = TFACE[FACEK]; };

/* ------------------------------------------------------------------ shared defs */
function defs(p, px) {
  const g = Math.max(1, px);
  return `<defs>
  <filter id="${p}b1" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1"/></filter>
  <filter id="${p}b2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2"/></filter>
  <filter id="${p}b4" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="${p}b8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>
  <filter id="${p}grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="${r2(0.55 * g)}" numOctaves="2" seed="4"/>
    <feColorMatrix type="matrix" values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  .9 .9 .9 0 -1.05"/>
  </filter>
  ${Object.keys(TEX).map((t) => `<pattern id="${p}t_${t}" patternUnits="userSpaceOnUse" width="720" height="${t === 'walnut' ? 280 : 250}"><image href="${TEX[t]}" width="720" height="${t === 'walnut' ? 280 : 250}" preserveAspectRatio="none"/></pattern>`).join('')}
  ${Object.entries(TEXV).filter(([, v]) => TEX[v[0]]).map(([t, [b, layers]]) => `<pattern id="${p}t_${t}" patternUnits="userSpaceOnUse" width="720" height="250"><image href="${TEX[b]}" width="720" height="250" preserveAspectRatio="none"/>${layers.map(([c, op, blend]) => `<rect width="720" height="250" fill="${c}" opacity="${op}" style="mix-blend-mode:${blend}"/>`).join('')}</pattern>`).join('')}
  <linearGradient id="${p}lightTL" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
  </defs>`;
}

/* fine grain at the screen's own pixel size: 'overlay' keeps it two-sided */
const grain = (p, x, y, w, h, a) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" filter="url(#${p}grain)" opacity="${a}" style="mix-blend-mode:overlay"/>`;

/* text: engraved (light lower edge), etched (slight glow), or printed */
function txt(p, m, x, y, s, o = {}) {
  const size = r2((o.size || 7) * SZF[FACEK]), w = o.weight || 600, ls = r2((o.ls == null ? 1.6 : o.ls) * LSF[FACEK]), a = o.anchor || 'start';
  const fill = (o.fresh ? freshInk : String)(o.fill || m.ink), op = o.op == null ? 1 : o.op;
  const rtl = ARABIC.test(s);
  const base = `x="${x}" font-family="${FONT}" font-size="${size}" font-weight="${w}" letter-spacing="${rtl ? 0 : ls}" text-anchor="${a}"${rtl ? ' direction="rtl" unicode-bidi="plaintext"' : ''}`;      // the face's optical size step is in size already: applied once
  let out = '';
  if (m.engraved && !o.flat) out += `<text data-fx="1" ${base} y="${r2(y + 0.55)}" fill="${m.hi}" opacity="${op}">${esc(s)}</text>`;
  if (m.under && !o.flat) out += `<text data-fx="1" ${base} y="${r2(y + 0.8)}" fill="#000" opacity="${.6 * op}">${esc(s)}</text>`;
  if (m.legendGlow && !o.flat) out += `<text ${base} y="${y}" fill="${rgba(m.legendGlow, .55 * op)}" filter="url(#${p}b1)">${esc(s)}</text>`;
  out += `<text ${base} y="${y}" fill="${fill}" opacity="${op}">${esc(s)}</text>`;
  return out;
}

/* recess: dark floor, shadowed top/left inner walls, a lip catching light below */
const TRAY_FLOOR = '#bdbab3';
function well(p, m, x, y, w, h, r, floor = '#0c0c0d', inner = '') {
  if (FLAT) return inner;
  const id = `${p}w${(well.n = (well.n || 0) + 1)}`;
  return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath>
  <rect x="${x - .5}" y="${y - .8}" width="${w + 1}" height="${h + 1.6}" rx="${r + .5}" fill="${m.lipDark}"/>
  <rect x="${x - .5}" y="${y + .2}" width="${w + 1}" height="${h + .9}" rx="${r + .5}" fill="${m.lip}"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${floor}"/>
  <g clip-path="url(#${id})">${inner}
   <rect x="${x - 1}" y="${y - 1}" width="${w + 2}" height="${h + 2}" rx="${r}" fill="none" stroke="#000" stroke-width="6" opacity="${floor === TRAY_FLOOR ? .34 : .95}" filter="url(#${p}b2)" transform="translate(1.8 2.6)"/>
   <rect x="${x}" y="${y + h - 1}" width="${w}" height="1" fill="#fff" opacity=".07"/>
  </g>`;
}

function screw(p, m, x, y, rr = 3.1, ang = 30) {
  if (FLAT) return '';
  const c = { metal: ['#5d6166', '#c7cbcf'], black: ['#0e0e0f', '#45474b'], brass: ['#5c4316', '#d7b36a'], chrome: ['#3a3c40', '#eef0f2'] }[m.screw];
  return `<g data-edge="1"><circle cx="${x + .4}" cy="${y + .7}" r="${rr + .5}" fill="#000" opacity=".35" filter="url(#${p}b1)"/>
  <circle cx="${x}" cy="${y}" r="${rr}" fill="${c[0]}"/><circle cx="${x - .4}" cy="${y - .5}" r="${rr - .5}" fill="${c[1]}" opacity=".9"/>
  <circle cx="${x}" cy="${y}" r="${rr}" fill="url(#${p}lightTL)" opacity=".7"/>
  <g transform="rotate(${ang} ${x} ${y})"><rect x="${x - rr + .7}" y="${y - .45}" width="${2 * rr - 1.4}" height=".9" fill="#111" opacity=".85"/><rect x="${x - rr + .7}" y="${y + .45}" width="${2 * rr - 1.4}" height=".35" fill="#fff" opacity=".25"/></g></g>`;
}

/* ------------------------------------------------------------------ face / case */
function face(p, m, L, x, y, w, h, px) {
  if (FLAT) return '';
  let s = '';
  if (m.face.glass && m.face.tone === 'black') {
    // Technix: neutral black glass, a faint diagonal reflection, the top edge catching the light
    s += `<linearGradient id="${p}gl0" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17181b"/><stop offset=".5" stop-color="#0b0c0e"/><stop offset="1" stop-color="#060607"/></linearGradient>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}gl0)"/>
    <path d="M${x + w * .58} ${y} L${x + w * .64} ${y} L${x + w * .44} ${y + h} L${x + w * .38} ${y + h}Z" fill="#fff" opacity=".025"/>
    <rect x="${x}" y="${y + 1}" width="${w}" height=".9" fill="#fff" opacity=".2"/>`;
  } else if (m.face.glass) {
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#050b16"/>
    <linearGradient id="${p}gl0" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2c4a"/><stop offset=".5" stop-color="#0a1528"/><stop offset="1" stop-color="#040913"/></linearGradient>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}gl0)"/>
    <linearGradient id="${p}gl1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".22" stop-color="#fff" stop-opacity=".02"/><stop offset=".23" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}gl1)"/>
    <path d="M${x + w * .58} ${y} L${x + w * .64} ${y} L${x + w * .44} ${y + h} L${x + w * .38} ${y + h}Z" fill="#fff" opacity=".035"/>
    <rect x="${x}" y="${y + 1}" width="${w}" height=".9" fill="#fff" opacity=".2"/>`;
    s += grain(p, x, y, w, h, .18);
  } else if (m.face.acrylic) {
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#141417"/>
    <linearGradient id="${p}acr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2a30"/><stop offset=".55" stop-color="#16161a"/><stop offset="1" stop-color="#0d0d10"/></linearGradient>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}acr)"/>
    <path d="M${x} ${y} L${x + w * .62} ${y} L${x + w * .38} ${y + h} L${x} ${y + h}Z" fill="#fff" opacity=".035"/>
    <path d="M${x + w * .66} ${y} L${x + w * .7} ${y} L${x + w * .46} ${y + h} L${x + w * .42} ${y + h}Z" fill="#fff" opacity=".045"/>
    <linearGradient id="${p}acg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".13"/><stop offset=".3" stop-color="#fff" stop-opacity=".03"/><stop offset=".31" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}acg)"/>
    <rect x="${x}" y="${y + 1}" width="${w}" height="1.2" fill="#fff" opacity=".14"/><rect x="${x}" y="${y + 2.2}" width="${w}" height="3" fill="#000" opacity=".25" filter="url(#${p}b1)"/>`;
    s += grain(p, x, y, w, h, .3);
    s += `<rect x="${x}" y="${y + h - 1.4}" width="${w}" height="1.4" fill="${rgba(L, .55)}"/><rect x="${x}" y="${y + h - 5}" width="${w}" height="5" fill="${rgba(L, .18)}" filter="url(#${p}b2)"/>`;
  } else {
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}t_${m.face.tex})"/>`;
    if (m.metal) s += `<linearGradient id="${p}sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".2" stop-color="#fff" stop-opacity="${m.edge > .5 ? .3 : .12}"/><stop offset=".34" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#000" stop-opacity=".09"/><stop offset=".78" stop-color="#fff" stop-opacity="${m.edge > .5 ? .2 : .09}"/><stop offset=".86" stop-color="#000" stop-opacity=".04"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}sheen)"/>`;
    else s += `<linearGradient id="${p}satin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".07"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}satin)"/>`;
    s += `<radialGradient id="${p}fall" cx=".12" cy="-.3" r="1.35"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></radialGradient><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}fall)"/>`;
    s += grain(p, x, y, w, h, m.engraved ? .55 : .4);
    if (m.gloss) s += `<radialGradient id="${p}gl" cx=".25" cy="0" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}gl)"/>`;
  }
  // edges: one light from the top left
  s += `<rect x="${x}" y="${y}" width="${w}" height="1" fill="#fff" opacity="${m.edge}"/>
  <rect x="${x}" y="${y}" width="1" height="${h}" fill="#fff" opacity="${m.edge * .45}"/>
  <rect x="${x}" y="${y + h - 1}" width="${w}" height="1" fill="#000" opacity=".35"/>
  <rect x="${x + w - 1}" y="${y}" width="1" height="${h}" fill="#000" opacity=".18"/>`;
  return s;
}


/* ------------------------------------------------------------------ knob */
function knobStatic(p, m, cx, cy, d, scaleTicks) {
  const R = d / 2;
  let s = `<circle cx="${cx + 2}" cy="${cy + 3.5}" r="${R + 1}" fill="#000" opacity=".45" filter="url(#${p}b4)"/>
  <circle cx="${cx + .6}" cy="${cy + 1.2}" r="${R + .3}" fill="#000" opacity=".55" filter="url(#${p}b1)"/>`;
  if (FLAT) s = '';
  if (scaleTicks) {
    for (let i = 0; i <= 10; i++) {
      const a = (-225 + 27 * i) * Math.PI / 180, r0 = R + 5, r1 = R + (i % 5 ? 8.5 : 11);
      s += `<line x1="${r2(cx + r0 * Math.cos(a))}" y1="${r2(cy + r0 * Math.sin(a))}" x2="${r2(cx + r1 * Math.cos(a))}" y2="${r2(cy + r1 * Math.sin(a))}" stroke="${m.ink}" stroke-width="${i % 5 ? .7 : 1.1}" stroke-linecap="round"/>`;
    }
    s += txt(p, m, cx - R - 7, cy + R + 14, '0', { size: 7.6, anchor: 'middle', ls: 0, weight: 600 }) + txt(p, m, cx + R + 7, cy + R + 14, '10', { size: 7.6, anchor: 'middle', ls: 0, weight: 600 });
  }
  return s;
}
/* the skirt and pointer turn; the face's reflection stays put, because the light doesn't move */
function knobSkirt(p, m, R) {
  if (FLAT) return '';
  const k = m.knob, c = k.skirtC || ['#222', '#888'];
  let s = `<circle cx="${R}" cy="${R}" r="${R}" fill="${c[0]}"/>`;
  if (k.skirt === 'knurl' || k.skirt === 'ribs') {
    const n = k.skirt === 'knurl' ? 72 : 28, circ = 2 * Math.PI * (R - 2.2);
    s += `<circle cx="${R}" cy="${R}" r="${R - 2.2}" fill="none" stroke="${c[1]}" stroke-width="4.4" stroke-dasharray="${r2(circ / n * .45)} ${r2(circ / n * .55)}" opacity=".8"/>`;
  } else if (k.skirt === 'chrome') {
    s += `<radialGradient id="${p}chr${R}" cx=".5" cy=".5" r=".5"><stop offset=".8" stop-color="#9aa0a6"/><stop offset=".86" stop-color="#f4f6f8"/><stop offset=".93" stop-color="#5b6066"/><stop offset="1" stop-color="#d7dbdf"/></radialGradient><circle cx="${R}" cy="${R}" r="${R}" fill="url(#${p}chr${R})"/>`;
  } else {
    s += `<circle cx="${R}" cy="${R}" r="${R - .5}" fill="${c[1]}" opacity=".35"/>`;
  }
  return s;
}
function knobFace(p, m, R, L) {
  if (FLAT) return '';
  const k = m.knob, fr = R * .74;
  let s = `<circle cx="${R}" cy="${R}" r="${R}" fill="url(#${p}lightTL)" opacity=".9"/>
  <circle cx="${R + .3}" cy="${R + .8}" r="${fr + .6}" fill="#000" opacity=".5" filter="url(#${p}b1)"/>`;
  if (k.face === 'cap') {
    s += `<radialGradient id="${p}cap" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="${k.capC[0]}"/><stop offset="1" stop-color="${k.capC[1]}"/></radialGradient>
    <circle cx="${R}" cy="${R}" r="${fr}" fill="url(#${p}cap)"/>${k.insert ? `<circle cx="${R}" cy="${R}" r="${fr * .55}" fill="none" stroke="${k.insert}" stroke-width="1.2" opacity=".85"/>` : R > 24 ? `<linearGradient id="${p}capE" x1=".25" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".4" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#fff" stop-opacity=".02"/></linearGradient><circle cx="${R}" cy="${R}" r="${r2(fr - .7)}" fill="none" stroke="url(#${p}capE)" stroke-width="1"/><circle cx="${R}" cy="${R}" r="${r2(fr - 3.4)}" fill="none" stroke="#000" stroke-opacity=".34" stroke-width=".7"/><circle cx="${R}" cy="${r2(R + .7)}" r="${r2(fr - 3.4)}" fill="none" stroke="url(#${p}capE)" stroke-width=".5"/>` : `<ellipse cx="${R - fr * .3}" cy="${R - fr * .4}" rx="${fr * .42}" ry="${fr * .2}" fill="#fff" opacity=".16" transform="rotate(-35 ${R - fr * .3} ${R - fr * .4})" filter="url(#${p}b1)"/>`}`;
  } else if (k.face === 'bakelite') {
    s += `<radialGradient id="${p}bak" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#7a5a44"/><stop offset=".55" stop-color="#3a2a1f"/><stop offset="1" stop-color="#1f1610"/></radialGradient>
    <circle cx="${R}" cy="${R}" r="${fr}" fill="url(#${p}bak)"/><ellipse cx="${R - fr * .32}" cy="${R - fr * .42}" rx="${fr * .38}" ry="${fr * .2}" fill="#fff" opacity=".28" transform="rotate(-35 ${R - fr * .32} ${R - fr * .42})" filter="url(#${p}b1)"/>`;
  } else {
    s += `<image href="${TEX[k.face]}" x="${R - fr}" y="${R - fr}" width="${2 * fr}" height="${2 * fr}"/>`;
    if (k.wash) s += `<circle cx="${R}" cy="${R}" r="${fr}" fill="${k.wash}" style="mix-blend-mode:multiply"/>`;
    if (k.chamfer) s += `<circle cx="${R}" cy="${R}" r="${fr - .4}" fill="none" stroke="#e9ecef" stroke-width=".8" opacity=".75"/>`;
  }
  s += `<circle cx="${R}" cy="${R}" r="${fr}" fill="none" stroke="#000" stroke-width=".6" opacity=".45"/>`;
  return s;
}
function knobPointer(p, m, R) {
  if (FLAT) return `<rect x="${R - 1}" y="${r2(R * .26 + 2.5)}" width="2" height="${r2(R * .31)}" rx="1" fill="${m.knob.pointer}"/>`;
  const fr = R * .74;
  return `<rect x="${R - 1}" y="${R - fr + 2.5}" width="2" height="${fr * .42}" rx="1" fill="${m.knob.pointer}"/>
  <rect x="${R - 1}" y="${R - fr + 2.5 + fr * .42}" width="2" height=".6" fill="#fff" opacity=".35"/>`;
}

/* ------------------------------------------------------------------ keys */
// a key's symbol alone, printed (3D mode)
// the print on the studio's keys: no lamp falls on it there, so it is as deep, or as white, as fresh paint
const freshInk = (c) => { if (!/^#[0-9a-f]{6}$/.test(c)) return c; const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), dk = v[1] < 128; return '#' + v.map((x) => Math.round(dk ? x * .55 : x + (255 - x) * .62).toString(16).padStart(2, '0')).join(''); };
const flatIcon = (x, y, sz, icon, col, state) => `<g transform="translate(${r2(x - sz / 2)} ${r2(y - sz / 2)}) scale(${Math.round(sz / 24 * 1e4) / 1e4})" opacity="${state === 'locked' ? .3 : 1}"><path d="${ICON[icon]}" data-fresh="1" fill="${col}"/></g>`;
const ICON = {
  blank: '', down: 'M3.6 6.4h16.8L12 19z', up: 'M3.6 17.6h16.8L12 5z',
  dot: "M12 8.6a3.4 3.4 0 1 0 .01 0Z",      // the small indicator window in a latching button
  rew: 'M11.7 5v14L2 12zM22 5v14L12.3 12z', ff: 'M2 5v14l9.7-7zM12.3 5v14L22 12z', stop: 'M5.2 5.2h13.6v13.6H5.2z',
  play: 'M6.8 4v16l13-8z', eject: 'M12 4.5 3.5 14h17zM3.5 16.5h17V19h-17z', minus: 'M5 10.8h14v2.4H5z', plus: 'M10.8 5h2.4v5.8H19v2.4h-5.8V19h-2.4v-5.8H5v-2.4h5.8z', pause: 'M5.8 4.6h4.4v14.8H5.8zM13.8 4.6h4.4v14.8h-4.4z',
  playpause: 'M-1.4 4.2v15.6l12.4-7.8zM14.4 4.6h3.9v14.8h-3.9zM21.5 4.6h3.9v14.8h-3.9z',      // printed once and for all: what runs is said by a lamp or the display
  heart: 'M12 20.3 10.6 19C5.4 14.4 2 11.3 2 7.6 2 4.6 4.4 2.3 7.3 2.3c1.7 0 3.3.8 4.7 2 1.4-1.2 3-2 4.7-2 2.9 0 5.3 2.3 5.3 5.3 0 3.7-3.4 6.8-8.6 11.4z',
  heartO: 'M12 20.3 10.6 19C5.4 14.4 2 11.3 2 7.6 2 4.6 4.4 2.3 7.3 2.3c1.7 0 3.3.8 4.7 2 1.4-1.2 3-2 4.7-2 2.9 0 5.3 2.3 5.3 5.3 0 3.7-3.4 6.8-8.6 11.4zM12 17.6c4.6-4.1 7.6-6.9 7.6-10 0-1.9-1.4-3.3-3.3-3.3-1.4 0-2.8.9-3.3 2.2h-2C10.5 5.2 9.1 4.3 7.7 4.3 5.8 4.3 4.4 5.7 4.4 7.6c0 3.1 3 5.9 7.6 10z',
};
/* state: 'up' | 'down' (latched) | 'locked' */
function key(p, m, L, w, h, icon, state, lit) {
  if (FLAT) return icon === 'dot' ? '' : flatIcon(w / 2, h * .36, Math.max(8, Math.min(12.5, h * .42)), icon, lit ? rgba(L, 1) : m.key.icon, state);
  const k = m.key, down = state === 'down', locked = state === 'locked';
  const travel = down ? 2.2 : 0, kh = h - travel, lip = down ? 3 : 6.2, top = kh - lip;
  const kf = U(p), sh = U(p), lp = U(p);
  let fill;
  if (k.tex) fill = `url(#${p}t_${k.tex})`;
  else if (k.acrylic) fill = '#1a1a1e';
  else fill = `url(#${kf})`;
  let s = '';
  if (k.fill) s += `<linearGradient id="${kf}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${k.fill[0]}"/><stop offset="1" stop-color="${k.fill[1]}"/></linearGradient>`;
  // the top face is gently curved: bright near the light, falling off toward the front edge
  s += `<linearGradient id="${sh}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${k.soft ? .1 : .28}"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${k.soft ? .22 : .14}"/></linearGradient>`;
  // the front edge: a rounded nose that catches a thin line of light, then turns away into shadow
  s += `<linearGradient id="${lp}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${k.soft ? .16 : .5}"/><stop offset=".22" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient>`;
  // shadow the key casts on the bed (stronger when it stands up)
  s += `<rect x="1" y="${kh - 2.5}" width="${w - 2}" height="${down ? 2.6 : 4.2}" rx="1.4" fill="#000" opacity="${down ? .45 : .7}" filter="url(#${p}b1)"/>`;
  s += `<g transform="translate(0 ${travel})">
   <rect x="0" y="0" width="${w}" height="${kh}" rx="1.8" fill="${fill}"/>
   <rect x="0" y="0" width="${w}" height="${top}" rx="1.8" fill="url(#${sh})"/>${FACEK === 'silver' ? `<rect x="0" y="0" width="${w}" height="${top}" rx="1.8" fill="#fff" opacity="${keySheen(icon)}"/>` + (COND === 'lived' && /^(play|stop)$/.test(icon) ? (() => { const q = lumOf(hexRgb(k.icon || '#222222')) > 150 ? .34 : 1; return `<radialGradient id="${sh}pol" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#fff" stop-opacity="${r3(.2 * q)}"/><stop offset=".35" stop-color="#fff" stop-opacity="${r3(.14 * q)}"/><stop offset=".7" stop-color="#fff" stop-opacity="${r3(.04 * q)}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><rect x="${r2(w * .06)}" y="${r2(top * .06)}" width="${r2(w * .88)}" height="${r2(top * .92)}" fill="url(#${sh}pol)" filter="url(#${p}dith)"/>`; })() : '') : ''}
   <rect x="0" y="${top}" width="${w}" height="${lip}" rx="1.6" fill="${fill}"/>
   <rect x="0" y="${top}" width="${w}" height="${lip}" rx="1.6" fill="url(#${lp})"/>
   <rect x=".4" y="${top - .1}" width="${w - .8}" height=".55" fill="#fff" opacity="${k.soft ? .16 : .55}"/>
   <rect x="0" y="0" width="${w}" height=".8" rx=".4" fill="#fff" opacity="${down ? .25 : (k.soft ? .16 : .8)}"/>
   <rect x="0" y="0" width=".7" height="${kh}" fill="#fff" opacity="${k.soft ? .06 : .22}"/>
   <rect x="${w - .8}" y="0" width=".8" height="${kh}" fill="#000" opacity=".28"/>`;
  if (k.acrylic) s += `<rect x="0" y="0" width="${w}" height="${top}" rx="1.6" fill="url(#${p}lightTL)" opacity=".22"/><rect x=".5" y=".5" width="${w - 1}" height="${kh - 1}" rx="1.4" fill="none" stroke="#fff" stroke-opacity=".12"/>`;
  if (k.gloss) s += `<rect x="1.2" y="1" width="${w - 2.4}" height="${top * .42}" rx="1.4" fill="#fff" opacity=".24"/>`;
  const ic = r2(Math.max(8, Math.min(12.5, top * .54))), ix = w / 2 - ic / 2, iy = top / 2 - ic / 2 + .3;      // the icon: about half the key's face, to be read at a glance
  const col = lit ? rgba(L, 1) : k.icon;
  if (k.iconHi && !lit) s += `<g transform="translate(${ix} ${iy + .6}) scale(${ic / 24})"><path d="${ICON[icon]}" fill="${k.iconHi}"/></g>`;
  s += `<g transform="translate(${ix} ${iy}) scale(${ic / 24})" opacity="${locked ? .3 : 1}"><path d="${ICON[icon]}" fill="${col}"/></g>`;
  if (lit) s += `<g transform="translate(${ix} ${iy}) scale(${ic / 24})" filter="url(#${p}b2)" opacity=".8"><path d="${ICON[icon]}" fill="${rgba(L, 1)}"/></g>`;
  if (down) s += `<rect x="0" y="0" width="${w}" height="${kh}" rx="1.8" fill="#000" opacity=".1"/>`;
  return s + '</g>';
}

/* ------------------------------------------------------------------ three-position slide switch */
function switchSlider(p, m) {
  const sl = m.slider;
  const sf = U(p);
  let fill = sl.tex ? `url(#${p}t_${sl.tex})` : `url(#${sf})`;
  let s = '';
  if (sl.fill) s += `<linearGradient id="${sf}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sl.fill[0]}"/><stop offset="1" stop-color="${sl.fill[1]}"/></linearGradient>`;
  if (sl.chrome) s += `<linearGradient id="${sf}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f6f8"/><stop offset=".45" stop-color="#9aa0a6"/><stop offset=".55" stop-color="#5d6268"/><stop offset="1" stop-color="#d0d4d8"/></linearGradient>`;
  return s + `<rect x=".8" y="2.6" width="12" height="10" rx="2" fill="#000" opacity=".65" filter="url(#${p}b1)"/>
  <rect x="0" y="0" width="12" height="10.4" rx="2" fill="${fill}"/>
  <rect x="0" y="0" width="12" height="10.4" rx="2" fill="url(#${p}lightTL)" opacity=".55"/>
  <rect x=".4" y=".3" width="11.2" height=".7" rx=".35" fill="#fff" opacity=".6"/>
  <rect x="0" y="9.2" width="12" height="1.2" rx=".6" fill="#000" opacity=".3"/>
  ${[3.2, 5.2, 7.2, 9.2].map((gx) => `<rect x="${gx - .35}" y="2.4" width=".7" height="5.4" rx=".3" fill="#000" opacity=".38"/><rect x="${gx + .35}" y="2.4" width=".35" height="5.4" fill="#fff" opacity=".3"/>`).join('')}`;
}

/* ------------------------------------------------------------------ lamp */
function lamp(p, L0, on) {
  if (FLAT) return '';
  const lp = U(p);
  // a pale light reads as off on a pale panel: give its lens the warm core of a real bulb
  const sat = Math.max(...L0) - Math.min(...L0), L = sat < 90 ? mix(L0, [255, 176, 80], .45) : L0;
  return `${on ? `<circle cx="6" cy="6" r="6" fill="${rgba(L, .4)}" filter="url(#${p}b4)"/><circle cx="6" cy="6" r="4.4" fill="${rgba(L, .6)}" filter="url(#${p}b2)"/>` : ''}
  <circle cx="6" cy="6.4" r="3.6" fill="#000" opacity=".5"/><circle cx="6" cy="6" r="3.4" fill="#1b1b1d"/><circle cx="6" cy="6" r="3.4" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width=".35"/>
  <radialGradient id="${lp}" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="${on ? '#fff' : '#6b6560'}"/><stop offset=".45" stop-color="${on ? rgba(L, 1) : '#3b3631'}"/><stop offset="1" stop-color="${on ? rgba(L, .6) : '#221f1c'}"/></radialGradient>
  <circle cx="6" cy="6" r="2.6" fill="url(#${lp})"/><ellipse cx="5.1" cy="4.9" rx="1" ry=".6" fill="#fff" opacity="${on ? .85 : .35}"/>`;
}

/* ------------------------------------------------------------------ VU meter */
function vuStatic(p, m, L, x, y, w, h, label, tint = .18, lampOut = false) {
  const paper = mix([246, 238, 216], L, tint), deep = mix([226, 210, 170], L, Math.min(1, tint + .04));
  const cx = w / 2, cy = h + 26, small = w < 88, R = h + (small ? 20.2 : 18);
  const pos = (v) => vuAngle(v) - 90;
  const pt = (r, a) => [r2(cx + r * Math.cos(a * Math.PI / 180)), r2(cy + r * Math.sin(a * Math.PI / 180))];
  const arc = (r, a0, a1) => { const [x0, y0] = pt(r, a0), [x1, y1] = pt(r, a1); return `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`; };
  const INK = tint > .5 ? '#0c1a33' : '#24221e', RED = tint > .5 ? '#560a03' : '#b3230f';
  let inner = FLAT ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#f3e9d0"/><g transform="translate(${x} ${y})"><path d="${arc(R - 14, pos(-20), pos(0))}" stroke="${INK}" stroke-width=".8" fill="none"/><path d="${arc(R - 15.1, pos(0), pos(3))}" stroke="${RED}" stroke-width="3" fill="none"/>` : `<radialGradient id="${p}vu${label}" cx=".5" cy="1.15" r="1.05"><stop offset="0" stop-color="rgb(${mix(paper, [255, 255, 255], .5)})"/><stop offset=".5" stop-color="rgb(${paper})"/><stop offset="1" stop-color="rgb(${deep})"/></radialGradient>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}vu${label})"/>
  ${lampOut ? '' : vuLamps(p, L, x, y, w, h, label, tint)}
  <radialGradient id="${p}vuv${label}" cx=".5" cy=".75" r=".85"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#2a1a06" stop-opacity=".32"/></radialGradient><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}vuv${label})"/>
  <linearGradient id="${p}vud${label}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1c08" stop-opacity=".42"/><stop offset=".2" stop-color="#3a2a10" stop-opacity="0"/></linearGradient><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}vud${label})"/><g transform="translate(${x} ${y})">
  <path d="${arc(R - 14, pos(-20), pos(0))}" stroke="${INK}" stroke-width=".8" fill="none"/>
  <path d="${arc(R - 15.1, pos(0), pos(3))}" stroke="${RED}" stroke-width="3" fill="none"/>`;
  // the marks of the standard scale. The needle answers to voltage, so the decibels crowd together on the left and open
  // out to the right, and 0 stands at 71 % of the swing
  [-20, -10, -7, -5, -3, -2, -1, 0, 1, 2, 3].forEach((v) => {
    const a = pos(v), big = [-20, -10, -5, 0, 3].includes(v), [x0, y0] = pt(R - (big ? 10.6 : 11.8), a), [x1, y1] = pt(R - 14, a), [tx, ty] = pt(R - 6.4, a), c = v > 0 ? RED : INK;
    inner += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="${c}"  stroke-width="${big ? .9 : .65}"/>`; if (small && ![-20, -10, -5, 0, 3].includes(v)) return;      // (on a small card only the main marks have room for a number)
    inner += `<text data-scale="1" x="${tx}" y="${r2(ty + 1.7)}" font-size="${v === 0 ? 6.8 : 6.4}" font-weight="${v === 0 ? 700 : 600}" text-anchor="middle" font-family="${FONT}" fill="${c}">${Math.abs(v)}</text>`;
  });
  { let [mx, my] = pt(R - 15.5, pos(-20) - 3.4), [qx, qy] = pt(R - 15, pos(3) + 4.2); if (h < 44) { mx -= 1; my -= 2.5; qx += 1; qy -= 2.5; }      // (on a low card the meter's dark foot would cut them)
    inner += `<path d="M${r2(mx - 1.6)} ${r2(my + 1)} h3.2" stroke="${INK}" stroke-width=".8"/><path d="M${r2(qx - 1.6)} ${r2(qy + 1)} h3.2 M${qx} ${r2(qy - .6)} v3.2" stroke="${RED}" stroke-width=".8"/>`; }
  inner += `<text x="${cx}" y="${h - (small ? 10.6 : 13)}" font-size="${small ? 7.6 : 8}" font-weight="700" letter-spacing=".6" text-anchor="middle" font-family="${FONT}" fill="${INK}">VU</text>
  <text x="${cx + 15}" y="${h - 13}" font-size="7.6" font-weight="600" text-anchor="middle" font-family="${FONT}" fill="${tint > .5 ? '#0c1a33' : '#4d4028'}">${label}</text>
  <path d="M0 ${h - 6} Q${cx} ${h - 10} ${w} ${h - 6} L${w} ${h} L0 ${h}Z" fill="#1d1c1b"/><path d="M0 ${h - 6} Q${cx} ${h - 10} ${w} ${h - 6}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width=".5"/>
  <circle cx="${cx}" cy="${h - 3.6}" r="2.1" fill="#0c0c0c"/><circle cx="${cx}" cy="${h - 3.8}" r="1.7" fill="#6b6863"/><rect x="${cx - 1.4}" y="${h - 4.1}" width="2.8" height=".6" fill="#111" transform="rotate(${label === 'L' ? 24 : -38} ${cx} ${h - 3.8})"/></g>`;
  // the scale is printed paper: a faint fibre, lit through from the lamp below
  if (!FLAT) inner += `<filter id="${p}vupap${label}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="1.6 .5" numOctaves="2" seed="${label === 'L' ? 5 : 9}"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .22  0 0 0 0 .1  0 0 0 .55 0"/><feComposite in2="SourceGraphic" operator="in"/></filter><rect x="${x}" y="${y}" width="${w}" height="${h - 7}" fill="#000" filter="url(#${p}vupap${label})" opacity=".18"/>`;
  return well(p, m, x, y, w, h, 3, '#000', inner);
}
/* the meter's light: two small lamps behind the bottom edge, run under their voltage, warm and soft; each lights its
   own side of the scale, falling off towards the top corners */
function vuLamps(p, L, x, y, w, h, label, tint, aged = false) {
  return [.28, .72].map((f, i) => { const old = aged && i === 1, a = old ? .45 : 1, c0 = old ? [255, 176, 86] : mix([255, 210, 130], L, Math.max(.3, tint)), c1 = old ? [240, 150, 70] : mix([255, 196, 110], L, Math.max(.35, tint)); return `<radialGradient id="${p}vul${label}${i}" gradientUnits="userSpaceOnUse" cx="${r2(x + w * f)}" cy="${r2(y + h - 4)}" r="${r2(w * .5)}"><stop offset="0" stop-color="${rgba(c0, r2(.34 * a))}"/><stop offset=".45" stop-color="${rgba(c1, r2(.1 * a))}"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}vul${label}${i})"/>`; }).join('');
}
/* belt-sanded aluminium: the grain runs the full width in long streaks, each a little brighter or duller, with a slow
   swell of brightness across the panel where the belt wore. Drawn over the printing too: the ink sits under the finish */
function beltGrain(p, W, H, seed, dark = false) {
  if (FLAT) return '';
  const R = rnd(seed), id = U(p);
  let s = `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0">${[0, .18, .41, .63, .86, 1].map((o) => `<stop offset="${o}" stop-color="${dark ? '#000' : '#fff'}" stop-opacity="${r2(R() * .05)}"/>`).join('')}</linearGradient><rect width="${W}" height="${H}" fill="url(#${id})"/>`;
  for (let y = 0; y < H;) { const hh = .3 + R() * 2.4, light = R() > .5; s += `<rect x="0" y="${r2(y)}" width="${W}" height="${r2(hh)}" fill="${light ? '#fff' : '#000'}" opacity="${r2((.008 + R() * (light ? .03 : .022)) * (dark && light ? .25 : 1))}"/>`; y += hh + R() * 3.5; }
  return s;
}
/* black anodised brushing: no grey wash, only fine hairlines that catch the light, sharp and sparse */
function hairCatch(p, W, H, seed) {
  const R = rnd(seed); let s = '';
  for (let i = 0; i < 70; i++) { const y = r2(R() * H), x0 = r2(R() * W * .6), len = r2(W * (.25 + R() * .75)); s += `<rect x="${x0}" y="${y}" width="${len}" height=".18" fill="#fff" opacity="${r2(.025 + R() * .05)}"/>`; }
  return s;
}
/* fine circular cleaning marks on smoked acrylic, seen only where the window catches a reflection */
function swirls(p, w, h, seed) {
  const R = rnd(seed), id = U(p), bx = w * .66, bw = Math.max(6, w * .12), sk = h * .32;
  let s = `<clipPath id="${id}"><path d="M${r2(bx - 4)} 0 H${r2(bx + bw + 4)} L${r2(bx + bw + 4 - sk)} ${h} H${r2(bx - 4 - sk)}Z"/></clipPath><g clip-path="url(#${id})" opacity=".5">`;
  for (let i = 0; i < 26; i++) { const cx = bx - sk / 2 + (R() - .5) * 40, cy = R() * h, r = 6 + R() * 26, a0 = R() * 6.28, a1 = a0 + .6 + R() * 1.6; s += `<path d="M${r2(cx + r * Math.cos(a0))} ${r2(cy + r * Math.sin(a0))} A${r2(r)} ${r2(r)} 0 0 1 ${r2(cx + r * Math.cos(a1))} ${r2(cy + r * Math.sin(a1))}" fill="none" stroke="#fff" stroke-opacity="${r2(.08 + R() * .14)}" stroke-width=".15"/>`; }
  return s + '</g>';
}
/* lived-in: dust that has settled into the grain along the lower edge and around the key wells */
function dust(p, rects, seed, col = '#fff', k = 1) {
  // neither specks nor clouds: an even film that rests on the lower edge and fades upwards, thickest in the corners where no
  // cloth reaches. A fine noise in its opacity keeps the fade from banding
  return rects.map(([x, y, w, h, n], i) => {
    const f = U(p), g = U(p), a = r2(Math.min(.1, .03 + n / 2500) * k), end = x > 8;      // (inside an opening it fades out towards its ends)
    return `<filter id="${f}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="1" seed="${(seed + i * 13) % 997}" result="n"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .5 0 0 0 .5" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>` +
      `<linearGradient id="${g}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${col}" stop-opacity="${a}"/><stop offset=".3" stop-color="${col}" stop-opacity="${r2(a * .6)}"/><stop offset=".6" stop-color="${col}" stop-opacity="${r2(a * .22)}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>` +
      (end ? `<linearGradient id="${g}h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".25" stop-color="#fff"/><stop offset=".75" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${g}m"><rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" fill="url(#${g}h)"/></mask>` : '') +
      `<g${end ? ` mask="url(#${g}m)"` : ''}><rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" fill="url(#${g})" filter="url(#${f})"/></g>` + (end ? '' : [[x, 1], [x + w, -1]].map(([X, k2], j) => `<radialGradient id="${g}c${j}" gradientUnits="userSpaceOnUse" cx="${r2(X)}" cy="${r2(y + h)}" r="${r2(h * 2.2)}"><stop offset="0" stop-color="${col}" stop-opacity="${r2(a * .8)}"/><stop offset=".5" stop-color="${col}" stop-opacity="${r2(a * .22)}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient><rect x="${r2(k2 > 0 ? X : X - h * 2.2)}" y="${r2(y)}" width="${r2(h * 2.2)}" height="${r2(h)}" fill="url(#${g}c${j})" filter="url(#${f})"/>`).join(''));
  }).join('');
}
/* lived-in: dirt packed into the seams round every opening, darkest in the corners */
function grime(p, rects, k = 1, col = '#000') {
  if (FLAT) return '';      // the studio lays it where its own light does not reach
  // dirt works into the seam round an opening, not into blots: a thin dark line in the gap, heaviest along the bottom
  // where it settles, climbing a little way up the sides and fading out; nothing at the top
  return rects.map(([x, y, w, h, r = 3]) => {
    const g = U(p), x0 = r2(x - .5), x1 = r2(x + w + .5), yb = r2(y + h + .5), rr = Math.min(r, h / 2), up = r2(Math.max(rr + 2, h * .4));
    return `<linearGradient id="${g}" gradientUnits="userSpaceOnUse" x1="0" y1="${yb}" x2="0" y2="${r2(yb - up)}"><stop offset="0" stop-color="${col}" stop-opacity="${r2(.22 * k)}"/><stop offset=".45" stop-color="${col}" stop-opacity="${r2(.1 * k)}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>` +
      `<path d="M${x0} ${r2(yb - up)} V${r2(yb - rr)} Q${x0} ${yb} ${r2(x0 + rr)} ${yb} H${r2(x1 - rr)} Q${x1} ${yb} ${x1} ${r2(yb - rr)} V${r2(yb - up)}" fill="none" stroke="url(#${g})" stroke-width=".7" stroke-linecap="round"/>`;
  }).join('');
}
/* lived-in: metal rubbed bright where hands rest: brushed grain worn smooth, so it reflects more */
function rubbed(p, x, y, w, h, a = .12) {
  const id = U(p);
  return `<radialGradient id="${id}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity="${a}"/><stop offset=".55" stop-color="#fff" stop-opacity="${r2(a * .45)}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><ellipse cx="${r2(x + w / 2)}" cy="${r2(y + h / 2)}" rx="${r2(w / 2)}" ry="${r2(h / 2)}" fill="url(#${id})" filter="url(#${p}dith)"/>`;
}
/* the filter every wide, faint wear tone goes through: fine noise in its opacity, so a long gradient never bands */
// light from above on a wide body: fades out along a curve, then the shade fades in along one. Straight ramps meeting at a stop show as a band
const softFall = Array.from({ length: 13 }, (_, i) => { const t = i / 24, u = 1 - t * 2; return `<stop offset="${r2(t)}" stop-color="#fffffe" stop-opacity="${(.55 * u * u * u).toFixed(3)}"/>`; }).join('') +
  Array.from({ length: 7 }, (_, i) => { const u = i / 6; return `<stop offset="${r2(.5 + u / 2)}" stop-color="#000" stop-opacity="${(.08 * u * u).toFixed(3)}"/>`; }).join('');
const dithDef = (p) => `<filter id="${p}dith" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="1" seed="7" result="n"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .5 0 0 0 .55"/><feComposite in="SourceGraphic" operator="in"/></filter>`;
/* lived-in: fine scratches, mostly along one direction, each a bright cut with a dark edge */
function scratches(p, [x, y, w, h], n, seed, ang = 0, spread = 30, k = 1) {
  const R = rnd(seed); let s = '';
  for (let i = 0; i < n; i++) {
    const x0 = x + R() * w, y0 = y + R() * h, L = 2 + Math.pow(R(), 2) * 16, a = (ang + (R() - .5) * spread) * Math.PI / 180, dx = r2(Math.cos(a) * L), dy = r2(Math.sin(a) * L), o = r2((.05 + R() * .12) * k);
    // a hairline, not an engraving: no dark twin, barely brighter than the metal, bowed a little like a real drag mark
    const bow = (R() - .5) * L * .12;
    s += `<path d="M${r2(x0)} ${r2(y0)} q${r2(dx / 2 - dy / L * bow)} ${r2(dy / 2 + dx / L * bow)} ${dx} ${dy}" fill="none" stroke="#fff" stroke-opacity="${r2(o * .45)}" stroke-width=".16" stroke-linecap="round"/>`;
  }
  return s;
}
/* lived-in: a screwdriver that slipped once: two bright nicks beside the slot */
const screwScuff = (x, y, a) => { const r = a * Math.PI / 180, c = Math.cos(r), s0 = Math.sin(r); return `<path d="M${r2(x + c * 2.4)} ${r2(y + s0 * 2.4)} l${r2(c * 1.4)} ${r2(s0 * 1.4)} M${r2(x - c * 2.6)} ${r2(y - s0 * 2.6)} l${r2(-c * .9)} ${r2(-s0 * .9)}" stroke="#fff" stroke-opacity=".28" stroke-width=".3" stroke-linecap="round"/>`; };
// each key a separate moulding: its sheen differs a little from its neighbours'
const keySheen = (icon) => { let h = 7; for (const ch of String(icon)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return r2((h % 100) / 100 * .06); };
/* needle part: a box w x (h+26) pivoting at the bottom centre; angle in degrees */
function vuNeedle(p, w, h) {
  const cx = w / 2, cy = h + 26, R = h + 18;
  // the needle rides a few millimetres above the scale: its shadow falls beside it, softer and further off towards the tip
  // two lamps light the scale from below left and right: two soft shadows fan away from the needle
  // (no blur filter: the needle moves 30 times a second, and a filter would be redrawn every time)
  return `<path d="M${cx + .4} ${cy} L${cx + 2.6} ${cy - R + 8} L${cx + 3.8} ${cy - R + 8}Z" fill="#3a2600" opacity=".1"/><path d="M${cx - .4} ${cy} L${cx - 2} ${cy - R + 8} L${cx - 3} ${cy - R + 8}Z" fill="#3a2600" opacity=".06"/>
  <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - R + 8}" stroke="#121110" stroke-width=".95"/>
  <line x1="${cx}" y1="${cy - R + 18}" x2="${cx}" y2="${cy - R + 8}" stroke="#c4200e" stroke-width="1.05"/>`;
}
// how far the needle swings (0 at rest, 1 at +3): a VU meter is a voltmeter, so it answers to the voltage, not to the decibels
const vuFrac = (db) => (db <= -39 ? 0 : Math.pow(10, (Math.min(db, 4) - 3) / 20));
const VU_SWING = 71, vuTurn = (f) => VU_SWING * (f - .5), vuAngle = (db) => vuTurn(vuFrac(db));      // degrees from upright
function displayGlassOver(p, w, h, r = 4) {
  const id = U(p);
  return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="1.6" height="1.6"><rect width="1.6" height="1.6" fill="none"/><path d="M0 .8H1.6M.8 0V1.6" stroke="#000" stroke-width=".28" opacity=".5"/></pattern>
  <rect width="${w}" height="${h}" rx="${r}" fill="url(#${id})" opacity=".34"/>` + glassOver(p, w, h, r);
}
/* glass, lit the way glass is: the room's ceiling light falling off from the top edge (stronger where the pane meets the
   eye at a glancing angle), one soft-edged reflection of a window, the pane's edge catching the light, and the bezel's
   shadow just inside it. All faint where text sits, and grained so the soft gradients never band */
/* a fluorescent display's control grid: a fine mesh stretched in front of the glowing segments, faintly visible over
   the light (and the segments glow a touch brighter at the middle, nearer the filaments) */
function vfdMesh(p, w, h) {
  const id = U(p);
  return `<pattern id="${id}" width="1.25" height="1.08" patternUnits="userSpaceOnUse"><path d="M0 .54 L.31 0 H.94 L1.25 .54 L.94 1.08 H.31Z" fill="none" stroke="#000" stroke-width=".16" opacity=".75"/></pattern>
  <rect width="${w}" height="${h}" rx="3" fill="url(#${id})" opacity=".2"/>
  ${[.3, .58, .84].map((f) => `<line x1="2" y1="${r2(h * f)}" x2="${w - 2}" y2="${r2(h * f)}" stroke="#000" stroke-opacity=".16" stroke-width=".18"/><line x1="2" y1="${r2(h * f + .2)}" x2="${w - 2}" y2="${r2(h * f + .2)}" stroke="#ffb070" stroke-opacity=".035" stroke-width=".12"/>`).join('')}
  <radialGradient id="${id}f" cx=".5" cy=".5" r=".7"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></radialGradient><rect width="${w}" height="${h}" rx="3" fill="url(#${id}f)"/>`;
}
/* sprayed paint on pressed steel: the faint orange-peel of the finish, lit from above */
function orangePeel(p, w, h) {
  const id = U(p);
  return `<filter id="${id}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="1" seed="11"/><feDiffuseLighting surfaceScale=".9" diffuseConstant="1" lighting-color="#fff"><feDistantLight azimuth="235" elevation="58"/></feDiffuseLighting><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1"/></filter>
  <rect width="${w}" height="${h}" filter="url(#${id})" opacity=".035" style="mix-blend-mode:multiply"/>`;
}
function glassOver(p, w, h, r = 3, k = 1) {
  if (FLAT) return '';
  const g = U(p), sb = g + 'b', gr = g + 'n', sh = g + 's';
  const bx = w * .66, bw = Math.max(6, w * .12), sk = h * .32;          // the window's reflection: a tilted soft band
  return `<linearGradient id="${g}" x1="0" y1="0" x2=".18" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${r2(.16 * k)}"/><stop offset=".1" stop-color="#fff" stop-opacity="${r2(.1 * k)}"/><stop offset=".28" stop-color="#fff" stop-opacity="${r2(.05 * k)}"/><stop offset=".5" stop-color="#fff" stop-opacity="${r2(.018 * k)}"/><stop offset=".75" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="${sb}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".35" stop-color="#fff" stop-opacity="${r2(.05 * k)}"/><stop offset=".55" stop-color="#fff" stop-opacity="${r2(.06 * k)}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="${sh}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".32"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
  <filter id="${gr}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="1" seed="3"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .5 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
  <clipPath id="${g}c"><rect width="${w}" height="${h}" rx="${r}"/></clipPath>
  <g clip-path="url(#${g}c)">
  <rect width="${w}" height="${Math.min(h, 4.5)}" fill="url(#${sh})"/>
  <rect width="${w}" height="${h}" fill="url(#${g})"/>
  <path d="M${r2(bx)} 0 H${r2(bx + bw)} L${r2(bx + bw - sk)} ${h} H${r2(bx - sk)}Z" fill="url(#${sb})"/>
  <rect width="${w}" height="${r2(h * .5)}" fill="#fff" opacity=".035" filter="url(#${gr})"/>
  </g>
  <rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${r}" fill="none" stroke="#fff" stroke-opacity=".12"/>
  <rect x="${r * .6}" y=".9" width="${r2(w - r * 1.2)}" height=".55" rx=".27" fill="#fff" opacity="${r2(.42 * k)}"/>
  <rect x="${r * .6}" y="${r2(h - 1.2)}" width="${r2(w - r * 1.2)}" height=".4" rx=".2" fill="#fff" opacity=".08"/>`;
}

/* the cassette door: frame, window, finger notch, hinge. It tilts open on Eject (the player animates it) */
function doorPanel(P, w, h, o) {
  if (FLAT) return '';
  const f = o.frame || 9, r = o.r || 5, ri = Math.max(2, r - 2), id = U(P), notchW = Math.min(36, w * .2);
  const win = `M${f + ri} ${f}H${w - f - ri}A${ri} ${ri} 0 0 1 ${w - f} ${f + ri}V${h - f - ri}A${ri} ${ri} 0 0 1 ${w - f - ri} ${h - f}H${f + ri}A${ri} ${ri} 0 0 1 ${f} ${h - f - ri}V${f + ri}A${ri} ${ri} 0 0 1 ${f + ri} ${f}Z`;
  const outer = `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
  let s = `<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1">${o.frameStops}</linearGradient>
  <path d="${outer}${win}" fill="url(#${id}f)" fill-rule="evenodd"/>`;
  if (o.frameTex) s += `<path d="${outer}${win}" fill="${o.frameTex}" fill-rule="evenodd" opacity="${o.frameTexOp || .5}"/>`;
  // light on the frame's top and outer edges, shadow cast onto the tape below the frame's inner top edge
  s += `<path d="${rrect(.5, .5, w - 1, h - 1, r - .5)}" fill="none" stroke="#ffffff" stroke-opacity="${o.edgeHi == null ? .55 : o.edgeHi}" stroke-width="1"/>
  <path d="${win}" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="1"/>
  <rect x="${f}" y="${f}" width="${w - 2 * f}" height="3" fill="#000" opacity=".28" filter="url(#${P}b1)"/>`;
  // the cassette holder behind the window: two moulded clips over the tape's top corners and a spring at its back
  // (over: where the shell begins, from the door's upper edge: a clip reaches one unit over it, no further)
  const cw = Math.min(18, (w - 2 * f) * .13), clip = o.clip || '#18181a', hc = r2(o.over == null ? 4.8 : Math.max(1.6, Math.min(4.8, o.over - f + 1))), q = Math.min(1.6, hc / 2);
  s += [f + 3, w - f - 3 - cw].map((x) => `<path d="M${r2(x)} ${f} h${r2(cw)} v${r2(hc - q)} q0 ${q} -${q} ${q} h${r2(-cw + 2 * q)} q-${q} 0 -${q} -${q}Z" fill="${clip}"/><path d="M${r2(x + 1.2)} ${r2(f + hc - .9)} h${r2(cw - 2.4)}" stroke="#fff" stroke-opacity=".16" stroke-width=".5"/>`).join('');
  s += `<rect x="${r2(w / 2 - 9)}" y="${f}" width="18" height="2.4" rx=".8" fill="${clip}"/><path d="M${r2(w / 2 - 7)} ${f + 1.2} h14" stroke="#9a9ea4" stroke-width=".5" stroke-dasharray="1.2 .8" opacity=".6"/>`;
  // the window: tinted acrylic set into the frame, its cut edge catching light along the bottom
  s += `<path d="${win}" fill="${o.tint || '#1a1410'}" opacity="${o.tintOp == null ? .14 : o.tintOp}"/><g transform="translate(${f} ${f})">${glassOver(P, w - 2 * f, h - 2 * f, ri, 1.15)}</g>
  <path d="M${f + ri} ${h - f - .5} H${w - f - ri}" stroke="#fff" stroke-opacity="${o.edgeHi == null ? .22 : r2(o.edgeHi * .35)}" stroke-width=".7"/>`;
  if (o.swirl) s += `<g transform="translate(${f} ${f})">${swirls(P, w - 2 * f, h - 2 * f, o.swirl)}</g>`;
  // lived-in: scratches along the frame where fingers open it
  if (COND === 'lived') s += scratches(P, [f, 1, w - 2 * f, Math.max(2, f - 2)], o.frameScratch || 0, 77 + w, 0, 20, o.scratchK || 1);
  // acrylic shows its thickness at the cut edge: a faint blue-green line all round the window
  if (o.acrylic) s += `<path d="${win}" fill="none" stroke="rgb(120,186,182)" stroke-opacity=".35" stroke-width=".9"/>`;
  // finger notch, centred at the top of the frame
  s += `<rect x="${(w - notchW) / 2}" y="${f * .22}" width="${notchW}" height="${Math.max(3, f * .42)}" rx="${Math.max(1.5, f * .21)}" fill="#000" opacity=".5"/>
  <rect x="${(w - notchW) / 2}" y="${f * .22 + Math.max(3, f * .42) - .7}" width="${notchW}" height=".7" rx=".35" fill="#fff" opacity="${o.edgeHi == null ? .5 : o.edgeHi}"/>`;
  // hinge: the seam along the bottom edge and its two pins
  s += `<rect x="${r}" y="${h - 1.6}" width="${w - 2 * r}" height=".8" fill="#000" opacity=".5"/>
  ${[w * .18, w * .82].map((x) => `<rect x="${r2(x - 6)}" y="${h - 3.4}" width="12" height="2.6" rx="1.2" fill="${o.pin || '#3a3c40'}"/><rect x="${r2(x - 6)}" y="${h - 3.4}" width="12" height=".7" rx=".35" fill="#fff" opacity=".35"/>`).join('')}`;
  return s;
}

/* cut a line to a width, with an ellipsis */
function fitCut(t, size, wt, w, f = TFONT) { if (textW(t, size, wt, f) <= w) return t; let u = t; while (u.length > 3 && textW(u + '…', size, wt, f) > w) u = u.slice(0, -1); return u.trimEnd() + '…'; }

/* the same line as it stands while it does not scroll: shortened, never cut through a letter. draw(t) draws it, wOf(t)
   says how wide it is, w how much room there is. null: it fits as it is */
function standing(t, wOf, w, draw) { if (!t || wOf(t) <= w) return null; let u = t; while (u.length > 3 && wOf(u + '…') > w) u = u.slice(0, -1); let v = u.replace(/[\s·—–(,-]+$/, '') + '…';
  const j = Math.max(...[...t.matchAll(/\s+[·—–-]\s+/g)].map((m) => m.index), 0), e = j && j + t.slice(j).match(/^\s+[·—–-]\s+/)[0].length; if (j && wOf(t.slice(0, j)) <= w && u.length < e + 4) v = t.slice(0, j);      // 'title · artist' with room for a scrap of the artist only: the whole title by itself
  const id = UID; UID = 9000; const s = draw(v); UID = id; return s; }      // (its own numbers, so that a long title does not rename everything drawn after it)

/* ------------------------------------------------------------------ a true 5x7 dot-matrix line (Black '84's display)
   Latin capitals, digits and common punctuation are drawn dot by dot; anything else (Arabic, symbols) keeps the
   older text-seen-through-dots look. size: as a font size, the dots filling about the capital height */
const G5 = {"A":".###.#...##...#######...##...##...#","B":"####.#...##...#####.#...##...#####.","C":".###.#...##....#....#....#...#.###.","D":"###..#..#.#...##...##...##..#.###..","E":"######....#....####.#....#....#####","F":"######....#....####.#....#....#....","G":".###.#...##....#.####...##...#.####","H":"#...##...##...#######...##...##...#","I":".###...#....#....#....#....#...###.","J":"..###...#....#....#....#.#..#..##..","K":"#...##..#.#.#..##...#.#..#..#.#...#","L":"#....#....#....#....#....#....#####","M":"#...###.###.#.##.#.##...##...##...#","N":"#...##...###..##.#.##..###...##...#","O":".###.#...##...##...##...##...#.###.","P":"####.#...##...#####.#....#....#....","Q":".###.#...##...##...##.#.##..#..##.#","R":"####.#...##...#####.#.#..#..#.#...#","S":".#####....#.....###.....#....#####.","T":"#####..#....#....#....#....#....#..","U":"#...##...##...##...##...##...#.###.","V":"#...##...##...##...##...#.#.#...#..","W":"#...##...##...##.#.##.#.##.#.#.#.#.","X":"#...##...#.#.#...#...#.#.#...##...#","Y":"#...##...#.#.#...#....#....#....#..","Z":"#####....#...#...#...#...#....#####","0":".###.#...##..###.#.###..##...#.###.","1":"..#...##....#....#....#....#...###.","2":".###.#...#....#...#...#...#...#####","3":"#####...#...#.....#.....##...#.###.","4":"...#...##..#.#.#..#.#####...#....#.","5":"######....####.....#....##...#.###.","6":"..##..#...#....####.#...##...#.###.","7":"#####....#...#...#...#....#....#...","8":".###.#...##...#.###.#...##...#.###.","9":".###.#...##...#.####....#...#..##..","-":"...............#####...............",".":"..........................##...##..",":":"......##...##........##...##.......","(":"...#...#...#....#....#.....#.....#.",")":".#.....#.....#....#....#...#...#...","&":".##..#..#.#.#...#...#.#.##..#..##.#","'":"..#....#...#.......................",",":".....................##....#...#...","/":".........#...#...#...#...#.........","·":".................#.................","!":"..#....#....#....#....#.........#..","?":".###.#...#....#...#...#.........#..","+":".......#....#..#####..#....#.......","\"":".#.#..#.#..........................","=":"..........#####.....#####..........","%":"##...##..#...#...#...#...#..##...##",";":"......##...##........##....#...#...","[":".###..#....#....#....#....#....###.","]":".###....#....#....#....#....#..###.","#":".#.#..#.#.#####.#.#.#####.#.#..#.#.","*":".....#.#.#.###.#####.###.#.#.#.....","_":"..............................#####","▮":"###################################","▯":"######...##...##...##...##...######"," ":"..................................."};
// the small letters of a liquid crystal display (Lohr): two rows more for what hangs below the line
const G5S = {"a":"...........###.....#.#####...#.####..........","b":"#....#....#.##.##..##...##...#####...........","c":"...........###.#...##....#...#.###...........","d":"....#....#.##.##..###...##...#.####..........","e":"...........###.#...#######.....###...........","f":"..##..#..#.#...###...#....#....#.............","g":"...........#####...##...##...#.####....#.###.","h":"#....#....#.##.##..##...##...##...#..........","i":"..#........##....#....#....#...###...........","j":"...#........##....#....#....#....#.#..#..##..","k":"#....#....#..#.#.#..##...#.#..#..#...........","l":".##....#....#....#....#....#...###...........","m":"..........##.#.#.#.##.#.##.#.##.#.#..........","n":"..........#.##.##..##...##...##...#..........","o":"...........###.#...##...##...#.###...........","p":"..........####.#...##...##...#####.#....#....","q":"...........#####...##...##...#.####....#....#","r":"..........#.##.##..##....#....#..............","s":"...........#####.....###.....#####...........","t":".#....#...###...#....#....#..#..##...........","u":"..........#...##...##...##..##.##.#..........","v":"..........#...##...##...#.#.#...#............","w":"..........#...##.#.##.#.##.#.#.#.#...........","x":"..........#...#.#.#...#...#.#.#...#..........","y":"..........#...##...##...##...#.####....#.###.","z":"..........#####...#...#...#...#####.........."};
G5['…'] = '.'.repeat(30) + '#.#.#';
const DASHES = /[\u2010-\u2015\u2212]/g;
// letters that are not a plain one with a mark on it: a dot display writes them with the letters it has (Łódź: LODZ)
const PLAIN = { 'Ł': 'L', 'ł': 'l', 'Ø': 'O', 'ø': 'o', 'Đ': 'D', 'đ': 'd', 'Ð': 'D', 'ð': 'd', 'Þ': 'TH', 'þ': 'th', 'Æ': 'AE', 'æ': 'ae', 'Œ': 'OE', 'œ': 'oe', 'ß': 'ss', 'ẞ': 'SS', 'ı': 'i', 'Ħ': 'H', 'ħ': 'h', 'Ŧ': 'T', 'ŧ': 't', 'Ŋ': 'NG', 'ŋ': 'ng', '«': '"', '»': '"', '№': 'No' };
const plain = (t) => String(t).replace(/[ŁłØøĐđÐðÞþÆæŒœßẞıĦħŦŧŊŋ«»№]/g, (c) => PLAIN[c]);
// Greek capitals carry no accent
const upper = (t) => (/[\u0370-\u03ff]/.test(t) ? t.toLocaleUpperCase('el') : t.toUpperCase());
const dotStr = (t) => plain(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(DASHES, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u2066|\u2067|\u2069/g, '').toUpperCase();
const dotOK = (t) => !ARABIC.test(t) && [...dotStr(t)].every((c) => G5[c]);
const dotP = (size) => size * .1;
const dotW = (t, size) => { const n = [...dotStr(t)].length; return n ? n * 6 * dotP(size) - dotP(size) : 0; };
function dotText(P, L, x, y, t, size, op = 1, anchor = 'start') {
  const T = [...dotStr(t)], d = dotP(size), r = r2(d * .44), w = dotW(t, size);
  let cx = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x, path = '';
  for (const ch of T) { const g = G5[ch]; for (let i = 0; i < 35; i++) if (g[i] === '#') { const px = r2(cx + (i % 5) * d + d / 2 - r), py = r2(y - (7 - Math.floor(i / 5)) * d + d / 2); path += `M${px} ${py}a${r} ${r} 0 1 0 ${r2(2 * r)} 0a${r} ${r} 0 1 0 ${r2(-2 * r)} 0`; } cx += 6 * d; }
  if (!path) return '';
  const id = U(P);
  return `<defs><path id="${id}" data-text="${esc(t)}" d="${path}"/></defs><use href="#${id}" fill="${rgba(L, 1)}" filter="url(#${P}b2)" opacity="${r2(.5 * op)}"/><use href="#${id}" fill="${rgba(L, 1)}" filter="url(#${P}b1)" opacity="${r2(.8 * op)}"/><use href="#${id}" fill="${rgba(tintW(L, .55), Math.min(1, op + .15))}"/>`;
}

/* ------------------------------------------------------------------ a dot panel: every dot there is stands in the glass,
   the unlit ones just visible. amber: Ozaki's gas plasma panel, round glowing dots, capitals in cells of six columns.
   lcd: Lohr's liquid crystal, square dark dots a hair apart, small letters too, each as wide as it needs. PITCH: from dot to dot */
const PITCH = { amber: 1.15, lcd: 1.05 };
const panelStr = (k, t) => (k === 'lcd' ? [...plain(t)].map((c) => (/[a-z]/i.test(c.normalize('NFD')[0]) && c !== c.toUpperCase() ? c.normalize('NFD')[0] : dotStr(c))).join('') : dotStr(t));
const panelOK = (k, t) => !ARABIC.test(t) && [...panelStr(k, t)].every((c) => G5S[c] || G5[c]);
function panelRun(k, t) {      // the columns of a line, each a list of the rows that are lit
  const cols = [];
  for (const ch of panelStr(k, t)) {
    const g = G5S[ch] || G5[ch], n = g.length / 5, c = [0, 1, 2, 3, 4].map((x) => Array.from({ length: n }, (_, y) => y).filter((y) => g[y * 5 + x] === '#'));
    if (k === 'lcd') { if (ch === ' ') c.length = 3; else { while (!c[0].length) c.shift(); while (!c[c.length - 1].length) c.pop(); } }
    cols.push(...c, []);
  }
  cols.pop(); return cols;
}
const panelW = (k, t, d = PITCH[k]) => panelRun(k, t).length * d;
function panelText(P, k, L, x, y, t, op = 1, anchor = 'start', d = PITCH[k]) {
  const run = panelRun(k, t), x0 = anchor === 'end' ? x - run.length * d : anchor === 'middle' ? x - run.length * d / 2 : x, r = r2(d * .43), q = r2(d * .88); let path = '';
  run.forEach((rows, i) => rows.forEach((j) => { const px = x0 + i * d, py = y - (7 - j) * d; path += k === 'lcd' ? `M${r2(px)} ${r2(py)}h${q}v${q}h${-q}z` : `M${r2(px + d / 2 - r)} ${r2(py + d / 2)}a${r} ${r} 0 1 0 ${r2(2 * r)} 0a${r} ${r} 0 1 0 ${r2(-2 * r)} 0`; }));
  if (!path) return '';
  const id = U(P), def = `<defs><path id="${id}" data-text="${esc(t)}" d="${path}"/></defs>`;
  if (k === 'lcd') return def + `<use data-fx="1" href="#${id}" transform="translate(.5 .7)" fill="${rgba(LCD_INK, .17)}"/><use href="#${id}" fill="rgb(${op < .9 ? mix(LCD_INK, [192, 198, 176], .1) : LCD_INK})"/>`;
  return def + `<use href="#${id}" fill="${rgba(L, 1)}" filter="url(#${P}b2)" opacity="${r2(.4 * op)}"/><use href="#${id}" fill="${rgba(L, 1)}" filter="url(#${P}b1)" opacity="${r2(.6 * op)}"/><use href="#${id}" fill="${rgba(mix(L, [255, 236, 208], .3), Math.min(1, op + .1))}"/>`;
}
// the unlit dots of one line: n columns from x on, over the line's own rows (y: where the letters stand)
function panelOff(P, k, L, x, y, n, d = PITCH[k]) {
  const id = U(P), rows = k === 'lcd' ? 9 : 7, q = r2(d * .88), y0 = r2(y - 7 * d);
  return `<pattern id="${id}" x="${r2(x)}" y="${y0}" width="${d}" height="${d}" patternUnits="userSpaceOnUse">${k === 'lcd' ? `<rect width="${q}" height="${q}" fill="${rgba(LCD_INK, .028)}"/>` : `<circle cx="${d / 2}" cy="${d / 2}" r="${r2(d * .43)}" fill="${rgba(L, .065)}"/>`}</pattern><rect x="${r2(x)}" y="${y0}" width="${r2(n * d)}" height="${r2(rows * d)}" fill="url(#${id})"/>`;
}

/* ------------------------------------------------------------------ fluorescent bar meters (Black '84) */

/* ------------------------------------------------------------------ segment digits, as on a fluorescent display */
const SEG7 = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function segDigit(L, x, y, d, sz, on = 1, part = 'all') {
  // fluorescent segments as they are made: pointed ends with a hair of gap between them; unlit ones still faintly visible
  const w = sz * .55, h = sz, t = sz * .13, g = t * .28, segs = {
    a: ['h', 0, 0, w], d: ['h', 0, h - t, w], g: ['h', 0, h / 2 - t / 2, w],
    f: ['v', 0, 0, h / 2 + t / 2], b: ['v', w - t, 0, h / 2 + t / 2], e: ['v', 0, h / 2 - t / 2, h / 2 + t / 2], c: ['v', w - t, h / 2 - t / 2, h / 2 + t / 2] };
  const poly = ([o, x0, y0, len]) => {
    const p = o === 'h' ? [[x0 + g, y0 + t / 2], [x0 + g + t / 2, y0], [x0 + len - g - t / 2, y0], [x0 + len - g, y0 + t / 2], [x0 + len - g - t / 2, y0 + t], [x0 + g + t / 2, y0 + t]]
      : [[x0 + t / 2, y0 + g], [x0 + t, y0 + g + t / 2], [x0 + t, y0 + len - g - t / 2], [x0 + t / 2, y0 + len - g], [x0, y0 + len - g - t / 2], [x0, y0 + g + t / 2]];
    return p.map(([a, b]) => `${r2(a)},${r2(b)}`).join(' ');
  };
  let lit = '', dim = '';
  for (const [k, sg] of Object.entries(segs)) {
    if (on && SEG7[d] && SEG7[d].includes(k)) lit += `<polygon points="${poly(sg)}"/>`; else dim += `<polygon points="${poly(sg)}"/>`;
  }
  const tf = `transform="translate(${r2(x)} ${r2(y)}) skewX(-7)"`;
  if (part === 'lit') return lit ? `<g ${tf}>${lit}</g>` : '';
  if (part === 'dim') return dim ? `<g ${tf}>${dim}</g>` : '';
  return `<g ${tf}><g fill="${rgba(L, .08)}">${dim}</g><g fill="${rgba(mix(L, [255, 255, 255], .25), 1)}">${lit}</g></g>`;
}
const SEGT_W = (sz, n = 4) => sz * (.68 * (n - 1) + .55 + .22);      // four digits and the colon's own space
const segN = (st) => ((st.durS || 0) >= 6000 ? 5 : 4);      // a recording of a hundred minutes or more needs a fifth digit, from its start to its end
const segD = (sec, n) => [...(n > 4 ? [Math.floor(sec / 6000) % 10] : []), Math.floor(sec / 600) % 10, Math.floor(sec / 60) % 10, Math.floor(sec % 60 / 10), sec % 10];
function segTime(P, L, x, y, sec, sz, n = 4) {
  sec = Math.max(0, Math.floor(sec || 0));
  const dg = segD(sec, n);
  let lit = '', dim = '';
  dg.forEach((d, i) => { const cx = x + i * sz * .68 + (i >= n - 2 ? sz * .22 : 0); lit += segDigit(L, cx, y, d, sz, 1, 'lit'); dim += segDigit(L, cx, y, d, sz, 1, 'dim'); });
  // the colon: two dots in a space of their own between minutes and seconds (leaning with the digits)
  const c = x + sz * (1.35 + .68 * (n - 4)), dt = sz * .11;
  lit += `<rect x="${r2(c + sz * .03)}" y="${r2(y + sz * .27)}" width="${r2(dt)}" height="${r2(dt)}" rx="${r2(sz * .03)}"/><rect x="${r2(c - sz * .03)}" y="${r2(y + sz * .63)}" width="${r2(dt)}" height="${r2(dt)}" rx="${r2(sz * .03)}"/>`;
  // the unlit segments, then the lit ones with the glow they throw on the glass
  // an old display: the leading 0, lit for years, has burnt a ghost of itself into the phosphor
  const burn = COND === 'lived' ? `<g fill="${rgba(L, .07)}">${segDigit(L, x, y, 0, sz, 1, 'lit')}</g>` : '';
  return `<g fill="${rgba(L, .08)}">${dim}</g>${burn}<g filter="url(#${P}b2)" opacity=".5" fill="${rgba(L, 1)}">${lit}</g><g filter="url(#${P}b1)" opacity=".7" fill="${rgba(L, 1)}">${lit}</g><g fill="${rgba(tintW(L, .5), 1)}"${COND === 'lived' ? ' opacity=".93"' : ''}>${lit}</g>`;
}

/* ------------------------------------------------------------------ a liquid crystal display (Lohr)
   It makes no light: a grey-green reflector behind two sheets of glass, and dark crystal in front of it. Because the
   crystal floats a hair above the reflector, every lit segment drops a soft shadow of itself down and to the right; the
   segments that are off can just be made out */
const LCD_INK = [30, 33, 26], LCD_BG = ['#cfd2c5', '#c2c6b8'];
function lcdWindow(P, m, x, y, w, h, r = 2.5) {
  if (FLAT) return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${LCD_BG[0]}"/>`;
  const id = U(P);
  return `<rect x="${x - 2.2}" y="${y - 2.2}" width="${w + 4.4}" height="${h + 4.4}" rx="${r + 1.8}" fill="#2b2c2a"/><rect x="${x - 2.2}" y="${y - 2.2}" width="${w + 4.4}" height="${h + 4.4}" rx="${r + 1.8}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".5"/><rect x="${x - 1.4}" y="${r2(y + h + 1.5)}" width="${w + 2.8}" height=".5" rx=".25" fill="#fff" opacity=".22"/>
  <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${LCD_BG[1]}"/><stop offset=".3" stop-color="${LCD_BG[0]}"/><stop offset="1" stop-color="${LCD_BG[1]}"/></linearGradient><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#${id})"/>
  <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".3"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient><rect x="${x}" y="${y}" width="${w}" height="3" rx="${r}" fill="url(#${id}s)"/><rect x="${x}" y="${y}" width="1.6" height="${h}" rx=".8" fill="#000" opacity=".08"/>`;
}
// the glass on top: one soft reflection, no glow
function lcdGlass(P, w, h, r = 2.5) {
  if (FLAT) return '';
  const g = U(P), sk = h * .32, bx = w * .7, bw = Math.max(8, w * .13);
  return `<clipPath id="${g}c"><rect width="${w}" height="${h}" rx="${r}"/></clipPath><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".4" stop-color="#fff" stop-opacity=".16"/><stop offset=".6" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><g clip-path="url(#${g}c)"><path d="M${r2(bx)} 0 H${r2(bx + bw)} L${r2(bx + bw - sk)} ${h} H${r2(bx - sk)}Z" fill="url(#${g})"/></g><rect x="${r}" y=".5" width="${w - 2 * r}" height=".5" rx=".25" fill="#fff" opacity=".4"/>`;
}
// segment digits in crystal: m:ss with the first digit blank below ten minutes, and a minus while it counts down
function lcdTime(P, x, y, sec, sz, neg, n = 4) {
  sec = Math.max(0, Math.floor(sec || 0));
  const dg = segD(sec, n).map((d, i, a) => (i < n - 3 && !a.slice(0, i + 1).some(Boolean) ? null : d)), c = x + sz * (1.35 + .68 * (n - 4)), dt = r2(sz * .11), L = LCD_INK;
  let lit = '', dim = '';
  dg.forEach((d, i) => { const cx = x + i * sz * .68 + (i >= n - 2 ? sz * .22 : 0); lit += segDigit(L, cx, y, d, sz, 1, 'lit'); dim += segDigit(L, cx, y, d, sz, 1, 'dim'); });
  lit += `<rect x="${r2(c + sz * .03)}" y="${r2(y + sz * .27)}" width="${dt}" height="${dt}"/><rect x="${r2(c - sz * .03)}" y="${r2(y + sz * .63)}" width="${dt}" height="${dt}"/>`;
  const bar = `<rect x="${r2(x - sz * .42)}" y="${r2(y + sz * .44)}" width="${r2(sz * .3)}" height="${dt}"/>`;
  if (neg) lit += bar; else dim += bar;
  return `<g fill="${rgba(L, .05)}">${dim}</g><g fill="${rgba(L, .2)}" transform="translate(${r2(sz * .05)} ${r2(sz * .065)})">${lit}</g><g fill="${rgba(L, .94)}">${lit}</g>`;
}
function lcdText(x, y, t, size, weight, op = 1, anchor = 'start') {
  const b = `font-family="${TFONT}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}"${ARABIC.test(t) ? ' direction="rtl"' : ''}`;
  return `<text data-fx="1" x="${r2(x + .5)}" y="${r2(y + .7)}" ${b} fill="${rgba(LCD_INK, .17)}">${esc(t)}</text><text x="${x}" y="${y}" ${b} fill="rgb(${op < .9 ? mix(LCD_INK, [192, 198, 176], .14) : LCD_INK})">${esc(t)}</text>`;
}
/* an edgewise level meter (Lohr): a scale card behind a clear window, set into the body, a flat pointer sliding over it.
   The marks stand where the needle of a VU meter would: close together on the left, open on the right */
function edgeMeter(P, x, y, w, h, pad, fs, song) {      // song: not a level but the song's position, 0 to 100
  const id = U(P), at = (v) => x + pad + vuFrac(v) * (w - 2 * pad), O = `rgb(${ORANGE})`;
  let s = FLAT ? '' : `<rect x="${x - .8}" y="${y - .8}" width="${w + 1.6}" height="${h + 1.6}" rx="2.6" fill="#8f8d87"/><rect x="${x + .4}" y="${r2(y + h + .7)}" width="${w - .8}" height=".5" rx=".25" fill="#fff" opacity=".55"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#f7f6f2"/>
  <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".3"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient><rect x="${x}" y="${y}" width="${w}" height="3" rx="1.5" fill="url(#${id})"/>
`;
  // in 3D the card lies deep in its frame, behind the pane: the frame's shadow falls over its top and its left end
  if (FLAT) s = `<clipPath id="${id}k"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.6"/></clipPath><linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#15130f" stop-opacity=".62"/><stop offset=".18" stop-color="#15130f" stop-opacity=".34"/><stop offset=".48" stop-color="#15130f" stop-opacity=".10"/><stop offset="1" stop-color="#15130f" stop-opacity="0"/></linearGradient><linearGradient id="${id}l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#15130f" stop-opacity=".42"/><stop offset=".5" stop-color="#15130f" stop-opacity=".12"/><stop offset="1" stop-color="#15130f" stop-opacity="0"/></linearGradient><g clip-path="url(#${id}k)"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#e6e1d3"/><rect x="${x}" y="${y}" width="${w}" height="8.5" fill="url(#${id}t)"/><rect x="${x}" y="${y}" width="6" height="${h}" fill="url(#${id}l)"/></g>`;
  if (!song) s += `<rect x="${r2(at(0))}" y="${r2(y + h - 2.6)}" width="${r2(at(3) - at(0))}" height="1.5" fill="${O}"/><rect x="${r2(at(-20))}" y="${r2(y + h - 2)}" width="${r2(at(0) - at(-20))}" height=".5" fill="#2a2a29"/>`;
  if (song) {
    for (let i = 0; i <= 40; i++) { const X = x + pad + i * (w - 2 * pad) / 40, num = !(i % 4); s += `<rect x="${r2(X - .3)}" y="${r2(y + h - (num ? 5 : 3.6))}" width=".6" height="${num ? 3.8 : 2.4}" fill="#2a2a29"/>` + (num ? `<text data-scale="1" x="${r2(X)}" y="${r2(y + h - 6)}" font-family="${FONT}" font-size="${fs}" font-weight="600" text-anchor="middle" fill="#2a2a29">${i * 2.5}</text>` : ''); }
    return s;
  }
  [-20, -10, -7, -5, -3, -2, -1, 0, 1, 2, 3].forEach((v) => {
    const num = [-20, -10, -5, 0, 3].includes(v), c = v > 0 ? O : '#2a2a29', X = at(v);
    s += `<rect x="${r2(X - .3)}" y="${r2(y + h - (num ? 5.4 : 4))}" width=".6" height="${num ? 3.6 : 2.2}" fill="${c}"/>`;
    if (num) s += `<text data-scale="1" x="${r2(X)}" y="${r2(y + h - 6.6)}" font-family="${FONT}" font-size="${fs}" font-weight="600" text-anchor="middle" fill="${v > 0 ? '#b03a12' : '#2a2a29'}">${v > 0 ? '+' + v : Math.abs(v)}</text>`;
  });
  return s;
}
const edgePointer = (h) => `<rect x="1.1" y=".4" width="1.4" height="${r2(h - .4)}" fill="#000" opacity=".16"/><rect x=".3" y="0" width="1.4" height="${h}" fill="rgb(${ORANGE})"/>`;
const edgeGlass = (P, w, h) => lcdGlass(P, w, h, 2);
/* a dial's light: it stays where the lamp is while the disc turns under it */
function discLight(P, r) {
  if (FLAT) return '';
  const id = U(P);
  return `<radialGradient id="${id}" cx=".36" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".5" stop-color="#fff" stop-opacity=".08"/><stop offset=".75" stop-color="#000" stop-opacity=".03"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></radialGradient><circle cx="${r}" cy="${r}" r="${r}" fill="url(#${id})"/>
  <linearGradient id="${id}e" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient><circle cx="${r}" cy="${r}" r="${r - .4}" fill="none" stroke="url(#${id}e)" stroke-width=".8"/>
  <linearGradient id="${id}d" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".6"/></linearGradient><circle cx="${r}" cy="${r}" r="${r2(r * .55)}" fill="none" stroke="url(#${id}d)" stroke-width=".9"/>`;
}

/* ------------------------------------------------------------------ soft-touch keys (Black '84): flat, quiet, a small lamp above each */
// a soft-touch rubber key: a skirt you see the thickness of, a slightly domed matte cap, the legend pressed in
function softKey(p, m, L, w, h, icon, state, lit) {
  if (FLAT) return `<g transform="translate(${r2(w / 2 - softIc(h - 2.2) / 2)} ${r2(h / 2 - .3 - softIc(h - 2.2) / 2)}) scale(${Math.round(softIc(h - 2.2) / 24 * 1e4) / 1e4})" opacity="${state === 'locked' ? .3 : 1}"><path d="${ICON[icon]}" fill="#d3d5d8"/></g>`;
  const down = state === 'down', locked = state === 'locked', t = down ? 1 : 0, g = U(p), capH = h - 2.2;
  return `<rect x=".4" y="1.6" width="${w - .8}" height="${h}" rx="2.4" fill="#000" opacity=".65" filter="url(#${p}b1)"/>
  <rect x="0" y="${1 + t}" width="${w}" height="${h - 1 - t}" rx="2.4" fill="#0c0d0e"/>
  <g transform="translate(0 ${t})">
  <linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1">${m.metal ? '<stop offset="0" stop-color="#26272a"/><stop offset="1" stop-color="#1a1b1d"/>' : '<stop offset="0" stop-color="#34363a"/><stop offset=".45" stop-color="#232427"/><stop offset="1" stop-color="#17181a"/>'}</linearGradient>
  <radialGradient id="${g}d" cx=".5" cy=".05" r=".85"><stop offset="0" stop-color="#fff" stop-opacity="${down ? .04 : .11}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <rect x="0" y="0" width="${w}" height="${capH}" rx="2.2" fill="url(#${g})"/>
  <rect x="0" y="0" width="${w}" height="${capH}" rx="2.2" fill="url(#${g}d)"/>
  ${grain(p, 0, 0, w, capH, COND === 'lived' && /^(play|stop)$/.test(icon) ? .12 : .35)}${COND === 'lived' && /^(play|stop)$/.test(icon) ? `<radialGradient id="${g}w" cx=".5" cy=".42" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".07"/><stop offset=".6" stop-color="#fff" stop-opacity=".025"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><rect x="0" y="0" width="${w}" height="${capH}" rx="1.6" fill="url(#${g}w)"/>` : ''}
  <rect x=".5" y=".35" width="${w - 1}" height="${m.metal ? .5 : .6}" rx=".25" fill="#fff" opacity="${down ? .08 : m.metal ? .25 : .2}"/>
  <rect x=".2" y="${capH - .9}" width="${w - .4}" height=".9" rx=".45" fill="#000" opacity=".55"/>
  <g transform="translate(${r2(w / 2 - softIc(capH) / 2)} ${r2(capH / 2 - softIc(capH) / 2)}) scale(${Math.round(softIc(capH) / 24 * 1e4) / 1e4})" opacity="${locked ? .3 : 1}"><path d="${ICON[icon]}" fill="#000" opacity=".7" transform="translate(0 1.2)"/><path d="${ICON[icon]}" fill="${lit ? rgba(L, 1) : '#cfd2d6'}"/></g></g>`;
}
function softLed(p, L, on) {
  return `<rect x="0" y="0" width="7" height="2.4" rx=".6" fill="#0a0b0c"/><rect x=".6" y=".5" width="5.8" height="1.4" rx=".4" fill="${on ? rgba(L, 1) : rgba(L, .12)}"/>${on ? `<rect x="-1.5" y="-1.2" width="10" height="4.8" rx="2" fill="${rgba(L, .45)}" filter="url(#${p}b1)"/>` : ''}`;
}

/* ------------------------------------------------------------------ flush keys (Bauhaus): square, level with the face, one in colour */
// a Braun-style key: sits in a slot in the body, a matte cap with a slight dish, its edges catching the light
const softIc = (capH) => r2(Math.max(8, Math.min(12.5, capH * .56)));      // a soft key's icon: just over half its cap
function flushKey(p, m, w, h, icon, state, accent) {
  const isz = w > 60 ? 16.5 : r2(Math.max(8, Math.min(11.5, h * .45)));      // (the one wide key carries a larger symbol)
  if (FLAT) return flatIcon(w / 2, h / 2, isz, icon, accent ? '#fff6ec' : '#4a382a', state);
       // the icon: 45 % of the key (Lohr's keep more air round them)
  const down = state === 'down', locked = state === 'locked', fill = accent || (AGE_Y === 1 ? '#e8dfca' : '#e9e3d6'), ink = accent ? '#fff6ec' : '#4a382a', g = U(p), t = down ? .7 : 0;
  return `<rect x="-1" y="-1" width="${w + 2}" height="${h + 2}" rx="1.8" fill="#000" opacity=".3"/>
  <rect x="-1" y="${h + .2}" width="${w + 2}" height=".8" rx=".4" fill="#fff" opacity=".35"/>
  <g transform="translate(0 ${t})">
  <linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${down ? .02 : .2}"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${down ? .2 : .12}"/></linearGradient>
  <radialGradient id="${g}d" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#000" stop-opacity=".07"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <rect x="0" y="0" width="${w}" height="${h - t}" rx="1.3" fill="${fill}"/>
  <rect x="0" y="0" width="${w}" height="${h - t}" rx="1.3" fill="url(#${g})"/>
  <rect x="0" y="0" width="${w}" height="${h - t}" rx="1.3" fill="url(#${g}d)"/>
  ${grain(p, 0, 0, w, h - t, .1)}<radialGradient id="${g}s" cx=".42" cy=".22" r=".7"><stop offset="0" stop-color="#fff" stop-opacity="${down ? .04 : .14}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><rect x="0" y="0" width="${w}" height="${h - t}" rx="1.3" fill="url(#${g}s)"/>${COND === 'lived' && icon === 'play' ? `<radialGradient id="${g}w" cx=".5" cy=".55" r=".45"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><rect x="0" y="0" width="${w}" height="${h - t}" rx="1.3" fill="url(#${g}w)"/>` : ''}
  <rect x=".5" y=".35" width="${w - 1}" height=".55" rx=".27" fill="#fff" opacity="${down ? .15 : .6}"/>
  <rect x=".35" y=".6" width=".5" height="${h - t - 1.6}" fill="#fff" opacity="${down ? .05 : .25}"/>
  <rect x="${w - .85}" y=".6" width=".5" height="${h - t - 1.6}" fill="#000" opacity=".12"/>
  <rect x=".4" y="${h - t - .8}" width="${w - .8}" height=".6" rx=".3" fill="#000" opacity=".18"/>
  <g transform="translate(${r2(w / 2 - isz / 2)} ${r2((h - t) / 2 - isz / 2)}) scale(${Math.round(isz / 24 * 1e4) / 1e4})" opacity="${locked ? .3 : 1}"><path d="${ICON[icon]}" fill="${ink}"/></g></g>`;
}

/* ------------------------------------------------------------------ counter: mechanical drums */
function counterStatic(p, m, x, y, n) {
  const dw = 11.5, w = n * dw + 14, h = 22;
  let inner = '';
  for (let i = 0; i < n; i++) inner += `<rect x="${x + 4 + i * dw + (i >= n - 2 ? 6 : 0)}" y="${y + 2.5}" width="${dw - 1.2}" height="${h - 5}" rx="1" fill="#1a1a1b"/>`;
  inner += `<circle cx="${x + 4 + (n - 2) * dw + 2.6}" cy="${y + 8.6}" r=".95" fill="#e8e2d4"/><circle cx="${x + 4 + (n - 2) * dw + 2.6}" cy="${y + 13.4}" r=".95" fill="#e8e2d4"/>`;
  return { svg: well(p, m, x, y, w, h, 2.5, '#070707', inner), w, h, dw };
}
/* one drum: digits 9,0..9,0 stacked; shift by digit; the curvature shading lives in the glass layer */
function drum(p, dw, dh) {
  let s = `<rect width="${dw - 1.2}" height="${dh * 12}" fill="#232325"/>`;
  [9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].forEach((d, i) => { s += `<text x="${(dw - 1.2) / 2}" y="${r2(i * dh + dh * .74)}" font-family="${FONT}" font-size="${fz(12)}" font-weight="600" text-anchor="middle" fill="#eee8da">${d}</text>`; });
  return s;
}
function drumShade(dw, dh) {
  if (FLAT) return `<linearGradient id="dshf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".9"/><stop offset=".28" stop-color="#000" stop-opacity=".12"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset=".72" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".9"/></linearGradient><rect width="${dw - 1.2}" height="${dh}" fill="url(#dshf)"/>`;
  const id = U('dsh');
  return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".85"/><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></linearGradient><rect width="${dw - 1.2}" height="${dh}" fill="url(#${id})"/>`;
}

/* ------------------------------------------------------------------ the compact cassette (drawn in millimetres) */
/* what lies behind the window: the cassette's dark interior */
/* shell + label, with the window cut out; label text changes per song */

/* ================================================================== the Deck (M) */

/* Builds every layer of the Deck. Each layer: {name, x, y, w, h, svg (local coords), origin, kind}
   kind 'still' = baked once per look; 'part' = moves (transform); 'label' = re-baked per song */

function smlBtn(p, m, L, f, on) {
  if (FLAT) return `<text x="8.6" y="10" font-family="${FONT}" font-size="${fz(8)}" font-weight="700" text-anchor="middle" fill="${m.key.icon || m.ink}">${f}</text>`;
  const k = m.key, fill = k.tex ? `url(#${p}t_${k.tex})` : k.acrylic ? '#1a1a1e' : (k.fill ? k.fill[0] : '#ccc');
  const t = on ? 1.2 : 0, ink = k.icon || m.ink;
  return `<g transform="translate(0 ${t})"><rect x="0" y="0" width="20" height="${13 - t}" rx="2" fill="${fill}"/>
   <rect x="0" y="0" width="20" height="${13 - t}" rx="2" fill="url(#${p}lightTL)" opacity=".35"/>
   <rect x="0" y="${13 - t - 2.5}" width="20" height="2.5" rx="1" fill="#000" opacity=".16"/>
   ${k.iconHi ? `<text data-fx="1" x="9" y="9.35" font-family="${FONT}" font-size="${fz(8)}" font-weight="700" text-anchor="middle" fill="${k.iconHi}">${f}</text>` : ''}
   <text x="9" y="8.8" font-family="${FONT}" font-size="${fz(8)}" font-weight="700" text-anchor="middle" fill="${ink}">${f}</text>
   <circle cx="16.4" cy="3.4" r="1.85" fill="#141414" opacity=".75"/>
   <circle cx="16.4" cy="3.4" r="1.25" fill="${on ? rgba(L, 1) : '#3a3532'}"/>
   ${on ? `<circle cx="16.4" cy="3.4" r="2.6" fill="${rgba(L, .6)}" filter="url(#${p}b1)"/><circle cx="16.1" cy="3.1" r=".5" fill="#fff" opacity=".8"/>` : ''}</g>`;
}


/* S M L, the player button and the settings button, in one recess; then minimise and close. Shared by every form */
const FB_W = 140;           // the whole row, both recesses
function formButtons(add, P, m, L, at, st, X = [0, 22, 44, 68, 99, 119]) {
  if (FACEK === 'bauhaus') L = ORANGE;      // Lohr's lamps are orange, all of them
  ['S', 'M', 'L'].forEach((f, i) => {
    add('btn' + f, 'part', at[0] + X[i], at[1], 20, 14, smlBtn(P, m, L, f, (st.form || 'M') === f), { act: 'form:' + f });
  });
  add('btnSet', 'part', at[0] + X[3], at[1], 18, 14, setBtn(P, m, !!st.drawer), { act: 'drawer' });
  add('btnShade', 'part', at[0] + X[4], at[1], 18, 14, winBtn(P, m, 'shade'), { act: 'shade' });
  add('btnClose', 'part', at[0] + X[5], at[1], 18, 14, winBtn(P, m, 'close'), { act: 'close' });
}
/* the two recesses: S M L and settings, then minimise and close (the player is chosen from its maker's name) */
const keyTray = (P, m, x, y, w) => well(P, m, x, y, w, 18, 3, FACEK === 'bauhaus' ? TRAY_FLOOR : '#111');      // (Lohr's is shallow and painted like the case)
const buttonWells = (P, m, at) => keyTray(P, m, at[0] - 3, at[1] - 2, 92) + keyTray(P, m, at[0] + 96, at[1] - 2, 44);
// on the small and the large players they lie close together in one recess
const TUNE_W = [56, 44], FORM_BTN = [0, 21, 42, 64, 86, 105], formWell = (P, m, at) => keyTray(P, m, at[0] - 3, at[1] - 2, 129);
const WIN_ICON = {
  shade: '<rect x="5" y="8.2" width="8" height="1.5" rx=".5"/>',
  restore: '<rect x="5.2" y="3" width="7.6" height="6" rx=".8" fill="none" stroke-width="1.3"/>',
  close: '<path d="M5.6 3.4 12.4 9.8M12.4 3.4 5.6 9.8" fill="none" stroke-width="1.4" stroke-linecap="round"/>',
  left: '<path d="M11.6 3 5.8 6.6 11.6 10.2Z" stroke="none"/>',
  right: '<path d="M6.4 3 12.2 6.6 6.4 10.2Z" stroke="none"/>',
};
function pushBtn(p, m, L, label, w, lit) {
  if (FACEK === 'bauhaus') L = ORANGE;
  const lo = /^[a-z]/.test(label), sz = fz(lo ? 8.8 : 7.6), sp = lo ? 0 : .8;
  if (FLAT) return `<text x="${w / 2 - 3.5}" y="9.8" font-family="${FONT}" font-size="${sz}" font-weight="${lo ? 600 : 700}" letter-spacing="${sp}" text-anchor="middle" fill="${m.key.icon || m.ink}">${label}</text>`;
  const k = m.key, fill = k.tex ? `url(#${p}t_${k.tex})` : k.acrylic ? '#1a1a1e' : (k.fill ? k.fill[0] : '#ccc'), ink = k.icon || m.ink, t = lit ? 1.2 : 0;
  return `<g transform="translate(0 ${t})"><rect x="0" y="0" width="${w}" height="${13 - t}" rx="2" fill="${fill}"/>
   <rect x="0" y="0" width="${w}" height="${13 - t}" rx="2" fill="url(#${p}lightTL)" opacity=".35"/>
   <rect x="0" y="${10.5 - t}" width="${w}" height="2.5" rx="1" fill="#000" opacity=".16"/>
   <text x="${w / 2 - 3.5}" y="9.2" font-family="${FONT}" font-size="${sz}" font-weight="${lo ? 600 : 700}" letter-spacing="${sp}" text-anchor="middle" fill="${ink}">${label}</text>
   <circle cx="${w - 5.5}" cy="6" r="1.85" fill="#141414" opacity=".75"/><circle cx="${w - 5.5}" cy="6" r="1.25" fill="${lit ? rgba(L, 1) : '#3a3532'}"/>
   ${lit ? `<circle cx="${w - 5.5}" cy="6" r="2.6" fill="${rgba(L, .6)}" filter="url(#${p}b1)"/>` : ''}</g>`;
}
function winBtn(p, m, kind) {
  if (FLAT) return `<g transform="translate(0 .5)" fill="${m.key.icon || m.ink}" stroke="${m.key.icon || m.ink}">${WIN_ICON[kind]}</g>`;
  const k = m.key, fill = k.tex ? `url(#${p}t_${k.tex})` : k.acrylic ? '#1a1a1e' : (k.fill ? k.fill[0] : '#ccc'), ink = k.icon || m.ink;
  return `<rect x="0" y="0" width="18" height="13" rx="2" fill="${fill}"/>
   <rect x="0" y="0" width="18" height="13" rx="2" fill="url(#${p}lightTL)" opacity=".35"/>
   <rect x="0" y="10.5" width="18" height="2.5" rx="1" fill="#000" opacity=".16"/>
   ${k.iconHi ? `<g transform="translate(0 .55)" fill="${k.iconHi}" stroke="${k.iconHi}">${WIN_ICON[kind]}</g>` : ''}
   <g fill="${ink}" stroke="${ink}">${WIN_ICON[kind]}</g>`;
}

/* tape-position fader: a slot with a scale; the cap (a part) slides along it */
function seekStatic(P, m, x, y, w, label) {
  let s = well(P, m, x, y + .5, w, 4, 2, '#0a0a0b');
  for (let i = 0; i <= 20; i++) { const tx = x + 6 + i * (w - 12) / 20; s += `<rect x="${r2(tx - .3)}" y="${y + 8}" width=".6" height="${i % 5 ? 2 : 3.6}" fill="${m.ink}" opacity="${i % 5 ? .55 : .9}"/>`; }
  return s + txt(P, m, x, y + 22.2, label, { size: TS.label, ls: 1.2 });
}
function seekCap(P, m) {
  if (FLAT) return '';
  return switchSlider(P, m).replace(/width="12"/g, 'width="14"').replace(/width="11.2"/g, 'width="13.2"');
}
function addSeek(add, P, m, x, y, w, st) {
  const cw = 14, travel = w - 12;
  add('seekCap', 'part', x + 6 - cw / 2, y - 3, cw, 10.4, seekCap(P, m), { shiftX: (st.prog || 0) * travel });
  add('hitSeek', 'hit', x - 4, y - 8, w + 8, 20, '', { act: 'seek', seek: { x0: x + 6, w: travel } });
}
function setBtn(p, m, on) {
  if (FLAT) return [5.4, 9, 12.6].map((x) => `<circle cx="${x}" cy="6.9" r="1.05" fill="${m.key.icon || m.ink}"/>`).join('');
  const k = m.key, fill = k.tex ? `url(#${p}t_${k.tex})` : k.acrylic ? '#1a1a1e' : (k.fill ? k.fill[0] : '#ccc');
  const t = on ? 1.2 : 0, ink = k.icon || m.ink;
  return `<g transform="translate(0 ${t})"><rect x="0" y="0" width="18" height="${13 - t}" rx="2" fill="${fill}"/>
   <rect x="0" y="0" width="18" height="${13 - t}" rx="2" fill="url(#${p}lightTL)" opacity=".35"/>
   <rect x="0" y="${13 - t - 2.5}" width="18" height="2.5" rx="1" fill="#000" opacity=".16"/>
   ${[5.4, 9, 12.6].map((x) => `<circle cx="${x}" cy="5.6" r="1.05" fill="${ink}"/>`).join('')}</g>`;
}
const kbedW = (keys) => keys.reduce((a, [, w]) => a + w + 3, 0) + 3;

/* a lit display: dark glass, text glowing in the light colour */
function displayGlass(P, m, L, x, y, w, h) {
  if (FLAT) return '';
  return well(P, m, x, y, w, h, 4, '#08090a', `<radialGradient id="${P}dg${x}" cx=".3" cy="0" r="1.1"><stop offset="0" stop-color="${rgba(L, .16)}"/><stop offset="1" stop-color="${rgba(L, 0)}"/></radialGradient><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${P}dg${x})"/>`);
}
function litText(P, L, x, y, t, size, weight, op = 1, anchor = 'start') {
  const r = ARABIC.test(t), a = anchor;  // for right-to-left text the caller gives the right edge
  const b = `x="${x}" y="${y}" font-family="${TFONT}" font-size="${size}" font-weight="${weight}" text-anchor="${a}"${r ? ' direction="rtl"' : ''}`;
  return `<text ${b} fill="${rgba(L, .7 * op)}" filter="url(#${P}b2)">${esc(t)}</text><text ${b} fill="${rgba(mix(L, [255, 248, 236], .42), op)}">${esc(t)}</text>`;
}
/* what a display shows: title and artist (with song facts), or the current and next lyric line */
const idle = (st) => (st.off === 'port' ? ['No connection', 'Restart the Mac'] : st.off ? ['Spotify is off', 'Open Spotify'] : ['Nothing playing', 'Play a song']);      // two short lines: they must fit the smallest display whole
const songLine = (st, sep) => st.title + (st.artist ? sep + st.artist : '');
function lines(st) {
  if (!st.title) return idle(st);
  if (st.lyrics) return [st.lyricNow || st.lyricMsg || '♪', st.lyricNext || ''];
  const iso = (t) => (ARABIC.test(t) ? '\u2067' + t + '\u2069' : '\u2066' + t + '\u2069');      // each piece keeps its own direction
  return [st.title, st.facts && ARABIC.test((st.artist || '') + st.facts) ? iso(st.artist || '') + '  ·  ' + iso(st.facts) : (st.artist || '') + (st.facts ? '  ·  ' + st.facts : '')];
}
/* text width estimate in design units (the player measures exactly) */
const FW = { [FACE.jost]: .52, [FACE.silver]: .58, [FACE.black84]: .42, [FACE.bauhaus]: .53 };
let measureW = null;
const textW = (t, size, weight = 500, family = FONT) => (measureW ? measureW(t, size, weight, family) : t.length * size * (ARABIC.test(t) ? .47 : FW[family] || .52) * (weight >= 600 ? 1.04 : 1));

/* ================================================================== the Pocket (S) */
function fmtT(sec, neg) {
  sec = Math.max(0, Math.floor(sec || 0));
  return (neg ? '−' : '') + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}

/* ================================================================== the Walkman (S): a personal stereo, the tape seen through its window */

/* ================================================================== the Tuner (L) */
const SOURCES = ['PLAYLISTS', 'ALBUMS', 'LIKED', 'RADIO'];
const STATION = 118;   // design units between stations on the dial
function flyDimple(P, m, R) {
  const fr = R * .74, x = R + fr * .52, y = R;
  // in 3D: a round hollow for the fingertip, turned into the face
  if (FLAT) { const g = U(P); return `<linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".62"/><stop offset=".55" stop-color="#000" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity=".22"/></linearGradient><circle cx="${r2(x)}" cy="${y}" r="5.4" fill="url(#${g})"/><circle cx="${r2(x)}" cy="${y}" r="5.4" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width=".45"/>`; }
  return `<circle cx="${x + .4}" cy="${y + .8}" r="6.2" fill="#fff" opacity=".25"/><circle cx="${x}" cy="${y}" r="6" fill="#000" opacity=".35"/><circle cx="${x}" cy="${y}" r="5.2" fill="url(#${P}lightTL)" opacity=".6" transform="rotate(180 ${x} ${y})"/>`;
}

// RADIUS: each body's own corner, so the window around it is cut to the same curve
const RADIUS = { silver: 2.4, black84: 2.4, bauhaus: { M: 16, S: 16, L: 16, Z: 11 }, dat: 2.4 };
const VF = (md) => md === 'black84' || md === 'dat';      // the players with a fluorescent display and soft keys
const radiusOf = (md, form) => (typeof RADIUS[md] === 'object' ? RADIUS[md][form] : RADIUS[md]) || 0;

/* compose all layers into one SVG (pictures, and the inside-Spotify fallback) */
function composeSVG(D) {
  let body = '';
  D.layers.forEach((l) => {
    if (l.kind === 'hit') return;
    let tf = `translate(${r2(l.x)} ${r2(l.y)})`;
    let inner = l.svgStill || l.svg;
    if (l.shiftX) inner = `<g transform="translate(${r2(l.shiftX)} 0)">${inner}</g>`;
    if (l.shiftY) inner = `<g transform="translate(0 ${r2(l.shiftY)})">${inner}</g>`;
    if (l.scale) inner = `<g transform="translate(${l.origin[0]} ${l.origin[1]}) scale(${r2(l.scale * 1000) / 1000}) translate(${-l.origin[0]} ${-l.origin[1]})">${inner}</g>`;
    if (l.rotate) inner = `<g transform="rotate(${r2(l.rotate)} ${l.origin[0]} ${l.origin[1]})">${inner}</g>`;
    if (l.clip) { const id = `${D.prefix}c_${l.name}`; inner = `<clipPath id="${id}"><rect x="${l.clip[0]}" y="${l.clip[1]}" width="${l.clip[2]}" height="${l.clip[3]}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`; }
    body += `<g data-layer="${l.name}" data-kind="${l.kind}" data-box="${r2(l.x)} ${r2(l.y)} ${r2(l.w)} ${r2(l.h)}" transform="${tf}">${inner}</g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${D.w} ${D.h}" width="${D.w}" height="${D.h}"><style>${fontsIn(body)}</style>${defs(D.prefix, D.px)}${body}</svg>`;
}

/* ------------------------------------------------------------------ the makers: each player carries an invented maker's
   name in that maker's own logotype, small, as the real ones were */
const MK = {
  silver: { name: 'OZAKI', font: `'Krona One',Jost,sans-serif`, size: 10, w: 400, ls: .7, fw: .86 },              // printed in black, wide and firm
  black84: { name: 'VECTONIC', font: `'Barlow Condensed',Jost,sans-serif`, size: 15, w: 700, ls: 1.1, fw: .47, italic: true },  // a plain slanted wordmark, raised from the door metal
  bauhaus: { name: 'LOHR', font: `Jost,sans-serif`, size: 11.5, w: 700, ls: .7, fw: .64 },                      // plain and firm
  dat: { name: 'TECHNIX', font: `Archivo,Jost,sans-serif`, size: 12.5, w: 700, ls: 2.4, fw: .7 },               // wide, spaced capitals printed in the panel's own ink
};
const makerW = (md) => { const g = MK[md], n = g.name.length; return r2((measureW ? measureW(g.name, g.size, g.w, g.font) : n * g.size * g.fw) + g.ls * (n - 1) + (g.speed ? 15 : 0)); };
// the maker's name is also the way to the other players: a hit area over it
const makerHit = (add, md, x, y) => add('hitMaker', 'hit', r2(x - 5), r2(y - MK[md].size - 3), r2(makerW(md) + 10), r2(MK[md].size + 9), '', { act: 'showroom' });
function makerLogo(md, P, m, x, y, anchor = 'start') {
  const g = MK[md], w = makerW(md), x0 = anchor === 'middle' ? x - w / 2 : x;
  const t = (dy, fill, op, fx) => `<text${fx ? ' data-fx="1"' : ''} x="${r2(x0 + (g.speed ? 15 : 0))}" y="${r2(y + dy)}" font-family="${g.font}" font-size="${g.size}" font-weight="${g.w}"${g.italic ? ' font-style="italic"' : ''} letter-spacing="${g.ls}" fill="${fill}"${op < 1 ? ` opacity="${op}"` : ''}>${esc(g.name)}</text>`;
  if (md === 'silver' || md === 'dat') return t(0, m.ink, 1);
  if (md === 'black84') {
    // raised lettering: a shadow under it and light on its upper edge
    return `<g data-fx="1">${t(.8, '#000', .55, 1)}</g>` + t(0, m.ink, 1) + `<g data-fx="1" opacity=".22">${t(-.5, '#fff', 1, 1)}</g>`;
  }

  return t(0, '#2e2e2d', 1);
}
// the model line printed beside the maker's name
function modelLine(md, P, m, x, y, text, o = {}) {
  if (md === 'bauhaus') { const [a, ...b] = text.split('  '); return `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${fz(9.5)}" font-weight="600" fill="#2e2e2d">${esc(a)}</text>` + (b.length ? `<text x="${r2(x + textW(a, 9.5, 600) + 6)}" y="${y}" font-family="${FONT}" font-size="${fz(9)}" font-weight="400" fill="#615f5a">${esc(b.join('  '))}</text>` : ''); }
  return txt(P, m, x, y, text, { size: 7.6, weight: 600, ls: 1.4 });
}

/* ================================================================== the collection: four players, each its own product
   Silver (a late-1970s silver deck), Black '84 (logic-control era),
   Bauhaus (a white radio-cassette after Braun). They share only the cassette and the small helpers above. */

/* ================================================================== the cassettes: twelve tapes, twelve products
   Each player and colourway loads its own tape, made the way tapes of its time were made: screwed or welded shells,
   opaque, smoked or clear plastic, paper labels or ink printed on the plastic, ferric, chrome or metal tape.
   The album's colours go only where a maker printed ink (stripes, stickers, rules); the plastic keeps its own colour. */
const darken = (c, t) => mix(c, [0, 0, 0], t), tintW = (c, t) => mix(c, [255, 255, 255], t);
const lumOf = (c) => .3 * c[0] + .59 * c[1] + .11 * c[2];
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const hexRgb = (h) => { const v = parseInt(String(h).slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
function toHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
function fromHsl(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map((v) => Math.round((v + m) * 255));
}
const relLum = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
const contrastOf = (a, b) => { const x = relLum(a), y = relLum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
/* the printing on a tape is its maker's, always in the same colours. Only the hand that wrote on it may follow the album: out
   of the pens that lay on the desk it takes the one nearest to the cover's main colour (ballpoint blue when it has none) */
const PENS = [[222, '#1f2b5c', '#33407a'], [355, '#6e1f28', '#87353c'], [150, '#1d4636', '#345c4b'], [275, '#40285e', '#57407a'], [30, '#4a3020', '#634632']];
function penOf(pal, d) {
  const c = d.text.font === F_HAND && pal && pal.vivid, [h, s] = c ? toHsl(c) : [0, 0]; if (s < .14) return [d.text.ink, d.text.ink2];
  return PENS.reduce((a, b) => { const far = (p) => Math.abs((p[0] - h + 540) % 360 - 180); return far(b) < far(a) ? b : a; }).slice(1);
}

/* ------------------------------------------------------------------ the compact cassette (drawn in millimetres) */
const CAS = { W: 100.4, H: 63.8, hubL: [28.8, 27.6], hubR: [71.6, 27.6], hubR0: 10.6, packMax: 23.4, win: [20.5, 18.2, 59.4, 18.8] };
let FLAT = false;          // true while a deck is drawn for its 3D mode: only what is printed, no light and no thickness
const solid = (f) => (FLAT ? '' : f());      // what is an object in the 3D mode: its picture takes its place
const flatMat = (m) => (FLAT ? Object.assign({}, m, { engraved: false, under: null, legendGlow: null }) : m);
const CAS_K = 1.72;          // one scale for every deck: the tape is the same size whichever player holds it
function packRadii(prog) {
  const a = CAS.hubR0 ** 2, b = CAS.packMax ** 2;
  return [Math.sqrt(a + (1 - prog) * (b - a)), Math.sqrt(a + prog * (b - a))];
}
// the three tape formulations, as they look wound on the hub: ferric oxide brown, chrome dark chocolate, metal charcoal
const TAPE = {
  ferric: { c: ['#2c1b10', '#4a2f1b', '#5c3b22', '#24160c'], ring: '#a07450', edge: '#8a6440', run: '#5a3a20', runHi: '#a2774c' },
  chrome: { c: ['#17110e', '#271c16', '#33261e', '#0f0b09'], ring: '#6e5644', edge: '#4e3c30', run: '#2a1e17', runHi: '#6a5240' },
  metal: { c: ['#141416', '#222225', '#2e2e31', '#0b0b0c'], ring: '#7e8288', edge: '#5a5d62', run: '#232326', runHi: '#7a7e84' },
};
/* reel part: drawn around (R,R) where R = packMax; pack scaled by the player. Tape wound on a hub shows only its edges,
   thousands of them, so it is satin and takes the light like a turned disc: two soft fans of light that stay where they
   are while the reel turns, and a few irregular bands where the winding was stopped and started. No even grooves */
function reelPack(p, d, side = 0) {
  const R = CAS.packMax, pk = U(p), t = TAPE[(d && d.tape) || 'ferric'], rn = rnd(((d && d.year) || 1980) * 3 + side * 17), metal = d && d.tape === 'metal';
  const fan = (a, w, col, op) => { const q = (x) => `${r2(R + Math.cos(x) * R * 1.1)} ${r2(R + Math.sin(x) * R * 1.1)}`; return `<path d="M${R} ${R} L${q(a - w)} L${q(a)} L${q(a + w)}Z" fill="${col}" opacity="${op}"/>`; };
  let bands = '';
  for (let r = .5; r < .96;) { const w = .008 + rn() * .05, l = rn(); if (l > .42) bands += `<circle cx="${R}" cy="${R}" r="${r2(R * (r + w / 2))}" fill="none" stroke="${l > .74 ? t.ring : '#000'}" stroke-width="${r2(R * w)}" opacity="${r2(l > .74 ? .05 + rn() * .1 : .06 + rn() * .1)}"/>`; r += w + rn() * .05; }
  // one or two turns that stand a hair proud of the rest
  bands += [.58 + rn() * .12, .78 + rn() * .14].map((f) => `<circle cx="${R}" cy="${R}" r="${r2(R * f)}" fill="none" stroke="${t.ring}" stroke-width=".16" opacity=".4"/>`).join('');
  return `<radialGradient id="${pk}" cx=".5" cy=".5" r=".5"><stop offset=".40" stop-color="${t.c[0]}"/><stop offset=".5" stop-color="${t.c[1]}"/><stop offset=".96" stop-color="${t.c[2]}"/><stop offset="1" stop-color="${t.c[3]}"/></radialGradient>
  <clipPath id="${pk}c"><circle cx="${R}" cy="${R}" r="${R}"/></clipPath><filter id="${pk}b" x="-.2" y="-.2" width="1.4" height="1.4"><feGaussianBlur stdDeviation="2"/></filter>
  <circle cx="${R}" cy="${R}" r="${r2(R + .35)}" fill="#000" opacity=".4"/>
  <circle cx="${R}" cy="${R}" r="${R}" fill="url(#${pk})"/>${bands}
  <g clip-path="url(#${pk}c)"><g filter="url(#${pk}b)">${fan(-2.2, .3, t.edge, metal ? .75 : .6)}${fan(.94, .3, t.edge, metal ? .5 : .4)}${fan(-.6, .45, '#000', .3)}${fan(2.54, .45, '#000', .3)}</g></g>
  <circle cx="${R}" cy="${R}" r="${r2(R - .12)}" fill="none" stroke="${t.edge}" stroke-width=".22" opacity=".55"/>${COND === 'lived' ? [.66, .85].map((f, i) => `<circle cx="${R}" cy="${R}" r="${r2(R * f)}" fill="none" stroke="${t.ring}" stroke-width="${i ? .5 : .35}" opacity=".3"/>`).join('') : ''}`;
}
// the hub: white, black or clear plastic, six drive teeth inside, the clamp that holds the tape's end
const HUB = {
  white: { f: '#efebe2', ring: '#9a948a', in: '#c9c3b8', tooth: '#e6e1d6', seam: '#9a948a', hi: .35 },
  cream: { f: '#e8dcc4', ring: '#8f7f62', in: '#c2b394', tooth: '#e0d3b8', seam: '#8f7f62', hi: .3 },
  black: { f: '#1c1c1e', ring: '#050505', in: '#3a3a3d', tooth: '#2c2c2f', seam: '#46464a', hi: .18 },
  clear: { f: 'rgba(236,242,246,.32)', ring: 'rgba(255,255,255,.55)', in: 'rgba(255,255,255,.45)', tooth: 'rgba(255,255,255,.7)', seam: 'rgba(255,255,255,.4)', hi: .25 },
};
// Everything on the hub turns with it, so nothing here may be lit from one side: its light is drawn on the shell (hubLight)
function reelHub(p, d) {
  const R = CAS.hubR0, h = HUB[(d && d.hub) || 'white'], dark = d && d.hub === 'black';
  let s = `<circle cx="${R}" cy="${R}" r="${R}" fill="${h.f}"/>
  <circle cx="${R}" cy="${R}" r="${r2(R - .2)}" fill="none" stroke="${h.ring}" stroke-width=".35"/>
  <circle cx="${R}" cy="${R}" r="7" fill="none" stroke="${h.in}" stroke-width=".45"/><circle cx="${R}" cy="${R}" r="6.6" fill="none" stroke="#fff" stroke-width=".3" opacity="${dark ? .12 : .6}"/>`;
  // the clamp: a separate wedge pressed into the rim, holding the tape's end; and the marks of the moulding pins
  const at = (a, r) => `${r2(R + Math.sin(a) * r)} ${r2(R - Math.cos(a) * r)}`;
  s += `<path d="M${at(-.3, 10.4)} L${at(-.2, 7.8)} A7.8 7.8 0 0 1 ${at(.2, 7.8)} L${at(.3, 10.4)}" fill="#000" fill-opacity="${dark ? .25 : .05}" stroke="${h.seam}" stroke-width=".3" stroke-linejoin="round" opacity=".75"/>`;
  s += [2.1, 4.2].map((a) => { const [x, y] = at(a, 8.8).split(' '); return `<circle cx="${x}" cy="${y}" r=".62" fill="none" stroke="${h.seam}" stroke-width=".22" opacity=".6"/>`; }).join('');
  if (d && d.hub === 'clear') for (let i = 0; i < 3; i++) s += `<rect x="${R - .3}" y=".8" width=".6" height="${R - 5.9}" fill="#fff" opacity=".35" transform="rotate(${i * 120 + 60} ${R} ${R})"/>`;
  // the hole, the deck's spindle standing in it (three fins, each driving a tooth), the six teeth
  s += `<circle cx="${R}" cy="${R}" r="4.9" fill="#0b0b0c"/><g class="rp-spin">${[0, 120, 240].map((a) => `<rect x="${R - .55}" y="${R - 4.1}" width="1.1" height="3" rx=".35" fill="#8e9399" transform="rotate(${a + 23} ${R} ${R})"/>`).join('')}
  <circle cx="${R}" cy="${R}" r="2.7" fill="#6c7177"/><circle cx="${R}" cy="${R}" r="2.2" fill="#a9afb5"/><circle cx="${R}" cy="${R}" r="1.25" fill="#d5d9dd"/><circle cx="${R}" cy="${R}" r=".4" fill="#4d5156"/></g>`;
  for (let i = 0; i < 6; i++) s += `<path d="M${R - .62} ${R - 4.95} h1.24 l-.2 1.4 h-.84Z" fill="${h.tooth}" transform="rotate(${i * 60} ${R} ${R})"/>`;
  return s + `<circle cx="${R}" cy="${R}" r="4.95" fill="none" stroke="#000" stroke-width=".25" opacity=".45"/>`;
}

/* ---------- shared pieces of a cassette shell */
const rrect = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
const CAS_HOLES = [[15.6, 5.2], [32.4, 7.6], [46.2, 8], [60.4, 7.6], [79.6, 5.2]];
const NOTCH = 4.6;                                                                        // the openings the heads come through
const circP = (x, y, r) => `M${r2(x - r)} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const PIN_HOLES = [[25.6, 56.4, 1.7], [CAS.W - 25.6, 56.4, 1.7], [36.2, 56, 2.2], [CAS.W - 36.2, 56, 2.2]];      // outside: the deck's locating pins; inside: the capstan's holes
const HOLES_P = CAS_HOLES.map(([x, w]) => `M${x} ${CAS.H - NOTCH}h${w}v${NOTCH}h${-w}Z`).join('') + PIN_HOLES.map((h) => circP(...h)).join('');
const SPIN_R = 5.6, SPIN_P = [CAS.hubL, CAS.hubR].map(([x, y]) => circP(x, y, SPIN_R)).join('');      // the round holes the deck's spindles come through
const SCREW5 = [[4.2, 4.2], [CAS.W - 4.2, 4.2], [4.2, CAS.H - 4.2], [CAS.W - 4.2, CAS.H - 4.2], [CAS.W / 2, 53.6]];
function casScrews(pts, metal, sink) {
  if (FLAT) return '';
  return pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="1.5" fill="rgb(${sink})"/><circle cx="${x}" cy="${y}" r="1.05" fill="${metal[0]}"/><circle cx="${x - .25}" cy="${y - .3}" r=".5" fill="${metal[1]}" opacity=".7"/><path d="M${x - .75} ${y}H${x + .75}M${x} ${y - .75}V${y + .75}" stroke="${metal[2] || '#2a2a2a'}" stroke-width=".3" transform="rotate(${[12, 40, 75, 25, 60, 50][i % 6]} ${x} ${y})"/>`).join('');
}
// a welded shell: no screws, a fine seam all round where the two halves were fused, two moulded locating pins
function casWeld(shell, r, light) {
  if (FLAT) return '';
  return `<path d="${rrect(.9, .9, CAS.W - 1.8, CAS.H - 1.8, Math.max(.6, r - .8))}" fill="none" stroke="${light ? '#000' : '#fff'}" stroke-opacity="${light ? .12 : .1}" stroke-width=".25"/>` +
    [[5.4, 5.4], [CAS.W - 5.4, 5.4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.1" fill="rgb(${darken(shell, .3)})" opacity=".55"/><circle cx="${x - .2}" cy="${y - .25}" r=".45" fill="#fff" opacity=".18"/>`).join('');
}
// the write-protect tabs: in place on a blank tape, broken out on a pre-recorded one
function casTabs(shell, out) {
  if (FLAT) return '';
  return [9.5, CAS.W - 13.5].map((x) => out ? `<rect x="${x}" y="0" width="4" height="2.4" fill="#070708"/>` : `<rect x="${x}" y="0" width="4" height="1.6" fill="rgb(${darken(shell, .3)})"/><path d="M${x} 1.6h4" stroke="#000" stroke-opacity=".35" stroke-width=".2"/>`).join('');
}
// the head end: thicker than the rest of the shell, wider at the edge, with its openings
function casHead(d, shell, op = 1) {
  if (FLAT) return '';
  const W = CAS.W, H = CAS.H, hd = darken(shell, .1), light = lumOf(shell) > 150;
  let s = `<path d="M21.6 49.4 H${W - 21.6} L${W - 13.8} ${H} H13.8Z${HOLES_P}" fill="${rgb(hd)}" opacity="${op}" fill-rule="evenodd"/>
  <path d="M14.1 ${H - .4} L21.8 49.6 H${W - 21.8}" fill="none" stroke="#fff" stroke-opacity="${light ? .55 : .2}" stroke-width=".35" stroke-linejoin="round"/>
  <path d="M${W - 21.6} 49.5 L${W - 13.9} ${H - .4}" fill="none" stroke="#000" stroke-opacity="${light ? .3 : .55}" stroke-width=".4"/>`;
  return s + casEdges(light);
}
// each opening's own thickness: its upper edge in shade, the lip of every round hole catching the light below
function casEdges(light) {
  if (FLAT) return '';
  return CAS_HOLES.map(([x, w]) => `<rect x="${x}" y="${r2(CAS.H - NOTCH)}" width="${w}" height=".5" fill="#000" opacity=".5"/>`).join('') +
    PIN_HOLES.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width=".3"/><path d="M${r2(x - r * .8)} ${r2(y + r * .75)} A${r2(r * 1.1)} ${r2(r * 1.1)} 0 0 0 ${r2(x + r * .8)} ${r2(y + r * .75)}" fill="none" stroke="#fff" stroke-opacity="${light ? .6 : .2}" stroke-width=".25"/>`).join('');
}
/* the tape's way through the shell. It leaves the left reel on its outer side, turns round a roller in the corner, runs
   along the open edge past the heads and back over the other roller to the right reel. The straight runs follow the
   reels as one empties and the other fills */
const CAS_ROLL = [[9.7, 59.5, 2.6], [CAS.W - 9.7, 59.5, 2.6]], RUN_Y = 62.1;
function tapeRuns(hubs, radii, rolls) {
  return hubs.map(([x1, y1], i) => {
    const [x2, y2, q] = rolls[i], r = radii[i], dx = x2 - x1, dy = y2 - y1, D = Math.hypot(dx, dy), c = (r - q) / D, k = Math.sqrt(Math.max(0, 1 - c * c)), sd = i ? -1 : 1;
    const nx = dx / D * c - sd * dy / D * k, ny = dy / D * c + sd * dx / D * k;
    return `M${r2(x1 + nx * r)} ${r2(y1 + ny * r)} L${r2(x2 + nx * q)} ${r2(y2 + ny * q)} A${q} ${q} 0 0 ${i} ${x2} ${r2(y2 + q)}`;
  }).join(' ');
}
const tapeLine = (path, t, w = .55, cls = '') => `<path${cls} d="${path}" fill="none" stroke="${t.run}" stroke-width="${w}" stroke-linejoin="round"/><path${cls} d="${path}" fill="none" stroke="${t.runHi}" stroke-width="${r2(w * .3)}" stroke-opacity=".7" stroke-linejoin="round"/>`;
// the run along the open edge, and the felt pad on its spring behind it. At rest it is straight; Play brings the heads up,
// and they push the tape and the pad back into the shell; the roller carries it on to the capstan (the runtime moves between the two, with the heads)
const NIP_REST = `M${CAS_ROLL[0][0]} ${RUN_Y} L23.8 ${RUN_Y} L33.8 ${RUN_Y} L38.6 ${RUN_Y} L47.2 ${RUN_Y} L50.2 ${RUN_Y} L53.2 ${RUN_Y} L62.6 ${RUN_Y} L64.2 ${RUN_Y} L65.8 ${RUN_Y} L76.6 ${RUN_Y} L${CAS_ROLL[1][0]} ${RUN_Y}`;
const NIP_UP = `M${CAS_ROLL[0][0]} ${RUN_Y} L23.8 ${RUN_Y} L33.8 60.7 L38.6 60.7 L47.2 60.5 L50.2 60.25 L53.2 60.5 L62.6 58.1 L64.2 57.85 L65.8 58.1 L76.6 ${RUN_Y} L${CAS_ROLL[1][0]} ${RUN_Y}`;
const NIP_PAD = 1.75;
function casNip(d, up) {
  const t = TAPE[d.tape], X = CAS.W / 2, y = RUN_Y - .25;
  return `<g class="rp-pad"${up ? ` transform="translate(0 ${-NIP_PAD})"` : ''}><path d="M${X - 7.4} ${y - 1.9} Q${X} ${y - .9} ${X + 7.4} ${y - 1.9}" fill="none" stroke="#a98a58" stroke-width=".35"/><rect x="${X - 2.3}" y="${r2(y - 1.35)}" width="4.6" height="1.35" rx=".25" fill="#d2c19c"/><rect x="${X - 2.3}" y="${r2(y - .4)}" width="4.6" height=".4" fill="#a8946c"/></g>` + tapeLine(up ? NIP_UP : NIP_REST, t, .5, ' class="rp-run"');
}
// what a clear or smoked shell lets you see: the slip sheets the reels turn between, the guide rollers in the corners
function casInternals(d) {
  const W = CAS.W, sheet = d.sheet || [214, 232, 240];
  let s = `<path d="${rrect(5, 4.6, W - 10, 46.6, 3)}" fill="${rgb(sheet)}" opacity="${d.sheetOp || .1}"/><path d="${rrect(5, 4.6, W - 10, 46.6, 3)}" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width=".25"/>`;
  // the sheet is creased along its length, so that it presses lightly on the reels
  s += [13.6, 41.8].map((y) => `<path d="M5.4 ${y} H${W - 5.4}" stroke="#fff" stroke-opacity=".1" stroke-width=".35"/><path d="M5.4 ${y + .35} H${W - 5.4}" stroke="#000" stroke-opacity=".14" stroke-width=".35"/>`).join('');
  return s;
}
const casRollers = () => CAS_ROLL.map(([x, y, q]) => `<circle cx="${x}" cy="${y + .3}" r="${q}" fill="#000" opacity=".35"/><circle cx="${x}" cy="${y}" r="${q}" fill="#dedbd3"/><circle cx="${x}" cy="${y}" r="${r2(q * .72)}" fill="none" stroke="#a9a59c" stroke-width=".3"/><circle cx="${x}" cy="${y}" r=".85" fill="#6e7176"/><circle cx="${x - .2}" cy="${y - .25}" r=".35" fill="#fff" opacity=".7"/>`).join('') +
  [[23.8, RUN_Y - .75], [CAS.W - 23.8, RUN_Y - .75]].map(([x, y]) => `<circle cx="${x}" cy="${r2(y)}" r=".6" fill="#b8bcc2"/>`).join('');
// what stands still in the deck behind the tape: its locating pins, and the capstan, a polished steel shaft in the right-hand hole
const casDeck = () => PIN_HOLES.slice(0, 2).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="#060607"/><circle cx="${x}" cy="${y}" r="1.15" fill="#777c82"/><circle cx="${x - .25}" cy="${y - .3}" r=".45" fill="#d9dde0"/>`).join('') +
  PIN_HOLES.slice(2).map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3" fill="#060607"/>` + (i ? `<circle cx="${x}" cy="${y + .6}" r="1.2" fill="#9ba1a7"/><circle cx="${x}" cy="${y + .6}" r=".75" fill="#d3d8dc"/><circle cx="${x - .35}" cy="${y + .25}" r=".32" fill="#fff"/>` : '')).join('');
// the light on the hubs, and the rims of the round holes in the shell above them: these stay put while the hubs turn
function hubLight(d, id, hubs = [CAS.hubL, CAS.hubR], k = 1, hole = true) {
  if (FLAT) return '';
  const dark = d.hub === 'black', dim = d.op < 1 && d.op > .3 ? .45 : 1, a = (dark ? .3 : .75) * dim, g = id + 'hl', n = (v) => r2(v * k);
  return `<linearGradient id="${g}" x1=".1" y1=".05" x2=".85" y2=".95"><stop offset="0" stop-color="#fff" stop-opacity="${r2(a)}"/><stop offset=".38" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
  <linearGradient id="${g}i" x1=".1" y1=".05" x2=".85" y2=".95"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="${r2(a * .9)}"/></linearGradient>` +
    hubs.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${n(10.1)}" fill="none" stroke="url(#${g})" stroke-width="${n(.7)}"/>` + (hole ? `<circle cx="${x}" cy="${y}" r="${n(SPIN_R)}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="${n(.45)}"/><circle cx="${x}" cy="${y}" r="${n(SPIN_R + .4)}" fill="none" stroke="url(#${g}i)" stroke-width="${n(.4)}"/>` : '')).join('');
}
function casGloss(r, k = .1) {
  if (FLAT) return '';
  return `<path d="M${r} 0 H${CAS.W * .62} L${CAS.W * .38} ${CAS.H} H0 V${r}Z" fill="#fff" opacity="${k}"/>`;
}
const lines2 = (x, y, w, gap, col, op = .35, n = 2) => Array.from({ length: n }, (_, i) => `<line x1="${x}" y1="${r2(y + i * gap)}" x2="${x + w}" y2="${r2(y + i * gap)}" stroke="${col}" stroke-opacity="${op}" stroke-width=".22"/>`).join('');
const ptxt = (x, y, t, size, fam, wt, fill, extra = '') => `<text x="${r2(x)}" y="${r2(y)}" font-family="${fam}" font-size="${r2(size)}" font-weight="${wt}" fill="${fill}"${extra}>${esc(t)}</text>`;
const F_ARCH = `Archivo,Jost,sans-serif`, F_BARC = `'Barlow Condensed',Jost,sans-serif`, F_HANK = `'Hanken Grotesk',Jost,sans-serif`, F_KRONA = `'Krona One',Jost,sans-serif`, F_TYPE = `'Courier Prime','IBM Plex Sans Arabic',monospace`, F_HAND = `Caveat,'IBM Plex Sans Arabic',cursive`, F_JOST = `Jost,'IBM Plex Sans Arabic',sans-serif`;

/* ---------- the twelve tapes. Each: shell, window, text box (where you write or the label prints the song), and art */
const CASD = {
  // Ozaki · Silver — 1977, a normal-bias ferric tape: black screwed shell, cream paper label, three colour stripes, typed titles
  maruno: {
    name: 'Maruno LN 90', year: 1977, tape: 'ferric', hub: 'white', shell: [24, 24, 26], r: 2.4, op: 1, win: CAS.win,
    text: { x: 9.4, y: 4.4, w: 72, font: F_TYPE, w1: 400, w2: 400, ink: '#2a241e', ink2: '#4a3f35', size: 1, field: [3.2, 0] },
    art(c) {
      const lab = [6.4, 3.2, 87.6, 44.4], paper = [240, 232, 212];
      const a1 = [214, 112, 36], a2 = darken(a1, .22), a3 = [228, 172, 64];
      let s = c.label(lab, 1.2, rgb(paper));
      s += lines2(lab[0] + 2.6, 10, 72.4, 6.8, '#7a6a55', .5);
      s += `<g clip-path="url(#${c.id}l)">` + [a1, a2, a3].map((col, i) => `<rect x="${lab[0]}" y="${r2(38.4 + i * 1.75)}" width="${lab[2]}" height="1.35" fill="${rgb(col)}"/>`).join('') + `</g>`;
      s += `<rect x="${lab[0] + 2.2}" y="37.8" width="17" height="6.6" fill="${rgb(paper)}"/>` + ptxt(lab[0] + 2.8, 43.4, 'LN', 5.4, F_ARCH, 700, '#1c1916') + ptxt(lab[0] + 11.2, 43.4, '90', 5.4, F_ARCH, 700, rgb([172, 68, 18]));
      s += `<g data-deco="1">${ptxt(lab[0] + lab[2] - 2.2, 46.4, 'LOW NOISE · NORMAL BIAS · 120 µs', 1.9, F_ARCH, 600, '#5a4d3e', ' text-anchor="end" letter-spacing=".25"')}${ptxt(lab[0] + 2.6, 46.4, 'MARUNO', 2, F_ARCH, 700, '#1c1916', ' letter-spacing=".6"')}</g>`;
      s += c.sideMark(lab[0] + lab[2] - 4.2, 8.6, '#2a241e');
      s += `<path d="${c.win}" fill="none" stroke="#6a5a46" stroke-width=".4"/>`;
      s += c.ticks('#fff', .32);
      return s + casHead(this, this.shell) + casTabs(this.shell) + casScrews(SCREW5, ['#8a8e93', '#c9cdd1'], darken(this.shell, .6)) + casGloss(2.4, .07);
    },
  },
  // Ozaki · Champagne — 1979, a chrome high-position tape: smoked amber shell, brushed gold top label, gold ink on the plastic
  akita: {
    name: 'Akita SX 90', year: 1979, tape: 'chrome', hub: 'cream', shell: [118, 78, 38], r: 2.4, op: .56, clear: true, sheet: [240, 210, 160],
    text: { x: 9.2, y: 4.15, w: 74, font: F_ARCH, w1: 600, w2: 500, ink: '#241a0c', ink2: '#3f3016', size: 0.98, lead: 1.1, field: [3.2, 16.2] },
    art(c) {
      const gold = [214, 184, 118], gid = c.id + 'g', lab = [6.4, 3.2, 87.6, 13.8];
      const acc = [150, 40, 28];
      let s = `<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8975a"/><stop offset=".35" stop-color="#e9d39c"/><stop offset=".6" stop-color="#c9a86a"/><stop offset="1" stop-color="#efdcaa"/></linearGradient>`;
      s += `<path d="${rrect(...lab, 1)}" fill="url(#${gid})"/>` + Array.from({ length: 14 }, (_, i) => `<line x1="${lab[0]}" y1="${r2(lab[1] + .5 + i * .95)}" x2="${lab[0] + lab[2]}" y2="${r2(lab[1] + .5 + i * .95)}" stroke="#fff" stroke-opacity="${i % 2 ? .1 : .05}" stroke-width=".25"/>`).join('');
      s += `<rect x="${lab[0]}" y="${lab[1] + lab[3] - .8}" width="${lab[2]}" height=".8" fill="${rgb(acc)}"/>`;
      s += c.sideMark(lab[0] + lab[2] - 4, 8.4, '#241a0c');
      // the window: a clearer inset in the smoked plastic, ringed in gold ink
      s += `<path d="${c.win}" fill="#fff" opacity=".06"/><path d="${rrect(19.6, 17.4, 61.2, 20.4, 2.4)}" fill="none" stroke="rgb(${gold})" stroke-width=".35" stroke-opacity=".8"/>`;
      s += `<g fill="rgb(${gold})">${ptxt(9, 45.2, 'SX', 6.4, F_ARCH, 700, rgb(gold))}${ptxt(21.6, 45.2, '90', 6.4, F_ARCH, 500, rgb(gold), ' opacity=".8"')}</g>`;
      s += `<path d="M36 41.6 H91.6 M36 43 H91.6" stroke="rgb(${gold})" stroke-width=".3" stroke-opacity=".8"/>`;
      s += `<g data-deco="1">${ptxt(91.6, 46.4, 'CrO₂ · HIGH POSITION · 70 µs', 2, F_ARCH, 600, rgb(gold), ' text-anchor="end" letter-spacing=".2"')}${ptxt(36, 40.4, 'AKITA', 2.3, F_ARCH, 700, rgb(gold), ' letter-spacing=".6"')}</g>`;
      return s + casHead(this, this.shell, .9) + casTabs(this.shell) + casScrews(SCREW5, ['#b08c50', '#ecd59a', '#4a3618'], darken(this.shell, .5)) + casGloss(2.4, .12);
    },
  },
  // Ozaki · Gunmetal — 1980, a metal tape: a cast metal frame round a grey smoked window shell, a black anodised plate
  kaido: {
    name: 'Kaido MX Metal', year: 1980, tape: 'metal', hub: 'white', shell: [70, 76, 84], r: 2.6, op: .3, clear: true, sheet: [200, 210, 220], sheetOp: .2, frame: true,
    text: { x: 24.2, y: 4.55, w: 52.4, font: F_ARCH, w1: 600, w2: 500, ink: '#e4e7ea', ink2: '#b4bac1', size: 0.98, lead: 1.24, field: [3.6, 17.3] },
    art(c) {
      const W = CAS.W, H = CAS.H, fid = c.id + 'f', plate = [22.6, 3.6, 55.2, 14.6];
      const acc = [196, 160, 80];
      let s = '';
      if (!FLAT) {
        s = `<linearGradient id="${fid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9dde1"/><stop offset=".45" stop-color="#9ba1a8"/><stop offset=".55" stop-color="#b9bec4"/><stop offset="1" stop-color="#7d838a"/></linearGradient>`;
      // the frame: a ring round the edge and the head end, cast and machined
        s += `<path d="${rrect(0, 0, W, H, 2.6)}${rrect(3.4, 3.2, W - 6.8, 44.6, 1.8)}${HOLES_P}" fill="url(#${fid})" fill-rule="evenodd"/>`;
        s += `<path d="${rrect(3.4, 3.2, W - 6.8, 44.6, 1.8)}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width=".3"/><path d="${rrect(.3, .3, W - .6, H - .6, 2.4)}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".3"/>`;
        s += Array.from({ length: 30 }, (_, i) => `<line x1="0" y1="${r2(48.4 + i * .5)}" x2="${W}" y2="${r2(48.4 + i * .5)}" stroke="#fff" stroke-opacity="${i % 2 ? .06 : .02}" stroke-width=".2"/>`).join('');
      }
      s += `<path d="${rrect(...plate, .8)}" fill="#141416"/><path d="${rrect(...plate, .8)}" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width=".25"/>`;
      s += `<rect x="${plate[0]}" y="${plate[1] + plate[3] - .9}" width="${plate[2]}" height=".9" fill="${rgb(acc)}"/>`;
      s += `<g data-deco="1">${ptxt(6.4, 52.4, 'METAL', 2.6, F_ARCH, 700, '#2c3036', ' letter-spacing=".8"')}${ptxt(W - 6.4, 52.4, 'MX 90', 2.6, F_ARCH, 700, '#2c3036', ' text-anchor="end" letter-spacing=".5"')}${ptxt(W / 2, 46, 'KAIDO', 2.4, F_ARCH, 700, '#d6dade', ' text-anchor="middle" letter-spacing="1.2" opacity=".85"')}</g>`;
      s += casEdges(true);
      s += casTabs([150, 155, 162]);
      return s + casScrews([[4.1, 4.1], [W - 4.1, 4.1], [4.2, H - 4.2], [W - 4.2, H - 4.2], [W / 2, 55.2]], ['#2a2c30', '#7a7f86', '#d6dade'], [90, 96, 104]);
    },
  },
  // Vectonic · Graphite — 1984, a clear tape: welded, see-through shell, white ink printed on the plastic, colour italics
  vecClear: {
    name: 'Vector CX 90', year: 1984, tape: 'chrome', hub: 'white', shell: [226, 234, 238], r: 3, op: .12, clear: true, weld: true, sheet: [190, 230, 236], sheetOp: .22,
    text: { x: 9.2, y: 4.5, w: 74, font: F_BARC, w1: 600, w2: 500, ink: '#16191c', ink2: '#3c4248', size: 1.06, upper: true, lead: 1.25, field: [3.4, 17.2] },
    art(c) {
      const W = CAS.W, lab = [6.4, 3.4, 87.6, 13.8];
      const acc = [64, 214, 196], acc2 = mix(acc, [255, 255, 255], .35);
      let s = `<path d="${rrect(0, 0, W, CAS.H, 3)}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".35"/><path d="${rrect(1.6, 1.6, W - 3.2, CAS.H - 3.2, 2)}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width=".25"/>`;
      s += `<path d="${rrect(...lab, 1.2)}" fill="#f4f6f7" opacity=".94"/>`;
      s += c.sideMark(lab[0] + lab[2] - 4, 8.6, '#16191c');
      s += `<path d="M6.4 40.2 L18 40.2 L16.6 44.8 L5 44.8Z" fill="${rgb(acc)}"/><path d="M19.2 40.2 L23.4 40.2 L22 44.8 L17.8 44.8Z" fill="${rgb(acc2)}"/>`;
      s += ptxt(25.4, 44.8, 'VECTOR', 5.4, F_BARC, 700, '#f4f6f7', ' font-style="italic" letter-spacing=".3"') + ptxt(46.6, 44.8, 'CX 90', 5.4, F_BARC, 700, rgb(acc), ' font-style="italic"');
      s += `<g data-deco="1">${ptxt(93.6, 44.6, 'HIGH · CrO₂ · 70 µs', 2.1, F_BARC, 600, '#f4f6f7', ' text-anchor="end" letter-spacing=".3" opacity=".85"')}</g>`;
      s += `<path d="${c.win}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".3"/>` + c.ticks('#fff', .4);
      return s + casHead(this, this.shell, .1) + casWeld(this.shell, 3, false) + casTabs(this.shell) + casGloss(3, .1);
    },
  },
  // Vectonic · Silver '84 — 1984, a premium chrome tape: pale grey screwed shell, label in navy with a diagonal sweep
  vecSAX: {
    name: 'Vector SA-X 90', year: 1984, tape: 'chrome', hub: 'white', shell: [190, 195, 200], r: 2.8, op: 1, win: [21.6, 18.6, 57.2, 17.6],
    text: { x: 9.6, y: 4.3, w: 74, font: F_BARC, w1: 600, w2: 500, ink: '#141c33', ink2: '#3d4766', size: 1.06, upper: true, field: [3.2, 0] },
    art(c) {
      const W = CAS.W, lab = [6.4, 3.2, 87.6, 43], navy = [22, 32, 62], paper = [246, 247, 248];
      const acc = [70, 170, 230], acc2 = [210, 220, 236];
      let s = c.label(lab, 1.4, rgb(paper));
      s += `<g clip-path="url(#${c.id}l)"><path d="M${lab[0]} 37.4 L${lab[0] + lab[2]} 29.4 V${lab[1] + lab[3]} H${lab[0]}Z" fill="${rgb(navy)}"/><path d="M${lab[0]} 35.6 L${lab[0] + lab[2]} 27.6 L${lab[0] + lab[2]} 28.6 L${lab[0]} 36.6Z" fill="${rgb(acc)}"/><path d="M${lab[0]} 34 L${lab[0] + lab[2]} 26 L${lab[0] + lab[2]} 26.5 L${lab[0]} 34.5Z" fill="${rgb(acc2)}"/></g>`;
      s += `<path d="${c.win}" fill="#000" opacity=".25"/><path d="${c.win}" fill="none" stroke="#141c33" stroke-width=".5"/>` + c.ticks('#fff', .35);
      s += lines2(lab[0] + 3, 10.1, 70, 7.2, '#9aa3b8', .7);
      s += c.sideMark(lab[0] + lab[2] - 4.2, 8.6, '#141c33');
      s += ptxt(9.4, 45, 'SA-X', 6.6, F_BARC, 700, rgb(paper), ' font-style="italic" letter-spacing=".3"') + ptxt(27.6, 45, '90', 6.6, F_BARC, 700, rgb(acc), ' font-style="italic"');
      s += `<g data-deco="1">${ptxt(91.6, 45, 'VECTOR · HIGH POSITION', 2.2, F_BARC, 600, rgb(paper), ' text-anchor="end" letter-spacing=".4"')}</g>`;
      return s + casHead(this, this.shell) + casTabs(this.shell) + casScrews(SCREW5, ['#26282c', '#6a6e74', '#9a9ea4'], darken(this.shell, .45)) + casGloss(2.8, .05);
    },
  },
  // Vectonic · Mocha — 1985, a tape of smoked brown plastic: welded shell, black gloss label with gold lettering
  rubin: {
    name: 'Havana RS 90', year: 1985, tape: 'chrome', hub: 'white', shell: [98, 70, 50], r: 3, op: .6, clear: true, weld: true, sheet: [255, 232, 208],
    text: { x: 10.8, y: 4.3, w: 72.6, font: F_BARC, w1: 600, w2: 500, ink: '#efd69c', ink2: '#ddc18a', size: 1.06, upper: true, lead: 1.25, field: [3.2, 17.2] },
    art(c) {
      const W = CAS.W, lab = [6.4, 3.2, 87.6, 14], gold = [218, 188, 126];
      const acc = [232, 210, 160];
      let s = `<path d="${rrect(...lab, 1)}" fill="#0f0d0e"/><path d="${rrect(lab[0], lab[1], lab[2], 4, 1)}" fill="#fff" opacity=".07"/>`;
      s += `<rect x="${lab[0] + 1.4}" y="${lab[1] + 1.6}" width="1.1" height="${lab[3] - 3.2}" fill="${rgb(acc)}"/>`;
      s += c.sideMark(lab[0] + lab[2] - 4, 8.6, rgb(gold));
      s += `<path d="${c.win}" fill="#fff" opacity=".07"/><path d="${c.win}" fill="none" stroke="rgb(${gold})" stroke-opacity=".7" stroke-width=".3"/>`;
      s += ptxt(9, 45, 'HAVANA', 5.4, F_BARC, 700, rgb(gold), ' font-style="italic" letter-spacing=".5"') + ptxt(31.6, 45, 'RS 90', 5.6, F_BARC, 600, rgb(acc), ' font-style="italic"');
      s += `<path d="M50.5 42.4 H91.6" stroke="rgb(${gold})" stroke-width=".3" stroke-opacity=".7"/><g data-deco="1">${ptxt(91.6, 45.4, 'HIGH BIAS · DYNAMIC RANGE', 2.1, F_BARC, 600, rgb(gold), ' text-anchor="end" letter-spacing=".3"')}</g>`;
      return s + casHead(this, this.shell, .88) + casWeld(this.shell, 3, false) + casTabs(this.shell) + casGloss(3, .14);
    },
  },
  // Lohr · Stone — 1971, an early ferric tape: light grey textured shell, two round windows over the hubs, a small paper label written by hand
  nordGrey: {
    name: 'nordton lh c 60', year: 1971, tape: 'ferric', hub: 'white', shell: [188, 188, 182], r: 2, op: 1, eyes: 10.8,
    text: { x: 9.6, y: 3.4, w: 62.5, font: F_HAND, w1: 600, w2: 600, ink: '#1f2b5c', ink2: '#33407a', size: 0.98, lead: 1.25, field: [2.2, 16.6] },
    art(c) {
      const W = CAS.W, lab = [6.8, 2.2, 86.8, 14.4], paper = [250, 249, 244];
      const dot = [226, 64, 48];
      let s = '';
      // moulded texture all over the shell
      s += `<pattern id="${c.id}t" width="1.2" height="1.2" patternUnits="userSpaceOnUse"><circle cx=".3" cy=".3" r=".22" fill="#000" opacity=".07"/><circle cx=".9" cy=".9" r=".2" fill="#fff" opacity=".1"/></pattern><path d="${c.shellPath}${c.win}${HOLES_P}" fill="url(#${c.id}t)" fill-rule="evenodd"/>`;
      s += `<path d="${rrect(lab[0] - .6, lab[1] - .5, lab[2] + 1.2, lab[3] + 1, 1.2)}" fill="#000" opacity=".1"/><path d="${rrect(...lab, .8)}" fill="${rgb(paper)}"/>`;
      s += lines2(lab[0] + 2.6, 8.7, 66, 6.41, '#7d95c4', .6);
      s += `<rect x="${lab[0] + lab[2] - 17}" y="${lab[1] + 2.2}" width="3.6" height="3.6" fill="#2a5aa8"/><g data-deco="1">${ptxt(lab[0] + lab[2] - 12.8, lab[1] + 5.4, 'nordton', 3, F_HANK, 600, '#2a5aa8')}</g>`;
      s += `<circle cx="${lab[0] + lab[2] - 6}" cy="${lab[1] + 10}" r="2.2" fill="${rgb(dot)}"/><circle cx="${lab[0] + lab[2] - 6.5}" cy="${lab[1] + 9.4}" r=".7" fill="#fff" opacity=".35"/>`;
      s += `<g data-deco="1">${ptxt(W / 2, 30.4, 'c 60', 4.4, F_HANK, 600, '#7a7a74', ' text-anchor="middle"')}${ptxt(W / 2, 35, 'lh · low noise', 2.1, F_HANK, 500, '#7a7a74', ' text-anchor="middle"')}</g>`;
      s += c.eyeRims('#6e6e68');
      return s + casHead(this, this.shell) + casTabs(this.shell) + casScrews(SCREW5, ['#8a8e93', '#c9cdd1'], darken(this.shell, .45));
    },
  },
  // Lohr · Anthracite — 1974, a pre-recorded chrome musicassette: charcoal shell, black label printed in white with the cover, tabs broken out
  nordBlack: {
    name: 'nordton musicassette', year: 1974, tape: 'chrome', hub: 'black', shell: [40, 40, 42], r: 2, op: 1, win: [24, 20.6, 52.4, 14.4], tabsOut: true, artBox: true,
    text: { x: 22.6, y: 4.3, w: 58, font: F_HANK, w1: 600, w2: 500, ink: '#f2f0ea', ink2: '#b7b4ac', size: 1, field: [3.2, 18.2] },
    art(c) {
      const lab = [6.4, 3.2, 87.6, 42.6], paper = [24, 24, 25];
      const acc = [232, 96, 40];
      let s = c.label(lab, 1, rgb(paper));
      const ax = 9.2, ay = 4.6, as = 11;
      s += c.pal && c.pal.art ? `<clipPath id="${c.id}a"><rect x="${ax}" y="${ay}" width="${as}" height="${as}"/></clipPath><image href="${c.pal.art}" x="${ax}" y="${ay}" width="${as}" height="${as}" clip-path="url(#${c.id}a)" preserveAspectRatio="xMidYMid slice"/>` : `<rect x="${ax}" y="${ay}" width="${as}" height="${as}" fill="${rgb(acc)}" opacity=".85"/>`;
      s += `<path d="M${lab[0] + 2} 18.2 H${lab[0] + lab[2] - 2} M${lab[0] + 2} 37.8 H${lab[0] + lab[2] - 2}" stroke="#fff" stroke-opacity=".55" stroke-width=".22"/>`;
      s += `<circle cx="${lab[0] + lab[2] - 4.6}" cy="7.4" r="1.7" fill="${rgb(acc)}"/>`;
      s += `<g data-deco="1">${ptxt(lab[0] + 2.6, 42.2, 'nordton musicassette', 2.6, F_HANK, 600, '#f2f0ea')}${ptxt(lab[0] + lab[2] - 2.6, 42.2, 'chromdioxid · stereo', 2.3, F_HANK, 500, '#b7b4ac', ' text-anchor="end"')}</g>`;
      s += `<path d="${c.win}" fill="none" stroke="#000" stroke-width=".5"/>`;
      return s + casHead(this, this.shell) + casTabs(this.shell, true) + casScrews(SCREW5, ['#46474a', '#7d7f83', '#151516'], darken(this.shell, .5));
    },
  },
  // Lohr · Sage — 1976, an ivory ferric tape: glossy ivory shell, no paper label, an orange square printed in the corner, typed titles
  nordIvory: {
    name: 'nordton c 90', year: 1976, tape: 'ferric', hub: 'white', shell: [228, 222, 206], r: 2, op: 1, win: CAS.win,
    text: { x: 24.8, y: 3.8, w: 62, font: F_TYPE, w1: 400, w2: 400, ink: '#2c2b28', ink2: '#55524b', size: 1 },
    art(c) {
      const sq = [6.4, 3.4, 14.2, 14.2];
      const or = [226, 92, 38];
      let s = `<rect x="${sq[0]}" y="${sq[1]}" width="${sq[2]}" height="${sq[3]}" fill="${rgb(or)}"/><g data-deco="1">${ptxt(sq[0] + 1.6, sq[1] + sq[3] - 1.8, 'c 90', 4.6, F_HANK, 600, contrastOf(or, [255, 255, 255]) >= contrastOf(or, [44, 43, 40]) ? '#fff' : '#2c2b28')}</g>`;
      s += lines2(24, 9.4, 64, 6.8, '#8d887c', .55);
      s += `<path d="M6.4 39.4 H94" stroke="#8d887c" stroke-opacity=".45" stroke-width=".22"/><g data-deco="1">${ptxt(6.4, 43.6, 'nordton', 3, F_HANK, 600, '#55524b')}${ptxt(94, 43.6, 'side a', 2.6, F_HANK, 500, '#55524b', ' text-anchor="end"')}</g>`;
      s += `<path d="${c.win}" fill="#fff" opacity=".1"/><path d="${c.win}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width=".4"/>` + c.ticks('#000', .25);
      return s + casHead(this, this.shell) + casTabs(this.shell) + casScrews(SCREW5, ['#8a8e93', '#d4d7da'], darken(this.shell, .35)) + casGloss(2, .12);
    },
  },
  // Ozaki · Cobalt — 1981, a ferric tape: pale grey shell, white label, the blue deepening in steps below the window like water
  umi: {
    name: 'Umi UD 90', year: 1981, tape: 'ferric', hub: 'white', shell: [206, 209, 212], r: 2.6, op: 1, win: CAS.win,
    text: { x: 9.4, y: 4.3, w: 74, font: F_ARCH, w1: 600, w2: 500, ink: '#16294a', ink2: '#3a4d6e', size: 1, field: [3.2, 0] },
    art(c) {
      const lab = [6.4, 3.2, 87.6, 44], paper = [247, 248, 248], base = [30, 92, 168];
      let s = c.label(lab, 1.2, rgb(paper));
      s += lines2(lab[0] + 2.8, 10, 74, 6.8, '#8fa3bf', .6);
      s += `<g clip-path="url(#${c.id}l)">` + [.72, .5, .26, 0].map((t, i) => `<rect x="${lab[0]}" y="${r2(24 + i * 5.2)}" width="${lab[2]}" height="${i === 3 ? 9 : 5.3}" fill="${rgb(mix(base, [255, 255, 255], t))}"/>`).join('') + `</g>`;
      s += `<path d="${c.win}" fill="none" stroke="#fff" stroke-width=".9"/><path d="${c.win}" fill="none" stroke="#16294a" stroke-opacity=".5" stroke-width=".25"/>` + c.ticks('#fff', .32);
      const on = contrastOf(base, [255, 255, 255]) >= 3 ? '#fff' : '#10203c';
      s += ptxt(9.2, 45.4, 'UD', 6, F_ARCH, 700, on) + ptxt(20.6, 45.4, '90', 6, F_ARCH, 500, on);
      s += `<g data-deco="1">${ptxt(lab[0] + lab[2] - 2.4, 45.2, 'UMI · ULTRA DYNAMIC · 120 µs', 1.95, F_ARCH, 600, on, ' text-anchor="end" letter-spacing=".25"')}</g>`;
      s += c.sideMark(lab[0] + lab[2] - 4.2, 8.6, '#16294a');
      return s + casHead(this, this.shell) + casTabs(this.shell) + casScrews(SCREW5, ['#8a8e93', '#d4d7da'], darken(this.shell, .4)) + casGloss(2.6, .08);
    },
  },
  // Vectonic · Slate — 1986, a metal tape: smoked black see-through shell, a graph-paper grid and lettering in pale blue
  kestrel: {
    name: 'Kestrel GX 90', year: 1986, tape: 'metal', hub: 'white', shell: [22, 25, 25], r: 3, op: .5, clear: true, weld: true, sheet: [190, 210, 200], sheetOp: .16,
    text: { x: 9.6, y: 4.3, w: 74, font: F_BARC, w1: 600, w2: 500, ink: '#f1f5ee', ink2: '#b9c4ba', size: 1.06, upper: true, lead: 1.25, field: [3.2, 17.2] },
    art(c) {
      const lab = [6.4, 3.2, 87.6, 14], dark = [18, 22, 21], acc = [158, 206, 236];
      let s = `<path d="${rrect(...lab, 1.1)}" fill="${rgb(dark)}"/><path d="${rrect(...lab, 1.1)}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width=".25"/>`;
      // the grid, printed on the plastic below the reels, and the level curve drawn over it
      s += `<path d="${Array.from({ length: 10 }, (_, i) => `M${r2(50 + i * 4.7)} 39.4V47.2`).join('') + [39.4, 42, 44.6, 47.2].map((y) => `M50 ${y}H92.3`).join('')}" stroke="${rgb(acc)}" stroke-opacity=".42" stroke-width=".2" fill="none"/><path d="M50 43 C54 40.6 57 40.4 61 40.4 H78 C84 40.4 87 41.4 92.3 46.6" fill="none" stroke="${rgb(acc)}" stroke-width=".6"/>`;
      s += `<path d="${c.win}" fill="#fff" opacity=".07"/><path d="${c.win}" fill="none" stroke="${rgb(acc)}" stroke-opacity=".6" stroke-width=".3"/>`;
      s += ptxt(8.4, 46.8, 'GX', 8.2, F_BARC, 700, rgb(acc), ' font-style="italic" letter-spacing=".2"') + ptxt(20.4, 46.8, '90', 8.2, F_BARC, 600, '#f1f5ee', ' font-style="italic"');
      s += `<g data-deco="1">${ptxt(32.4, 43.2, 'KESTREL', 2.6, F_BARC, 700, '#f1f5ee', ' letter-spacing=".5"')}${ptxt(32.4, 46.6, 'METAL · TYPE IV', 2.1, F_BARC, 600, '#c6d0c6', ' letter-spacing=".2"')}</g>`;
      s += c.sideMark(lab[0] + lab[2] - 4, 8.8, rgb(acc));
      return s + casHead(this, this.shell, .85) + casWeld(this.shell, 3, false) + casTabs(this.shell) + casGloss(3, .1);
    },
  },
  // Lohr · Dove blue — 1978, a chrome tape: ivory-white shell, a broad orange label, a white panel for the titles, small letters only
  nordOrange: {
    name: 'nordton chrom c 60', year: 1978, tape: 'chrome', hub: 'white', shell: [234, 232, 226], r: 2, op: 1, win: [24, 20.4, 52.4, 14.6],
    text: { x: 9.8, y: 5.1, w: 62, font: F_HANK, w1: 600, w2: 500, ink: '#2c2b28', ink2: '#5a564e', size: 0.98, lead: 1.22, field: [4.1, 17.9] },
    art(c) {
      const lab = [6.4, 3.2, 87.6, 43], or = [232, 92, 36], white = contrastOf(or, [255, 255, 255]) >= contrastOf(or, [44, 43, 40]) || lumOf(or) < 150, on = white ? '#fff' : '#2c2b28';
      let s = c.label(lab, 1, rgb(or));
      s += `<path d="${rrect(lab[0] + 1.2, lab[1] + .9, lab[2] - 2.4, 13.8, .7)}" fill="#fbfaf6"/>`;
      s += `<circle cx="${lab[0] + lab[2] - 7.2}" cy="${lab[1] + 7.8}" r="4.2" fill="${rgb(or)}"/><g data-deco="1">${ptxt(lab[0] + lab[2] - 7.2, lab[1] + 9.2, 'cr', 4.2, F_HANK, 600, on, ' text-anchor="middle"')}</g>`;
      s += `<path d="${c.win}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".4"/>`;
      s += `<g data-deco="1">${ptxt(lab[0] + 3, 43.6, 'c 60', 6.4, F_HANK, 600, on)}${ptxt(lab[0] + lab[2] - 3, 43.4, 'nordton', 3.6, F_HANK, 600, on, ' text-anchor="end"')}${ptxt(lab[0] + lab[2] - 3, 39, 'chromdioxid', 2.2, F_HANK, 500, on, ' text-anchor="end"')}</g>`;
      return s + casHead(this, this.shell) + casTabs(this.shell) + casScrews(SCREW5, ['#8a8e93', '#d4d7da'], darken(this.shell, .35)) + casGloss(2, .1);
    },
  },
};
for (const k in CASD) CASD[k].key = k;
const CAS_FOR = { silver: ['maruno', 'akita', 'kaido', 'umi'], black84: ['vecClear', 'vecSAX', 'rubin', 'kestrel'], bauhaus: ['nordGrey', 'nordBlack', 'nordIvory', 'nordOrange'] };
const CAS_LIST = Object.keys(CASD);
let CAS_ID = 'maruno';          // the tape of the player and colourway being drawn; a state's own choice (random mode) wins
const casOf = (st) => CASD[(st && st.cas) || CAS_ID] || CASD.maruno;

/* lived-in: each tape ages by what it is made of. Paper yellows (the oldest most), gold foil rubs through at its edges,
   clear and glossy plastic takes fine scratches and dust in the window, ivory plastic warms, a cast frame takes dings,
   corners scuff where the tape was dropped and pocketed, and a blank tape may have had its record tabs broken out */
const CAS_AGE = {
  maruno: { paper: [6.4, 3.2, 87.6, 44.4], yellow: .12, tabsOut: true },
  akita: { foil: [6.4, 3.2, 87.6, 13.8], scratch: 18 },
  kaido: { dings: true, scratch: 10 },
  vecClear: { scratch: 34, dust: true },
  vecSAX: { paper: [6.4, 3.2, 87.6, 43], yellow: .07 },
  rubin: { scratch: 26, dust: true },
  nordGrey: { paper: [6.8, 2.8, 86.8, 13.8], yellow: .18, tabsOut: true, taped: true },
  nordBlack: { frayed: [6.4, 3.2, 87.6, 42.6] },
  nordIvory: { warm: .1 },
  umi: { paper: [6.4, 3.2, 87.6, 44], yellow: .07 },
  kestrel: { scratch: 28, dust: true },
  nordOrange: { paper: [6.4, 3.2, 87.6, 43], yellow: .06, warm: .06 },
};
/* what is lost along a printed edge: three to five thin losses that start at the edge itself, with ragged ends, down to
   the shell or the paper under it. edge: [x, y, length, inwards (1 down, -1 up)] */
function losses(R, edge, n, col, op = .8) {
  const [x, y, L, up] = edge; let s = '';
  for (let i = 0; i < n; i++) {
    const l = 2 + R() * 4, x0 = x + (i + .1 + R() * .55) * L / n, d = (.3 + R() * .3) * up, m = 4 + Math.floor(R() * 3); let p = `M${r2(x0)} ${r2(y)}`;
    for (let j = 1; j < m; j++) p += `L${r2(x0 + l * (j + (R() - .5) * .5) / m)} ${r2(y + d * (.45 + R() * .55) * Math.sin(Math.PI * Math.min(1, (j + .3) / m)))}`;
    s += `<path d="${p}L${r2(x0 + l)} ${r2(y)}Z" fill="${col}" opacity="${op}"/>`;
  }
  return s;
}
/* scratches in clear plastic: at most eight, along the way the tape slides into the deck, thin and fading at both ends */
function slides(R, W, H, n, k) {
  let s = '';
  for (let i = 0; i < Math.min(8, n); i++) {
    const L = Math.min(H * .6, 3 + Math.pow(R(), 1.7) * 22), a = (90 + (R() - .5) * 30) * Math.PI / 180, x = 4 + R() * (W - 8), y = 2 + R() * Math.max(1, H - 4 - L), dx = Math.cos(a) * L, dy = Math.sin(a) * L, b = (R() - .5) * L * .04, w = .05 + R() * .05;
    s += `<path d="M${r2(x)} ${r2(y)}Q${r2(x + dx / 2 + b + w)} ${r2(y + dy / 2)} ${r2(x + dx)} ${r2(y + dy)}Q${r2(x + dx / 2 + b - w)} ${r2(y + dy / 2)} ${r2(x)} ${r2(y)}Z" fill="#fff" opacity="${r2((.10 + R() * .16) * k)}"/>`;
  }
  return s;
}
/* corners rubbed matt where it was dropped and carried: along the edge itself, fading out both ways */
function rubs(R, W, H, r, light, f) {
  return [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]].map(([x, y, sx, sy]) => { const a = r2(r + 1 + R() * 3), b = r2(r + 1 + R() * 3), e = .3; return `<path d="M${r2(x + sx * a)} ${r2(y + sy * e)}H${r2(x + sx * r)}Q${r2(x + sx * e)} ${r2(y + sy * e)} ${r2(x + sx * e)} ${r2(y + sy * r)}V${r2(y + sy * b)}" fill="none" stroke="${light ? '#000' : '#fff'}" stroke-opacity="${light ? .13 : .2}" stroke-width=".55" stroke-linecap="round" filter="url(#${f})"/>`; }).join('');
}
function casWear(d, c) {
  const A = CAS_AGE[d.key] || {}, R = rnd(d.year * 7 + d.name.length), W = CAS.W, H = CAS.H, light = lumOf(d.shell) > 150;
  let s = '';
  if (A.paper) s += `<g clip-path="url(#${c.id}l)"><rect x="${A.paper[0]}" y="${A.paper[1]}" width="${A.paper[2]}" height="${A.paper[3]}" fill="#b8902e" opacity="${A.yellow}" style="mix-blend-mode:multiply"/>` +
    // the label yellows most where the light reached it: a deeper tone along its top edge
    `<rect x="${A.paper[0]}" y="${A.paper[1]}" width="${A.paper[2]}" height="3" fill="#a07820" opacity="${r2(A.yellow * .8)}" style="mix-blend-mode:multiply"/></g>` +
    [[A.paper[0], A.paper[1]], [A.paper[0] + A.paper[2], A.paper[1]]].map(([x, y], i) => `<path d="M${r2(x + (i ? -3.4 : 0))} ${y} l3.4 0 l${i ? 0 : -3.4} 2.6Z" fill="#fff" opacity=".22"/>`).join('');      // a corner lifting
  if (A.foil) { const [x, y, w, h] = A.foil, sh = rgb(darken(d.shell, .25)); s += losses(R, [x + 3, y, w - 6, 1], 4, sh) + losses(R, [x + 8, y + h, w - 16, -1], 3, sh, .7); }      // foil rubbed off along its edges, down to the shell
  if (A.frayed) { const [x, y, w, h] = A.frayed; s += [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].map(([cx, cy, sx, sy], i) => { const a = r2(1.2 + R() * 1.6), b = r2(1.2 + R() * 1.6); return `<path d="M${r2(cx + sx * a)} ${r2(cy)} Q${r2(cx)} ${r2(cy)} ${r2(cx)} ${r2(cy + sy * b)}" fill="none" stroke="#fff" stroke-opacity="${r2(.1 + R() * .08)}" stroke-width=".55" stroke-linecap="round"/>`; }).join(''); }      // the black paper rubbed pale only at its corners, where it catches
  if (A.warm) s += `<path d="${c.shellPath}${c.win}" fill="#c8a060" opacity="${A.warm}" fill-rule="evenodd" style="mix-blend-mode:multiply"/>`;
  if (A.scratch) s += slides(R, W, H, Math.round(A.scratch / 4) + 1, light ? .7 : 1);
  if (A.dust) { const [wx, wy, ww, wh] = d.win || CAS.win; s += dust('cw', [[wx + 2, wy + wh - 4, ww - 4, 3.6, 40]], d.year + 5, '#fff', .8); }
  if (A.dings) s += losses(R, [4, 0, W - 8, 1], 4, '#fff', .3) + losses(R, [6, H, W - 12, -1], 3, '#fff', .22);      // a cast frame: bright nicks along its edges
  s += rubs(R, W, H, d.r, light, 'cwblur');
  if (A.tabsOut) s += [9.5, W - 13.5].map((x) => `<rect x="${x}" y="0" width="4" height="2.4" fill="#070708"/>`).join('');
  // ...and taped over again, so the tape could be recorded on: a strip of old, yellowed adhesive tape across each hole
  if (A.taped) s += [9.5, W - 13.5].map((x, i) => `<g transform="rotate(${i ? 3 : -4} ${x + 2} 1.6)"><rect x="${x - 1.4}" y="-.2" width="6.8" height="3.6" fill="#e6d6a6" opacity=".62"/><rect x="${x - 1.4}" y="-.2" width="6.8" height="3.6" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".2"/></g>`).join('');
  return `<filter id="cwblur" x="-.3" y="-.3" width="1.6" height="1.6"><feGaussianBlur stdDeviation=".28"/></filter><clipPath id="${c.id}cw"><path d="${c.shellPath}${HOLES_P}" clip-rule="evenodd"/></clipPath><g clip-path="url(#${c.id}cw)">${s}</g>`;      // nothing past the rounded corners or over the holes
}
/* behind the shell: an opaque tape shows its dark inside through the window; a clear one shows its works */
function cas2Under(p, d) {
  if (d.clear) return casInternals(d);
  const sh = darken(d.shell, .5);
  let s = `<path d="${rrect(0, 0, CAS.W, CAS.H, d.r)}${HOLES_P}" fill="${rgb(sh)}" fill-rule="evenodd"/>`;      // the back half has the same openings as the front
  if (d.eyes) s += [CAS.hubL, CAS.hubR].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${d.eyes}" fill="#1a1512"/>`).join('');
  else { const [wx, wy, ww, wh] = d.win; s += `<rect x="${wx}" y="${wy - 8}" width="${ww}" height="${wh + 16}" fill="#231e1b"/>`; }
  return s;
}
/* the shell with its label, the window cut out or the plastic seen through */
function cas2Over(p, L, st, k = CAS_K) {
  const d = casOf(st), W = CAS.W, H = CAS.H, id = U(p);
  const shellPath = rrect(0, 0, W, H, d.r);
  const win = d.eyes ? [CAS.hubL, CAS.hubR].map(([x, y]) => `M${x - d.eyes} ${y}a${d.eyes} ${d.eyes} 0 1 0 ${2 * d.eyes} 0a${d.eyes} ${d.eyes} 0 1 0 ${-2 * d.eyes} 0Z`).join('') : d.win ? rrect(...d.win, 2.6) : '';
  const pal = st.palette ? Object.assign({}, st.palette, { art: st.art }) : (st.art ? { art: st.art } : null);
  const small = k < 1.6, ct = casText(k, d);
  const c = {
    id, pal, win, shellPath,
    label: (lab, r, fill) => `<clipPath id="${id}l"><path d="${rrect(...lab, r)}${win}" clip-rule="evenodd"/></clipPath><path d="${rrect(...lab, r)}${win}" fill="${fill}" fill-rule="evenodd"/><path d="${rrect(lab[0] + .1, lab[1] + .15, lab[2] - .2, lab[3] - .1, r)}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width=".3"/><linearGradient id="${id}le" gradientUnits="userSpaceOnUse" x1="0" y1="${lab[1] + .12}" x2="0" y2="${r2(lab[1] + r)}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><path d="M${r2(lab[0] + .12)} ${r2(lab[1] + r)}A${r2(r - .12)} ${r2(r - .12)} 0 0 1 ${lab[0] + r} ${r2(lab[1] + .12)}H${r2(lab[0] + lab[2] - r)}A${r2(r - .12)} ${r2(r - .12)} 0 0 1 ${r2(lab[0] + lab[2] - .12)} ${r2(lab[1] + r)}" clip-path="url(#${id}l)" fill="none" stroke="url(#${id}le)" stroke-opacity="${lumOf((String(fill).match(/\d+/g) || [0, 0, 0]).map(Number)) > 120 ? .6 : .12}" stroke-width=".25"/>`,
    sideMark: (x, y, ink) => `<g data-deco="1"><circle cx="${x}" cy="${y}" r="2.1" fill="none" stroke="${ink}" stroke-width=".3"/>${ptxt(x, y + 1.15, 'A', 3.1, F_JOST, 700, ink, ' text-anchor="middle"')}</g>`,
    ticks: (col, op) => { const [wx, wy, ww, wh] = d.win || CAS.win; let s = ''; for (let i = 0; i <= 12; i++) { const x = wx + 8 + i * (ww - 16) / 12; s += `<line x1="${r2(x)}" y1="${wy + wh - .6}" x2="${r2(x)}" y2="${wy + wh - (i % 3 ? 1.5 : 2.6)}" stroke="${col}" stroke-opacity="${op}" stroke-width=".2"/>`; }
      // a printed index scale stands on a rule; ticks without one read as a broken dashed line
      return s + `<line x1="${r2(wx + 8)}" y1="${r2(wy + wh - .6)}" x2="${r2(wx + ww - 8)}" y2="${r2(wy + wh - .6)}" stroke="${col}" stroke-opacity="${r2(op * .8)}" stroke-width=".2"/>`; },
    eyeRims: (col) => [CAS.hubL, CAS.hubR].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${d.eyes}" fill="none" stroke="${col}" stroke-width=".5"/><circle cx="${x}" cy="${y}" r="${d.eyes + .5}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".3"/>`).join(''),
  };
  const sg = id + 's', light = lumOf(d.shell) > 150;
  // the plastic: opaque with the window cut out, or smoked and clear all over (a clear window panel reads clearer still)
  // a cassette too small to read at this size has its song printed on the label (the player shows it elsewhere)
  const song = small ? `<g data-deco="1">${casLine(fitCut(st.title || 'No tape', ct.ts, 700, ct.maxW, d.text.font), 0, ct, d, d.text.w1, penOf(st.palette, d)[0])}${casLine(fitCut(st.artist || '', ct.ts, 600, ct.maxW, d.text.font), 1, ct, d, d.text.w2, penOf(st.palette, d)[1])}</g>` : '';
  if (FLAT) return d.art(c) + (COND === 'lived' ? casWear(d, c) : '') + song;
  let s = `<linearGradient id="${sg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${rgb(tintW(d.shell, .16))}"/><stop offset=".5" stop-color="${rgb(d.shell)}"/><stop offset="1" stop-color="${rgb(darken(d.shell, .18))}"/></linearGradient>`;
  if (d.frame) s += `<path d="${rrect(3.4, 3.2, W - 6.8, 44.6, 1.8)}${SPIN_P}" fill="url(#${sg})" opacity="${d.op}" fill-rule="evenodd"/>`;
  else if (d.op < 1) s += `<path d="${shellPath}${HOLES_P}${SPIN_P}" fill="url(#${sg})" opacity="${d.op}" fill-rule="evenodd"/>${win ? `<path d="${win}" fill="#fff" opacity=".04"/>` : ''}`;
  else s += `<path d="${shellPath}${win}${HOLES_P}" fill="url(#${sg})" fill-rule="evenodd"/>`;
  s += d.op < 1 ? hubLight(d, id) : `<clipPath id="${id}w"><path d="${win}"/></clipPath><g clip-path="url(#${id}w)">${hubLight(d, id)}</g>`;
  if (!d.frame) s += `<path d="${shellPath}" fill="none" stroke="#fff" stroke-opacity="${light ? .5 : .14}" stroke-width=".35"/>`;
  s += small ? `<g data-deco="1">${d.art(c)}</g>` : d.art(c);
  if (COND === 'lived') s += casWear(d, c);
  s += song;
  return s;
}
function casLine(t, row, ct, d, wt, col, x0 = ct.tx, y0 = ct.ty) {
  if (!t) return '';
  const T = d.text.upper ? upper(t) : t, rtl = ARABIC.test(T);
  return `<text x="${rtl ? r2(x0 + ct.maxW) : x0}" y="${r2(y0 + .2 + ct.ts * .82 + row * ct.gap)}" font-family="${d.text.font}" font-size="${r2(ct.ts)}" font-weight="${wt}" fill="${col}"${rtl ? ' direction="rtl"' : ''}>${esc(T)}</text>`;
}
// where the label's title and artist go, in cassette units
function casText(k, d = CASD[CAS_ID]) {
  const small = k < 1.6, ts = (small ? 4.1 : Math.min(5.4, Math.max(4.4, 10.8 / 1.2 / k))) * (d.text.size || 1);
  // both lines stand where they stand on the deck's own size, whatever the size of the letters: a label is ruled once
  const T = 5.23 * (d.text.size || 1);
  return { small, ts, tx: d.text.x, ty: d.text.y + (T - ts) * .82, gap: T * (d.text.lead || 1.3), maxW: d.text.w };
}
/* the deck's head block, seen through the cassette's openings and below its edge: erase head, record/play head with its
   gap and shield, on one carriage. Play raises it into the tape; Stop drops it */
function headBlock(p) {
  const H = CAS.H, id = U(p);
  return `<linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8d9298"/><stop offset=".45" stop-color="#e4e7ea"/><stop offset=".7" stop-color="#b9bec4"/><stop offset="1" stop-color="#7b8086"/></linearGradient>
  <rect x="24" y="${H + 1.4}" width="52" height="5" rx=".8" fill="#2a2b2e"/><rect x="24" y="${H + 1.4}" width="52" height=".6" fill="#fff" opacity=".18"/>
  <rect x="33.6" y="${H - 3}" width="5.2" height="5.6" rx=".6" fill="url(#${id}m)"/>
  <rect x="47" y="${H - 3.4}" width="6.4" height="6" rx=".9" fill="url(#${id}m)"/><rect x="50.05" y="${H - 3.4}" width=".3" height="2.2" fill="#1a1a1c"/><rect x="46.6" y="${H - 1}" width="7.2" height="2.4" rx=".4" fill="#5b6066"/>`;
}
/* the pinch roller, seen end on: black rubber on a steel core, held by its arm. Play swings it up, further than the heads
   rise: it takes the tape with it and presses it against the capstan, which stands behind the tape. y: where its middle is */
const PINCH = { x: 64.2, y: 61.55, r: 3.7, drop: 6.45, top: 57, w: 9.9, h: 15 };
function pinchRoller(p) {
  const { x, y, r } = PINCH, id = U(p);
  return `<linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7f848a"/><stop offset=".4" stop-color="#d5d9dc"/><stop offset="1" stop-color="#858a90"/></linearGradient>
  <radialGradient id="${id}r" cx=".36" cy=".26" r=".8"><stop offset="0" stop-color="#3a3a3c"/><stop offset=".45" stop-color="#1f1f21"/><stop offset="1" stop-color="#0d0d0e"/></radialGradient>
  <circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}r)"/><circle cx="${x}" cy="${y}" r="${r - .18}" fill="none" stroke="#fff" stroke-opacity=".1" stroke-width=".25"/>
  <circle cx="${x}" cy="${y}" r="2.1" fill="#0a0a0b"/><circle cx="${x}" cy="${y}" r="1.9" fill="#a7acb1"/>
  <path d="M${x - 1.45} ${y + 10} V${y} a1.45 1.45 0 0 1 2.9 0 V${y + 10}Z" fill="url(#${id}a)"/><path d="M${x - 1.45} ${y + 10} V${y} a1.45 1.45 0 0 1 2.9 0 V${y + 10}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width=".2"/>
  <circle cx="${x}" cy="${y}" r=".8" fill="#eceff1"/><circle cx="${x}" cy="${y}" r=".8" fill="none" stroke="#53585d" stroke-width=".22"/>`;
}
/* cassette layers for any player: interior, both reels, the shell with its label, the song as two lines of the label */
function addCassette(add0, P, L, st, x, y, k, light, floor) {
  const d = casOf(st), cw = CAS.W * k, ch = CAS.H * k, later = [], engaged = st.heads == null ? !!st.playing : !!st.heads;      // the heads are in the tape: not while it winds or the door is open
  const add = (...a) => later.push(a);
  addCassette.pending = () => { later.forEach((a) => add0(...a)); later.length = 0; };
  const out = `<g transform="translate(${x} ${y}) scale(${k})">${casDeck()}</g>`;      // the deck's own pins stay behind when the door takes the cassette out
  add('casBack', 'still', x, y, cw, ch, `<g transform="scale(${k})">${cas2Under(P, d)}</g>`);
  const [rl, rr] = packRadii(st.prog || 0);
  [['reelL', CAS.hubL, rl, st.rotL || 0], ['reelR', CAS.hubR, rr, st.rotR || 40]].forEach(([n, h, rad, rot]) => {
    const R = CAS.packMax * k;
    add(n + 'Pack', 'part', x + h[0] * k - R, y + h[1] * k - R, 2 * R, 2 * R, `<g transform="scale(${k})">${reelPack(P, d, n === 'reelR' ? 1 : 0)}</g>`, { origin: [R, R], scale: rad / CAS.packMax });
    const hr = CAS.hubR0 * k;
    add(n + 'Hub', 'part', x + h[0] * k - hr, y + h[1] * k - hr, 2 * hr, 2 * hr, `<g transform="scale(${k})">${reelHub(P, d)}</g>`, { origin: [hr, hr], rotate: rot });
  });
  // (redrawn some 200 times over a song, as the reels change size)
  if (d.clear) add('tapeRun', 'part', x, y, cw, ch, `<g transform="scale(${k})">${tapeLine(tapeRuns([CAS.hubL, CAS.hubR], packRadii(Math.round((st.prog || 0) * 200) / 200), CAS_ROLL), TAPE[d.tape])}${casRollers()}</g>`);
  add('heads', 'part', x, y + (CAS.H - 4) * k, cw, 12 * k, `<g transform="translate(0 ${r2(-(CAS.H - 4) * k)}) scale(${k})">${headBlock(P)}</g>`, { shiftY: engaged ? 0 : 3.4 * k, clip: [0, 0, cw, r2(Math.min(12 * k, floor - y - (CAS.H - 4) * k))] });      // the carriage ends at the holder's floor, never below the door
  { const q = PINCH, y0 = y + q.top * k; add('pinch', 'part', x + (q.x - q.w / 2) * k, y0, q.w * k, q.h * k, `<g transform="scale(${k}) translate(${r2(q.w / 2 - q.x)} ${-q.top})">${pinchRoller(P)}</g>`, { shiftY: engaged ? 0 : q.drop * k, clip: [0, 0, q.w * k, r2(Math.min(q.h * k, floor - y0))] }); }
  const nip = (up) => `<g transform="scale(${k})">${casNip(d, up)}</g>`;
  add('nip', 'part', x, y, cw, ch, nip(false), { up: engaged, svgStill: nip(engaged) });
  add('cassette', 'label', x, y, cw, ch, `<g transform="scale(${k})">${cas2Over(P, L, st, k)}</g>`);
  const ct = casText(k, d);
  if (!ct.small) {
    // lived-in: a typewriter ribbon's ink and a pen's ink fade a little with the years (they stay well readable)
    const pen = penOf(st.palette, d), faded = (col) => (COND === 'lived' && (d.text.font === F_TYPE || d.text.font === F_HAND) ? rgb(mix(hexRgb(col), [128, 120, 110], .22)) : col);
    [['casTitle', st.title || 'No tape', d.text.w1, faded(pen[0]), 0], ['casArtist', st.artist || '', d.text.w2, faded(pen[1]), 1]].forEach(([name, t, wt, col, row]) => {
      if (!t) return;
      // the window the line scrolls in reaches a little past the text on both sides, so no letter's overhang is cut
      const inset = r2(ct.ts * .3), T = d.text.upper ? upper(t) : t, rtl = ARABIC.test(T), w = (ct.maxW + 2 * inset) * k, h = ct.ts * 1.42 * k, y0 = y + (ct.ty - .2 + row * ct.gap) * k;
      const line = (T) => `<g transform="scale(${k})"><text x="${rtl ? r2(ct.maxW + inset) : inset}" y="${r2(.2 + ct.ts * .82)}" font-family="${d.text.font}" font-size="${r2(ct.ts)}" font-weight="${wt}" fill="${col}"${rtl ? ' direction="rtl"' : ''}>${esc(T)}</text></g>`;
      add(name, 'part', x + (ct.tx - inset) * k, y0, w, h, line(T),
        { cut: standing(T, (v) => textW(v, ct.ts, wt, d.text.font), ct.maxW, line), clip: [0, 0, w, h], label: true, marquee: { textW: (textW(T, ct.ts, wt, d.text.font) + 2 * inset) * k, viewW: w, rtl } });
    });
  }
  if (light) add('casLight', 'still', x, y, cw, ch, `<radialGradient id="${P}cl" cx=".5" cy="-.1" r=".9"><stop offset="0" stop-color="${rgba(light, .32)}"/><stop offset="1" stop-color="${rgba(light, 0)}"/></radialGradient><rect width="${cw}" height="${ch}" rx="${3 * k}" fill="url(#${P}cl)"/>`);
  return out;
}

/* ---------- shared small parts */
function displayLine(st, fallback) {
  if (st.lyrics) return st.title ? (st.lyricNow || st.lyricMsg || '♪') : idle(st)[0];
  return fallback;
}
// a polished, diamond-cut chamfer around an opening or a panel: bright where it faces the light, dark below
function chamfer(P, x, y, w, h, r, t = 1.6) {
  if (FLAT) return '';
  const id = U(P);
  return `<linearGradient id="${id}" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".45" stop-color="#fff" stop-opacity=".35"/><stop offset=".55" stop-color="#000" stop-opacity=".25"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
  <rect x="${x - t / 2}" y="${y - t / 2}" width="${w + t}" height="${h + t}" rx="${r + t / 2}" fill="none" stroke="url(#${id})" stroke-width="${t}"/>`;
}
// a dot-matrix look for fluorescent text: the text, seen through a mask of round dots
function dotMask(P, w, h, pitch = 1.25, rf = .36) {
  const id = U(P);
  return { id, def: `<pattern id="${id}p" patternUnits="userSpaceOnUse" width="${pitch}" height="${pitch}"><circle cx="${pitch / 2}" cy="${pitch / 2}" r="${r2(pitch * rf)}" fill="#fff"/></pattern><mask id="${id}"><rect width="${w}" height="${h}" fill="url(#${id}p)"/></mask>` };
}
function vfdWindow(P, m, x, y, w, h, L = [94, 238, 208]) {
  // dark filter glass, the faint wires stretched across a fluorescent display, and the light it throws on its own frame
  if (FLAT) return '';
  const fl = `rgb(${mix([4, 5, 6], L, .022)})`, id = U(P);
  let inner = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fl}"/>`;
  [.22, .5, .78].forEach((f) => { inner += `<line x1="${x}" y1="${r2(y + h * f)}" x2="${x + w}" y2="${r2(y + h * f)}" stroke="#a9b8b3" stroke-opacity=".07" stroke-width=".35"/>`; });
  return well(P, m, x, y, w, h, 3, fl, inner) + `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${rgba(L, .05)}"/><stop offset=".7" stop-color="${rgba(L, .1)}"/><stop offset="1" stop-color="${rgba(L, .42)}"/></linearGradient><rect x="${x - .1}" y="${y - .1}" width="${w + .2}" height="${h + .2}" rx="3" fill="none" stroke="url(#${id})" stroke-width=".7"/>`;
}
function glowText(P, L, x, y, t, size, weight, op = 1, anchor = 'start', ls = 0, font = FONT) {
  const b = `x="${x}" y="${y}" font-family="${font}" font-size="${font === FONT ? fz(size) : size}" font-weight="${weight}" letter-spacing="${font === FONT ? r2(ls * LSF[FACEK]) : ls}" text-anchor="${anchor}"${ARABIC.test(t) ? ' direction="rtl"' : ''}`;
  return `<text ${b} fill="${rgba(L, .5 * op)}" filter="url(#${P}b1)">${esc(t)}</text><text ${b} fill="${rgba(tintW(L, .25), op)}">${esc(t)}</text>`;
}

/* ================================================================== SILVER: a late-1970s silver deck, refined */
const LATCH = [['SHUFFLE', 'shuffle', ['OFF', 'ON', 'SMART']], ['REPEAT', 'repeat', ['OFF', 'ALL', 'ONE']]], LW = 26, LH = 20, LG = 3;
const SILVER = { w: 560, h: 250 };
function silver(o) {
  UID = 0; useFace('silver'); BODY_R = o.corner != null ? o.corner : null; BLEED = !!o.bleed; FLAT = !!o.d3; COND = o.condition === 'lived' ? 'lived' : 'mint';      // the same ids every time it is drawn, so unchanged parts are never redrawn
  CAS_ID = CAS_FOR.silver[CW.silver.indexOf(cwOf('silver', o.cw))] || CAS_FOR.silver[0];
  const CWY = cwOf('silver', o.cw), m = flatMat(mergeMat(MATS.alu, CWY.m)), L = scrL(o.screen, CWY.L || LIGHTS.amber.c), st = o.state, px = o.px || 2, P = o.prefix || 'si', W = SILVER.w, H = SILVER.h;
  const layers = [], add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;
  const door = [20, 40, 222, 152], met = [[256, 42, 94, 58], [360, 42, 94, 58]], cnt = [470.5, 44], info = [256, 108, 198, 18];
  const tg = [[260, 152], [364, 152]], knob = [500, 164, 62], keys = [20, 203], seek = [361, 215, 90];
  const SKEYS = [['eject', 34], ['rew', 42], ['stop', 42], ['play', 58], ['pause', 42], ['ff', 42], ['heart', 32]];
  let s = solid(() => face(P, m, L, 0, 0, W, H, px) + `<g clip-path="url(#${P}faceclip)"><clipPath id="${P}faceclip"><rect width="${W}" height="${H}" rx="${br(2.4)}"/></clipPath>${beltGrain(P, W, H, SEED.silver + (o.cw | 0), lumOf(hexRgb(CWY.bg)) < 110)}</g>`);
  // the panel's own diamond-cut edge, and a hairline groove under the name
  s += solid(() => `<rect data-edge="1" x=".8" y=".8" width="${W - 1.6}" height="${H - 1.6}" rx="${br(2.4) - .4}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6"/><rect data-edge="1" x="0" y="0" width="${W}" height="${H}" rx="${br(2.4)}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".8"/>
  <rect x="18" y="31" width="${W - 36}" height=".7" fill="#000" opacity=".28"/><rect x="18" y="31.7" width="${W - 36}" height=".7" fill="#fff" opacity=".7"/>`);
  { const q = BODY_R != null ? Math.max(9, r2(BODY_R * .45 + 7.8)) : 9;      // clear of a rounder corner
  [[q, q], [W - q, q], [q, H - q], [W - q, H - q]].forEach(([x, y], i) => { s += screw(P, m, x, y, 2.6, [20, 65, 110, 35][i]); }); }
  makerHit(add, 'silver', 22, 24);
  s += makerLogo('silver', P, m, 22, 24) + modelLine('silver', P, m, r2(22 + makerW('silver') + 16), 24, 'STEREO CASSETTE DECK  RS-780');
  s += buttonWells(P, m, [W - 18 - FB_W, 14]);      // window keys, meters, counter and the knob's scale all end at 542
  // the cassette well and its door, framed by a bright chamfer
  s += well(P, m, ...door, 5, '#0a0a0b') + chamfer(P, ...door, 5);
  const k = CAS_K, cw = CAS.W * k, ch = CAS.H * k, cx = door[0] + (door[2] - cw) / 2, cy = door[1] + (door[3] - ch) / 2 + 2;
  { const back = addCassette(add, P, L, st, cx, cy, k, null, door[1] + door[3]); s += solid(() => back); }
  // two VU meters in polished bezels
  met.forEach(([x, y, w, h], i) => { s += vuStatic(P, m, L, x, y, w, h, i ? 'R' : 'L', .2, true) + chamfer(P, x, y, w, h, 3, 1.8); });
  s += displayGlass(P, m, L, ...info) + chamfer(P, ...info, 4, 1.2);
  // mechanical counter, with its reset button
  const C = counterStatic(P, m, cnt[0], cnt[1], 5);      // hundreds of minutes, tens, minutes; seconds: a mechanical counter has all its wheels, always
  s += C.svg + chamfer(P, cnt[0], cnt[1], C.w, C.h, 2.5, 1.2) + txt(P, m, cnt[0], cnt[1] + 32, 'COUNTER', { size: TS.label, ls: 1.2 });
  s += txt(P, m, cnt[0] + 15, cnt[1] + 53, 'PLAY', { size: 7.6, ls: 1 }) + txt(P, m, cnt[0] + 15, cnt[1] + 69, 'REMAIN', { size: 7.6, ls: 1 });
  // shuffle and repeat: two rows of interlocking push buttons, like a deck's tape selector (press one, the others come up)
  LATCH.forEach(([name], i) => {
    const [x, y] = tg[i];
    s += txt(P, m, x - 3, y - 8.5, name, { size: TS.label, ls: 1.2 }) + well(P, m, x - 3, y - 3, LW * 3 + LG * 2 + 6, LH + 6, 2.5, '#0e0e0f');
  });
  s += knobStatic(P, m, knob[0], knob[1], knob[2], true) + txt(P, m, knob[0], knob[1] + knob[2] / 2 + 15, 'VOLUME', { size: 7.6, anchor: 'middle', ls: 1.2 });
  s += well(P, m, keys[0], keys[1], kbedW(SKEYS), 34, 2.5, '#0e0e0f');
  s += seekStatic(P, m, seek[0], seek[1], seek[2], 'TAPE POSITION');
  add('base', 'still', 0, 0, W, H, s, { d3: { kind: 'body', cards: met } });
  // lived-in: dirt in the seams round every opening, the key bed's rim scratched by fingernails, two screws nicked by a slipping screwdriver
  if (COND === 'lived') { const q = BODY_R != null ? Math.max(9, r2(BODY_R * .45 + 7.8)) : 9; const kw = kbedW(SKEYS), [kx0, ky0, kr] = knob;
    add('wear', 'still', 0, 0, W, H, dithDef(P) +
      // meter faces gone a little cream with age
      met.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#d6ae62" opacity=".17"/>`).join('') +
      // the aluminium rubbed bright where hands rest: the front edge under the keys, round the volume knob
      rubbed(P, keys[0] + kw * .1, keys[1] + 33, kw * .8, 18, .24) + rubbed(P, 14, H - 13, W - 28, 15, .14) + rubbed(P, kx0 - kr * .95, ky0 - kr * .95, kr * 1.9, kr * 1.9, .07) +
      // dirt packed into the knob's knurling, darkest underneath
      solid(() => `<circle cx="${kx0}" cy="${ky0}" r="${r2(kr / 2 - .9)}" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="1.6" stroke-dasharray="${r2(kr * 1.1)} ${r2(kr * .45)}" transform="rotate(20 ${kx0} ${ky0})" filter="url(#${P}b1)"/>`) +
      grime(P, [[...door, 5], [keys[0], keys[1], kw, 34, 2.5], [cnt[0], cnt[1], C.w, C.h, 2.5], ...tg.map(([x, y]) => [x - 3, y - 3, LW * 3 + LG * 2 + 6, LH + 6, 2.5])], 1.1) + scratches(P, [keys[0], keys[1] - 5, kw, 4], 26, SEED.silver + 11, 0, 16) + screwScuff(q, q, 20) + screwScuff(W - q, H - q, 35)); }
  addCassette.pending();
  add('door', 'still', ...door, doorPanel(P, door[2], door[3], { over: cy - door[1], frameScratch: 30, scratchK: 1.8, frame: 11, r: 5, frameStops: '<stop offset="0" stop-color="#e6e8ea"/><stop offset=".5" stop-color="#bfc3c7"/><stop offset="1" stop-color="#9ea3a8"/>', frameTex: `url(#${P}t_${m.face.tex})`, frameTexOp: m.edge > .5 ? .55 : .72, tint: '#2a2018', edgeHi: m.edge > .5 ? .55 : .4, tintOp: .12, pin: '#6c7075' }), { door: true });
  met.forEach(([x, y, w, h], i) => {
    if (FLAT) add('lampVu' + i, 'still', x, y, w, h, vuStatic(P, m, L, 0, 0, w, h, i ? 'R' : 'L', .2, true), { d3: { kind: 'card' } });      // in 3D: the whole card, lit
    else add('lampVu' + i, 'still', x, y, w, h, vuLamps(P, L, 0, 0, w, h, i ? 'R' : 'L', .2, COND === 'lived' && i === 1));      // its own layer, so the lamps warm up when the deck is switched on
    add('needle' + i, 'part', x, y, w, h + 26, vuNeedle(P, w, h), { origin: [w / 2, h + 26], rotate: vuAngle((st.levels || [-8, -9])[i]), clip: [0, 0, w, h], behind: `M0 0H${w}V${h - 6}Q${w / 2} ${h - 10} 0 ${h - 6}Z` });
    add('vuglass' + i, 'still', x, y, w, h, glassOver(P, w, h));
  });
  {
    const [ix, iy, iw, ih] = info, t = displayLine(st, st.facts || (st.title ? songLine(st, '  ·  ') : idle(st)[0]));
    // 24 characters of six columns, as the plasma panels of the time had them; what they cannot write (Arabic) stays smooth type
    const d = r2((iw - 12) / 143), ok = panelOK('amber', t), by = r2((ih - 2) / 2 + 3.5 * d), line = (v) => (ok ? panelText(P, 'amber', L, 0, by, v, 1, 'start', d) : litText(P, L, 0, 12, v, 9, 600, 1)), wide = (v) => (ok ? panelW('amber', v, d) : textW(v, 9, 600, TFONT));
    add('matrix', 'still', ix + 6, iy + 1, iw - 12, ih - 2, ok ? panelOff(P, 'amber', L, 0, by, 143, d) : '');      // (always there, empty when not wanted: sync() adds and removes no layer)
    add('info', 'part', ix + 6, iy + 1, iw - 12, ih - 2, line(t), { cut: standing(t, wide, iw - (ok ? 12 : 17), line), clip: [0, 0, iw - 12, ih - 2], label: true, marquee: { textW: wide(t), viewW: iw - 12, step: ok ? d : 0 } });
    add('hitInfo', 'hit', ix, iy, iw, ih, '', { act: 'info' });
    add('infoGlass', 'still', ix, iy, iw, ih, displayGlassOver(P, iw, ih, 4));
  }
  const tt = Math.max(0, Math.floor(st.posS || 0)), dg = [Math.floor(tt / 6000) % 10, Math.floor(tt / 600) % 10, Math.floor(tt / 60) % 10, Math.floor(tt % 60 / 10), tt % 10];
  dg.forEach((d, i) => {
    const x = cnt[0] + 4 + i * C.dw + (i >= 3 ? 6 : 0), y = cnt[1] + 2.5;
    add('drum' + i, 'part', x, y, C.dw - 1.2, 17, drum(P, C.dw, 17), { shiftY: -(d + 1) * 17, clip: [0, 0, C.dw - 1.2, 17] });
    add('drumShade' + i, 'still', x, y, C.dw - 1.2, 17, drumShade(C.dw, 17));
  });
  // in 3D the web between the drums lies over the picture, as they do: dark like them, with the colon printed on it
  if (FLAT) add('counterWeb', 'still', cnt[0] + 4 + 3 * C.dw - 1.1, cnt[1] + 2.5, 7, 17, `<rect width="7" height="17" fill="#1c1c1e"/><circle cx="3.5" cy="6" r=".95" fill="#eee8da"/><circle cx="3.5" cy="11" r=".95" fill="#eee8da"/>${drumShade(8.2, 17)}`);
  add('counterGlass', 'still', cnt[0], cnt[1], C.w, C.h, glassOver(P, C.w, C.h, 2.5));
  add('hitCounter', 'hit', cnt[0] - 4, cnt[1] - 4, C.w + 8, 78, '', { act: 'counter' });
  add('lampPlay', 'part', cnt[0], cnt[1] + 44, 12, 12, lamp(P, L, !!st.playing));
  add('lampLeft', 'part', cnt[0], cnt[1] + 60, 12, 12, lamp(P, L, !!st.counterLeft));
  LATCH.forEach(([, which, names], i) => {
    const [x, y] = tg[i], v = st[which] || 0, locked = st.locked && st.locked.includes(which);
    let nm = '', row = '';
    names.forEach((t, j) => {
      const bx = j * (LW + LG), on = v === j;
      row += `<g transform="translate(${bx} 0)">${key(P, m, L, LW, LH, 'dot', locked ? 'locked' : on ? 'down' : 'up', on)}</g>`;
      nm += txt(P, m, bx + LW / 2 + 4, 8.6, t, { size: 7.6, ls: .6, anchor: 'middle', weight: on ? 700 : 600, op: on ? 1 : .9 });
      add(`hitLatch_${which}${j}`, 'hit', x + bx, y, LW, LH + 15, '', { act: `switch:${which}:${j}` });      // the button and its printed name
    });
    add('latch_' + which, 'part', x, y, LW * 3 + LG * 2, LH, row);
    add('latchNames_' + which, 'part', x - 4, y + LH + 3, LW * 3 + LG * 2 + 8, 11, nm, { label: true });
  });
  const R = knob[2] / 2, ang = -135 + 270 * (st.vol == null ? .6 : st.vol);
  add('knobSkirt', 'part', knob[0] - R, knob[1] - R, knob[2], knob[2], knobSkirt(P, m, R), { origin: [R, R], rotate: ang });
  add('knobFace', 'still', knob[0] - R, knob[1] - R, knob[2], knob[2], knobFace(P, m, R, L));
  add('knobPointer', 'part', knob[0] - R, knob[1] - R, knob[2], knob[2], knobPointer(P, m, R), { origin: [R, R], rotate: ang });
  add('hitKnob', 'hit', knob[0] - R - 6, knob[1] - R - 6, knob[2] + 12, knob[2] + 12, '', { act: 'knob:vol' });
  let x = keys[0] + 3;
  SKEYS.forEach(([n, w]) => {
    let state = 'up';
    if (n === 'play' && st.playing) state = 'down';
    if (n === 'pause' && !st.playing && st.posS > 0) state = 'down';
    if (st.locked && st.locked.includes(n)) state = 'locked';
    if (n === 'heart') add('lamp_heart', 'part', r2(x + w / 2 - 4), keys[1] - 9.5, 8, 8, dotLamp(P, L, !!st.liked));
    add('key_' + n, 'part', x, keys[1] + 3, w, 28, key(P, m, L, w, 28, n === 'heart' ? 'heartO' : n, state, false), { act: 'key:' + n });
    x += w + 3;
  });
  formButtons(add, P, m, L, [W - 18 - FB_W, 14], Object.assign({}, st, { form: 'M', model: 'silver' }));
  addSeek(add, P, m, seek[0], seek[1], seek[2], st);
  return recolor({ form: 'M', model: 'silver', w: W, h: H, layers: studio('silver', layers, st), mat: m, light: L, prefix: P, px, radius: br(RADIUS.silver) }, CWY.map);
}

/* ------------------------------------------------------------------ the decks in 3D
   The same layers, names and hit areas, so everything keeps working; what was drawn as an object is now a place for one
   of the studio's pictures (studio.js). cas: how far this deck's cassette lies from Vectonic's; floor: where its window
   ends. A cell is one key with its lamp: up or pressed, dark or lit, the lamp its own colour or the display's */
const D3_TO = (v, mid, z) => r2(mid + (v - mid) * 1600 / (1600 - z));      // the camera of the renders sees what lies deeper a little nearer the middle
const CAS3 = [33.656, 63.132];      // where Vectonic's deck holds its cassette (CX, CY in studio.js)
// how far a pressed key goes down, in units (1.2 units = 1 mm); a key that is down already has only its overtravel left
const TRAVEL = { silver: 2.2, black84: 1.1, bauhaus: .9, dat: 1.3 };
/* every key's picture is told where its cap lies and how far it goes down (studio.js, cell); its printed symbol goes with it */
function sinkKeys(md, out, layers) {
  const by = {}; layers.forEach((l) => { by[l.name] = l; });
  for (const c of out) {
    const n = c.d3 && c.d3.kind === 'cell' && c.name.slice(5), t = n && /^latch_(\w+)_(\d)$/.exec(n), l = t ? by['latch_' + t[1]] : by[n]; if (!l || /^lamp/.test(n)) continue;
    c.d3.cap = t ? [r2(l.x + (LW + LG) * t[2]), l.y, LW, LH] : [l.x, l.y, l.w, l.h]; c.d3.go = /^btn/.test(n) ? Math.min(.9, TRAVEL[md]) : TRAVEL[md];
    if (!t && c.d3.down) l.sink = c.d3.go;
  }
  return out;
}
const D3_BT = { btnS: [385.4, 23.6], btnM: [409, 22], btnL: [431, 23], btnSet: [454, 22.6], btnShade: [484.4, 21.6], btnClose: [506, 18.6] };
const DG_ROW = 223.1;      // where the Technix's row of small keys begins (DG.rowY)
const D3D = {
  black84: { cas: [0, 0], floor: 182.8, door: [15, 39, 210, 156], bt: [14, 0], cell(n, l, on) {
    const T = { key_rew: [236.4, 43.6], key_play: [280, 58], key_pause: [338, 42], key_stop: [380, 42], key_ff: [422, 43.6], vol0: [482.4, 30.1], vol1: [512.5, 29.1] }[n];
    return T ? [[T[0], 156.6, T[1], 33], on, on] : n === 'key_eject' ? [[18, 213.6, 68, 18.6]] : /^fkey/.test(n) ? [[l.x - 2, 209.4, l.w + 4, 22.4], on, on] : null; } },
  silver: { cas: [11, 0], floor: 181.4, door: [18, 38, 226, 156], bt: [14, 0], knob: [462, 126, 76, 76, 33], cell(n, l, on, st) {
    return /^key_/.test(n) ? [[l.x - 1.5, 202.5, l.w + 3, 36], on && n !== 'key_heart'] : /^lamp(Play|Left)$/.test(n) ? [[470.5, l.y, 12, 12], false, n === 'lampPlay' ? !!st.playing : !!st.counterLeft] : n === 'lamp_heart' ? [[l.x, l.y, 8, 8], false, !!st.liked] : null; } },
  bauhaus: { lamp: [232, 86, 40], cas: [198, -15], floor: 159.8, door: [218, 34, 200, 138], bt: [0, 0], knob: [459, 56, 72, 72, 31.6], cell(n, l, on, st) {
    return /^key_/.test(n) ? [[l.x - 1.5, 207.5, 28, 28], on && n !== 'key_heart'] : n === 'lampPlay' ? [[180, 18, 16, 16], false, !!st.playing, [232, 86, 40]] : n === 'lamp_heart' ? [[l.x, l.y, 8, 8], false, !!st.liked, [232, 86, 40]] : null; } },
  dat: { bt: [-114, DG_ROW - 14], cell(n, l, on) {
    const c = { key_power: [255, 96, 72], key_play: [96, 255, 150], key_pause: [255, 176, 84], key_heart: [255, 128, 64] }[n];
    return /^key_/.test(n) ? [[l.x - 2.5, 179.5, l.w + 5, 29], on && n !== 'key_heart', on || n === 'key_power', c] : /^fkey/.test(n) ? [[l.x - 1.5, DG_ROW - 3, l.w + 3, 18], on && +n[4] < 2, on] : null; } },
};
/* a compact cassette in 3D. The window is in front of everything here, so the reels, the shell and the door come first, as one
   picture; then the two hubs, the tape in the openings, the heads. The pictures were rendered in Vectonic's deck: s is how large
   this cassette is beside that one, at how far off it lies; frame: the picture of its door or window; floor: where the holder ends */
function cassette3d(l, by, at, s, frame, floor, st, out, pic, door) {
  const c = by.cassette, d = casOf(st), id = st.cas || CAS_ID, prog = Math.round((st.prog || 0) * 100) / 100, [ox, oy] = at, k = CAS_K * s, X = (x, z) => D3_TO((x - ox) / s, 280, z) * s + ox, Y = (y, z) => D3_TO((y - oy) / s, 125, z) * s + oy;
  const hub = (nm, i, h, rot) => { const r = 20 * s; pic(nm, 'part', [c.x + h[0] * k - r, c.y + h[1] * k - r, 2 * r, 2 * r], '', { kind: 'hub', i }, { origin: [r, r], rotate: rot }); };
  pic(door ? 'door' : 'casPic', 'still', frame, `${c.svg}<!--${id} ${prog}-->`, { kind: 'door', id, d, prog, radii: packRadii(prog), runs: d.clear ? tapeRuns([CAS.hubL, CAS.hubR], packRadii(prog), CAS_ROLL) : null, art: c.svg, k: s }, door ? { door: true } : null);
  hub('reelLHub', 0, CAS.hubL, 0); hub('reelRHub', 1, CAS.hubR, 40);
  // what is seen of the tape through each opening: it lies deep inside, so the opening's front edge and its back edge both cut it off
  const nx = r2(X(l.x, -14)), ny = r2(Y(l.y, -14)), eg = (F, v, n) => [-4, -12].map((z) => F(v, z) - n), open = CAS_HOLES.map(([a, w]) => {
    const x0 = Math.max(...eg(X, l.x + a * k, nx)) + .15, x1 = Math.min(...eg(X, l.x + (a + w) * k, nx)) - .15, y0 = Math.max(...eg(Y, l.y + (CAS.H - NOTCH) * k, ny)) + .15, y1 = Math.min(...eg(Y, l.y + CAS.H * k, ny));
    return `M${r2(x0)} ${r2(y0)}H${r2(x1)}V${r2(y1)}H${r2(x0)}Z`; }).join('');
  const bare = (g) => (d.clear && !d.frame ? g.replace(/<g class="rp-pad"[\s\S]*?<\/g>/, '') : `<clipPath id="d3nip"><path d="${open}"/></clipPath><g clip-path="url(#d3nip)">${g}</g>`);
  out.push(Object.assign({}, l, { x: nx, y: ny, svg: bare(l.svg), svgStill: bare(l.svgStill) }));
  const hy = c.y + (CAS.H - 6) * k; pic('heads', 'part', [c.x + 38 * s, hy, 96 * s, 24 * s], '', { kind: 'heads' }, { shiftY: by.heads.shiftY, clip: [0, 0, 96 * s, r2(floor - hy)] });
  // the pinch roller lies in its opening, behind the shell's front: a clear shell lets the part above the opening shine through
  const pr = [c.x + (PINCH.x * CAS_K - 8) * s, c.y + PINCH.top * k, 17 * s, 26 * s], cut = d.clear && !d.frame ? 0 : r2(Y(l.y + (CAS.H - NOTCH) * k, -5.5) - pr[1]);
  pic('pinch', 'part', pr, '', { kind: 'heads', n: 'pinch' }, { shiftY: by.pinch.shiftY, clip: [0, cut, pr[2], r2(floor - pr[1] - cut)], veil: cut ? 0 : r2((Y(l.y + (CAS.H - NOTCH) * k, -5.5) - pr[1])) });
}
function studio(md, layers, st) {
  if (!FLAT) { for (const l of layers) delete l.d3; return layers; }
  FLAT = false;
  const D = D3D[md], out = [], by = {}, paused = !st.playing && st.posS > 0; layers.forEach((l) => { by[l.name] = l; });
  const pic = (name, kind, r, svg, d3, extra) => out.push(Object.assign({ name, kind, x: r[0], y: r[1], w: r[2], h: r[3], svg, d3 }, extra));
  const cellOf = (n, r, down, lit, L) => pic('cell_' + n, 'part', r, `<!--${down ? 1 : 0}${lit ? 1 : 0}-->`, { kind: 'cell', down: !!down, lit: !!lit, L: L || null });
  const on = { key_play: !!st.playing, key_pause: paused, key_heart: !!st.liked, fkey0: !!st.shuffle, fkey1: !!st.repeat, fkey2: md === 'dat' ? !!st.counterLeft : !!st.liked, fkey3: md === 'dat' ? false : !!st.counterLeft };
  const hub = (nm, i, x, y, rot) => pic(nm, 'part', [x - 20, y - 20, 40, 40], '', { kind: 'hub', i }, { origin: [20, 20], rotate: rot });
  const prog = Math.round((st.prog || 0) * 100) / 100;
  const cas3 = (l) => cassette3d(l, by, D.cas, 1, D.door, D.floor, st, out, pic, true);
  for (const l of layers) {
    const n = l.name;
    if (/^(casBack|reel[LR]Pack|tapeRun|casLight|led_\w+|fled\d|reel[LR]Hub|heads|pinch|knobFace|knobSkirt|discLight|drumGloss|glassTop|datLid)$/.test(n)) continue;
    if (n === 'nip') { cas3(l); continue; }
    if (n === 'cassette') {
      if (md !== 'dat') continue;
      const d = datOf(st), id = st.cas || DAT_ID, r = [70.2, 17, 93.6, 70.8], runs = d.clear ? tapeRuns([DAT.hubL, DAT.hubR], packRadii(prog).map((v) => v * DAT.DK), DAT_ROLL) : null, dd = { kind: 'dcas', id, d, radii: packRadii(prog).map((v) => v * DAT.DK * DG.casK), runs, art: l.svg };
      pic('cassette', 'still', r, `${l.svg}<!--${id} ${prog}-->`, dd);
      pic('datLid', 'still', r, `${l.svg}<!--${id} shut-->`, Object.assign({}, dd, { shut: true }));
      hub('reelLHub', 0, DG.cx + (DAT.hubL[0] - DAT.W / 2) * DG.casK, DG.casY + DAT.hubL[1] * DG.casK, 0); hub('reelRHub', 1, DG.cx + (DAT.hubR[0] - DAT.W / 2) * DG.casK, DG.casY + DAT.hubR[1] * DG.casK, 40); continue;
    }
    if (n === 'door') { if (md === 'dat') pic('door', 'still', [l.x, l.y, l.w, l.h], '', { kind: 'glass', r: 5 }, { door: true }); continue; }
    if (l.d3) { out.push(l); continue; }
    if (n === 'knobPointer' || n === 'disc') { if (D.knob) { const k = D.knob; pic('knobPic', 'part', k.slice(0, 4), '', { kind: 'knob', rad: k[4] }, { deg: l.rotate }); } }
    if (n === 'seekCap') { pic('cap_seekCap', 'part', [l.x - 2.5, l.y - 2.5, 19, 17], '', { kind: 'sprite', n: 'c', tint: 'key' }, { shiftX: l.shiftX }); continue; }
    if (/^slider\d$/.test(n)) pic('cap_' + n, 'part', [l.x - 3, l.y - 2.7, 24, 17], '', { kind: 'sprite', n: 'c', tint: 'key' }, { shiftX: l.shiftX });
    const lt = /^latch_(\w+)$/.exec(n);
    if (lt) { const v = st[lt[1]] || 0; for (let j = 0; j < 3; j++) cellOf(`${n}_${j}`, [l.x + (LW + LG) * j - 1.5, l.y - 3, LW + LG, 26], v === j, v === j); continue; }
    const b = D3_BT[n], c = b ? [[b[0] + D.bt[0], 12.4 + D.bt[1], b[1], 17.2], n === 'btnM' || n === 'btnSet' && !!st.drawer, n === 'btnM', D.lamp] : D.cell(n, l, on[n], st);
    if (c) { cellOf(n, ...c); if (/^lamp/.test(n)) continue; }
    if (l.kind !== 'hit' && !(l.svg || '').trim()) continue;
    if (n === 'datMech') { pic('motor', 'part', [30, 99, 26, 26], '', { kind: 'motor' }); pic('gears', 'part', [173, 81, 28, 41], '', { kind: 'gears' }, { turn: datGear(datAt(st).t) }); out.push(l); for (const s of ['post0', 'post1', 'roller']) { const r = s === 'roller' ? 8 : 6; pic(s, 'part', [-r, -r, 2 * r, 2 * r], '', { kind: 'sprite', n: s.replace(/\d/, ''), flat: true }, { at: datAt(st)[s] }); } continue; }
    if (/^cas(Title|Artist)$/.test(n) && md !== 'dat') { const [ox, oy] = D.cas; out.push(Object.assign({}, l, { x: r2(D3_TO(l.x - ox, 280, -5.5) + ox), y: r2(D3_TO(l.y - oy, 125, -5.5) + oy) })); continue; }
    out.push(l);
  }
  return sinkKeys(md, out, layers);
}
/* the small, the large and the strip in 3D (player/3d/forms.py): their keys, lamps and knobs by the same rules on every
   player; what a key's place holds differs with the kind of key (a lamp above it, a bed round it) */
const D3_KEY = { piano: [-1.5, -3.5, 3, 8], soft: [-2.5, -9.4, 5, 11], flush: [-1.5, -1.5, 3, 3], bare: [-2, -2, 4, 4] };
function studioForm(md, form, layers, st) {
  if (!FLAT) { for (const l of layers) delete l.d3; return layers; }
  FLAT = false;
  const out = [], sk = SKIN[md], pic = (name, kind, r, svg, d3, extra) => out.push(Object.assign({ name, kind, x: r[0], y: r[1], w: r[2], h: r[3], svg, d3 }, extra));
  const cell = (n, r, down, lit, L) => pic('cell_' + n, 'part', r, `<!--${down ? 1 : 0}${lit ? 1 : 0}-->`, { kind: 'cell', down: !!down, lit: !!lit, L: L || null });
  const playing = !!st.playing, paused = !playing && st.posS > 0, G = { play: [96, 255, 150], pause: [255, 176, 84], heart: [255, 128, 64] };
  const by = {}, X = FORMDEF[md + form] || {}, W = X.win; layers.forEach((l) => { by[l.name] = l; });
  for (const l of layers) {
    const n = l.name;
    if (W) {      // the cassette in its window, as in the deck but smaller
      const c = by.cassette, k = X.cas;
      if (/^(casBack|reel[LR]Pack|tapeRun|casLight|reel[LR]Hub|heads|pinch|datLid)$/.test(n) || n === 'cassette' && md !== 'dat') continue;
      if (n === 'nip') { const s = k / CAS_K; cassette3d(l, by, [c.x - CAS3[0] * s, c.y - CAS3[1] * s], s, [W[0] - 2, W[1] - 2, W[2] + 4, W[3] + 4], W[1] + W[3] - WIN_DOOR[md].frame - .5, st, out, pic); continue; }
      if (n === 'cassette') {
        const d = datOf(st), id = st.cas || DAT_ID, s = k / DG.casK, prog = Math.round((st.prog || 0) * 100) / 100, rad = packRadii(prog).map((v) => v * DAT.DK);
        pic('cassette', 'still', [c.x - 3 * s, c.y - 3 * s, 93.6 * s, 70.8 * s], `${l.svg}<!--${id} ${prog}-->`, { kind: 'dcas', id, d, radii: rad.map((v) => v * DG.casK), runs: d.clear ? tapeRuns([DAT.hubL, DAT.hubR], rad, DAT_ROLL) : null, art: l.svg, at: [c.x, c.y] });
        [DAT.hubL, DAT.hubR].forEach((h, i) => { const r = 20 * s; pic(i ? 'reelRHub' : 'reelLHub', 'part', [c.x + h[0] * k - r, c.y + h[1] * k - r, 2 * r, 2 * r], '', { kind: 'hub', i }, { origin: [r, r], rotate: i ? 40 : 0 }); });
        pic('casGlass', 'still', W, '', { kind: 'glass', r: 4 }); continue;
      }
    }
    if (n === 'artPane') { out.push(l); pic('artGlass', 'still', [l.x, l.y, l.w, l.h], '', { kind: 'pane' }); continue; }
    if (n === 'arm') { pic('arm', 'part', [l.x, l.y, l.w, l.h], '', { kind: 'sprite', n: 'arm', tint: 'key', flat: true }, { origin: l.origin, rotate: l.rotate, up: l.up }); continue; }
    if (n === 'armShade') { const r = by.record; pic('recLight', 'still', [r.x, r.y, r.w, r.h], '', { kind: 'shade' }); out.push(l); continue; }
    if (/^led_|(Face|Light)$/.test(n) && n !== 'barFace' || !l.d3 && l.kind !== 'hit' && !l.svg.trim() && !/^seekCap$/.test(n) && !/^key_|^btn|^lamp_/.test(n)) continue;
    if (/^lamp_/.test(n)) { cell(n, [l.x, l.y, 8, 8], false, n === 'lamp_heart' ? !!st.liked : playing, md === 'bauhaus' ? ORANGE : null); continue; }
    const kn = /^(knob|vol|fly)(Skirt|Pointer)$/.exec(n);
    if (kn && md !== 'dat') { const R = l.w / 2, k = Math.round(R + 6), cx = l.x + R, cy = l.y + R; pic(kn[1] + 'Pic', 'part', [cx - k, cy - k, 2 * k, 2 * k], '', { kind: 'knob', n: `n${kn[1] === 'fly' ? 1 : 0}_`, rad: R + (sk.knob === 'disc' ? .3 : 1) }, { deg: l.rotate }); }
    if (n === 'seekCap') { pic('cap_seekCap', 'part', [l.x - 2.5, l.y - 2.5, 19, 17], '', { kind: 'sprite', n: 'c', tint: 'key' }, { shiftX: l.shiftX }); continue; }
    const key = /^key_(\w+)$/.exec(n);
    if (key) {
      const k = key[1], [a, b, c, d] = D3_KEY[X.noled ? 'bare' : sk.keys], latched = k === 'play' ? playing : k === 'pause' ? paused : false, lit = latched || k === 'playpause' && playing || k === 'heart' && !!st.liked;
      cell(n, [l.x + a, l.y + b, l.w + c, l.h + d], latched, sk.keys === 'soft' && !X.noled && lit, md === 'dat' ? G[k === 'playpause' ? 'play' : k] : null);
    } else if (/^pad_/.test(n)) { const [a, b, c, d] = D3_KEY.soft, nr = /^pad_p/.test(n) ? 0 : 6.9; cell(n, [l.x + a, l.y + b + nr, l.w + c, l.h + d - nr], false, l.on); }
    else if (/^vol\d$/.test(n)) cell(n, [l.x - 2, l.y - 2, l.w + 4, l.h + 4], false, false);
    else if (/^btn/.test(n)) { const here = n === 'btn' + form, on = here || n === 'btnNow' && st.nowLit || n === 'btnRadio' && st.radioLit; cell(n, [l.x - 1, l.y - 1.6, l.w + 2, 17.2], on || n === 'btnSet' && st.drawer, on, md === 'bauhaus' ? ORANGE : null); }
    out.push(l);
  }
  return sinkKeys(md, out, layers);
}
// how far the loading gears have turned, in steps of two degrees: they drive the posts, so they turn only while those travel
const datGear = (t) => Math.round(t * 118);
// where the Technix's two guide posts and its pinch roller stand: load 0 to 1, pin 0 to 1 (3D mode; datMech draws them itself)
function datPlaces(t, pin) { const R = datPinch(t, t >= .999 ? pin : 0).roller; return { t, post0: qb(DG_POST[0], t), post1: qb(DG_POST[1], t), roller: [R[0], R[1]] }; }
const datAt = (st) => { const t = st.datLoad == null ? (st.playing ? 1 : 0) : st.datLoad; return datPlaces(t, st.datPin == null ? (st.playing && t >= 1 ? 1 : 0) : st.datPin); };

/* ================================================================== BLACK '84: the logic-control deck */
const B84L = [94, 238, 208], B84HOT = [255, 128, 64], B84SEG = 30, B84SW = 196 / 30;
const b84Seg = (db, N = B84SEG) => Math.max(0, Math.min(N, Math.round((db + 33) / 39 * N)));
function b84Bars(P, lv, pk, Lc = B84L, N = B84SEG, sw = B84SW, h = 17) {      // two rows: of 17 units, 6 are a row and 5 the gap
  const B84SW = sw, bh = r2(h * 6 / 17), at = r2(h * 11 / 17); let bars = ''; const hot = Math.round(N * 5 / 6);
  [0, 1].forEach((r) => {
    const n = b84Seg(lv[r], N), p = b84Seg(pk[r], N);
    for (let i = 0; i < n; i++) bars += `<rect x="${r2(i * B84SW)}" y="${r * at}" width="${r2(B84SW - 1.3)}" height="${bh}" fill="${rgba(i >= hot ? B84HOT : tintW(Lc, .35), 1)}"/>`;
    if (p > n) bars += `<rect x="${r2((p - 1) * B84SW)}" y="${r * at}" width="${r2(B84SW - 1.3)}" height="${bh}" fill="${rgba(p > hot ? B84HOT : tintW(Lc, .35), 1)}"/>`;
  });
  return `<g filter="url(#${P}b2)" opacity=".4">${bars}</g><g filter="url(#${P}b1)" opacity=".55">${bars}</g>${bars}`;
}
const B84 = { w: 560, h: 250 };
function black84(o) {
  UID = 0; useFace('black84'); BODY_R = o.corner != null ? o.corner : null; BLEED = !!o.bleed; COND = o.condition === 'lived' ? 'lived' : 'mint';      // the same ids every time it is drawn, so unchanged parts are never redrawn
  CAS_ID = CAS_FOR.black84[CW.black84.indexOf(cwOf('black84', o.cw))] || CAS_FOR.black84[0];
  const d3 = FLAT = !!o.d3;
  const CWY = cwOf('black84', o.cw), m = flatMat(mergeMat(MATS.anod, CWY.m)), L = scrL(o.screen, CWY.L || [94, 238, 208]), HOT = [255, 128, 64], st = o.state, px = o.px || 2, P = o.prefix || 'bk', W = B84.w, H = B84.h;
  const layers = [], add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;
  const door = [18, 42, 204, 150], vfd = [236, 42, 306, 92], keysY = 166, fnY = 216;      // the same 560 x 250 as the other two
  // for the 3D mode (studio.js) `s` holds only the lettering; body, wells, keys and door come from the renders
  let s = solid(() => face(P, m, L, 0, 0, W, H, px) + hairCatch(P, W, H, SEED.black84 + (o.cw | 0)));
  // hairline silver rules, the way these decks were finished
  if (!d3) [32, 204].forEach((y) => { s += `<rect x="0" y="${y}" width="${W}" height=".6" fill="#000" opacity=".6"/><rect x="0" y="${y + .6}" width="${W}" height=".5" fill="#d9dde1" opacity=".38"/>`; });
  if (!d3) s += `<rect x="0" y="0" width="${W}" height="1" fill="#fff" opacity=".22"/>`;
  const mx = r2(20 + makerW('black84') + 14), gold = m.metal ? m.ink : '#d1ab55';
  makerHit(add, 'black84', 20, 26);
  s += solid(() => makerLogo('black84', P, m, 20, 26)) + txt(P, m, mx, 25.5, 'TC-K84', { size: 9.5, weight: 600, ls: 1.2 });
  s += txt(P, m, r2(mx + textW('TC-K84', 9.5 * SZF[FACEK], 600) + 9 * LSF[FACEK] + 12), 25.5, 'LOGIC CONTROL', { size: 7.6, weight: 700, ls: 1.4, fill: gold, flat: true });
  s += solid(() => buttonWells(P, m, [W - 18 - FB_W, 14]));
  // a lit cassette compartment behind a smoked door with a thin silver trim
  if (!d3) s += well(P, m, ...door, 4, '#070708') + `<rect x="${door[0] - 1.6}" y="${door[1] - 1.6}" width="${door[2] + 3.2}" height="${door[3] + 3.2}" rx="5" fill="none" stroke="#c8ccd1" stroke-opacity=".35" stroke-width=".8"/>`;
  const k = CAS_K, cw = CAS.W * k, ch = CAS.H * k, cx = door[0] + (door[2] - cw) / 2, cy = door[1] + (door[3] - ch) / 2 + 1;
  { const back = addCassette(add, P, L, st, cx, cy, k, [255, 246, 226], door[1] + door[3]); s += solid(() => back); }
  const print = s; if (d3) s = '';
  // the fluorescent display: one window for everything
  s += solid(() => vfdWindow(P, m, ...vfd, L));
  const [vx, vy, vw, vh] = vfd, bx0 = vx + 22, bw = 196, nseg = 30, sw = bw / nseg;
  [0, 1].forEach((r) => {
    s += `<text x="${vx + 8}" y="${vy + 59.4 + r * 11}" font-family="${FONT}" font-size="${fz(7.6)}" font-weight="700" fill="${rgba(L, .8)}">${r ? 'R' : 'L'}</text>`;
    for (let i = 0; i < nseg; i++) s += `<rect x="${r2(bx0 + i * sw)}" y="${vy + 52.6 + r * 11}" width="${r2(sw - 1.3)}" height="6" fill="${rgba(i >= 25 ? HOT : L, .07)}"/>`;
  });
  [['-30', 2], ['-20', 8], ['-10', 15], ['-3', 22], ['0', 25], ['+3', 28]].forEach(([t, i]) => { s += `<text data-scale="1" x="${r2(bx0 + i * sw - .65)}" y="${vy + 81.5}" font-family="${FONT}" font-size="${fz(6.4)}" font-weight="600" text-anchor="middle" fill="${rgba(+t > 0 ? HOT : L, .78)}">${t}</text>`; });
  s += `<rect x="${vx + 224}" y="${vy + 50}" width=".5" height="34" fill="${rgba(L, .12)}"/>`;
  const face2 = s; if (d3) s = print;
  // soft-touch transport: a lamp above each key
  const TK = [['rew', 38], ['play', 54], ['pause', 38], ['stop', 38], ['ff', 38]];
  let kx = vx + 4;
  const kxs = TK.map(([, w]) => { const x0 = kx; kx += w + 4; return x0; }), tw = kx - vx;      // the recesses, the display and the lower row begin and end on the same two lines
  s += solid(() => well(P, m, vx, keysY - 10, tw, 34, 3, '#0b0c0d'));
  // volume: two keys, the level shown on the display
  const vk = [vx + vw - 56, keysY];
  s += solid(() => well(P, m, vk[0] - 4, keysY - 10, 60, 34, 3, '#0b0c0d')) + txt(P, m, vk[0] + 26, keysY - 15, 'VOLUME', { size: 7.6, anchor: 'middle', ls: 1.2 });
  // the function keys, each with its own small lamp
  const FK = [['SHUFFLE', 'switch:shuffle', !!st.shuffle], ['REPEAT', 'switch:repeat', !!st.repeat], ['♥ LIKE', 'key:heart', !!st.liked], ['REMAIN', 'counter', !!st.counterLeft], ['DISPLAY', 'info', false]];
  s += txt(P, m, 92, fnY + 10.2, 'OPEN / CLOSE', { size: 7.6, ls: 1, op: .85 });
  add('base', 'still', 0, 0, W, H, s, { d3: { kind: 'body' } });
  // lived-in: dust settled along the lower edge and under each opening, dirt packed into the seams of the wells
  if (COND === 'lived') add('wear', 'still', 0, 0, W, H, grime(P, [[...door, 4], [vx, keysY - 10, tw, 34, 3], [vk[0] - 4, keysY - 10, 60, 34, 3]], 1.1) + dust(P, [[0, H - 12, W, 12, 160], [door[0] + 9, door[1] + door[3] - 14, 26, 5, 45], [door[0] + door[2] - 35, door[1] + door[3] - 14, 26, 5, 45], [vx, keysY + 26, tw, 4, 40]], SEED.black84 + 7));
  addCassette.pending();

  add('door', 'still', ...door, doorPanel(P, door[2], door[3], { over: cy - door[1], swirl: SEED.black84 + 3, frameScratch: 8, frame: 9, r: 4, frameStops: '<stop offset="0" stop-color="#34363a"/><stop offset="1" stop-color="#1c1d20"/>', frameTex: `url(#${P}t_anod)`, frameTexOp: .5, edgeHi: .3, tint: '#0c1110', tintOp: .2, pin: '#55585d' }), { door: true });
  if (d3) add('vfdBack', 'still', vx, vy, vw, vh, `<g transform="translate(${-vx} ${-vy})">${face2}</g>`);
  // display contents
  const dm = dotMask(P, vw, 22);
  const title = st.volShow ? `VOLUME  ${'▮'.repeat(Math.round((st.vol || 0) * 20))}${'▯'.repeat(20 - Math.round((st.vol || 0) * 20))}` : displayLine(st, st.title ? songLine(st, '  —  ') : st.off ? idle(st).join('  —  ') : 'NO TAPE');
  const vfdLine = (title) => (dotOK(title) ? dotText(P, L, 0, 16, title, 15.5) : `<defs>${dm.def}</defs><g mask="url(#${dm.id})"><text x="0" y="16" font-family="${FONT}" font-size="${fz(15.5)}" font-weight="700" letter-spacing=".6" fill="${rgba(tintW(L, .2), 1)}">${esc(title.toUpperCase())}</text></g><g filter="url(#${P}b1)" opacity=".5" mask="url(#${dm.id})"><text x="0" y="16" font-family="${FONT}" font-size="${fz(15.5)}" font-weight="700" letter-spacing=".6" fill="${rgba(L, 1)}">${esc(title.toUpperCase())}</text></g>`), vfdT = vfdLine(title), vfdW = (t) => (dotOK(t) ? dotW(t, 15.5) : textW(t, 15.5, 700) * 1.08);
  add('vfdTitle', 'part', vx + 8, vy + 22, vw - 16, 22, vfdT, { cut: standing(title, vfdW, vw - 30, vfdLine), clip: [0, 0, vw - 16, 22], label: true, marquee: { textW: dotOK(title) ? dotW(title, 15.5) : textW(title, 15.5, 700) * 1.08, viewW: vw - 16, step: dotOK(title) ? dotP(15.5) : 0 } });
  const legends = [['PLAY', !!st.playing], ['PAUSE', !st.playing && st.posS > 0], ['SHUFFLE', !!st.shuffle], ['SMART', st.shuffle === 2], ['REPEAT', !!st.repeat], ['ONE', st.repeat === 2]];
  let lx = 8, ls = '', glow = '';
  legends.forEach(([t, on]) => {
    const tt = `<text x="${lx}" y="9" font-family="${FONT}" font-size="${fz(7.6)}" font-weight="700" letter-spacing=".8" fill="${rgba(on ? tintW(L, .4) : L, on ? (COND === 'lived' ? r2(1 - (t.length % 3) * .06) : 1) : r2((COND === 'lived' && t === 'PLAY' ? .34 : .2) * Math.pow(Math.max(1, lumOf([94, 238, 208]) / lumOf(L)), 1.5)))}"${on ? '' : ' data-unlit="1"'}>${t}</text>`;
    ls += tt; if (on) glow += tt; lx += textW(t, 7.6, 700) + t.length * .8 + 12;
  });
  add('vfdLegends', 'part', vx, vy + 5, vw, 12, `<g filter="url(#${P}b2)" opacity=".5">${glow}</g><g filter="url(#${P}b1)" opacity=".6">${glow}</g>${ls}`, { label: true });
  const lv = st.levels || [-8, -9], pk = st.peaks || [lv[0] + 3, lv[1] + 3];
  add('bars', 'part', bx0, vy + 52.6, bw, 17, b84Bars(P, lv, pk, L), { bars: L });
  add('vfdTime', 'part', vx + 230, vy + 50, 70, 30, segTime(P, L, 2, 3, st.counterLeft ? (st.durS || 0) - (st.posS || 0) : st.posS || 0, segN(st) > 4 ? 19 : 22, segN(st)), { label: true });
  { const pw = vw - 16; add('vfdSeek', 'part', vx + 8, vy + vh - 9, pw, 6, dotLine(P, 'vfd', L, pw, st.prog, dotP(15.5), L, rgba(tintW(L, .15), 1)), { label: true }); }
  add('hitSeek', 'hit', vx + 4, vy + vh - 14, vw - 8, 14, '', { act: 'seek', seek: { x0: vx + 8, w: vw - 16 } });
  add('vfdGlass', 'still', vx, vy, vw, vh, vfdMesh(P, vw, vh) + solid(() => glassOver(P, vw, vh, 3)));
  TK.forEach(([n, w], i) => {
    const on = (n === 'play' && st.playing) || (n === 'pause' && !st.playing && st.posS > 0);
    add('led_' + n, 'part', kxs[i] + w / 2 - 3.5, keysY - 6, 7, 2.4, softLed(P, L, on));
    add('key_' + n, 'part', kxs[i], keysY, w, 20, softKey(P, m, L, w, 20, n, st.locked && st.locked.includes(n) ? 'locked' : on ? 'down' : 'up', false), { act: 'key:' + n });
  });
  [['−', 0], ['+', 1]].forEach(([t, i]) => {
    add('vol' + i, 'part', vk[0] + i * 27, keysY, 24, 20, softKey(P, m, L, 24, 20, i ? 'plus' : 'minus', 'up', false), { act: i ? 'vol:+' : 'vol:-' });
  });
  add('key_eject', 'part', 20, fnY, 64, 14, softKey(P, m, L, 64, 14, 'eject', 'up', false), { act: 'key:eject' });
  FK.forEach(([t, act, on], i) => {
    const w = r2((vw - 20) / 5), x = r2(vx + i * (w + 5));
    if (act !== 'info') add('fled' + i, 'part', r2(x + w / 2 - 3.5), fnY - 4.9, 7, 2.4, softLed(P, L, on));      // each lamp above the middle of its own key; DISPLAY has nothing to say and has none
    add('fkey' + i, 'part', x, fnY, w, 14, solid(() => `<rect x="0" y="0" width="${w}" height="14" rx="2" fill="#1b1c1f"/><rect x=".4" y=".3" width="${w - .8}" height=".6" fill="#fff" opacity=".18"/><rect x="0" y="12.8" width="${w}" height="1.2" rx=".6" fill="#000" opacity=".5"/>`) + `<text x="${r2(w / 2)}" y="10" font-family="${FONT}" font-size="${fz(7.6)}" font-weight="600" letter-spacing=".5" text-anchor="middle" fill="#d6d9dd">${t}</text>`, { act });
  });
  formButtons(add, P, m, L, [W - 18 - FB_W, 14], Object.assign({}, st, { form: 'M', model: 'black84' }));
  return recolor({ form: 'M', model: 'black84', w: W, h: H, layers: studio('black84', layers, st), mat: m, light: L, prefix: P, px, radius: br(RADIUS.black84) }, CWY.map);
}

/* ================================================================== TECHNIX: the DAT deck (1989)
   A digital audio tape deck: a small DAT cassette behind a motorised flap, one wide fluorescent display that says what
   the deck is doing (sampling rate, ID markers, the time, the song), soft keys, and a big output-level knob. */
// the DAT cassette, drawn in millimetres: 73 x 54, two small reels seen through a window, the hinged lid at the front
const DAT = { W: 73, H: 54, hubL: [21.2, 25.2], hubR: [51.8, 25.2], DK: .56, win: [12.4, 19.2, 48.2, 13.6], lab: [4.6, 2.4, 63.8, 14.8], lid: 44.2 };
const DATD = {
  // Titanium: a black metal-particle tape, a brushed-silver label printed in black, a fine blue line
  kisa: { name: 'Kisaragi DA-120', brand: 'KISARAGI', type: 'DA-120', year: 1989, tape: 'metal', hub: 'black', shell: [24, 24, 26], op: 1,
    label: '#c4c8cc', labelHi: '#e6e9ec', ink: '#1d1f22', ink2: '#3a3d42', accent: '#2a5fa8', text: { font: F_BARC, w1: 600, w2: 500 } },
  // Champagne: a smoked, see-through shell, a gold foil label
  novex: { name: 'Novex PRO 90', brand: 'NOVEX', type: 'PRO 90', year: 1991, tape: 'metal', hub: 'clear', shell: [46, 44, 42], op: .78, clear: true,
    label: '#c9a961', labelHi: '#ecd9a6', ink: '#241d12', ink2: '#33291b', accent: '#2a2216', text: { font: F_ARCH, w1: 600, w2: 500 } },
  // Bronze: a dark brown shell, a cream paper label with a typed title, a red maker's band
  ansei: { name: 'Ansei R-124', brand: 'ANSEI', type: 'R-124', year: 1988, tape: 'metal', hub: 'white', shell: [40, 30, 25], op: 1,
    label: '#e9dfc8', labelHi: '#f6f0e2', ink: '#33261a', ink2: '#3c2c1e', accent: '#a8322a', text: { font: F_TYPE, w1: 400, w2: 400 }, paper: true },
  // a clear blue shell, a white label, a red maker's band
  hoshi: { name: 'Hoshi DT-60', brand: 'HOSHI', type: 'DT-60', year: 1990, tape: 'metal', hub: 'white', shell: [54, 92, 136], op: .74, clear: true,
    label: '#eeeeea', labelHi: '#ffffff', ink: '#1b2a3c', ink2: '#2c3e54', accent: '#c8352a', bandInk: '#fbf3ec', text: { font: F_BARC, w1: 600, w2: 500 } },
  // a white shell, a black label printed in gold
  meri: { name: 'Meridian DM-120', brand: 'MERIDIAN', type: 'DM-120', year: 1992, tape: 'metal', hub: 'black', shell: [218, 216, 210], op: 1,
    label: '#1d1d20', labelHi: '#38383d', ink: '#e6d6b0', ink2: '#cbb98f', accent: '#b8984f', bandInk: '#18150e', text: { font: F_ARCH, w1: 600, w2: 500 } },
};
for (const k in DATD) DATD[k].key = k;
const DAT_FOR = { dat: ['kisa', 'novex', 'ansei', 'meri'] };
const DAT_LIST = Object.keys(DATD);
let DAT_ID = 'kisa';
const datOf = (st) => DATD[st && st.cas] || DATD[DAT_ID] || DATD.kisa;
const DAT_TS = 5.2;          // the label's lines, in millimetres (9 units at the deck's scale, as on the compact cassettes)
// what the window shows behind the reels: the dark inside of the shell, or a clear shell's guides and tape path
function datUnder(d) {
  if (FLAT) return '';
  const W = DAT.W, H = DAT.H, t = TAPE[d.tape];
  let s = `<rect x="0" y="0" width="${W}" height="${H}" rx="2.4" fill="${rgb(darken(d.shell, .55))}"/>`;
  return s;
}
/* A DAT is driven from below: seen from above, as here, its reels are closed. A cap with a raised boss (a spring in the
   shell presses on it), three shallow recesses and the clamp that holds the tape's end; drawn at the compact reel's scale */
function datHub(d) {
  const R = CAS.hubR0, h = HUB[(d && d.hub) || 'white'], dark = d.hub === 'black', at = (a, r) => `${r2(R + Math.sin(a) * r)} ${r2(R - Math.cos(a) * r)}`;
  let s = `<circle cx="${R}" cy="${R}" r="${R}" fill="${h.f}"/><circle cx="${R}" cy="${R}" r="${r2(R - .2)}" fill="none" stroke="${h.ring}" stroke-width=".4"/>`;
  s += [.95, 3.04, 5.13].map((a) => `<path d="M${at(a - .62, 8.4)} A8.4 8.4 0 0 1 ${at(a + .62, 8.4)} L${at(a + .5, 5.4)} A5.4 5.4 0 0 0 ${at(a - .5, 5.4)}Z" fill="#000" fill-opacity="${dark ? .38 : .13}" stroke="${h.seam}" stroke-width=".3" stroke-opacity=".7" stroke-linejoin="round"/>`).join('');
  s += `<path d="M${at(-.24, 10.4)} L${at(-.2, 8.6)} L${at(.2, 8.6)} L${at(.24, 10.4)}" fill="none" stroke="${h.seam}" stroke-width=".35" opacity=".8"/>`;
  return s + `<circle cx="${R}" cy="${R}" r="3.9" fill="${h.f}"/><circle cx="${R}" cy="${R}" r="3.9" fill="none" stroke="${h.seam}" stroke-width=".4"/><circle cx="${R}" cy="${R}" r="1.7" fill="#000" opacity="${dark ? .4 : .16}"/><circle cx="${R}" cy="${R}" r=".7" fill="${h.f}"/>`;
}
// the corner guides the tape leaves the shell over
const DAT_ROLL = [[4.4, 52, 1.1], [DAT.W - 4.4, 52, 1.1]];
/* the lid over the tape, hinged behind the front edge. In the deck it stands open, so from above only its narrow top is
   seen, standing up behind the mouth (the runtime folds it down as the tape is brought out) */
const LID_OPEN = .36, LID_H = DAT.H - DAT.lid - .3;
function datLid(d) {
  if (FLAT) return '';
  const W = DAT.W, light = lumOf(d.shell) > 150, h = LID_H;
  let s = `<rect x=".3" y="0" width="${W - .6}" height="${r2(h)}" rx="1.6" fill="${rgb(tintW(darken(d.shell, .06), .05))}"/>
  <path d="M1.6 .25 H${W - 1.6}" stroke="#fff" stroke-opacity="${light ? .8 : .28}" stroke-width=".45"/><path d="M1.6 ${r2(h - .3)} H${W - 1.6}" stroke="#000" stroke-opacity=".45" stroke-width=".5"/>`;
  for (let i = 0; i < 11; i++) { const x = 20 + i * 3.3; s += `<rect x="${r2(x)}" y="2.9" width=".5" height="3.8" rx=".25" fill="#000" opacity=".3"/><rect x="${r2(x + .5)}" y="2.9" width=".3" height="3.8" fill="#fff" opacity="${light ? .4 : .1}"/>`; }
  return s;
}
// the shell over the reels: label, window, the lid along the front, the maker's print
function datOver(P, L, st, k) {
  const d = datOf(st), W = DAT.W, H = DAT.H, id = U(P), [wx, wy, ww, wh] = DAT.win, [lx, ly, lw, lh] = DAT.lab, light = lumOf(d.shell) > 150;
  const shellP = rrect(0, 0, W, H, 2.4), winP = rrect(wx, wy, ww, wh, 2.2);
  let s = `<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${rgb(tintW(d.shell, .14))}"/><stop offset=".55" stop-color="${rgb(d.shell)}"/><stop offset="1" stop-color="${rgb(darken(d.shell, .2))}"/></linearGradient>`;
  if (d.op < 1) s += `<path d="${shellP}" fill="url(#${id}s)" opacity="${d.op}"/><path d="${winP}" fill="#fff" opacity=".05"/>`;
  else s += `<path d="${shellP}${winP}" fill="url(#${id}s)" fill-rule="evenodd"/>`;
  s += `<path d="${shellP}" fill="none" stroke="#fff" stroke-opacity="${light ? .5 : .16}" stroke-width=".35"/>`;
  // the window's moulded rim, and its index ticks
  s += `<path d="${winP}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width=".45"/><path d="${rrect(wx - .7, wy - .7, ww + 1.4, wh + 1.4, 2.8)}" fill="none" stroke="#fff" stroke-opacity="${d.op < 1 ? .16 : .1}" stroke-width=".3"/>`;
  // the mouth under the lid, open to the deck below: the shell's two side walls, the corner guides, the dark between them
  const ly0 = DAT.lid, wall = 2.3;
  s += `<rect x="${wall}" y="${ly0}" width="${r2(W - 2 * wall)}" height="${r2(H - ly0 + .2)}" fill="#08090a"/><rect x="${wall}" y="${ly0}" width="${r2(W - 2 * wall)}" height="3.4" fill="url(#${id}m)"/><linearGradient id="${id}m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
  <path d="M${wall} ${ly0 + .4} V${H - .4} M${W - wall} ${ly0 + .4} V${H - .4}" stroke="#fff" stroke-opacity="${light ? .5 : .16}" stroke-width=".3"/>`;
  s += DAT_ROLL.map(([x, y, q]) => `<circle cx="${x}" cy="${y}" r="${r2(q + .5)}" fill="#000" opacity=".5"/><circle cx="${x}" cy="${y}" r="${q}" fill="#c9c6be"/><circle cx="${x}" cy="${y}" r=".35" fill="#55585c"/>`).join('');
  s += `<clipPath id="${id}w"><path d="${winP}"/></clipPath><g${d.op < 1 ? '' : ` clip-path="url(#${id}w)"`}>${hubLight(d, id, [DAT.hubL, DAT.hubR], DAT.DK, false)}</g>`;
  // the label: printed paper or foil in its recess
  const g = id + 'l'; if (FLAT) s = '';      // 3D mode: the shell is a picture, only its print is drawn
  s += `<linearGradient id="${g}" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="${d.labelHi}"/><stop offset=".45" stop-color="${d.label}"/><stop offset="1" stop-color="${rgb(darken(hexRgb(d.label), .12))}"/></linearGradient>
  ${FLAT ? '' : `<rect x="${lx - .5}" y="${ly - .5}" width="${lw + 1}" height="${lh + 1}" rx="1.3" fill="#000" opacity=".35"/>`}
  <rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="1" fill="url(#${g})"/>`;
  if (!d.paper && !FLAT) s += `<rect x="${lx}" y="${ly}" width="${lw}" height="${r2(lh * .45)}" rx="1" fill="#fff" opacity=".12"/>`;
  // the maker's band at the label's right: brand, type, and the format written out
  const bx = lx + lw - 15.4;
  s += `<rect x="${r2(bx)}" y="${ly}" width="${r2(lx + lw - bx)}" height="${lh}" fill="${d.accent}" opacity="${d.paper ? .92 : .9}"/>`;
  s += '<g data-deco="1">' + ptxt(bx + 1.6, ly + 4.6, d.brand, d.brand.length > 7 ? 2.15 : 2.5, F_ARCH, 700, d.bandInk || (d.paper ? '#f6f0e2' : d.label === '#c9a961' ? '#ecd9a6' : '#e8ecf0'), ' letter-spacing=".12"');
  s += ptxt(bx + 1.6, ly + 8.2, d.type, 2.6, F_BARC, 600, d.bandInk || (d.paper ? '#f6f0e2' : d.label === '#c9a961' ? '#ecd9a6' : '#e8ecf0'));
  s += ptxt(bx + 1.6, ly + 11.5, 'DIGITAL AUDIO', 2.15, F_BARC, 600, d.bandInk || (d.paper ? '#f0e4cc' : d.label === '#c9a961' ? '#e2cd94' : '#c8d2de')) + '</g>';
  // a writing rule under the title lines
  s += `<line x1="${lx + 2}" y1="${r2(ly + lh - 1.2)}" x2="${r2(bx - 2)}" y2="${r2(ly + lh - 1.2)}" stroke="${d.ink2}" stroke-opacity=".3" stroke-width=".2"/>`;
  // "A" and the arrow that says which way it loads, moulded into the shell
  if (!FLAT) s += `<path d="M${W / 2 - 2.4} ${r2(wy + wh + 3.4)} l2.4 2.4 l2.4 -2.4" fill="none" stroke="#fff" stroke-opacity="${light ? .5 : .16}" stroke-width=".4"/>`;
  // a little gloss on the plastic
  if (!FLAT) s += `<path d="M2.4 0 H${W * .58} L${W * .36} ${ly0} H0 V2.4Z" fill="#fff" opacity="${d.op < 1 ? .06 : .05}"/>`;
  if (COND === 'lived') s += datWear(d, id);
  // too small to read: the song is printed on the label (the deck's display shows it in full)
  if (k < 1.6 && st.title) s += `<g data-deco="1">${ptxt(lx + 2, ly + 4.4, fitCut(st.title, 3.4, 600, bx - lx - 4, d.text.font), 3.4, d.text.font, d.text.w1, d.ink)}</g>`;
  return s;
}
/* lived-in, by what each tape is made of: the paper label yellows, the gold foil rubs through at its edges, the smoked
   shell takes fine scratches and dust in the window; every shell's corners scuff where it was dropped and carried */
function datWear(d, id) {
  const R = rnd(d.year * 5 + d.name.length), W = DAT.W, H = DAT.H, [lx, ly, lw, lh] = DAT.lab, light = lumOf(d.shell) > 150;
  let s = `<filter id="${id}wb" x="-.3" y="-.3" width="1.6" height="1.6"><feGaussianBlur stdDeviation=".26"/></filter>`;
  if (d.paper) s += `<rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="1" fill="#b8902e" opacity=".12" style="mix-blend-mode:multiply"/><rect x="${lx}" y="${ly}" width="${lw}" height="2.4" rx="1" fill="#a07820" opacity=".09" style="mix-blend-mode:multiply"/>`;
  if (d.label === '#c9a961') { const sh = rgb(darken(d.shell, .2)); s += losses(R, [lx + 2, ly, lw - 4, 1], 3, sh) + losses(R, [lx + 6, ly + lh, lw - 12, -1], 3, sh, .7); }
  if (FLAT) return s;
  if (d.clear || d.op < 1) {
    s += slides(R, W, DAT.lid, 6, .8);
    const [wx, wy, ww, wh] = DAT.win; s += dust('dw', [[wx + 2, wy + wh - 3.4, ww - 4, 3, 36]], d.year + 5, '#fff', .8);
  }
  s += rubs(R, W, H, 2, light, id + 'wb');
  return s;
}
/* the DAT cassette's layers: the same names as the compact cassette's, so the deck turns its reels and tilts it out */
function addDat(add0, P, L, st, x, y, k, light) {
  const d = datOf(st), cw = DAT.W * k, ch = DAT.H * k, later = [], kk = k * DAT.DK;
  const add = (...a) => later.push(a);
  addDat.pending = () => { later.forEach((a) => add0(...a)); later.length = 0; };
  const out = `<g transform="translate(${x} ${y}) scale(${k})">${datUnder(d)}</g>`;
  const [rl, rr] = packRadii(st.prog || 0);
  [['reelL', DAT.hubL, rl, st.rotL || 0], ['reelR', DAT.hubR, rr, st.rotR || 40]].forEach(([n, h, rad, rot]) => {
    const R = CAS.packMax * kk;
    add(n + 'Pack', 'part', x + h[0] * k - R, y + h[1] * k - R, 2 * R, 2 * R, `<g transform="scale(${r2(kk * 1e4) / 1e4})">${reelPack(P, d, n === 'reelR' ? 1 : 0)}</g>`, { origin: [R, R], scale: rad / CAS.packMax });
    const hr = CAS.hubR0 * kk;
    add(n + 'Hub', 'part', x + h[0] * k - hr, y + h[1] * k - hr, 2 * hr, 2 * hr, `<g transform="scale(${r2(kk * 1e4) / 1e4})">${datHub(d)}</g>`, { origin: [hr, hr], rotate: rot });
  });
  if (d.clear) add('tapeRun', 'part', x, y, cw, ch, `<g transform="scale(${k})">${tapeLine(tapeRuns([DAT.hubL, DAT.hubR], packRadii(Math.round((st.prog || 0) * 200) / 200).map((r) => r * DAT.DK), DAT_ROLL), TAPE[d.tape], .5)}</g>`);
  add('cassette', 'label', x, y, cw, ch, `<g transform="scale(${k})">${datOver(P, L, st, k)}</g>`);
  add('datLid', 'part', x, y + DAT.lid * k, cw, LID_H * k, `<g transform="scale(${k})">${datLid(d)}</g>`, { k, origin: [cw / 2, 0], scaleY: LID_OPEN, svgStill: `<g transform="scale(${k} ${r2(k * LID_OPEN)}) translate(0 -1)">${datLid(d)}</g>` });
  if (k >= 1.6) {
    const [lx, ly, lw] = DAT.lab, ts = DAT_TS, maxW = lw - 15.4 - 4.4;
    const faded = (col) => (COND === 'lived' && d.text.font === F_TYPE ? rgb(mix(hexRgb(col), [128, 120, 110], .22)) : col);
    [['casTitle', st.title || 'No tape', d.text.w1, faded(d.ink), 0], ['casArtist', st.artist || '', d.text.w2, faded(d.ink2), 1]].forEach(([name, t, wt, col, row]) => {
      if (!t) return;
      const inset = r2(ts * .3), rtl = ARABIC.test(t), w = (maxW + 2 * inset) * k, h = ts * 1.42 * k, y0 = y + (ly + .5 - .2 + row * ts * 1.2) * k;
      const line = (t) => `<g transform="scale(${k})"><text x="${rtl ? r2(maxW + inset) : inset}" y="${r2(.2 + ts * .82)}" font-family="${d.text.font}" font-size="${ts}" font-weight="${wt}" fill="${col}"${rtl ? ' direction="rtl"' : ''}>${esc(t)}</text></g>`;
      add(name, 'part', x + (lx + 2 - inset) * k, y0, w, h, line(t),
        { cut: standing(t, (v) => textW(v, ts, wt, d.text.font), maxW, line), clip: [0, 0, w, h], label: true, marquee: { textW: (textW(t, ts, wt, d.text.font) + 2 * inset) * k, viewW: w, rtl } });
    });
  }
  if (light) add('casLight', 'still', x, y, cw, ch, `<radialGradient id="${P}cl" cx=".5" cy="-.1" r=".9"><stop offset="0" stop-color="${rgba(light, .26)}"/><stop offset="1" stop-color="${rgba(light, 0)}"/></radialGradient><rect width="${cw}" height="${ch}" rx="${2.4 * k}" fill="url(#${P}cl)"/>`);
  return out;
}

const DTR = { w: 560, h: 250 };
/* TECHNIX DTR-90, the glass machine. One sheet of black glass, dead until lit: behind it on the left the tape transport
   itself under its own lamp (the DAT cassette, the chrome head drum, the guide posts that pull the tape out and wrap it
   round the drum), on the right the display that rises out of the dark. A brushed metal strip below carries the keys */
const DG = { win: [14, 14, 206, 140], cx: 117, casK: 1.2, casY: 20, drum: [117, 118, 18], disp: [267, 38, 279, 134], glassH: 179, keyY: 190, keyH: 18, rowY: DG_ROW, rowH: 13, knob: [527.5, 207, 34], jack: [461, 199], wk: [274, DG_ROW],
  keys: [['power', 16, 28, 'POWER'], ['eject', 49, 28, 'EJECT'], ['rew', 90, 33, 'REW'], ['ff', 128, 33, 'FF'], ['stop', 166, 33, 'STOP'], ['play', 204, 45, 'PLAY'], ['pause', 254, 33, 'PAUSE'], ['heart', 292, 30, 'LIKE']] };
/* The transport is worked out at 1.2 units to a millimetre and then stands in the deck BAY[0] times as large, at BAY[1], BAY[2]
   (1.4 to a millimetre: the cassette beside keys of 13 mm and a clock of 17 mm, as on a real deck). DG.win, DG.drum, the posts
   and everything datMech draws are in the transport's own units; toBay gives the place in the deck */
const BAY = [1.17, -4.38, -6.38], toBay = ([x, y]) => [BAY[1] + x * BAY[0], BAY[2] + y * BAY[0]], bayRect = ([x, y, w, h]) => [...toBay([x, y]), w * BAY[0], h * BAY[0]], inBay = (svg) => `<g transform="scale(${BAY[0]})">${svg}</g>`;
const BAY_PART = /^(datMech|drum(Blur|Heads|Gloss)|loadLed|door|cas(sette|Title|Artist|Light|Back)|datLid|reel[LR](Hub|Pack)|tapeRun|motor|gears|post\d|roller)$/;
function bayLayers(layers) {      // the transport's layers, laid into the deck at its scale
  const s = BAY[0]; for (const l of layers) {
    if (!BAY_PART.test(l.name)) continue; const at = l.at; if (at) { l.x *= s; l.y *= s; l.at = toBay(at); } else [l.x, l.y] = toBay([l.x, l.y]);
    l.w *= s; l.h *= s; if (l.origin) l.origin = l.origin.map((v) => v * s); if (l.shiftX) l.shiftX *= s; if (l.shiftY) l.shiftY *= s; if (l.k) l.k *= s; if (l.clip) l.clip = l.clip.map((v) => v * s); if (l.marquee) l.marquee = Object.assign({}, l.marquee, { textW: l.marquee.textW * s, viewW: l.marquee.viewW * s });
    if (l.d3) { l.d3 = Object.assign({}, l.d3); if (l.d3.art) l.d3.art = inBay(l.d3.art); if (l.d3.r) l.d3.r *= s; if (l.d3.kind === 'dcas') l.d3.at = toBay([DG.cx - DAT.W / 2 * DG.casK, DG.casY]); } else if (l.svg) l.svg = inBay(l.svg); if (l.svgStill) l.svgStill = inBay(l.svgStill);
  } return layers; }
// the guide posts: each rises in the cassette's mouth behind the tape and runs in a curved slot to its place beside the
// drum (a quadratic curve), ending where the tape wraps exactly 90 degrees of the drum, as on every DAT deck
const DG_POST = [[[93, 80], [80, 97], [90.3, 119.7]], [[141, 80], [158, 94], [143.7, 119.7]]];
const DG_CAP = [159.5, 102];      // the capstan, outside the loop the posts pull, so the tape never has to pass it
const qb = (P, t) => { const u = 1 - t; return [u * u * P[0][0] + 2 * u * t * P[1][0] + t * t * P[2][0], u * u * P[0][1] + 2 * u * t * P[1][1] + t * t * P[2][1]]; };
const vsub = (a, b) => [a[0] - b[0], a[1] - b[1]], vlen = (a) => Math.hypot(a[0], a[1]), vnorm = (a) => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l]; };
// The tape, as what it is: a band pulled taut round every part it touches. Seen from above, from the supply reel: down
// past the lid, round the outer side of the cassette's corner guide, round the left post, over the drum, round the right
// post, past the capstan (against which the pinch roller presses it from within the loop), round the other corner guide and up onto the
// take-up reel. side -1: the part lies to the right of the running tape, +1: to its left; r: where the tape's middle runs
const DG_X = DG.cx - DAT.W / 2 * DG.casK, dgAt = ([x, y]) => [DG_X + x * DG.casK, DG.casY + y * DG.casK], DG_GUIDE = DAT_ROLL.map(dgAt), DG_HUB = [dgAt(DAT.hubL), dgAt(DAT.hubR)];
const DG_LIDY = 76.2, RG = 1.75, RP = 3.3, RD = DG.drum[2] + .9, DG_MAXR = CAS.packMax * DAT.DK * DG.casK;
// the straight run between two round parts: the line that just touches both, each on its own side
function taut(a, b) {
  const d = vsub(b.c, a.c), D = vlen(d), u = [d[0] / D, d[1] / D], n = [-u[1], u[0]], ra = a.side * a.r, rb = b.side * b.r, k = Math.max(-1, Math.min(1, (rb - ra) / D)), h = Math.sqrt(1 - k * k);
  const m = [n[0] * h - u[0] * k, n[1] * h - u[1] * k];      // the line's normal; a part's centre lies side * r along it from the line
  return [[a.c[0] - m[0] * -ra, a.c[1] - m[1] * -ra], [b.c[0] - m[0] * -rb, b.c[1] - m[1] * -rb], m];
}
const off = (a, b, q) => { const [p, , m] = taut(a, b); return (q[0] - p[0]) * m[0] + (q[1] - p[1]) * m[1]; };      // how far q lies to the tape's right (-) or left (+) of a straight run
// the pinch roller waits behind the tape in the cassette's mouth, like the posts; it follows the right post out into the
// loop and stops short of the tape, then its arm presses the tape outward against the capstan (pin 0 to 1)
const DG_ARM = [[130, 77.4], [133, 90], [146.2, 102]], RR = 6.3;
function datPinch(t, pin) {
  const u = t * t * (3 - 2 * t) * (.35 + .65 * t), a = qb(DG_ARM, u), e = pin * pin * (3 - 2 * pin), on = [DG_CAP[0] - 2.6 - .3 - RR, DG_CAP[1]];
  return { roller: [a[0] + (on[0] - a[0]) * e, a[1] + (on[1] - a[1]) * e] };
}
// what the tape runs round at a threading position t (0: in the cassette, 1: wrapped round the drum) and a roller position
// pin; prog: how far the cassette has played, which sets the reels' size
function datRound(t, pin = 0, prog = 0) {
  const [r0, r1] = packRadii(prog).map((r) => r * DAT.DK * DG.casK), P = { c: DG_HUB[0], r: r0, side: 1, reel: 1 }, Q = { c: DG_HUB[1], r: r1, side: 1, reel: 1 };
  const g = DG_GUIDE.map((c) => ({ c, r: RG, side: 1, guide: 1 })), A = { c: qb(DG_POST[0], t), r: RP, side: 1 }, B = { c: qb(DG_POST[1], t), r: RP, side: 1 }, D = { c: DG.drum.slice(0, 2), r: RD, side: -1, drum: 1 };
  const out = [P, g[0]], past = (X) => X.c[1] + X.r > g[0].c[1] + RG;      // the posts start behind the tape in the cassette's mouth
  if (past(A) || past(B)) {
    out.push(A);
    if (off(A, B, D.c) < RD) out.push(D);
    out.push(B);
    if (t >= .999 && pin > 0) { const X = { c: datPinch(1, pin).roller, r: RR, side: 1, pinch: 1 }; if (off(B, g[1], X.c) > -RR) out.push(X); }
  }
  return [...out, g[1], Q];
}
// the runs and the bends of that path: [from, to] of each straight run, and between two runs the arc round a part
function datPath(t, pin, prog) { const o = datRound(t, pin, prog), runs = []; for (let i = 1; i < o.length; i++) { const [a, b] = taut(o[i - 1], o[i]); runs.push([a, b]); } return { o, runs }; }
const arcOf = (X, a, b) => { const A0 = Math.atan2(a[1] - X.c[1], a[0] - X.c[0]); let d = Math.atan2(b[1] - X.c[1], b[0] - X.c[0]) - A0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return [A0, d]; };
// the tape's length outside the cassette at threading position t (window units), for the reel that pays it out
const tapeOut = (t) => { const { o, runs } = datPath(t, 0, 0); let n = 0; for (let i = 1; i < runs.length - 1; i++) n += vlen(vsub(runs[i][1], runs[i][0])); for (let i = 2; i < o.length - 2; i++) n += o[i].r * Math.abs(arcOf(o[i], runs[i - 1][1], runs[i][0])[1]); return n; };
let TAPE0 = null;
const datTapeLen = (t) => tapeOut(t) - (TAPE0 == null ? TAPE0 = tapeOut(0) : TAPE0);
// The tape itself: metal-particle tape, nearly black with a cool sheen, a ribbon 3.8 mm wide standing on its edge. We look
// down on that edge and, from the side, a little onto its face: a run that crosses our view shows most of it, one that
// lies along it only the edge. Each run takes the light at its own angle, so it is never one even colour, like a cord
function datRibbon(t, pin, prog, d3) {
  const LY = d3 ? DG_LIDY : DG_LIDY - .5, { o, runs } = datPath(t, pin, prog), pts = [], put = (p, X, run) => pts.push([p[0], p[1], X || null, run]);
  let next = null;
  runs.forEach(([a, b], i) => {
    const X = o[i], Y = o[i + 1], n = runs.length - 1, cutY = (p, q) => { const k = (LY - p[1]) / ((q[1] - p[1]) || 1e-6); return [p[0] + (q[0] - p[0]) * k, LY]; };
    if (i === 0) a = cutY(a, b); if (i === n) b = cutY(b, a);      // what lies behind the lid is out of sight
    if (i) { const [a0, d] = arcOf(X, runs[i - 1][1], a), k = Math.max(1, Math.ceil(Math.abs(d) * Math.sqrt(X.r) / .5)); for (let j = 0; j <= k; j++) put([X.c[0] + X.r * Math.cos(a0 + d * j / k), X.c[1] + X.r * Math.sin(a0 + d * j / k)], X, j ? null : next); }
    else put(a, Y);
    const l = vlen(vsub(b, a)), v = vnorm(vsub(b, a)); const run = l > 8 || !i || i === n ? [a, b, i] : null; if (l > 14) { put([a[0] + v[0] * 5, a[1] + v[1] * 5], null, run); put([b[0] - v[0] * 5, b[1] - v[1] * 5], null, run); }
    if (i === n) put(b, X, run); else next = run;
  });
  // (against a round part the lower edge is hidden behind the part itself where it would lie further in)
  const S = [1.25, .28], DR = DG.drum, sh = (a) => { const o = a[2] ? vnorm([a[0] - a[2].c[0], a[1] - a[2].c[1]]) : null, k = a[2] && a[2].pinch ? .5 : o ? .42 + .58 * Math.max(0, Math.min(1, (o[0] * S[0] + o[1] * S[1]) / 1.28 + .35)) : 1; return [a[0] + S[0] * k, a[1] + S[1] * k]; }, L = vnorm([-.86, -.5]), q2 = (a) => `${r2(a[0])} ${r2(a[1])}`; let face = '', top = ''; const done = {};
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]; if (vlen(vsub(b, a)) < .02) continue; const v = vnorm(vsub(b, a)); let m = [-v[1], v[0]]; if (m[0] * S[0] + m[1] * S[1] > 0) m = [-m[0], -m[1]];      // the face turned to us
    const c = Math.max(0, m[0] * L[0] + m[1] * L[1]), hi = .10 + .52 * Math.pow(c, 5), run = b[3], col = (k) => `rgb(${mix([13, 14, 17], [178, 188, 200], k)})`;
    // a long run is not quite flat: the light slides along it, one sweep from part to part
    const g = `rb${run ? run[2] : ''}`, fill = run ? `url(#${g})` : col(hi), st = `fill="${fill}" stroke="${fill}" stroke-width=".3" stroke-linejoin="round"`;
    if (run && !done[run[2]]) { done[run[2]] = 1; const [p, q] = run; face += `<linearGradient id="${g}" gradientUnits="userSpaceOnUse" x1="${r2(p[0])}" y1="${r2(p[1])}" x2="${r2(q[0])}" y2="${r2(q[1])}"><stop offset="0" stop-color="${col(hi * (run[2] ? .6 : .2))}"/><stop offset=".4" stop-color="${col(hi * 1.15)}"/><stop offset="1" stop-color="${col(hi * (run[2] < runs.length - 1 ? .6 : .2))}"/></linearGradient>`; }
    face += `<path d="M${q2(a)}L${q2(b)}L${q2(sh(b))}L${q2(sh(a))}Z" ${st}/>`;
    top += `${i === 1 ? 'M' + q2(a) : ''}L${q2(b)}`;
  }
  // its shadow falls on the chassis, not on the drum, which stands as high as the tape
  const dr = DR[2] + .4;
  return `<clipPath id="rbc"><path clip-rule="evenodd" d="M0 0H240V180H0ZM${DR[0] - dr} ${DR[1]}a${dr} ${dr} 0 1 0 ${2 * dr} 0a${dr} ${dr} 0 1 0 ${-2 * dr} 0Z"/></clipPath><g clip-path="url(#rbc)"><path d="${top}" transform="translate(2.1 2.6)" fill="none" stroke="#000" stroke-width="2.6" stroke-opacity=".16" stroke-linejoin="round"/><path d="${top}" transform="translate(1.7 2)" fill="none" stroke="#000" stroke-width="1.5" stroke-opacity=".26" stroke-linejoin="round"/></g>`
    + `<path d="${top}" transform="translate(.5 .1)" fill="none" stroke="#08090b" stroke-width="1.3" stroke-linejoin="round"/>${face}<path d="${top}" fill="none" stroke="#8d96a1" stroke-width=".34" stroke-linejoin="round"/>`;
}
// the same tape seen through the cassette's window, where it leaves a small reel for the corner guide
function datInside(prog) {
  const { runs } = datPath(0, 0, prog), [x, y, w, h] = DAT.win, X0 = DG_X + x * DG.casK, Y0 = DG.casY + y * DG.casK;
  return `<clipPath id="rbw"><rect x="${r2(X0 + .6)}" y="${r2(Y0 + .6)}" width="${r2(w * DG.casK - 1.2)}" height="${r2(h * DG.casK - 1.2)}" rx="2"/></clipPath><g clip-path="url(#rbw)">${[runs[0], runs[runs.length - 1]].map(([a, b]) => { const d = `M${r2(a[0])} ${r2(a[1])}L${r2(b[0])} ${r2(b[1])}`; return `<path d="${d}" stroke="#08090b" stroke-width="1.3"/><path d="${d}" stroke="#5d646d" stroke-width=".34"/>`; }).join('')}</g>`;
}
/* the tape in the open mouth of a portable's cassette, where the window ends just below it (millimetres of the cassette; t: 0 as it lies in the
   cassette, one straight run from corner guide to corner guide, 1: drawn out by the posts to a drum that is out of sight, only two runs of it left to see) */
function datMouth(t, d3) {
  const [a, b] = DAT_ROLL, r = a[2] + .15, u = 24 * t, px = 6.2 * t, y0 = 47.4, pts = [[a[0] - r, y0], [a[0] - r, a[1]], [a[0] - r * .7, a[1] + r * .7], [a[0] + r * (.4 - .5 * t), a[1] + r], ...(t > .01 ? [[a[0] + px, a[1] + r + u], [b[0] - px, b[1] + r + u]] : []), [b[0] - r * (.4 - .5 * t), b[1] + r], [b[0] + r * .7, b[1] + r * .7], [b[0] + r, b[1]], [b[0] + r, y0]];
  const p = pts.map((q, i) => `${i ? 'L' : 'M'}${r2(q[0])} ${r2(q[1])}`).join(''), k = d3 ? .74 : 1, c = (v) => `rgb(${v.map((x) => Math.round(x * k))})`, l = (dx, dy, w, col, o = 1) => `<path d="${p}" transform="translate(${dx} ${dy})" fill="none" stroke="${col}" stroke-width="${w}" stroke-opacity="${o}" stroke-linejoin="round"/>`;
  return l(1, 1.3, 1.1, '#000', .4) + l(.36, .12, .95, '#08090b') + l(.3, .1, .66, c([84, 90, 98])) + l(0, 0, .26, c([150, 158, 168]));
}
// what moves in the transport: the tape, the two guide posts and the pinch roller (pin: 0 off, 1 pressing the tape on
// the capstan), drawn in the window's own frame
function datMech(t, pin = 0, prog = 0, d3 = FLAT) {      // (the runtime draws it too, and says itself whether it is in 3D)
  const [wx, wy] = DG.win, A = qb(DG_POST[0], t), B = qb(DG_POST[1], t), pr = datPinch(t, t >= .999 ? pin : 0).roller;
  let s = `<g transform="translate(${-wx} ${-wy})">`;
  s += datRibbon(t > .002 ? t : 0, pin, prog, d3) + datInside(prog);
  if (d3) return s + '</g>';
  s += [A, B].map(([x, y]) => `<circle cx="${r2(x)}" cy="${r2(y + .8)}" r="4.2" fill="#000" opacity=".45"/><circle cx="${r2(x)}" cy="${r2(y)}" r="3.8" fill="#4d5359"/><circle cx="${r2(x)}" cy="${r2(y)}" r="3" fill="#7f868d"/><circle cx="${r2(x)}" cy="${r2(y)}" r="2" fill="#a3aab1"/><circle cx="${r2(x - .7)}" cy="${r2(y - .8)}" r=".75" fill="#fff" opacity=".7"/>`).join('');
 // at rest it stands in the mouth, half under the lid
  s += `<clipPath id="rbl"><rect x="0" y="75.6" width="300" height="200"/></clipPath><g clip-path="url(#rbl)"><circle cx="${r2(pr[0])}" cy="${r2(pr[1] + .8)}" r="6.4" fill="#000" opacity=".4"/><circle cx="${r2(pr[0])}" cy="${r2(pr[1])}" r="6" fill="#141414"/><circle cx="${r2(pr[0])}" cy="${r2(pr[1])}" r="5.2" fill="none" stroke="#2c2c2e" stroke-width=".8"/><circle cx="${r2(pr[0])}" cy="${r2(pr[1])}" r="2" fill="#6a6c70"/></g>`;
  return s + '</g>';
}
// the head drum's face as a lathe leaves it: satin aluminium with fine rings, the light on it drawn out in fans (they stand
// still while it turns), a step down to the disc the heads are screwed to, a dark hub with a bronze bearing
function turnedDrum(P, x, y, r) {
  const id = U(P), fan = (a, w, o, c, k) => { const p = (t) => `${r2(x + r * 1.3 * Math.cos(t))} ${r2(y + r * 1.3 * Math.sin(t))}`, t = a * Math.PI / 180, h = w * Math.PI / 360; return `<path d="M${x} ${y}L${p(t - h)}L${p(t + h)}Z" fill="${c}" opacity="${r2(o * k)}"/>`; };
  const fans = (k) => [[218, 58, .42, '#fff'], [38, 58, .34, '#fff'], [214, 24, .32, '#fff'], [34, 24, .26, '#fff'], [128, 56, .34, '#12161a'], [308, 56, .34, '#12161a']].map(([a, w, o, c]) => fan(a, w, o, c, k)).join('');
  let rings = ''; const R = rnd(907); for (let q = 7.4; q < r - .6; q += .62) rings += `<circle cx="${x}" cy="${y}" r="${r2(q)}" fill="none" stroke="${R() < .5 ? '#fff' : '#000'}" stroke-opacity="${r2(.03 + R() * .08)}" stroke-width=".4"/>`;
  return `<clipPath id="${id}k"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><clipPath id="${id}i"><circle cx="${x}" cy="${y}" r="12.4"/></clipPath><filter id="${id}f" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.5"/></filter>
  <circle cx="${x}" cy="${y}" r="${r}" fill="#858c93"/><g clip-path="url(#${id}k)"><g filter="url(#${id}f)">${fans(1)}</g></g>
  <circle cx="${x}" cy="${y}" r="12.4" fill="#5f666d"/><g clip-path="url(#${id}i)"><g filter="url(#${id}f)">${fans(.72)}</g></g>${rings}
  <circle cx="${x}" cy="${y}" r="12.4" fill="none" stroke="#000" stroke-opacity=".5" stroke-width=".7"/><circle cx="${x}" cy="${y + .5}" r="12.6" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width=".35"/>`;
}
// the head drum's spinning parts: two head chips and the lead's line; the runtime turns it
function datHeads(r) {
  // the screws that hold the disc go round with it
  const K = FLAT ? ['#4a5056', '#7b828a', '#0e1012'] : ['#5d646b', '#959ca3', '#1f2327'], sc = [.5, 2.6, 4.7].map((a) => { const u = r2(r + 9.6 * Math.cos(a)), v = r2(r + 9.6 * Math.sin(a)); return `<circle cx="${u}" cy="${v}" r="1.75" fill="#000" opacity=".45"/><circle cx="${u}" cy="${v}" r="1.45" fill="${K[0]}"/><circle cx="${u}" cy="${v}" r="1.15" fill="none" stroke="${K[1]}" stroke-width=".4"/><circle cx="${u}" cy="${v}" r=".6" fill="${K[2]}"/>`; }).join('');
  return sc + `<rect x="${r - 2.2}" y="1.4" width="4.4" height="3.6" rx=".8" fill="#17191c"/><rect x="${r - 2.2}" y="${2 * r - 5}" width="4.4" height="3.6" rx=".8" fill="#17191c"/>
  <rect x="${r - .9}" y="1.6" width="1.8" height="1" fill="#d8b46a" opacity=".8"/><rect x="${r - .9}" y="${2 * r - 2.6}" width="1.8" height="1" fill="#d8b46a" opacity=".8"/>
  ${FLAT ? `<path d="M${r} 6V${r - 7.4}M${r} ${r + 7.4}V${2 * r - 6}" stroke="#000" stroke-opacity=".22" stroke-width=".7"/>` : `<line x1="${r}" y1="6" x2="${r}" y2="${2 * r - 6}" stroke="#fff" stroke-opacity=".14" stroke-width=".8"/>`}`;
}
// spinning at speed, the heads are only a soft dark band where they pass
function datBlur(r) {
  const sc = `<circle cx="${r}" cy="${r}" r="9.6" fill="none" stroke="#14161a" stroke-width="2.9" opacity=".07"/><circle cx="${r}" cy="${r}" r="9.6" fill="none" stroke="#14161a" stroke-width="1.6" opacity=".07"/>`;
  if (FLAT) return sc + [[5.6, .055], [4.2, .06], [3, .07], [1.8, .07]].map(([w, o]) => `<circle cx="${r}" cy="${r}" r="${r - 3.2}" fill="none" stroke="#14161a" stroke-width="${w}" opacity="${o}"/>`).join('') + `<circle cx="${r}" cy="${r}" r="${r - 3.2}" fill="none" stroke="#d8b46a" stroke-width=".5" opacity=".14"/>`;
  return sc + `<circle cx="${r}" cy="${r}" r="${r - 3.2}" fill="none" stroke="#1a1d20" stroke-width="3.6" opacity=".34"/><circle cx="${r}" cy="${r}" r="${r - 3.2}" fill="none" stroke="#d8b46a" stroke-width=".5" opacity=".18"/>`;
}
// a band's height in segments (0-10), for a picture drawn without the runtime (renders, the showroom)
const SPEC_N = 20, SPEC_S = 10;
function specStill(lv) {
  const base = Math.max(-30, (lv[0] + lv[1]) / 2);
  return Array.from({ length: SPEC_N }, (_, i) => Math.max(0, Math.min(SPEC_S, Math.round((base + 30) / 33 * SPEC_S + 1.6 * Math.sin(i * 1.7) + (i < 5 ? 1.2 : 0) - i * .14))));
}
/* the display's colour, the owner's choice: each is a real phosphor of the time. L: the main light; hi: the spectrum's
   upper segments; pk: its top two and the tape's format words */
const SCREENS = {
  own: { name: 'Original' },      // each player's own light: Ice for Technix
  ice: { name: 'Ice', L: [190, 226, 255], hi: [242, 251, 255], pk: [255, 176, 84] },
  aqua: { name: 'Aqua', L: [94, 238, 208], hi: [214, 255, 244], pk: [255, 176, 84] },
  green: { name: 'Green', L: [132, 255, 128], hi: [226, 255, 196], pk: [255, 196, 84] },
  amber: { name: 'Amber', L: [255, 178, 84], hi: [255, 226, 170], pk: [255, 104, 64] },
  red: { name: 'Red', L: [255, 122, 100], hi: [255, 198, 178], pk: [255, 236, 210] },
};
const screenOf = (k) => (SCREENS[k] && SCREENS[k].L ? SCREENS[k] : SCREENS.ice);
const scrL = (k, def) => (SCREENS[k] && SCREENS[k].L) || def;      // a chosen display colour, or the player's own
const SPEC_C = (C, j) => (j >= 8 ? C.pk : j >= 6 ? C.hi : C.L);
function specSvg(P, C, w, h, hs) {
  const pw = w / SPEC_N, bw = pw - Math.min(3, pw * .3), sh = h / SPEC_S, g = sh - .8;
  let lit = '';
  hs.forEach((n, i) => { for (let j = 0; j < n; j++) { const c = SPEC_C(C, j); lit += `<rect x="${r2(i * pw + (pw - bw) / 2)}" y="${r2(h - (j + 1) * sh + .4)}" width="${r2(bw)}" height="${r2(g)}" fill="${rgba(c, 1)}"/>`; } });
  return `<g filter="url(#${P}b1)" opacity=".55">${lit}</g>${lit}`;
}
// a key in the metal strip: the strip's own brushed metal, a bevel, the symbol printed in the strip's ink
const FK_W = 58;
function stripKey(P, SM, L, w, h, icon, state, lit, worn = 0, off = 0) {      // off: how far a word is moved to the right, to make room for the key's lamp
  if (FLAT) return icon[0] === '#' ? `<text x="${r2(w / 2 + off)}" y="${r2(h / 2 + 2.7)}" font-family="${FONT}" font-size="${fz(7.6)}" font-weight="700" letter-spacing=".8" text-anchor="middle" data-fresh="1" fill="${SM.key.icon}">${icon.slice(1)}</text>`
    : icon === 'power' ? `<g transform="translate(${r2(w / 2 - softIc(h - 2.6) / 2)} ${r2(h / 2 - softIc(h - 2.6) / 2)}) scale(${r2(softIc(h - 2.6) / 24 * 1e2) / 1e2})"><path d="M12 3.5v8M7.2 6.4a7.6 7.6 0 1 0 9.6 0" data-fresh="1" stroke="${SM.key.icon}" stroke-width="2.6" stroke-linecap="round" fill="none"/></g>` : flatIcon(w / 2, h / 2, softIc(h - 2.6), icon, lit ? rgba(L, 1) : SM.key.icon, state);
  // a solid metal key standing out of the strip: its side shows below the cap (less of it when pressed), the cap has a
  // chamfered edge that catches the light, a shallow dish and an engraved symbol or word. Worn: rubbed bright where a
  // thumb lands, the engraving a little worn down.
  const down = state === 'down', locked = state === 'locked', t = down ? 1.2 : 0, g = U(P), capH = h - 2.6, k = SM.key, txt = icon[0] === '#';
  const ic = softIc(capH), io = (locked ? .3 : 1) * (txt ? 1 : 1 - worn * 1.6);      // printed words stay whole (only a symbol's engraving wears)
  const pos = `translate(${r2(w / 2 - ic / 2)} ${r2(capH / 2 - ic / 2)}) scale(${Math.round(ic / 24 * 1e4) / 1e4})`;
  const sym = txt ? `<filter id="${g}e" x="-5%" y="-20%" width="110%" height="150%"><feDropShadow dx="0" dy=".7" stdDeviation="0" flood-color="${k.iconHi}"/></filter><text x="${r2(w / 2 + off)}" y="${r2(capH / 2 + 2.7)}" font-family="${FONT}" font-size="${fz(7.6)}" font-weight="700" letter-spacing=".8" text-anchor="middle" fill="${k.icon}" opacity="${io}" filter="url(#${g}e)">${icon.slice(1)}</text>`
    : icon === 'power' ? `<g transform="${pos}" opacity="${io}"><path d="M12 3.5v8M7.2 6.4a7.6 7.6 0 1 0 9.6 0" stroke="${k.iconHi}" stroke-width="2.6" stroke-linecap="round" fill="none" transform="translate(0 .9)"/><path d="M12 3.5v8M7.2 6.4a7.6 7.6 0 1 0 9.6 0" stroke="${k.icon}" stroke-width="2.6" stroke-linecap="round" fill="none"/></g>`
    : `<g transform="${pos}" opacity="${io}"><path d="${ICON[icon]}" fill="${k.iconHi}" transform="translate(0 .9)"/><path d="${ICON[icon]}" fill="${lit ? rgba(L, 1) : k.icon}"/></g>`;
  const rub = worn ? (() => { const r = U(P); return `<radialGradient id="${r}" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#fff" stop-opacity="${worn}"/><stop offset=".6" stop-color="#fff" stop-opacity="${r2(worn * .4)}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><ellipse cx="${r2(w / 2)}" cy="${r2(capH * .55)}" rx="${r2(w * .36)}" ry="${r2(capH * .4)}" fill="url(#${r})"/>`; })() : '';
  return `<rect x=".3" y="1.6" width="${w - .6}" height="${h - .8}" rx="2.4" fill="#000" opacity="${down ? .3 : .5}" filter="url(#${P}b1)"/>
  <rect x="0" y="${r2(1 + t)}" width="${w}" height="${r2(h - 1 - t)}" rx="2.4" fill="url(#${P}t_${k.tex})"/><rect x="0" y="${r2(1 + t)}" width="${w}" height="${r2(h - 1 - t)}" rx="2.4" fill="#000" opacity=".5"/>
  <rect x=".4" y="${r2(h - 1.1)}" width="${w - .8}" height=".7" rx=".35" fill="#fff" opacity=".1"/>
  <g transform="translate(0 ${t})">
  <linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${down ? .05 : .2}"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${down ? .24 : .12}"/></linearGradient>
  <radialGradient id="${g}d" cx=".5" cy=".3" r=".7"><stop offset="0" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <rect x="0" y="0" width="${w}" height="${capH}" rx="2.2" fill="url(#${P}t_${k.tex})"/>
  <rect x="0" y="0" width="${w}" height="${capH}" rx="2.2" fill="url(#${g})"/>
  <rect x="1.6" y="1.4" width="${w - 3.2}" height="${r2(capH - 2.8)}" rx="1.4" fill="url(#${g}d)"/>${rub}
  <rect x=".5" y=".5" width="${w - 1}" height="${r2(capH - 1)}" rx="1.8" fill="none" stroke="#fff" stroke-opacity="${down ? .06 : .14}" stroke-width=".6"/>
  <rect x=".6" y=".3" width="${w - 1.2}" height=".6" rx=".3" fill="#fff" opacity="${down ? .14 : .55}"/>
  <rect x=".2" y="${r2(capH - .8)}" width="${w - .4}" height=".8" rx=".4" fill="#000" opacity=".35"/>${sym}</g>`;
}
// a lamp behind the glass, above its key
/* a small lamp of its own on the panel (Ozaki: a lens like those in its push buttons, Lohr: a plain orange dot): it says what a
   printed symbol cannot, that this is running or that this song is liked. Its box is 8 x 8, the lens in the middle */
function dotLamp(P, c, on, lohr) {
  if (FLAT) return '';
  const g = U(P), r = lohr ? 1.7 : 1.9;
  return (on ? `<circle cx="4" cy="4" r="3.4" fill="${rgba(c, .45)}" filter="url(#${P}b1)"/>` : '') + (lohr ? '' : `<circle cx="4" cy="4.2" r="2.7" fill="#000" opacity=".4"/><circle cx="4" cy="4" r="2.5" fill="#1b1b1d"/>`) +
    `<radialGradient id="${g}" cx=".42" cy=".36" r=".72"><stop offset="0" stop-color="${on ? '#fff6e4' : '#6b5a4a'}"/><stop offset=".4" stop-color="${on ? rgba(c, 1) : lohr ? '#40342e' : '#4a3626'}"/><stop offset="1" stop-color="${on ? rgba(darken(c, .82), 1) : '#2a1d14'}"/></radialGradient><circle cx="4" cy="4" r="${r}" fill="url(#${g})"/>`;
}
function glassLed(P, c, on) {
  if (FLAT) return '';
  return `<circle cx="2.6" cy="2.6" r="1.9" fill="${on ? rgba(c, 1) : '#16171a'}"/>${on ? `<circle cx="2.6" cy="2.6" r="2.6" fill="${rgba(c, .55)}" filter="url(#${P}b1)"/><circle cx="2.1" cy="2.1" r=".55" fill="#fff" opacity=".8"/>` : '<circle cx="2.6" cy="2.6" r="1.9" fill="none" stroke="#fff" stroke-opacity=".05" stroke-width=".4"/>'}`;
}
function dat(o) {
  UID = 0; useFace('dat'); BODY_R = o.corner != null ? o.corner : null; BLEED = !!o.bleed; FLAT = !!o.d3; COND = o.condition === 'lived' ? 'lived' : 'mint';      // the same ids every time it is drawn, so unchanged parts are never redrawn
  const CWY = cwOf('dat', o.cw);
  DAT_ID = DAT_FOR.dat[CW.dat.indexOf(CWY)] || DAT_FOR.dat[0];
  const SC = screenOf(o.screen), m = flatMat(mergeMat(DATM, CWY.m)), SM = flatMat(CWY.strip), L = SC.L, AMB = SC.pk, RED = [255, 96, 72], GRN = [96, 255, 150], st = o.state, px = o.px || 2, P = o.prefix || 'dt', W = DTR.w, H = DTR.h;
  const layers = [], add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;
  const GH = DG.glassH, [wx, wy, ww, wh] = DG.win, [dx, dy, dr] = DG.drum, [vx, vy, vw, vh] = DG.disp, { keyY, keyH, rowY, rowH } = DG, ledY = keyY - 7.6, bw = bayRect(DG.win), gid = U(P);
  const lit = (on, c = L) => (on ? rgba(tintW(c, .3), 1) : rgba(c, .06));
  const load = st.datLoad == null ? (st.playing ? 1 : 0) : st.datLoad;
  /* ---- the body: black glass over the top, a brushed strip below */
  let s = solid(() => `<rect width="${W}" height="${H}" fill="#050506"/>
  <linearGradient id="${gid}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17181b"/><stop offset=".5" stop-color="#0b0c0e"/><stop offset="1" stop-color="#060607"/></linearGradient>
  <rect width="${W}" height="${GH}" fill="url(#${gid}g)"/>`);
  // the strip: brushed metal, its top edge catching the light, a dark seam where it meets the glass
  s += solid(() => `<rect x="0" y="${GH + 2}" width="${W}" height="${H - GH - 2}" fill="url(#${P}t_${SM.face.tex})"/>
  <linearGradient id="${gid}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".25" stop-color="#fff" stop-opacity=".04"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
  <rect x="0" y="${GH + 2}" width="${W}" height="${H - GH - 2}" fill="url(#${gid}s)" filter="url(#${P}dith)"/>
  <linearGradient id="${gid}h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".22" stop-color="#fff" stop-opacity=".12"/><stop offset=".38" stop-color="#fff" stop-opacity="0"/><stop offset=".72" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <rect x="0" y="${GH + 2}" width="${W}" height="${H - GH - 2}" fill="url(#${gid}h)" filter="url(#${P}dith)"/>
  <rect x="0" y="${GH}" width="${W}" height="2" fill="#000"/><rect x="0" y="${GH + 2}" width="${W}" height=".9" fill="#fff" opacity=".55"/>`);
  s += dithDef(P);
  /* ---- the transport behind its window: a dark plate under a cool lamp, the slots the guide posts run in */
  const wid = U(P), deck = s; s = '';
  s += FLAT ? '<g>' : `<clipPath id="${wid}"><rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" rx="5"/></clipPath><g clip-path="url(#${wid})">
  <linearGradient id="${wid}p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2d31"/><stop offset="1" stop-color="#141619"/></linearGradient>
  <rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" fill="url(#${wid}p)"/>
  <radialGradient id="${wid}l" cx=".5" cy=".12" r=".9"><stop offset="0" stop-color="#d9ecff" stop-opacity=".34"/><stop offset=".45" stop-color="#6f8aa6" stop-opacity=".1"/><stop offset="1" stop-color="#0a0c0e" stop-opacity="0"/></radialGradient>
  <rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" fill="url(#${wid}l)" filter="url(#${P}dith)"/>`;
  // the plate's fixings and its print, small and grey, as on a real transport
  if (!FLAT) s += [[wx + 8, wy + 8], [wx + ww - 8, wy + 8], [wx + 8, wy + wh - 8], [wx + ww - 8, wy + wh - 8]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#1a1c1f"/><circle cx="${x}" cy="${y}" r="2" fill="#3a3e43"/><rect x="${x - 1.4}" y="${y - .3}" width="2.8" height=".6" fill="#16181a" transform="rotate(${[30, 75, 120, 10][i]} ${x} ${y})"/>`).join('');
  if (!FLAT) s += DG_POST.map((p) => `<path d="M${p[0][0]} ${p[0][1]} Q${p[1][0]} ${p[1][1]} ${p[2][0]} ${p[2][1]}" fill="none" stroke="#0c0d0f" stroke-width="5.4" stroke-linecap="round"/><path d="M${p[0][0]} ${p[0][1] + .8} Q${p[1][0]} ${p[1][1] + .8} ${p[2][0]} ${p[2][1] + .8}" fill="none" stroke="#fff" stroke-opacity=".06" stroke-width="5.4" stroke-linecap="round"/>`).join('');
  s += `<g data-deco="1"><text x="${wx + ww / 2}" y="${wy + wh - 5}" font-family="${FONT}" font-size="6.4" font-weight="600" letter-spacing="1.1" text-anchor="middle" fill="#939ba3">ROTARY HEAD · 30 mm · 2000 rpm</text>
  <text x="${wx + 12.4}" y="${wy + 88}" font-family="${FONT}" font-size="6.4" font-weight="600" letter-spacing="1" fill="#838b93" transform="rotate(-90 ${wx + 12.4} ${wy + 88})">DIRECT DRIVE</text>
  <text x="${wx + ww - 12.4}" y="${wy + 46}" font-family="${FONT}" font-size="6.4" font-weight="600" letter-spacing="1" fill="#838b93" transform="rotate(90 ${wx + ww - 12.4} ${wy + 46})">4 MOTORS</text></g>`;
  // the capstan, a polished steel pin
  if (!FLAT) s += `<circle cx="${DG_CAP[0]}" cy="${DG_CAP[1] + .6}" r="3.2" fill="#000" opacity=".5"/><circle cx="${DG_CAP[0]}" cy="${DG_CAP[1]}" r="4.6" fill="#1b1e21"/><circle cx="${DG_CAP[0]}" cy="${DG_CAP[1]}" r="3.6" fill="#8d7340"/><circle cx="${DG_CAP[0]}" cy="${DG_CAP[1]}" r="2.6" fill="#8f979e"/><circle cx="${DG_CAP[0]}" cy="${DG_CAP[1]}" r="1.8" fill="#adb4ba"/><circle cx="${DG_CAP[0] - .6}" cy="${DG_CAP[1] - .7}" r=".6" fill="#fff" opacity=".7"/>`;
  // the head drum: a dark base ring, the chrome upper drum, its centre boss
  s += FLAT ? '</g>' : `<circle cx="${dx}" cy="${dy + 3}" r="${dr + 4}" fill="#000" opacity=".55" filter="url(#${P}b4)"/><circle cx="${dx}" cy="${dy}" r="${dr + 2.2}" fill="#26292d"/>
  ${turnedDrum(P, dx, dy, dr)}</g>`;
  const k = DG.casK, cw = DAT.W * k, cx = r2(DG.cx - cw / 2), cy = DG.casY;
  { const back = addDat(add, P, L, st, cx, cy, k, [226, 238, 255]); s += solid(() => back); }
  s = `${deck}<g transform="translate(${BAY[1]} ${BAY[2]}) scale(${BAY[0]})">${s}</g>`;
  /* ---- printed on the glass: the maker, the model, what it is */
  makerHit(add, 'dat', vx + 4, 28);
  s += makerLogo('dat', P, m, vx + 4, 28);
  s += txt(P, m, vx + vw - 2, 28, 'DTR-90', { size: 9.5, weight: 600, ls: 1.4, anchor: 'end' });
  s += txt(P, m, r2(vx + vw - 2 - textW('DTR-90', 9.5 * SZF[FACEK], 600) - 6 * 1.4 * LSF[FACEK] - 10), 28, 'DIGITAL AUDIO TAPE DECK', { size: 7.6, weight: 600, ls: 1.4, anchor: 'end', op: .8 });
  // the lamps along the glass's lower edge, one over each key
  /* ---- the strip: labels under the keys, the headphone socket and the output knob */
  const TK = DG.keys.map(([n, , w, t]) => [n, w, t]), kxs = DG.keys.map((k) => k[1]), kx = kxs[7] + TK[7][1];
  TK.forEach(([n, w, t], i) => { s += txt(P, SM, r2(kxs[i] + w / 2), keyY + keyH + 9.6, t, { size: 7.6, ls: 1.2, anchor: 'middle', fresh: 1 }); });
  const jk = DG.jack, knob = DG.knob;
  if (!FLAT) s += `<circle cx="${jk[0]}" cy="${jk[1]}" r="7.6" fill="#000" opacity=".35"/><circle cx="${jk[0]}" cy="${jk[1]}" r="7" fill="#7d6230"/>
  <radialGradient id="${gid}j" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#f6e2a8"/><stop offset=".6" stop-color="#c9a35a"/><stop offset="1" stop-color="#7d6230"/></radialGradient>
  <circle cx="${jk[0]}" cy="${jk[1]}" r="6.4" fill="url(#${gid}j)"/><circle cx="${jk[0]}" cy="${jk[1]}" r="3" fill="#060606"/><circle cx="${jk[0] - 1.8}" cy="${jk[1] - 2}" r="1" fill="#fff" opacity=".6"/>`;
  s += txt(P, SM, jk[0], keyY + keyH + 9.6, 'PHONES', { size: 7.6, ls: 1.2, anchor: 'middle', fresh: 1 });
  s += knobStatic(P, SM, knob[0], knob[1], knob[2], false) + txt(P, SM, knob[0], knob[1] + knob[2] / 2 + 12.4, 'OUTPUT', { size: 7.6, ls: 1.2, anchor: 'middle', fresh: 1 });
  s += buttonWells(P, SM, DG.wk);
  add('base', 'still', 0, 0, W, H, s, { d3: { kind: 'body' } });
  /* ---- lived-in: dust on the strip's lower edge and where the glass meets it, dirt in the keys' seams, the metal
     rubbed bright under the transport keys, a cloth's faint marks in the glass where the light catches them */
  if (COND === 'lived') {
    let w = dithDef(P) + dust(P, [[0, H - 14, W, 14, 150], [bw[0] + 8, bw[1] + bw[3] - 16, bw[2] - 16, 12, 40], [0, GH - 8, W, 7, 90]], SEED.dat + 7) +
      grime(P, TK.map(([, w], i) => [kxs[i], keyY, w, keyH, 2.4]), .9) + rubbed(P, kxs[2], keyY - 2, kx - kxs[2], keyH + 6, .09) + rubbed(P, knob[0] - 19, knob[1] - 19, 38, 38, .05);
    w += `<g opacity=".8">${swirls(P, W, GH, SEED.dat + 3)}</g>`;
    add('wear', 'still', 0, 0, W, H, w);
  }
  addDat.pending();
  /* ---- the transport's moving parts */
  add('datMech', 'part', wx, wy, ww, wh, datMech(load, st.datPin == null ? (st.playing && load >= 1 ? 1 : 0) : st.datPin, Math.round((st.prog || 0) * 100) / 100), { label: true });
  add('drumBlur', 'part', dx - dr, dy - dr, 2 * dr, 2 * dr, datBlur(dr), { origin: [dr, dr] });
  add('drumHeads', 'part', dx - dr, dy - dr, 2 * dr, 2 * dr, datHeads(dr), { origin: [dr, dr] });
  // the drum's rim and the light on it stay where they are while the drum turns under them
  add('drumGloss', 'still', dx - dr - 3, dy - dr - 3, 2 * dr + 6, 2 * dr + 6, `<linearGradient id="${gid}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dfe4e8"/><stop offset=".3" stop-color="#7d858c"/><stop offset=".52" stop-color="#aab1b7"/><stop offset=".75" stop-color="#4d545b"/><stop offset="1" stop-color="#9aa2a9"/></linearGradient>
    <circle cx="${dr + 3}" cy="${dr + 3}" r="${dr - .3}" fill="none" stroke="url(#${gid}r)" stroke-width=".7"/><circle cx="${dr + 3}" cy="${dr + 3.5}" r="7" fill="#000" opacity=".4"/><circle cx="${dr + 3}" cy="${dr + 3}" r="6.8" fill="#1d2023"/><circle cx="${dr + 3}" cy="${dr + 3}" r="6.5" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width=".5"/><circle cx="${dr + 3}" cy="${dr + 3}" r="3.9" fill="#8d7340"/><circle cx="${dr + 3}" cy="${dr + 3}" r="3.3" fill="none" stroke="#e8cf92" stroke-opacity=".55" stroke-width=".6"/><circle cx="${dr + 3}" cy="${dr + 3}" r="1.9" fill="#0b0c0d"/>`);
  // the transport's own lamp: LOAD lights while the tape is threaded
  add('loadLed', 'part', wx + ww - 42, wy + 6, 34, 8, `<circle cx="3" cy="4" r="2" fill="${load >= 1 ? rgba(GRN, 1) : load > 0 ? rgba([255, 176, 84], 1) : '#1a1c1e'}"/>${load > 0 ? `<circle cx="3" cy="4" r="3" fill="${rgba(load >= 1 ? GRN : [255, 176, 84], .5)}" filter="url(#${P}b1)"/>` : ''}<text data-deco="1" x="9" y="6.4" font-family="${FONT}" font-size="6.4" font-weight="600" letter-spacing="1.1" fill="#939ba3">LOAD</text>`);
  // the window's glass: the reflection the transport is seen through (the cassette comes forward behind it on Eject)
  add('door', 'still', wx, wy, ww, wh, glassOver(P, ww, wh, 5, 1.1) + `<rect x=".5" y=".5" width="${ww - 1}" height="${wh - 1}" rx="5" fill="none" stroke="#000" stroke-opacity=".6"/>`, { door: true });
  /* ---- the display, lit through the dead glass */
  const left = !!st.counterLeft, playing = !!st.playing, paused = !playing && st.posS > 0, loading = load > 0 && load < 1;
  const lg = [['ABS TIME', !left, 0], ['REMAIN', left, 44], ['SHUFFLE', !!st.shuffle, 90], ['REPEAT', !!st.repeat, 138], ['ONE', st.repeat === 2, 180]];
  let leg = '', glow = '';
  lg.forEach(([t, on, x]) => { const tt = !on ? '' : `<text x="${x}" y="8" font-family="${FONT}" font-size="${fz(7.6)}" font-weight="700" letter-spacing=".8" fill="${lit(on)}"${on ? '' : ' data-unlit="1"'}>${t}</text>`; leg += tt; if (on) glow += tt; });
  // (under black glass an unlit word is not there at all: the display is dead until it lights)
  // the transport's state, and what the tape carries: 44.1 kHz is what Spotify plays; START ID (read from the tape, so not before it is threaded: LOADING stands in its place) for the first nine seconds of a song
  const scR = vw - 8, sc = [['PLAY', playing, scR, 8], ['PAUSE', paused, r2(scR - textW('PLAY', 7.6 * SZF[FACEK], 700) - 3.2 - 9), 8], ['LOADING', loading, scR, 46]], rc = [['44.1K', true, 0], ['SP  16 BIT', true, 1], ['START ID', playing && !loading && (st.posS || 0) < 9, 2]];
  sc.forEach(([t, on, x, y]) => { const tt = !on ? '' : `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${fz(7.6)}" font-weight="700" letter-spacing=".8" text-anchor="end" fill="${lit(on)}"${on ? '' : ' data-unlit="1"'}>${t}</text>`; leg += tt; if (on) glow += tt; });
  rc.forEach(([t, on, i]) => { const c = i < 2 ? AMB : L, tt = !on ? '' : `<text x="${vw - 8}" y="${24 + i * 11}" font-family="${FONT}" font-size="${fz(7.6)}" font-weight="700" letter-spacing=".8" text-anchor="end" fill="${lit(on, c)}"${on ? '' : ' data-unlit="1"'}>${t}</text>`; leg += tt; if (on) glow += tt; });
  const bedAt = layers.length; let bed;
  add('vfdLegends', 'part', vx + 4, vy + 2, vw - 8, 52, `<g filter="url(#${P}b1)" opacity=".5">${glow}</g>${leg}`, { label: true });
  add('vfdTime', 'part', vx + 4, vy + 14, 100, 29, segTime(P, L, 2, 2, left ? (st.durS || 0) - (st.posS || 0) : st.posS || 0, 24.5, segN(st)), { label: true, act: 'counter' });
  // the tape's position under the time, made of the same dots as the title
  const pw = vw - 8;
  add('vfdSeek', 'part', vx + 4, vy + 49, pw, 6, dotLine(P, 'vfd', L, pw, st.prog, dotP(13.5), L, rgba(tintW(L, .15), 1)), { label: true });
  add('hitSeek', 'hit', vx, vy + 45, vw, 14, '', { act: 'seek', seek: { x0: vx + 4, w: pw } });
  // the song, in dots
  const title = st.volShow ? `LEVEL  ${'▮'.repeat(Math.round((st.vol || 0) * 20))}${'▯'.repeat(20 - Math.round((st.vol || 0) * 20))}` : displayLine(st, st.title ? songLine(st, '  —  ') : st.off ? idle(st).join('  —  ') : 'NO TAPE');
  const dm = dotMask(P, vw - 8, 18);
  const vfdLine = (title) => (dotOK(title) ? dotText(P, L, 0, 14, title, 13.5) : `<defs>${dm.def}</defs><g mask="url(#${dm.id})"><text x="0" y="14" font-family="${FONT}" font-size="${fz(13.5)}" font-weight="700" letter-spacing=".6" fill="${rgba(tintW(L, .3), 1)}">${esc(title.toUpperCase())}</text></g>`), vfdT = vfdLine(title), vfdW = (t) => (dotOK(t) ? dotW(t, 13.5) : textW(t, 13.5, 700) * 1.08);
  add('vfdTitle', 'part', vx + 4, vy + 60, vw - 8, 18, vfdT, { cut: standing(title, vfdW, vw - 20, vfdLine), clip: [0, 0, vw - 8, 18], label: true, marquee: { textW: dotOK(title) ? dotW(title, 13.5) : textW(title, 13.5, 700) * 1.08, viewW: vw - 8, step: dotOK(title) ? dotP(13.5) : 0 } });
  add('hitInfo', 'hit', vx + 4, vy + 60, vw - 8, 18, '', { act: 'info' });
  // the spectrum analyser: twenty bands of ten segments, blue, white near the top, amber at the very top
  const sx = vx + 4, sy = vy + 85, sw = vw - 8, sh = 40;
  const specRects = (ox, oy) => { let g = ''; for (let i = 0; i < SPEC_N; i++) for (let j = 0; j < SPEC_S; j++) g += `<rect x="${r2(ox + i * sw / SPEC_N + 1.5)}" y="${r2(oy + sh - (j + 1) * sh / SPEC_S + .4)}" width="${r2(sw / SPEC_N - 3)}" height="${r2(sh / SPEC_S - .8)}"/>`; return g; };
  const ghost = specRects(sx, sy), ghostL = specRects(sx - vx, sy - vy);
  const fq = [['31', 0], ['63', 2], ['125', 4], ['250', 6], ['500', 8], ['1k', 10], ['2k', 12], ['4k', 14], ['8k', 16], ['16k', 18]];
  let fs = '';
  fq.forEach(([t, i]) => { fs += `<text data-scale="1" x="${r2(sx + (i + .5) * sw / SPEC_N)}" y="${sy + sh + 8.5}" font-family="${FONT}" font-size="${fz(6.4)}" font-weight="600" text-anchor="middle" fill="${rgba(L, r2(Math.min(1, .62 * Math.max(1, lumOf([190, 226, 255]) / lumOf(L)))))}">${t}</text>`; });      // a darker colour is printed a little stronger, to read as well
  bed = [sx - 2, sy - 2, sw + 4, sh + 14]; layers.splice(bedAt, 0, { name: 'specBed', kind: 'still', x: bed[0], y: bed[1], w: bed[2], h: bed[3], svg: `<g transform="translate(${-bed[0]} ${-bed[1]})"><g fill="${rgba(L, .028)}">${ghost}</g>${fs}</g>`, label: true });
  const lv = st.levels || [-8, -9];
  add('spec', 'part', sx, sy, sw, sh, specSvg(P, SC, sw, sh, specStill(lv)), { spec: SC });
  // every segment at once: the test a deck runs when it is switched on (the runtime shows it for a moment)
  let all = `<g filter="url(#${P}b1)" opacity=".5"><g fill="${rgba(L, 1)}">${ghostL}</g></g><g fill="${rgba(tintW(L, .3), 1)}">${ghostL}</g>`;
  all += [...lg.map(([t, , x]) => [t, x + 4, 10, 'start']), ...sc.slice(0, 2).map(([t, , x, y]) => [t, x + 4, y + 2, 'end'])].map(([t, x, y, a]) => `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${fz(7.6)}" font-weight="700" letter-spacing=".8" text-anchor="${a}" fill="${rgba(tintW(L, .3), 1)}">${t}</text>`).join('');
  all += rc.map(([t, , i]) => `<text x="${vw - 4}" y="${26 + i * 11}" font-family="${FONT}" font-size="${fz(7.6)}" font-weight="700" letter-spacing=".8" text-anchor="end" fill="${rgba(tintW(i < 2 ? AMB : L, .3), 1)}">${t}</text>`).join('');
  const cond0 = COND; COND = 'mint';      // every segment at full light: no burn-in to show
  all += `<g transform="translate(6 16)">${segTime(P, L, 0, 0, 5288, 24.5).replace(/rgba\([^)]*,\.08\)/g, rgba(tintW(L, .3), 1))}</g>`;
  COND = cond0;
  add('datTest', 'part', vx, vy, vw, vh, `<g opacity="0" data-test="1">${all}</g>`);
  // the mesh in front of the display, and the glass over everything
  { const mid = U(P); add('vfdGlass', 'still', vx - 2, vy - 2, vw + 4, vh + 4, `<pattern id="${mid}" width="1.25" height="1.25" patternUnits="userSpaceOnUse"><path d="M0 .3H1.25M.3 0V1.25" stroke="#000" stroke-width=".22"/></pattern><rect width="${vw + 4}" height="${vh + 4}" fill="url(#${mid})" opacity=".5"/>`); }      // the control grid in front of the segments: black on black, seen only over the light
  const ref = U(P);
  add('glassTop', 'still', 0, 0, W, GH, `<linearGradient id="${ref}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".06"/><stop offset=".28" stop-color="#fff" stop-opacity=".02"/><stop offset=".29" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".025"/></linearGradient>${dithDef(P)}
    <rect width="${W}" height="${GH}" fill="url(#${ref})" filter="url(#${P}dith)"/><rect x="0" y="1" width="${W}" height=".9" fill="#fff" opacity=".22"/><rect x="0" y="${GH - 1.2}" width="${W}" height="1.2" fill="#fff" opacity=".06"/>`);
  /* ---- the keys and their lamps */
  TK.forEach(([n, w], i) => {
    const on = (n === 'play' && playing) || (n === 'pause' && paused) || (n === 'heart' && st.liked) || n === 'power';
    const c = n === 'power' ? RED : n === 'play' ? GRN : n === 'pause' ? [255, 176, 84] : n === 'heart' ? [255, 128, 64] : L;
    if (n !== 'eject' && n !== 'rew' && n !== 'ff' && n !== 'stop') add('led_' + n, 'part', r2(kxs[i] + w / 2 - 2.6), ledY, 5.2, 5.2, glassLed(P, c, on));
    const icon = n === 'heart' ? 'heartO' : n;
    const state = st.locked && st.locked.includes(n) ? 'locked' : (on && n !== 'heart' && n !== 'power') ? 'down' : 'up';
    const worn = COND === 'lived' ? ({ play: .12, stop: .09, pause: .09, rew: .06, ff: .07, eject: .04 })[n] || 0 : 0;      // rubbed by the thumb: the keys used most, most
    add('key_' + n, 'part', kxs[i], keyY, w, keyH, stripKey(P, SM, L, w, keyH, icon, state, false, worn), { act: n === 'power' ? 'close' : 'key:' + n });
  });
  // the function keys, each with its own small lamp
  const FK = [['SHUFFLE', 'switch:shuffle', !!st.shuffle], ['REPEAT', 'switch:repeat', !!st.repeat], ['REMAIN', 'counter', left], ['DISPLAY', 'info', false]];
  FK.forEach(([t, act, on], i) => {
    const x = 16 + i * 62, dn = on && i < 2;      // its lamp sits in the key itself, at the left end
    add('fkey' + i, 'part', x, rowY, FK_W, rowH + 1, stripKey(P, SM, L, FK_W, rowH, '#' + t, dn ? 'down' : 'up', false, 0, act === 'info' ? 0 : 3.4) + (act === 'info' || FLAT ? '' : `<g transform="translate(3 ${r2((rowH - 2.6) / 2 - 2.6 + (dn ? 1.2 : 0))})"><circle cx="2.6" cy="2.6" r="2.3" fill="#000" opacity=".55"/>${glassLed(P, L, on)}</g>`), { act });
  });
  const R = knob[2] / 2, ang = -135 + 270 * (st.vol == null ? .6 : st.vol);
  add('knobSkirt', 'part', knob[0] - R, knob[1] - R, knob[2], knob[2], knobSkirt(P, SM, R), { origin: [R, R], rotate: ang });
  add('knobFace', 'still', knob[0] - R, knob[1] - R, knob[2], knob[2], knobFace(P, SM, R, L));
  add('knobPointer', 'part', knob[0] - R, knob[1] - R, knob[2], knob[2], knobPointer(P, SM, R), { origin: [R, R], rotate: ang });
  add('hitKnob', 'hit', knob[0] - R - 6, knob[1] - R - 6, knob[2] + 12, knob[2] + 12, '', { act: 'knob:vol' });
  formButtons(add, P, SM, L, DG.wk, Object.assign({}, st, { form: 'M', model: 'dat' }));
  return recolor({ form: 'M', model: 'dat', w: W, h: H, layers: bayLayers(studio('dat', layers, st)), mat: m, light: L, prefix: P, px, radius: br(RADIUS.dat) }, CWY.map);
}

/* ================================================================== BAUHAUS: a white radio-cassette, after Braun */
const BAU = { w: 560, h: 250 };
function bauhaus(o) {
  UID = 0; useFace('bauhaus'); BODY_R = o.corner != null ? o.corner : null; BLEED = !!o.bleed; FLAT = !!o.d3; COND = o.condition === 'lived' ? 'lived' : 'mint';      // the same ids every time it is drawn, so unchanged parts are never redrawn
  const m = { ink: '#3b3b3a', hi: null, engraved: false, lip: cwOf('bauhaus', o.cw).dark ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.9)', lipDark: 'rgba(0,0,0,.18)', key: { fill: ['#f1f0ec', '#dcdad4'], icon: '#3b3b3a' }, knob: { skirtC: ['#d9d7d1', '#bdbab3'] } };
  CAS_ID = CAS_FOR.bauhaus[CW.bauhaus.indexOf(cwOf('bauhaus', o.cw))] || CAS_FOR.bauhaus[0];
  const CWY = cwOf('bauhaus', o.cw); AGE_Y = yellowOf(CWY);
  const L = [244, 238, 226], ORANGE = [232, 86, 40], GREEN = ORANGE, st = o.state, px = o.px || 2, P = o.prefix || 'bh', W = BAU.w, H = BAU.h;
  const layers = [], add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;
  const grille = [118, 142, 74], win = [222, 38, 192, 130], lvl = [223, 177.5, 118, 17], tm = [354, 178.5, 58, 15], keysY = 209, disc = [495, 92, 30], SX = 462, SY = [164, 210], SW = 66, SGO = 23;      // the same 560 x 250 as the other two
  // body: white enamelled steel with softly radiused corners
  const bg = U(P);
  let s = solid(() => `<rect x="0" y="0" width="${W}" height="${H}" rx="${br(16)}" fill="#ecebe6"/>
  <linearGradient id="${bg}" x1="0" y1="0" x2="0" y2="1">${softFall}</linearGradient>
  <rect x="0" y="0" width="${W}" height="${H}" rx="${br(16)}" fill="url(#${bg})"/>` + `<g clip-path="url(#${P}bodyc)">${grain(P, 0, 0, W, H, .22)}${orangePeel(P, W, H)}</g><clipPath id="${P}bodyc"><rect width="${W}" height="${H}" rx="${br(16)}"/></clipPath>
  <rect data-edge="1" x=".6" y=".6" width="${W - 1.2}" height="${H - 1.2}" rx="${br(16) - .6}" fill="none" stroke="#ffffff" stroke-width="1.2"/><rect data-edge="1" x="0" y="0" width="${W}" height="${H}" rx="${br(16)}" fill="none" stroke="#000" stroke-opacity=".14" stroke-width=".8"/>
  <rect data-edge="1" x="1.8" y="1.8" width="${W - 3.6}" height="${H - 3.6}" rx="${Math.max(0, br(16) - 1.8)}" fill="none" stroke="#ffffff" stroke-opacity=".3" stroke-width="2.4" filter="url(#${P}b1)"/>`);
  // lived-in: the white enamel yellowed by years of daylight, under the printing: most on top where the light fell, unevenly across, none of it banded
  if (!FLAT) s += dithDef(P) + yellowed(P, W, H, br(16));
  // the speaker: holes punched in rings, as on a pocket radio of 1958. Through them: the cloth and the paper cone
  // (lighter at its dust cap, darker in the fold), and the steel's thickness shading each hole's upper edge
  const [gx, gy, gr] = grille;
  if (!FLAT) s += `<radialGradient id="${P}cone" gradientUnits="userSpaceOnUse" cx="${gx}" cy="${gy}" r="${gr}"><stop offset="0" stop-color="#55524c"/><stop offset=".2" stop-color="#3e3c38"/><stop offset=".55" stop-color="#2a2926"/><stop offset=".85" stop-color="#363431"/><stop offset="1" stop-color="#1f1e1c"/></radialGradient>`;
  if (!FLAT) for (let r = 0; r <= gr; r += 6.4) {
    const n = r === 0 ? 1 : 6 * Math.round(r / 6.4);      // six more holes in every ring: even spacing, and the same pattern on every side
    for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, hx = r2(gx + r * Math.cos(a)), hy = r2(gy + r * Math.sin(a)); s += `<circle cx="${hx}" cy="${r2(hy + .45)}" r="1.75" fill="#fff" opacity=".85"/><circle cx="${hx}" cy="${hy}" r="1.75" fill="url(#${P}cone)"/><circle cx="${hx}" cy="${r2(hy - .55)}" r="1.15" fill="#000" opacity=".28"/><circle cx="${hx}" cy="${hy}" r="2.05" fill="none" stroke="#000" stroke-opacity=".1" stroke-width=".3"/>`; }
  }
  makerHit(add, 'bauhaus', 24, 30);
  s += makerLogo('bauhaus', P, m, 24, 30) + modelLine('bauhaus', P, m, r2(24 + makerW('bauhaus') + 12), 30, 'tc 600  cassette player');
  s += buttonWells(P, m, [W - 32 - FB_W, 14]);
  // the tape, seen through a window with a narrow grey frame
  s += solid(() => `<rect x="${win[0] - 3}" y="${win[1] - 3}" width="${win[2] + 6}" height="${win[3] + 6}" rx="6" fill="#bdbbb5"/>`) + well(P, m, ...win, 4, '#1e1e1f');
  const k = CAS_K, cw = CAS.W * k, ch = CAS.H * k, cx = win[0] + (win[2] - cw) / 2, cy = win[1] + (win[3] - ch) / 2;
  { const back = addCassette(add, P, L, st, cx, cy, k, null, win[1] + win[3]); s += solid(() => back); }
  // a small level scale with a moving pointer; elapsed time on a liquid crystal display
  s += edgeMeter(P, ...lvl, 7, 6.4);
  s += `<text x="${lvl[0] - 1}" y="${lvl[1] + 27}" font-family="${FONT}" font-size="${fz(TS.labelLC)}" font-weight="500" fill="#5f5d58">level</text>`;
  s += lcdWindow(P, m, ...tm) + `<text x="${tm[0] - 2}" y="${lvl[1] + 27}" font-family="${FONT}" font-size="${fz(TS.labelLC)}" font-weight="500" fill="#5f5d58">time</text>`;
  // volume: a flat ribbed disc set into the body
  const [dx, dy, dr] = disc;
  if (!FLAT) s += `<circle cx="${dx}" cy="${dy}" r="${dr + 3}" fill="#c9c7c1"/><circle cx="${dx}" cy="${dy + .8}" r="${dr + 1}" fill="#000" opacity=".25" filter="url(#${P}b1)"/>`;
  s += `<text x="${dx}" y="${dy + dr + 17}" font-family="${FONT}" font-size="${fz(8.8)}" font-weight="500" text-anchor="middle" fill="#5f5d58">volume</text>`;
  // the ends of its travel, and the middle
  s += [-150, -75, 0, 75, 150].map((a) => { const q = (a - 90) * Math.PI / 180, r = dr + 6.4; return `<circle cx="${r2(dx + r * Math.cos(q))}" cy="${r2(dy + r * Math.sin(q))}" r="${a % 150 ? .8 : 1.1}" fill="#5f5d58"/>`; }).join('');
  [['shuffle', ['off', 'on', 'smart']], ['repeat', ['off', 'all', 'one']]].forEach(([t, names], i) => { const y = SY[i], word = (x, y, t, a, sz = 8.8) => `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${fz(sz)}" font-weight="500" text-anchor="${a}" fill="#5f5d58">${t}</text>`;
    s += solid(() => `<rect x="${SX}" y="${y}" width="${SW}" height="8" rx="4" fill="#c9c7c1"/><rect x="${SX + 1}" y="${y + 1}" width="${SW - 2}" height="6" rx="3" fill="#8f8d87"/>`) + word(SX, y - 6.4, t, 'start') + names.map((n, j) => word(SX + 10 + SGO * j, y + 20.2, n, 'middle')).join('')      /* each word under the place where the slider stops */; });
  add('base', 'still', 0, 0, W, H, s, { d3: { kind: 'body', cards: [lvl, tm] } });
  // lived-in: scuffs where it was set down and slid along tables, a little dust caught in the speaker's holes
  if (COND === 'lived') { const R = rnd(SEED.bauhaus + 5); let w = ''; for (let i = 0; i < 9; i++) { const x = 30 + R() * (W - 60), y = H - 3 - R() * 7; w += `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(8 + R() * 26)}" height="${r2(.4 + R() * .7)}" rx=".4" fill="#000" opacity="${r2(.03 + R() * .05)}" transform="rotate(${r2((R() - .5) * 4)} ${r2(x)} ${r2(y)})" filter="url(#${P}b1)"/>`; } 
    add('wear', 'still', 0, 0, W, H, w + grime(P, [[win[0] - 3, win[1] - 3, win[2] + 6, win[3] + 6, 6], [win[0] - 1, keysY - 1, win[2] + 2, 27, 2], ...SY.map((y) => [SX - 1, y - 4, SW + 2, 14, 3])], .8, '#4a3a26') +
''); }
  addCassette.pending();
  add('door', 'still', ...win, doorPanel(P, win[2], win[3], { over: cy - win[1], acrylic: true, frame: 8, r: 4, frameStops: '<stop offset="0" stop-color="#f6f5f1"/><stop offset="1" stop-color="#dddbd5"/>', edgeHi: .9, tint: '#e9eef2', tintOp: .05, pin: '#b5b3ad' }), { door: true });
  const lv = Math.max(...(st.levels || [-8, -9])), span = lvl[2] - 14;
  add('levelPointer', 'part', lvl[0] + 7 - 1, lvl[1] + .5, 3, lvl[3] - 1, edgePointer(lvl[3] - 1), { shiftX: r2(vuFrac(lv) * span), pointer: { span } });
  add('levelGlass', 'still', ...lvl, edgeGlass(P, lvl[2], lvl[3]));
  add('time', 'part', tm[0], tm[1], tm[2], tm[3], lcdTime(P, segN(st) > 4 ? 7 : 12.5, 1.9, st.counterLeft ? (st.durS || 0) - (st.posS || 0) : st.posS || 0, segN(st) > 4 ? 10.6 : 11.4, !!st.counterLeft, segN(st)), { act: 'counter', label: true });
  add('timeGlass', 'still', ...tm, lcdGlass(P, tm[2], tm[3]));
  // the lid is lifted by its grip, by hand: there is no eject key
  add('hitLid', 'hit', win[0] + win[2] / 2 - 46, win[1] - 6, 92, 18, '', { act: 'key:eject' });
  // keys: square, level with the body, one in colour
  const BK = ['rew', 'play', 'pause', 'stop', 'ff', 'heart'];
  BK.forEach((n, i) => {
    const x = r2(win[0] + i * (win[2] - 25) / 5), state = st.locked && st.locked.includes(n) ? 'locked' : (n === 'play' && st.playing) || (n === 'pause' && !st.playing && st.posS > 0) ? 'down' : 'up';
    if (n === 'heart') add('lamp_heart', 'part', r2(x + 12.5 - 4), keysY - 9.6, 8, 8, dotLamp(P, ORANGE, !!st.liked, true));
    add('key_' + n, 'part', x, keysY, 25, 25, flushKey(P, m, 25, 25, n === 'heart' ? 'heartO' : n, state, n === 'play' ? `rgb(${ORANGE})` : null), { act: 'key:' + n });
  });
  add('lampPlay', 'part', 24 + 160, 22, 8, 8, `<circle cx="4" cy="4" r="2.6" fill="${st.playing ? `rgb(${GREEN})` : '#b9b7b1'}"/>${st.playing ? `<circle cx="4" cy="4" r="4" fill="rgba(${GREEN},.35)" filter="url(#${P}b1)"/>` : ''}`);
  const ang = -150 + (st.vol == null ? .6 : st.vol) * 300;
  let ribs = FLAT ? '' : `<circle cx="${dr}" cy="${dr}" r="${dr}" fill="#f1f0ec"/>`;
  if (!FLAT) for (let i = 0; i < 48; i++) ribs += `<line x1="${dr}" y1="1" x2="${dr}" y2="5" stroke="#9b9993" stroke-width=".8" transform="rotate(${i * 7.5} ${dr} ${dr})"/>`;
  ribs += solid(() => `<circle cx="${dr}" cy="${dr}" r="${dr * .55}" fill="none" stroke="#c9c7c1" stroke-width=".6"/>`) + `<circle cx="${dr}" cy="${dr - dr * .72}" r="2.4" fill="rgb(${ORANGE})"${COND === 'lived' ? ' opacity=".62"' : ''}/>`;
  add('disc', 'part', dx - dr, dy - dr, 2 * dr, 2 * dr, ribs, { origin: [dr, dr], rotate: ang, act: 'knob:vol' });
  add('discLight', 'still', dx - dr, dy - dr, 2 * dr, 2 * dr, discLight(P, dr));
  [[st.shuffle || 0, SY[0]], [st.repeat || 0, SY[1]]].forEach(([v, y], i) => {
    add('slider' + i, 'part', SX + 1, y - 2, 18, 12, solid(() => `<rect x="0" y="0" width="18" height="12" rx="3" fill="${CWY.dark ? '#6a6766' : '#f4f3ef'}" stroke="${CWY.dark ? '#1f1d1c' : '#a9a7a1'}" stroke-width=".6"/>`) + `<rect x="7.5" y="3" width="3" height="6" rx="1" fill="${v ? `rgb(${GREEN})` : CWY.dark ? '#d2cfc8' : '#b9b7b1'}"/>`, { shiftX: v * SGO });
    add('hitSw' + i, 'hit', SX - 3, y - 6, SW + 6, 28, '', { act: i ? 'switch:repeat' : 'switch:shuffle', sw: [SX + 1, SW - 2] });
  });
  formButtons(add, P, enamelOf(m, cwOf('bauhaus', o.cw)), L, [W - 32 - FB_W, 14], Object.assign({}, st, { form: 'M', model: 'bauhaus' }));
  return recolor({ form: 'M', model: 'bauhaus', w: W, h: H, layers: studio('bauhaus', layers, st), mat: m, light: L, prefix: P, px, radius: br(16) }, CWY.map);
}

/* Fonts inside SVG images load on their own schedule; draw a sample until every face shows,
   so the first real bake never falls back to a system font. */
async function warmFonts(timeout = 4000) {
  // every face named in the font rules, at a weight inside its range
  const faces = [], re = /font-family:'([^']+)';font-weight:(\d+)(?: (\d+))?;font-style:(\w+)/g; let mm;
  while ((mm = re.exec(FONTCSS))) faces.push([mm[1], mm[3] ? Math.round((+mm[2] + +mm[3]) / 2) : +mm[2], mm[4]]);
  if (typeof document !== 'undefined' && document.fonts) {
    // the page itself needs the faces too, to measure text exactly (the running player does this itself)
    if (!measureW) {
      if (!document.getElementById('rpe-fonts')) { const st = document.createElement('style'); st.id = 'rpe-fonts'; st.textContent = FONTCSS; document.head.append(st); }
      await Promise.all(faces.map(([f, w, it]) => document.fonts.load(`${it === 'italic' ? 'italic ' : ''}${w} 20px '${f}'`, f.includes('Arabic') ? 'نور' : 'Ab').catch(() => {})));
      const ctx = document.createElement('canvas').getContext('2d');
      measureW = (t, size, weight = 500, family = FACE.jost) => { ctx.font = `${weight} ${size * 10}px ${family}`; return ctx.measureText(t).width / 10; };
    }
  }
  const t0 = performance.now();
  for (const [fam, w, it] of faces) {
    const sample = fam.includes('Arabic') ? 'نور العين' : 'Retro 0123';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="40"><style>${fontsIn(fam)}</style><text x="4" y="28" font-family="'${fam}',monospace" font-weight="${w}" font-style="${it}" font-size="24">${sample}</text></svg>`;
    const ref = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="40"><text x="4" y="28" font-family="monospace" font-size="24">${sample}</text></svg>`;
    const sig = async (src) => {
      const url = URL.createObjectURL(new Blob([src], { type: 'image/svg+xml' }));
      const img = new Image(); img.src = url; await img.decode();
      const c = document.createElement('canvas'); c.width = 200; c.height = 40; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      URL.revokeObjectURL(url); const d = g.getImageData(0, 0, 200, 40).data; let h = 0; for (let i = 3; i < d.length; i += 4) h = (h * 31 + d[i]) | 0; return h;
    };
    const base = await sig(ref);
    while (performance.now() - t0 < timeout) { if ((await sig(svg)) !== base) break; await new Promise((r) => setTimeout(r, 40)); }
  }
}

/* ================================================================== colourways: four for each player
   Each is a material (with its own recoloured texture), a light colour, and a colour map for the few fixed tones in a drawing */
function mergeMat(base, over) {
  if (!over) return base;
  const out = Object.assign({}, base, over);
  for (const k of ['face', 'key', 'knob', 'slider']) if (over[k]) out[k] = Object.assign({}, base[k], over[k]);
  return out;
}
/* Technix: one sheet of black glass, printed in the strip's tone; a black knob. The colourway is the metal strip below */
const DATM = mergeMat(MATS.glass, { name: 'Black glass', face: { glass: true, tone: 'black' }, ink: '#b7b1a4', legendGlow: null, lip: 'rgba(255,255,255,.1)', lipDark: 'rgba(0,0,0,.75)',
  key: { acrylic: true, icon: '#d8dde2' }, knob: { skirt: 'smooth', skirtC: ['#0c0d0e', '#3a3c40'], face: 'cap', capC: ['#4a4c50', '#141517'], pointer: '#e8e2d4' } });
const DATK = { skirt: 'smooth', skirtC: ['#0c0d0e', '#3a3c40'], face: 'cap', capC: ['#4a4c50', '#141517'], pointer: '#e8e2d4' };
const DAT_STRIP = {
  titanium: { metal: true, face: { tex: 'alu_ti' }, key: { tex: 'alu_ti', icon: '#eceae6', iconHi: 'rgba(0,0,0,.45)' }, ink: '#f1efec', hi: null, engraved: false, edge: .5, lip: 'rgba(255,255,255,.3)', lipDark: 'rgba(0,0,0,.45)', knob: DATK },
  champagne: { metal: true, face: { tex: 'alu_champ' }, key: { tex: 'alu_champ', icon: '#2b241a', iconHi: 'rgba(255,248,230,.6)' }, ink: '#231c11', hi: null, engraved: false, edge: .8, lip: 'rgba(255,248,232,.8)', lipDark: 'rgba(40,24,8,.3)', knob: DATK },
  onyx: { metal: true, face: { tex: 'alu_onyx' }, key: { tex: 'alu_onyxKey', icon: '#eceae6', iconHi: 'rgba(0,0,0,.6)' }, ink: '#dedbd4', hi: null, engraved: false, edge: .35, lip: 'rgba(255,255,255,.22)', lipDark: 'rgba(0,0,0,.6)', knob: DATK },
  bronze: { metal: true, face: { tex: 'alu_bronze' }, key: { tex: 'alu_bronze', icon: '#f3e9da', iconHi: 'rgba(0,0,0,.45)' }, ink: '#f3e9da', hi: null, engraved: false, edge: .5, lip: 'rgba(255,240,220,.3)', lipDark: 'rgba(0,0,0,.45)', knob: DATK },
};
const CW = {
  silver: [
    { id: 'silver', name: 'Silver', bg: '#c4c8cc' },
    { id: 'champagne', name: 'Champagne', bg: '#ceb48a', L: [255, 186, 104],
      m: { face: { tex: 'alu_champ' }, key: { tex: 'alu_champ', icon: '#3d3426', iconHi: 'rgba(255,248,230,.7)' }, slider: { tex: 'alu_champ' }, ink: '#2f271b', hi: 'rgba(255,248,230,.65)', knob: { skirtC: ['#38301f', '#a69a7c'], face: 'spun', wash: '#e6d8b8', pointer: '#2e2414' } },
      map: { '#e6e8ea': '#e4dbc5', '#bfc3c7': '#c2b495', '#9ea3a8': '#a09172', '#6c7075': '#756748' } },
    { id: 'gunmetal', name: 'Gunmetal', bg: '#3d4045', L: [255, 226, 184],      // small bulbs behind clear lenses: a warm white, never blue
     
      m: { face: { tex: 'alu_gun' }, key: { tex: 'alu_gunKey', icon: '#e2e6ea', iconHi: 'rgba(0,0,0,.5)' }, slider: { tex: 'alu_gun' }, ink: '#e9ecef', hi: 'rgba(0,0,0,.55)', edge: .4, lip: 'rgba(255,255,255,.3)', knob: { skirtC: ['#0e0f11', '#4b5058'], face: 'spun_dark', pointer: '#eef1f4' } },
      map: { '#e6e8ea': '#686c71', '#bfc3c7': '#4a4e54', '#9ea3a8': '#2f3236', '#6c7075': '#1f2124' } },
    // the deep blue anodised aluminium of the first personal stereos (1979), with bright silver keys
    { id: 'cobalt', name: 'Cobalt', bg: '#2a4266', L: [255, 180, 92],
      m: { face: { tex: 'alu_cobalt' }, key: { tex: 'alu', icon: '#2b3038' }, slider: { tex: 'alu' }, ink: '#eef2f7', hi: 'rgba(0,0,0,.45)', edge: .45, lip: 'rgba(255,255,255,.35)', knob: { skirtC: ['#5a6068', '#c4c9ce'], face: 'spun', pointer: '#22262b' } },
      map: { '#e6e8ea': '#5d7ba2', '#bfc3c7': '#3a5880', '#9ea3a8': '#263f62', '#6c7075': '#182a44' } },
  ],
  black84: [
    { id: 'graphite', name: 'Graphite', bg: '#2c2e31' },
    { id: 'silver84', name: "Silver '84", bg: '#b9bdc2', L: [120, 205, 255],
      m: { metal: true, face: { tex: 'alu_pale' }, key: { tex: 'alu_pale', icon: '#2e3135' }, slider: { tex: 'alu_pale' }, ink: '#2e3236', hi: 'rgba(255,255,255,.6)', engraved: true, etched: false, edge: .8, lip: 'rgba(255,255,255,.8)', lipDark: 'rgba(0,0,0,.3)', knob: { skirtC: ['#2a2c2f', '#90959b'], face: 'spun', pointer: '#26292c' } },
      map: { '#34363a': '#d4d8dc', '#1c1d20': '#a7acb2', '#55585d': '#7d8288' } },
    // quiet colours only (his wish): a grey with a hint of brown, and one with a hint of blue
    { id: 'mocha', name: 'Mocha', bg: '#3a342f', L: [255, 184, 106],
      m: { face: { tex: 'anod_mocha' }, key: { tex: 'anod_mocha', icon: '#efe8df' }, slider: { tex: 'anod_mocha' }, ink: '#ece4d9', knob: { skirtC: ['#1c1815', '#6b6058'], face: 'spun_dark', pointer: '#f3ede5' } },
      map: { '#34363a': '#3d3732', '#1c1d20': '#211d1a', '#55585d': '#625a53' } },
    { id: 'slate', name: 'Slate', bg: '#454e58', L: [196, 244, 156],
      m: { face: { tex: 'anod_slate' }, key: { tex: 'anod_slate', icon: '#eef2f6' }, slider: { tex: 'anod_slate' }, ink: '#e9eef3', knob: { skirtC: ['#1b2026', '#69747f'], face: 'spun_dark', pointer: '#f0f4f8' } },
      map: { '#34363a': '#4a545f', '#1c1d20': '#272d34', '#55585d': '#6c7783' } },
  ],
  bauhaus: [
    { id: 'stone', name: 'Stone', bg: '#d5d1c7',
      map: { '#ecebe6': '#d7d3c9', '#f7f6f2': '#e8e5dd', '#f6f5f1': '#e1ddd3', '#dddbd5': '#c9c5ba', '#cfcdc7': '#bdb9ae', '#c9c7c1': '#b9b5aa', '#f1f0ec': '#e4e1d9', '#dcdad4': '#cbc7bd', '#d9d7d1': '#c8c4b9', '#bdbab3': '#aca89d', '#c4c2bc': '#aeaa9f', '#d8d6d0': '#c7c3b8', '#ffffff': '#f3f1ec', '#e9e3d6': '#e3ded3', '#5f5d58': '#4a4843', '#615f5a': '#4a4843' } },
    { id: 'anthracite', name: 'Anthracite', bg: '#3c3a37', dark: true,
      map: { '#ecebe6': '#3f3d3c', '#f6f5f1': '#4a4847', '#dddbd5': '#302e2d', '#cfcdc7': '#2c2a28', '#c9c7c1': '#575555', '#5f5d58': '#d4d1c9', '#615f5a': '#ebe8e1', '#2e2e2d': '#e8e5de', '#3b3b3a': '#e0ddd5', '#f1f0ec': '#5a5858', '#dcdad4': '#413f3e', '#d9d7d1': '#5c5a5a', '#bdbab3': '#3c3a39', '#8f8d87': '#2d2b29', '#c4c2bc': '#6c6a6a', '#3a3936': '#171512', '#ffffff': '#706e6e', '#d8d6d0': '#4c4a4a', '#9b9993': '#2e2c2a', '#e9e3d6': '#585656', '#4a382a': '#e6e3dc', '#fffffe': '#4c4a4a', '#f7f6f2': '#dddbd3', '#bdbbb5': '#4b4948', '#b5b3ad': '#5c5a5a' } },
    { tint: true, id: 'sage', name: 'Sage', bg: '#b0b9a2',
      map: { '#ecebe6': '#b3bca5', '#f7f6f2': '#e2e7da', '#f6f5f1': '#c0c9b3', '#dddbd5': '#9fa891', '#cfcdc7': '#969f88', '#c9c7c1': '#99a28b', '#f1f0ec': '#cfd7c3', '#dcdad4': '#b5bea7', '#d9d7d1': '#b0b9a2', '#bdbab3': '#939c84', '#c4c2bc': '#919a82', '#d8d6d0': '#a9b29b', '#ffffff': '#e5ecdc', '#bdbbb5': '#98a189', '#b5b3ad': '#9aa38c', '#5f5d58': '#3b4432', '#615f5a': '#3b4432', '#9b9993': '#78816c', '#8f8d87': '#6e7760', '#e9e3d6': '#d8dfcd' } },
    { tint: true, id: 'dove', name: 'Dove blue', bg: '#a2b3c1',
      map: { '#bdbbb5': '#b3bac1', '#ecebe6': '#a5b6c3', '#f7f6f2': '#dee5eb', '#f6f5f1': '#b6c3ce', '#dddbd5': '#8da2b3', '#cfcdc7': '#8399ac', '#c9c7c1': '#869cae', '#f1f0ec': '#c8d2da', '#dcdad4': '#a8b8c5', '#d9d7d1': '#a2b3c1', '#bdbab3': '#7e96a9', '#c4c2bc': '#7c94a8', '#d8d6d0': '#99acbb', '#ffffff': '#e2e8ed', '#5f5d58': '#323c44', '#615f5a': '#323c44', '#9b9993': '#627d93', '#8f8d87': '#597286', '#e9e3d6': '#d2dbe1' } },
  ],
  dat: [
    { id: 'titanium', name: 'Titanium', bg: '#5a5d61', strip: DAT_STRIP.titanium },
    { id: 'champagne', name: 'Champagne', bg: '#cdbb94', m: { ink: '#d4c4a0' }, strip: DAT_STRIP.champagne },
    { id: 'bronze', name: 'Bronze', bg: '#66503d', m: { ink: '#ceb08f' }, strip: DAT_STRIP.bronze },
    // all black: glass above, black anodised metal below, as the best units of 1989 were
    { id: 'onyx', name: 'Onyx', bg: '#1f2023', m: { ink: '#c4c2bb' }, strip: DAT_STRIP.onyx },
  ],
};
const cwOf = (md, i) => CW[md][Math.max(0, Math.min(CW[md].length - 1, i | 0))];
// the few fixed tones in a drawing, swapped for the colourway's
function recolor(D, map) { D = tint(D, map); for (const l of D.layers) if (l.svg && l.svg.includes('data-fresh')) l.svg = l.svg.replace(/data-fresh="1" (fill|stroke)="(#[0-9a-f]{6})"/g, (_, a, c) => `${a}="${freshInk(c)}"`); return D; }
function tint(D, map) {
  if (BLEED) for (const l of D.layers) if (l.svg && l.svg.includes('data-edge')) l.svg = l.svg.replace(/<rect data-edge="1"[^>]*\/>/g, '');
  if (!map) return D;
  const lower = {}; for (const k in map) lower[k.toLowerCase()] = map[k];
  const re = new RegExp(Object.keys(lower).join('|') + '(?![0-9a-f])', 'gi');
  for (const l of D.layers) for (const k of ['svg', 'cut']) if (l[k]) l[k] = l[k].replace(re, (h) => lower[h.toLowerCase()] || h);
  return D;
}
function skinOf(md, i, scr) {
  const base = SKIN[md], cw = cwOf(md, i);
  return Object.assign({}, base, { m: Object.assign({}, mergeMat(base.m, cw.m), cw.dark ? { lip: 'rgba(255,255,255,.2)' } : null), L: md === 'dat' ? screenOf(scr).L : md === 'bauhaus' ? cw.L || base.L : scrL(scr, cw.L || base.L), meter: cw.meter, dialText: cw.dial, cw });
}

/* ================================================================== the Pocket (S) and the Tuner (L) of each player
   Each player has its own small and large version, built from its own parts: body, lettering, display, keys, knobs and meters.
   Lettering follows one rule everywhere: labels at least 7.6 units, text you read at least 9 (at the default size 1.2). */
const enamelOf = (m, cw) => Object.assign({}, MATS.enamel, { key: m.key }, cw && cw.dark ? { lip: 'rgba(255,255,255,.2)' } : null);      // a dark body's openings have no white rim
const BAUM = { ink: '#3b3b3a', hi: null, engraved: false, lip: 'rgba(255,255,255,.9)', lipDark: 'rgba(0,0,0,.18)', key: { fill: ['#f1f0ec', '#dcdad4'], icon: '#3b3b3a' }, knob: { skirtC: ['#d9d7d1', '#bdbab3'] } };
const SKIN = {
  silver: { id: 'silver', m: MATS.alu, L: LIGHTS.amber.c, name: 'RS-780', pocket: 'FIELD RECORDER  RQ-78', tuner: 'STEREO RECEIVER  SR-780', disp: 'amber', keys: 'piano', knob: 'metal', meters: 'vu', tint: .2, upper: true },
  black84: { id: 'black84', m: MATS.anod, L: [94, 238, 208], name: 'TC-K84', pocket: '', tuner: 'SYNTHESIZER TUNER  ST-S84', disp: 'vfd', keys: 'soft', knob: 'metal', meters: 'bars', upper: true },
  bauhaus: { id: 'bauhaus', m: BAUM, L: [244, 238, 226], name: 'tc 600', pocket: '', tuner: 'ps 600  phonosuper', disp: 'lcd', keys: 'flush', knob: 'disc', meters: 'pointer', upper: false },
  dat: { id: 'dat', m: DATM, L: [190, 226, 255], name: 'DTR-90', pocket: 'DT-P9', tuner: 'DIGITAL TUNER  ST-D90', disp: 'vfd', keys: 'soft', knob: 'metal', meters: 'bars', upper: true },
};
const ORANGE = [232, 86, 40], B84HOT2 = [255, 128, 64];

// the body of each player, at any size
function skinBody(sk, P, W, H, px) {
  if (FLAT) return '';
  const m = sk.m, L = sk.L;
  if (sk.id === 'bauhaus') {
    const bg = U(P), R = H < 60 ? RADIUS.bauhaus.Z : 16;
    return `<rect x="0" y="0" width="${W}" height="${H}" rx="${br(R)}" fill="#ecebe6"/>
    <linearGradient id="${bg}" x1="0" y1="0" x2="0" y2="1">${softFall}</linearGradient>
    <rect x="0" y="0" width="${W}" height="${H}" rx="${br(R)}" fill="url(#${bg})"/><g clip-path="url(#${bg}c)">${grain(P, 0, 0, W, H, .22)}</g><clipPath id="${bg}c"><rect width="${W}" height="${H}" rx="${br(R)}"/></clipPath>
    <rect data-edge="1" x=".6" y=".6" width="${W - 1.2}" height="${H - 1.2}" rx="${br(R) - .6}" fill="none" stroke="#ffffff" stroke-width="1.2"/><rect data-edge="1" x="0" y="0" width="${W}" height="${H}" rx="${br(R)}" fill="none" stroke="#000" stroke-opacity=".14" stroke-width=".8"/>`;
  }
  let s = face(P, m, L, 0, 0, W, H, px);
  if (sk.id === 'silver') {
    s += `<rect data-edge="1" x=".8" y=".8" width="${W - 1.6}" height="${H - 1.6}" rx="${br(2.4) - .4}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6"/><rect data-edge="1" x="0" y="0" width="${W}" height="${H}" rx="${br(2.4)}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".8"/>`;
    const q = BODY_R != null ? Math.max(8, r2(BODY_R * .45 + 7)) : 8;
    if (H > 60) [[q, q], [W - q, q], [q, H - q], [W - q, H - q]].forEach(([x, y], i) => { s += screw(P, m, x, y, 2.4, [20, 65, 110, 35][i]); });
  } else s += `<rect x="0" y="0" width="${W}" height="1" fill="#fff" opacity=".22"/>`;
  return s;
}
// lettering printed on the panel
function skinLabel(sk, P, x, y, t, o = {}) {
  const size = o.size || (sk.upper ? 7.6 : 8.8), anchor = o.anchor || 'start';
  if (sk.id === 'bauhaus') return `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${fz(size)}" font-weight="${o.weight || 500}" text-anchor="${anchor}" fill="${o.fill || '#5f5d58'}"${o.op != null ? ` opacity="${o.op}"` : ''}>${esc(t)}</text>`;
  return txt(P, sk.m, x, y, t, { size, anchor, ls: o.ls == null ? 1.2 : o.ls, weight: o.weight || 600, op: o.op, fill: o.fill, flat: !!o.fill });
}
function skinBrand(sk, P, x, y, sub) {
  return (FLAT && sk.id === 'black84' ? '' : makerLogo(sk.id, P, sk.m, x, y)) + (sub ? modelLine(sk.id, P, sk.m, r2(x + makerW(sk.id) + 12), y, sub) : '');
}
// the display window and what it shows
function skinWindow(sk, P, x, y, w, h) {
  const m = sk.m, L = sk.L;
  if (sk.disp === 'amber') return displayGlass(P, m, L, x, y, w, h);
  if (sk.disp === 'vfd') return vfdWindow(P, m, x, y, w, h, L);
  if (sk.disp === 'glow') return well(P, m, x, y, w, h, 3, '#02060e');
  return lcdWindow(P, m, x, y, w, h, 3);
}
function skinWindowOver(sk, P, w, h) {
  if (sk.disp === 'amber') return displayGlassOver(P, w, h, 4);
  if (sk.disp === 'vfd') return glassOver(P, w, h, 3);
  if (sk.disp === 'glow') return glassOver(P, w, h, 3);
  return lcdGlass(P, w, h, 3);
}
// one line of display text, in the display's own light; w and h: the part's box (for the dot mask)
// how wide a display line will be drawn
const skinW = (sk, t, size, weight) => (PITCH[sk.disp] && panelOK(sk.disp, t) ? panelW(sk.disp, t) : sk.disp === 'vfd' ? (size >= 9 && dotOK(t) ? dotW(t, size) : textW(upper(t), size, 700) + (ARABIC.test(t) ? 0 : .5 * t.length)) : textW(t, size, weight, TFONT));
const skinCut = (sk, t, size, weight, w) => { if (skinW(sk, t, size, weight) <= w) return t; let u = t; while (u.length > 3 && skinW(sk, u + '…', size, weight) > w) u = u.slice(0, -1); return u.trimEnd() + '…'; };
function skinText(sk, P, x, y, t, size, weight, op = 1, anchor = 'start', w = 200, h = 20) {
  const L = sk.L;
  if (PITCH[sk.disp] && panelOK(sk.disp, t)) return panelText(P, sk.disp, L, x, y, t, op, anchor);
  if (sk.disp === 'amber') return litText(P, L, x, y, t, size, weight, op, anchor);
  if (sk.disp === 'glow') return glowText(P, L, x, y, t, size, weight, op, anchor, .2, TFONT);
  if (sk.disp === 'lcd') return lcdText(x, y, t, size, weight, op, anchor);
  // fluorescent: true dot-matrix characters; anything they cannot write as capitals seen through a dot mask
  if (size >= 9 && dotOK(t)) return dotText(P, L, x, y, t, size, op, anchor);
  // small text gets fatter dots, so it stays as bright as large text
  const dm = dotMask(P, w, h, 1.1, .47), T = esc(upper(t)), b = `x="${x}" y="${y}" font-family="${FONT}" font-size="${fz(size)}" font-weight="700" letter-spacing="${ARABIC.test(t) ? 0 : .5}" text-anchor="${anchor}"${ARABIC.test(t) ? ' direction="rtl"' : ''}`;
  return `<defs>${dm.def}</defs><g mask="url(#${dm.id})"><text ${b} fill="${rgba(tintW(L, .35), Math.min(1, op + .15))}">${T}</text></g><g filter="url(#${P}b1)" opacity=".45" mask="url(#${dm.id})"><text ${b} fill="${rgba(L, 1)}">${T}</text></g>`;
}
function skinTime(sk, P, w, sec, neg, size, n = 4) {
  const t = fmtT(sec, neg);
  if (sk.disp === 'vfd' || sk.disp === 'glow') return segTime(P, sk.L, Math.max(1, w - SEGT_W(size, n) - 2), 2, sec, size, n);
  if (sk.disp === 'lcd') return lcdTime(P, r2(w - SEGT_W(size, n)), 1.5, sec, size, neg, n);
  return skinText(sk, P, w, size + 1.8, t, size, 500, 1, 'end');
}
// where a dot panel's last whole column ends, when its first begins at x0 and there is room up to x1
const panelEnd = (sk, x0, x1) => (PITCH[sk.disp] ? x0 + Math.floor((x1 - x0) / PITCH[sk.disp]) * PITCH[sk.disp] : x1);
const dotStep = (sk, t, size) => (PITCH[sk.disp] ? (panelOK(sk.disp, t) ? PITCH[sk.disp] : 0) : sk.disp === 'vfd' && dotOK(t) ? dotP(size) : 0);      // a dot display's lines move from column to column
// a transport key in the player's own style
function skinKey(sk, P, n, w, h, st) {
  let state = 'up', icon = n;
  if (n === 'play' && st.playing) state = 'down';
  if (n === 'pause' && !st.playing && st.posS > 0) state = 'down';
  if (st.locked && st.locked.includes(n)) state = 'locked';
  if (n === 'heart') icon = 'heartO';
  const lit = false;      // (print and ink never change: a lamp says what is on)
  if (sk.metal) return stripKey(P, sk.metal, sk.L, w, h, icon, state, lit);      // Technix in 3D: keys of metal
  if (sk.keys === 'piano') return key(P, sk.m, sk.L, w, h, icon, state, lit);
  if (sk.keys === 'soft') return softKey(P, sk.m, sk.L, w, h, icon, state, lit);
  if (sk.keys === 'flush') return flushKey(P, sk.m, w, h, icon, state, (n === 'play' || n === 'playpause') ? `rgb(${ORANGE})` : null);
  return flushKey(P, sk.m, w, h, icon, state, null);
}
// a ribbed disc, the Bauhaus answer to a knob
function discSvg(P, r, id) {
  if (FLAT) return `<circle cx="${r}" cy="${r - r * .70}" r="${Math.max(1.8, r * .085)}" fill="rgb(${ORANGE})"/>`;
  let s = `<circle cx="${r}" cy="${r}" r="${r}" fill="#f1f0ec"/>`;
  const n = Math.max(24, Math.round(r * 1.6));
  for (let i = 0; i < n; i++) s += `<line x1="${r}" y1="1" x2="${r}" y2="${Math.max(3, r * .16)}" stroke="#9b9993" stroke-width=".8" transform="rotate(${r2(i * 360 / n)} ${r} ${r})"/>`;
  return s + `<circle cx="${r}" cy="${r}" r="${r * .55}" fill="none" stroke="#c9c7c1" stroke-width=".6"/><circle cx="${r}" cy="${r - r * .72}" r="${Math.max(1.8, r * .08)}" fill="rgb(${ORANGE})"/>`;
}
// a knob: name+'Skirt', name+'Face' and name+'Pointer' (the player turns skirt and pointer); returns the static ring
function skinKnob(sk, add, P, name, cx, cy, d, ang, act, ticks) {
  const R = d / 2;
  if (sk.knob === 'disc') {
    add(name + 'Skirt', 'part', cx - R, cy - R, d, d, discSvg(P, R, name), { origin: [R, R], rotate: ang, act });
    add(name + 'Light', 'still', cx - R, cy - R, d, d, discLight(P, R));
    add('hit_' + name, 'hit', cx - R - 6, cy - R - 6, d + 12, d + 12, '', { act });
    return FLAT ? '' : `<circle cx="${cx}" cy="${cy}" r="${R + 3}" fill="#c9c7c1"/><circle cx="${cx}" cy="${cy + .8}" r="${R + 1}" fill="#000" opacity=".25" filter="url(#${P}b1)"/>`;
  }
  add(name + 'Skirt', 'part', cx - R, cy - R, d, d, knobSkirt(P, sk.m, R), { origin: [R, R], rotate: ang, act });
  add(name + 'Face', 'still', cx - R, cy - R, d, d, knobFace(P, sk.m, R, sk.L));
  add(name + 'Pointer', 'part', cx - R, cy - R, d, d, name === 'fly' ? flyDimple(P, sk.m, R) : knobPointer(P, sk.m, R), { origin: [R, R], rotate: ang });
  add('hit_' + name, 'hit', cx - R - 6, cy - R - 6, d + 12, d + 12, '', { act });
  let s = knobStatic(P, sk.m, cx, cy, d, false);
  if (ticks) for (let i = 0; i <= 10; i++) {
    const a = (-225 + 27 * i) * Math.PI / 180, z = d < 32 ? .55 : 1, r0 = R + 1.2 + 2.8 * z, r1 = R + 1.2 + (i % 5 ? 5.8 : 8.3) * z, c = (ticks === 'strip' ? sk.metal : sk.m).ink;
    s += `<line x1="${r2(cx + r0 * Math.cos(a))}" y1="${r2(cy + r0 * Math.sin(a))}" x2="${r2(cx + r1 * Math.cos(a))}" y2="${r2(cy + r1 * Math.sin(a))}" stroke="${c}" stroke-width="${i % 5 ? .7 : 1.1}" stroke-linecap="round"/>`;
  }
  return s;
}

/* Lived-in, small and large: dirt settles along the bottom of every opening, dust lies on the front's lower edge and along the foot of a cassette's
   window, metal is rubbed bright where fingers rest, a meter's card has gone cream, a record shows where it was wiped */
function formWear(md, F, P) {
  const lohr = md === 'bauhaus', glass = md === 'dat', y1 = F.strip || F.H, open = [...(glass ? [] : (F.wins || []).map((q) => [...q, 4])), ...(glass || !F.dial || (F.wins || []).some((q) => q[0] <= F.dial[0] && q[0] + q[2] >= F.dial[0] + F.dial[2]) ? [] : [[...F.dial, 4]]), ...(F.win ? [[...F.win, 5]] : []), ...(F.beds || []).map((q) => q.slice(0, 5)), ...(F.edge ? [[...F.edge, 3]] : [])];
  let s = grime(P, open, lohr ? 1 : 1.25, lohr ? '#4a3a26' : '#000');
  if (!F.beds.length) s += grime(P, F.keys.concat(F.vol || []).map(([, x, y, w, h]) => [x, y, w, h, 2.4]), .9, lohr ? '#4a3a26' : '#000');
  s += (F.met || []).map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${r2(h * .86)}" rx="3" fill="#d6ae62" opacity=".17"/>`).join('');
  // in 3D a key's own picture lies on top of the dust: round the keys of a glass front it thins out first, or it would end in a straight edge
  const clear = FLAT && glass && !F.strip ? U(P) : '', near = clear && F.keys.concat(F.vol || []).map(([, x, y, w, h]) => `<rect x="${x - 8}" y="${y - 8}" width="${w + 16}" height="${h + 16}" fill="#000"/>`).join('');
  if (clear) s += `<filter id="${clear}f" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="2.6"/></filter><mask id="${clear}m" maskUnits="userSpaceOnUse" x="0" y="0" width="${F.W}" height="${F.H}"><rect width="${F.W}" height="${F.H}" fill="#fff"/><g filter="url(#${clear}f)">${near}</g></mask><g mask="url(#${clear}m)">`;
  s += dust(P, [[0, F.H - 13, F.W, 13, 110], ...(F.win ? [[F.win[0] + 6, F.win[1] + F.win[3] - 11, F.win[2] - 12, 8, 60]] : []), ...(F.strip ? [[0, F.strip - 8, F.W, 7, 55]] : [])], SEED[md] + F.W, '#fff', lohr ? .5 : 1) + (clear && '</g>');
  if (!lohr) {
    s += F.knobs.map(([x, y, d]) => rubbed(P, x - d * .95, y - d * .95, d * 1.9, d * 1.9, glass && y < y1 ? .03 : .08)).join('');
    const kx = F.keys[0][1], ky = F.keys[0][2] + F.keys[0][4], kw = Math.max(...F.keys.map((k) => k[1] + k[3])) - kx; if (!glass || F.strip) s += rubbed(P, kx - 6, ky - 2, kw + 12, Math.min(26, F.H - ky + 4), .16);
  }
  if (F.rec) { const [cx, cy, r] = F.rec; s += solid(() => `<g fill="none" stroke="#fff" filter="url(#${P}b1)">${[[.62, -40, 46, .1], [.78, 100, 30, .08], [.9, 200, 60, .07], [.7, 250, 24, .09]].map(([f, a, l, o]) => { const q = r2(r * f), t0 = a * Math.PI / 180, t1 = (a + l) * Math.PI / 180; return `<path d="M${r2(cx + q * Math.cos(t0))} ${r2(cy + q * Math.sin(t0))} A${q} ${q} 0 0 1 ${r2(cx + q * Math.cos(t1))} ${r2(cy + q * Math.sin(t1))}" stroke-width=".7" opacity="${o}"/>`; }).join('')}</g>`); }
  return s;
}
/* ------------------------------------------------------------------ S, L and Z: each player's own small, large and slim version
   Twelve machines of their own, each after what its player's maker would have built:
     Ozaki     S  a field recorder of 1979: the cassette, a needle meter, piano keys          L  a receiver: meters and dial in one lit band, the flywheel
     Vectonic  S  a personal stereo of 1984, upright: the cassette's window, a display, keys   L  a synthesizer tuner: one long display, station keys, no knob
     Lohr      S  a pocket radio, upright: drilled speaker, LCD, one disc                      L  a phonosuper: record player and radio in one, a 45 to scale
     Technix   S  a portable DAT: the tape in the glass, a cross of metal keys                 L  the cover and the display under one glass, a jog wheel, a metal strip
   Where everything lies is said once, here (strict JSON: player/3d/layout.py reads it too, and so does studio.js).
   win: the cassette's window, cas: its scale; rec: the record [x, y, r], arm: its pivot; wins: display windows; art, text, time, clock, line: what is
   playing; keys: the transport, pads: the other keys of the same kind (stations), vol: volume keys, beds: the wells they lie in,
   lamps: [the key it belongs to, x, y], card: the cover's own slot, knobs: [x, y, across] (the volume first), srcRow: the source names in the dial, labels: the print (then: 1 on the strip, 2 in a well; how far apart the letters stand).
   The slim ones (Z) follow the same idea, a hand's breadth high:
     Ozaki  a small tuner with one needle meter                  Vectonic  a car stereo: one wide fluorescent display
     Lohr   a flat pocket radio, the song's position on its scale   Technix   a car DAT player: the tape goes in through a slot in the glass
   mini: three small buttons (settings, back, close), one: title and artist on one line, song: the scale that shows the song's position,
   slot: the opening the tape goes in through, state: where the display says PLAY or PAUSE. */
const FORMDEF = /*FORMDEF*/{
"silverS": {"W":420,"H":136,"logo":[16,27],"tools":[283,14],"win":[14,36,130,88],"cas":1.1,"wins":[[154,36,152,50]],"text":[163,40,134],"time":[247,58,50],"line":[163,79,134],"met":[[314,36,92,50]],"keys":[["rew",157,98,36,24],["stop",196,98,34,24],["playpause",233,98,46,24],["ff",282,98,36,24],["heart",321,98,28,24]],"beds":[[154,95,198,30,2.5]],"lamps":[["playpause",256,91.5],["heart",335,91.5]],"knobs":[[380,110.5,27]]},
"silverL": {"W":664,"H":194,"logo":[16,27],"tools":[527,14],"tune":[414,14],"met":[[14,40,106,60],[128,40,106,60]],"dial":[242,40,408,60],"srcRow":[254,43],"wins":[[88,112,146,66]],"card":[14,112,66,66],"art":[17,115,60],"text":[95,115,133],"time":[95,149,100],"keys":[["rew",245,115,32,26],["stop",280,115,32,26],["play",315,115,44,26],["pause",362,115,32,26],["ff",397,115,32,26],["heart",432,115,30,26]],"beds":[[242,112,223,32,2.5]],"lamps":[["heart",447,107.4]],"seek":[244,156,219],"knobs":[[512,142,36],[602,142,60]],"labels":[[353.5,181.8,"POSITION","middle"],[512,181.8,"VOLUME","middle"],[602,181.8,"TUNING","middle"]]},
"black84S": {"W":190,"H":282,"logo":[14,165],"tools":[50,14],"win":[14,38,162,108],"cas":1.38,"wins":[[14,176,162,48]],"text":[23,180,144],"time":[117,198,50],"line":[23,217,144],"keys":[["rew",18,241,33,24],["playpause",55,241,50,24],["ff",109,241,33,24],["heart",146,241,26,24]],"vol":[["vol0",112,154,28,14],["vol1",144,154,28,14]],"beds":[[14,232,162,36,3],[109,151,66,20,3]],"knobs":[],"labels":[[14,27,"PX-84","start"]]},
"black84L": {"W":664,"H":179,"logo":[14,27],"tools":[524,14],"tune":[411,14],"wins":[[97,38,553,76]],"card":[14,38,76,76],"art":[17,41,70],"text":[105,43,132],"line":[105,103,132],"dial":[250,38,308,76],"step":102,"srcRow":[260,42],"bars":[577,51,65.4,17,10],"clock":[556,82,85,18],"rules":[245,563],"keys":[["rew",18,140,34,24],["stop",56,140,34,24],["play",94,140,46,24],["pause",144,140,34,24],["ff",182,140,34,24],["heart",220,140,30,24]],"pads":[["dn",270,140,34,24,"down"],["up",308,140,34,24,"up"],["p1",362,140,26,24,"1"],["p2",392,140,26,24,"2"],["p3",422,140,26,24,"3"],["p4",452,140,26,24,"4"],["p5",482,140,26,24,"5"],["p6",512,140,26,24,"6"]],"vol":[["vol0",558,140,42,24],["vol1",604,140,42,24]],"beds":[[14,123,240,45,3],[266,123,80,45,3],[358,123,184,45,3],[554,123,96,45,3]],"knobs":[],"labels":[[306,134.2,"TUNING","middle",2],[602,134.2,"VOLUME","middle",2]],"noscale":1},
"bauhausS": {"W":198,"H":292,"logo":[14,28],"tools":[61,15],"grille":{"kind":"dots","x":19,"y":46,"nx":21,"ny":12,"step":8,"r":2.1},"wins":[[14,146,170,48]],"text":[23,150,152],"time":[125,168,50],"line":[23,187,152],"keys":[["playpause",108,208,76,32],["rew",108,246,36,32],["ff",148,246,36,32]],"lamps":[["playpause",146,202.2]],"beds":[],"knobs":[[54,243,70]]},
"bauhausL": {"W":664,"H":272,"logo":[16,26],"tools":[527,15],"tune":[414,15],"rec":[132,147,105],"arm":[277,64,180],"dial":[308,42,342,76],"srcRow":[318,46],"wins":[[308,132,214,62]],"text":[318,137,194],"time":[318,172,90],"line":[408,180,104],"keys":[["rew",308,216,32,42],["stop",343,216,32,42],["play",378,216,43,42],["pause",424,216,32,42],["ff",459,216,32,42],["heart",494,216,28,42]],"beds":[],"edge":[534,229,116,18],"lamps":[["heart",508,206.1]],"knobs":[[555.4,161,38],[620.4,161,54]],"labels":[[555.4,206,"volume","middle"],[620.4,206,"tuning","middle"]]},
"datS": {"W":440,"H":106,"logo":[134,27],"tools":[303,14],"bare":1,"noled":1,"win":[12,12,108,80],"cas":1.36,"wins":[[134,36,178,56]],"text":[134,37,96],"clock":[234,40,78,22],"line":[134,84,176],"keys":[["rew",322,53,31,24],["playpause",356,53,38,24],["ff",397,53,31,24]],"vol":[["vol1",356,35,38,15],["vol0",356,80,38,15]],"beds":[],"knobs":[]},
"datL": {"W":664,"H":207,"logo":[152,27],"tools":[527,14],"tune":[414,14],"bare":1,"strip":152,"wins":[[152,38,372,106]],"art":[14,14,124],"text":[152,37,169],"spec":[332,40,96,30],"clock":[440,40,84,22],"line":[153,79,370],"dial":[152,86,372,60],"srcRow":[153,89],"keys":[["rew",16,169,40,26],["stop",60,169,40,26],["play",104,169,56,26],["pause",164,169,40,26],["ff",208,169,40,26],["heart",252,169,36,26]],"pads":[["p1",320,169,30,26,"1"],["p2",354,169,30,26,"2"],["p3",388,169,30,26,"3"],["p4",422,169,30,26,"4"],["p5",456,169,30,26,"5"],["p6",490,169,30,26,"6"]],"beds":[],"knobs":[[594,179,28],[594,97,94]],"labels":[[572,183,"VOLUME","end",1],[594,42.5,"TUNING","middle"]]},
"silverZ": {"W":462,"H":56,"logo":[14,19.4],"tools":[390,10],"mini":1,"met":[[124,8,80,40]],"wins":[[214,8,163,40]],"text":[223,10,145],"time":[318,28,50],"keys":[["rew",14,26.5,30,19],["playpause",47,26.5,38,19],["ff",88,26.5,24,19]],"beds":[[11,23.5,104,25,2.5]],"lamps":[["playpause",105,15]],"knobs":[[441,40.5,17]],"noticks":1,"labels":[[387,43.3,"VOLUME","start",0,0.8]]},
"black84Z": {"W":462,"H":56,"logo":[13,20.5],"tools":[391,9],"mini":1,"noled":1,"wins":[[92,7,242,42]],"text":[101,8.5,162],"clock":[269,11,58,13],"line":[101,43.8,162],"bars":[277,30.5,50,12,10],"keys":[["rew",344,31,31,17],["playpause",379,31,38,17],["ff",421,31,28,17]],"vol":[["vol0",15,31,30,17],["vol1",49,31,30,17]],"beds":[[341,28,111,22,3],[12,28,70,22,3]],"knobs":[],"noscale":1},
"bauhausZ": {"W":462,"H":56,"logo":[346,20.4],"tools":[390,10],"mini":1,"grille":{"kind":"dots","x":16,"y":13.6,"nx":6,"ny":5,"step":7.2,"r":1.9},"wins":[[120,8,212,23]],"text":[128,10.6,153],"one":1,"time":[274,12.4,50],"song":[120,36,212,13],"keys":[["playpause",347,30,42,19],["rew",393,30,27,19],["ff",424,30,27,19]],"lamps":[["playpause",340.2,39.5]],"beds":[],"knobs":[[87,28,40]]},
"datZ": {"W":462,"H":56,"logo":[14,45],"tools":[390,9],"mini":1,"bare":1,"noled":1,"slot":[13,8,103,18.4],"wins":[[128,6,206,44]],"text":[130,8,132],"clock":[266,10,66,17],"state":[282,32],"line":[130,46.4,200],"keys":[["rew",343,31,31,18],["playpause",377,31,40,18],["ff",420,31,31,18]],"beds":[],"knobs":[]}
}/*END*/;
const STATION_KEYS = 6;
// a brushed metal strip along the bottom, under a sheet of glass (the Technix)
/* Technix's glass sits in a frame of the strip's metal, as in 3D: 2 units wide, its upper edge catching the light */
function datFrame(P, SM, W, H, r, foot) {
  if (FLAT) return '';
  const g = U(P), t = 2, d = `${rrect(0, 0, W, H, r)}${rrect(t, t, W - 2 * t, (foot || H - t) - t, Math.max(1, r - 1.4))}`;
  return `<linearGradient id="${g}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".12" stop-color="#fff" stop-opacity=".04"/><stop offset=".8" stop-color="#000" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>` + (foot ? `<clipPath id="${g}k"><rect width="${W}" height="${foot}"/></clipPath><g clip-path="url(#${g}k)">` : '<g>') +
    `<path d="${d}" fill="url(#${P}t_${SM.face.tex})" fill-rule="evenodd"/><path d="${d}" fill="url(#${g}f)" fill-rule="evenodd"/><path d="${rrect(.35, .35, W - .7, H - .7, Math.max(0, r - .35))}" fill="none" stroke="#fff" stroke-opacity="${r2(.2 + SM.edge * .5)}" stroke-width=".5"/><path d="${rrect(t, t, W - 2 * t, (foot || H - t) - t, Math.max(1, r - 1.4))}" fill="none" stroke="#000" stroke-opacity=".7" stroke-width=".7"/></g>`;
}
function stripUnder(P, SM, W, y, H) {
  const g = U(P);
  return `<rect x="0" y="${y + 2}" width="${W}" height="${H - y - 2}" fill="url(#${P}t_${SM.face.tex})"/>
  <linearGradient id="${g}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".25" stop-color="#fff" stop-opacity=".04"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
  <rect x="0" y="${y + 2}" width="${W}" height="${H - y - 2}" fill="url(#${g}s)" filter="url(#${P}dith)"/>
  <linearGradient id="${g}h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".22" stop-color="#fff" stop-opacity=".12"/><stop offset=".38" stop-color="#fff" stop-opacity="0"/><stop offset=".72" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <rect x="0" y="${y + 2}" width="${W}" height="${H - y - 2}" fill="url(#${g}h)" filter="url(#${P}dith)"/>
  <rect x="0" y="${y}" width="${W}" height="2" fill="#000"/><rect x="0" y="${y + 2}" width="${W}" height=".9" fill="#fff" opacity=".55"/>`;
}
// the speaker behind the front (Lohr): drilled holes, or long slots. Each is a real opening: dark inside, its upper edge in
// shade, its lower edge catching the light
const grilleHoles = (g) => { const o = []; if (g.kind === 'dots') for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) o.push([g.x + i * g.step, g.y + j * g.step]); else for (let i = 0; i < g.n; i++) o.push([g.x, g.y + i * g.step]); return o; };
function grilleOf(P, g) {
  const id = U(P), dots = g.kind === 'dots', H = grilleHoles(g), one = dots ? `<circle cx="0" cy="0" r="${g.r}"` : `<rect x="0" y="0" width="${g.w}" height="${g.h}" rx="${g.h / 2}"`, d = dots ? 2 * g.r : g.h, y0 = dots ? -g.r : 0;
  return `<linearGradient id="${id}h" gradientUnits="userSpaceOnUse" x1="0" y1="${y0}" x2="0" y2="${r2(y0 + d)}"><stop offset="0" stop-color="#0c0b0a"/><stop offset=".55" stop-color="#191816"/><stop offset="1" stop-color="#34322e"/></linearGradient>
  <linearGradient id="${id}l" gradientUnits="userSpaceOnUse" x1="0" y1="${y0}" x2="0" y2="${r2(y0 + d + .8)}"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".95"/></linearGradient>
  <defs><g id="${id}o">${one} stroke="url(#${id}l)" stroke-width="1" fill="url(#${id}h)"/></g></defs>` + H.map(([x, y]) => `<use href="#${id}o" x="${r2(x)}" y="${r2(y)}"/>`).join('');
}
// a key that carries a number or an arrow of its own: the station keys and the tuning keys
function padKey(sk, P, w, h, face, lit, state = 'up') {
  if (sk.metal) return `<g${state === 'locked' ? ' opacity=".45"' : ''}>${stripKey(P, sk.metal, sk.L, w, h, '#' + face, 'up', false)}</g>`;
  if (!/^\d$/.test(face)) return softKey(P, sk.m, sk.L, w, h, face, state, lit);
  const t = state === 'down' ? 1 : 0, y = r2(h / 2 - .3 + 3.2 + (FLAT ? 0 : t - .8)), T = (c, dy = 0, x = '') => `<text ${x}x="${r2(w / 2)}" y="${r2(y + dy)}"${state === 'locked' ? ' opacity=".5"' : ''} font-family="${FONT}" font-size="${fz(9)}" font-weight="700" text-anchor="middle" fill="${c}">${face}</text>`;
  if (FLAT) return T('#d3d5d8');
  return softKey(P, sk.m, sk.L, w, h, 'blank', state, false) + T('rgba(0,0,0,.7)', 1.1, 'data-fx="1" ') + T('#cfd2d6');
}
/* the level bars of a fluorescent display: what is printed round them (r: [x, y, w, h, how many segments]) */
function barsFace(P, L, [x, y, bw, bh, n], scale, bare) {
  const B84SW = bw / n;      // as wide as the runtime draws the lit ones
  const hot = Math.round(n * 5 / 6); let s = '';
  [0, 1].forEach((r) => {
    if (scale) s += `<text x="${x - 11}" y="${r2(y + 6.4 + r * 11)}" font-family="${FONT}" font-size="${fz(7.6)}" font-weight="700" fill="${rgba(L, .8)}">${r ? 'R' : 'L'}</text>`;
    for (let i = 0; i < n; i++) s += `<rect x="${r2(x + i * B84SW)}" y="${r2(y + r * bh * 11 / 17)}" width="${r2(B84SW - 1.3)}" height="${r2(bh * 6 / 17)}" fill="${rgba(i >= hot ? B84HOT2 : L, .07)}"/>`;
  });
  if (scale && !bare) (n > 18 ? [-30, -20, -10, -3, 0, 3] : [-20, -10, 0]).forEach((d) => { s += `<text data-scale="1" x="${r2(x + (d + 33) / 39 * n * B84SW - .65)}" y="${r2(y + 32.4)}" font-family="${FONT}" font-size="${fz(6.4)}" font-weight="600" text-anchor="middle" fill="${rgba(d > 0 ? B84HOT2 : L, .78)}">${d > 0 ? '+' + d : d}</text>`; });
  return s;
}
// a station's name whole if it fits between its neighbours, else shortened: all names stand on one line
const dialW = (t, vfd) => textW(t, TS.read1, 700) + (vfd ? .6 * t.length : 0);
const dialCut = (t, w, vfd) => { if (dialW(t, vfd) <= w) return t; let u = t; while (u.length > 3 && dialW(u + '…', vfd) > w) u = u.slice(0, -1); return u.trimEnd() + '…'; };
// the station scale behind the dial window, in the player's own light; x=0 is the first station, the player slides it
function dialStripOf(sk, P, stations, vw, vh, tuned, STATION) {
  const L = sk.L, n = Math.max(1, stations.length), lcd = sk.disp === 'lcd', vfd = sk.disp === 'vfd';
  const glow = lcd ? [46, 46, 45] : mix(L, [255, 244, 220], .35);
  if (!stations.length) {
    const t = vfd ? 'TUNING IN' : lcd ? 'finding your stations…' : 'Finding your stations…';
    return `<text x="${vw / 2}" y="${vh / 2 - 1}" font-family="${TFONT}" font-size="${fz(TS.read1)}" font-weight="600" letter-spacing="${vfd ? 1 : 0}" text-anchor="middle" fill="${rgba(lcd ? [46, 46, 45] : vfd ? tintW(L, .2) : glow, .85)}">${t}</text>`;
  }
  const low = vh < 70, tickY = vh - (low ? 24 : 26), numY = vh - (low ? 5.5 : 7);
  let s = `<g transform="translate(${vw / 2} 0)">`;
  for (let i = -5; i <= (n - 1) * 10 + 5; i++) {
    const x = i * STATION / 10;
    s += vfd ? `<circle cx="${r2(x)}" cy="${tickY + 6}" r="${i % 10 ? .7 : 1.3}" fill="${rgba(L, i % 10 ? .3 : .7)}"/>`
      : `<line x1="${r2(x)}" y1="${i % 10 ? tickY + 4 : tickY}" x2="${r2(x)}" y2="${tickY + 10}" stroke="${rgba(glow, i % 10 ? .45 : .8)}" stroke-width="${i % 10 ? .55 : 1}"/>`;
  }
  stations.forEach((name, i) => {
    const x = i * STATION, on = i === tuned, nm0 = vfd ? upper(name) : lcd ? name.toLowerCase() : name, nm = dialCut(nm0, STATION - 14, vfd);
    const y = low ? 28 : vfd ? 39 : 36, col = on ? (lcd ? '#111' : rgba(tintW(vfd ? L : glow, .25), 1)) : rgba(glow, lcd ? .85 : .82);
    if (!vfd) s += `<line x1="${x}" y1="${y + 4}" x2="${x}" y2="${tickY - 2}" stroke="${rgba(glow, .3)}" stroke-width=".5"/>`;
    s += `<text x="${x}" y="${y}" font-family="${TFONT}" font-size="${fz(TS.read1)}" font-weight="${on ? 700 : 500}" letter-spacing="${vfd ? .6 : 0}" text-anchor="middle" fill="${col}"${ARABIC.test(nm) ? ' direction="rtl"' : ''}>${esc(nm)}</text>`;
    s += `<text data-scale="1" x="${x}" y="${numY}" font-family="${FONT}" font-size="${fz(7.6)}" font-weight="600" text-anchor="middle" fill="${rgba(glow, lcd ? .8 : .7)}">${i + 1}</text>`;
  });
  return s + '</g>';
}
/* the same dial on a fluorescent display (Vectonic, Technix). Its segments stand still and can only switch: three fixed places for a
   name (the middle one in brackets), and a row of dots with one bright dot where the needle would be: under the station's number, up to half a field to either side while you tune.
   A glass dial slides, a segment display switches */
const DIAL_DOTS = 61;
function dialFields(sk, P, stations, vw, vh, tuned, at, step) {
  if (!stations.length) return dialStripOf(sk, P, stations, vw, vh, tuned, step);
  const FIELD_SZ = step < 110 ? 8.8 : 9.4, L = sk.L, low = vh < 70, tickY = vh - (low ? 24 : 26), numY = vh - (low ? 5.5 : 7), y = low ? 28 : 39, wOf = (t) => (dotOK(t) ? dotW(t, FIELD_SZ) : textW(t, FIELD_SZ, 700) + .5 * t.length); let s = '';
  for (let i = 0; i < DIAL_DOTS; i++) s += `<circle cx="${r2(8 + i * (vw - 16) / (DIAL_DOTS - 1))}" cy="${tickY + 6}" r=".75" fill="${rgba(L, .3)}"/>`;
  [-1, 0, 1].forEach((k) => {
    const i = at + k, name = stations[i]; if (name == null) return;
    const x = vw / 2 + k * step, on = i === tuned, T = upper(name); let t = T; if (wOf(t) > step - 16) { while (t.length > 3 && wOf(t + '…') > step - 16) t = t.slice(0, -1); t = t.trimEnd() + '…'; }
    s += `<g data-name="${on ? 'on' : 'off'}">${dotOK(t) ? dotText(P, L, x, y, t, FIELD_SZ, on ? 1 : .6, 'middle') : skinText(sk, P, x, y, t, FIELD_SZ, 700, on ? 1 : .7, 'middle', vw, vh)}</g>`;
    s += `<text data-scale="1" x="${x}" y="${numY}" font-family="${FONT}" font-size="${fz(7.6)}" font-weight="600" text-anchor="middle" fill="${rgba(mix(L, [255, 244, 220], .35), on ? .95 : .7)}">${i + 1}</text>`;
  });
  return s;
}
/* ---- the cassette in a portable's window: the same cassette as in the deck, and a small door of the same make over it */
const WIN_DOOR = {
  silver: { frameScratch: 14, scratchK: 1.8, frame: 7, r: 4, frameStops: '<stop offset="0" stop-color="#e6e8ea"/><stop offset=".5" stop-color="#bfc3c7"/><stop offset="1" stop-color="#9ea3a8"/>', tex: 't_alu', frameTexOp: .55, tint: '#2a2018', tintOp: .1, pin: '#6c7075' },
  black84: { frameScratch: 6, frame: 8, r: 4, frameStops: '<stop offset="0" stop-color="#34363a"/><stop offset="1" stop-color="#1c1d20"/>', tex: 't_anod', frameTexOp: .5, edgeHi: .3, tint: '#0c1110', tintOp: .16, pin: '#55585d' },
};
/* lived-in: Lohr's white enamel has yellowed in years of daylight, on every size by the same amount: a little more on top, where the light fell,
   unevenly across, none of it banded. A tinted enamel yellows far less than a white one, and its keys keep their colour */
const yellowOf = (c) => COND === 'lived' && !c.dark && (c.tint ? .44 : 1);
function yellowed(P, W, H, r) {
  if (!AGE_Y) return ''; const yl = U(P), yh = U(P), o = (v) => r2(v * AGE_Y);
  return `<linearGradient id="${yl}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8963a" stop-opacity="${o(.08)}"/><stop offset="1" stop-color="#c8963a" stop-opacity="${o(.052)}"/></linearGradient><linearGradient id="${yh}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b98a30" stop-opacity="${o(.022)}"/><stop offset=".4" stop-color="#b98a30" stop-opacity="0"/><stop offset="1" stop-color="#b98a30" stop-opacity="${o(.026)}"/></linearGradient>` +
    `<rect width="${W}" height="${H}" rx="${r}" fill="url(#${yl})" filter="url(#${P}dith)"/><rect width="${W}" height="${H}" rx="${r}" fill="url(#${yh})" filter="url(#${P}dith)"/>`;
}
// the song's position on a dot display, made of the display's own dots: a row of unlit ones, two rows lit as far as the song has come, and a taller mark where it is
function dotLine(P, disp, L, w, prog, d, sc, fillC) {
  const lcd = disp === 'lcd', x0 = r2(.6 - d * (lcd ? 0 : .06)), n = Math.floor((w - x0) / d), at = Math.round((n - 2) * (prog || 0)), g = U(P), q = r2(d * .88), r = r2(d * .44), y0 = r2(3 - d);
  const dots = (id, c) => `<pattern id="${id}" x="${x0}" y="${y0}" width="${d}" height="${d}" patternUnits="userSpaceOnUse">${lcd ? `<rect width="${q}" height="${q}" fill="${c}"/>` : `<circle cx="${r2(d / 2)}" cy="${r2(d / 2)}" r="${r}" fill="${c}"/>`}</pattern>`;
  const row = (id, i, m, k = 0) => (m > 0 ? `<rect x="${r2(x0 + i * d)}" y="${r2(y0 - k * d)}" width="${r2(m * d)}" height="${r2((2 + 2 * k) * d)}" fill="url(#${id})"/>` : '');
  return dots(g + 'o', rgba(sc, lcd ? .16 : .17)) + dots(g + 'l', fillC) + dots(g + 'h', lcd ? `rgb(${LCD_INK})` : rgba(tintW(L, .4), 1)) + row(g + 'o', at + 2, n - at - 2) + row(g + 'l', 0, at) + row(g + 'h', at, 2, 1);
}
/* ---- the phonosuper: a turntable with a rubber mat, a 45 on it at the players' own scale (17.5 cm, 1.2 units per mm), the
   song's cover as its label. The light on the grooves stands still while the record turns: only the label goes round */
const REC_LAB = .513, REC_IN = .645, armGeo = (F) => { const [cx, cy, r] = F.rec, [px, py, l0] = F.arm, len = Math.hypot(l0 - 3.5, ARM_HEAD[1]), own = Math.atan2(ARM_HEAD[1], l0 - 3.5) * 180 / Math.PI, dx = cx - px, dy = cy - py, D = Math.hypot(dx, dy), base = Math.atan2(dy, dx) * 180 / Math.PI, at = (q) => r2(base - Math.acos(Math.max(-1, Math.min(1, (D * D + len * len - q * q) / (2 * D * len)))) * 180 / Math.PI - 90 - own); return { rest: 0, out: at(r * .955), end: at(r * (REC_IN + .012)) }; };
const armAngle = (F, prog) => { const g = armGeo(F); return r2(g.out + (g.end - g.out) * Math.max(0, Math.min(1, prog || 0))); };
function platterOf(P, [x, y, r]) {
  const g = U(P), R = r + 7; let s = `<circle cx="${x}" cy="${y + 2.4}" r="${R + .6}" fill="#000" opacity=".34" filter="url(#${P}b4)"/>
  <linearGradient id="${g}r" x1=".2" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#fbfbfa"/><stop offset=".4" stop-color="#b7b9ba"/><stop offset=".7" stop-color="#8b8d8e"/><stop offset="1" stop-color="#d6d7d6"/></linearGradient>
  <circle cx="${x}" cy="${y}" r="${R}" fill="url(#${g}r)"/><circle cx="${x}" cy="${y}" r="${R - 2.2}" fill="none" stroke="#000" stroke-opacity=".25" stroke-width=".7"/><circle cx="${x}" cy="${y}" r="${R - 3}" fill="#2b2b2a"/>`;
  // the vinyl: black, its grooves catching the lamp in two soft fans that stand still
  s += `<circle cx="${x}" cy="${y + .9}" r="${r + .5}" fill="#000" opacity=".5" filter="url(#${P}b1)"/><circle cx="${x}" cy="${y}" r="${r}" fill="#121213"/>`;
  const fan = (a, w, op) => { const p = (t, q) => `${r2(x + q * Math.cos(t))} ${r2(y + q * Math.sin(t))}`, A = a * Math.PI / 180, k = w * Math.PI / 180; return `<path d="M${p(A - k, 0)} L${p(A - k, r)} A${r} ${r} 0 0 1 ${p(A + k, r)}Z" fill="#fff" opacity="${op}" filter="url(#${g}f)"/>`; };
  s += `<filter id="${g}f" x="-.4" y="-.4" width="1.8" height="1.8"><feGaussianBlur stdDeviation="7"/></filter><clipPath id="${g}c"><circle cx="${x}" cy="${y}" r="${r - .6}"/></clipPath><g clip-path="url(#${g}c)">${fan(-58, 13, .26)}${fan(122, 13, .2)}${fan(-20, 6, .08)}${fan(160, 6, .07)}</g>`;
  const l0 = r * REC_IN + 1.2, gaps = [REC_IN, .965]; for (let q = l0; q < r * .96; q += 1.15) s += `<circle cx="${x}" cy="${y}" r="${r2(q)}" fill="none" stroke="#000" stroke-opacity="${r2(.2 + .16 * Math.sin(q * 1.7))}" stroke-width=".5"/>`;
  s += `<circle cx="${x}" cy="${y}" r="${r2(r * .575)}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width=".6"/><circle cx="${x}" cy="${y}" r="${r2(r * .575 + .5)}" fill="none" stroke="#fff" stroke-opacity=".07" stroke-width=".35"/>`;      // the groove that leads the needle in to the end
  gaps.forEach((q) => { s += `<circle cx="${x}" cy="${y}" r="${r2(r * q)}" fill="none" stroke="#050505" stroke-width="1.3" opacity=".75"/><circle cx="${x}" cy="${y}" r="${r2(r * q + .8)}" fill="none" stroke="#fff" stroke-width=".3" opacity=".12"/>`; });
  return s + `<circle cx="${x}" cy="${y}" r="${r - .4}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width=".6"/>`;
}
function recLabel(P, r, st) {
  const g = U(P), q = r2(r * .079);      // (the spindle: 7 mm in a label of 90)
  return `<clipPath id="${g}l"><circle cx="${r}" cy="${r}" r="${r2(r - .3)}"/></clipPath><circle cx="${r}" cy="${r}" r="${r}" fill="${st.art ? '#1c1b1a' : '#d9552b'}"/>` + (st.art ? `${artInk(P)}<image href="${esc(st.art)}" width="${2 * r}" height="${2 * r}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${g}l)" filter="url(#${P}ink)"/>`
    : `<g data-deco="1"><rect x="${r2(r * .3)}" y="${r2(r - .5)}" width="${r2(r * .42)}" height="1" fill="#fff" opacity=".7"/><text data-deco="1" x="${r}" y="${r2(r * .5)}" font-family="${F_HANK}" font-size="${r2(r * .24)}" font-weight="700" text-anchor="middle" fill="#fff">45</text><text data-deco="1" x="${r}" y="${r2(r * 1.62)}" font-family="${F_HANK}" font-size="${r2(r * .15)}" font-weight="600" text-anchor="middle" fill="#fff">nordton</text></g>`) +
    `<circle cx="${r}" cy="${r}" r="${r2(r - .3)}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width=".7"/><circle cx="${r}" cy="${r}" r="${r2(q + .9)}" fill="#0c0c0c" opacity=".8"/><radialGradient id="${g}s" cx=".4" cy=".34" r=".75"><stop offset="0" stop-color="#eceeef"/><stop offset=".45" stop-color="#a9acae"/><stop offset="1" stop-color="#55585a"/></radialGradient><circle cx="${r}" cy="${r}" r="${q}" fill="url(#${g}s)"/>`;
}
// the arm, hanging straight down from its pivot at rest: a counterweight, a slim tube, the head; or only its shadow, which has a
// layer of its own: when the needle is lifted, the arm comes nearer and its shadow falls further off (ARM_UP, placePart in the runtime)
const ARM_UP = { arm: [-1.2, -1.8, 1.025], shade: [4, 4.5, 9, 11, .62] };      // the arm: how far it moves, and how much larger; its shadow: where it falls when down, when up, and how much is left of it
const ARM_HEAD = [20, 2.74];      // its angle to the tube, and how far that brings the needle in from the tube's own line
function tonearm(P, len, shadow) {
  const g = U(P), c = 22, tone = (id, a, b, c2) => `<linearGradient id="${g}${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${a}"/><stop offset=".35" stop-color="${b}"/><stop offset="1" stop-color="${c2}"/></linearGradient>`;
  // the head stands along the groove, 20 degrees to the tube, turned round its needle (the orange mark); the tube ends in the middle of its back
  const turned = `transform="translate(${-ARM_HEAD[1]} 0) rotate(${ARM_HEAD[0]} ${c} ${len + 14.5})"`;
  const body = (f, w) => `<rect x="${c - 6.5}" y="3" width="13" height="16" rx="2.4" ${f('w')}/><rect x="${c - 1.7 - w}" y="18" width="${3.4 + 2 * w}" height="${len - 10}" rx="1.7" ${f('t')}/><g ${turned}><path d="M${c - 4.4} ${len + 6} h8.8 v17 q0 3 -3 3 h-2.8 q-3 0 -3 -3Z" ${f('h')}/><path d="M${c + 4} ${len + 10} l5.4 -2.4" ${f('l')}/></g>`;
  return tone('t', '#8f9192', '#fdfdfc', '#9b9d9e') + tone('w', '#4c4b49', '#8a8986', '#383735') + tone('h', '#d4d2cc', '#fbfaf7', '#b9b7b0') +
    (shadow ? `<g opacity=".36" filter="url(#${P}b2)">${body(() => 'fill="#000"', .4)}</g>` : body((k) => (k === 'l' ? `stroke="#a9abac" stroke-width="1.2" stroke-linecap="round" fill="none"` : `fill="url(#${g}${k})"`), 0) + `<rect x="${c - 6.5}" y="8" width="13" height=".7" fill="#000" opacity=".35"/><rect ${turned} x="${c - 2.6}" y="${len + 14}" width="5.2" height="1.1" fill="rgb(${ORANGE})"/>`);
}
function armBase(P, x, y) {
  const g = U(P);
  return `<circle cx="${x}" cy="${y + 1.6}" r="17" fill="#000" opacity=".28" filter="url(#${P}b2)"/><linearGradient id="${g}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f3ee"/><stop offset="1" stop-color="#c3c1ba"/></linearGradient><circle cx="${x}" cy="${y}" r="16" fill="url(#${g}b)"/><circle cx="${x}" cy="${y}" r="15.4" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width=".8"/><circle cx="${x}" cy="${y}" r="16" fill="none" stroke="#000" stroke-opacity=".22" stroke-width=".6"/>`;
}
/* the cover is a printed card behind the player's glass, lit by a small warm lamp above it: ink on paper, never a picture that
   shines. artInk: what the lamp and the paper make of the picture's colours. artPane: the light falling off downwards, the
   mask's dark edge and its shadow on the print. bare: no other glass is drawn over it (in 3D the studio lays its own on top) */
const artInk = (P) => `<filter id="${P}ink" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1"><feColorMatrix values=".683 .115 .012 0 0 .034 .741 .011 0 0 .032 .108 .611 0 0 0 0 0 1 0"/></filter>`;
function artPane(P, a, bare) {
  const g = U(P), e = r2(Math.max(1.6, a * .022)), edge = (n, x2, y2, o) => `<linearGradient id="${g}${n}" x1="${x2 < 0 ? 1 : 0}" y1="${y2 < 0 ? 1 : 0}" x2="${Math.max(0, x2)}" y2="${Math.max(0, y2)}"><stop offset="0" stop-color="#000" stop-opacity="${o}"/><stop offset=".38" stop-color="#000" stop-opacity="${r2(o * .36)}"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>`;
  const t = r2(e * 3.2), l = r2(e * 2.4), b = r2(e * 1.7);
  return `<radialGradient id="${g}f" gradientUnits="userSpaceOnUse" cx="${a / 2}" cy="${r2(-a * .12)}" r="${r2(a * 1.22)}"><stop offset=".12" stop-color="#ffe9c4" stop-opacity=".07"/><stop offset=".3" stop-color="#1a1208" stop-opacity="0"/><stop offset="1" stop-color="#0c0804" stop-opacity=".34"/></radialGradient><rect width="${a}" height="${a}" fill="url(#${g}f)"/>` +
    edge('t', 0, 1, .62) + edge('l', 1, 0, .46) + edge('r', -1, 0, .46) + edge('b', 0, -1, .3) +
    `<rect width="${a}" height="${t}" fill="url(#${g}t)"/><rect width="${l}" height="${a}" fill="url(#${g}l)"/><rect x="${r2(a - l)}" width="${l}" height="${a}" fill="url(#${g}r)"/><rect y="${r2(a - b)}" width="${a}" height="${b}" fill="url(#${g}b)"/>` +
    (bare && !FLAT ? glassOver(P, a, a, 0, .8) : '') + `<rect x=".5" y=".5" width="${a - 1}" height="${a - 1}" fill="none" stroke="#000" stroke-opacity=".85" stroke-width="1"/>`;
}
// the slot the cover's card stands in: a black recess with a thin frame, apart from the display
function cardSlot(P, m, x, y, w, h, bright) {
  return well(P, m, x, y, w, h, 3, '#060607') + (bright ? chamfer(P, x, y, w, h, 3, 1) : `<rect x="${x - .5}" y="${y - .5}" width="${w + 1}" height="${h + 1}" rx="3.5" fill="none" stroke="#c8ccd1" stroke-opacity=".35" stroke-width=".8"/>`);
}
/* the slot in the Technix's glass: the front edge of the tape that went in, seen through the smoked flap that closed behind it. To scale: a DAT is
   73 x 10.5 mm, at the deck's 1.4 units to a millimetre */
const tapeSlot = (P, x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#020203"/><rect x="${x - .4}" y="${y - .4}" width="${w + .8}" height="${h + .8}" rx="2.4" fill="none" stroke="#000" stroke-width=".9"/><rect x="${x + 1.6}" y="${r2(y + h + .4)}" width="${w - 3.2}" height=".5" fill="#fff" opacity=".2"/>`;
function slotTape(P, w, h, d) {
  const g = U(P), T = d.text, x0 = 3, y0 = 2.2, bw = w - 6, bh = h - 4.4;
  return `<linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".72"/><stop offset=".3" stop-color="#000" stop-opacity=".3"/><stop offset=".7" stop-color="#000" stop-opacity=".42"/><stop offset="1" stop-color="#000" stop-opacity=".78"/></linearGradient>
  <g data-deco="1"><rect x="${x0}" y="${y0}" width="${bw}" height="${bh}" rx="1.2" fill="rgb(${d.shell})"/><rect x="${x0 + 5}" y="${y0 + 1.4}" width="${bw - 10}" height="${r2(bh - 2.8)}" rx=".6" fill="${d.label}"/><rect x="${x0 + 5}" y="${y0 + 1.4}" width="9" height="${r2(bh - 2.8)}" rx=".6" fill="${d.accent}"/>
  <text data-deco="1" x="${x0 + 17.5}" y="${r2(h / 2 + 2.3)}" font-family="${T.font}" font-size="6.6" font-weight="${T.w1}" letter-spacing=".5" fill="${d.ink}">${esc(d.brand)}</text><text data-deco="1" x="${x0 + bw - 8}" y="${r2(h / 2 + 2)}" font-family="${T.font}" font-size="5.6" font-weight="${T.w2}" text-anchor="end" fill="${d.ink2}">${esc(d.type)}</text></g>
  <rect width="${w}" height="${h}" rx="2" fill="#0a0c10" opacity=".34"/><rect width="${w}" height="${h}" rx="2" fill="url(#${g})"/>
  <rect x="1" y="1.1" width="${w - 2}" height=".6" fill="#fff" opacity=".2"/><rect x="1.4" y="${r2(h * .5)}" width="${w - 2.8}" height="${r2(h * .5 - 1.2)}" fill="#fff" opacity=".035"/>`;
}
function formOf(md, form) {
  return function (o) {
    UID = 0; useFace(md); BODY_R = o.corner != null ? o.corner : null; BLEED = !!o.bleed; COND = o.condition === 'lived' ? 'lived' : 'mint'; AGE_Y = md === 'bauhaus' && yellowOf(cwOf(md, o.cw)); FLAT = !!o.d3;
    const F = FORMDEF[md + form], sk = skinOf(md, o.cw, o.screen), m = sk.m = flatMat(sk.m), SM = md === 'dat' ? sk.metal = flatMat(sk.cw.strip) : null, lohr = md === 'bauhaus', vf = VF(md);
    const bk = SM || (lohr ? enamelOf(m, sk.cw) : m), L = sk.L, st = o.state, px = o.px || 2, P = o.prefix || 'pf', W = F.W, H = F.H;
    if (F.win || F.slot) { const n = CW[md].indexOf(cwOf(md, o.cw)); if (md === 'dat') DAT_ID = DAT_FOR.dat[n] || DAT_FOR.dat[0]; else CAS_ID = CAS_FOR[md][n] || CAS_FOR[md][0]; }      // each colour's own tape, as in the deck
    const layers = [], pend = [];
    // parts made while the body is still being drawn go on top of it
    const add = (name, kind, x, y, w, h, svg, extra = {}) => { const l = Object.assign({ name, kind, x, y, w, h, svg }, extra); if (name === 'base') { layers.push(l, ...pend); pend.length = 0; } else (layers.some((q) => q.name === 'base') ? layers : pend).push(l); };
    well.n = 0;
    const { dial, wins = [], bars, edge, seek, srcRow, tools: tb, tune, win: cw, rec } = F, met = F.met || [];
    /* ---- the body, and what is cut into it or printed on it */
    let s = skinBody(sk, P, W, H, px) + (FLAT ? '' : dithDef(P));
    if (lohr && !FLAT) s += yellowed(P, W, H, br(radiusOf(md, form)));
    if (F.strip && !FLAT) s += stripUnder(P, SM, W, F.strip, H);
    if (SM) s += datFrame(P, SM, W, H, br(radiusOf(md, form)), F.strip);
    if (F.grille && !FLAT) s += grilleOf(P, F.grille);
    s += skinBrand(sk, P, ...F.logo, form === 'S' ? sk.pocket : form === 'Z' ? '' : sk.tuner); makerHit(add, md, ...F.logo);
    s += F.mini ? keyTray(P, m, tb[0] - 3, tb[1] - 2, 64) : formWell(P, m, tb);
    if (tune) s += keyTray(P, m, tune[0] - 3, tune[1] - 2, TUNE_W[0] + TUNE_W[1] + 8);
    const dialFloor = lohr ? '#f7f6f2' : '#120f0b', inWin = (r) => wins.some((w) => r[0] >= w[0] && r[1] >= w[1] && r[0] + r[2] <= w[0] + w[2] && r[1] + r[3] <= w[1] + w[3] + 3);      // does it lie in a window of its own
    if (dial && !inWin(dial)) {
      // the dial: lit glass; the scale slides behind a fixed pointer
      if (FLAT) s += lohr ? `<rect x="${dial[0]}" y="${dial[1]}" width="${dial[2]}" height="${dial[3]}" fill="#ece7da"/>` : '';
      else if (lohr) s += `<rect x="${dial[0]}" y="${dial[1]}" width="${dial[2]}" height="${dial[3]}" rx="4" fill="#f7f6f2"/><rect x="${dial[0]}" y="${dial[1]}" width="${dial[2]}" height="${dial[3]}" rx="4" fill="none" stroke="#cfcdc7" stroke-width="2"/>`;
      else {
        const glow = mix(L, [255, 244, 220], .35);
        s += well(P, m, ...dial, 4, dialFloor, `<radialGradient id="${P}dl" cx=".5" cy="1.25" r="1.1"><stop offset="0" stop-color="${rgba(glow, .55)}"/><stop offset=".55" stop-color="${rgba(L, .18)}"/><stop offset="1" stop-color="${rgba(L, .04)}"/></radialGradient><rect x="${dial[0]}" y="${dial[1]}" width="${dial[2]}" height="${dial[3]}" fill="url(#${P}dl)" filter="url(#${P}dith)"/>`) + chamfer(P, ...dial, 4, 1.6);
      }
    }
    if (!FLAT) met.forEach(([x, y, w, h], i) => { s += vuStatic(P, m, L, x, y, w, h, met.length < 2 ? '' : i ? 'R' : 'L', sk.tint) + chamfer(P, x, y, w, h, 3, 1.6); });
    if (!F.bare) wins.forEach((w) => { s += skinWindow(sk, P, ...w); });
    if (F.card && !FLAT) s += cardSlot(P, m, ...F.card, md === 'silver');
    if (FLAT && sk.id === 'black84' && form === 'L') wins.forEach(([x, y, w, h]) => add('winShade', 'still', x, y, w, h, `<rect x=".4" y=".4" width="${w - .8}" height="${h - .8}" rx="3.8" opacity=".4"/>`));      // the wide pane mirrors the room too strongly: behind the clock it must be at its blackest
    if (bars) { const t = barsFace(P, L, bars, form === 'L', F.noscale), bx = [bars[0] - 14, bars[1] - 3, bars[2] + 22, 40]; if (FLAT) add('barFace', 'still', ...bx, `<g transform="translate(${-bx[0]} ${-bx[1]})">${t}</g>`); else s += t; }      // it is light, not print
    if (F.rules) F.rules.forEach((x) => { const w = wins[0], l = `<rect x="${x}" y="${w[1] + 8}" width=".7" height="${w[3] - 16}" fill="${rgba(L, .3)}"/>`; if (FLAT) add('rule' + x, 'still', x - 1, w[1], 3, w[3], `<g transform="translate(${1 - x} ${-w[1]})">${l}</g>`); else s += l; });
    if (edge) s += edgeMeter(P, ...edge, edge[2] < 160 ? 8 : 10, 6.4);
    if (F.song) s += edgeMeter(P, ...F.song, 9, 6.4, true);
    if (F.slot && !FLAT) s += tapeSlot(P, ...F.slot);
    if (seek) s += seekStatic(P, m, ...seek, '');
    /* ---- the cassette in its window */
    if (cw) {
      const D = md === 'dat', k = F.cas, C = D ? DAT : CAS, x = r2(cw[0] + (cw[2] - C.W * k) / 2), y = r2(cw[1] + (cw[3] - C.H * k) / 2);
      if (!FLAT) s += D ? well(P, SM, ...cw, 4, '#08090a') : well(P, m, ...cw, 4, '#0a0a0b') + (md === 'silver' ? chamfer(P, ...cw, 4) : `<rect x="${cw[0] - 1.6}" y="${cw[1] - 1.6}" width="${cw[2] + 3.2}" height="${cw[3] + 3.2}" rx="5" fill="none" stroke="#c8ccd1" stroke-opacity=".35" stroke-width=".8"/>`);
      const back = D ? addDat(add, P, L, st, x, y, k, [226, 238, 255]) : addCassette(add, P, L, st, x, y, k, md === 'silver' ? null : [255, 246, 226], cw[1] + cw[3] - 1.6);
      if (!FLAT) s += back;
    }
    /* ---- the record player */
    if (rec) {
      s += solid(() => platterOf(P, rec) + armBase(P, ...F.arm));
      const [x, y, r] = rec, q = r2(r * REC_LAB), [ax, ay, len] = F.arm, rest = [ax, ay + len - 34];
      // the arm's rest: a post with a rubber fork
      s += solid(() => `<circle cx="${rest[0]}" cy="${rest[1] + 1.2}" r="9" fill="#000" opacity=".25" filter="url(#${P}b2)"/><circle cx="${rest[0]}" cy="${rest[1]}" r="8.4" fill="#efeee9"/><circle cx="${rest[0]}" cy="${rest[1]}" r="8" fill="none" stroke="#fff" stroke-width=".8"/><circle cx="${rest[0]}" cy="${rest[1]}" r="8.4" fill="none" stroke="#000" stroke-opacity=".2" stroke-width=".6"/><path d="M${rest[0] - 5} ${rest[1] - 3.2} h2.4 v6.4 h-2.4z M${rest[0] + 2.6} ${rest[1] - 3.2} h2.4 v6.4 h-2.4z" fill="#3a3937"/>`);
      add('record', 'part', x - q, y - q, 2 * q, 2 * q, recLabel(P, q, st), { origin: [q, q], rotate: st.rotL || 0, label: true });
      const up = st.heads != null ? !st.heads : !st.playing, rot = st.playing || (st.posS > 0) ? armAngle(F, st.prog) : 0;
      add('armShade', 'still', ax - 22, ay - 18, 44, len + 34, tonearm(P, len, true), { origin: [22, 18], rotate: rot, up });
      add('arm', 'part', ax - 22, ay - 18, 44, len + 34, tonearm(P, len), { origin: [22, 18], rotate: rot, up });
    }
    let inWell = null;
    (F.labels || []).forEach(([x, y, t, a, on, ls]) => { if (on !== 2) s += skinLabel(on ? Object.assign({}, sk, { m: SM }) : sk, P, x, y, t, { anchor: a, ls }); });
    /* ---- knobs, the volume first */
    F.knobs.forEach(([x, y, d], i) => { const nm = i ? 'fly' : form !== 'L' ? 'knob' : 'vol'; s += skinKnob(sk, add, P, nm, x, y, d, i ? st.flyAng || 20 : -135 + 270 * (st.vol == null ? .6 : st.vol), i ? 'knob:tune' : 'knob:vol', !i && !lohr && !F.noticks && (SM ? 'strip' : true)); });
    /* ---- the keys in their wells */
    F.beds.forEach((b) => { s += well(P, m, ...b, vf ? '#0b0c0d' : '#0e0e0f'); });
    { const lb = (F.labels || []).filter((l) => l[4] === 2); if (lb.length) { const [x0, y0] = [lb[0][0] - 40, lb[0][1] - 8], t = (dx, dy) => lb.map(([x, y, tx, a]) => skinLabel(sk, P, x - dx, y - dy, tx, { anchor: a, fill: '#b4b8bd' })).join(''); if (FLAT) inWell = ['wellText', 'still', x0, y0, W - x0, 12, t(x0, y0)]; else s += t(0, 0); } }
    const isOn = (n) => (n === 'play' && st.playing) || (n === 'playpause' && st.playing) || (n === 'pause' && !st.playing && st.posS > 0) || (n === 'heart' && st.liked), led = (n, x, y, w, on, c) => (SM ? add('led_' + n, 'part', x + w / 2 - 2.6, y - 7.6, 5.2, 5.2, glassLed(P, c || L, on)) : add('led_' + n, 'part', x + w / 2 - 3.5, y - 6, 7, 2.4, softLed(P, L, on)));
    F.keys.forEach(([n, x, y, w, h]) => { if (sk.keys === 'soft' && !F.noled) led(n, x, y, w, isOn(n), SM ? { play: [96, 255, 150], pause: [255, 176, 84], heart: [255, 128, 64] }[n] : null); add('key_' + n, 'part', x, y, w, h, skinKey(sk, P, n, w, h, st), { act: 'key:' + n }); });
    (F.lamps || []).forEach(([n, x, y]) => add('lamp_' + n, 'part', x - 4, y - 4, 8, 8, dotLamp(P, lohr ? ORANGE : L, isOn(n), lohr)));
    const nSt = (st.stations || []).length;
    (F.pads || []).forEach(([n, x, y, w, h, face]) => {
      const k = n[0] === 'p' ? +n.slice(1) - 1 : -1, there = k < 0 || k < nSt, on = k >= 0 && st.tuned === k; if (k >= 0) led('pad_' + n, x, y, w, on);
      add('pad_' + n, 'part', x, y, w, h, padKey(sk, P, w, h, face, false, there ? 'up' : 'locked'), { act: k >= 0 ? 'preset:' + k : n === 'dn' ? 'tune:-' : 'tune:+', on });
    });
    (F.vol || []).forEach(([n, x, y, w, h]) => { const ic = n === 'vol1' ? 'plus' : 'minus'; add(n, 'part', x, y, w, h, SM ? stripKey(P, SM, L, w, h, ic, 'up', false) : softKey(P, m, L, w, h, ic, 'up', false), { act: 'vol:' + (n === 'vol1' ? '+' : '-') }); });
    add('base', 'still', 0, 0, W, H, s, { d3: { kind: 'body', cards: lohr ? [...wins, edge, dial, F.song].filter(Boolean) : met.length ? met : null } });
    if (COND === 'lived') { const l = { name: 'wear', kind: 'still', x: 0, y: 0, w: W, h: H, svg: dithDef(P) + formWear(md, F, P) }; layers.splice(layers.findIndex((q) => q.name === 'base') + 1, 0, l); }
    if (inWell) add(...inWell);      // in 3D the well's floor is in deep shadow: its lettering catches the light of the front, so it lies above the picture
    if (cw) {
      (md === 'dat' ? addDat : addCassette).pending();
      if (md === 'dat') { const k = F.cas, x = r2(cw[0] + (cw[2] - DAT.W * k) / 2), y = r2(cw[1] + (cw[3] - DAT.H * k) / 2), y0 = y + 47 * k; add('mouthTape', 'part', x, y0, DAT.W * k, cw[1] + cw[3] - y0, `<g transform="translate(0 ${r2(y - y0)}) scale(${k})">${datMouth(st.mouth == null ? (st.playing ? 1 : 0) : st.mouth, FLAT)}</g>`, { clip: [0, 0, DAT.W * k, r2(cw[1] + cw[3] - y0)], mouth: [r2(y - y0), k, FLAT] }); }
      const d = WIN_DOOR[md];
      if (!FLAT) add('casWin', 'still', ...(d ? [cw[0] + .8, cw[1] + .8, cw[2] - 1.6, cw[3] - 1.6] : cw), d ? doorPanel(P, cw[2] - 1.6, cw[3] - 1.6, Object.assign({}, d, { frame: d.frame - .8, over: (cw[3] - CAS.H * F.cas) / 2 - .8, frameTex: `url(#${P}${md === 'silver' ? 't_' + m.face.tex : d.tex})` }, md === 'silver' && m.edge <= .5 ? { frameTexOp: .72, edgeHi: .4 } : null)) : glassOver(P, cw[2], cw[3], 4, 1.1) + `<rect x=".5" y=".5" width="${cw[2] - 1}" height="${cw[3] - 1}" rx="4" fill="none" stroke="#000" stroke-opacity=".6"/>`);
    }
    // in 3D the dial's own lamps, behind its lower edge: a sheet of light over the dark glass
    if (FLAT && dial && md === 'silver') { const g = mix(L, [255, 244, 220], .35); add('dialGlow', 'still', ...dial, `${dithDef(P)}<radialGradient id="${P}dl" cx=".5" cy="1.25" r="1.1"><stop offset="0" stop-color="${rgba(g, .50)}"/><stop offset=".3" stop-color="${rgba(g, .34)}"/><stop offset=".55" stop-color="${rgba(L, .17)}"/><stop offset=".8" stop-color="${rgba(L, .07)}"/><stop offset="1" stop-color="${rgba(L, .03)}"/></radialGradient><rect x=".6" y=".6" width="${dial[2] - 1.2}" height="${dial[3] - 1.2}" rx="3.6" fill="url(#${P}dl)"/>`); }
    if (FLAT) met.forEach(([x, y, w, h], i) => add('lampVu' + i, 'still', x, y, w, h, vuStatic(P, m, L, 0, 0, w, h, met.length < 2 ? '' : i ? 'R' : 'L', sk.tint, true), { d3: { kind: 'card' } }));

    /* ---- the dial */
    if (dial) {
      const [dx, dy, dw, dh] = dial, mid = dw / 2, low = dh < 70, y0 = low ? 32 : 43, step = F.step || STATION, br_ = r2(step / 2 - 1);
      if (vf) {
        const list = st.stations || [], at = Math.max(0, Math.min(list.length - 1, st.dialAt != null ? st.dialAt : st.tuned != null ? st.tuned : 0)), sp = (dw - 16) / (DIAL_DOTS - 1);      // the dots are even, and one of them stands exactly in the middle
        add('dialStrip', 'part', dx, dy, dw, dh, dialFields(sk, P, list, dw, dh, st.tuned, at, step), { clip: [0, 0, dw, dh], digital: at + 1, act: 'dial' });
        add('dialDot', 'part', dx + 8 - 3, dy + dh - (low ? 24 : 26) + 3, 6, 6, !list.length ? '' : `<circle cx="3" cy="3" r="2.4" fill="${rgba(L, .6)}" filter="url(#${P}b1)"/><circle cx="3" cy="3" r="1.4" fill="${rgba(tintW(L, .4), 1)}"/>`, { shiftX: r2(sp * (DIAL_DOTS - 1) / 2), steps: [DIAL_DOTS, sp, step] });
      } else add('dialStrip', 'part', dx, dy, dw, dh, dialStripOf(sk, P, st.stations || [], dw, dh, st.tuned, step), { clip: [0, 0, dw, dh], shiftX: -(st.dialX || 0) * step / STATION, wide: true, act: 'dial', fade: r2(Math.max(2, 100 * (dw / 2 - step * 1.5 + 11) / dw)) });      // the scale goes out of the light at both ends (the runtime's mask)
      const red = lohr ? `rgb(${ORANGE})` : '#e33a24', needle = vf
        ? `<path d="M${r2(mid - br_)} 18 h-4 V${dh - (low ? 21 : 23)} h4 M${r2(mid + br_)} 18 h4 V${dh - (low ? 21 : 23)} h-4" fill="none" stroke="${rgba(tintW(L, .2), .9)}" stroke-width="1.2"/>`
        : `<rect x="${mid - 1}" y="${y0}" width="2" height="${dh - y0 - (low ? 13 : 16)}" fill="${red}"/><path d="M${mid - 4} ${y0 - 1} h8 l-4 5z" fill="${red}"/>` + (lohr ? '' : `<rect x="${mid - 3}" y="${y0}" width="6" height="${dh - y0 - 13}" fill="#ff4a2a" opacity=".35" filter="url(#${P}b2)"/>`);
      add('dialNeedle', 'still', ...dial, needle + (FLAT || lohr || vf ? '' : glassOver(P, dw, dh, 4)));
    }
    /* ---- the meters */
    met.forEach(([x, y, w, h], i) => {
      add('needle' + i, 'part', x, y, w, h + 26, vuNeedle(P, w, h), { origin: [w / 2, h + 26], rotate: vuAngle((st.levels || [-8, -9])[i]), clip: [0, 0, w, h], behind: `M0 0H${w}V${h - 6}Q${w / 2} ${h - 10} 0 ${h - 6}Z` });
      add('vuglass' + i, 'still', x, y, w, h, glassOver(P, w, h));
    });
    if (bars) { const lv = st.levels || [-8, -9], pk = st.peaks || [lv[0] + 3, lv[1] + 3]; add('bars', 'part', bars[0], bars[1], bars[2], bars[3], b84Bars(P, lv, pk, L, bars[4], bars[2] / bars[4], bars[3]), { bars: L, segs: bars[4] }); }
    if (F.spec) { const SC = o.screen && SCREENS[o.screen] && SCREENS[o.screen].L ? SCREENS[o.screen] : SCREENS.ice; add('spec', 'part', ...F.spec, specSvg(P, SC, F.spec[2], F.spec[3], specStill(st.levels || [-8, -9])), { spec: SC }); }
    if (edge) {
      const pad = edge[2] < 160 ? 8 : 10, lv = Math.max(...(st.levels || [-8, -9])), span = edge[2] - 2 * pad;
      add('levelPointer', 'part', edge[0] + pad - 1, edge[1] + .5, 3, edge[3] - 1, edgePointer(edge[3] - 1), { shiftX: r2(vuFrac(lv) * span), pointer: { span } });
      add('levelGlass', 'still', ...edge, edgeGlass(P, edge[2], edge[3]));
    }
    if (F.song) {      // the song's position on a printed scale, from its beginning to its end; the pointer can be taken hold of
      const [x, y, w, h] = F.song, span = w - 18;
      add('songPointer', 'part', x + 8, y + .5, 3, h - 1, edgePointer(h - 1), { shiftX: r2((st.prog || 0) * span) });
      add('levelGlass', 'still', ...F.song, edgeGlass(P, w, h));
      add('hitSeek', 'hit', x, y - 3, w, h + 6, '', { act: 'seek', seek: { x0: x + 9, w: span } });
    }
    if (F.slot) add('slotTape', 'still', ...F.slot, slotTape(P, F.slot[2], F.slot[3], datOf(st)));
    /* ---- what is playing */
    const lcd = sk.disp === 'lcd', sc = lcd ? [60, 60, 58] : L, fillC = lcd ? rgba(LCD_INK, .92) : rgba(L, .85), big = sk.disp === 'vfd' ? 11 : TS.read1;
    if (F.art) {
      const [ax, ay, as] = F.art, ic = lcd ? [90, 88, 84] : L;
      add('art', 'part', ax, ay, as, as, st.art ? `${artInk(P)}<image href="${esc(st.art)}" width="${as}" height="${as}" preserveAspectRatio="xMidYMid slice" filter="url(#${P}ink)"/>` : `<rect width="${as}" height="${as}" rx="2" fill="${rgba(lcd ? [120, 118, 112] : L, .14)}"/><circle cx="${as / 2}" cy="${as / 2}" r="${r2(as * .3)}" fill="none" stroke="${rgba(ic, .45)}" stroke-width=".8"/><circle cx="${as / 2}" cy="${as / 2}" r="2" fill="${rgba(ic, .45)}"/>`, { label: true });
      add('artPane', 'still', ax, ay, as, as, artPane(P, as, md === 'dat'));
    }
    {
      const [tx, ty, tw] = F.text, tm = F.time, beside = tm && tm[1] < ty + 24, [title, artist0] = form !== 'L' || st.lyrics ? lines(st) : st.title ? [st.title, st.artist || ''] : idle(st), artist = form !== 'L' && !st.lyrics && st.title ? st.artist || '' : artist0;
      const tt = st.volShow && vf ? `VOL ${Math.round((st.vol || 0) * 100)}` : F.one && artist && st.title ? title + '  ·  ' + artist : title, t = sk.disp === 'vfd' ? upper(tt) : tt;
      const line = (v) => skinText(sk, P, ARABIC.test(t) ? tw - 1.2 : 1.2, 13.5, v, big, 600, 1, 'start', tw, 18), pan = PITCH[sk.disp], n = pan && Math.floor((tw - 1.2) / pan), ts = 8.6, dn = segN(st), tsw = SEGT_W(ts, dn);
      if (pan) add('matrix', 'still', tx, ty, tw, tm && !beside ? 52 : F.one ? 20 : 36, (panelOK(sk.disp, t) ? panelOff(P, sk.disp, L, 1.2, 13.5, n) : '') + (F.one || !panelOK(sk.disp, artist) ? '' : panelOff(P, sk.disp, L, 1.2, 29.5, beside && lcd ? Math.floor((tm[0] - tx + tm[2] - tsw - 10) / pan) : n)) + (tm && !beside && !lcd ? panelOff(P, sk.disp, L, 1.2, tm[1] - ty + 11.5, n) : ''));
      add('title', 'part', tx, ty, tw, 18, line(t), { cut: standing(t, (v) => skinW(sk, v, big, 600), tw - 6, line), clip: [0, 0, tw, 18], marquee: { textW: skinW(sk, t, big, 600), viewW: tw, rtl: ARABIC.test(t), step: dotStep(sk, t, big) }, label: true });
      const sec = st.counterLeft ? (st.durS || 0) - (st.posS || 0) : st.posS || 0, small = form !== 'L' ? fmtT(sec, st.counterLeft) : fmtT(st.posS || 0) + (st.durS ? ' / ' + fmtT(st.durS) : ''), aw = beside ? tm[0] - tx + tm[2] - Math.ceil(lcd ? tsw + 4 : skinW(sk, small, 9, 500)) - 8 : tw;      // the artist's line shares its row with the time on the small ones
      const ar = skinCut(sk, artist, 9, 500, aw - 2);
      if (!F.one) add('artist', 'part', tx, ty + 18, aw, 15, skinText(sk, P, ARABIC.test(ar) ? aw - 1.2 : 1.2, 11.5, ar, 9, 500, .8, 'start', aw, 15), { clip: [0, 0, aw, 15], label: true });
      add('hitInfo', 'hit', tx - 3, ty, aw, F.one ? 18 : 33, '', { act: 'info' });
      if (tm && lcd) add('time', 'part', tm[0], tm[1], tm[2], 15, beside ? lcdTime(P, r2(tm[2] - tsw), 2.6, sec, ts, st.counterLeft, dn) : lcdTime(P, 1.2, 2.6, st.posS, ts, false, dn) + (!st.durS ? '' : `<path d="M${r2(1.2 + tsw + 2.6)} ${2.6 + ts} l3.4 ${-ts}" stroke="rgb(${LCD_INK})" stroke-width=".95"/>` + lcdTime(P, r2(tsw + 8.2), 2.6, st.durS, ts, false, dn)), { act: 'counter', label: true });
      else if (tm) add('time', 'part', tm[0], tm[1], tm[2], 15, skinText(sk, P, beside ? r2(panelEnd(sk, tx + 1.2, tm[0] + tm[2] - .6) - tm[0]) : 1.2, 11.5, small, 9, 500, .95, beside ? 'end' : 'start', tm[2], 15), { act: 'counter', label: true });
      if (F.noled && (F.state || form === 'S')) add('stateWord', 'part', ...(F.state || [262, 65]), 50, 12, glowText(P, L, 48.6, 9, st.playing ? 'PLAY' : st.posS > 0 ? 'PAUSE' : 'STOP', 7.6, 700, .95, 'end', 1));      // (its keys have no lamps: the display says what it does)
      if (F.clock) { const [cx, cy, cwd, sz] = F.clock; add('time', 'part', cx, cy, cwd, Math.max(20, sz + 6), skinTime(sk, P, cwd, sec, st.counterLeft, sz, segN(st)), { act: 'counter', label: true }); }
    }
    if (F.line) {      // the song's position as a line of the display, which you can take hold of
      // it is made of the display's own dots: a row of unlit ones, two rows lit as far as the song has come, and a taller mark where it is
      const [x, y, w] = F.line; add('seekLine', 'part', x, y - 2, w, 6, dotLine(P, sk.disp, L, w, st.prog, PITCH[sk.disp] || dotP(big), sc, fillC), { label: true });
      add('hitSeek', 'hit', x - 4, y - 9, w + 8, 16, '', { act: 'seek', seek: { x0: x, w } });
    }
    if (!F.bare) wins.forEach((w, i) => add('dispGlass' + (i || ''), 'still', ...w, skinWindowOver(sk, P, w[2], w[3])));
    /* ---- where the stations come from: four names in the dial, one of them lit; a click on a name chooses it */
    if (srcRow) {
      const SRC = ['PLAYLISTS', 'ALBUMS', 'LIKED', 'RADIO'].filter((t) => t !== 'RADIO' || !st.noRadio); let leg = '', x = 0; const at = [];
      SRC.forEach((t0, i) => {
        const on = (st.source || 0) === i, t = lohr ? t0.toLowerCase() : t0, sz = lohr ? 8.8 : 7.6, w = textW(t, sz * SZF[FACEK], 700) + (lohr ? 0 : t.length);
        leg += `<g${on ? '' : ' data-unlit="1"'}>` + (lohr ? `<text x="${r2(x)}" y="9" font-family="${FONT}" font-size="${fz(8.8)}" font-weight="${on ? 700 : 500}" fill="${on ? '#1c1b1a' : '#77746d'}">${t}</text>` + (on ? `<rect x="${r2(x)}" y="11.6" width="${r2(w)}" height="1.2" fill="rgb(${ORANGE})"/>` : '')
          : glowText(P, vf ? L : mix(L, [255, 244, 220], .35), r2(x), 9, t, 7.6, 700, on ? 1 : .45, 'start', 1)) + '</g>'; at.push([i, x, w]); x += w + 12;
      });
      add('srcLegend', 'part', srcRow[0], srcRow[1], Math.ceil(x), 14, leg);
      at.forEach(([i, x0, w]) => add('hitSrc' + i, 'hit', srcRow[0] + x0 - 5, srcRow[1] - 3, w + 10, 19, '', { act: 'source:' + i }));
    }
    /* ---- the small keys on top: PLAYING (the dial goes to what you are hearing) and MIX (a radio mix from what is playing; not called RADIO, as one of the dial's bands is) */
    if (tune) {
      add('btnNow', 'part', tune[0], tune[1], TUNE_W[0], 14, pushBtn(P, bk, L, lohr ? 'playing' : 'PLAYING', TUNE_W[0], st.nowLit), { act: 'now' });
      add('btnRadio', 'part', tune[0] + TUNE_W[0] + 2, tune[1], TUNE_W[1], 14, pushBtn(P, bk, L, lohr ? 'mix' : 'MIX', TUNE_W[1], st.radioLit), { act: 'radio' });
    }
    if (seek) addSeek(add, P, m, ...seek, st);
    if (F.mini) {
      add('btnSet', 'part', tb[0], tb[1], 18, 14, setBtn(P, bk, !!st.drawer), { act: 'drawer' });
      add('btnRestore', 'part', tb[0] + 20, tb[1], 18, 14, winBtn(P, bk, 'restore'), { act: 'unshade' });
      add('btnClose', 'part', tb[0] + 40, tb[1], 18, 14, winBtn(P, bk, 'close'), { act: 'close' });
    } else formButtons(add, P, bk, L, tb, Object.assign({}, st, { form, model: md }), FORM_BTN);
    if (dial) add('hitDial', 'hit', dial[0], dial[1] + 18, dial[2], dial[3] - 18, '', { act: 'dial' });
    return recolor(Object.assign({ form, model: md, w: W, h: H, layers: studioForm(md, form, layers, st), mat: m, light: L, prefix: P, px, radius: br(radiusOf(md, form)) }, dial ? { dial: { x: dial[0], w: dial[2], step: F.step || STATION } } : null, rec ? { arm: armGeo(F) } : null), sk.cw.map);
  };
}
const silverS = formOf('silver', 'S'), black84S = formOf('black84', 'S'), bauhausS = formOf('bauhaus', 'S'), datS = formOf('dat', 'S');
const silverL = formOf('silver', 'L'), black84L = formOf('black84', 'L'), bauhausL = formOf('bauhaus', 'L'), datL = formOf('dat', 'L');
const silverZ = formOf('silver', 'Z'), black84Z = formOf('black84', 'Z'), bauhausZ = formOf('bauhaus', 'Z'), datZ = formOf('dat', 'Z');

/* every player and form at its default size, for the legibility check */
const LEGIB_MODELS = [['silver', 'alu', 'amber'], ['black84', 'anod', 'mint'], ['bauhaus', 'enamel', 'pearl'], ['dat', 'anod', 'mint']];
function legibilityList() {
  const out = [];
  LEGIB_MODELS.forEach(([md, mat, light]) => {
    const cap = [0, 0, 0, 0], cap2 = [0, 0, 0, 0];
    out.push({ id: md + '-M', fn: md, form: 'M', scale: 1.2, opts: { mat, light }, inset: cap });
    out.push({ id: md + '-S', fn: md + 'S', form: 'S', scale: 1.2, opts: { mat, light }, inset: cap2 });
    out.push({ id: md + '-L', fn: md + 'L', form: 'L', scale: 1.2, opts: { mat, light }, inset: cap2 });
    out.push({ id: md + '-Z', fn: md + 'Z', form: 'Z', scale: 1.2, opts: { mat, light } });
  });
  return out;
}
/* ================================================================== the feet each player stands on
   Seen from the front, two of its four feet, under the body's corners, each in its own era's way:
   Ozaki     turned aluminium feet with a black rubber sole, in the deck's own metal (1979)
   Vectonic  short round feet of satin moulded plastic, a rubber pad under each (1984)
   Lohr      no feet to see: a base set back under the body, in shadow, as on the Braun units it follows
   Technix   wide flat feet in the strip's metal on a black rubber damping ring (1989)
   Drawn in a band of its own below the body (h units tall), with the soft shadow each foot casts where it stands. */
const LEG_H = { silver: 22, black84: 19, bauhaus: 15, dat: 20 };
// from: where the lamp stands in 3D ('L', 'C', 'R'): there each foot has the light of its own place, and stands deeper in the body's shade
function legs(model, cw, w, cond, from) {
  // sized from life: the body is a 43 cm hi-fi unit, so k units make a millimetre
  const h = LEG_H[model] || 18, c = cwOf(model, cw), id = 'lg' + model, lived = cond === 'lived', k = w / 430;
  const base = hexRgb(c.bg), lt = (t) => rgb(mix(base, [255, 255, 255], t)), dk = (t) => rgb(mix(base, [0, 0, 0], t));
  const blur = (n, sd) => `<filter id="${id}${n}" x="-30%" y="-300%" width="160%" height="700%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;
  let defs = blur('s', .9);
  // the surface it stands on, in the body's shade: darkest deep under the body, fading out towards the front
  // edge of that shade and at both ends. Short and steep (several steps of grey a pixel), so it cannot band: no dither,
  // whose grain showed as speckle on a plain desktop
  const shade = (x0, x1, top, depth, a) => {
    const n = String(depth).replace('.', '_'), g = id + 'gv' + n, gh = id + 'gh' + n;
    defs += `<linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="${a}"/><stop offset=".55" stop-color="#000" stop-opacity="${r2(a * .45)}"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
      <linearGradient id="${gh}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".07" stop-color="#fff"/><stop offset=".93" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${gh}m"><rect x="${x0}" y="${top}" width="${x1 - x0}" height="${depth}" fill="url(#${gh})"/></mask>`;
    return `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${depth}" fill="url(#${g})" mask="url(#${gh}m)"/>`;
  };
  const contact = (cx, fw, y) => `<ellipse cx="${r2(cx)}" cy="${r2(y)}" rx="${r2(fw * .56)}" ry="1.3" fill="#000" opacity=".55" filter="url(#${id}s)"/>`;
  const lr = radiusOf(model, 'M'), lip = `<rect x="${lr}" y="0" width="${r2(w - 2 * lr)}" height="1.1" fill="#000" opacity=".55"/>`;     // the chassis' bottom edge, up to where its corners round off
  // a turned or brushed metal part seen from the front: light down one side, dark at the rims
  const metal = (g, col, hi) => `<linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${rgb(mix(col, [0, 0, 0], .55))}"/><stop offset=".14" stop-color="${rgb(mix(col, [0, 0, 0], .12))}"/><stop offset=".34" stop-color="${rgb(mix(col, [255, 255, 255], hi))}"/><stop offset=".5" stop-color="${rgb(mix(col, [255, 255, 255], .06))}"/><stop offset=".8" stop-color="${rgb(mix(col, [0, 0, 0], .3))}"/><stop offset="1" stop-color="${rgb(mix(col, [0, 0, 0], .62))}"/></linearGradient>`;
  const vshade = (g, top, bot) => `<linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="${top}"/><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${bot}"/></linearGradient>`;
  // lived-in: rubber turns grey and gathers dust from the shelf, most at the bottom; a nick or two where the unit was set down
  if (lived) defs += `<linearGradient id="${id}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9b09c" stop-opacity=".08"/><stop offset="1" stop-color="#b9b09c" stop-opacity=".34"/></linearGradient>`;
  const greyed = (x, y, gw, gh, rx, op = 1) => `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(gw)}" height="${r2(gh)}" rx="${rx}" fill="url(#${id}d)" opacity="${op}"/>`;
  const nick = (x, y, L, op = .55) => `<path d="M${r2(x)} ${r2(y)} l${r2(L)} .12" stroke="#fff" stroke-opacity="${op}" stroke-width=".32" stroke-linecap="round"/>`;
  let fw, fh, foot, inset = Math.round(w * .07), ground = h - 2.2;
  if (model === 'silver') {
    // turned aluminium cylinder, 40 × 15 mm: a bright chamfer at the top, fine turning rings, a black rubber ring below
    fw = r2(40 * k); fh = Math.min(h - 3.5, r2(15 * k)); const col = mix(base, [200, 202, 204], .35), rub = r2(fh * .2);
    defs += metal(id + 'm', col, lived ? .42 : .62) + vshade(id + 'v', .55, .25);
    foot = (x) => `<rect x="${x}" y="0" width="${fw}" height="${r2(fh - rub)}" fill="url(#${id}m)"/><rect x="${x}" y="0" width="${fw}" height="${r2(fh - rub)}" fill="url(#${id}v)"/>
      <rect x="${x + .4}" y="${r2(1.4)}" width="${r2(fw - .8)}" height=".45" fill="#fff" opacity="${lived ? .28 : .45}"/>
      ${[.42, .55, .68].map((f) => `<rect x="${x}" y="${r2((fh - rub) * f)}" width="${fw}" height=".22" fill="#000" opacity=".12"/>`).join('')}
      <rect x="${x + .6}" y="${r2(fh - rub)}" width="${r2(fw - 1.2)}" height="${rub}" rx=".5" fill="#141414"/><rect x="${x + .6}" y="${r2(fh - rub)}" width="${r2(fw - 1.2)}" height=".3" fill="#fff" opacity="${lived ? .05 : .1}"/>${lived ? greyed(x + .6, fh - rub, fw - 1.2, rub, .5) + nick(x + fw * .22, fh - rub - .5, 1.1) + nick(x + fw * .71, .9, .8) : ''}`;
  } else if (model === 'black84') {
    // moulded plastic, 42 × 13 mm, tapering a little towards the bottom; satin, a faint mould line; a rubber pad
    fw = r2(42 * k); fh = Math.min(h - 3.5, r2(13 * k)); const pl = c.id === 'silver84' ? [150, 154, 159] : [27, 28, 30], tp = r2(fw * .06), pad = r2(fh * .14);
    defs += metal(id + 'm', pl, c.id === 'silver84' ? .3 : .14) + vshade(id + 'v', .6, .3);
    const shape = (x) => `M${x} 0 H${r2(x + fw)} L${r2(x + fw - tp)} ${r2(fh - pad)} H${r2(x + tp)} Z`;
    foot = (x) => `<path d="${shape(x)}" fill="url(#${id}m)"/><path d="${shape(x)}" fill="url(#${id}v)"/>
      <rect x="${r2(x + tp * .5)}" y="${r2((fh - pad) * .5)}" width="${r2(fw - tp)}" height=".25" fill="#fff" opacity=".07"/>
      <rect x="${r2(x + tp + .6)}" y="${r2(fh - pad)}" width="${r2(fw - 2 * tp - 1.2)}" height="${pad}" rx=".5" fill="#0b0b0c"/>${lived ? greyed(x + tp + .6, fh - pad, fw - 2 * tp - 1.2, pad, .5) +
      // the plastic polished along the edges a hand or a cloth meets: its lower edge and its outer slope
      `<path d="M${r2(x + tp * .55)} ${r2((fh - pad) * .55)} L${r2(x + tp)} ${r2(fh - pad - .25)} H${r2(x + fw - tp)} L${r2(x + fw - tp * .55)} ${r2((fh - pad) * .55)}" fill="none" stroke="#fff" stroke-opacity="${c.id === 'silver84' ? .3 : .17}" stroke-width=".4" stroke-linejoin="round"/>` + nick(x + fw * .64, fh - pad - .3, .9) : ''}`;
  } else if (model === 'bauhaus') {
    // no feet to see: a plinth set well back under the body, in deep shade, so the body seems to float
    const x0 = Math.round(w * .09), x1 = w - x0, ph = h - 6, g = id + 'k';
    defs += `<linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151413"/><stop offset="1" stop-color="#262423"/></linearGradient><linearGradient id="${g}e" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".6"/><stop offset=".05" stop-color="#000" stop-opacity="0"/><stop offset=".95" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient>`;
    const floor = shade(x0 - 18, x1 + 18, ph - 1, 6, .42), deep = shade(x0, x1, 0, r2(ph * .6), .35);      // (before the defs are written out: each shade adds its own)
    return { h, svg: `<defs>${defs}</defs>${floor}<path d="M${x0} 0H${x1}V${ph - 2}a2 2 0 0 1 -2 2H${x0 + 2}a2 2 0 0 1 -2 -2Z" fill="url(#${g})"/><path d="M${x0} 0H${x1}V${ph - 2}a2 2 0 0 1 -2 2H${x0 + 2}a2 2 0 0 1 -2 -2Z" fill="url(#${g}e)"/>${lived ? greyed(x0, ph * .62, x1 - x0, r2(ph * .38), 0, .6) + nick(x0 + (x1 - x0) * .19, ph - 1.1, 2.2, .3) + nick(x0 + (x1 - x0) * .74, ph - 1.6, 1.5, .3) : ''}${deep}${lip}` };
  } else {
    // a damping foot of the late 80s, 46 × 14 mm: a short metal cap on a thick rubber ring
    fw = r2(46 * k); fh = Math.min(h - 3.5, r2(14 * k)); const cap = r2(fh * .55), col = mix(base, [190, 192, 196], .4);
    defs += metal(id + 'm', col, lived ? .3 : .45) + vshade(id + 'v', .5, .2) + `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#050506"/><stop offset=".35" stop-color="#1f2022"/><stop offset=".6" stop-color="#121314"/><stop offset="1" stop-color="#050506"/></linearGradient>`;
    foot = (x) => `<rect x="${x}" y="0" width="${fw}" height="${cap}" fill="url(#${id}m)"/><rect x="${x}" y="0" width="${fw}" height="${cap}" fill="url(#${id}v)"/><rect x="${x}" y=".9" width="${fw}" height=".35" fill="#fff" opacity=".35"/>
      <rect x="${r2(x + 2.5)}" y="${cap}" width="${r2(fw - 5)}" height="${r2(fh - cap)}" rx="1.2" fill="url(#${id}r)"/>${lived ? greyed(x + 2.5, cap + .4, fw - 5, fh - cap - .4, 1.2) + nick(x + fw * .3, cap - .5, 1.2) + nick(x + fw * .83, 1.1, .7) : ''}`;
  }
  const xs = [inset, r2(w - inset - fw)]; if (from) defs += `<linearGradient id="${id}u" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".6"/><stop offset=".45" stop-color="#000" stop-opacity=".26"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>`;
  // order: the shade on the surface, each foot's tight contact shadow, the feet, the chassis edge over them
  const floor = shade(inset - 6, r2(w - inset + 6), 0, r2(ground), .32);      // (before the defs are written out: it adds its own)
  return { h, svg: `<defs>${defs}</defs>${floor}${xs.map((x) => contact(x + fw / 2, fw, fh + .2)).join('')}${xs.map((x, i) => (from ? `<g style="filter:brightness(${(model === 'silver' ? { L: [.66, .5], C: [.58, .58], R: [.5, .66] } : { L: [.86, .68], C: [.77, .77], R: [.68, .86] })[from][i]})">${foot(x)}</g><rect x="${r2(x - .3)}" y="0" width="${r2(fw + .6)}" height="4" fill="url(#${id}u)"/>` : foot(x))).join('')}${lip}` };
}

G.RPE = { idle, datMouth, ARM_UP, ARM_HEAD, PINCH, TRAVEL, BAY, toBay, FORMDEF, grilleHoles, datGear, DG_LIDY: toBay([0, DG_LIDY])[1], NIP_REST, NIP_UP, NIP_PAD, legs, LEG_H, CW, CASD, CAS_FOR, CAS_LIST, DATD, DAT_FOR, DAT_LIST, DAT, DG, datMech: (...a) => inBay(datMech(...a)), datPlaces(t, pin) { const p = datPlaces(t, pin), o = {}; for (const n of ['post0', 'post1', 'roller']) o[n] = toBay(p[n]); return o; }, datTapeLen, SCREENS, legibilityList, silverS, black84S, bauhausS, datS, silverL, black84L, bauhausL, datL, silverZ, black84Z, bauhausZ, datZ, radiusOf, b84Bars, silver, black84, bauhaus, dat, SILVER, B84, BAU, DTR, STATION, SOURCES, fmtT, ARABIC, vuFrac, vuTurn, setTextW: (f) => { measureW = f; }, FACE, useFace, warmFonts, LIGHTS, MATS, CAS, composeSVG, defs, packRadii, setTextures: (t) => { TEX = t; }, setFontCSS: (c) => { FONTCSS = c; } };
})(typeof window !== 'undefined' ? window : globalThis);
