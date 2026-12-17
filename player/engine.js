/* Retro Player drawing engine.
   Pure functions that return SVG in design units. The same code draws the approval
   pictures and the running player: the player bakes the still layers into bitmaps
   once per look/size, and moves only the small part layers. */
(function (G) {
'use strict';

const LIGHTS = {
  amber: { name: 'Bulb amber', c: [255, 168, 66] },     // a small bulb behind an amber filter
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
  anod: { name: 'Black anodised', metal: true, face: { tex: 'anod' }, ink: '#c3c6ca', hi: null, engraved: false, etched: true,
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
const MODELS = {
  silver:  { name: 'Silver',      mat: 'alu',     light: 'amber', sub: 'STEREO CASSETTE DECK  SD-78',  meters: 'needle', tint: .18, keys: 'piano', counter: 'drum' },
  walnut:  { name: 'Walnut',      mat: 'walnut',  light: 'dial',  sub: 'STEREO CASSETTE DECK  W-72',   meters: 'needle', tint: .7,  keys: 'piano', counter: 'drum' },
  black84: { name: "Black '84",   mat: 'anod',    light: 'mint',  sub: 'DIGITAL CASSETTE DECK  DX-84', meters: 'bar',    keys: 'soft',  counter: 'vfd' },
  glass:   { name: 'Black glass', mat: 'glass',   light: 'dial',  sub: 'STEREO CASSETTE DECK  G-78',   meters: 'needle', tint: .92, keys: 'piano', counter: 'drum' },
  bauhaus: { name: 'Bauhaus',     mat: 'enamel',  light: 'pearl', sub: 'cassette deck',               meters: 'single', tint: .08, keys: 'flush', counter: 'drum', lower: true, plain: true },
};
function modelMat(md) {
  if (md.mat === 'enamel' && md.plain) return Object.assign({}, MATS.enamel, { accent: null, play: '#e0562a' });
  return MATS[md.mat];
}

let TEX = {};          // name -> url (data: in pictures, blob: in the player)
let FONTCSS = '';      // @font-face rules with data urls, for SVG drawn as images
const ARABIC = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;

let UID = 0;
const U = (p) => `${p}u${UID++}`;
const r2 = (n) => Math.round(n * 100) / 100;
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const FONT = `Jost,'IBM Plex Sans Arabic',sans-serif`;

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
  <linearGradient id="${p}lightTL" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
  </defs>`;
}

/* fine grain at the screen's own pixel size: 'overlay' keeps it two-sided */
const grain = (p, x, y, w, h, a) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" filter="url(#${p}grain)" opacity="${a}" style="mix-blend-mode:overlay"/>`;

/* text: engraved (light lower edge), etched (slight glow), or printed */
function txt(p, m, x, y, s, o = {}) {
  const size = o.size || 7, w = o.weight || 600, ls = o.ls == null ? 1.6 : o.ls, a = o.anchor || 'start';
  const fill = o.fill || m.ink, op = o.op == null ? 1 : o.op;
  const rtl = ARABIC.test(s);
  const base = `x="${x}" font-family="${FONT}" font-size="${size}" font-weight="${w}" letter-spacing="${rtl ? 0 : ls}" text-anchor="${a}"${rtl ? ' direction="rtl" unicode-bidi="plaintext"' : ''}`;
  let out = '';
  if (m.engraved && !o.flat) out += `<text data-fx="1" ${base} y="${r2(y + 0.55)}" fill="${m.hi}" opacity="${op}">${esc(s)}</text>`;
  if (m.under && !o.flat) out += `<text data-fx="1" ${base} y="${r2(y + 0.8)}" fill="#000" opacity="${.6 * op}">${esc(s)}</text>`;
  if (m.legendGlow && !o.flat) out += `<text ${base} y="${y}" fill="${rgba(m.legendGlow, .55 * op)}" filter="url(#${p}b1)">${esc(s)}</text>`;
  out += `<text ${base} y="${y}" fill="${fill}" opacity="${op}">${esc(s)}</text>`;
  return out;
}

/* recess: dark floor, shadowed top/left inner walls, a lip catching light below */
function well(p, m, x, y, w, h, r, floor = '#0c0c0d', inner = '') {
  const id = `${p}w${(well.n = (well.n || 0) + 1)}`;
  return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath>
  <rect x="${x - .5}" y="${y - .8}" width="${w + 1}" height="${h + 1.6}" rx="${r + .5}" fill="${m.lipDark}"/>
  <rect x="${x - .5}" y="${y + .2}" width="${w + 1}" height="${h + .9}" rx="${r + .5}" fill="${m.lip}"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${floor}"/>
  <g clip-path="url(#${id})">${inner}
   <rect x="${x - 1}" y="${y - 1}" width="${w + 2}" height="${h + 2}" rx="${r}" fill="none" stroke="#000" stroke-width="6" opacity=".95" filter="url(#${p}b2)" transform="translate(1.8 2.6)"/>
   <rect x="${x}" y="${y + h - 1}" width="${w}" height="1" fill="#fff" opacity=".07"/>
  </g>`;
}

function screw(p, m, x, y, rr = 3.1, ang = 30) {
  const c = { metal: ['#5d6166', '#c7cbcf'], black: ['#0e0e0f', '#45474b'], brass: ['#5c4316', '#d7b36a'], chrome: ['#3a3c40', '#eef0f2'] }[m.screw];
  return `<g data-edge="1"><circle cx="${x + .4}" cy="${y + .7}" r="${rr + .5}" fill="#000" opacity=".35" filter="url(#${p}b1)"/>
  <circle cx="${x}" cy="${y}" r="${rr}" fill="${c[0]}"/><circle cx="${x - .4}" cy="${y - .5}" r="${rr - .5}" fill="${c[1]}" opacity=".9"/>
  <circle cx="${x}" cy="${y}" r="${rr}" fill="url(#${p}lightTL)" opacity=".7"/>
  <g transform="rotate(${ang} ${x} ${y})"><rect x="${x - rr + .7}" y="${y - .45}" width="${2 * rr - 1.4}" height=".9" fill="#111" opacity=".85"/><rect x="${x - rr + .7}" y="${y + .45}" width="${2 * rr - 1.4}" height=".35" fill="#fff" opacity=".25"/></g></g>`;
}

/* ------------------------------------------------------------------ face / case */
function face(p, m, L, x, y, w, h, px) {
  let s = '';
  if (m.face.glass) {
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

function caseWalnut(p, W, H, fx, fy, fw, fh) {
  return `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#${p}t_walnut)"/>
  ${grain(p, 0, 0, W, H, .3)}
  <linearGradient id="${p}wbv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2b8" stop-opacity=".3"/><stop offset=".04" stop-color="#ffe2b8" stop-opacity="0"/><stop offset=".93" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>
  <rect x="0" y="0" width="${W}" height="${H}" fill="url(#${p}wbv)"/>
  <linearGradient id="${p}wsh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".3"/><stop offset=".03" stop-color="#000" stop-opacity="0"/><stop offset=".97" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
  <rect x="0" y="0" width="${W}" height="${H}" fill="url(#${p}wsh)"/>
  <linearGradient id="${p}wsn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2dc" stop-opacity=".1"/><stop offset=".5" stop-color="#fff2dc" stop-opacity="0"/></linearGradient><rect x="0" y="0" width="${W}" height="${H}" fill="url(#${p}wsn)"/>
  <rect x="0" y="0" width="${W}" height="1.2" fill="#ffe8c8" opacity=".45"/><rect x="0" y="${H - 1.2}" width="${W}" height="1.2" fill="#000" opacity=".55"/>
  <rect x="${fx - 3}" y="${fy - 3}" width="${fw + 6}" height="1" fill="#000" opacity=".35"/><rect x="${fx - 3}" y="${fy + fh + 2.4}" width="${fw + 6}" height=".8" fill="#ffe2b8" opacity=".22"/>
  <rect x="${fx - 1.5}" y="${fy - 1.5}" width="${fw + 3}" height="${fh + 3}" rx="1" fill="#1b0f06" opacity=".85"/>
  <rect x="${fx - 1}" y="${fy}" width="${fw + 2}" height="${fh + 3.5}" fill="#000" opacity=".45" filter="url(#${p}b2)"/>`;
}

/* ------------------------------------------------------------------ knob */
function knobStatic(p, m, cx, cy, d, scaleTicks) {
  const R = d / 2;
  let s = `<circle cx="${cx + 2}" cy="${cy + 3.5}" r="${R + 1}" fill="#000" opacity=".45" filter="url(#${p}b4)"/>
  <circle cx="${cx + .6}" cy="${cy + 1.2}" r="${R + .3}" fill="#000" opacity=".55" filter="url(#${p}b1)"/>`;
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
  const k = m.knob, fr = R * .74;
  let s = `<circle cx="${R}" cy="${R}" r="${R}" fill="url(#${p}lightTL)" opacity=".9"/>
  <circle cx="${R + .3}" cy="${R + .8}" r="${fr + .6}" fill="#000" opacity=".5" filter="url(#${p}b1)"/>`;
  if (k.face === 'cap') {
    s += `<radialGradient id="${p}cap" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="${k.capC[0]}"/><stop offset="1" stop-color="${k.capC[1]}"/></radialGradient>
    <circle cx="${R}" cy="${R}" r="${fr}" fill="url(#${p}cap)"/>${k.insert ? `<circle cx="${R}" cy="${R}" r="${fr * .55}" fill="none" stroke="${k.insert}" stroke-width="1.2" opacity=".85"/>` : `<ellipse cx="${R - fr * .3}" cy="${R - fr * .4}" rx="${fr * .42}" ry="${fr * .2}" fill="#fff" opacity=".16" transform="rotate(-35 ${R - fr * .3} ${R - fr * .4})" filter="url(#${p}b1)"/>`}`;
  } else if (k.face === 'bakelite') {
    s += `<radialGradient id="${p}bak" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#7a5a44"/><stop offset=".55" stop-color="#3a2a1f"/><stop offset="1" stop-color="#1f1610"/></radialGradient>
    <circle cx="${R}" cy="${R}" r="${fr}" fill="url(#${p}bak)"/><ellipse cx="${R - fr * .32}" cy="${R - fr * .42}" rx="${fr * .38}" ry="${fr * .2}" fill="#fff" opacity=".28" transform="rotate(-35 ${R - fr * .32} ${R - fr * .42})" filter="url(#${p}b1)"/>`;
  } else {
    s += `<image href="${TEX[k.face]}" x="${R - fr}" y="${R - fr}" width="${2 * fr}" height="${2 * fr}"/>`;
    if (k.chamfer) s += `<circle cx="${R}" cy="${R}" r="${fr - .4}" fill="none" stroke="#e9ecef" stroke-width=".8" opacity=".75"/>`;
  }
  s += `<circle cx="${R}" cy="${R}" r="${fr}" fill="none" stroke="#000" stroke-width=".6" opacity=".45"/>`;
  return s;
}
function knobPointer(p, m, R) {
  const fr = R * .74;
  return `<rect x="${R - 1}" y="${R - fr + 2.5}" width="2" height="${fr * .42}" rx="1" fill="${m.knob.pointer}"/>
  <rect x="${R - 1}" y="${R - fr + 2.5 + fr * .42}" width="2" height=".6" fill="#fff" opacity=".35"/>`;
}

/* ------------------------------------------------------------------ keys */
const ICON = {
  rew: 'M11.5 6v12L3 12zM20.5 6v12L12 12z', ff: 'M3.5 6v12l8.5-6zM12.5 6v12L21 12z', stop: 'M6.5 6.5h11v11h-11z',
  play: 'M8 5.5v13l10.5-6.5z', eject: 'M12 4.5 3.5 14h17zM3.5 16.5h17V19h-17z', minus: 'M5 10.8h14v2.4H5z', plus: 'M10.8 5h2.4v5.8H19v2.4h-5.8V19h-2.4v-5.8H5v-2.4h5.8z', pause: 'M7 5.5h3.6v13H7zM13.4 5.5H17v13h-3.6z',
  heart: 'M12 20.3 10.6 19C5.4 14.4 2 11.3 2 7.6 2 4.6 4.4 2.3 7.3 2.3c1.7 0 3.3.8 4.7 2 1.4-1.2 3-2 4.7-2 2.9 0 5.3 2.3 5.3 5.3 0 3.7-3.4 6.8-8.6 11.4z',
  heartO: 'M12 20.3 10.6 19C5.4 14.4 2 11.3 2 7.6 2 4.6 4.4 2.3 7.3 2.3c1.7 0 3.3.8 4.7 2 1.4-1.2 3-2 4.7-2 2.9 0 5.3 2.3 5.3 5.3 0 3.7-3.4 6.8-8.6 11.4zM12 17.6c4.6-4.1 7.6-6.9 7.6-10 0-1.9-1.4-3.3-3.3-3.3-1.4 0-2.8.9-3.3 2.2h-2C10.5 5.2 9.1 4.3 7.7 4.3 5.8 4.3 4.4 5.7 4.4 7.6c0 3.1 3 5.9 7.6 10z',
};
/* state: 'up' | 'down' (latched) | 'locked' */
function key(p, m, L, w, h, icon, state, lit) {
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
   <rect x="0" y="0" width="${w}" height="${top}" rx="1.8" fill="url(#${sh})"/>
   <rect x="0" y="${top}" width="${w}" height="${lip}" rx="1.6" fill="${fill}"/>
   <rect x="0" y="${top}" width="${w}" height="${lip}" rx="1.6" fill="url(#${lp})"/>
   <rect x=".4" y="${top - .1}" width="${w - .8}" height=".55" fill="#fff" opacity="${k.soft ? .16 : .55}"/>
   <rect x="0" y="0" width="${w}" height=".8" rx=".4" fill="#fff" opacity="${down ? .25 : (k.soft ? .16 : .8)}"/>
   <rect x="0" y="0" width=".7" height="${kh}" fill="#fff" opacity="${k.soft ? .06 : .22}"/>
   <rect x="${w - .8}" y="0" width=".8" height="${kh}" fill="#000" opacity=".28"/>`;
  if (k.acrylic) s += `<rect x="0" y="0" width="${w}" height="${top}" rx="1.6" fill="url(#${p}lightTL)" opacity=".22"/><rect x=".5" y=".5" width="${w - 1}" height="${kh - 1}" rx="1.4" fill="none" stroke="#fff" stroke-opacity=".12"/>`;
  if (k.gloss) s += `<rect x="1.2" y="1" width="${w - 2.4}" height="${top * .42}" rx="1.4" fill="#fff" opacity=".24"/>`;
  const ic = 10, ix = w / 2 - ic / 2, iy = top / 2 - ic / 2 + .3;
  const col = lit ? rgba(L, 1) : k.icon;
  if (k.iconHi && !lit) s += `<g transform="translate(${ix} ${iy + .6}) scale(${ic / 24})"><path d="${ICON[icon]}" fill="${k.iconHi}"/></g>`;
  s += `<g transform="translate(${ix} ${iy}) scale(${ic / 24})" opacity="${locked ? .3 : 1}"><path d="${ICON[icon]}" fill="${col}"/></g>`;
  if (lit) s += `<g transform="translate(${ix} ${iy}) scale(${ic / 24})" filter="url(#${p}b2)" opacity=".8"><path d="${ICON[icon]}" fill="${rgba(L, 1)}"/></g>`;
  if (down) s += `<rect x="0" y="0" width="${w}" height="${kh}" rx="1.8" fill="#000" opacity=".1"/>`;
  return s + '</g>';
}

/* ------------------------------------------------------------------ three-position slide switch */
function switchStatic(p, m, x, y) {
  const w = 52;
  let s = well(p, m, x + 1, y + 3, w - 2, 5, 2.5, '#0a0a0b');
  for (let i = 0; i < 3; i++) s += `<circle cx="${r2(x + 7.2 + i * 18.8)}" cy="${y + 13.2}" r=".75" fill="${m.ink}" opacity=".7"/>`;
  return s;
}
function switchLabels(p, m, L, labels, sel) {
  return labels.map((t, i) => t ? txt(p, m, 7.2 + i * 18.8, 6, t, { size: i === sel ? 5.4 : 5.2, anchor: 'middle', ls: .4, weight: i === sel ? 700 : 500, op: i === sel ? 1 : .6 }) : '').join('');
}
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
  const lp = U(p);
  // a pale light reads as off on a pale panel: give its lens the warm core of a real bulb
  const sat = Math.max(...L0) - Math.min(...L0), L = sat < 90 ? mix(L0, [255, 176, 80], .45) : L0;
  return `${on ? `<circle cx="6" cy="6" r="6" fill="${rgba(L, .4)}" filter="url(#${p}b4)"/><circle cx="6" cy="6" r="4.4" fill="${rgba(L, .6)}" filter="url(#${p}b2)"/>` : ''}
  <circle cx="6" cy="6.4" r="3.6" fill="#000" opacity=".5"/><circle cx="6" cy="6" r="3.4" fill="#1b1b1d"/><circle cx="6" cy="6" r="3.4" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width=".35"/>
  <radialGradient id="${lp}" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="${on ? '#fff' : '#6b6560'}"/><stop offset=".45" stop-color="${on ? rgba(L, 1) : '#3b3631'}"/><stop offset="1" stop-color="${on ? rgba(L, .6) : '#221f1c'}"/></radialGradient>
  <circle cx="6" cy="6" r="2.6" fill="url(#${lp})"/><ellipse cx="5.1" cy="4.9" rx="1" ry=".6" fill="#fff" opacity="${on ? .85 : .35}"/>`;
}

/* ------------------------------------------------------------------ VU meter */
function vuStatic(p, m, L, x, y, w, h, label, tint = .18) {
  const paper = mix([246, 238, 216], L, tint), deep = mix([226, 210, 170], L, Math.min(1, tint + .04));
  const cx = w / 2, cy = h + 26, R = h + 18;
  const pos = (v) => -120 + 60 * Math.pow((v + 20) / 23, 1.55);
  const pt = (r, a) => [r2(cx + r * Math.cos(a * Math.PI / 180)), r2(cy + r * Math.sin(a * Math.PI / 180))];
  const arc = (r, a0, a1) => { const [x0, y0] = pt(r, a0), [x1, y1] = pt(r, a1); return `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`; };
  let inner = `<radialGradient id="${p}vu${label}" cx=".5" cy="1.15" r="1.05"><stop offset="0" stop-color="rgb(${mix(paper, [255, 255, 255], .5)})"/><stop offset=".5" stop-color="rgb(${paper})"/><stop offset="1" stop-color="rgb(${deep})"/></radialGradient>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}vu${label})"/>
  <radialGradient id="${p}vub${label}" cx=".5" cy=".95" r=".75"><stop offset="0" stop-color="${rgba(mix([255, 214, 140], L, Math.max(.3, tint)), .45)}"/><stop offset=".6" stop-color="${rgba(mix([255, 196, 110], L, Math.max(.35, tint)), .12)}"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}vub${label})"/>
  <radialGradient id="${p}vuv${label}" cx=".5" cy=".7" r=".85"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#2a1a06" stop-opacity=".38"/></radialGradient><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}vuv${label})"/>
  <linearGradient id="${p}vud${label}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1c08" stop-opacity=".55"/><stop offset=".26" stop-color="#3a2a10" stop-opacity="0"/></linearGradient><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}vud${label})"/><g transform="translate(${x} ${y})">
  <path d="${arc(R - 12, pos(-20), pos(0))}" stroke="#2b2925" stroke-width=".7" fill="none"/>
  <path d="${arc(R - 13.4, pos(0), pos(3))}" stroke="#c2321f" stroke-width="2.6" fill="none"/>`;
  [-20, -10, -7, -5, -3, 0, 3].forEach((v) => {
    const a = pos(v), [x0, y0] = pt(R - 12, a), [x1, y1] = pt(R - 16.5, a), [tx, ty] = pt(R - 5, a);
    const c = v > 0 ? (tint > .5 ? '#560a03' : '#b02a18') : (tint > .5 ? '#0c1a33' : '#2b2925');
    inner += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="${c}" stroke-width=".7"/>`;
    if ([-20, -10, -5, 0, 3].includes(v)) inner += `<text data-scale="1" x="${tx}" y="${r2(ty + 2.3)}" font-size="${w < 80 ? 5.6 : 6.4}" font-weight="600" text-anchor="middle" font-family="${FONT}" fill="${c}">${v > 0 ? '+' + v : v}</text>`;
  });
  inner += `<text x="${cx}" y="${h - 11.5}" font-size="8" font-weight="700" letter-spacing=".6" text-anchor="middle" font-family="${FONT}" fill="#2b2925">VU</text>
  <text x="${cx + 16}" y="${h - 11.5}" font-size="7.6" font-weight="600" font-family="${FONT}" fill="${tint > .5 ? '#0c1a33' : '#5c4e33'}">${label}</text>
  <path d="M0 ${h - 6} Q${cx} ${h - 10} ${w} ${h - 6} L${w} ${h} L0 ${h}Z" fill="#1d1c1b"/></g>`;
  return well(p, m, x, y, w, h, 3, '#000', inner);
}
/* needle part: a box w x (h+26) pivoting at the bottom centre; angle in degrees */
function vuNeedle(p, w, h) {
  const cx = w / 2, cy = h + 26, R = h + 18;
  return `<line x1="${cx + 1.2}" y1="${cy}" x2="${cx + 1.2}" y2="${cy - R + 7}" stroke="#3a2a00" stroke-opacity=".2" stroke-width="1.3" filter="url(#${p}b1)"/>
  <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - R + 8}" stroke="#161514" stroke-width=".75"/>
  <line x1="${cx}" y1="${cy - R + 18}" x2="${cx}" y2="${cy - R + 8}" stroke="#b8281a" stroke-width=".85"/>`;
}
const vuAngle = (db) => 90 - 120 + 60 * Math.pow(Math.max(0, Math.min(23.5, db + 20)) / 23, 1.55) + 0; // rotate from vertical
function displayGlassOver(p, w, h, r = 4) {
  const id = U(p);
  return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="1.6" height="1.6"><rect width="1.6" height="1.6" fill="none"/><path d="M0 .8H1.6M.8 0V1.6" stroke="#000" stroke-width=".28" opacity=".5"/></pattern>
  <rect width="${w}" height="${h}" rx="${r}" fill="url(#${id})" opacity=".55"/>` + glassOver(p, w, h, r);
}
function glassOver(p, w, h, r = 3) {
  const g = U(p);
  return `<linearGradient id="${g}" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".5" stop-color="#fff" stop-opacity=".05"/><stop offset=".52" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <path d="M0 0 H${w} V${h * .3} Q${w * .5} ${h * .42} 0 ${h * .64}Z" fill="url(#${g})"/>
  <path d="M${w * .72} 0 H${w * .8} L${w * .58} ${h} H${w * .52}Z" fill="#fff" opacity=".045"/>
  <rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${r}" fill="none" stroke="#fff" stroke-opacity=".16"/>
  <rect x="1" y="1.1" width="${w - 2}" height=".6" rx=".3" fill="#fff" opacity=".35"/>`;
}

/* the cassette door: frame, window, finger notch, hinge. It tilts open on Eject (the player animates it) */
function doorPanel(P, w, h, o) {
  const f = o.frame || 9, r = o.r || 5, ri = Math.max(2, r - 2), id = U(P), notchW = Math.min(36, w * .2);
  const win = `M${f + ri} ${f}H${w - f - ri}A${ri} ${ri} 0 0 1 ${w - f} ${f + ri}V${h - f - ri}A${ri} ${ri} 0 0 1 ${w - f - ri} ${h - f}H${f + ri}A${ri} ${ri} 0 0 1 ${f} ${h - f - ri}V${f + ri}A${ri} ${ri} 0 0 1 ${f + ri} ${f}Z`;
  const outer = `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
  let s = `<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1">${o.frameStops}</linearGradient>
  <path d="${outer}${win}" fill="url(#${id}f)" fill-rule="evenodd"/>`;
  if (o.frameTex) s += `<path d="${outer}${win}" fill="${o.frameTex}" fill-rule="evenodd" opacity="${o.frameTexOp || .5}"/>`;
  // light on the frame's top and outer edges, shadow cast onto the tape below the frame's inner top edge
  s += `<path d="${outer}" fill="none" stroke="#fff" stroke-opacity="${o.edgeHi == null ? .55 : o.edgeHi}" stroke-width=".8"/>
  <path d="${win}" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="1"/>
  <rect x="${f}" y="${f}" width="${w - 2 * f}" height="3" fill="#000" opacity=".28" filter="url(#${P}b1)"/>`;
  // the window glass, tinted
  s += `<path d="${win}" fill="${o.tint || '#1a1410'}" opacity="${o.tintOp == null ? .14 : o.tintOp}"/><g transform="translate(${f} ${f})">${glassOver(P, w - 2 * f, h - 2 * f, ri)}</g>`;
  // finger notch, centred at the top of the frame
  s += `<rect x="${(w - notchW) / 2}" y="${f * .22}" width="${notchW}" height="${Math.max(3, f * .42)}" rx="${Math.max(1.5, f * .21)}" fill="#000" opacity=".5"/>
  <rect x="${(w - notchW) / 2}" y="${f * .22 + Math.max(3, f * .42) - .7}" width="${notchW}" height=".7" rx=".35" fill="#fff" opacity="${o.edgeHi == null ? .5 : o.edgeHi}"/>`;
  // hinge: the seam along the bottom edge and its two pins
  s += `<rect x="${r}" y="${h - 1.6}" width="${w - 2 * r}" height=".8" fill="#000" opacity=".5"/>
  ${[w * .18, w * .82].map((x) => `<rect x="${r2(x - 6)}" y="${h - 3.4}" width="12" height="2.6" rx="1.2" fill="${o.pin || '#3a3c40'}"/><rect x="${r2(x - 6)}" y="${h - 3.4}" width="12" height=".7" rx=".35" fill="#fff" opacity=".35"/>`).join('')}`;
  return s;
}

/* ------------------------------------------------------------------ fluorescent bar meters (Black '84) */
const BAR = { n: 24, lo: -40, hi: 6 };
const barIndex = (db) => Math.max(0, Math.min(BAR.n, Math.round((db - BAR.lo) / (BAR.hi - BAR.lo) * BAR.n)));
function barGeom(w) { const x0 = 16, span = w - x0 - 8, sw = span / BAR.n; return { x0, sw, segW: sw - 1.3 }; }
function barMeterStatic(P, m, L, x, y, w, h) {
  const g = barGeom(w);
  let inner = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#050807"/>`;
  [0, 1].forEach((r) => {
    const yy = y + 10 + r * 15;
    inner += `<text x="${x + 6}" y="${yy + 6}" font-family="${FONT}" font-size="5.4" font-weight="700" fill="${rgba(L, .55)}">${r ? 'R' : 'L'}</text>`;
    for (let i = 0; i < BAR.n; i++) inner += `<rect x="${r2(x + g.x0 + i * g.sw)}" y="${yy}" width="${r2(g.segW)}" height="7" rx=".5" fill="${rgba(L, .07)}"/>`;
  });
  [-40, -30, -20, -10, -6, -3, 0, 3, 6].forEach((v) => {
    const i = barIndex(v) - .5, tx = x + g.x0 + i * g.sw + g.segW / 2;
    inner += `<text x="${r2(tx)}" y="${y + 44}" font-family="${FONT}" font-size="4.3" font-weight="600" text-anchor="middle" fill="${rgba(L, v > 0 ? .75 : .5)}">${v > 0 ? '+' + v : v}</text>`;
  });
  inner += `<text x="${x + w - 7}" y="${y + 7.2}" font-family="${FONT}" font-size="4" font-weight="600" letter-spacing=".8" text-anchor="end" fill="${rgba(L, .45)}">PEAK HOLD</text>`;
  return well(P, m, x, y, w, h, 3, '#050807', inner);
}
function barMeterLit(P, L, w, levels, peaks) {
  const g = barGeom(w); let s = '';
  [0, 1].forEach((r) => {
    const yy = 10 + r * 15, n = barIndex(levels[r]), pk = barIndex(peaks ? peaks[r] : levels[r] + 3);
    const seg = (i, a) => {
      const hot = i >= barIndex(0), c = hot ? mix(L, [255, 255, 255], .35) : L;
      return `<rect x="${r2(g.x0 + i * g.sw)}" y="${yy}" width="${r2(g.segW)}" height="7" rx=".5" fill="${rgba(c, a)}"/>`;
    };
    let glow = '';
    for (let i = 0; i < n; i++) { s += seg(i, .95); }
    if (pk > n) s += seg(pk - 1, .9);
    glow = `<rect x="${g.x0}" y="${yy - 1}" width="${r2(n * g.sw)}" height="9" fill="${rgba(L, .35)}" filter="url(#${P}b2)"/>`;
    s = glow + s;
  });
  return s;
}

/* ------------------------------------------------------------------ segment digits, as on a fluorescent display */
const SEG7 = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function segDigit(L, x, y, d, sz, on = 1) {
  const w = sz * .55, h = sz, t = sz * .12, segs = {
    a: [t, 0, w - 2 * t, t], d: [t, h - t, w - 2 * t, t], g: [t, h / 2 - t / 2, w - 2 * t, t],
    f: [0, t, t, h / 2 - 1.5 * t], b: [w - t, t, t, h / 2 - 1.5 * t], e: [0, h / 2 + t / 2, t, h / 2 - 1.5 * t], c: [w - t, h / 2 + t / 2, t, h / 2 - 1.5 * t] };
  let s = `<g transform="translate(${r2(x)} ${r2(y)}) skewX(-7)">`;
  for (const [k, r] of Object.entries(segs)) {
    const lit = on && SEG7[d] && SEG7[d].includes(k);
    s += `<rect x="${r2(r[0])}" y="${r2(r[1])}" width="${r2(r[2])}" height="${r2(r[3])}" rx="${r2(t / 2)}" fill="${lit ? rgba(mix(L, [255, 255, 255], .2), 1) : rgba(L, .07)}"/>`;
  }
  return s + '</g>';
}
function segTime(P, L, x, y, sec, sz) {
  sec = Math.max(0, Math.floor(sec || 0));
  const dg = [Math.floor(sec / 600) % 10, Math.floor(sec / 60) % 10, Math.floor(sec % 60 / 10), sec % 10];
  let s = '', cx = x;
  dg.forEach((d, i) => { s += segDigit(L, cx, y, d, sz); cx += sz * .72; if (i === 1) { s += `<rect x="${r2(cx + sz * .02)}" y="${r2(y + sz * .28)}" width="${r2(sz * .12)}" height="${r2(sz * .12)}" fill="${rgba(L, 1)}"/><rect x="${r2(cx - sz * .02)}" y="${r2(y + sz * .62)}" width="${r2(sz * .12)}" height="${r2(sz * .12)}" fill="${rgba(L, 1)}"/>`; cx += sz * .3; } });
  return `<g filter="url(#${P}b1)" opacity=".55">${s}</g>${s}`;
}

/* ------------------------------------------------------------------ soft-touch keys (Black '84): flat, quiet, a small lamp above each */
function softKey(p, m, L, w, h, icon, state, lit) {
  const down = state === 'down', locked = state === 'locked', t = down ? .9 : 0, g = U(p);
  return `<rect x=".6" y="1.4" width="${w - 1.2}" height="${h}" rx="2.2" fill="#000" opacity=".6" filter="url(#${p}b1)"/>
  <g transform="translate(0 ${t})">
  <linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2e31"/><stop offset=".5" stop-color="#1d1e21"/><stop offset="1" stop-color="#141517"/></linearGradient>
  <rect x="0" y="0" width="${w}" height="${h - t}" rx="2.2" fill="url(#${g})"/>
  <rect x=".4" y=".3" width="${w - .8}" height=".7" rx=".35" fill="#fff" opacity="${down ? .1 : .22}"/>
  <rect x="0" y="${h - t - 1.2}" width="${w}" height="1.2" rx=".6" fill="#000" opacity=".5"/>
  <g transform="translate(${w / 2 - 4.2} ${(h - t) / 2 - 4.4}) scale(${8.4 / 24})" opacity="${locked ? .3 : 1}"><path d="${ICON[icon]}" fill="${lit ? rgba(L, 1) : '#c9ccd1'}"/></g></g>`;
}
function softLed(p, L, on) {
  return `<rect x="0" y="0" width="7" height="2.4" rx=".6" fill="#0a0b0c"/><rect x=".6" y=".5" width="5.8" height="1.4" rx=".4" fill="${on ? rgba(L, 1) : rgba(L, .12)}"/>${on ? `<rect x="-1.5" y="-1.2" width="10" height="4.8" rx="2" fill="${rgba(L, .45)}" filter="url(#${p}b1)"/>` : ''}`;
}

/* ------------------------------------------------------------------ flush keys (Bauhaus): square, level with the face, one in colour */
function flushKey(p, m, w, h, icon, state, accent, isz = 9.2) {
  const down = state === 'down', locked = state === 'locked', fill = accent || '#e9e3d6', ink = accent ? '#fff6ec' : '#4a382a', g = U(p);
  return `<rect x="-.6" y="-.6" width="${w + 1.2}" height="${h + 1.2}" rx="1.4" fill="#000" opacity=".22"/>
  <linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${down ? 0 : .16}"/><stop offset="1" stop-color="#000" stop-opacity="${down ? .16 : .06}"/></linearGradient>
  <rect x="0" y="0" width="${w}" height="${h}" rx="1.2" fill="${fill}"/>
  <rect x="0" y="0" width="${w}" height="${h}" rx="1.2" fill="url(#${g})"/>
  ${down ? `<rect x=".6" y=".6" width="${w - 1.2}" height="1.4" fill="#000" opacity=".12"/>` : `<rect x=".5" y=".4" width="${w - 1}" height=".6" fill="#fff" opacity=".5"/>`}
  <g transform="translate(${r2(w / 2 - isz / 2)} ${r2(h / 2 - isz / 2)}) scale(${r2(isz / 24)})" opacity="${locked ? .3 : 1}"><path d="${ICON[icon]}" fill="${ink}"/></g>`;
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
  [9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].forEach((d, i) => { s += `<text x="${(dw - 1.2) / 2}" y="${r2(i * dh + dh * .74)}" font-family="${FONT}" font-size="12" font-weight="600" text-anchor="middle" fill="#eee8da">${d}</text>`; });
  return s;
}
function drumShade(dw, dh) {
  const id = U('dsh');
  return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".85"/><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></linearGradient><rect width="${dw - 1.2}" height="${dh}" fill="url(#${id})"/>`;
}

/* ------------------------------------------------------------------ the compact cassette (drawn in millimetres) */
const CAS = { W: 100.4, H: 63.8, hubL: [28.8, 27.6], hubR: [71.6, 27.6], hubR0: 10.6, packMax: 23.4, win: [20.5, 18.2, 59.4, 18.8] };
function packRadii(prog) {
  const a = CAS.hubR0 ** 2, b = CAS.packMax ** 2;
  return [Math.sqrt(a + (1 - prog) * (b - a)), Math.sqrt(a + prog * (b - a))];
}
/* reel part: drawn around (R,R) where R = packMax; pack scaled by the player */
function reelPack(p) {
  const R = CAS.packMax, pk = U(p);
  return `<radialGradient id="${pk}" cx=".5" cy=".5" r=".5"><stop offset=".40" stop-color="#2c1b10"/><stop offset=".78" stop-color="#4a2f1b"/><stop offset=".97" stop-color="#5c3b22"/><stop offset="1" stop-color="#24160c"/></radialGradient>
  <circle cx="${R}" cy="${R}" r="${R}" fill="url(#${pk})"/>
  ${Array.from({ length: 22 }, (_, i) => `<circle cx="${R}" cy="${R}" r="${r2(R * (.46 + i * .0245))}" fill="none" stroke="${i % 3 ? '#000' : '#a07450'}" stroke-width=".14" opacity="${i % 3 ? .14 : .2}"/>`).join('')}
  <path d="M${R - R * .7} ${R - R * .55} A${R * .9} ${R * .9} 0 0 1 ${R + R * .55} ${R - R * .75}" fill="none" stroke="#fff" stroke-width="${R * .12}" opacity=".06"/>
  <circle cx="${R}" cy="${R}" r="${R * .985}" fill="none" stroke="#8a6440" stroke-width=".25" opacity=".6"/>`;
}
function reelHub(p) {
  const R = CAS.hubR0;
  let s = `<circle cx="${R}" cy="${R}" r="${R}" fill="#efebe2"/><circle cx="${R}" cy="${R}" r="${R}" fill="url(#${p}lightTL)" opacity=".35"/>
  <circle cx="${R}" cy="${R}" r="${R - .2}" fill="none" stroke="#9a948a" stroke-width=".35"/>
  <circle cx="${R}" cy="${R}" r="6.6" fill="none" stroke="#c9c3b8" stroke-width=".5"/><circle cx="${R}" cy="${R}" r="6.1" fill="none" stroke="#fff" stroke-width=".3" opacity=".7"/>
  <circle cx="${R}" cy="${R}" r="4.4" fill="#0d0d0e"/><circle cx="${R}" cy="${R}" r="4.4" fill="none" stroke="#000" stroke-width=".5" opacity=".6"/>`;
  for (let i = 0; i < 6; i++) s += `<rect x="${R - .45}" y="${R - 4.45}" width=".9" height="1.25" rx=".25" fill="#e6e1d6" transform="rotate(${i * 60} ${R} ${R})"/>`;
  s += `<rect x="${R - .35}" y="${R - R + .6}" width=".7" height="2.6" fill="#9a948a" opacity=".6"/>`; // tape clamp seam
  return s;
}
/* what lies behind the window: the cassette's dark interior */
function casUnder(p) {
  const [wx, wy, ww, wh] = CAS.win;
  return `<rect x="0" y="0" width="${CAS.W}" height="${CAS.H}" rx="2.6" fill="#1d1c1d"/><rect x="${wx}" y="${wy - 8}" width="${ww}" height="${wh + 16}" fill="#2a2523"/>`;
}
/* shell + label, with the window cut out; label text changes per song */
function casOver(p, L, info) {
  const W = CAS.W, H = CAS.H, [wx, wy, ww, wh] = CAS.win;
  const win = `M${wx + 3} ${wy}H${wx + ww - 3}A3 3 0 0 1 ${wx + ww} ${wy + 3}V${wy + wh - 3}A3 3 0 0 1 ${wx + ww - 3} ${wy + wh}H${wx + 3}A3 3 0 0 1 ${wx} ${wy + wh - 3}V${wy + 3}A3 3 0 0 1 ${wx + 3} ${wy}Z`;
  const shell = `M2.6 0H${W - 2.6}A2.6 2.6 0 0 1 ${W} 2.6V${H - 2.6}A2.6 2.6 0 0 1 ${W - 2.6} ${H}H2.6A2.6 2.6 0 0 1 0 ${H - 2.6}V2.6A2.6 2.6 0 0 1 2.6 0Z`;
  const lab = [8.2, 3.2, W - 16.4, 41.6];
  const SL = (.3 * L[0] + .59 * L[1] + .11 * L[2]) > 200 ? mix(L, [120, 108, 92], .55) : L;  // pale lights would vanish on paper
    const title = info.title || 'No tape', artist = info.artist || '';
  let s = `<linearGradient id="${p}sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f2f32"/><stop offset="1" stop-color="#1b1b1d"/></linearGradient>
  <linearGradient id="${p}pap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4efe3"/><stop offset="1" stop-color="#e6decb"/></linearGradient>
  <path d="${shell}${win}" fill="url(#${p}sh)" fill-rule="evenodd"/>
  <linearGradient id="${p}shg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>
  <path d="${shell}${win}" fill="url(#${p}shg)" fill-rule="evenodd"/>
  <path d="${shell}" fill="none" stroke="#fff" stroke-opacity=".10" stroke-width=".4"/>
  <path d="M${lab[0] + 1.5} ${lab[1]}H${lab[0] + lab[2] - 1.5}A1.5 1.5 0 0 1 ${lab[0] + lab[2]} ${lab[1] + 1.5}V${lab[1] + lab[3]}H${lab[0]}V${lab[1] + 1.5}A1.5 1.5 0 0 1 ${lab[0] + 1.5} ${lab[1]}Z${win}" fill="url(#${p}pap)" fill-rule="evenodd"/>
  <rect x="${lab[0]}" y="13.2" width="${lab[2]}" height="2.4" fill="${rgba(SL, 1)}"/><rect x="${lab[0]}" y="16.1" width="${lab[2]}" height=".7" fill="${rgba(SL, .55)}"/>`;
  // title on one side, artist on the other; each written in its own direction
  const fs = 4.4, Lx = lab[0] + 3, Rx = lab[0] + lab[2] - 3;
  const put = (t, side, size, weight, fill, maxW) => {
    const r = ARABIC.test(t), x = side === 'R' ? Rx : Lx;
    const anchor = side === 'R' ? (r ? 'start' : 'end') : (r ? 'end' : 'start');
    const est = t.length * size * (r ? .46 : .53);
    const fit = est > maxW ? ` textLength="${maxW}" lengthAdjust="spacingAndGlyphs"` : '';
    return `<text x="${x}" y="8.6" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${r ? ' direction="rtl"' : ''}${fit}>${esc(t)}</text>`;
  };
  const tSide = ARABIC.test(title) ? 'R' : 'L';
  if (tSide === 'L') s += `<text x="${Lx}" y="8.6" font-family="${FONT}" font-size="2.9" font-weight="700" fill="#2a2722">A</text>`;
  s += put(title, tSide, fs, 600, '#2a2722', 52).replace(`x="${Lx}"`, `x="${Lx + (tSide === 'L' ? 3.6 : 0)}"`);
  if (artist) s += put(artist, tSide === 'L' ? 'R' : 'L', 3.1, 500, '#6d6659', 26);
  s += `<text x="${lab[0] + 3}" y="42.4" font-family="${FONT}" font-size="2.6" font-weight="600" letter-spacing=".5" fill="#8a8273">${esc(info.facts ? info.facts.toUpperCase() : 'C-90')}</text>
  <text x="${lab[0] + lab[2] - 3}" y="42.4" font-family="${FONT}" font-size="2.6" font-weight="500" fill="#8a8273" text-anchor="end">${esc(info.dur || '')}</text>
  <path d="${win}" fill="none" stroke="#000" stroke-opacity=".55" stroke-width=".5"/>`;
  // window scale on the clear plastic
  for (let i = 0; i <= 12; i++) { const tx = wx + 8 + i * (ww - 16) / 12; s += `<line x1="${r2(tx)}" y1="${wy + wh - .6}" x2="${r2(tx)}" y2="${wy + wh - (i % 3 ? 1.6 : 2.6)}" stroke="#fff" stroke-opacity=".35" stroke-width=".22"/>`; }
  // bottom: the raised head area (wider at the bottom edge), two round guide holes, two square holes
  s += `<path d="M22.2 49.6 H${W - 22.2} L${W - 14.6} ${H} H14.6Z" fill="#262628"/>
  <path d="M22.2 49.6 H${W - 22.2}" stroke="#fff" stroke-opacity=".14" stroke-width=".35"/>
  <path d="M22.2 49.6 L14.6 ${H}" stroke="#fff" stroke-opacity=".08" stroke-width=".35"/>
  ${[[25.6, 58.2], [W - 25.6, 58.2]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#070708"/>`).join('')}
  ${[[37, 56.6], [W - 37 - 3.4, 56.6]].map(([x, y]) => `<rect x="${x}" y="${y}" width="3.4" height="3.4" rx=".4" fill="#070708"/>`).join('')}`;
  // five screws
  [[4.3, 4.3], [W - 4.3, 4.3], [4.3, H - 4.3], [W - 4.3, H - 4.3], [W / 2, 54.2]].forEach(([x, y], i) => {
    s += `<circle cx="${x}" cy="${y}" r="1.55" fill="#0c0c0d"/><circle cx="${x}" cy="${y}" r="1.1" fill="#7c8085"/><path d="M${x - .8} ${y}H${x + .8}M${x} ${y - .8}V${y + .8}" stroke="#222" stroke-width=".35" transform="rotate(${[12, 40, 75, 25, 60][i]} ${x} ${y})"/>`;
  });
  // clear window: faint reflection
  s += `<path d="M${wx} ${wy} H${wx + ww} V${wy + 4.5} L${wx} ${wy + 11}Z" fill="#fff" opacity=".06"/>`;
  return s;
}

/* ================================================================== the Deck (M) */
const DECK = { w: 540, h: 236 };
function deckLayout(m) {
  const wal = !!m.caseTex, bx = wal ? 22 : 0, by = wal ? 10 : 0;
  const W = DECK.w + 2 * bx, H = DECK.h + 2 * by;
  const F = (x, y) => [x + bx, y + by];
  return {
    wal, W, H, bx, by, F,
    door: [...F(18, 36), 214, 150],
    cas: { k: 1.86 },
    meters: [[...F(248, 38), 84, 52], [...F(340, 38), 84, 52]],
    counter: F(444, 40),
    lamp: F(444, 77),
    sw: [F(252, 126), F(252, 158)],
    info: [...F(248, 97), 176, 17],
    knob: [...F(468, 152), 58],
    keys: [...F(18, 194)],
    sml: F(384, 12),
  };
}
const KEYS = [['rew', 42], ['stop', 42], ['play', 56], ['pause', 42], ['ff', 42], ['heart', 32]];

/* Builds every layer of the Deck. Each layer: {name, x, y, w, h, svg (local coords), origin, kind}
   kind 'still' = baked once per look; 'part' = moves (transform); 'label' = re-baked per song */
function deck(o) {
  const md = MODELS[o.model] || null;
  const m = md ? modelMat(md) : MATS[o.mat], L = LIGHTS[md ? md.light : o.light].c, st = o.state, px = o.px || 2, P = o.prefix || 'd';
  const T = (t) => (md && md.lower ? t.toLowerCase() : t);
  const meterKind = md ? md.meters : 'needle', keyKind = md ? md.keys : 'piano', countKind = md ? md.counter : 'drum', tint = md ? md.tint : .18;
  const lay = deckLayout(m), F = lay.F;
  const layers = [];
  const add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;

  /* ---- still base */
  let s = '';
  if (lay.wal) s += caseWalnut(P, lay.W, lay.H, lay.bx, lay.by, DECK.w, DECK.h);
  s += face(P, m, L, lay.bx, lay.by, DECK.w, DECK.h, px);
  if (m.accent) s += `<rect x="${F(18, 0)[0]}" y="${F(0, 30)[1]}" width="${DECK.w - 36}" height="1.1" fill="${m.accent}" opacity=".9"/>`;
  if (!(md && md.plain)) [[8, 8], [DECK.w - 8, 8], [8, DECK.h - 8], [DECK.w - 8, DECK.h - 8]].forEach(([x, y], i) => { s += screw(P, m, ...F(x, y), 2.6, [20, 65, 110, 35][i]); });
  if (md && md.lower) {
    s += txt(P, m, ...F(20, 23), 'retro player', { size: 10, weight: 600, ls: .4 });
    s += txt(P, m, ...F(98, 23), md.sub, { size: 6.4, weight: 400, ls: .3, op: .75 });
  } else {
    s += txt(P, m, ...F(20, 23), 'RETRO PLAYER', { size: 9.5, weight: 600, ls: 3.2 });
    s += txt(P, m, ...F(144, 23), md ? md.sub : 'CASSETTE DECK  RP-2', { size: 5.6, weight: 500, ls: 1.6, op: .8 });
  }
  // S/M/L buttons sit in a recess
  s += buttonWells(P, m, lay.sml);
  // door: a recess holding the cassette
  const [dx, dy, dw, dh] = lay.door;
  s += well(P, m, dx, dy, dw, dh, 5, '#0a0a0b');
  const k = lay.cas.k, cw = CAS.W * k, ch = CAS.H * k, cx = dx + (dw - cw) / 2, cy = dy + (dh - ch) / 2 + 2;
  s += `<g transform="translate(${cx} ${cy}) scale(${k})">${casUnder(P)}</g>`;
  // meters, counter, lamps, switches, knob
  const mw = lay.meters[1][0] + lay.meters[1][2] - lay.meters[0][0], [mx0, my0, , mh0] = lay.meters[0];
  const single = [mx0 + (mw - 104) / 2, my0, 104, mh0];
  if (meterKind === 'bar') s += barMeterStatic(P, m, L, mx0, my0, mw, mh0);
  else if (meterKind === 'single') s += vuStatic(P, m, L, ...single, 'L', tint).replace(/>L<\/text>/, '><\/text>');
  else lay.meters.forEach(([x, y, w, h], i) => { s += vuStatic(P, m, L, x, y, w, h, i ? 'R' : 'L', tint); });
  s += displayGlass(P, m, L, ...lay.info);
  const C = counterStatic(P, m, lay.counter[0], lay.counter[1], 4);
  if (countKind === 'vfd') s += displayGlass(P, m, L, lay.counter[0], lay.counter[1], C.w, C.h);
  else s += C.svg;
  s += txt(P, m, lay.counter[0], lay.counter[1] + 31, T('COUNTER'), { size: 5.4 });
  s += txt(P, m, lay.lamp[0] + 14, lay.lamp[1] + 8, T('PLAY'), { size: 5.4 }) + txt(P, m, lay.lamp[0] + 14, lay.lamp[1] + 22, T('TIME LEFT'), { size: 5.4 });
  s += switchStatic(P, m, ...lay.sw[0]) + txt(P, m, lay.sw[0][0] + 62, lay.sw[0][1] + 8, T('SHUFFLE'), { size: 5.4 });
  s += switchStatic(P, m, ...lay.sw[1]) + txt(P, m, lay.sw[1][0] + 62, lay.sw[1][1] + 8, T('REPEAT'), { size: 5.4 });
  const [kx, ky, kd] = lay.knob;
  s += knobStatic(P, m, kx, ky, kd, true) + txt(P, m, kx, ky + kd / 2 + 14, T('VOLUME'), { size: 5.4, anchor: 'middle' });
  // the key bed: deep for piano keys, shallow for soft-touch, none for flush keys
  const kw = KEYS.reduce((a, [, w]) => a + w + 3, 0) + 3;
  if (keyKind === 'piano') s += well(P, m, lay.keys[0], lay.keys[1], kw, 34, 2.5, '#0e0e0f');
  else if (keyKind === 'soft') s += well(P, m, lay.keys[0], lay.keys[1], kw, 34, 3, '#0c0d0e');
  s += seekStatic(P, m, ...F(316, 203), 204, T('TAPE POSITION'));
  add('base', 'still', 0, 0, lay.W, lay.H, s);

  /* ---- reels (behind the cassette shell) */
  const [rl, rr] = packRadii(st.prog || 0);
  [['reelL', CAS.hubL, rl, st.rotL || 0], ['reelR', CAS.hubR, rr, st.rotR || 0]].forEach(([n, h, rad, rot]) => {
    const R = CAS.packMax * k;
    add(n + 'Pack', 'part', cx + h[0] * k - R, cy + h[1] * k - R, 2 * R, 2 * R, `<g transform="scale(${k})">${reelPack(P)}</g>`, { origin: [R, R], scale: rad / CAS.packMax });
    const hr = CAS.hubR0 * k;
    add(n + 'Hub', 'part', cx + h[0] * k - hr, cy + h[1] * k - hr, 2 * hr, 2 * hr, `<g transform="scale(${k})">${reelHub(P)}</g>`, { origin: [hr, hr], rotate: rot });
  });
  /* ---- cassette shell + label (per song), then the smoked door glass */
  add('cassette', 'label', cx, cy, cw, ch, `<g transform="scale(${k})">${casOver(P, L, st)}</g>`);
  add('door', 'still', dx, dy, dw, dh, `<rect width="${dw}" height="${dh}" rx="5" fill="#2a2018" opacity=".22"/>
   <linearGradient id="${P}dg" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity=".03"/><stop offset=".56" stop-color="#fff" stop-opacity="0"/></linearGradient>
   <path d="M0 0 H${dw} V${dh * .2} Q${dw * .55} ${dh * .3} 0 ${dh * .56}Z" fill="url(#${P}dg)"/>
   <path d="M0 ${dh * .64} L${dw} ${dh * .3} V${dh * .37} L0 ${dh * .71}Z" fill="#fff" opacity=".04"/>
   <path d="M${dw * .8} 0 H${dw * .86} L${dw * .66} ${dh} H${dw * .6}Z" fill="#fff" opacity=".03"/>
   <rect x="0" y="0" width="${dw}" height="${dh}" rx="5" fill="none" stroke="#000" stroke-width="3" opacity=".35" filter="url(#${P}b2)"/>
   <rect x=".5" y=".5" width="${dw - 1}" height="${dh - 1}" rx="5" fill="none" stroke="#fff" stroke-opacity=".18"/>
   <rect x="2" y="1.2" width="${dw - 4}" height=".7" rx=".35" fill="#fff" opacity=".3"/>`);

  /* ---- meter needles + glass */
  if (meterKind === 'bar') {
    add('bars', 'part', mx0, my0, mw, mh0, barMeterLit(P, L, mw, st.levels || [-8, -9], st.peaks), { clip: [0, 0, mw, mh0] });
    add('vuglass0', 'still', mx0, my0, mw, mh0, displayGlassOver(P, mw, mh0, 3));
  } else (meterKind === 'single' ? [single] : lay.meters).forEach(([x, y, w, h], i) => {
    const lv = st.levels || [-8, -9], v = meterKind === 'single' ? Math.max(lv[0], lv[1] || lv[0]) : lv[i];
    add('needle' + i, 'part', x, y, w, h + 26, vuNeedle(P, w, h), { origin: [w / 2, h + 26], rotate: vuAngle(v), clip: [0, 0, w, h] });
    add('vuglass' + i, 'still', x, y, w, h, glassOver(P, w, h));
  });
  /* ---- info display: song facts, or the lyrics */
  {
    const [ix, iy, iw, ih] = lay.info, t = st.lyrics ? (st.title ? (st.lyricNow || st.lyricMsg || '♪') : 'Nothing playing') : (st.facts || (st.title ? 'Song facts not available' : 'Nothing playing'));
    const tw = iw - 12, r = ARABIC.test(t);
    add('info', 'part', ix + 6, iy + 2, tw, ih - 4, litText(P, L, r ? tw : 0, 9.6, t, 7.4, 600, st.lyrics ? 1 : .85), { clip: [0, 0, tw, ih - 4], marquee: { textW: textW(t, 7.4, 600), viewW: tw, rtl: r }, label: true });
    add('infoGlass', 'still', ix, iy, iw, ih, displayGlassOver(P, iw, ih, 4));
    add('hitInfo', 'hit', ix, iy, iw, ih, '', { act: 'info' });
  }
  /* ---- counter drums */
  const t = Math.max(0, Math.floor(st.counterLeft ? (st.durS - st.posS) : st.posS || 0));
  const digits = [Math.floor(t / 600) % 10, Math.floor(t / 60) % 10, Math.floor(t % 60 / 10), t % 10];
  const drH = 17;
  if (countKind === 'vfd') {
    add('vfdCount', 'part', lay.counter[0], lay.counter[1], C.w, C.h, segTime(P, L, 6, 4.4, t, 13.2), { label: true });
    add('counterGlass', 'still', lay.counter[0], lay.counter[1], C.w, C.h, displayGlassOver(P, C.w, C.h, 2.5));
  } else digits.forEach((d, i) => {
    const x = lay.counter[0] + 4 + i * C.dw + (i >= 2 ? 6 : 0), y = lay.counter[1] + 2.5;
    add('drum' + i, 'part', x, y, C.dw - 1.2, drH, drum(P, C.dw, drH), { shiftY: -(d + 1) * drH, clip: [0, 0, C.dw - 1.2, drH], sheet: drH * 12 });
    add('drumShade' + i, 'still', x, y, C.dw - 1.2, drH, drumShade(C.dw, drH));
  });
  if (countKind !== 'vfd') add('counterGlass', 'still', lay.counter[0], lay.counter[1], C.w, C.h, glassOver(P, C.w, C.h, 2.5));
  /* ---- lamps */
  add('lampPlay', 'part', lay.lamp[0], lay.lamp[1], 12, 12, lamp(P, L, !!st.playing));
  add('lampLeft', 'part', lay.lamp[0], lay.lamp[1] + 14, 12, 12, lamp(P, L, !!st.counterLeft));
  /* ---- switch sliders */
  [[0, st.shuffle || 0], [1, st.repeat || 0]].forEach(([i, v]) => {
    const [x, y] = lay.sw[i];
    add('sw' + i, 'part', x + 1.2, y + .4, 12, 10.4, switchSlider(P, m), { shiftX: v * 18.8 });
    add('swLabels' + i, 'part', x, y - 9.5, 52, 8, switchLabels(P, m, L, (i ? ['OFF', 'ALL', 'ONE'] : ['OFF', 'ON', st.noSmart ? '' : 'SMART']).map(T), v));
  });
  /* ---- knob: skirt turns, face stays, pointer turns */
  const R = kd / 2, ang = -135 + 270 * (st.vol == null ? .6 : st.vol);
  add('knobSkirt', 'part', kx - R, ky - R, kd, kd, knobSkirt(P, m, R), { origin: [R, R], rotate: ang });
  add('knobFace', 'still', kx - R, ky - R, kd, kd, knobFace(P, m, R, L));
  add('knobPointer', 'part', kx - R, ky - R, kd, kd, knobPointer(P, m, R), { origin: [R, R], rotate: ang });
  /* ---- piano keys */
  let x = lay.keys[0] + 3;
  KEYS.forEach(([n, w]) => {
    let state = 'up';
    if (n === 'play' && st.playing) state = 'down';
    if (n === 'pause' && !st.playing && st.posS > 0) state = 'down';
    if (st.locked && st.locked.includes(n)) state = 'locked';
    if (st.pressed === n) state = 'down';
    const icon = n === 'heart' ? (st.liked ? 'heart' : 'heartO') : n;
    if (keyKind === 'soft') {
      const on = (n === 'play' && st.playing) || (n === 'pause' && !st.playing && st.posS > 0) || (n === 'heart' && st.liked);
      add('led_' + n, 'part', x + w / 2 - 3.5, lay.keys[1] + 4, 7, 2.4, softLed(P, L, on));
      add('key_' + n, 'part', x + 1, lay.keys[1] + 10, w - 2, 20, softKey(P, m, L, w - 2, 20, icon, state, n === 'heart' && st.liked), { act: 'key:' + n });
    } else if (keyKind === 'flush') {
      add('key_' + n, 'part', x + 1, lay.keys[1] + 3, w - 2, 26, flushKey(P, m, w - 2, 26, icon, state, n === 'play' ? m.play : null), { act: 'key:' + n });
    } else add('key_' + n, 'part', x, lay.keys[1] + 3, w, 28, key(P, m, L, w, 28, icon, state, n === 'heart' && st.liked), { act: 'key:' + n });
    x += w + 3;
  });
  /* ---- S / M / L buttons */
  formButtons(add, P, m, L, lay.sml, Object.assign({}, st, { form: 'M' }));
  addSeek(add, P, m, ...F(316, 203), 204, st);
  add('hitCounter', 'hit', lay.counter[0], lay.counter[1], C.w, 40, '', { act: 'counter' });
  add('hitSw0', 'hit', lay.sw[0][0] - 4, lay.sw[0][1] - 13, 60, 28, '', { act: 'switch:shuffle', sw: [lay.sw[0][0], 52] });
  add('hitSw1', 'hit', lay.sw[1][0] - 4, lay.sw[1][1] - 13, 60, 28, '', { act: 'switch:repeat', sw: [lay.sw[1][0], 52] });
  add('hitKnob', 'hit', kx - R - 6, ky - R - 6, kd + 12, kd + 12, '', { act: 'knob:vol' });
  return { form: 'M', w: lay.W, h: lay.H, layers, mat: m, light: L, prefix: P, px, cas: { x: cx, y: cy, k } };
}

function smlBtn(p, m, L, f, on) {
  const k = m.key, fill = k.tex ? `url(#${p}t_${k.tex})` : k.acrylic ? '#1a1a1e' : (k.fill ? k.fill[0] : '#ccc');
  const t = on ? 1.2 : 0, ink = k.icon || m.ink;
  return `<g transform="translate(0 ${t})"><rect x="0" y="0" width="20" height="${13 - t}" rx="2" fill="${fill}"/>
   <rect x="0" y="0" width="20" height="${13 - t}" rx="2" fill="url(#${p}lightTL)" opacity=".35"/>
   <rect x="0" y="${13 - t - 2.5}" width="20" height="2.5" rx="1" fill="#000" opacity=".16"/>
   ${k.iconHi ? `<text data-fx="1" x="9" y="9.35" font-family="${FONT}" font-size="8" font-weight="700" text-anchor="middle" fill="${k.iconHi}">${f}</text>` : ''}
   <text x="9" y="8.8" font-family="${FONT}" font-size="8" font-weight="700" text-anchor="middle" fill="${ink}">${f}</text>
   <circle cx="16.4" cy="3.4" r="1.85" fill="#141414" opacity=".75"/>
   <circle cx="16.4" cy="3.4" r="1.25" fill="${on ? rgba(L, 1) : '#3a3532'}"/>
   ${on ? `<circle cx="16.4" cy="3.4" r="2.6" fill="${rgba(L, .6)}" filter="url(#${p}b1)"/><circle cx="16.1" cy="3.1" r=".5" fill="#fff" opacity=".8"/>` : ''}</g>`;
}


/* S M L, the player button and the settings button, in one recess; then minimise and close. Shared by every form */
const FB_W = 162;           // the whole row, both recesses
const PLAYER_DOTS = [['silver', '#c9ced3'], ['black84', '#5eeed0'], ['glass', '#a8d4ff'], ['bauhaus', '#e8562a']];
function playerBtn(p, m, cur) {
  const k = m.key, fill = k.tex ? `url(#${p}t_${k.tex})` : k.acrylic ? '#1a1a1e' : (k.fill ? k.fill[0] : '#ccc');
  let s = `<rect x="0" y="0" width="22" height="13" rx="2" fill="${fill}"/><rect x="0" y="0" width="22" height="13" rx="2" fill="url(#${p}lightTL)" opacity=".35"/><rect x="0" y="10.5" width="22" height="2.5" rx="1" fill="#000" opacity=".16"/>`;
  PLAYER_DOTS.forEach(([id, c], i) => {
    const x = 4.4 + i * 4.4, on = id === cur;
    s += `<circle cx="${x}" cy="6" r="${on ? 1.9 : 1.45}" fill="${c}" stroke="#000" stroke-opacity=".45" stroke-width=".4"/>`;
    if (on) s += `<circle cx="${x}" cy="6" r="2.9" fill="none" stroke="${k.icon || m.ink}" stroke-width=".55"/>`;
  });
  return s;
}
function formButtons(add, P, m, L, at, st) {
  ['S', 'M', 'L'].forEach((f, i) => {
    add('btn' + f, 'part', at[0] + i * 22, at[1], 20, 14, smlBtn(P, m, L, f, (st.form || 'M') === f), { act: 'form:' + f });
  });
  add('btnPlayer', 'part', at[0] + 68, at[1], 22, 14, playerBtn(P, m, st.model || 'silver'), { act: 'player:next' });
  add('btnSet', 'part', at[0] + 93, at[1], 18, 14, setBtn(P, m, !!st.drawer), { act: 'drawer' });
  add('btnShade', 'part', at[0] + 121, at[1], 18, 14, winBtn(P, m, 'shade'), { act: 'shade' });
  add('btnClose', 'part', at[0] + 141, at[1], 18, 14, winBtn(P, m, 'close'), { act: 'close' });
}
/* the two recesses: S M L, player and settings, then minimise and close */
const buttonWells = (P, m, at) => well(P, m, at[0] - 3, at[1] - 2, 117, 18, 3, '#111') + well(P, m, at[0] + 118, at[1] - 2, 44, 18, 3, '#111');
const WIN_ICON = {
  shade: '<rect x="5" y="8.2" width="8" height="1.5" rx=".5"/>',
  restore: '<rect x="5.2" y="3" width="7.6" height="6" rx=".8" fill="none" stroke-width="1.3"/>',
  close: '<path d="M5.6 3.4 12.4 9.8M12.4 3.4 5.6 9.8" fill="none" stroke-width="1.4" stroke-linecap="round"/>',
  left: '<path d="M11.6 3 5.8 6.6 11.6 10.2Z" stroke="none"/>',
  right: '<path d="M6.4 3 12.2 6.6 6.4 10.2Z" stroke="none"/>',
};
function pushBtn(p, m, L, label, w, lit) {
  const k = m.key, fill = k.tex ? `url(#${p}t_${k.tex})` : k.acrylic ? '#1a1a1e' : (k.fill ? k.fill[0] : '#ccc'), ink = k.icon || m.ink, t = lit ? 1.2 : 0;
  return `<g transform="translate(0 ${t})"><rect x="0" y="0" width="${w}" height="${13 - t}" rx="2" fill="${fill}"/>
   <rect x="0" y="0" width="${w}" height="${13 - t}" rx="2" fill="url(#${p}lightTL)" opacity=".35"/>
   <rect x="0" y="${10.5 - t}" width="${w}" height="2.5" rx="1" fill="#000" opacity=".16"/>
   <text x="${w / 2 - 3.5}" y="9.2" font-family="${FONT}" font-size="7.6" font-weight="700" letter-spacing=".8" text-anchor="middle" fill="${ink}">${label}</text>
   <circle cx="${w - 5.5}" cy="6" r="1.85" fill="#141414" opacity=".75"/><circle cx="${w - 5.5}" cy="6" r="1.25" fill="${lit ? rgba(L, 1) : '#3a3532'}"/>
   ${lit ? `<circle cx="${w - 5.5}" cy="6" r="2.6" fill="${rgba(L, .6)}" filter="url(#${p}b1)"/>` : ''}</g>`;
}
function winBtn(p, m, kind) {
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
  return s + txt(P, m, x, y + 20, label, { size: 7.6, ls: 1.2 });
}
function seekCap(P, m) {
  return switchSlider(P, m).replace(/width="12"/g, 'width="14"').replace(/width="11.2"/g, 'width="13.2"');
}
function addSeek(add, P, m, x, y, w, st) {
  const cw = 14, travel = w - 12;
  add('seekCap', 'part', x + 6 - cw / 2, y - 3, cw, 10.4, seekCap(P, m), { shiftX: (st.prog || 0) * travel });
  add('hitSeek', 'hit', x - 4, y - 8, w + 8, 20, '', { act: 'seek', seek: { x0: x + 6, w: travel } });
}
function setBtn(p, m, on) {
  const k = m.key, fill = k.tex ? `url(#${p}t_${k.tex})` : k.acrylic ? '#1a1a1e' : (k.fill ? k.fill[0] : '#ccc');
  const t = on ? 1.2 : 0, ink = k.icon || m.ink;
  return `<g transform="translate(0 ${t})"><rect x="0" y="0" width="18" height="${13 - t}" rx="2" fill="${fill}"/>
   <rect x="0" y="0" width="18" height="${13 - t}" rx="2" fill="url(#${p}lightTL)" opacity=".35"/>
   <rect x="0" y="${13 - t - 2.5}" width="18" height="2.5" rx="1" fill="#000" opacity=".16"/>
   ${[5.4, 9, 12.6].map((x) => `<circle cx="${x}" cy="5.6" r="1.05" fill="${ink}"/>`).join('')}</g>`;
}
function header(P, m, L, F, w, h) {
  let s = '';
  if (m.accent && h > 120) s += `<rect x="${F(18, 0)[0]}" y="${F(0, 30)[1]}" width="${w - 36}" height="1.1" fill="${m.accent}" opacity=".9"/>`;
  [[8, 8], [w - 8, 8], [8, h - 8], [w - 8, h - 8]].forEach(([x, y], i) => { s += screw(P, m, ...F(x, y), 2.6, [20, 65, 110, 35][i]); });
  return s;
}
function keyRow(add, P, m, L, x, y, keys, st, kh = 28) {
  keys.forEach(([n, w]) => {
    let state = 'up', icon = n;
    if (n === 'playpause') icon = st.playing ? 'pause' : 'play';
    if (n === 'play' && st.playing) state = 'down';
    if (n === 'pause' && !st.playing && st.posS > 0) state = 'down';
    if (st.locked && st.locked.includes(n)) state = 'locked';
    if (st.pressed === n) state = 'down';
    if (n === 'heart') icon = st.liked ? 'heart' : 'heartO';
    add('key_' + n, 'part', x, y, w, kh, key(P, m, L, w, kh, icon, state, n === 'heart' && st.liked), { act: 'key:' + n });
    x += w + 3;
  });
}
const kbedW = (keys) => keys.reduce((a, [, w]) => a + w + 3, 0) + 3;

/* a lit display: dark glass, text glowing in the light colour */
function displayGlass(P, m, L, x, y, w, h) {
  return well(P, m, x, y, w, h, 4, '#08090a', `<radialGradient id="${P}dg${x}" cx=".3" cy="0" r="1.1"><stop offset="0" stop-color="${rgba(L, .16)}"/><stop offset="1" stop-color="${rgba(L, 0)}"/></radialGradient><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${P}dg${x})"/>`);
}
function litText(P, L, x, y, t, size, weight, op = 1, anchor = 'start') {
  const r = ARABIC.test(t), a = anchor;  // for right-to-left text the caller gives the right edge
  const b = `x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" text-anchor="${a}"${r ? ' direction="rtl"' : ''}`;
  return `<text ${b} fill="${rgba(L, .55 * op)}" filter="url(#${P}b2)">${esc(t)}</text><text ${b} fill="${rgba(mix(L, [255, 255, 255], .25), op)}">${esc(t)}</text>`;
}
/* what a display shows: title and artist (with song facts), or the current and next lyric line */
function lines(st) {
  if (!st.title) return ['Nothing playing', 'Play something in Spotify'];
  if (st.lyrics) return [st.lyricNow || st.lyricMsg || '♪', st.lyricNext || ''];
  return [st.title, (st.artist || '') + (st.facts ? '  ·  ' + st.facts : '')];
}
/* text width estimate in design units (the player measures exactly) */
let textW = (t, size, weight = 500) => t.length * size * (ARABIC.test(t) ? .47 : .52) * (weight >= 600 ? 1.04 : 1);

/* ================================================================== the Pocket (S) */
const POCKET = { w: 632, h: 76 };
const PKEYS = [['rew', 34], ['playpause', 44], ['ff', 34]];
function pocket(o) {
  const m = MATS[o.mat], L = LIGHTS[o.light].c, st = o.state, px = o.px || 2, P = o.prefix || 'p';
  const wal = !!m.caseTex, bx = wal ? 22 : 0, by = wal ? 8 : 0, W = POCKET.w + 2 * bx, H = POCKET.h + 2 * by;
  const F = (x, y) => [x + bx, y + by];
  const layers = [], add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;
  const disp = [...F(16, 14), 262, 48], kb = F(292, 18), wheel = [...F(430, 10), 18, 56], sml = F(482, 36);
  let s = '';
  if (wal) s += caseWalnut(P, W, H, bx, by, POCKET.w, POCKET.h);
  s += face(P, m, L, bx, by, POCKET.w, POCKET.h, px) + header(P, m, L, F, POCKET.w, POCKET.h);
  s += displayGlass(P, m, L, ...disp);
  s += well(P, m, kb[0], kb[1], kbedW(PKEYS), 34, 2.5, '#0e0e0f');
  s += well(P, m, ...wheel, 3, '#0b0b0c');
  for (let i = 0; i <= 4; i++) s += `<rect x="${wheel[0] + 21}" y="${r2(wheel[1] + 6 + i * 11)}" width="${i % 2 ? 2.5 : 4}" height=".8" fill="${m.ink}" opacity=".7"/>`;
  s += txt(P, m, wheel[0] + 29, wheel[1] + 9, '+', { size: 7, ls: 0, weight: 600 }) + txt(P, m, wheel[0] + 29, wheel[1] + 54, '−', { size: 7, ls: 0, weight: 600 });
  s += txt(P, m, wheel[0] + 28, wheel[1] + 31, 'VOL', { size: 5.2 });
  s += buttonWells(P, m, sml);
  s += txt(P, m, sml[0] - 2, sml[1] - 13, 'RETRO PLAYER', { size: 6.6, weight: 600, ls: 2.4 });
  add('base', 'still', 0, 0, W, H, s);
  // display content: a scrolling title, the artist, the time
  const [title, artist] = lines(st);
  const tx = disp[0] + 10, tw = disp[2] - 74;
  const strip = textW(title, 12, 600);
  add('title', 'part', tx, disp[1] + 4, tw, 22, litText(P, L, ARABIC.test(title) ? tw : 0, 15.5, title, 12, 600), { clip: [0, 0, tw, 22], marquee: { textW: strip, viewW: tw, rtl: ARABIC.test(title) }, shiftX: st.marqueeX || 0, label: true });
  add('artist', 'part', tx, disp[1] + 27, tw, 16, litText(P, L, ARABIC.test(artist) ? tw : 0, 11, artist, 8.5, 500, .72), { clip: [0, 0, tw, 16], label: true });
  const tt = fmtT(st.counterLeft ? (st.durS || 0) - (st.posS || 0) : st.posS || 0, st.counterLeft);
  add('time', 'part', disp[0] + disp[2] - 60, disp[1] + 8, 52, 34, litText(P, L, 50, 16, tt, 13, 500, 1, 'end'), { act: 'counter', label: true });
  // the display's own seek line: lit up to where the song is
  const sx = disp[0] + 10, sw = disp[2] - 20, sy = disp[1] + disp[3] - 7;
  add('seekLine', 'part', sx, sy - 2, sw, 5, `<rect x="0" y="1.6" width="${sw}" height="1.6" rx=".8" fill="${rgba(L, .16)}"/><rect x="0" y="1.6" width="${r2(sw * (st.prog || 0))}" height="1.6" rx=".8" fill="${rgba(L, .85)}"/><circle cx="${r2(sw * (st.prog || 0))}" cy="2.4" r="2.1" fill="${rgba(mix(L, [255, 255, 255], .4), 1)}"/><circle cx="${r2(sw * (st.prog || 0))}" cy="2.4" r="3.6" fill="${rgba(L, .35)}" filter="url(#${P}b1)"/>`, { label: true });
  add('hitSeek', 'hit', sx - 4, sy - 7, sw + 8, 12, '', { act: 'seek', seek: { x0: sx, w: sw } });
  add('dispGlass', 'still', disp[0], disp[1], disp[2], disp[3], displayGlassOver(P, disp[2], disp[3], 4));
  add('hitInfo', 'hit', disp[0], disp[1], disp[2] - 64, disp[3] - 10, '', { act: 'info' });
  keyRow(add, P, m, L, kb[0] + 3, kb[1] + 3, PKEYS, st);
  // thumbwheel: its ridges roll with the volume
  const v = st.vol == null ? .6 : st.vol, ww = wheel[2] - 6, wh = wheel[3] - 6;
  add('wheel', 'part', wheel[0] + 3, wheel[1] + 3, ww, wh, thumbRidges(P, m, ww, wh), { clip: [0, 0, ww, wh], shiftY: -((v * 40) % 4), act: 'wheel:vol' });
  add('wheelShade', 'still', wheel[0] + 3, wheel[1] + 3, ww, wh, `<linearGradient id="${P}ws" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".85"/><stop offset=".35" stop-color="#000" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".12"/><stop offset=".65" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></linearGradient><rect width="${ww}" height="${wh}" fill="url(#${P}ws)"/>`);
  formButtons(add, P, m, L, sml, Object.assign({}, st, { form: 'S' }));
  return { form: 'S', w: W, h: H, layers, mat: m, light: L, prefix: P, px };
}
function thumbRidges(P, m, w, h) {
  const c = m.knob.skirtC || ['#222', '#888'];
  let s = `<rect width="${w}" height="${h + 8}" fill="${c[0]}"/>`;
  for (let y = 0; y < h + 8; y += 4) s += `<rect x="1" y="${y}" width="${w - 2}" height="1.8" rx=".6" fill="${c[1]}" opacity=".85"/>`;
  return s;
}
function fmtT(sec, neg) {
  sec = Math.max(0, Math.floor(sec || 0));
  return (neg ? '−' : '') + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}

/* ================================================================== the Walkman (S): a personal stereo, the tape seen through its window */
const WALKMAN = { w: 520, h: 116 };
const WKEYS = [['rew', 40], ['playpause', 52], ['ff', 40], ['stop', 40], ['heart', 30]];
function walkman(o) {
  const md = MODELS[o.model] || MODELS.silver;
  const m = modelMat(md), L = LIGHTS[md.light].c, st = o.state, px = o.px || 2, P = o.prefix || 'w';
  const W = WALKMAN.w, H = WALKMAN.h, T = (t) => (md.lower ? t.toLowerCase() : t);
  const layers = [], add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;
  const win = [14, 14, 142, 88], kb = [172, 60], wheel = [494, 14, 16, 88], sml = [338, 14];
  // body: rounded like a hand-held player, light along the top edge, shadow along the bottom
  let s = `<clipPath id="${P}body"><rect x="0" y="0" width="${W}" height="${H}" rx="12"/></clipPath><g clip-path="url(#${P}body)">`;
  s += face(P, m, L, 0, 0, W, H, px);
  s += `<rect x="0" y="0" width="${W}" height="${H}" rx="12" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.2"/>
  <rect x="2" y="1.2" width="${W - 4}" height="1" rx=".5" fill="#fff" opacity=".35"/></g>`;
  // the window onto the tape
  s += well(P, m, ...win, 7, '#09090a');
  const k = 1.24, cw = CAS.W * k, ch = CAS.H * k, cx = win[0] + (win[2] - cw) / 2, cy = win[1] + (win[3] - ch) / 2;
  s += `<g transform="translate(${cx} ${cy}) scale(${k})">${casUnder(P)}</g>`;
  s += txt(P, m, kb[0] - 2, 30, T('RETRO PLAYER'), { size: md.lower ? 10 : 9, weight: 600, ls: md.lower ? .4 : 3 });
  s += txt(P, m, kb[0] - 2, 41, md.lower ? 'personal cassette player' : 'STEREO CASSETTE PLAYER  WM-1', { size: 5.2, weight: 500, ls: md.lower ? .2 : 1.4, op: .8 });
  s += txt(P, m, kb[0] + 14, 53.6, T('PLAY'), { size: 5 });
  s += well(P, m, kb[0], kb[1], kbedW(WKEYS), 36, 3, '#0e0e0f');
  s += seekStatic(P, m, kb[0] + 4, 104, kbedW(WKEYS) - 8, '').replace(/<text[^]*$/, '');
  // the thumbwheel sits in a slot at the right edge
  s += well(P, m, ...wheel, 3, '#0b0b0c');
  s += txt(P, m, wheel[0] - 4, wheel[1] + 8, '+', { size: 7, ls: 0, anchor: 'end' }) + txt(P, m, wheel[0] - 4, wheel[1] + wheel[3] - 2, '−', { size: 7, ls: 0, anchor: 'end' });
  s += txt(P, m, wheel[0] - 4, wheel[1] + wheel[3] / 2 + 2, T('VOL'), { size: 5, anchor: 'end' });
  s += buttonWells(P, m, sml);
  add('base', 'still', 0, 0, W, H, s);
  // reels, the cassette with this song on its label, the window glass
  [['reelL', CAS.hubL, st.rotL || 0], ['reelR', CAS.hubR, st.rotR || 0]].forEach(([n, h, rot], i) => {
    const R = CAS.packMax * k, rad = packRadii(st.prog || 0)[i];
    add(n + 'Pack', 'part', cx + h[0] * k - R, cy + h[1] * k - R, 2 * R, 2 * R, `<g transform="scale(${k})">${reelPack(P)}</g>`, { origin: [R, R], scale: rad / CAS.packMax });
    const hr = CAS.hubR0 * k;
    add(n + 'Hub', 'part', cx + h[0] * k - hr, cy + h[1] * k - hr, 2 * hr, 2 * hr, `<g transform="scale(${k})">${reelHub(P)}</g>`, { origin: [hr, hr], rotate: rot });
  });
  add('cassette', 'label', cx, cy, cw, ch, `<g transform="scale(${k})">${casOver(P, L, st)}</g>`);
  add('door', 'still', win[0], win[1], win[2], win[3], `<rect width="${win[2]}" height="${win[3]}" rx="7" fill="#20242a" opacity=".28"/>` + glassOver(P, win[2], win[3], 7));
  add('lampPlay', 'part', kb[0], 44.5, 12, 12, lamp(P, L, !!st.playing));
  keyRow(add, P, m, L, kb[0] + 3, kb[1] + 3, WKEYS, st, 30);
  addSeek(add, P, m, kb[0] + 4, 104, kbedW(WKEYS) - 8, st);
  const v = st.vol == null ? .6 : st.vol, ww = wheel[2] - 4, wh = wheel[3] - 4;
  add('wheel', 'part', wheel[0] + 2, wheel[1] + 2, ww, wh, thumbRidges(P, m, ww, wh), { clip: [0, 0, ww, wh], shiftY: -((v * 40) % 4), act: 'wheel:vol' });
  add('wheelShade', 'still', wheel[0] + 2, wheel[1] + 2, ww, wh, `<linearGradient id="${P}ws" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".85"/><stop offset=".35" stop-color="#000" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".14"/><stop offset=".65" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></linearGradient><rect width="${ww}" height="${wh}" fill="url(#${P}ws)"/>`);
  formButtons(add, P, m, L, sml, Object.assign({}, st, { form: 'S' }));
  return { form: 'S', w: W, h: H, layers, mat: m, light: L, prefix: P, px, cas: { x: cx, y: cy, k } };
}

/* ================================================================== the Tuner (L) */
const TUNER = { w: 700, h: 250 };
const TKEYS = [['rew', 40], ['stop', 40], ['play', 52], ['pause', 40], ['ff', 40], ['heart', 30]];
const SOURCES = ['PLAYLISTS', 'ALBUMS', 'LIKED', 'RADIO'];
const STATION = 118;   // design units between stations on the dial
function tuner(o) {
  const m = MATS[o.mat], L = LIGHTS[o.light].c, st = o.state, px = o.px || 2, P = o.prefix || 't';
  const wal = !!m.caseTex, bx = wal ? 22 : 0, by = wal ? 10 : 0, W = TUNER.w + 2 * bx, H = TUNER.h + 2 * by;
  const F = (x, y) => [x + bx, y + by];
  const layers = [], add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;
  const dial = [...F(18, 36), 664, 78], meters = [[...F(18, 126), 84, 52], [...F(108, 126), 84, 52]];
  const np = [...F(202, 126), 172, 52], src = [...F(446, 158), 40], vol = [...F(534, 158), 40], fly = [...F(630, 172), 82];
  const kb = F(18, 206), sml = F(540, 12), lampsAt = F(204, 190);
  let s = '';
  if (wal) s += caseWalnut(P, W, H, bx, by, TUNER.w, TUNER.h);
  s += face(P, m, L, bx, by, TUNER.w, TUNER.h, px) + header(P, m, L, F, TUNER.w, TUNER.h);
  s += txt(P, m, ...F(20, 23), 'RETRO PLAYER', { size: 9.5, weight: 600, ls: 3.2 });
  s += txt(P, m, ...F(144, 23), 'STEREO TUNER  RP-3', { size: 5.6, weight: 500, ls: 1.6, op: .8 });
  s += buttonWells(P, m, sml);
  s += well(P, m, ...F(441, 10), 88, 18, 3, '#111') + well(P, m, ...F(391, 10), 44, 18, 3, '#111');
  s += seekStatic(P, m, ...F(298, 214), 120, 'POSITION');
  // the dial: backlit glass; the station scale slides behind a fixed needle
  const glow = mix(L, [255, 244, 220], .35);
  s += well(P, m, ...dial, 4, '#120f0b', `<radialGradient id="${P}dl" cx=".5" cy="1.25" r="1.1"><stop offset="0" stop-color="${rgba(glow, .55)}"/><stop offset=".55" stop-color="${rgba(L, .16)}"/><stop offset="1" stop-color="${rgba(L, .03)}"/></radialGradient><rect x="${dial[0]}" y="${dial[1]}" width="${dial[2]}" height="${dial[3]}" fill="url(#${P}dl)"/>`);
  meters.forEach(([x, y, w, h], i) => { s += vuStatic(P, m, L, x, y, w, h, i ? 'R' : 'L'); });
  s += txt(P, m, meters[0][0], meters[0][1] + 63, 'LEVEL', { size: 5.4 });
  s += displayGlass(P, m, L, ...np);
  s += txt(P, m, lampsAt[0] + 14, lampsAt[1] + 8, 'TUNED', { size: 5.4 }) + txt(P, m, lampsAt[0] + 74, lampsAt[1] + 8, 'PLAY', { size: 5.4 });
  s += knobStatic(P, m, src[0], src[1], src[2], false) + txt(P, m, src[0], src[1] + src[2] / 2 + 16, 'SOURCE', { size: 5.4, anchor: 'middle' });
  s += knobStatic(P, m, vol[0], vol[1], vol[2], true) + txt(P, m, vol[0], vol[1] + vol[2] / 2 + 22, 'VOLUME', { size: 5.4, anchor: 'middle' });
  s += knobStatic(P, m, fly[0], fly[1], fly[2], false) + txt(P, m, fly[0], fly[1] + fly[2] / 2 + 12, 'TUNING', { size: 5.4, anchor: 'middle' });
  s += well(P, m, kb[0], kb[1], kbedW(TKEYS), 34, 2.5, '#0e0e0f');
  add('base', 'still', 0, 0, W, H, s);

  const stations = st.stations || [];
  add('dialStrip', 'part', dial[0], dial[1], dial[2], dial[3], dialStrip(P, L, stations, dial[2], dial[3], st.tuned), { clip: [0, 0, dial[2], dial[3]], shiftX: -(st.dialX || 0), wide: true, act: 'dial' });
  add('dialNeedle', 'still', dial[0], dial[1], dial[2], dial[3], `<rect x="${dial[2] / 2 - 1}" y="5" width="2" height="${dial[3] - 10}" fill="#e33a24"/><rect x="${dial[2] / 2 - 3}" y="5" width="6" height="${dial[3] - 10}" fill="#ff4a2a" opacity=".35" filter="url(#${P}b2)"/>
   <linearGradient id="${P}dfade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a0806" stop-opacity=".95"/><stop offset=".07" stop-color="#0a0806" stop-opacity=".35"/><stop offset=".14" stop-color="#0a0806" stop-opacity="0"/><stop offset=".86" stop-color="#0a0806" stop-opacity="0"/><stop offset=".93" stop-color="#0a0806" stop-opacity=".35"/><stop offset="1" stop-color="#0a0806" stop-opacity=".95"/></linearGradient>
   <rect width="${dial[2]}" height="${dial[3]}" rx="4" fill="url(#${P}dfade)"/>` + glassOver(P, dial[2], dial[3], 4));
  add('dialSource', 'part', dial[0] + 10, dial[1] + 4, 120, 10, `<text x="0" y="7" font-family="${FONT}" font-size="5" font-weight="600" letter-spacing="1.4" fill="${rgba(glow, .6)}">${['YOUR PLAYLISTS', 'YOUR ALBUMS', 'LIKED SONGS', 'RADIO'][st.source || 0]}</text>`, { label: true });
  meters.forEach(([x, y, w, h], i) => {
    add('needle' + i, 'part', x, y, w, h + 26, vuNeedle(P, w, h), { origin: [w / 2, h + 26], rotate: vuAngle((st.levels || [-8, -9])[i]), clip: [0, 0, w, h] });
    add('vuglass' + i, 'still', x, y, w, h, glassOver(P, w, h));
  });
  // now playing: cover, title, artist, time, a thin progress line
  const [title, artist] = st.lyrics ? lines(st) : [st.title || 'Nothing playing', st.title ? (st.artist || '') : 'Play something in Spotify'];
  const ax = np[0] + 6, ay = np[1] + 6, as = np[3] - 12;
  add('art', 'part', ax, ay, as, as, st.art ? `<image href="${esc(st.art)}" width="${as}" height="${as}" preserveAspectRatio="xMidYMid slice"/>` : `<rect width="${as}" height="${as}" rx="2" fill="${rgba(L, .12)}"/><circle cx="${as / 2}" cy="${as / 2}" r="${as * .3}" fill="none" stroke="${rgba(L, .4)}" stroke-width=".8"/><circle cx="${as / 2}" cy="${as / 2}" r="2" fill="${rgba(L, .4)}"/>`, { label: true });
  const tw = np[2] - as - 22;
  add('title', 'part', ax + as + 8, np[1] + 5, tw, 18, litText(P, L, ARABIC.test(title) ? tw : 0, 13, title, 10, 600), { clip: [0, 0, tw, 18], marquee: { textW: textW(title, 10, 600), viewW: tw, rtl: ARABIC.test(title) }, shiftX: 0, label: true });
  add('artist', 'part', ax + as + 8, np[1] + 22, tw, 13, litText(P, L, ARABIC.test(artist) ? tw : 0, 9.5, artist, 7.4, 500, .72), { clip: [0, 0, tw, 13], label: true });
  const tt = fmtT(st.posS || 0) + ' / ' + fmtT(st.durS || 0) + (st.factsShort ? '  ·  ' + st.factsShort : '');
  add('hitInfo', 'hit', ax + as + 8, np[1] + 4, tw, 30, '', { act: 'info' });
  add('time', 'part', ax + as + 8, np[1] + 34, tw, 14, litText(P, L, 0, 9.5, tt, 7.6, 500, .9), { label: true, act: 'counter' });
  add('npGlass', 'still', np[0], np[1], np[2], np[3], displayGlassOver(P, np[2], np[3], 4));
  add('lampTuned', 'part', lampsAt[0], lampsAt[1], 12, 12, lamp(P, L, st.tuned != null && st.tuned >= 0));
  add('lampPlay', 'part', lampsAt[0] + 60, lampsAt[1], 12, 12, lamp(P, L, !!st.playing));
  // source selector: each position has a small lamp; the chosen one is lit and its name stands out
  {
    const bx = src[0] - 62, by = src[1] - 46;
    let leg = '';
    SOURCES.forEach((t, i) => {
      if (t === 'RADIO' && st.noRadio) return;
      const on = (st.source || 0) === i;
      const a = (-150 + i * 40) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), R0 = src[2] / 2;
      const lx = src[0] + (R0 + 7) * c - bx, ly = src[1] + (R0 + 7) * sn - by;
      const tx = src[0] + (R0 + 13.5) * c - bx, ty = src[1] + (R0 + 13.5) * sn - by;
      leg += `<circle cx="${r2(lx)}" cy="${r2(ly)}" r="2" fill="#141414" opacity=".8"/><circle cx="${r2(lx)}" cy="${r2(ly)}" r="1.35" fill="${on ? rgba(L, 1) : '#3a3532'}"/>`;
      if (on) leg += `<circle cx="${r2(lx)}" cy="${r2(ly)}" r="3.2" fill="${rgba(L, .55)}" filter="url(#${P}b1)"/>`;
      leg += txt(P, m, r2(tx + (c < -.2 ? -1 : c > .2 ? 1 : 0)), r2(ty + 2), t, { size: on ? 5 : 4.6, weight: on ? 700 : 500, ls: .8, op: on ? 1 : .6, anchor: c < -.2 ? 'end' : c > .2 ? 'start' : 'middle' });
    });
    add('srcLegend', 'part', bx, by, 124, 40, leg, { act: 'knob:source' });
  }
  [['src', src, -150 + (st.source || 0) * 40 + 90, 'knob:source'], ['vol', vol, -135 + 270 * (st.vol == null ? .6 : st.vol), 'knob:vol'], ['fly', fly, st.flyAng || 20, 'knob:tune']].forEach(([n, [kx, ky, kd], ang, act]) => {
    const R = kd / 2;
    add(n + 'Skirt', 'part', kx - R, ky - R, kd, kd, knobSkirt(P, m, R), { origin: [R, R], rotate: ang, act });
    add(n + 'Face', 'still', kx - R, ky - R, kd, kd, knobFace(P, m, R, L));
    add(n + 'Pointer', 'part', kx - R, ky - R, kd, kd, n === 'fly' ? flyDimple(P, m, R) : knobPointer(P, m, R), { origin: [R, R], rotate: ang });
    add('hit_' + n, 'hit', kx - R - 6, ky - R - 6, kd + 12, kd + 12, '', { act });
  });
  keyRow(add, P, m, L, kb[0] + 3, kb[1] + 3, TKEYS, st);
  formButtons(add, P, m, L, sml, Object.assign({}, st, { form: 'L' }));
  add('btnTuneDown', 'part', ...F(394, 12), 18, 14, winBtn(P, m, 'left'), { act: 'tune:-' });
  add('btnTuneUp', 'part', ...F(414, 12), 18, 14, winBtn(P, m, 'right'), { act: 'tune:+' });
  add('btnNow', 'part', ...F(444, 12), 40, 14, pushBtn(P, m, L, 'NOW', 40, st.nowLit), { act: 'now' });
  add('btnRadio', 'part', ...F(486, 12), 40, 14, pushBtn(P, m, L, 'RADIO', 40, st.radioLit), { act: 'radio' });
  addSeek(add, P, m, ...F(298, 214), 120, st);
  add('hitDial', 'hit', ...dial, '', { act: 'dial' });
  return { form: 'L', w: W, h: H, layers, mat: m, light: L, prefix: P, px, dial: { x: dial[0], w: dial[2], step: STATION } };
}
function flyDimple(P, m, R) {
  const fr = R * .74, x = R + fr * .52, y = R;
  return `<circle cx="${x + .4}" cy="${y + .8}" r="6.2" fill="#fff" opacity=".25"/><circle cx="${x}" cy="${y}" r="6" fill="#000" opacity=".35"/><circle cx="${x}" cy="${y}" r="5.2" fill="url(#${P}lightTL)" opacity=".6" transform="rotate(180 ${x} ${y})"/>`;
}
/* the station scale; x=0 is the first station; the player slides it under the needle */
function dialStrip(P, L, stations, vw, vh, tuned) {
  const glow = mix(L, [255, 244, 220], .35), n = Math.max(1, stations.length);
  let s = `<g transform="translate(${vw / 2} 0)">`;
  for (let i = -5; i <= (n - 1) * 10 + 5; i++) {
    const x = i * STATION / 10;
    s += `<line x1="${r2(x)}" y1="${i % 10 ? 53 : 49}" x2="${r2(x)}" y2="59" stroke="${rgba(glow, i % 10 ? .4 : .75)}" stroke-width="${i % 10 ? .5 : .9}"/>`;
  }
  stations.forEach((name, i) => {
    const x = i * STATION, on = i === tuned;
    const nm = name.length > 20 ? name.slice(0, 19) + '…' : name;
    s += `<line x1="${x}" y1="${i % 2 ? 33 : 25}" x2="${x}" y2="47" stroke="${rgba(glow, .35)}" stroke-width=".5"/>`;
    s += `<text x="${x}" y="${i % 2 ? 30 : 22}" font-family="${FONT}" font-size="8" font-weight="${on ? 600 : 500}" text-anchor="middle" fill="${on ? rgba(mix(L, [255, 255, 255], .3), 1) : rgba(glow, .8)}"${ARABIC.test(nm) ? ' direction="rtl"' : ''}>${esc(nm)}</text>`;
    s += `<text x="${x}" y="69" font-family="${FONT}" font-size="5.6" font-weight="500" text-anchor="middle" fill="${rgba(glow, .6)}">${i + 1}</text>`;
  });
  return s + '</g>';
}

/* ================================================================== minimised: a slim strip */
const SHADE = { w: 410, h: 34 };
function shade(o) {
  const m = MATS[o.mat], L = LIGHTS[o.light].c, st = o.state, px = o.px || 2, P = o.prefix || 'z';
  const W = SHADE.w, H = SHADE.h, F = (x, y) => [x, y];
  const layers = [], add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;
  const disp = [8, 6, 250, 22], kb = [266, 5], at = [334, 10];
  let s = '';
  if (m.caseTex) s += `<rect width="${W}" height="${H}" fill="url(#${P}t_walnut)"/>` + grain(P, 0, 0, W, H, .3) + face(P, m, L, 4, 3, W - 8, H - 6, px);
  else s += face(P, m, L, 0, 0, W, H, px);
  s += displayGlass(P, m, L, ...disp);
  s += well(P, m, kb[0], kb[1], 64, 24, 2.5, '#0e0e0f');
  s += well(P, m, at[0] - 3, at[1] - 2, 64, 18, 3, '#111');
  add('base', 'still', 0, 0, W, H, s);
  const title = st.lyrics && st.title ? lines(st)[0] : st.title ? st.title + (st.artist ? '  ·  ' + st.artist : '') : 'Nothing playing';
  const tw = disp[2] - 52, strip = textW(title, 9, 600);
  add('title', 'part', disp[0] + 7, disp[1] + 2, tw, 18, litText(P, L, ARABIC.test(title) ? tw : 0, 12.6, title, 9, 600), { clip: [0, 0, tw, 18], marquee: { textW: strip, viewW: tw, rtl: ARABIC.test(title) }, shiftX: 0, label: true });
  const tt = fmtT(st.counterLeft ? (st.durS || 0) - (st.posS || 0) : st.posS || 0, st.counterLeft);
  add('time', 'part', disp[0] + disp[2] - 44, disp[1] + 2, 38, 18, litText(P, L, 37, 12.6, tt, 9.5, 500, 1, 'end'), { act: 'counter', label: true });
  add('dispGlass', 'still', ...disp, displayGlassOver(P, disp[2], disp[3], 4));
  add('hitInfo', 'hit', disp[0], disp[1], disp[2] - 48, disp[3], '', { act: 'info' });
  keyRow(add, P, m, L, kb[0] + 3, kb[1] + 3, [['playpause', 32], ['ff', 23]], st, 18);
  add('btnSet', 'part', at[0], at[1], 18, 14, setBtn(P, m, !!st.drawer), { act: 'drawer' });
  add('btnRestore', 'part', at[0] + 20, at[1], 18, 14, winBtn(P, m, 'restore'), { act: 'unshade' });
  add('btnClose', 'part', at[0] + 40, at[1], 18, 14, winBtn(P, m, 'close'), { act: 'close' });
  return { form: 'Z', w: W, h: H, layers, mat: m, light: L, prefix: P, px };
}

/* compose all layers into one SVG (pictures, and the inside-Spotify fallback) */
function composeSVG(D) {
  let body = '';
  D.layers.forEach((l) => {
    if (l.kind === 'hit') return;
    let tf = `translate(${r2(l.x)} ${r2(l.y)})`;
    let inner = l.svg;
    if (l.shiftX) inner = `<g transform="translate(${r2(l.shiftX)} 0)">${inner}</g>`;
    if (l.shiftY) inner = `<g transform="translate(0 ${r2(l.shiftY)})">${inner}</g>`;
    if (l.scale) inner = `<g transform="translate(${l.origin[0]} ${l.origin[1]}) scale(${r2(l.scale * 1000) / 1000}) translate(${-l.origin[0]} ${-l.origin[1]})">${inner}</g>`;
    if (l.rotate) inner = `<g transform="rotate(${r2(l.rotate)} ${l.origin[0]} ${l.origin[1]})">${inner}</g>`;
    if (l.clip) { const id = `${D.prefix}c_${l.name}`; inner = `<clipPath id="${id}"><rect x="${l.clip[0]}" y="${l.clip[1]}" width="${l.clip[2]}" height="${l.clip[3]}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`; }
    body += `<g data-layer="${l.name}" data-kind="${l.kind}" data-box="${r2(l.x)} ${r2(l.y)} ${r2(l.w)} ${r2(l.h)}" transform="${tf}">${inner}</g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${D.w} ${D.h}" width="${D.w}" height="${D.h}"><style>${FONTCSS}</style>${defs(D.prefix, D.px)}${body}</svg>`;
}

/* ================================================================== the collection: four players, each its own product
   Silver (a late-1970s silver deck), Black '84 (logic-control era), Black glass (glass-fronted, symmetric),
   Bauhaus (a white radio-cassette after Braun). They share only the cassette and the small helpers above. */

/* ---------- the cassette, closer to the real thing: two shell halves, five screws, write-protect tabs,
   the tape running across the head openings with its felt pad, and colours taken from the album artwork */
const darken = (c, t) => mix(c, [0, 0, 0], t), tintW = (c, t) => mix(c, [255, 255, 255], t);
const lumOf = (c) => .3 * c[0] + .59 * c[1] + .11 * c[2];
function casPalette(st) {
  const pal = st.palette;
  if (!pal) return { shell: [38, 38, 41], shellHi: [70, 70, 74], band: [200, 120, 50], light: false };
  const d = pal.dom, light = lumOf(d) > 175;
  const shell = light ? mix(d, [232, 230, 224], .78) : mix(d, [16, 16, 18], .66);
  return { shell, shellHi: tintW(shell, .18), band: pal.vivid || d, light, art: st.art };
}
function cas2Under(p, pc) {
  const [wx, wy, ww, wh] = CAS.win;
  return `<rect x="0" y="0" width="${CAS.W}" height="${CAS.H}" rx="2.6" fill="rgb(${darken(pc.shell, .45)})"/><rect x="${wx}" y="${wy - 8}" width="${ww}" height="${wh + 16}" fill="#231e1b"/>`;
}
function cas2Over(p, L, st, k = 1.9) {
  const pc = casPalette(st), W = CAS.W, H = CAS.H, [wx, wy, ww, wh] = CAS.win;
  const win = `M${wx + 3} ${wy}H${wx + ww - 3}A3 3 0 0 1 ${wx + ww} ${wy + 3}V${wy + wh - 3}A3 3 0 0 1 ${wx + ww - 3} ${wy + wh}H${wx + 3}A3 3 0 0 1 ${wx} ${wy + wh - 3}V${wy + 3}A3 3 0 0 1 ${wx + 3} ${wy}Z`;
  const shell = `M2.6 0H${W - 2.6}A2.6 2.6 0 0 1 ${W} 2.6V${H - 2.6}A2.6 2.6 0 0 1 ${W - 2.6} ${H}H2.6A2.6 2.6 0 0 1 0 ${H - 2.6}V2.6A2.6 2.6 0 0 1 2.6 0Z`;
  const lab = [7.4, 3.4, W - 14.8, 41.4], id = U(p), ink = '#2a2622', soft = '#4c453d';
  // printed large enough to read at the player's size; on a small cassette the label is only a picture (the player shows the song elsewhere)
  const small = k < 1.6, ts = small ? 4.1 : Math.min(5.4, Math.max(4.4, 10.8 / 1.2 / k)), deco = small ? ' data-deco="1"' : '';
  const title = st.title || 'No tape', artist = st.artist || '', album = st.album || '';
  let s = `<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgb(${pc.shellHi})"/><stop offset=".5" stop-color="rgb(${pc.shell})"/><stop offset="1" stop-color="rgb(${darken(pc.shell, .2)})"/></linearGradient>
  <path d="${shell}${win}" fill="url(#${id}s)" fill-rule="evenodd"/>
  <path d="${shell}" fill="none" stroke="#fff" stroke-opacity="${pc.light ? .5 : .14}" stroke-width=".35"/>`;
  // write-protect tabs along the top edge
  s += [9.5, W - 13.5].map((x) => `<rect x="${x}" y="0" width="4" height="1.6" fill="rgb(${darken(pc.shell, .55)})"/>`).join('');
  // paper label around the window: the album's art on the left, title and artist set like a pre-recorded tape
  s += `<clipPath id="${id}l"><path d="M${lab[0] + 1.4} ${lab[1]}H${lab[0] + lab[2] - 1.4}A1.4 1.4 0 0 1 ${lab[0] + lab[2]} ${lab[1] + 1.4}V${lab[1] + lab[3]}H${lab[0]}V${lab[1] + 1.4}A1.4 1.4 0 0 1 ${lab[0] + 1.4} ${lab[1]}Z${win}" clip-rule="evenodd"/></clipPath>
  <g clip-path="url(#${id}l)"><rect x="${lab[0]}" y="${lab[1]}" width="${lab[2]}" height="${lab[3]}" fill="#f2eee5"/>
  <rect x="${lab[0]}" y="${wy + wh + 1.6}" width="${lab[2]}" height="${lab[1] + lab[3] - wy - wh - 1.6}" fill="rgb(${pc.band})"/>
  <rect x="${lab[0]}" y="${wy + wh + 1.1}" width="${lab[2]}" height=".35" fill="rgb(${pc.band})" opacity=".6"/></g>`;
  const ax = lab[0] + 2.2, ay = lab[1] + 2.2, as = 11.6;
  if (pc.art) s += `<clipPath id="${id}a"><rect x="${ax}" y="${ay}" width="${as}" height="${as}" rx=".5"/></clipPath><image href="${pc.art}" x="${ax}" y="${ay}" width="${as}" height="${as}" clip-path="url(#${id}a)" preserveAspectRatio="xMidYMid slice"/><rect x="${ax}" y="${ay}" width="${as}" height="${as}" rx=".5" fill="none" stroke="#000" stroke-opacity=".18" stroke-width=".2"/>`;
  else s += `<rect x="${ax}" y="${ay}" width="${as}" height="${as}" rx=".5" fill="rgb(${pc.band})" opacity=".5"/>`;
  const tx = ax + as + 2.2, maxW = lab[0] + lab[2] - tx - 6.4;
  const fit = (t, size, wt) => (textW(t, size, wt) > maxW ? ` textLength="${r2(maxW)}" lengthAdjust="spacingAndGlyphs"` : '');
  const rtl = (t) => (ARABIC.test(t) ? ' direction="rtl" unicode-bidi="plaintext"' : '');
  // a title that would have to be squeezed hard is cut instead
  const cut = (t, size, wt) => { if (textW(t, size, wt) <= maxW * 1.25) return t; let u = t; while (u.length > 4 && textW(u + '…', size, wt) > maxW * 1.2) u = u.slice(0, -1); return u.trimEnd() + '…'; };
  const T = cut(title, ts, 600), A = cut(artist, ts, 500);
  s += `<g${deco}><text x="${tx}" y="${r2(ay + ts * .8)}" font-family="${FONT}" font-size="${r2(ts)}" font-weight="600" fill="${ink}"${fit(T, ts, 600)}${rtl(T)}>${esc(T)}</text>
  <text x="${tx}" y="${r2(ay + ts * .8 + ts * 1.3)}" font-family="${FONT}" font-size="${r2(ts)}" font-weight="500" fill="${soft}"${fit(A, ts, 500)}${rtl(A)}>${esc(A)}</text></g>
  <g data-deco="1"><circle cx="${lab[0] + lab[2] - 3.6}" cy="${ay + 3}" r="2.1" fill="none" stroke="${ink}" stroke-width=".3"/><text x="${lab[0] + lab[2] - 3.6}" y="${ay + 4.15}" font-family="${FONT}" font-size="3.1" font-weight="700" text-anchor="middle" fill="${ink}">A</text>
  <text x="${lab[0] + 2.2}" y="${lab[1] + lab[3] - 1.4}" font-family="${FONT}" font-size="2.8" font-weight="600" letter-spacing=".4" fill="${lumOf(pc.band) > 150 ? ink : '#fff'}">${esc((st.facts || 'STEREO').toUpperCase())}</text>
  <text x="${lab[0] + lab[2] - 2.2}" y="${lab[1] + lab[3] - 1.4}" font-family="${FONT}" font-size="2.8" font-weight="600" text-anchor="end" fill="${lumOf(pc.band) > 150 ? ink : '#fff'}">${esc(st.dur || '')}</text></g>
  <path d="${win}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width=".45"/>`;
  for (let i = 0; i <= 12; i++) { const x = wx + 8 + i * (ww - 16) / 12; s += `<line x1="${r2(x)}" y1="${wy + wh - .6}" x2="${r2(x)}" y2="${wy + wh - (i % 3 ? 1.5 : 2.6)}" stroke="#fff" stroke-opacity=".32" stroke-width=".2"/>`; }
  s += `<path d="M${wx} ${wy} H${wx + ww} V${wy + 4.5} L${wx} ${wy + 11}Z" fill="#fff" opacity=".07"/>`;
  // the head end: raised, wider at the edge, with the five openings the tape crosses
  const hd = darken(pc.shell, .12);
  s += `<path d="M21.6 49.4 H${W - 21.6} L${W - 13.8} ${H} H13.8Z" fill="rgb(${hd})"/>
  <path d="M21.6 49.4 H${W - 21.6}" stroke="#fff" stroke-opacity="${pc.light ? .5 : .16}" stroke-width=".3"/>`;
  const holes = [[15.6, 5.2], [32.4, 7.6], [46.2, 8], [60.4, 7.6], [79.6, 5.2]];
  s += holes.map(([x, w]) => `<rect x="${x}" y="${H - 3.6}" width="${w}" height="3.6" fill="#0b0b0c"/>`).join('');
  // felt pad on its spring behind the tape, at the head opening; the tape itself, crossing every opening
  s += `<rect x="${W / 2 - 2.4}" y="${H - 2.1}" width="4.8" height="1.3" fill="#cdbb95"/><rect x="${W / 2 - 1.2}" y="${H - 3.4}" width="2.4" height="1.3" fill="#8f8a80"/>`;
  s += holes.map(([x, w]) => `<rect x="${x}" y="${H - 1.05}" width="${w}" height=".95" fill="#5a3a20"/><rect x="${x}" y="${H - 1.05}" width="${w}" height=".22" fill="#a2774c" opacity=".7"/>`).join('');
  s += [[25.6, 57.4], [W - 25.6, 57.4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="#080809"/>`).join('');
  [[4.2, 4.2], [W - 4.2, 4.2], [4.2, H - 4.2], [W - 4.2, H - 4.2], [W / 2, 53.6]].forEach(([x, y], i) => {
    s += `<circle cx="${x}" cy="${y}" r="1.5" fill="rgb(${darken(pc.shell, .6)})"/><circle cx="${x}" cy="${y}" r="1.05" fill="#8a8e93"/><circle cx="${x - .25}" cy="${y - .3}" r=".5" fill="#c9cdd1" opacity=".7"/><path d="M${x - .75} ${y}H${x + .75}M${x} ${y - .75}V${y + .75}" stroke="#2a2a2a" stroke-width=".3" transform="rotate(${[12, 40, 75, 25, 60][i]} ${x} ${y})"/>`;
  });
  return s;
}
/* cassette layers for any player: interior, both reels, the shell with its label */
function addCassette(add0, P, L, st, x, y, k, light) {
  const pc = casPalette(st), cw = CAS.W * k, ch = CAS.H * k, later = [];
  const add = (...a) => later.push(a);
  addCassette.pending = () => { later.forEach((a) => add0(...a)); later.length = 0; };
  const out = `<g transform="translate(${x} ${y}) scale(${k})">${cas2Under(P, pc)}</g>`;
  const [rl, rr] = packRadii(st.prog || 0);
  [['reelL', CAS.hubL, rl, st.rotL || 0], ['reelR', CAS.hubR, rr, st.rotR || 40]].forEach(([n, h, rad, rot]) => {
    const R = CAS.packMax * k;
    add(n + 'Pack', 'part', x + h[0] * k - R, y + h[1] * k - R, 2 * R, 2 * R, `<g transform="scale(${k})">${reelPack(P)}</g>`, { origin: [R, R], scale: rad / CAS.packMax });
    const hr = CAS.hubR0 * k;
    add(n + 'Hub', 'part', x + h[0] * k - hr, y + h[1] * k - hr, 2 * hr, 2 * hr, `<g transform="scale(${k})">${reelHub(P)}</g>`, { origin: [hr, hr], rotate: rot });
  });
  add('cassette', 'label', x, y, cw, ch, `<g transform="scale(${k})">${cas2Over(P, L, st, k)}</g>`);
  if (light) add('casLight', 'still', x, y, cw, ch, `<radialGradient id="${P}cl" cx=".5" cy="-.1" r=".9"><stop offset="0" stop-color="${rgba(light, .32)}"/><stop offset="1" stop-color="${rgba(light, 0)}"/></radialGradient><rect width="${cw}" height="${ch}" rx="${2.6 * k}" fill="url(#${P}cl)"/>`);
  return out;
}

/* ---------- shared small parts */
function displayLine(st, fallback) {
  if (st.lyrics) return st.title ? (st.lyricNow || st.lyricMsg || '♪') : 'Nothing playing';
  return fallback;
}
// a polished, diamond-cut chamfer around an opening or a panel: bright where it faces the light, dark below
function chamfer(P, x, y, w, h, r, t = 1.6) {
  const id = U(P);
  return `<linearGradient id="${id}" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".45" stop-color="#fff" stop-opacity=".35"/><stop offset=".55" stop-color="#000" stop-opacity=".25"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
  <rect x="${x - t / 2}" y="${y - t / 2}" width="${w + t}" height="${h + t}" rx="${r + t / 2}" fill="none" stroke="url(#${id})" stroke-width="${t}"/>`;
}
// a bat-handle toggle seen from the front: hex nut, chrome bushing, lever pointing up, level or down
function toggle(P, pos) {
  const dy = [-1, 0, 1][pos], id = U(P);
  let s = `<polygon points="0,-7 6.06,-3.5 6.06,3.5 0,7 -6.06,3.5 -6.06,-3.5" fill="#6f747a"/><polygon points="0,-7 6.06,-3.5 6.06,3.5 0,7 -6.06,3.5 -6.06,-3.5" fill="url(#${P}lightTL)" opacity=".8"/>
  <circle r="4.2" fill="#2b2d30"/><radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#b8bdc2"/><stop offset="1" stop-color="#5d6268"/></radialGradient><circle r="3.6" fill="url(#${id})"/>`;
  if (dy === 0) s += `<ellipse rx="3" ry="3" fill="#e9ecef"/><circle r="1.4" fill="#9aa0a6"/>`;
  else {
    const len = 13, tip = dy * len;
    s += `<path d="M-1.7 0 L-2.6 ${tip} A2.6 2.6 0 0 0 2.6 ${tip} L1.7 0Z" fill="#000" opacity=".35" filter="url(#${P}b1)" transform="translate(1.5 ${dy > 0 ? 2 : 2})"/>
    <linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d838a"/><stop offset=".35" stop-color="#ffffff"/><stop offset=".7" stop-color="#a6acb2"/><stop offset="1" stop-color="#5a5f65"/></linearGradient>
    <path d="M-1.7 0 L-2.6 ${tip} A2.6 2.6 0 0 0 2.6 ${tip} L1.7 0Z" fill="url(#${id}b)"/><ellipse cx="0" cy="${tip}" rx="2.6" ry="1.4" fill="#f4f6f8"/>`;
  }
  return s;
}
// a dot-matrix look for fluorescent text: the text, seen through a mask of round dots
function dotMask(P, w, h, pitch = 1.25, rf = .36) {
  const id = U(P);
  return { id, def: `<pattern id="${id}p" patternUnits="userSpaceOnUse" width="${pitch}" height="${pitch}"><circle cx="${pitch / 2}" cy="${pitch / 2}" r="${r2(pitch * rf)}" fill="#fff"/></pattern><mask id="${id}"><rect width="${w}" height="${h}" fill="url(#${id}p)"/></mask>` };
}
function vfdWindow(P, m, x, y, w, h, tint) {
  // dark filter glass, the faint wires stretched across a fluorescent display, and the reflection of the room
  let inner = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#050908"/>`;
  [.22, .5, .78].forEach((f) => { inner += `<line x1="${x}" y1="${r2(y + h * f)}" x2="${x + w}" y2="${r2(y + h * f)}" stroke="#a9b8b3" stroke-opacity=".09" stroke-width=".35"/>`; });
  return well(P, m, x, y, w, h, 3, '#050908', inner);
}
function glowText(P, L, x, y, t, size, weight, op = 1, anchor = 'start', ls = 0) {
  const b = `x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" letter-spacing="${ls}" text-anchor="${anchor}"${ARABIC.test(t) ? ' direction="rtl"' : ''}`;
  return `<text ${b} fill="${rgba(L, .5 * op)}" filter="url(#${P}b1)">${esc(t)}</text><text ${b} fill="${rgba(tintW(L, .25), op)}">${esc(t)}</text>`;
}

/* ================================================================== SILVER: a late-1970s silver deck, refined */
const SILVER = { w: 560, h: 250 };
function silver(o) {
  UID = 0;      // the same ids every time it is drawn, so unchanged parts are never redrawn
  const m = MATS.alu, L = LIGHTS.amber.c, st = o.state, px = o.px || 2, P = o.prefix || 'si', W = SILVER.w, H = SILVER.h;
  const layers = [], add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;
  const door = [20, 40, 222, 152], met = [[256, 42, 94, 58], [360, 42, 94, 58]], cnt = [474, 44], info = [256, 108, 198, 18];
  const tg = [[270, 170], [356, 170]], knob = [500, 164, 62], keys = [20, 203], seek = [362, 215, 116];
  const SKEYS = [['eject', 34], ['rew', 42], ['stop', 42], ['play', 58], ['pause', 42], ['ff', 42], ['heart', 32]];
  let s = face(P, m, L, 0, 0, W, H, px);
  // the panel's own diamond-cut edge, and a hairline groove under the name
  s += `<rect x=".8" y=".8" width="${W - 1.6}" height="${H - 1.6}" rx="2" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6"/><rect x="0" y="0" width="${W}" height="${H}" rx="2.4" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".8"/>
  <rect x="18" y="31" width="${W - 36}" height=".7" fill="#000" opacity=".28"/><rect x="18" y="31.7" width="${W - 36}" height=".7" fill="#fff" opacity=".7"/>`;
  [[9, 9], [W - 9, 9], [9, H - 9], [W - 9, H - 9]].forEach(([x, y], i) => { s += screw(P, m, x, y, 2.6, [20, 65, 110, 35][i]); });
  s += txt(P, m, 22, 24, 'RETRO PLAYER', { size: 10, weight: 600, ls: 3.2 }) + txt(P, m, 156, 24, 'CASSETTE DECK  SD-78', { size: 7.6, weight: 600, ls: 1.4 });
  s += buttonWells(P, m, [W - 13 - FB_W, 14]);
  // the cassette well and its door, framed by a bright chamfer
  s += well(P, m, ...door, 5, '#0a0a0b') + chamfer(P, ...door, 5);
  const k = 1.9, cw = CAS.W * k, ch = CAS.H * k, cx = door[0] + (door[2] - cw) / 2, cy = door[1] + (door[3] - ch) / 2 + 2;
  s += addCassette(add, P, L, st, cx, cy, k, null);
  // two VU meters in polished bezels
  met.forEach(([x, y, w, h], i) => { s += vuStatic(P, m, L, x, y, w, h, i ? 'R' : 'L', .2) + chamfer(P, x, y, w, h, 3, 1.8); });
  s += displayGlass(P, m, L, ...info) + chamfer(P, ...info, 4, 1.2);
  // mechanical counter, with its reset button
  const C = counterStatic(P, m, cnt[0], cnt[1], 4);
  s += C.svg + chamfer(P, cnt[0], cnt[1], C.w, C.h, 2.5, 1.2) + txt(P, m, cnt[0], cnt[1] + 35, 'COUNTER', { size: 7.6, ls: 1.2 });
  s += txt(P, m, cnt[0] + 15, cnt[1] + 53, 'PLAY', { size: 7.6, ls: 1 }) + txt(P, m, cnt[0] + 15, cnt[1] + 69, 'REMAIN', { size: 7.6, ls: 1 });
  // two bat-handle toggles in place of slide switches
  [['SHUFFLE', ['SMART', 'ON', 'OFF']], ['REPEAT', ['ONE', 'ALL', 'OFF']]].forEach(([name, pos], i) => {
    const [x, y] = tg[i];
    s += txt(P, m, x - 8, y - 32, name, { size: 7.6, ls: 1.2 });
    pos.forEach((t, j) => {
      const ty = y - 15 + j * 15;
      s += `<rect x="${x + 11}" y="${ty - .4}" width="5" height=".8" fill="${m.ink}" opacity=".8"/>`;
    });
  });
  s += knobStatic(P, m, knob[0], knob[1], knob[2], true) + txt(P, m, knob[0], knob[1] + knob[2] / 2 + 15, 'VOLUME', { size: 7.6, anchor: 'middle', ls: 1.2 });
  s += well(P, m, keys[0], keys[1], kbedW(SKEYS), 34, 2.5, '#0e0e0f');
  s += seekStatic(P, m, seek[0], seek[1], seek[2], 'TAPE POSITION');
  add('base', 'still', 0, 0, W, H, s);
  addCassette.pending();
  add('door', 'still', ...door, doorPanel(P, door[2], door[3], { frame: 11, r: 5, frameStops: '<stop offset="0" stop-color="#e6e8ea"/><stop offset=".5" stop-color="#bfc3c7"/><stop offset="1" stop-color="#9ea3a8"/>', frameTex: `url(#${P}t_alu)`, frameTexOp: .55, tint: '#2a2018', tintOp: .12, pin: '#6c7075' }), { door: true });
  met.forEach(([x, y, w, h], i) => {
    add('needle' + i, 'part', x, y, w, h + 26, vuNeedle(P, w, h), { origin: [w / 2, h + 26], rotate: vuAngle((st.levels || [-8, -9])[i]), clip: [0, 0, w, h] });
    add('vuglass' + i, 'still', x, y, w, h, glassOver(P, w, h));
  });
  {
    const [ix, iy, iw, ih] = info, t = displayLine(st, st.facts || (st.title ? `${st.title}  ·  ${st.artist || ''}` : 'Nothing playing'));
    add('info', 'part', ix + 6, iy + 1, iw - 12, ih - 2, litText(P, L, 0, 12, t, 9, 600, 1), { clip: [0, 0, iw - 12, ih - 2], label: true, marquee: { textW: textW(t, 9, 600), viewW: iw - 12 } });
    add('hitInfo', 'hit', ix, iy, iw, ih, '', { act: 'info' });
    add('infoGlass', 'still', ix, iy, iw, ih, displayGlassOver(P, iw, ih, 4));
  }
  const tt = Math.max(0, Math.floor(st.posS || 0)), dg = [Math.floor(tt / 600) % 10, Math.floor(tt / 60) % 10, Math.floor(tt % 60 / 10), tt % 10];
  dg.forEach((d, i) => {
    const x = cnt[0] + 4 + i * C.dw + (i >= 2 ? 6 : 0), y = cnt[1] + 2.5;
    add('drum' + i, 'part', x, y, C.dw - 1.2, 17, drum(P, C.dw, 17), { shiftY: -(d + 1) * 17, clip: [0, 0, C.dw - 1.2, 17] });
    add('drumShade' + i, 'still', x, y, C.dw - 1.2, 17, drumShade(C.dw, 17));
  });
  add('counterGlass', 'still', cnt[0], cnt[1], C.w, C.h, glassOver(P, C.w, C.h, 2.5));
  add('hitCounter', 'hit', cnt[0] - 4, cnt[1] - 4, C.w + 8, 78, '', { act: 'counter' });
  add('lampPlay', 'part', cnt[0], cnt[1] + 44, 12, 12, lamp(P, L, !!st.playing));
  add('lampLeft', 'part', cnt[0], cnt[1] + 60, 12, 12, lamp(P, L, !!st.counterLeft));
  [[0, st.shuffle || 0, ['SMART', 'ON', 'OFF']], [1, st.repeat || 0, ['ONE', 'ALL', 'OFF']]].forEach(([i, v, names]) => {
    const [x, y] = tg[i], act = i ? 'switch:repeat' : 'switch:shuffle';
    add('toggle' + i, 'part', x - 13, y - 26, 26, 52, `<g transform="translate(13 26) scale(1.3)">${toggle(P, 2 - v)}</g>`, { act, swV: [y - 22.5, 45] });
    add('toggleNames' + i, 'part', x + 19, y - 24, 46, 48, names.map((t, j) => txt(P, m, 0, 24 - 15 + j * 15 + 2.7, t, { size: 7.6, ls: .8, weight: 2 - j === v ? 700 : 600, op: 2 - j === v ? 1 : .78 })).join(''), { act, swV: [y - 22.5, 45] });
    // the whole column answers: the lever, the position names and the space between
    add('hitToggle' + i, 'hit', x - 16, y - 23, 82, 46, '', { act, swV: [y - 22.5, 45] });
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
    const icon = n === 'heart' ? (st.liked ? 'heart' : 'heartO') : n;
    add('key_' + n, 'part', x, keys[1] + 3, w, 28, key(P, m, L, w, 28, icon, state, n === 'heart' && st.liked), { act: 'key:' + n });
    x += w + 3;
  });
  formButtons(add, P, m, L, [W - 13 - FB_W, 14], Object.assign({}, st, { form: 'M', model: 'silver' }));
  addSeek(add, P, m, seek[0], seek[1], seek[2], st);
  return { form: 'M', model: 'silver', w: W, h: H, layers, mat: m, light: L, prefix: P, px };
}

/* ================================================================== BLACK '84: the logic-control deck */
const B84L = [94, 238, 208], B84HOT = [255, 128, 64], B84SEG = 30, B84SW = 196 / 30;
const b84Seg = (db) => Math.max(0, Math.min(B84SEG, Math.round((db + 33) / 39 * B84SEG)));
function b84Bars(P, lv, pk) {
  let bars = '';
  [0, 1].forEach((r) => {
    const n = b84Seg(lv[r]), p = b84Seg(pk[r]);
    for (let i = 0; i < n; i++) bars += `<rect x="${r2(i * B84SW)}" y="${r * 11}" width="${r2(B84SW - 1.3)}" height="6" fill="${rgba(i >= 25 ? B84HOT : tintW(B84L, .15), 1)}"/>`;
    if (p > n) bars += `<rect x="${r2((p - 1) * B84SW)}" y="${r * 11}" width="${r2(B84SW - 1.3)}" height="6" fill="${rgba(p > 25 ? B84HOT : tintW(B84L, .15), 1)}"/>`;
  });
  return `<g filter="url(#${P}b1)" opacity=".55">${bars}</g>${bars}`;
}
const B84 = { w: 584, h: 236 };
function black84(o) {
  UID = 0;      // the same ids every time it is drawn, so unchanged parts are never redrawn
  const m = MATS.anod, L = [94, 238, 208], HOT = [255, 128, 64], st = o.state, px = o.px || 2, P = o.prefix || 'bk', W = B84.w, H = B84.h;
  const layers = [], add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;
  const door = [18, 42, 214, 136], vfd = [246, 42, 320, 92], keysY = 160, fnY = 206;
  let s = face(P, m, L, 0, 0, W, H, px);
  // hairline silver rules, the way these decks were finished
  [32, 196].forEach((y) => { s += `<rect x="0" y="${y}" width="${W}" height=".6" fill="#000" opacity=".6"/><rect x="0" y="${y + .6}" width="${W}" height=".5" fill="#d9dde1" opacity=".38"/>`; });
  s += `<rect x="0" y="0" width="${W}" height="1" fill="#fff" opacity=".22"/>`;
  s += txt(P, m, 20, 22, 'RETRO PLAYER', { size: 9.5, weight: 600, ls: 3 }) + txt(P, m, 146, 22, 'DX-84', { size: 9.5, weight: 400, ls: 1.4 });
  s += txt(P, m, 196, 22, 'LOGIC CONTROL', { size: 7.6, weight: 600, ls: 1.2, op: .85 });
  s += buttonWells(P, m, [W - 13 - FB_W, 13]);
  // a lit cassette compartment behind a smoked door with a thin silver trim
  s += well(P, m, ...door, 4, '#070708') + `<rect x="${door[0] - 1.6}" y="${door[1] - 1.6}" width="${door[2] + 3.2}" height="${door[3] + 3.2}" rx="5" fill="none" stroke="#c8ccd1" stroke-opacity=".35" stroke-width=".8"/>`;
  const k = 1.84, cw = CAS.W * k, ch = CAS.H * k, cx = door[0] + (door[2] - cw) / 2, cy = door[1] + (door[3] - ch) / 2 + 1;
  s += addCassette(add, P, L, st, cx, cy, k, [255, 246, 226]);
  // the fluorescent display: one window for everything
  s += vfdWindow(P, m, ...vfd);
  const [vx, vy, vw, vh] = vfd, bx0 = vx + 22, bw = 196, nseg = 30, sw = bw / nseg;
  [0, 1].forEach((r) => {
    s += `<text x="${vx + 8}" y="${vy + 59.4 + r * 11}" font-family="${FONT}" font-size="7.6" font-weight="700" fill="${rgba(L, .62)}">${r ? 'R' : 'L'}</text>`;
    for (let i = 0; i < nseg; i++) s += `<rect x="${r2(bx0 + i * sw)}" y="${vy + 52.6 + r * 11}" width="${r2(sw - 1.3)}" height="6" fill="${rgba(i >= 25 ? HOT : L, .07)}"/>`;
  });
  [['-30', 2], ['-20', 8], ['-10', 15], ['-3', 22], ['0', 25], ['+3', 28]].forEach(([t, i]) => { s += `<text data-scale="1" x="${r2(bx0 + i * sw - .65)}" y="${vy + 81.5}" font-family="${FONT}" font-size="6.4" font-weight="600" text-anchor="middle" fill="${rgba(+t > 0 ? HOT : L, .62)}">${t}</text>`; });
  s += `<rect x="${vx + 236}" y="${vy + 50}" width=".5" height="34" fill="${rgba(L, .12)}"/>`;
  // soft-touch transport: a lamp above each key
  const TK = [['rew', 42], ['play', 60], ['pause', 42], ['stop', 42], ['ff', 42]];
  let kx = vx;
  const kxs = TK.map(([, w]) => { const x0 = kx; kx += w + 7; return x0; });
  s += well(P, m, vx - 4, keysY - 10, kx - vx + 1, 36, 3, '#0b0c0d');
  // volume: two keys, the level shown on the display
  const vk = [vx + 270, keysY];
  s += well(P, m, vk[0] - 4, keysY - 10, 60, 36, 3, '#0b0c0d') + txt(P, m, vk[0] + 26, keysY - 14, 'VOLUME', { size: 7.6, anchor: 'middle', ls: 1.2 });
  // the function keys, each with its own small lamp
  const FK = [['SHUFFLE', 'switch:shuffle', !!st.shuffle], ['REPEAT', 'switch:repeat', !!st.repeat], ['♥ LIKE', 'key:heart', !!st.liked], ['REMAIN', 'counter', !!st.counterLeft], ['DISPLAY', 'info', false]];
  s += txt(P, m, 92, fnY + 10.2, 'OPEN / CLOSE', { size: 7.6, ls: 1, op: .85 });
  add('base', 'still', 0, 0, W, H, s);
  addCassette.pending();

  add('door', 'still', ...door, doorPanel(P, door[2], door[3], { frame: 9, r: 4, frameStops: '<stop offset="0" stop-color="#34363a"/><stop offset="1" stop-color="#1c1d20"/>', frameTex: `url(#${P}t_anod)`, frameTexOp: .5, edgeHi: .3, tint: '#0c1110', tintOp: .2, pin: '#55585d' }), { door: true });
  // display contents
  const dm = dotMask(P, vw, 22);
  const title = st.volShow ? `VOLUME  ${'▮'.repeat(Math.round((st.vol || 0) * 20))}${'▯'.repeat(20 - Math.round((st.vol || 0) * 20))}` : displayLine(st, st.title ? `${st.title}  —  ${st.artist || ''}` : 'NO TAPE');
  add('vfdTitle', 'part', vx + 8, vy + 22, vw - 16, 22, `<defs>${dm.def}</defs><g mask="url(#${dm.id})"><text x="0" y="16" font-family="${FONT}" font-size="15.5" font-weight="700" letter-spacing=".6" fill="${rgba(tintW(L, .2), 1)}">${esc(title.toUpperCase())}</text></g><g filter="url(#${P}b1)" opacity=".5" mask="url(#${dm.id})"><text x="0" y="16" font-family="${FONT}" font-size="15.5" font-weight="700" letter-spacing=".6" fill="${rgba(L, 1)}">${esc(title.toUpperCase())}</text></g>`, { clip: [0, 0, vw - 16, 22], label: true, marquee: { textW: textW(title, 15.5, 700) * 1.08, viewW: vw - 16 } });
  const legends = [['PLAY', !!st.playing], ['PAUSE', !st.playing && st.posS > 0], ['SHUFFLE', !!st.shuffle], ['SMART', st.shuffle === 2], ['REPEAT', !!st.repeat], ['ONE', st.repeat === 2]];
  let lx = 8, ls = '', glow = '';
  legends.forEach(([t, on]) => {
    const tt = `<text x="${lx}" y="9" font-family="${FONT}" font-size="7.6" font-weight="700" letter-spacing=".8" fill="${rgba(on ? tintW(L, .15) : L, on ? 1 : .2)}"${on ? '' : ' data-unlit="1"'}>${t}</text>`;
    ls += tt; if (on) glow += tt; lx += textW(t, 7.6, 700) + t.length * .8 + 12;
  });
  add('vfdLegends', 'part', vx, vy + 5, vw, 12, `<g filter="url(#${P}b1)" opacity=".45">${glow}</g>${ls}`, { label: true });
  const lv = st.levels || [-8, -9], pk = st.peaks || [lv[0] + 3, lv[1] + 3];
  add('bars', 'part', bx0, vy + 52.6, bw, 17, b84Bars(P, lv, pk), { bars: true });
  add('vfdTime', 'part', vx + 244, vy + 50, 70, 30, segTime(P, L, 2, 3, st.counterLeft ? (st.durS || 0) - (st.posS || 0) : st.posS || 0, 22), { label: true });
  const pw = vw - 20, pf = r2(pw * (st.prog || 0));
  add('vfdSeek', 'part', vx + 10, vy + vh - 8, pw, 4, `<rect width="${pw}" height="2" y="1" fill="${rgba(L, .1)}"/><rect width="${pf}" height="2" y="1" fill="${rgba(tintW(L, .15), 1)}"/><rect x="${pf - 1.2}" y="0" width="2.4" height="4" fill="${rgba(tintW(L, .4), 1)}"/>`);
  add('hitSeek', 'hit', vx + 6, vy + vh - 14, pw + 8, 14, '', { act: 'seek', seek: { x0: vx + 10, w: pw } });
  add('vfdGlass', 'still', vx, vy, vw, vh, `<rect width="${vw}" height="${vh}" rx="3" fill="#0d2a26" opacity=".18"/>` + glassOver(P, vw, vh, 3));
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
    const x = vx + i * 64;
    add('fled' + i, 'part', x, fnY + 5.8, 7, 2.4, softLed(P, L, on));
    add('fkey' + i, 'part', x + 10, fnY, 50, 14, `<rect x="0" y="0" width="50" height="14" rx="2" fill="#1b1c1f"/><rect x=".4" y=".3" width="49.2" height=".6" fill="#fff" opacity=".18"/><rect x="0" y="12.8" width="50" height="1.2" rx=".6" fill="#000" opacity=".5"/><text x="25" y="10" font-family="${FONT}" font-size="7.6" font-weight="600" letter-spacing=".5" text-anchor="middle" fill="#d6d9dd">${t}</text>`, { act });
  });
  formButtons(add, P, m, L, [W - 13 - FB_W, 13], Object.assign({}, st, { form: 'M', model: 'black84' }));
  return { form: 'M', model: 'black84', w: W, h: H, layers, mat: m, light: L, prefix: P, px };
}

/* ================================================================== BLACK GLASS: symmetric, glass-fronted, aluminium ends */
const GLASS = { w: 640, h: 252 };
function glass(o) {
  UID = 0;      // the same ids every time it is drawn, so unchanged parts are never redrawn
  const m = MATS.glass, L = [168, 212, 255], BLUE = [70, 150, 255], st = o.state, px = o.px || 2, P = o.prefix || 'gl', W = GLASS.w, H = GLASS.h, E = 20;
  const layers = [], add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;
  const cx0 = W / 2, met = [[cx0 - 122, 46, 116, 66], [cx0 + 6, 46, 116, 66]], win = [E + 22, 46, 152, 90], strip = [cx0 - 122, 122, 244, 22];
  const right = [W - E - 174, 46, 152, 100], btnY = 168, mode = [E + 92, 192, 46], vol = [W - E - 70, 186, 58];
  let s = face(P, m, L, E, 0, W - 2 * E, H, px);
  // polished aluminium end caps, with a top and bottom trim
  const capG = U(P);
  s += `<linearGradient id="${capG}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5c6167"/><stop offset=".25" stop-color="#e9ecef"/><stop offset=".5" stop-color="#a7adb3"/><stop offset=".8" stop-color="#f6f8f9"/><stop offset="1" stop-color="#6b7076"/></linearGradient>`;
  [[0, E], [W - E, E]].forEach(([x, w]) => { s += `<rect x="${x}" y="0" width="${w}" height="${H}" fill="url(#${capG})"/>` + grain(P, x, 0, w, H, .35) + `<rect x="${x}" y="0" width="${w}" height="${H}" fill="url(#${P}lightTL)" opacity=".25"/>`; });
  s += `<rect x="${E}" y="0" width="${W - 2 * E}" height="2.2" fill="url(#${capG})" opacity=".9"/><rect x="${E}" y="${H - 2.2}" width="${W - 2 * E}" height="2.2" fill="url(#${capG})" opacity=".9"/>`;
  // lettering is printed on the back of the glass: green, and only visible because it is lit
  s += glowText(P, tintW(L, .55), cx0, 28, 'RETRO PLAYER', 12, 600, 1, 'middle', 4);
  s += glowText(P, L, cx0, 40, 'G-1  CASSETTE DECK', 7.6, 600, .9, 'middle', 1.6);
  // the tape window on the left and the time on the right, balanced about the meters
  s += well(P, m, ...win, 4, '#030812');
  const k = 1.3, cw = CAS.W * k, ch = CAS.H * k, ccx = win[0] + (win[2] - cw) / 2, ccy = win[1] + (win[3] - ch) / 2;
  s += addCassette(add, P, L, st, ccx, ccy, k, [180, 210, 255]);
  s += well(P, m, right[0], right[1], right[2], 40, 4, '#02060e');
  s += glowText(P, L, right[0] + right[2] / 2, right[1] + 51, 'TIME', 7.6, 600, .9, 'middle', 1.6);
  // blue meters flush behind the glass
  met.forEach(([x, y, w, h], i) => { s += vuStatic(P, m, BLUE, x, y, w, h, i ? 'R' : 'L', .9); });
  s += well(P, m, ...strip, 3, '#02060e');
  // the transport: six glass push-buttons whose legends light
  const BT = [['rew', 'REW'], ['play', 'PLAY'], ['pause', 'PAUSE'], ['stop', 'STOP'], ['ff', 'FF'], ['heart', 'LIKE']], bw = 36, gap = 6;
  const bx0 = cx0 - (BT.length * bw + (BT.length - 1) * gap) / 2;
  // mode selector and volume: large knobs with chrome rings
  s += knobStatic(P, m, mode[0], mode[1], mode[2], false) + knobStatic(P, m, vol[0], vol[1], vol[2], false);
  const MODES = ['NORMAL', 'SHUFFLE', 'SMART', 'REPEAT', 'REPEAT 1'], mAng = (i) => -100 + i * 50;
  const mi = st.repeat ? (st.repeat === 2 ? 4 : 3) : st.shuffle ? (st.shuffle === 2 ? 2 : 1) : 0;
  s += glowText(P, L, mode[0], mode[1] + mode[2] / 2 + 17, 'MODE', 7.6, 600, .9, 'middle', 1.6) + glowText(P, L, vol[0], vol[1] + vol[2] / 2 + 17, 'VOLUME', 7.6, 600, .9, 'middle', 1.6);
  for (let i = 0; i <= 10; i++) { const a = (-225 + 27 * i) * Math.PI / 180, r0 = vol[2] / 2 + 5, r1 = r0 + (i % 5 ? 3 : 5); s += `<line x1="${r2(vol[0] + r0 * Math.cos(a))}" y1="${r2(vol[1] + r0 * Math.sin(a))}" x2="${r2(vol[0] + r1 * Math.cos(a))}" y2="${r2(vol[1] + r1 * Math.sin(a))}" stroke="${rgba(L, .75)}" stroke-width="${i % 5 ? .7 : 1.1}"/>`; }
  add('base', 'still', 0, 0, W, H, s);
  addCassette.pending();
  // polished handles standing proud of the end caps
  [E / 2, W - E / 2].forEach((hx, i) => {
    add('handle' + i, 'still', hx - 7, 14, 14, H - 28, `<g data-edge="1"><rect x="2" y="2" width="12" height="${H - 28}" rx="5" fill="#000" opacity=".45" filter="url(#${P}b2)"/>
    <linearGradient id="${P}hg${i}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4c5157"/><stop offset=".3" stop-color="#ffffff"/><stop offset=".55" stop-color="#9aa0a6"/><stop offset=".85" stop-color="#e3e6e9"/><stop offset="1" stop-color="#555a60"/></linearGradient>
    <rect x="1" y="0" width="10" height="${H - 30}" rx="5" fill="url(#${P}hg${i})"/>${[6, H - 36].map((y) => `<rect x="1" y="${y - 2}" width="10" height="1" fill="#000" opacity=".25"/>`).join('')}</g>`);
  });
  add('door', 'still', ...win, doorPanel(P, win[2], win[3], { frame: 5, r: 4, frameStops: '<stop offset="0" stop-color="#16243c"/><stop offset="1" stop-color="#08101e"/>', edgeHi: .22, tint: '#0a1424', tintOp: .28, pin: '#8d9298' }) + `<rect x="${win[2] * .3}" y=".6" width="${win[2] * .4}" height="2.4" rx="1.2" fill="#d6dadf"/><rect x="${win[2] * .3}" y=".6" width="${win[2] * .4}" height=".8" rx=".4" fill="#fff"/>`, { door: true });
  add('time', 'part', right[0], right[1], right[2], 40, segTime(P, L, 22, 8, st.counterLeft ? (st.durS || 0) - (st.posS || 0) : st.posS || 0, 24), { label: true });
  const leg = [['PLAY', !!st.playing], ['PAUSE', !st.playing && st.posS > 0], ['REMAIN', !!st.counterLeft]];
  add('legends', 'part', right[0], right[1] + 58, right[2], 36, leg.map(([t, on], i) => `<g${on ? '' : ' data-unlit="1"'}>` + glowText(P, L, right[2] / 2 + (i - 1) * 52, 11, t, 7.6, 700, on ? 1 : .22, 'middle', 1) + '</g>').join('') + glowText(P, L, right[2] / 2, 30, st.facts || '', 9, 500, .9, 'middle', .3), { label: true });
  met.forEach(([x, y, w, h], i) => {
    add('needle' + i, 'part', x, y, w, h + 26, vuNeedle(P, w, h), { origin: [w / 2, h + 26], rotate: vuAngle((st.levels || [-8, -9])[i]), clip: [0, 0, w, h] });
    add('vuglass' + i, 'still', x, y, w, h, `<rect width="${w}" height="${h}" fill="#000" opacity=".12"/>`);
  });
  {
    const [sx, sy, sw2, sh] = strip, t = displayLine(st, st.title ? `${st.title}  —  ${st.artist || ''}` : 'NO TAPE'), tw = textW(t, 9.5, 600), fits = tw < sw2 - 20;
    add('stripText', 'part', sx + 8, sy + 1, sw2 - 16, 15, glowText(P, L, fits ? (sw2 - 16) / 2 : 0, 11.5, t, 9.5, 600, 1, fits ? 'middle' : 'start', .2), { clip: [0, 0, sw2 - 16, 15], label: true, marquee: { textW: tw, viewW: sw2 - 16 } });
    add('hitInfo', 'hit', sx, sy, sw2, sh - 8, '', { act: 'info' });
    const pw = sw2 - 16, pf = r2(pw * (st.prog || 0));
    add('stripSeek', 'part', sx + 8, sy + sh - 5, pw, 3, `<rect width="${pw}" height="1.2" y=".9" fill="${rgba(L, .12)}"/><rect width="${pf}" height="1.2" y=".9" fill="${rgba(L, .9)}"/><circle cx="${pf}" cy="1.5" r="1.5" fill="${rgba(tintW(L, .5), 1)}"/>`);
    add('hitSeek', 'hit', sx, sy + sh - 10, sw2, 12, '', { act: 'seek', seek: { x0: sx + 8, w: pw } });
  }
  BT.forEach(([n, t], i) => {
    const x = bx0 + i * (bw + gap), on = (n === 'play' && st.playing) || (n === 'pause' && !st.playing && st.posS > 0) || (n === 'heart' && st.liked);
    add('key_' + n, 'part', x, btnY, bw, 22, `<rect x="1" y="2" width="${bw - 2}" height="22" rx="2" fill="#000" opacity=".6" filter="url(#${P}b1)"/>
    <linearGradient id="${P}bt${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2a42"/><stop offset="1" stop-color="#080f1c"/></linearGradient>
    <rect x="0" y="0" width="${bw}" height="20" rx="2" fill="url(#${P}bt${i})"/><rect x=".5" y=".5" width="${bw - 1}" height="19" rx="1.6" fill="none" stroke="#fff" stroke-opacity=".14"/>
    <rect x="1" y="1" width="${bw - 2}" height="7" rx="1.4" fill="#fff" opacity=".06"/><g opacity="${st.locked && st.locked.includes(n) ? 0.3 : 1}">` + glowText(P, L, bw / 2, 13.4, t, 7.6, 700, on ? 1 : .62, 'middle', .6) + '</g>', { act: 'key:' + n });
  });
  // mode selector: a pointer on a black knob, its legends lit only at the chosen position
  let ml = '';
  MODES.forEach((t, i) => { const a = (mAng(i) - 90) * Math.PI / 180, r = mode[2] / 2 + 11.5; ml += glowText(P, L, r2(mode[2] / 2 + 60 + r * Math.cos(a)), r2(mode[2] / 2 + 40 + r * Math.sin(a) + 2.7), t, 7.6, 700, i === mi ? 1 : .55, Math.cos(a) > .3 ? 'start' : Math.cos(a) < -.3 ? 'end' : 'middle', .4); });
  add('modeLegends', 'part', mode[0] - mode[2] / 2 - 60, mode[1] - mode[2] / 2 - 40, mode[2] + 120, mode[2] + 60, ml, { label: true, act: 'knob:mode' });
  [[mode, mAng(mi)], [vol, -135 + 270 * (st.vol == null ? .6 : st.vol)]].forEach(([[x, y, d], ang], i) => {
    const R = d / 2;
    const n = i ? 'knob' : 'mode';
    add(n + 'Skirt', 'part', x - R, y - R, d, d, knobSkirt(P, m, R), { origin: [R, R], rotate: ang });
    add(n + 'Face', 'still', x - R, y - R, d, d, knobFace(P, m, R, L));
    add(n + 'Pointer', 'part', x - R, y - R, d, d, knobPointer(P, m, R), { origin: [R, R], rotate: ang, act: i ? 'knob:vol' : 'knob:mode' });
  });
  formButtons(add, P, m, L, [W - E - 12 - FB_W, 14], Object.assign({}, st, { form: 'M', model: 'glass' }));
  return { form: 'M', model: 'glass', w: W, h: H, layers, mat: m, light: L, prefix: P, px };
}

/* ================================================================== BAUHAUS: a white radio-cassette, after Braun */
const BAU = { w: 470, h: 250 };
function bauhaus(o) {
  UID = 0;      // the same ids every time it is drawn, so unchanged parts are never redrawn
  const m = { ink: '#3b3b3a', hi: null, engraved: false, lip: 'rgba(255,255,255,.9)', lipDark: 'rgba(0,0,0,.18)', key: { fill: ['#f1f0ec', '#dcdad4'], icon: '#3b3b3a' }, knob: { skirtC: ['#d9d7d1', '#bdbab3'] } };
  const L = [244, 238, 226], ORANGE = [232, 86, 40], GREEN = [52, 168, 96], st = o.state, px = o.px || 2, P = o.prefix || 'bh', W = BAU.w, H = BAU.h;
  const layers = [], add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;
  const grille = [102, 142, 74], win = [196, 46, 180, 116], lvl = [196, 170, 112, 14], tm = [318, 168, 58, 18], keysY = 206, disc = [422, 92, 30];
  // body: white enamelled steel with softly radiused corners
  const bg = U(P);
  let s = `<rect x="0" y="0" width="${W}" height="${H}" rx="16" fill="#ecebe6"/>
  <linearGradient id="${bg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".08"/></linearGradient>
  <rect x="0" y="0" width="${W}" height="${H}" rx="16" fill="url(#${bg})"/>` + `<g clip-path="url(#${P}bodyc)">${grain(P, 0, 0, W, H, .22)}</g><clipPath id="${P}bodyc"><rect width="${W}" height="${H}" rx="16"/></clipPath>
  <rect x=".6" y=".6" width="${W - 1.2}" height="${H - 1.2}" rx="15.4" fill="none" stroke="#fff" stroke-width="1.2"/><rect x="0" y="0" width="${W}" height="${H}" rx="16" fill="none" stroke="#000" stroke-opacity=".14" stroke-width=".8"/>`;
  // the speaker: holes punched in rings, as on a pocket radio of 1958
  const [gx, gy, gr] = grille;
  for (let r = 0; r <= gr; r += 6.4) {
    const n = r === 0 ? 1 : Math.round(2 * Math.PI * r / 6.6);
    for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, hx = r2(gx + r * Math.cos(a)), hy = r2(gy + r * Math.sin(a)); s += `<circle cx="${hx}" cy="${r2(hy + .45)}" r="1.75" fill="#fff" opacity=".85"/><circle cx="${hx}" cy="${hy}" r="1.75" fill="#3a3936"/>`; }
  }
  s += `<text x="24" y="30" font-family="${FONT}" font-size="11" font-weight="600" fill="#2e2e2d">retro player</text><text x="106" y="30" font-family="${FONT}" font-size="8.8" font-weight="400" fill="#615f5a">tc 1  cassette player</text>`;
  s += buttonWells(P, m, [W - 14 - FB_W, 14]);
  // the tape, seen through a window with a narrow grey frame
  s += `<rect x="${win[0] - 3}" y="${win[1] - 3}" width="${win[2] + 6}" height="${win[3] + 6}" rx="6" fill="#bdbbb5"/>` + well(P, m, ...win, 4, '#1e1e1f');
  const k = 1.72, cw = CAS.W * k, ch = CAS.H * k, cx = win[0] + (win[2] - cw) / 2, cy = win[1] + (win[3] - ch) / 2;
  s += addCassette(add, P, L, st, cx, cy, k, null);
  // a small level scale with a moving pointer; elapsed time in a white window
  s += `<rect x="${lvl[0]}" y="${lvl[1]}" width="${lvl[2]}" height="${lvl[3]}" rx="2" fill="#f7f6f2" stroke="#c9c7c1" stroke-width=".6"/>`;
  for (let i = 0; i <= 12; i++) { const x = lvl[0] + 8 + i * (lvl[2] - 16) / 12; s += `<rect x="${r2(x - .3)}" y="${lvl[1] + 3}" width=".6" height="${i % 3 ? 3 : 5}" fill="${i >= 10 ? `rgb(${ORANGE})` : '#3b3b3a'}"/>`; }
  s += `<text x="${lvl[0]}" y="${lvl[1] + 26}" font-family="${FONT}" font-size="8.8" font-weight="500" fill="#5f5d58">level</text>`;
  s += `<rect x="${tm[0]}" y="${tm[1]}" width="${tm[2]}" height="${tm[3]}" rx="2" fill="#f7f6f2" stroke="#c9c7c1" stroke-width=".6"/><text x="${tm[0]}" y="${tm[1] + 28}" font-family="${FONT}" font-size="8.8" font-weight="500" fill="#5f5d58">time</text>`;
  // volume: a flat ribbed disc set into the body
  const [dx, dy, dr] = disc;
  s += `<circle cx="${dx}" cy="${dy}" r="${dr + 3}" fill="#c9c7c1"/><circle cx="${dx}" cy="${dy + .8}" r="${dr + 1}" fill="#000" opacity=".25" filter="url(#${P}b1)"/>`;
  s += `<text x="${dx}" y="${dy + dr + 17}" font-family="${FONT}" font-size="8.8" font-weight="500" text-anchor="middle" fill="#5f5d58">volume</text>`;
  [['shuffle', 150], ['repeat', 196]].forEach(([t, y]) => { s += `<rect x="396" y="${y}" width="52" height="8" rx="4" fill="#c9c7c1"/><rect x="397" y="${y + 1}" width="50" height="6" rx="3" fill="#8f8d87"/><text x="396" y="${y + 21}" font-family="${FONT}" font-size="8.8" font-weight="500" fill="#5f5d58">${t}</text>`; });
  add('base', 'still', 0, 0, W, H, s);
  addCassette.pending();
  add('door', 'still', ...win, doorPanel(P, win[2], win[3], { frame: 8, r: 4, frameStops: '<stop offset="0" stop-color="#f6f5f1"/><stop offset="1" stop-color="#dddbd5"/>', edgeHi: .9, tint: '#e9eef2', tintOp: .05, pin: '#b5b3ad' }), { door: true });
  const lv = Math.max(...(st.levels || [-8, -9])), span = lvl[2] - 16;
  add('levelPointer', 'part', lvl[0] + 8 - 1, lvl[1] + 1, 2, lvl[3] - 2, `<rect x=".4" y="0" width="1.2" height="${lvl[3] - 2}" fill="rgb(${ORANGE})"/>`, { shiftX: Math.max(0, Math.min(1, (lv + 30) / 33)) * span, pointer: { span } });
  const t = Math.max(0, Math.floor(st.posS || 0));
  add('time', 'part', tm[0], tm[1], tm[2], tm[3], `<text x="${tm[2] / 2}" y="13" font-family="${FONT}" font-size="11" font-weight="500" text-anchor="middle" fill="#2e2e2d">${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</text>`, { act: 'counter', label: true });
  // keys: square, level with the body, one in colour
  const BK = ['rew', 'play', 'pause', 'stop', 'ff', 'heart'];
  BK.forEach((n, i) => {
    const x = win[0] + i * 31, state = st.locked && st.locked.includes(n) ? 'locked' : (n === 'play' && st.playing) || (n === 'pause' && !st.playing && st.posS > 0) ? 'down' : 'up';
    const icon = n === 'heart' ? (st.liked ? 'heart' : 'heartO') : n;
    add('key_' + n, 'part', x, keysY, 25, 25, flushKey(P, m, 25, 25, icon, state, n === 'play' ? `rgb(${ORANGE})` : null, 7.2), { act: 'key:' + n });
  });
  add('lampPlay', 'part', 24 + 160, 22, 8, 8, `<circle cx="4" cy="4" r="2.6" fill="${st.playing ? `rgb(${GREEN})` : '#b9b7b1'}"/>${st.playing ? `<circle cx="4" cy="4" r="4" fill="rgba(${GREEN},.35)" filter="url(#${P}b1)"/>` : ''}`);
  const ang = (st.vol == null ? .6 : st.vol) * 300;
  let ribs = `<radialGradient id="${P}dsc" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d8d6d0"/></radialGradient><circle cx="${dr}" cy="${dr}" r="${dr}" fill="url(#${P}dsc)"/>`;
  for (let i = 0; i < 48; i++) ribs += `<line x1="${dr}" y1="1" x2="${dr}" y2="5" stroke="#9b9993" stroke-width=".8" transform="rotate(${i * 7.5} ${dr} ${dr})"/>`;
  ribs += `<circle cx="${dr}" cy="${dr}" r="${dr * .55}" fill="none" stroke="#c9c7c1" stroke-width=".6"/><circle cx="${dr}" cy="${dr - dr * .72}" r="2.4" fill="rgb(${ORANGE})"/>`;
  add('disc', 'part', dx - dr, dy - dr, 2 * dr, 2 * dr, ribs, { origin: [dr, dr], rotate: ang, act: 'knob:vol' });
  [[st.shuffle || 0, 150], [st.repeat || 0, 196]].forEach(([v, y], i) => {
    add('slider' + i, 'part', 397, y - 2, 18, 12, `<rect x="0" y="0" width="18" height="12" rx="3" fill="#f4f3ef" stroke="#a9a7a1" stroke-width=".6"/><rect x="7.5" y="3" width="3" height="6" rx="1" fill="${v ? `rgb(${GREEN})` : '#b9b7b1'}"/>`, { shiftX: v * 16 });
    add('swName' + i, 'part', 420, y + 12, 30, 12, `<text x="30" y="9" font-family="${FONT}" font-size="8.8" font-weight="600" text-anchor="end" fill="${v ? `rgb(${darken(GREEN, .45)})` : '#5f5d58'}">${(i ? ['off', 'all', 'one'] : ['off', 'on', 'smart'])[v]}</text>`, { label: true });
    add('hitSw' + i, 'hit', 393, y - 5, 58, 30, '', { act: i ? 'switch:repeat' : 'switch:shuffle', sw: [397, 50] });
  });
  formButtons(add, P, Object.assign({}, MATS.enamel, { key: m.key }), L, [W - 14 - FB_W, 14], Object.assign({}, st, { form: 'M', model: 'bauhaus' }));
  return { form: 'M', model: 'bauhaus', w: W, h: H, layers, mat: m, light: L, prefix: P, px };
}

/* Fonts inside SVG images load on their own schedule; draw a sample until every face shows,
   so the first real bake never falls back to a system font. */
async function warmFonts(timeout = 2500) {
  const faces = [['Jost', 400], ['Jost', 500], ['Jost', 600], ['Jost', 700], ["'IBM Plex Sans Arabic'", 500], ["'IBM Plex Sans Arabic'", 600]];
  const t0 = performance.now();
  for (const [fam, w] of faces) {
    const sample = fam.includes('Arabic') ? 'نور العين' : 'Retro 0123';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="40"><style>${FONTCSS}</style><text x="4" y="28" font-family="${fam},monospace" font-weight="${w}" font-size="24">${sample}</text></svg>`;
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

/* ================================================================== the Pocket (S) and the Tuner (L) of each player
   Each player has its own small and large version, built from its own parts: body, lettering, display, keys, knobs and meters.
   Lettering follows one rule everywhere: labels at least 7.6 units, text you read at least 9 (at the default size 1.2). */
const BAUM = { ink: '#3b3b3a', hi: null, engraved: false, lip: 'rgba(255,255,255,.9)', lipDark: 'rgba(0,0,0,.18)', key: { fill: ['#f1f0ec', '#dcdad4'], icon: '#3b3b3a' }, knob: { skirtC: ['#d9d7d1', '#bdbab3'] } };
const SKIN = {
  silver: { m: MATS.alu, L: LIGHTS.amber.c, name: 'SD-78', tuner: 'STEREO TUNER  ST-78', disp: 'amber', keys: 'piano', knob: 'metal', meters: 'vu', tint: .2, upper: true },
  black84: { m: MATS.anod, L: [94, 238, 208], name: 'DX-84', tuner: 'SYNTHESIZER TUNER  DT-84', disp: 'vfd', keys: 'soft', knob: 'metal', meters: 'bars', upper: true },
  glass: { m: MATS.glass, L: [168, 212, 255], name: 'G-1', tuner: 'G-1  STEREO TUNER', disp: 'glow', keys: 'legend', knob: 'metal', meters: 'vu', tint: .9, upper: true, caps: 16 },
  bauhaus: { m: BAUM, L: [244, 238, 226], name: 'tc 1', tuner: 'rt 1  radio tuner', disp: 'lcd', keys: 'flush', knob: 'disc', meters: 'pointer', upper: false },
};
const ORANGE = [232, 86, 40], BGREEN = [52, 168, 96], B84HOT2 = [255, 128, 64];

// the body of each player, at any size
function skinBody(sk, P, W, H, px) {
  const m = sk.m, L = sk.L;
  if (sk === SKIN.bauhaus) {
    const bg = U(P);
    return `<rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="#ecebe6"/>
    <linearGradient id="${bg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".08"/></linearGradient>
    <rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="url(#${bg})"/><g clip-path="url(#${bg}c)">${grain(P, 0, 0, W, H, .22)}</g><clipPath id="${bg}c"><rect width="${W}" height="${H}" rx="14"/></clipPath>
    <rect x=".6" y=".6" width="${W - 1.2}" height="${H - 1.2}" rx="13.4" fill="none" stroke="#fff" stroke-width="1.2"/><rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="none" stroke="#000" stroke-opacity=".14" stroke-width=".8"/>`;
  }
  if (sk === SKIN.glass) {
    const E = sk.caps, g = U(P);
    let s = face(P, m, L, E, 0, W - 2 * E, H, px);
    s += `<linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5c6167"/><stop offset=".25" stop-color="#e9ecef"/><stop offset=".5" stop-color="#a7adb3"/><stop offset=".8" stop-color="#f6f8f9"/><stop offset="1" stop-color="#6b7076"/></linearGradient>`;
    [[0, E], [W - E, E]].forEach(([x, w]) => { s += `<rect x="${x}" y="0" width="${w}" height="${H}" fill="url(#${g})"/>` + grain(P, x, 0, w, H, .35) + `<rect x="${x}" y="0" width="${w}" height="${H}" fill="url(#${P}lightTL)" opacity=".25"/><rect x="${x + (x ? 0 : w - 1)}" y="0" width="1" height="${H}" fill="#000" opacity=".5"/>`; });
    s += `<rect x="${E}" y="0" width="${W - 2 * E}" height="2" fill="url(#${g})" opacity=".9"/><rect x="${E}" y="${H - 2}" width="${W - 2 * E}" height="2" fill="url(#${g})" opacity=".9"/>`;
    return s;
  }
  let s = face(P, m, L, 0, 0, W, H, px);
  if (sk === SKIN.silver) {
    s += `<rect x=".8" y=".8" width="${W - 1.6}" height="${H - 1.6}" rx="2" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6"/><rect x="0" y="0" width="${W}" height="${H}" rx="2.4" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".8"/>`;
    [[8, 8], [W - 8, 8], [8, H - 8], [W - 8, H - 8]].forEach(([x, y], i) => { s += screw(P, m, x, y, 2.4, [20, 65, 110, 35][i]); });
  } else s += `<rect x="0" y="0" width="${W}" height="1" fill="#fff" opacity=".22"/>`;
  return s;
}
// lettering printed on the panel
function skinLabel(sk, P, x, y, t, o = {}) {
  const size = o.size || (sk.upper ? 7.6 : 8.8), anchor = o.anchor || 'start';
  if (sk === SKIN.glass) return glowText(P, o.on === false ? sk.L : sk.L, x, y, t, size, o.weight || 600, o.op == null ? .9 : o.op, anchor, o.ls == null ? 1.2 : o.ls);
  if (sk === SKIN.bauhaus) return `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${o.weight || 500}" text-anchor="${anchor}" fill="${o.fill || '#5f5d58'}"${o.op != null ? ` opacity="${o.op}"` : ''}>${esc(t)}</text>`;
  return txt(P, sk.m, x, y, t, { size, anchor, ls: o.ls == null ? 1.2 : o.ls, weight: o.weight || 600, op: o.op });
}
function skinBrand(sk, P, x, y, sub) {
  if (sk === SKIN.bauhaus) return `<text x="${x}" y="${y}" font-family="${FONT}" font-size="11" font-weight="600" fill="#2e2e2d">retro player</text>` + (sub ? `<text x="${x + 82}" y="${y}" font-family="${FONT}" font-size="8.8" fill="#615f5a">${esc(sub)}</text>` : '');
  if (sk === SKIN.glass) return glowText(P, tintW(sk.L, .55), x, y, 'RETRO PLAYER', 10.5, 600, 1, 'start', 3.4) + (sub ? glowText(P, sk.L, x + 136, y, sub, 7.6, 600, .9, 'start', 1.4) : '');
  return txt(P, sk.m, x, y, 'RETRO PLAYER', { size: 10, weight: 600, ls: 3.2 }) + (sub ? txt(P, sk.m, x + 128, y, sub, { size: 7.6, weight: 600, ls: 1.4, op: .9 }) : '');
}
// the display window and what it shows
function skinWindow(sk, P, x, y, w, h) {
  const m = sk.m, L = sk.L;
  if (sk.disp === 'amber') return displayGlass(P, m, L, x, y, w, h);
  if (sk.disp === 'vfd') return vfdWindow(P, m, x, y, w, h);
  if (sk.disp === 'glow') return well(P, m, x, y, w, h, 3, '#02060e');
  return `<rect x="${x - 2.5}" y="${y - 2.5}" width="${w + 5}" height="${h + 5}" rx="5" fill="#cfcdc7"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#f7f6f2"/><rect x="${x}" y="${y}" width="${w}" height="3" rx="1.5" fill="#000" opacity=".06"/>`;
}
function skinWindowOver(sk, P, w, h) {
  if (sk.disp === 'amber') return displayGlassOver(P, w, h, 4);
  if (sk.disp === 'vfd') return `<rect width="${w}" height="${h}" rx="3" fill="#0d2a26" opacity=".18"/>` + glassOver(P, w, h, 3);
  if (sk.disp === 'glow') return glassOver(P, w, h, 3);
  return '';
}
// one line of display text, in the display's own light; w and h: the part's box (for the dot mask)
function skinText(sk, P, x, y, t, size, weight, op = 1, anchor = 'start', w = 200, h = 20) {
  const L = sk.L;
  if (sk.disp === 'amber') return litText(P, L, x, y, t, size, weight, op, anchor);
  if (sk.disp === 'glow') return glowText(P, L, x, y, t, size, weight, op, anchor, .2);
  if (sk.disp === 'lcd') return `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${op < .9 ? '#55534e' : '#2a2a29'}"${ARABIC.test(t) ? ' direction="rtl"' : ''}>${esc(t)}</text>`;
  // fluorescent: capitals seen through a dot mask, with a soft glow
  // small text gets fatter dots, so it stays as bright as large text
  const dm = dotMask(P, w, h, 1.1, .47), T = esc(t.toUpperCase()), b = `x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="700" letter-spacing=".5" text-anchor="${anchor}"`;
  return `<defs>${dm.def}</defs><g mask="url(#${dm.id})"><text ${b} fill="${rgba(tintW(L, .35), Math.min(1, op + .15))}">${T}</text></g><g filter="url(#${P}b1)" opacity=".45" mask="url(#${dm.id})"><text ${b} fill="${rgba(L, 1)}">${T}</text></g>`;
}
function skinTime(sk, P, w, sec, neg, size) {
  const t = fmtT(sec, neg);
  if (sk.disp === 'vfd' || sk.disp === 'glow') return segTime(P, sk.L, w - size * .72 * 4 - size * .3, 2, sec, size);
  return skinText(sk, P, w, size + 2, t, size, sk.disp === 'lcd' ? 500 : 500, 1, 'end');
}
// a transport key in the player's own style
const KEY_WORD = { rew: 'REW', ff: 'FF', play: 'PLAY', pause: 'PAUSE', stop: 'STOP', heart: 'LIKE' };
function skinKey(sk, P, n, w, h, st) {
  let state = 'up', icon = n;
  if (n === 'playpause') icon = st.playing ? 'pause' : 'play';
  if (n === 'play' && st.playing) state = 'down';
  if (n === 'pause' && !st.playing && st.posS > 0) state = 'down';
  if (st.locked && st.locked.includes(n)) state = 'locked';
  if (n === 'heart') icon = st.liked ? 'heart' : 'heartO';
  const lit = n === 'heart' && st.liked;
  if (sk.keys === 'piano') return key(P, sk.m, sk.L, w, h, icon, state, lit);
  if (sk.keys === 'soft') return softKey(P, sk.m, sk.L, w, h, icon, state, lit);
  if (sk.keys === 'flush') return flushKey(P, sk.m, w, h, icon, state, (n === 'play' || n === 'playpause') ? `rgb(${ORANGE})` : null, Math.min(9, h * .34));
  // black glass: a lit legend behind the glass key
  const word = n === 'playpause' ? (st.playing ? 'PAUSE' : 'PLAY') : KEY_WORD[n], on = state === 'down' || lit || (n === 'playpause' && st.playing), id = U(P);
  return `<rect x="1" y="2" width="${w - 2}" height="${h}" rx="2" fill="#000" opacity=".6" filter="url(#${P}b1)"/>
    <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2a42"/><stop offset="1" stop-color="#080f1c"/></linearGradient>
    <rect x="0" y="0" width="${w}" height="${h - 2}" rx="2" fill="url(#${id})"/><rect x=".5" y=".5" width="${w - 1}" height="${h - 3}" rx="1.6" fill="none" stroke="#fff" stroke-opacity=".14"/>
    <rect x="1" y="1" width="${w - 2}" height="${(h - 2) * .35}" rx="1.4" fill="#fff" opacity=".06"/><g opacity="${state === 'locked' ? .3 : 1}">${glowText(P, sk.L, w / 2, (h - 2) / 2 + 2.8, word, 7.6, 700, on ? 1 : .62, 'middle', .6)}</g>`;
}
// a row of keys (with the lamps Black '84 puts above its keys), in a recess where the style has one
function skinKeys(sk, add, P, x, y, keys, st, h) {
  let s = '', cx = x;
  const gap = sk.keys === 'piano' ? 3 : 5, w = keys.reduce((a, [, kw]) => a + kw, 0) + gap * (keys.length - 1);
  if (sk.keys === 'piano') s += well(P, sk.m, x - 3, y - 3, w + 6, h + 6, 2.5, '#0e0e0f');
  if (sk.keys === 'soft') s += well(P, sk.m, x - 4, y - 10, w + 8, h + 14, 3, '#0b0c0d');
  keys.forEach(([n, kw]) => {
    if (sk.keys === 'soft') {
      const on = (n === 'play' && st.playing) || (n === 'playpause' && st.playing) || (n === 'pause' && !st.playing && st.posS > 0);
      add('led_' + n, 'part', cx + kw / 2 - 3.5, y - 6, 7, 2.4, softLed(P, sk.L, on));
    }
    add('key_' + n, 'part', cx, y, kw, h, skinKey(sk, P, n, kw, h, st), { act: 'key:' + n });
    cx += kw + gap;
  });
  return s;
}
// a ribbed disc, the Bauhaus answer to a knob
function discSvg(P, r, id) {
  let s = `<radialGradient id="${P}${id}" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d8d6d0"/></radialGradient><circle cx="${r}" cy="${r}" r="${r}" fill="url(#${P}${id})"/>`;
  const n = Math.max(24, Math.round(r * 1.6));
  for (let i = 0; i < n; i++) s += `<line x1="${r}" y1="1" x2="${r}" y2="${Math.max(3, r * .16)}" stroke="#9b9993" stroke-width=".8" transform="rotate(${r2(i * 360 / n)} ${r} ${r})"/>`;
  return s + `<circle cx="${r}" cy="${r}" r="${r * .55}" fill="none" stroke="#c9c7c1" stroke-width=".6"/><circle cx="${r}" cy="${r - r * .72}" r="${Math.max(1.8, r * .08)}" fill="rgb(${ORANGE})"/>`;
}
// a knob: name+'Skirt', name+'Face' and name+'Pointer' (the player turns skirt and pointer); returns the static ring
function skinKnob(sk, add, P, name, cx, cy, d, ang, act, ticks) {
  const R = d / 2;
  if (sk.knob === 'disc') {
    add(name + 'Skirt', 'part', cx - R, cy - R, d, d, discSvg(P, R, name), { origin: [R, R], rotate: ang, act });
    add('hit_' + name, 'hit', cx - R - 6, cy - R - 6, d + 12, d + 12, '', { act });
    return `<circle cx="${cx}" cy="${cy}" r="${R + 3}" fill="#c9c7c1"/><circle cx="${cx}" cy="${cy + .8}" r="${R + 1}" fill="#000" opacity=".25" filter="url(#${P}b1)"/>`;
  }
  add(name + 'Skirt', 'part', cx - R, cy - R, d, d, knobSkirt(P, sk.m, R), { origin: [R, R], rotate: ang, act });
  add(name + 'Face', 'still', cx - R, cy - R, d, d, knobFace(P, sk.m, R, sk.L));
  add(name + 'Pointer', 'part', cx - R, cy - R, d, d, name === 'fly' ? flyDimple(P, sk.m, R) : knobPointer(P, sk.m, R), { origin: [R, R], rotate: ang });
  add('hit_' + name, 'hit', cx - R - 6, cy - R - 6, d + 12, d + 12, '', { act });
  let s = knobStatic(P, sk.m, cx, cy, d, false);
  if (ticks) for (let i = 0; i <= 10; i++) {
    const a = (-225 + 27 * i) * Math.PI / 180, r0 = R + 4, r1 = R + (i % 5 ? 7 : 9.5), c = sk === SKIN.glass ? rgba(sk.L, .75) : sk.m.ink;
    s += `<line x1="${r2(cx + r0 * Math.cos(a))}" y1="${r2(cy + r0 * Math.sin(a))}" x2="${r2(cx + r1 * Math.cos(a))}" y2="${r2(cy + r1 * Math.sin(a))}" stroke="${c}" stroke-width="${i % 5 ? .7 : 1.1}" stroke-linecap="round"/>`;
  }
  return s;
}

/* ------------------------------------------------------------------ S: the pocket version */
const PKT = { w: 452, h: 106 };
function pocketOf(md) {
  return function (o) {
    UID = 0;
    const sk = SKIN[md], m = sk.m, L = sk.L, st = o.state, px = o.px || 2, P = o.prefix || 'ps', W = PKT.w, H = PKT.h;
    const layers = [], pend = [];
    // parts made while the body is still being drawn go on top of it
    const add = (name, kind, x, y, w, h, svg, extra = {}) => { const l = Object.assign({ name, kind, x, y, w, h, svg }, extra); if (name === 'base') { layers.push(l, ...pend); pend.length = 0; } else (layers.some((q) => q.name === 'base') ? layers : pend).push(l); };
    well.n = 0;
    const E = sk.caps ? sk.caps : 0, x0 = 14 + E, disp = [x0, 38, 236 - E, 54], kx = disp[0] + disp[2] + 12, ky = 49, KS = [['rew', 34], ['playpause', 44], ['ff', 34]];
    const fb = [W - E - 14 - FB_W, 13];
    let s = skinBody(sk, P, W, H, px);
    s += skinBrand(sk, P, x0 + 2, 26, md === 'bauhaus' ? sk.name + '  pocket' : null);
    if (md !== 'glass') s += buttonWells(P, m, fb);
    s += skinWindow(sk, P, ...disp);
    s += skinKeys(sk, add, P, kx, ky, KS, st, 32);
    const kw = KS.reduce((a, [, w]) => a + w, 0) + (sk.keys === 'piano' ? 3 : 5) * 2;
    // volume: a knob, two keys or a disc
    const vx = kx + kw + (W - E - 14 - (kx + kw)) / 2, vy = 65;
    if (md === 'black84') {
      s += well(P, m, vx - 14, 40, 28, 52, 3, '#0b0c0d');
      add('vol1', 'part', vx - 11, 44, 22, 20, softKey(P, m, L, 22, 20, 'plus', 'up', false), { act: 'vol:+' });
      add('vol0', 'part', vx - 11, 68, 22, 20, softKey(P, m, L, 22, 20, 'minus', 'up', false), { act: 'vol:-' });
    } else s += skinKnob(sk, add, P, 'knob', vx, vy, 32, -135 + 270 * (st.vol == null ? .6 : st.vol), 'knob:vol', false);
    add('base', 'still', 0, 0, W, H, s);
    // the display: title, artist, time, and a seek line
    const [title, artist] = lines(st);
    const tx = disp[0] + 9, tw = disp[2] - 74, big = sk.disp === 'vfd' ? 11 : 10.5;
    const tt = st.volShow && md === 'black84' ? `VOL ${Math.round((st.vol || 0) * 100)}` : title;
    add('title', 'part', tx, disp[1] + 4, tw, 18, skinText(sk, P, ARABIC.test(tt) ? tw : 0, 13.5, tt, big, 600, 1, 'start', tw, 18), { clip: [0, 0, tw, 18], marquee: { textW: textW(tt, big, 600) * (sk.disp === 'vfd' ? 1.12 : 1), viewW: tw, rtl: ARABIC.test(tt) }, label: true });
    add('artist', 'part', tx, disp[1] + 22, tw, 15, skinText(sk, P, ARABIC.test(artist) ? tw : 0, 11.5, artist, 9, 500, .8, 'start', tw, 15), { clip: [0, 0, tw, 15], label: true });
    const sec = st.counterLeft ? (st.durS || 0) - (st.posS || 0) : st.posS || 0;
    add('time', 'part', disp[0] + disp[2] - 64, disp[1] + 5, 56, 24, skinTime(sk, P, 56, sec, st.counterLeft, sk.disp === 'vfd' || sk.disp === 'glow' ? 15 : 11.5), { act: 'counter', label: true });
    const sx = disp[0] + 9, sw = disp[2] - 18, sy = disp[1] + disp[3] - 8, pf = r2(sw * (st.prog || 0));
    const sc = sk.disp === 'lcd' ? [60, 60, 58] : L, fillC = sk.disp === 'lcd' ? `rgb(${ORANGE})` : rgba(L, .85);
    add('seekLine', 'part', sx, sy - 2, sw, 5, `<rect x="0" y="1.6" width="${sw}" height="1.6" rx=".8" fill="${rgba(sc, sk.disp === 'lcd' ? .18 : .16)}"/><rect x="0" y="1.6" width="${pf}" height="1.6" rx=".8" fill="${fillC}"/><circle cx="${pf}" cy="2.4" r="2.1" fill="${sk.disp === 'lcd' ? `rgb(${ORANGE})` : rgba(tintW(L, .4), 1)}"/>`, { label: true });
    add('hitSeek', 'hit', sx - 4, sy - 7, sw + 8, 12, '', { act: 'seek', seek: { x0: sx, w: sw } });
    add('dispGlass', 'still', ...disp, skinWindowOver(sk, P, disp[2], disp[3]));
    add('hitInfo', 'hit', disp[0], disp[1], disp[2] - 66, disp[3] - 10, '', { act: 'info' });
    if (md === 'black84' && st.playing) add('vfdPlay', 'part', disp[0] + disp[2] - 64, disp[1] + 33, 56, 10, `<text x="56" y="8" font-family="${FONT}" font-size="7.6" font-weight="700" letter-spacing=".8" text-anchor="end" fill="${rgba(tintW(L, .15), 1)}">PLAY</text>`, { label: true });
    formButtons(add, P, md === 'bauhaus' ? Object.assign({}, MATS.enamel, { key: m.key }) : m, L, fb, Object.assign({}, st, { form: 'S', model: md }));
    return { form: 'S', model: md, w: W, h: H, layers, mat: m, light: L, prefix: P, px };
  };
}

/* ------------------------------------------------------------------ L: the tuner version */
const TUN = { w: 664, h: 252 };
// the station scale behind the dial window, in the player's own light; x=0 is the first station, the player slides it
function dialStripOf(sk, P, stations, vw, vh, tuned) {
  const L = sk.L, n = Math.max(1, stations.length), lcd = sk.disp === 'lcd', vfd = sk.disp === 'vfd';
  const glow = lcd ? [46, 46, 45] : sk === SKIN.glass ? [200, 226, 255] : mix(L, [255, 244, 220], .35);
  const tickY = vh - 26, numY = vh - 7;
  let s = `<g transform="translate(${vw / 2} 0)">`;
  for (let i = -5; i <= (n - 1) * 10 + 5; i++) {
    const x = i * STATION / 10;
    s += vfd ? `<circle cx="${r2(x)}" cy="${tickY + 6}" r="${i % 10 ? .7 : 1.3}" fill="${rgba(L, i % 10 ? .3 : .7)}"/>`
      : `<line x1="${r2(x)}" y1="${i % 10 ? tickY + 4 : tickY}" x2="${r2(x)}" y2="${tickY + 10}" stroke="${rgba(glow, i % 10 ? .45 : .8)}" stroke-width="${i % 10 ? .55 : 1}"/>`;
  }
  stations.forEach((name, i) => {
    const x = i * STATION, on = i === tuned, nm0 = name.length > 18 ? name.slice(0, 17) + '…' : name, nm = vfd ? nm0.toUpperCase() : lcd ? nm0.toLowerCase() : nm0;
    const y = i % 2 ? 36 : 22, col = on ? (lcd ? '#111' : rgba(tintW(vfd ? L : glow, .25), 1)) : rgba(glow, lcd ? .85 : .82);
    if (!vfd) s += `<line x1="${x}" y1="${y + 4}" x2="${x}" y2="${tickY - 2}" stroke="${rgba(glow, .3)}" stroke-width=".5"/>`;
    s += `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${vfd ? 10 : 10.5}" font-weight="${on ? 700 : 500}" letter-spacing="${vfd ? .6 : 0}" text-anchor="middle" fill="${col}"${ARABIC.test(nm) ? ' direction="rtl"' : ''}>${esc(nm)}</text>`;
    s += `<text data-scale="1" x="${x}" y="${numY}" font-family="${FONT}" font-size="7.6" font-weight="600" text-anchor="middle" fill="${rgba(glow, lcd ? .8 : .7)}">${i + 1}</text>`;
  });
  return s + '</g>';
}
function tunerOf(md) {
  return function (o) {
    UID = 0;
    const sk = SKIN[md], m = sk.m, L = sk.L, st = o.state, px = o.px || 2, P = o.prefix || 'tl', W = TUN.w, H = TUN.h;
    const layers = [], pend = [];
    const add = (name, kind, x, y, w, h, svg, extra = {}) => { const l = Object.assign({ name, kind, x, y, w, h, svg }, extra); if (name === 'base') { layers.push(l, ...pend); pend.length = 0; } else (layers.some((q) => q.name === 'base') ? layers : pend).push(l); };
    well.n = 0;
    const E = sk.caps || 0, X0 = 16 + E, X1 = W - 16 - E;
    const dial = [X0, 42, X1 - X0, 80], met = [[X0, 134, 106, 56], [X0 + 116, 134, 106, 56]], kY = 206;
    const np = [X0 + 238, 134, 172, 56], seekA = [np[0], 210, np[2]];
    const srcX = np[0] + np[2] + 14, vol = [X1 - 96, 166, 40], fly = [X1 - 31, 164, 52];
    const fb = [X1 - FB_W, 13], tb = [fb[0] - 156, 13];
    let s = skinBody(sk, P, W, H, px);
    s += skinBrand(sk, P, X0 + 2, 27, sk.tuner);
    if (md !== 'glass') s += buttonWells(P, m, fb) + well(P, m, tb[0] - 3, tb[1] - 2, 150, 18, 3, '#111');
    // the dial: lit glass; the scale slides behind a fixed pointer
    const dialFloor = md === 'bauhaus' ? '#f7f6f2' : md === 'black84' ? '#050908' : md === 'glass' ? '#06101c' : '#120f0b';
    if (md === 'bauhaus') s += `<rect x="${dial[0] - 3}" y="${dial[1] - 3}" width="${dial[2] + 6}" height="${dial[3] + 6}" rx="6" fill="#cfcdc7"/><rect x="${dial[0]}" y="${dial[1]}" width="${dial[2]}" height="${dial[3]}" rx="4" fill="#f7f6f2"/>`;
    else if (md === 'black84') s += vfdWindow(P, m, ...dial);
    else {
      const glow = md === 'glass' ? [70, 150, 255] : mix(L, [255, 244, 220], .35);
      s += well(P, m, ...dial, 4, dialFloor, `<radialGradient id="${P}dl" cx=".5" cy="1.25" r="1.1"><stop offset="0" stop-color="${rgba(glow, md === 'glass' ? .6 : .55)}"/><stop offset=".55" stop-color="${rgba(md === 'glass' ? glow : L, .18)}"/><stop offset="1" stop-color="${rgba(md === 'glass' ? glow : L, .04)}"/></radialGradient><rect x="${dial[0]}" y="${dial[1]}" width="${dial[2]}" height="${dial[3]}" fill="url(#${P}dl)"/>`);
    }
    if (md === 'silver') s += chamfer(P, ...dial, 4, 1.6);
    // level meters
    if (sk.meters === 'vu') met.forEach(([x, y, w, h], i) => { s += vuStatic(P, m, md === 'glass' ? [70, 150, 255] : L, x, y, w, h, i ? 'R' : 'L', sk.tint) + (md === 'silver' ? chamfer(P, x, y, w, h, 3, 1.6) : ''); });
    const mb = [X0, 134, 222, 56];
    if (sk.meters === 'bars') {
      s += vfdWindow(P, m, ...mb);
      [0, 1].forEach((r) => {
        s += `<text x="${mb[0] + 8}" y="${mb[1] + 21.4 + r * 11}" font-family="${FONT}" font-size="7.6" font-weight="700" fill="${rgba(L, .62)}">${r ? 'R' : 'L'}</text>`;
        for (let i = 0; i < 30; i++) s += `<rect x="${r2(mb[0] + 20 + i * B84SW)}" y="${mb[1] + 14.6 + r * 11}" width="${r2(B84SW - 1.3)}" height="6" fill="${rgba(i >= 25 ? B84HOT2 : L, .07)}"/>`;
      });
      [['-30', 2], ['-20', 8], ['-10', 15], ['-3', 22], ['0', 25], ['+3', 28]].forEach(([t, i]) => { s += `<text data-scale="1" x="${r2(mb[0] + 20 + i * B84SW - .65)}" y="${mb[1] + 47}" font-family="${FONT}" font-size="6.4" font-weight="600" text-anchor="middle" fill="${rgba(+t > 0 ? B84HOT2 : L, .62)}">${t}</text>`; });
    }
    const lvl = [X0, 144, 222, 20];
    if (sk.meters === 'pointer') {
      s += `<rect x="${lvl[0]}" y="${lvl[1]}" width="${lvl[2]}" height="${lvl[3]}" rx="3" fill="#f7f6f2" stroke="#c9c7c1" stroke-width=".6"/>`;
      for (let i = 0; i <= 16; i++) { const x = lvl[0] + 10 + i * (lvl[2] - 20) / 16; s += `<rect x="${r2(x - .3)}" y="${lvl[1] + 4}" width=".6" height="${i % 4 ? 4 : 7}" fill="${i >= 13 ? `rgb(${ORANGE})` : '#3b3b3a'}"/>`; }
      s += skinLabel(sk, P, lvl[0], lvl[1] + 33, 'level');
    }
    // now playing
    s += skinWindow(sk, P, ...np);
    s += seekStatic(P, md === 'bauhaus' ? Object.assign({}, BAUM, { ink: '#5f5d58' }) : m, seekA[0], seekA[1], seekA[2], '');
    s += skinLabel(sk, P, seekA[0], seekA[1] + 20, sk.upper ? 'POSITION' : 'position');
    // the source selector: four lit names; click one to choose it
    s += skinLabel(sk, P, srcX, 142, sk.upper ? 'SOURCE' : 'source', sk.upper ? {} : { weight: 600 });
    s += skinKnob(sk, add, P, 'vol', vol[0], vol[1], vol[2], -135 + 270 * (st.vol == null ? .6 : st.vol), 'knob:vol', sk.knob !== 'disc')
      + skinLabel(sk, P, vol[0], vol[1] + vol[2] / 2 + 22, sk.upper ? 'VOLUME' : 'volume', { anchor: 'middle' });
    s += skinKnob(sk, add, P, 'fly', fly[0], fly[1], fly[2], st.flyAng || 20, 'knob:tune', false)
      + skinLabel(sk, P, fly[0], fly[1] + fly[2] / 2 + 20, sk.upper ? 'TUNING' : 'tuning', { anchor: 'middle' });
    s += skinKeys(sk, add, P, X0 + 3, kY + (sk.keys === 'soft' ? 4 : 0), [['rew', 32], ['stop', 32], ['play', 40], ['pause', 32], ['ff', 32], ['heart', 28]], st, sk.keys === 'flush' ? 28 : 26);
    add('base', 'still', 0, 0, W, H, s);

    const stations = st.stations || [];
    add('dialStrip', 'part', dial[0], dial[1], dial[2], dial[3], dialStripOf(sk, P, stations, dial[2], dial[3], st.tuned), { clip: [0, 0, dial[2], dial[3]], shiftX: -(st.dialX || 0), wide: true, act: 'dial' });
    const needle = md === 'black84'
      ? `<path d="M${dial[2] / 2 - 58} 8 h-4 v${dial[3] - 30} h4 M${dial[2] / 2 + 58} 8 h4 v${dial[3] - 30} h-4" fill="none" stroke="${rgba(tintW(L, .2), .9)}" stroke-width="1.2"/>`
      : `<rect x="${dial[2] / 2 - 1}" y="41" width="2" height="${dial[3] - 57}" fill="${md === 'bauhaus' ? `rgb(${ORANGE})` : '#e33a24'}"/><path d="M${dial[2] / 2 - 4} 40 h8 l-4 5z" fill="${md === 'bauhaus' ? `rgb(${ORANGE})` : '#e33a24'}"/>` + (md === 'bauhaus' ? '' : `<rect x="${dial[2] / 2 - 3}" y="41" width="6" height="${dial[3] - 57}" fill="#ff4a2a" opacity=".35" filter="url(#${P}b2)"/>`);
    const fadeC = md === 'bauhaus' ? '#f7f6f2' : dialFloor;
    add('dialNeedle', 'still', ...dial, needle + `<linearGradient id="${P}dfade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${fadeC}" stop-opacity=".95"/><stop offset=".06" stop-color="${fadeC}" stop-opacity=".3"/><stop offset=".12" stop-color="${fadeC}" stop-opacity="0"/><stop offset=".88" stop-color="${fadeC}" stop-opacity="0"/><stop offset=".94" stop-color="${fadeC}" stop-opacity=".3"/><stop offset="1" stop-color="${fadeC}" stop-opacity=".95"/></linearGradient>
     <rect width="${dial[2]}" height="${dial[3]}" rx="4" fill="url(#${P}dfade)"/>` + (md === 'bauhaus' ? '' : md === 'black84' ? `<rect width="${dial[2]}" height="${dial[3]}" rx="3" fill="#0d2a26" opacity=".14"/>` + glassOver(P, dial[2], dial[3], 3) : glassOver(P, dial[2], dial[3], 4)));
    // the dial names the source on its left
    const srcName = ['YOUR PLAYLISTS', 'YOUR ALBUMS', 'LIKED SONGS', 'RADIO'][st.source || 0];
    add('dialSource', 'part', dial[0] + 10, dial[1] + 3, 160, 12, md === 'bauhaus' ? `<text x="0" y="9" font-family="${FONT}" font-size="8.8" font-weight="600" fill="#5f5d58">${srcName.toLowerCase()}</text>`
      : `<text x="0" y="9" font-family="${FONT}" font-size="7.6" font-weight="700" letter-spacing="1.2" fill="${rgba(md === 'glass' ? [200, 226, 255] : md === 'black84' ? tintW(L, .1) : mix(L, [255, 244, 220], .35), .8)}">${srcName}</text>`, { label: true });
    if (sk.meters === 'vu') met.forEach(([x, y, w, h], i) => {
      add('needle' + i, 'part', x, y, w, h + 26, vuNeedle(P, w, h), { origin: [w / 2, h + 26], rotate: vuAngle((st.levels || [-8, -9])[i]), clip: [0, 0, w, h] });
      add('vuglass' + i, 'still', x, y, w, h, md === 'glass' ? `<rect width="${w}" height="${h}" fill="#000" opacity=".12"/>` : glassOver(P, w, h));
    });
    if (sk.meters === 'bars') {
      const lv = st.levels || [-8, -9], pk = st.peaks || [lv[0] + 3, lv[1] + 3];
      add('bars', 'part', mb[0] + 20, mb[1] + 14.6, 196, 17, b84Bars(P, lv, pk), { bars: true });
      add('barGlass', 'still', ...mb, `<rect width="${mb[2]}" height="${mb[3]}" rx="3" fill="#0d2a26" opacity=".14"/>` + glassOver(P, mb[2], mb[3], 3));
    }
    if (sk.meters === 'pointer') {
      const lv = Math.max(...(st.levels || [-8, -9])), span = lvl[2] - 20;
      add('levelPointer', 'part', lvl[0] + 10 - 1, lvl[1] + 1, 2, lvl[3] - 2, `<rect x=".4" y="0" width="1.2" height="${lvl[3] - 2}" fill="rgb(${ORANGE})"/>`, { shiftX: Math.max(0, Math.min(1, (lv + 30) / 33)) * span, pointer: { span } });
    }
    // now playing: cover, title, artist, time
    const [title, artist] = st.lyrics ? lines(st) : [st.title || 'Nothing playing', st.title ? (st.artist || '') : 'Play something in Spotify'];
    const ax = np[0] + 6, ay = np[1] + 6, as = np[3] - 12, tw = np[2] - as - 20;
    add('art', 'part', ax, ay, as, as, st.art ? `<image href="${esc(st.art)}" width="${as}" height="${as}" preserveAspectRatio="xMidYMid slice"/>` : `<rect width="${as}" height="${as}" rx="2" fill="${rgba(sk.disp === 'lcd' ? [120, 118, 112] : L, .14)}"/><circle cx="${as / 2}" cy="${as / 2}" r="${as * .3}" fill="none" stroke="${rgba(sk.disp === 'lcd' ? [90, 88, 84] : L, .45)}" stroke-width=".8"/><circle cx="${as / 2}" cy="${as / 2}" r="2" fill="${rgba(sk.disp === 'lcd' ? [90, 88, 84] : L, .45)}"/>`, { label: true });
    const T = sk.disp === 'vfd' ? title.toUpperCase() : title, tsz = sk.disp === 'vfd' ? 10 : 10.5;
    add('title', 'part', ax + as + 8, np[1] + 4, tw, 17, skinText(sk, P, ARABIC.test(T) ? tw : 0, 13, T, tsz, 600, 1, 'start', tw, 17), { clip: [0, 0, tw, 17], marquee: { textW: textW(T, tsz, 600) * (sk.disp === 'vfd' ? 1.12 : 1), viewW: tw, rtl: ARABIC.test(T) }, label: true });
    add('artist', 'part', ax + as + 8, np[1] + 21, tw, 15, skinText(sk, P, ARABIC.test(artist) ? tw : 0, 11.5, artist, 9, 500, .8, 'start', tw, 15), { clip: [0, 0, tw, 15], label: true });
    const tt = fmtT(st.posS || 0) + ' / ' + fmtT(st.durS || 0);
    add('hitInfo', 'hit', ax + as + 8, np[1] + 4, tw, 30, '', { act: 'info' });
    add('time', 'part', ax + as + 8, np[1] + 36, tw, 15, skinText(sk, P, 0, 11.5, tt, 9, 500, .9, 'start', tw, 15), { label: true, act: 'counter' });
    add('npGlass', 'still', ...np, skinWindowOver(sk, P, np[2], np[3]));
    // source names, each with its lamp
    let leg = '';
    ['PLAYLISTS', 'ALBUMS', 'LIKED', 'RADIO'].forEach((t0, i) => {
      if (t0 === 'RADIO' && st.noRadio) return;
      const on = (st.source || 0) === i, y = 13 + i * 14, t = sk.upper ? t0 : t0.toLowerCase();
      if (md === 'bauhaus') leg += `<circle cx="4" cy="${y - 3}" r="2.8" fill="${on ? `rgb(${BGREEN})` : '#c4c2bc'}"/>` + skinLabel(sk, P, 13, y, t, { weight: on ? 700 : 500, fill: on ? '#2a2a29' : '#5f5d58' });
      else if (md === 'glass' || md === 'black84') leg += `<g${on ? '' : ' data-unlit="1"'}>` + glowText(P, L, 0, y, t, 7.6, 700, on ? 1 : .45, 'start', 1) + '</g>';
      else leg += `<g transform="translate(-5 ${y - 9.5})">${lamp(P, L, on)}</g>` + skinLabel(sk, P, 11, y, t, { weight: on ? 700 : 600, op: on ? 1 : .8 });
    });
    add('srcLegend', 'part', srcX, 146, 74, 60, leg, { act: 'knob:source' });
    add('lampPlay', 'part', srcX + (md === 'silver' ? -6 : 0), 212, 60, 14, md === 'silver' ? `<g transform="translate(0 0)">${lamp(P, L, !!st.playing)}</g>` + skinLabel(sk, P, 16, 9.5, 'PLAY') : md === 'bauhaus' ? `<circle cx="4" cy="6" r="2.8" fill="${st.playing ? `rgb(${BGREEN})` : '#c4c2bc'}"/>` + skinLabel(sk, P, 13, 9.5, 'playing', { fill: st.playing ? '#2a2a29' : '#5f5d58' })
      : `<g${st.playing ? '' : ' data-unlit="1"'}>` + glowText(P, L, 0, 9.5, 'PLAY', 7.6, 700, st.playing ? 1 : .3, 'start', 1) + '</g>', { label: true });
    // header buttons: previous and next station, NOW (the station you are hearing), RADIO
    const pb = md === 'bauhaus' ? Object.assign({}, MATS.enamel, { key: m.key }) : m;
    add('btnTuneDown', 'part', tb[0], tb[1], 18, 14, winBtn(P, pb, 'left'), { act: 'tune:-' });
    add('btnTuneUp', 'part', tb[0] + 20, tb[1], 18, 14, winBtn(P, pb, 'right'), { act: 'tune:+' });
    add('btnNow', 'part', tb[0] + 44, tb[1], 46, 14, pushBtn(P, pb, L, 'NOW', 46, st.nowLit), { act: 'now' });
    add('btnRadio', 'part', tb[0] + 94, tb[1], 50, 14, pushBtn(P, pb, L, 'RADIO', 50, st.radioLit), { act: 'radio' });
    addSeek(add, P, md === 'bauhaus' ? MATS.enamel : m, seekA[0], seekA[1], seekA[2], st);
    formButtons(add, P, pb, L, fb, Object.assign({}, st, { form: 'L', model: md }));
    add('hitDial', 'hit', ...dial, '', { act: 'dial' });
    return { form: 'L', model: md, w: W, h: H, layers, mat: m, light: L, prefix: P, px, dial: { x: dial[0], w: dial[2], step: STATION } };
  };
}
const silverS = pocketOf('silver'), black84S = pocketOf('black84'), glassS = pocketOf('glass'), bauhausS = pocketOf('bauhaus');
const silverL = tunerOf('silver'), black84L = tunerOf('black84'), glassL = tunerOf('glass'), bauhausL = tunerOf('bauhaus');

/* every player and form at its default size, for the legibility check */
const LEGIB_MODELS = [['silver', 'alu', 'amber'], ['black84', 'anod', 'mint'], ['glass', 'acrylic', 'ice'], ['bauhaus', 'enamel', 'pearl']];
function legibilityList() {
  const out = [];
  LEGIB_MODELS.forEach(([md, mat, light]) => {
    const cap = md === 'glass' ? [20, 0, 20, 0] : [0, 0, 0, 0], cap2 = md === 'glass' ? [16, 0, 16, 0] : [0, 0, 0, 0];
    out.push({ id: md + '-M', fn: md, form: 'M', scale: 1.2, opts: { mat, light }, inset: cap });
    out.push({ id: md + '-S', fn: G.RPE[md + 'S'] ? md + 'S' : 'pocket', form: 'S', scale: 1.2, opts: { mat, light }, inset: cap2 });
    out.push({ id: md + '-L', fn: G.RPE[md + 'L'] ? md + 'L' : 'tuner', form: 'L', scale: 1.2, opts: { mat, light }, inset: cap2 });
    out.push({ id: md + '-Z', fn: 'shade', form: 'Z', scale: 1.2, opts: { mat, light } });
  });
  return out;
}
G.RPE = { legibilityList, silverS, black84S, glassS, bauhausS, silverL, black84L, glassL, bauhausL, PKT, TUN, b84Bars, silver, black84, glass, bauhaus, SILVER, B84, GLASS, BAU, MODELS, walkman, WALKMAN, pocket, tuner, shade, POCKET, TUNER, STATION, SOURCES, fmtT, ARABIC, setTextW: (f) => { textW = f; }, warmFonts, LIGHTS, MATS, CAS, DECK, deck, composeSVG, defs, packRadii, setTextures: (t) => { TEX = t; }, setFontCSS: (c) => { FONTCSS = c; } };
})(typeof window !== 'undefined' ? window : globalThis);
