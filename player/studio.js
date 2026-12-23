/* The studio: Vectonic's 3D mode. The deck was modelled and rendered once, every lamp on its own (player/3d); here
   those pictures are added up again as light really adds up, each lamp as strong as the settings say, the metal takes
   its colour and its brushing, the print its light, and a film curve turns the sum into a picture. It is worked out when
   something changes, never while nothing does: only the two hubs are redrawn as they turn. */
(function (G) {
'use strict';
const K = 1.72, CX = 33.656, CY = 63.132, CW_ = 100.4, CH_ = 63.8, HUBS = [[28.8, 27.6], [71.6, 27.6]], ROLL = [[9.7, 59.5, 2.6], [90.7, 59.5, 2.6]];
const DOOR = [15, 39, 210, 156], EYE = 1600, CASR = [CX - 3, CY - 3, CW_ * K + 6, CH_ * K + 6], HEADS = [CX + 38, CY + (CH_ - 6) * K, 96, 24], W = 560, H = 250;
// the camera stands in front of the middle of the deck, 1600 units away: what lies deeper is drawn a little nearer the middle
const deep = (z) => EYE / (EYE - z), px_ = (x, z) => 280 + (x - 280) * deep(z), py_ = (y, z) => 125 + (y - 125) * deep(z), HZ = -9.4, PZ = -10.2, RZ = -14, SZ = -5.5;
/* what each player's metal is made of: the tint its anodising gives (face, door, small keys, the maker's name), how much
   the brushing shows, how far the lens is opened, how strong the soft light over it is */
const FINISH = {
  graphite: { face: [.052, .0545, .060], door: [.043, .045, .050], btn: [.078, .081, .088], logo: [.80, .815, .84], grain: .105, open: 1, amb: 1 },
  silver84: { face: [.58, .59, .605], door: [.36, .37, .385], btn: [.60, .61, .625], logo: [.030, .032, .036], bare: true, grain: .050, open: .62, amb: .92 },
  wine: { face: [.066, .0125, .0175], door: [.054, .0112, .0155], btn: [.092, .021, .027], logo: [.74, .60, .52], grain: .10, open: 1.05, amb: 1.05 },
  pine: { face: [.0135, .044, .030], door: [.0118, .037, .0255], btn: [.0225, .064, .045], logo: [.62, .70, .64], grain: .10, open: 1.05, amb: 1.05 },
};
/* the cassettes: which moulding, the plastic's colour, how much light it lets through */
const SHELL = {
  maruno: { cls: 'O1' }, umi: { cls: 'O1' }, nordIvory: { cls: 'O1' }, vecSAX: { cls: 'O2' }, nordBlack: { cls: 'O3' }, nordOrange: { cls: 'O3' }, nordGrey: { cls: 'O4' },
  akita: { cls: 'C1', tint: [.72, .42, .17] }, vecClear: { cls: 'C2', tint: [.90, .955, .96] }, rubin: { cls: 'C2', tint: [.70, .075, .12] }, kestrel: { cls: 'C2', tint: [.42, .46, .45] }, kaido: { cls: 'C3', tint: [.60, .63, .66] },
};
const WOUND = { ferric: [.27, .145, .085], chrome: [.115, .072, .054], metal: [.088, .090, .096] }, RUN = { ferric: [.20, .105, .06], chrome: [.10, .062, .045], metal: [.075, .077, .082] };
const HUBC = { white: [.92, .895, .84], cream: [.88, .80, .64], black: [.07, .07, .074] };
let PK = null, wait = null, img = {};
const lin = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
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

function load(src, doc) {
  if (PK) return Promise.resolve(true);
  if (wait) return wait;
  wait = new Promise((ok, no) => {
    if (G.__RETRO_3D) return ok();
    const s = doc.createElement('script'); s.src = src; s.onload = () => (G.__RETRO_3D ? ok() : no(new Error('3D pictures: empty'))); s.onerror = () => no(new Error('3D pictures: not found')); (doc.head || doc.documentElement).appendChild(s);
  }).then(async () => {
    const P = G.__RETRO_3D;
    await Promise.all(Object.entries(P.img).map(async ([n, [r, max, url]]) => {
      const i = new Image(); i.src = url; await i.decode();
      const g = /_(mask|t|a)$/.test(n) ? 1 : 2.4, lut = new Float32Array(256); for (let v = 0; v < 256; v++) lut[v] = Math.pow(v / 255, g) * max;
      img[n] = { i, r, lut };
    }));
    for (const n in P.img) P.img[n][2] = '';      // the text of the pictures is not needed twice
    PK = P; return true;
  }).catch((e) => { wait = null; throw e; });
  return wait;
}
const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
let scratch = null;
/* one picture's values over a rectangle of the deck (x, y in output pixels, q pixels to a unit), one byte per pixel */
function bytes(n, x0, y0, w, h, q, at) {
  const m = img[n], r = at || m.r;
  if (!scratch || scratch.width < w || scratch.height < h) { scratch = cvs(Math.max(w, scratch ? scratch.width : 0), Math.max(h, scratch ? scratch.height : 0)); scratch.x = scratch.getContext('2d', { willReadFrequently: true }); }
  const c = scratch.x; c.globalCompositeOperation = 'copy'; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
  c.drawImage(m.i, r[0] * q - x0, r[1] * q - y0, r[2] * q, r[3] * q);
  const d = c.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h); for (let i = 0, j = 1; i < o.length; i++, j += 4) o[i] = d[j]; return { d: o, l: m.lut };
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

/* the settings as lamps: [name, red, green, blue] */
function lamps(o) {
  const F = FINISH[o.cw] || FINISH.graphite, w = { cool: -1, neutral: 0, warm: 1 }[o.warm] || 0, tone = (r, g, b) => [r * (1 + .085 * w), g * (1 + .012 * w), b * (1 - .13 * w)];
  const am = o.light * F.open * F.amb * 1.12, st = o.refl * F.open * Math.pow(o.light, .5), s = tone(1, .996, .985), a = tone(1, .994, .982), ang = { L: 'L', C: 'C', R: 'R' }[o.from] || 'L';
  return { F, ang, amb: a.map((v) => v * am), strip: s.map((v) => v * st * .8), sheen: .20, room: a.map((v) => v * am * .045), bay: [1, .90, .74].map((v) => v * 3.1 * o.bay * (o.cw === 'silver84' ? .8 : 1)), glow: o.L.map((v) => SRGB[v] * o.glow), open: F.open };
}
const E = (x0, y0, w, h, q, LA) => ({ a: bytes('i_amb', x0, y0, w, h, q), s: bytes('i_' + LA.ang, x0, y0, w, h, q) });
// a colour printed on it: the ink's own colour under the light that falls there
function inkOver(px, k, r, g, b, er, eg, eb, out) { const al = px[k + 3] / 255; if (!al) { out[0] = r; out[1] = g; out[2] = b; return; } const m = 1 - al; out[0] = r * m + al * SRGB[px[k]] * er; out[1] = g * m + al * SRGB[px[k + 1]] * eg; out[2] = b * m + al * SRGB[px[k + 2]] * eb; }
// anodised metal scatters what it mirrors: its brightest streak levels off, so the lettering on it stays readable
const TOP = [.05, .075], level = (F, t, r, g, b) => { if (F.bare) return 1; const l = 5 * (.2126 * t[0] * r + .7152 * t[1] * g + .0722 * t[2] * b), e = l - TOP[0]; return e <= 0 ? 1 : (TOP[0] + e / (1 + e / TOP[1])) / l; };
const LT = [0, 0, 0], mixT = (a, b, f, o) => { for (let i = 0; i < 3; i++) o[i] = a[i] + (b[i] - a[i]) * f; return o; };
/* the whole front. ink: a canvas of the same size with the lettering, or null */
async function body(o, q, ink, alive) {
  const LA = lamps(o), F = LA.F, w = Math.round(W * q), h = Math.round(H * q), out = cvs(w, h), cx = out.getContext('2d'), BAND = 96, br = new Float32Array(w), tmp = [0, 0, 0], ga = F.grain * Math.min(1.15, .55 + q * .14);
  for (let y0 = 0; y0 < h; y0 += BAND) {
    const bh = Math.min(BAND, h - y0), A = bytes('b_amb', 0, y0, w, bh, q), S = bytes('b_' + LA.ang, 0, y0, w, bh, q), V = bytes('b_vfd', 0, y0, w, bh, q), M = bytes('b_mask', 0, y0, w, bh, q), hasBay = y0 + bh > DOOR[1] * q && y0 < (DOOR[1] + DOOR[3]) * q, B = hasBay ? bytes('b_bay', 0, y0, w, bh, q) : null;
    const e = ink ? E(0, y0, w, bh, q, LA) : null, ip = ink ? pixels(ink, 0, y0, w, bh) : null, im = cx.createImageData(w, bh), d = im.data;
    const Al = A.l, Sl = S.l, Vl = V.l, Bl = B && B.l, [ar, ag, ab] = LA.amb, [sr, sg, sb] = LA.strip, [gr, gg, gb] = LA.glow.map((v) => v * 70), [br_, bg_, bb_] = LA.bay;
    for (let y = 0; y < bh; y++) {
      const Y = y0 + y, u = Y / q; brushLine(br, 0, Y, w, q);
      for (let x = 0, i = y * w, k = i * 4; x < w; x++, i++, k += 4) {
        const X = x / q, lg = u < 30 && u > 13 && X < 84 && X > 18; let m = M.d[i] / 255, t = F.face, lf = 1; if (lg) { lf = Math.max(0, 2 * m - 1); t = mixT(F.logo, F.face, lf, LT); m = Math.min(1, m * 2); } else if (u < 28.4 && u > 13.6 && X > 387 && X < 523.6 && !(X > 475.6 && X < 482.6)) t = F.btn;
        const a = Al[A.d[i]], s = Sl[S.d[i]] * (1 - m * (1 - LA.sheen)), v = Vl[V.d[i]], bv = B ? Bl[B.d[i]] : 0;
        let r = a * ar + s * sr + v * gr + bv * br_, g = a * ag + s * sg + v * gg + bv * bg_, b = a * ab + s * sb + v * gb + bv * bb_;
        if (m > 0) { const z = 1 - m; r += m * LA.room[0]; g += m * LA.room[1]; b += m * LA.room[2]; const n = (1 + ga * br[x]) * (lg ? 1 + (level(F, F.face, r, g, b) - 1) * lf : level(F, t, r, g, b)); r *= z + m * t[0] * 5 * n; g *= z + m * t[1] * 5 * n; b *= z + m * t[2] * 5 * n; }
        if (ip && ip[k + 3]) { const ea = e.a.l[e.a.d[i]], es = e.s.l[e.s.d[i]], wr = 1 + .25 * ga * br[x]; inkOver(ip, k, r, g, b, (ea * ar + es * sr) * wr, (ea * ag + es * sg) * wr, (ea * ab + es * sb) * wr, tmp); r = tmp[0]; g = tmp[1]; b = tmp[2]; }
        const dt = DITH[(Y & 127) * DN + (x & 127)]; d[k] = film(r) + dt + .5; d[k + 1] = film(g) + dt + .5; d[k + 2] = film(b) + dt + .5; d[k + 3] = 255;
      }
    }
    cx.putImageData(im, 0, y0);
    if (alive) { await new Promise((r) => setTimeout(r, 0)); if (!alive()) return null; }
  }
  return out;
}
/* one key's place in the front, pressed or not, its lamp lit or not */
function cell(o, q, rect, down, lit, base) {
  const LA = lamps(o), F = LA.F, x0 = Math.round(rect[0] * q), y0 = Math.round(rect[1] * q), w = Math.round((rect[0] + rect[2]) * q) - x0, h = Math.round((rect[1] + rect[3]) * q) - y0, st = PK.keys.find((k) => rect[0] >= k[0] && rect[0] + rect[2] <= k[0] + k[2] + .01 && rect[1] >= k[1] && rect[1] + rect[3] <= k[1] + k[3] + .01);
  const out = cvs(w, h), cx = out.getContext('2d'), im = cx.createImageData(w, h), d = im.data, P = down ? 'k_' : 'b_', at = (n) => { const r = img[n].r; return [st[0], st[1] - st[4], r[2], r[3]]; }, get = (n) => bytes(P + n, x0, y0, w, h, q, down ? at(P + n) : null), up = down ? ['amb', LA.ang].map((n) => bytes('b_' + n, x0, y0, w, h, q)) : null;
  const A = get('amb'), S = get(LA.ang), V = get('vfd'), M = bytes('b_mask', x0, y0, w, h, q), ln = down ? 'l_dn' : 'l_up', N = lit ? bytes(ln, x0, y0, w, h, q, at(ln)) : null, br = new Float32Array(w), ga = F.grain * Math.min(1.15, .55 + q * .14);
  const [ar, ag, ab] = LA.amb, [sr, sg, sb] = LA.strip, [gr, gg, gb] = LA.glow.map((v) => v * 70), L = o.L.map((v) => SRGB[v] * (.25 + .75 * Math.min(1.6, o.glow)) * 1.5), fx = 3.5 * q, fy = 2 * q, full = new Float32Array(Math.round(W * q));
  for (let y = 0; y < h; y++) {
    brushLine(full, 0, y0 + y, Math.min(full.length, x0 + w), q);
    const ey = Math.min(1, (Math.min(y, h - 1 - y) + 1) / fy);
    for (let x = 0, i = y * w, k = i * 4; x < w; x++, i++, k += 4) {
      const m = M.d[i] / 255; let a = A.l[A.d[i]], s = S.l[S.d[i]]; const v = V.l[V.d[i]];
      if (up) { const e = Math.min(1, (Math.min(x, w - 1 - x) + .5) / (1.8 * q)) * Math.min(1, (Math.min(y, h - 1 - y) + .5) / (1.8 * q)); if (e < 1) { a += (up[0].l[up[0].d[i]] - a) * (1 - e); s += (up[1].l[up[1].d[i]] - s) * (1 - e); } }      // beside the key the well melts into the still picture
      s *= 1 - m * (1 - LA.sheen); let r = a * ar + s * sr + v * gr, g = a * ag + s * sg + v * gg, b = a * ab + s * sb + v * gb;
      if (m > 0) { const X = (x0 + x) / q, Y = (y0 + y) / q, t = Y < 28.4 && Y > 13.6 && X > 387 && X < 523.6 && !(X > 475.6 && X < 482.6) ? F.btn : F.face, z = 1 - m; r += m * LA.room[0]; g += m * LA.room[1]; b += m * LA.room[2]; const n = (1 + ga * full[x0 + x]) * level(F, t, r, g, b); r *= z + m * t[0] * 5 * n; g *= z + m * t[1] * 5 * n; b *= z + m * t[2] * 5 * n; }
      if (N) { const e = Math.min(1, (Math.min(x, w - 1 - x) + 1) / fx) * ey, n = N.l[N.d[i]] * e, c = Math.min(n, 9), hot = Math.max(0, c - 1.2) * .16; r += c * L[0] + hot; g += c * L[1] + hot; b += c * L[2] + hot; }
      const dt = DITH[((y0 + y) & 127) * DN + ((x0 + x) & 127)]; d[k] = film(r) + dt + .5; d[k + 1] = film(g) + dt + .5; d[k + 2] = film(b) + dt + .5; d[k + 3] = 255;
    }
  }
  cx.putImageData(im, 0, 0); return out;
}
/* the closed door with the cassette behind its pane. art: a canvas of the cassette's own print (100.4 x 63.8 mm);
   t: {id, d (the tape's data), radii (mm), runs (the tape's path)}. Returns the picture and what the turning hubs need */
async function door(o, q, art, t, alive) {
  const LA = lamps(o), F = LA.F, x0 = Math.round(DOOR[0] * q), y0 = Math.round(DOOR[1] * q), w = Math.round((DOOR[0] + DOOR[2]) * q) - x0, h = Math.round((DOOR[1] + DOOR[3]) * q) - y0, out = cvs(w, h), cx = out.getContext('2d');
  const [ar, ag, ab] = LA.amb, [sr, sg, sb] = LA.strip, [br_, bg_, bb_] = LA.bay, ga = F.grain * .9 * Math.min(1.15, .55 + q * .14), N3 = w * h * 3, acc = new Float32Array(N3);
  { // the door itself: its frame, its pane with what is mirrored in it, the dark holder behind
    const A = bytes('d_amb', x0, y0, w, h, q), S = bytes('d_' + LA.ang, x0, y0, w, h, q), B = bytes('d_bay', x0, y0, w, h, q), M = bytes('d_mask', x0, y0, w, h, q), full = new Float32Array(x0 + w);
    for (let y = 0, i = 0, k = 0; y < h; y++) { brushLine(full, 0, 7000 + y, x0 + w, q); for (let x = 0; x < w; x++, i++, k += 3) { const m = M.d[i] / 255, a = A.l[A.d[i]], s = S.l[S.d[i]] * (1 - m * (1 - LA.sheen)), b = B.l[B.d[i]] * .8; let R = a * ar + s * sr + b * br_, V = a * ag + s * sg + b * bg_, Z = a * ab + s * sb + b * bb_; if (m > 0) { const z = 1 - m; R += m * LA.room[0]; V += m * LA.room[1]; Z += m * LA.room[2]; const n = (1 + ga * full[x0 + x]) * level(F, F.door, R, V, Z); R *= z + m * F.door[0] * 5 * n; V *= z + m * F.door[1] * 5 * n; Z *= z + m * F.door[2] * 5 * n; } acc[k] = R; acc[k + 1] = V; acc[k + 2] = Z; } }
  }
  if (alive) { await new Promise((r) => setTimeout(r, 0)); if (!alive()) return null; }
  const C = SHELL[t.id] || SHELL.vecClear, d = t.d, cl = C.cls[0] === 'C', c0 = Math.round(CASR[0] * q), r0 = Math.round(CASR[1] * q), cw = Math.round((CASR[0] + CASR[2]) * q) - c0, ch = Math.round((CASR[1] + CASR[3]) * q) - r0, get = (n) => bytes(n, c0, r0, cw, ch, q), at = (n, r) => bytes(n, c0, r0, cw, ch, q, r);
  const I = get(cl ? 'inC_amb' : 'inO_amb'), Ib = get(cl ? 'inC_bay' : 'inO_bay'), T = get('s_' + C.cls + '_t'), Sa = get('s_' + C.cls + '_amb'), Sc = get('s_' + C.cls + '_C'), Sb = get('s_' + C.cls + '_bay'), Da = cl ? null : get('s_' + C.cls + '_damb'), Db = cl ? null : get('s_' + C.cls + '_dbay'), Ea = get('ci_amb'), Ec = get('ci_C'), Eb = get('ci_bay');
  // the wound tape on both reels, cut to their size, and the straight runs of tape in a clear shell
  const mk = cvs(cw, ch), mx = mk.getContext('2d', { willReadFrequently: true }), hubAt = HUBS.map(([x, y]) => [px_(CX + x * K, PZ) * q - c0, py_(CY + y * K, PZ) * q - r0]);
  mx.fillStyle = '#f00'; HUBS.forEach((_, i) => { mx.beginPath(); mx.arc(hubAt[i][0], hubAt[i][1], t.radii[i] * K * q * deep(PZ), 0, 7); mx.fill(); });
  const wind = pixels(mk, 0, 0, cw, ch); let runs = null;
  if (cl && t.runs) { mx.globalCompositeOperation = 'copy'; mx.setTransform(K * q * deep(RZ), 0, 0, K * q * deep(RZ), px_(CX, RZ) * q - c0, py_(CY, RZ) * q - r0); mx.strokeStyle = '#f00'; mx.lineWidth = .62; mx.lineJoin = 'round'; mx.stroke(new Path2D(t.runs)); mx.setTransform(1, 0, 0, 1, 0, 0); runs = pixels(mk, 0, 0, cw, ch); }
  const pr = img.pack_amb.r, packs = HUBS.map(([x]) => { const r = [pr[0] + (x - HUBS[0][0]) * K * deep(PZ), pr[1], pr[2], pr[3]]; return [at('pack_amb', r), at('pack_bay', r)]; });
  const hr = img.hub_a.r, tw = WOUND[d.tape] || WOUND.ferric, tr = RUN[d.tape] || RUN.ferric, sh = (d.shell || [200, 200, 200]).map((v) => SRGB[v]), tint = C.tint, met = C.cls === 'C3', ap = art ? pixels(art, 0, 0, cw, ch) : null;
  const half = (hubAt[0][0] + hubAt[1][0]) / 2, under = new Float32Array(cw * ch * 3), Tr = new Float32Array(cw * ch * 3), Ad = new Float32Array(cw * ch * 3), tmp = [0, 0, 0], paneT = .86;
  const cEdge = 2.6 * q;
  for (let y = 0, i = 0, k = 0; y < ch; y++) for (let x = 0; x < cw; x++, i++, k += 3) {
    let ia = I.l[I.d[i]], ib = Ib.l[Ib.d[i]]; ia *= cl ? .72 : .42; ib *= cl ? .8 : .6;
    let r = ia * ar + ib * br_, g = ia * ag + ib * bg_, b = ia * ab + ib * bb_;
    if (runs && runs[i * 4 + 3]) { const m = runs[i * 4 + 3] / 255, e = Ea.l[Ea.d[i]] * .75, e2 = Eb.l[Eb.d[i]] * .4; r += m * (tr[0] * (e * ar + e2 * br_) - r); g += m * (tr[1] * (e * ag + e2 * bg_) - g); b += m * (tr[2] * (e * ab + e2 * bb_) - b); }
    const wm = wind[i * 4 + 3] / 255;
    if (wm) { const p = packs[x < half ? 0 : 1], a = p[0].l[p[0].d[i]] * 5, s = p[1].l[p[1].d[i]] * 5; r += wm * (tw[0] * (a * ar + s * br_) - r); g += wm * (tw[1] * (a * ag + s * bg_) - g); b += wm * (tw[2] * (a * ab + s * bb_) - b); }
    under[k] = r; under[k + 1] = g; under[k + 2] = b;
    const th = T.l[T.d[i]], sa = Sa.l[Sa.d[i]], sc = Sc.l[Sc.d[i]], sB = Sb.l[Sb.d[i]]; let R = sa * ar + sc * sr * .8 + sB * br_, V = sa * ag + sc * sg * .8 + sB * bg_, Z = sa * ab + sc * sb * .8 + sB * bb_, t0 = th, t1 = th, t2 = th;
    if (cl) { if (met) { R *= .46; V *= .475; Z *= .5; } else { const m = .35; R *= m + (1 - m) * tint[0]; V *= m + (1 - m) * tint[1]; Z *= m + (1 - m) * tint[2]; } if (th < .985) { t0 *= tint[0]; t1 *= tint[1]; t2 *= tint[2]; } }
    else { R *= .42; V *= .42; Z *= .42; const a = Da.l[Da.d[i]] * .8, s = Db.l[Db.d[i]] * .8; R += sh[0] * (a * ar + s * br_ + sc * 0); V += sh[1] * (a * ag + s * bg_); Z += sh[2] * (a * ab + s * bb_); }
    if (ap) { const al = ap[i * 4 + 3] / 255; if (al) { const up = y > 0 ? ap[(i - cw) * 4 + 3] : 0, dn = y < ch - 1 ? ap[(i + cw) * 4 + 3] : 0, ed = 1 + (dn - up) / 255 * .22, ea = Ea.l[Ea.d[i]] * .62 * ed, ec = Ec.l[Ec.d[i]] * .2 * ed, eb = Eb.l[Eb.d[i]] * .8 * ed, m = 1 - al; inkOver(ap, i * 4, R, V, Z, ea * ar + ec * sr + eb * br_, ea * ag + ec * sg + eb * bg_, ea * ab + ec * sb + eb * bb_, tmp); R = tmp[0]; V = tmp[1]; Z = tmp[2]; t0 *= m; t1 *= m; t2 *= m; } }
    const pT = paneT;
    // round the shell the view of the bay melts into the door's own picture of it: no seam
    const X = x + c0 - x0, Y = y + r0 - y0, j = (Y * w + X) * 3, e0 = Math.min(x, y, cw - 1 - x, ch - 1 - y) / cEdge , f = e0 >= 1 ? 1 : e0 * e0 * (3 - 2 * e0);
    Tr[k] = t0 * pT * f; Tr[k + 1] = t1 * pT * f; Tr[k + 2] = t2 * pT * f; Ad[k] = R * pT * f + acc[j]; Ad[k + 1] = V * pT * f + acc[j + 1]; Ad[k + 2] = Z * pT * f + acc[j + 2];
    acc[j] = r * Tr[k] + Ad[k]; acc[j + 1] = g * Tr[k + 1] + Ad[k + 1]; acc[j + 2] = b * Tr[k + 2] + Ad[k + 2];
  }
  const im = cx.createImageData(w, h), dd = im.data; for (let i = 0, k = 0, y = 0; y < h; y++) for (let x = 0; x < w; x++, i += 3, k += 4) { const dt = DITH[(y & 127) * DN + (x & 127)]; dd[k] = film(acc[i]) + dt + .5; dd[k + 1] = film(acc[i + 1]) + dt + .5; dd[k + 2] = film(acc[i + 2]) + dt + .5; dd[k + 3] = 255; }
  cx.putImageData(im, 0, 0);
  // the door's own outline, everything outside it is the front
  cx.globalCompositeOperation = 'destination-in'; cx.beginPath(); cx.roundRect(17.05 * q - x0, 41.05 * q - y0, 205.9 * q, 151.9 * q, 5 * q); cx.fill(); cx.globalCompositeOperation = 'source-over';
  // what each hub's own patch needs: what is under it, what the shell lets through and adds
  const n = Math.round(hr[2] * q), hubs = HUBS.map(([hx]) => { const X = Math.round((hr[0] + (hx - HUBS[0][0]) * K * deep(HZ)) * q), Y = Math.round(hr[1] * q), u = new Float32Array(n * n * 3), tq = new Float32Array(n * n * 3), a = new Float32Array(n * n * 3); for (let y = 0; y < n; y++) for (let x = 0; x < n * 3; x++) { const s = ((Y - r0 + y) * cw + X - c0) * 3 + x, e = y * n * 3 + x; u[e] = under[s]; tq[e] = Tr[s]; a[e] = Ad[s]; } return { x: X / q, y: Y / q, n, u, t: tq, a }; });
  return { pic: out, x: x0 / q, y: y0 / q, hubs, LA, col: HUBC[d.hub] || HUBC.white };
}
/* the hubs' sixty positions, two degrees apart (three fins and six teeth look the same every 120 degrees), as bytes at
   this size */
let HF = { q: 0, f: null };
function hubFrames(n) {
  if (HF.n === n) return HF.f;
  const [N, cols] = PK.hub, c = cvs(n, n), x = c.getContext('2d', { willReadFrequently: true }), f = [], take = (m, i) => { const s = m.i.width / cols; x.imageSmoothingQuality = 'high'; x.drawImage(m.i, i % cols * s, Math.floor(i / cols) * s, s, s, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data, o = new Uint8Array(n * n); for (let k = 0, j = 1; k < o.length; k++, j += 4) o[k] = d[j]; return o; };
  for (let i = 0; i < N; i++) f.push([take(img.hub_amb, i), take(img.hub_bay, i)]);
  x.clearRect(0, 0, n, n); x.fillRect(0, 0, n, n); x.drawImage(img.hub_a.i, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data, a = new Uint8Array(n * n); for (let k = 0, j = 1; k < a.length; k++, j += 4) a[k] = d[j];
  HF = { n, f, a }; return f;
}
/* one hub, turned to deg (clockwise), into its canvas. out: the door is open, the spindle has stayed in the deck */
function hub(canvas, dr, i, deg, out) {
  const P = dr.hubs[i], n = P.n, F = hubFrames(n), N = F.length, a = ((deg % 360) + 360) % 360, f = F[Math.round(a / 2) % N], A = HF.a, la = img.hub_amb.lut, lb = img.hub_bay.lut, c = dr.col, [ar, ag, ab] = dr.LA.amb, [br_, bg_, bb_] = dr.LA.bay;
  if (canvas.width !== n) { canvas.width = canvas.height = n; canvas.im = null; }
  const x = canvas.getContext('2d'), im = canvas.im || (canvas.im = x.createImageData(n, n)), d = im.data, u = P.u, t = P.t, ad = P.a, q = n / img.hub_a.r[2], mid = (px_(CX + HUBS[0][0] * K, HZ) - img.hub_a.r[0]) * q, midy = (py_(CY + HUBS[0][1] * K, HZ) - img.hub_a.r[1]) * q, hole = Math.pow(3.45 * K * q, 2), r2 = Math.pow(5.15 * K * q, 2);
  // the clamp that holds the tape's end, and two moulding marks: they show that it turns
  const th = a * Math.PI / 180, marks = [[-.27, .035], [.27, .035]], rin = 7.7 * K * q, rout = 10.2 * K * q, dots = [[2.1, 8.8], [4.2, 8.8]].map(([g, r]) => [mid + Math.sin(g + th) * r * K * q, midy - Math.cos(g + th) * r * K * q]), dr_ = Math.pow(.62 * K * q, 2);
  for (let y = 0, k = 0, o = 0, j = 0; y < n; y++) for (let X = 0; X < n; X++, k++, o += 3, j += 4) {
    const al = A[k] / 255; if (!al) { d[j + 3] = 0; continue; }
    const dx = X + .5 - mid, dy = y + .5 - midy, rr = dx * dx + dy * dy; let va = la[f[0][k]], vb = lb[f[1][k]], cr = c[0], cg = c[1], cb = c[2];
    if (rr < r2 && c[0] > .5) { const m = (r2 - rr) / r2; if (rr < hole) { cr = cg = cb = .86; } }
    if (out && rr < hole) { va *= .03; vb *= .03; }
    if (rr > rin * rin && rr < rout * rout) { const g = Math.atan2(dx, -dy) - th; let e = 1; for (const [m, wd] of marks) { let z = g - m; z -= Math.round(z / 6.283185) * 6.283185; const s = Math.abs(z) * Math.sqrt(rr) / (.22 * K * q); if (s < 1) e *= 1 - .34 * (1 - s); } for (const [px, py] of dots) { const s = ((X + .5 - px) ** 2 + (y + .5 - py) ** 2) / dr_; if (s < 1.25) e *= s > .55 ? .8 : .95; } va *= e; vb *= e; }
    const m = 1 - al, r = (va * ar + vb * br_) * cr, g = (va * ag + vb * bg_) * cg, b = (va * ab + vb * bb_) * cb, dt = DITH[(y & 127) * DN + (X & 127)];
    d[j] = film((r + u[o] * m) * t[o] + ad[o]) + dt + .5; d[j + 1] = film((g + u[o + 1] * m) * t[o + 1] + ad[o + 1]) + dt + .5; d[j + 2] = film((b + u[o + 2] * m) * t[o + 2] + ad[o + 2]) + dt + .5; d[j + 3] = 255;
  }
  x.putImageData(im, 0, 0);
}
/* the head block, a picture of its own that rises into the tape and drops */
function heads(o, q, clipH) {
  const LA = lamps(o), r = img.heads_a.r, w = Math.round(r[2] * q), h = Math.round(Math.min(r[3], clipH || r[3]) * q), x0 = r[0] * q, y0 = r[1] * q, A = bytes('heads_amb', x0, y0, w, h, q), B = bytes('heads_bay', x0, y0, w, h, q), M = bytes('heads_a', x0, y0, w, h, q), c = cvs(w, h), cx = c.getContext('2d'), im = cx.createImageData(w, h), d = im.data;
  for (let i = 0, k = 0; i < w * h; i++, k += 4) { const al = M.d[i]; if (!al) continue; const z = 255 / al * .86, a = A.l[A.d[i]] * z, b = B.l[B.d[i]] * z; d[k] = film(a * LA.amb[0] + b * LA.bay[0]) + .5; d[k + 1] = film(a * LA.amb[1] + b * LA.bay[1]) + .5; d[k + 2] = film(a * LA.amb[2] + b * LA.bay[2]) + .5; d[k + 3] = al; }
  cx.putImageData(im, 0, 0); return { pic: c, x: r[0], y: r[1], w: w / q, h: h / q };
}
G.RP3D = { load, deep, at: (x, y, z) => [px_(x, z), py_(y, z)], SZ, RZ, get ready() { return !!PK; }, body, cell, door, hub, heads, FINISH, SHELL, DOOR, CASR, K, CX, CY, film, img };
})(typeof window !== 'undefined' ? window : globalThis);
