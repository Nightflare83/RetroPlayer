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
function cas2Over(p, L, st) {
  const pc = casPalette(st), W = CAS.W, H = CAS.H, [wx, wy, ww, wh] = CAS.win;
  const win = `M${wx + 3} ${wy}H${wx + ww - 3}A3 3 0 0 1 ${wx + ww} ${wy + 3}V${wy + wh - 3}A3 3 0 0 1 ${wx + ww - 3} ${wy + wh}H${wx + 3}A3 3 0 0 1 ${wx} ${wy + wh - 3}V${wy + 3}A3 3 0 0 1 ${wx + 3} ${wy}Z`;
  const shell = `M2.6 0H${W - 2.6}A2.6 2.6 0 0 1 ${W} 2.6V${H - 2.6}A2.6 2.6 0 0 1 ${W - 2.6} ${H}H2.6A2.6 2.6 0 0 1 0 ${H - 2.6}V2.6A2.6 2.6 0 0 1 2.6 0Z`;
  const lab = [7.4, 3.4, W - 14.8, 41.4], id = U(p), ink = '#2a2622', soft = '#7b7266';
  const title = st.title || 'No tape', artist = st.artist || '', album = st.album || '';
  let s = `<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgb(${pc.shellHi})"/><stop offset=".5" stop-color="rgb(${pc.shell})"/><stop offset="1" stop-color="rgb(${darken(pc.shell, .2)})"/></linearGradient>
  <path d="${shell}${win}" fill="url(#${id}s)" fill-rule="evenodd"/>
  <path d="M.8 ${H * .5}H${W - .8}" stroke="#000" stroke-opacity="${pc.light ? .12 : .35}" stroke-width=".22"/>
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
  const tx = ax + as + 2.4, maxW = lab[0] + lab[2] - tx - 7;
  const fit = (t, size) => (t.length * size * .52 > maxW ? ` textLength="${r2(maxW)}" lengthAdjust="spacingAndGlyphs"` : '');
  const rtl = (t) => (ARABIC.test(t) ? ' direction="rtl" unicode-bidi="plaintext"' : '');
  s += `<text x="${tx}" y="${ay + 4.3}" font-family="${FONT}" font-size="4.1" font-weight="600" fill="${ink}"${fit(title, 4.1)}${rtl(title)}>${esc(title)}</text>
  <text x="${tx}" y="${ay + 8.4}" font-family="${FONT}" font-size="3" font-weight="500" fill="${soft}"${fit(artist + (album ? '  ·  ' + album : ''), 3)}${rtl(artist)}>${esc(artist + (album ? '  ·  ' + album : ''))}</text>
  <circle cx="${lab[0] + lab[2] - 3.6}" cy="${ay + 3}" r="2.1" fill="none" stroke="${ink}" stroke-width=".3"/><text x="${lab[0] + lab[2] - 3.6}" y="${ay + 4.15}" font-family="${FONT}" font-size="3.1" font-weight="700" text-anchor="middle" fill="${ink}">A</text>
  <text x="${lab[0] + 2.2}" y="${lab[1] + lab[3] - 1.6}" font-family="${FONT}" font-size="2.5" font-weight="600" letter-spacing=".4" fill="${lumOf(pc.band) > 150 ? ink : '#fff'}" opacity=".85">${esc((st.facts || 'STEREO').toUpperCase())}</text>
  <text x="${lab[0] + lab[2] - 2.2}" y="${lab[1] + lab[3] - 1.6}" font-family="${FONT}" font-size="2.5" font-weight="600" text-anchor="end" fill="${lumOf(pc.band) > 150 ? ink : '#fff'}" opacity=".85">${esc(st.dur || '')}</text>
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
  add('cassette', 'label', x, y, cw, ch, `<g transform="scale(${k})">${cas2Over(P, L, st)}</g>`);
  if (light) add('casLight', 'still', x, y, cw, ch, `<radialGradient id="${P}cl" cx=".5" cy="-.1" r=".9"><stop offset="0" stop-color="${rgba(light, .32)}"/><stop offset="1" stop-color="${rgba(light, 0)}"/></radialGradient><rect width="${cw}" height="${ch}" rx="${2.6 * k}" fill="url(#${P}cl)"/>`);
  return out;
}

/* ---------- shared small parts */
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
function dotMask(P, w, h, pitch = 1.25) {
  const id = U(P);
  return { id, def: `<pattern id="${id}p" patternUnits="userSpaceOnUse" width="${pitch}" height="${pitch}"><circle cx="${pitch / 2}" cy="${pitch / 2}" r="${r2(pitch * .36)}" fill="#fff"/></pattern><mask id="${id}"><rect width="${w}" height="${h}" fill="url(#${id}p)"/></mask>` };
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
  const m = MATS.alu, L = LIGHTS.amber.c, st = o.state, px = o.px || 2, P = o.prefix || 'si', W = SILVER.w, H = SILVER.h;
  const layers = [], add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;
  const door = [20, 40, 222, 152], met = [[256, 42, 94, 58], [360, 42, 94, 58]], cnt = [470, 44], info = [256, 108, 198, 16];
  const tg = [[272, 158], [362, 158]], knob = [503, 168, 64], keys = [20, 206], seek = [362, 218, 176];
  const SKEYS = [['eject', 34], ['rew', 42], ['stop', 42], ['play', 58], ['pause', 42], ['ff', 42], ['heart', 32]];
  let s = face(P, m, L, 0, 0, W, H, px);
  // the panel's own diamond-cut edge, and a hairline groove under the name
  s += `<rect x=".8" y=".8" width="${W - 1.6}" height="${H - 1.6}" rx="2" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6"/><rect x="0" y="0" width="${W}" height="${H}" rx="2.4" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".8"/>
  <rect x="18" y="31" width="${W - 36}" height=".7" fill="#000" opacity=".28"/><rect x="18" y="31.7" width="${W - 36}" height=".7" fill="#fff" opacity=".7"/>`;
  [[9, 9], [W - 9, 9], [9, H - 9], [W - 9, H - 9]].forEach(([x, y], i) => { s += screw(P, m, x, y, 2.6, [20, 65, 110, 35][i]); });
  s += txt(P, m, 22, 24, 'RETRO PLAYER', { size: 9.5, weight: 600, ls: 3.2 }) + txt(P, m, 146, 24, 'STEREO CASSETTE DECK  SD-78', { size: 5.6, weight: 500, ls: 1.6, op: .8 });
  s += buttonWells(P, m, [414, 13]);
  // the cassette well and its door, framed by a bright chamfer
  s += well(P, m, ...door, 5, '#0a0a0b') + chamfer(P, ...door, 5);
  const k = 1.9, cw = CAS.W * k, ch = CAS.H * k, cx = door[0] + (door[2] - cw) / 2, cy = door[1] + (door[3] - ch) / 2 + 2;
  s += addCassette(add, P, L, st, cx, cy, k, null);
  // two VU meters in polished bezels
  met.forEach(([x, y, w, h], i) => { s += vuStatic(P, m, L, x, y, w, h, i ? 'R' : 'L', .2) + chamfer(P, x, y, w, h, 3, 1.8); });
  s += displayGlass(P, m, L, ...info) + chamfer(P, ...info, 4, 1.2);
  // mechanical counter, with its reset button
  const C = counterStatic(P, m, cnt[0], cnt[1], 4);
  s += C.svg + chamfer(P, cnt[0], cnt[1], C.w, C.h, 2.5, 1.2) + txt(P, m, cnt[0], cnt[1] + 32, 'COUNTER', { size: 5.4 });
  s += `<circle cx="${cnt[0] + C.w + 9}" cy="${cnt[1] + 11}" r="5.2" fill="#000" opacity=".35" filter="url(#${P}b1)"/>` + txt(P, m, cnt[0] + C.w + 9, cnt[1] + 25, 'RESET', { size: 4.6, anchor: 'middle', ls: .8 });
  s += txt(P, m, cnt[0] + 14, cnt[1] + 47, 'PLAY', { size: 5.4 }) + txt(P, m, cnt[0] + 14, cnt[1] + 61, 'REMAIN', { size: 5.4 });
  // two bat-handle toggles in place of slide switches
  [['SHUFFLE', ['SMART', 'ON', 'OFF']], ['REPEAT', ['ONE', 'ALL', 'OFF']]].forEach(([name, pos], i) => {
    const [x, y] = tg[i];
    s += txt(P, m, x, y - 22, name, { size: 5.4, anchor: 'middle' });
    pos.forEach((t, j) => { s += txt(P, m, x + 12, y - 11 + j * 13, t, { size: 4.8, ls: .8, op: .85 }); });
  });
  s += knobStatic(P, m, knob[0], knob[1], knob[2], true) + txt(P, m, knob[0], knob[1] + knob[2] / 2 + 14, 'VOLUME', { size: 5.4, anchor: 'middle' });
  s += well(P, m, keys[0], keys[1], kbedW(SKEYS), 34, 2.5, '#0e0e0f');
  s += seekStatic(P, m, seek[0], seek[1], seek[2], 'TAPE POSITION');
  add('base', 'still', 0, 0, W, H, s);
  addCassette.pending();
  add('door', 'still', ...door, `<rect width="${door[2]}" height="${door[3]}" rx="5" fill="#2a2018" opacity=".2"/>` + glassOver(P, door[2], door[3], 5));
  met.forEach(([x, y, w, h], i) => {
    add('needle' + i, 'part', x, y, w, h + 26, vuNeedle(P, w, h), { origin: [w / 2, h + 26], rotate: vuAngle((st.levels || [-8, -9])[i]), clip: [0, 0, w, h] });
    add('vuglass' + i, 'still', x, y, w, h, glassOver(P, w, h));
  });
  {
    const [ix, iy, iw, ih] = info, t = st.facts || (st.title ? st.title : 'Nothing playing');
    add('info', 'part', ix + 6, iy + 2, iw - 12, ih - 4, litText(P, L, 0, 9.6, t, 7.4, 600, .9), { clip: [0, 0, iw - 12, ih - 4], label: true });
    add('infoGlass', 'still', ix, iy, iw, ih, displayGlassOver(P, iw, ih, 4));
  }
  const tt = Math.max(0, Math.floor(st.posS || 0)), dg = [Math.floor(tt / 600) % 10, Math.floor(tt / 60) % 10, Math.floor(tt % 60 / 10), tt % 10];
  dg.forEach((d, i) => {
    const x = cnt[0] + 4 + i * C.dw + (i >= 2 ? 6 : 0), y = cnt[1] + 2.5;
    add('drum' + i, 'part', x, y, C.dw - 1.2, 17, drum(P, C.dw, 17), { shiftY: -(d + 1) * 17, clip: [0, 0, C.dw - 1.2, 17] });
    add('drumShade' + i, 'still', x, y, C.dw - 1.2, 17, drumShade(C.dw, 17));
  });
  add('counterGlass', 'still', cnt[0], cnt[1], C.w, C.h, glassOver(P, C.w, C.h, 2.5));
  add('reset', 'part', cnt[0] + C.w + 4, cnt[1] + 6, 10, 10, `<radialGradient id="${P}rs" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#b9bec4"/><stop offset="1" stop-color="#6a6f75"/></radialGradient><circle cx="5" cy="5" r="4.6" fill="#3a3d41"/><circle cx="5" cy="5" r="3.9" fill="url(#${P}rs)"/>`, { act: 'counter' });
  add('lampPlay', 'part', cnt[0], cnt[1] + 39, 12, 12, lamp(P, L, !!st.playing));
  add('lampLeft', 'part', cnt[0], cnt[1] + 53, 12, 12, lamp(P, L, !!st.counterLeft));
  [[0, st.shuffle || 0], [1, st.repeat || 0]].forEach(([i, v]) => {
    const [x, y] = tg[i];
    add('toggle' + i, 'part', x - 10, y - 20, 20, 40, `<g transform="translate(10 20)">${toggle(P, 2 - v)}</g>`, { act: i ? 'switch:repeat' : 'switch:shuffle' });
  });
  const R = knob[2] / 2, ang = -135 + 270 * (st.vol == null ? .6 : st.vol);
  add('knobSkirt', 'part', knob[0] - R, knob[1] - R, knob[2], knob[2], knobSkirt(P, m, R), { origin: [R, R], rotate: ang });
  add('knobFace', 'still', knob[0] - R, knob[1] - R, knob[2], knob[2], knobFace(P, m, R, L));
  add('knobPointer', 'part', knob[0] - R, knob[1] - R, knob[2], knob[2], knobPointer(P, m, R), { origin: [R, R], rotate: ang });
  let x = keys[0] + 3;
  SKEYS.forEach(([n, w]) => {
    let state = 'up';
    if (n === 'play' && st.playing) state = 'down';
    if (n === 'pause' && !st.playing && st.posS > 0) state = 'down';
    const icon = n === 'heart' ? (st.liked ? 'heart' : 'heartO') : n;
    add('key_' + n, 'part', x, keys[1] + 3, w, 28, key(P, m, L, w, 28, icon, state, n === 'heart' && st.liked), { act: 'key:' + n });
    x += w + 3;
  });
  formButtons(add, P, m, L, [414, 13], Object.assign({}, st, { form: 'M' }));
  addSeek(add, P, m, seek[0], seek[1], seek[2], st);
  return { form: 'M', model: 'silver', w: W, h: H, layers, mat: m, light: L, prefix: P, px };
}

/* ================================================================== BLACK '84: the logic-control deck */
const B84 = { w: 584, h: 236 };
function black84(o) {
  const m = MATS.anod, L = [94, 238, 208], HOT = [255, 128, 64], st = o.state, px = o.px || 2, P = o.prefix || 'bk', W = B84.w, H = B84.h;
  const layers = [], add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;
  const door = [18, 42, 214, 136], vfd = [246, 42, 320, 92], keysY = 152, fnY = 202;
  let s = face(P, m, L, 0, 0, W, H, px);
  // hairline silver rules, the way these decks were finished
  [32, 192].forEach((y) => { s += `<rect x="0" y="${y}" width="${W}" height=".6" fill="#000" opacity=".6"/><rect x="0" y="${y + .6}" width="${W}" height=".5" fill="#d9dde1" opacity=".38"/>`; });
  s += `<rect x="0" y="0" width="${W}" height="1" fill="#fff" opacity=".22"/>`;
  s += txt(P, m, 20, 22, 'RETRO PLAYER', { size: 8.4, weight: 600, ls: 3 }) + txt(P, m, 132, 22, 'DX-84', { size: 8.4, weight: 300, ls: 1.4, op: .9 });
  s += txt(P, m, 178, 22, 'LOGIC CONTROL  ·  AUTO REVERSE', { size: 4.8, weight: 500, ls: 1.2, op: .6 });
  s += buttonWells(P, m, [438, 12]);
  // a lit cassette compartment behind a smoked door with a thin silver trim
  s += well(P, m, ...door, 4, '#070708') + `<rect x="${door[0] - 1.6}" y="${door[1] - 1.6}" width="${door[2] + 3.2}" height="${door[3] + 3.2}" rx="5" fill="none" stroke="#c8ccd1" stroke-opacity=".35" stroke-width=".8"/>`;
  const k = 1.84, cw = CAS.W * k, ch = CAS.H * k, cx = door[0] + (door[2] - cw) / 2, cy = door[1] + (door[3] - ch) / 2 + 1;
  s += addCassette(add, P, L, st, cx, cy, k, [255, 246, 226]);
  // the fluorescent display: one window for everything
  s += vfdWindow(P, m, ...vfd);
  const [vx, vy, vw, vh] = vfd, bx0 = vx + 22, bw = 196, nseg = 30, sw = bw / nseg;
  [0, 1].forEach((r) => {
    s += `<text x="${vx + 9}" y="${vy + 58 + r * 11}" font-family="${FONT}" font-size="5.6" font-weight="700" fill="${rgba(L, .5)}">${r ? 'R' : 'L'}</text>`;
    for (let i = 0; i < nseg; i++) s += `<rect x="${r2(bx0 + i * sw)}" y="${vy + 52.6 + r * 11}" width="${r2(sw - 1.3)}" height="6" fill="${rgba(i >= 25 ? HOT : L, .07)}"/>`;
  });
  [['-30', 2], ['-20', 8], ['-10', 15], ['-6', 19], ['-3', 22], ['0', 25], ['+3', 28]].forEach(([t, i]) => { s += `<text x="${r2(bx0 + i * sw - .65)}" y="${vy + 82}" font-family="${FONT}" font-size="4.2" font-weight="600" text-anchor="middle" fill="${rgba(+t > 0 ? HOT : L, .5)}">${t}</text>`; });
  s += `<text x="${bx0 + bw + 2}" y="${vy + 82}" font-family="${FONT}" font-size="4" font-weight="600" fill="${rgba(L, .4)}">dB</text>`;
  s += `<rect x="${vx + 236}" y="${vy + 50}" width=".5" height="34" fill="${rgba(L, .12)}"/>`;
  s += txt(P, m, vx + 2, vy + vh + 9, 'MUSIC DISPLAY', { size: 4.6, ls: 1.2, op: .7 });
  // soft-touch transport: a lamp above each key
  const TK = [['rew', 46], ['play', 66], ['pause', 46], ['stop', 46], ['ff', 46]];
  let kx = vx;
  const kxs = TK.map(([, w]) => { const x0 = kx; kx += w + 7; return x0; });
  s += well(P, m, vx - 4, keysY - 10, kx - vx + 1, 36, 3, '#0b0c0d');
  // volume: two keys, the level shown on the display
  const vk = [vx + 268, keysY];
  s += well(P, m, vk[0] - 4, keysY - 10, 60, 36, 3, '#0b0c0d') + txt(P, m, vk[0] + 26, keysY + 33, 'VOLUME', { size: 4.8, anchor: 'middle', ls: 1.2 });
  // the function keys, each with its own small lamp
  const FK = [['SHUFFLE', 'switch:shuffle', !!st.shuffle], ['REPEAT', 'switch:repeat', !!st.repeat], ['♥ LIKE', 'key:heart', !!st.liked], ['REMAIN', 'counter', !!st.counterLeft], ['DISPLAY', 'info', false]];
  s += txt(P, m, 20, fnY + 22, 'OPEN / CLOSE', { size: 4.6, ls: 1, op: .7 });
  add('base', 'still', 0, 0, W, H, s);
  addCassette.pending();

  add('door', 'still', ...door, `<rect width="${door[2]}" height="${door[3]}" rx="4" fill="#0c1110" opacity=".42"/>` + glassOver(P, door[2], door[3], 4));
  // display contents
  const dm = dotMask(P, vw, 22);
  const title = st.title ? `${st.title}  —  ${st.artist || ''}` : 'NO TAPE';
  add('vfdTitle', 'part', vx + 8, vy + 22, vw - 16, 22, `<defs>${dm.def}</defs><g mask="url(#${dm.id})"><text x="0" y="16" font-family="${FONT}" font-size="15.5" font-weight="700" letter-spacing=".6" fill="${rgba(tintW(L, .2), 1)}">${esc(title.toUpperCase())}</text></g><g filter="url(#${P}b1)" opacity=".5" mask="url(#${dm.id})"><text x="0" y="16" font-family="${FONT}" font-size="15.5" font-weight="700" letter-spacing=".6" fill="${rgba(L, 1)}">${esc(title.toUpperCase())}</text></g>`, { clip: [0, 0, vw - 16, 22], label: true, marquee: { textW: textW(title, 15.5, 700) * 1.08, viewW: vw - 16 } });
  const legends = [['PLAY', !!st.playing], ['PAUSE', !st.playing && st.posS > 0], ['SHUFFLE', !!st.shuffle], ['SMART', st.shuffle === 2], ['REPEAT', !!st.repeat], ['1', st.repeat === 2], ['DOLBY NR', true]];
  let lx = 8, ls = '';
  legends.forEach(([t, on]) => { ls += `<text x="${lx}" y="8" font-family="${FONT}" font-size="5.2" font-weight="700" letter-spacing=".8" fill="${rgba(on ? tintW(L, .15) : L, on ? 1 : .09)}">${t}</text>`; lx += t.length * 3.5 + 9; });
  add('vfdLegends', 'part', vx, vy + 6, vw, 10, `<g filter="url(#${P}b1)" opacity=".45">${ls}</g>${ls}`, { label: true });
  const lv = st.levels || [-8, -9], pk = st.peaks || [lv[0] + 3, lv[1] + 3];
  const seg = (db) => Math.max(0, Math.min(nseg, Math.round((db + 33) / 39 * nseg)));
  let bars = '';
  [0, 1].forEach((r) => {
    const n = seg(lv[r]), p = seg(pk[r]);
    for (let i = 0; i < n; i++) bars += `<rect x="${r2(i * sw)}" y="${r * 11}" width="${r2(sw - 1.3)}" height="6" fill="${rgba(i >= 25 ? HOT : tintW(L, .15), 1)}"/>`;
    if (p > n) bars += `<rect x="${r2((p - 1) * sw)}" y="${r * 11}" width="${r2(sw - 1.3)}" height="6" fill="${rgba(p > 25 ? HOT : tintW(L, .15), 1)}"/>`;
  });
  add('bars', 'part', bx0, vy + 52.6, bw, 17, `<g filter="url(#${P}b1)" opacity=".55">${bars}</g>${bars}`);
  add('vfdTime', 'part', vx + 244, vy + 50, 70, 30, segTime(P, L, 2, 3, st.counterLeft ? (st.durS || 0) - (st.posS || 0) : st.posS || 0, 22), { label: true });
  const pw = vw - 20, pf = r2(pw * (st.prog || 0));
  add('vfdSeek', 'part', vx + 10, vy + vh - 8, pw, 4, `<rect width="${pw}" height="2" y="1" fill="${rgba(L, .1)}"/><rect width="${pf}" height="2" y="1" fill="${rgba(tintW(L, .15), 1)}"/><rect x="${pf - 1.2}" y="0" width="2.4" height="4" fill="${rgba(tintW(L, .4), 1)}"/>`);
  add('hitSeek', 'hit', vx + 6, vy + vh - 14, pw + 8, 14, '', { act: 'seek', seek: { x0: vx + 10, w: pw } });
  add('vfdGlass', 'still', vx, vy, vw, vh, `<rect width="${vw}" height="${vh}" rx="3" fill="#0d2a26" opacity=".18"/>` + glassOver(P, vw, vh, 3));
  TK.forEach(([n, w], i) => {
    const on = (n === 'play' && st.playing) || (n === 'pause' && !st.playing && st.posS > 0);
    add('led_' + n, 'part', kxs[i] + w / 2 - 3.5, keysY - 6, 7, 2.4, softLed(P, L, on));
    add('key_' + n, 'part', kxs[i], keysY, w, 20, softKey(P, m, L, w, 20, n, on ? 'down' : 'up', false), { act: 'key:' + n });
  });
  [['−', 0], ['+', 1]].forEach(([t, i]) => {
    add('vol' + i, 'part', vk[0] + i * 27, keysY, 24, 20, softKey(P, m, L, 24, 20, i ? 'plus' : 'minus', 'up', false), { act: i ? 'vol:+' : 'vol:-' });
  });
  add('key_eject', 'part', 20, fnY, 64, 14, softKey(P, m, L, 64, 14, 'eject', 'up', false), { act: 'key:eject' });
  FK.forEach(([t, act, on], i) => {
    const x = vx + i * 64;
    add('fled' + i, 'part', x, fnY + 5.8, 7, 2.4, softLed(P, L, on));
    add('fkey' + i, 'part', x + 10, fnY, 50, 14, `<rect x="0" y="0" width="50" height="14" rx="2" fill="#1b1c1f"/><rect x=".4" y=".3" width="49.2" height=".6" fill="#fff" opacity=".18"/><rect x="0" y="12.8" width="50" height="1.2" rx=".6" fill="#000" opacity=".5"/><text x="25" y="9.3" font-family="${FONT}" font-size="5" font-weight="600" letter-spacing=".8" text-anchor="middle" fill="#c9ccd1">${t}</text>`, { act });
  });
  formButtons(add, P, m, L, [438, 12], Object.assign({}, st, { form: 'M' }));
  return { form: 'M', model: 'black84', w: W, h: H, layers, mat: m, light: L, prefix: P, px };
}

/* ================================================================== BLACK GLASS: symmetric, glass-fronted, aluminium ends */
const GLASS = { w: 640, h: 236 };
function glass(o) {
  const m = MATS.glass, L = [120, 228, 170], BLUE = [70, 150, 255], st = o.state, px = o.px || 2, P = o.prefix || 'gl', W = GLASS.w, H = GLASS.h, E = 20;
  const layers = [], add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;
  const cx0 = W / 2, met = [[cx0 - 122, 46, 116, 66], [cx0 + 6, 46, 116, 66]], win = [E + 22, 46, 152, 100], strip = [cx0 - 122, 122, 244, 22];
  const right = [W - E - 174, 46, 152, 100], btnY = 168, mode = [E + 70, 186, 50], vol = [W - E - 70, 186, 58];
  let s = face(P, m, L, E, 0, W - 2 * E, H, px);
  // polished aluminium end caps, with a top and bottom trim
  const capG = U(P);
  s += `<linearGradient id="${capG}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5c6167"/><stop offset=".25" stop-color="#e9ecef"/><stop offset=".5" stop-color="#a7adb3"/><stop offset=".8" stop-color="#f6f8f9"/><stop offset="1" stop-color="#6b7076"/></linearGradient>`;
  [[0, E], [W - E, E]].forEach(([x, w]) => { s += `<rect x="${x}" y="0" width="${w}" height="${H}" fill="url(#${capG})"/>` + grain(P, x, 0, w, H, .35) + `<rect x="${x}" y="0" width="${w}" height="${H}" fill="url(#${P}lightTL)" opacity=".25"/>`; });
  s += `<rect x="${E}" y="0" width="${W - 2 * E}" height="2.2" fill="url(#${capG})" opacity=".9"/><rect x="${E}" y="${H - 2.2}" width="${W - 2 * E}" height="2.2" fill="url(#${capG})" opacity=".9"/>`;
  // lettering is printed on the back of the glass: green, and only visible because it is lit
  s += glowText(P, tintW(L, .55), cx0, 28, 'RETRO PLAYER', 12, 600, 1, 'middle', 4);
  s += glowText(P, L, cx0, 38, 'G-1  STEREO CASSETTE DECK', 5.2, 500, .8, 'middle', 1.6);
  // the tape window on the left and the time on the right, balanced about the meters
  s += well(P, m, ...win, 4, '#040506');
  const k = 1.4, cw = CAS.W * k, ch = CAS.H * k, ccx = win[0] + (win[2] - cw) / 2, ccy = win[1] + (win[3] - ch) / 2;
  s += addCassette(add, P, L, st, ccx, ccy, k, [180, 210, 255]);
  s += glowText(P, L, win[0] + win[2] / 2, win[1] + win[3] + 11, 'TAPE', 5.2, 600, .85, 'middle', 1.6);
  s += well(P, m, right[0], right[1], right[2], 40, 4, '#030405');
  s += glowText(P, L, right[0] + right[2] / 2, right[1] + 50, 'TIME', 5.2, 600, .85, 'middle', 1.6);
  // blue meters flush behind the glass
  met.forEach(([x, y, w, h], i) => { s += vuStatic(P, m, BLUE, x, y, w, h, i ? 'R' : 'L', .9); });
  s += well(P, m, ...strip, 3, '#030405');
  // the transport: six glass push-buttons whose legends light
  const BT = [['rew', 'REW'], ['play', 'PLAY'], ['pause', 'PAUSE'], ['stop', 'STOP'], ['ff', 'FF'], ['heart', 'LIKE']], bw = 36, gap = 6;
  const bx0 = cx0 - (BT.length * bw + (BT.length - 1) * gap) / 2;
  // mode selector and volume: large knobs with chrome rings
  s += knobStatic(P, m, mode[0], mode[1], mode[2], false) + knobStatic(P, m, vol[0], vol[1], vol[2], false);
  const MODES = ['NORMAL', 'SHUFFLE', 'SMART', 'REPEAT', 'REPEAT 1'], mAng = (i) => -150 + i * 50;
  const mi = st.repeat ? (st.repeat === 2 ? 4 : 3) : st.shuffle ? (st.shuffle === 2 ? 2 : 1) : 0;
  s += glowText(P, L, mode[0], mode[1] + mode[2] / 2 + 16, 'MODE', 5.4, 600, .85, 'middle', 1.6) + glowText(P, L, vol[0], vol[1] + vol[2] / 2 + 16, 'VOLUME', 5.4, 600, .85, 'middle', 1.6);
  for (let i = 0; i <= 10; i++) { const a = (-225 + 27 * i) * Math.PI / 180, r0 = vol[2] / 2 + 5, r1 = r0 + (i % 5 ? 3 : 5); s += `<line x1="${r2(vol[0] + r0 * Math.cos(a))}" y1="${r2(vol[1] + r0 * Math.sin(a))}" x2="${r2(vol[0] + r1 * Math.cos(a))}" y2="${r2(vol[1] + r1 * Math.sin(a))}" stroke="${rgba(L, .75)}" stroke-width="${i % 5 ? .7 : 1.1}"/>`; }
  add('base', 'still', 0, 0, W, H, s);
  addCassette.pending();
  // polished handles standing proud of the end caps
  [E / 2, W - E / 2].forEach((hx, i) => {
    add('handle' + i, 'still', hx - 7, 14, 14, H - 28, `<rect x="2" y="2" width="12" height="${H - 28}" rx="5" fill="#000" opacity=".45" filter="url(#${P}b2)"/>
    <linearGradient id="${P}hg${i}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4c5157"/><stop offset=".3" stop-color="#ffffff"/><stop offset=".55" stop-color="#9aa0a6"/><stop offset=".85" stop-color="#e3e6e9"/><stop offset="1" stop-color="#555a60"/></linearGradient>
    <rect x="1" y="0" width="10" height="${H - 30}" rx="5" fill="url(#${P}hg${i})"/>${[6, H - 36].map((y) => `<rect x="1" y="${y - 2}" width="10" height="1" fill="#000" opacity=".25"/>`).join('')}`);
  });
  add('door', 'still', ...win, `<rect width="${win[2]}" height="${win[3]}" rx="4" fill="#0a0d12" opacity=".5"/>` + glassOver(P, win[2], win[3], 4));
  add('time', 'part', right[0], right[1], right[2], 40, segTime(P, L, 22, 8, st.counterLeft ? (st.durS || 0) - (st.posS || 0) : st.posS || 0, 24), { label: true });
  const leg = [['PLAY', !!st.playing], ['PAUSE', !st.playing && st.posS > 0], ['REMAIN', !!st.counterLeft]];
  add('legends', 'part', right[0], right[1] + 58, right[2], 34, leg.map(([t, on], i) => glowText(P, L, right[2] / 2 + (i - 1) * 50, 10, t, 5.6, 700, on ? 1 : .1, 'middle', 1.2)).join('') + glowText(P, L, right[2] / 2, 28, st.facts || '', 6, 500, .7, 'middle', .6), { label: true });
  met.forEach(([x, y, w, h], i) => {
    add('needle' + i, 'part', x, y, w, h + 26, vuNeedle(P, w, h), { origin: [w / 2, h + 26], rotate: vuAngle((st.levels || [-8, -9])[i]), clip: [0, 0, w, h] });
    add('vuglass' + i, 'still', x, y, w, h, `<rect width="${w}" height="${h}" fill="#000" opacity=".12"/>`);
  });
  {
    const [sx, sy, sw2, sh] = strip, t = st.title ? `${st.title}  —  ${st.artist || ''}` : 'NO TAPE';
    add('stripText', 'part', sx + 8, sy + 2, sw2 - 16, 14, glowText(P, L, (sw2 - 16) / 2, 10, t, 8, 600, 1, 'middle', .4), { clip: [0, 0, sw2 - 16, 14], label: true });
    const pw = sw2 - 16, pf = r2(pw * (st.prog || 0));
    add('stripSeek', 'part', sx + 8, sy + sh - 5, pw, 3, `<rect width="${pw}" height="1.2" y=".9" fill="${rgba(L, .12)}"/><rect width="${pf}" height="1.2" y=".9" fill="${rgba(L, .9)}"/><circle cx="${pf}" cy="1.5" r="1.5" fill="${rgba(tintW(L, .5), 1)}"/>`);
    add('hitSeek', 'hit', sx, sy + sh - 10, sw2, 12, '', { act: 'seek', seek: { x0: sx + 8, w: pw } });
  }
  BT.forEach(([n, t], i) => {
    const x = bx0 + i * (bw + gap), on = (n === 'play' && st.playing) || (n === 'pause' && !st.playing && st.posS > 0) || (n === 'heart' && st.liked);
    add('key_' + n, 'part', x, btnY, bw, 22, `<rect x="1" y="2" width="${bw - 2}" height="22" rx="2" fill="#000" opacity=".6" filter="url(#${P}b1)"/>
    <linearGradient id="${P}bt${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2024"/><stop offset="1" stop-color="#0a0b0d"/></linearGradient>
    <rect x="0" y="0" width="${bw}" height="20" rx="2" fill="url(#${P}bt${i})"/><rect x=".5" y=".5" width="${bw - 1}" height="19" rx="1.6" fill="none" stroke="#fff" stroke-opacity=".14"/>
    <rect x="1" y="1" width="${bw - 2}" height="7" rx="1.4" fill="#fff" opacity=".06"/>` + glowText(P, L, bw / 2, 13, t, 5.8, 700, on ? 1 : .55, 'middle', 1), { act: 'key:' + n });
  });
  // mode selector: a pointer on a black knob, its legends lit only at the chosen position
  let ml = '';
  MODES.forEach((t, i) => { const a = (mAng(i) - 90) * Math.PI / 180, r = mode[2] / 2 + 12; ml += glowText(P, L, r2(mode[2] / 2 + 34 + r * Math.cos(a)), r2(mode[2] / 2 + 34 + r * Math.sin(a) + 2), t, 4.6, 700, i === mi ? 1 : .22, Math.cos(a) > .3 ? 'start' : Math.cos(a) < -.3 ? 'end' : 'middle', .6); });
  add('modeLegends', 'part', mode[0] - mode[2] / 2 - 34, mode[1] - mode[2] / 2 - 34, mode[2] + 68, mode[2] + 68, ml, { label: true });
  [[mode, mAng(mi)], [vol, -135 + 270 * (st.vol == null ? .6 : st.vol)]].forEach(([[x, y, d], ang], i) => {
    const R = d / 2;
    add('knobSkirt' + i, 'part', x - R, y - R, d, d, knobSkirt(P, m, R), { origin: [R, R], rotate: ang });
    add('knobFace' + i, 'still', x - R, y - R, d, d, knobFace(P, m, R, L));
    add('knobPointer' + i, 'part', x - R, y - R, d, d, knobPointer(P, m, R), { origin: [R, R], rotate: ang, act: i ? 'knob:vol' : 'knob:mode' });
  });
  formButtons(add, P, m, L, [W - E - 152, 14], Object.assign({}, st, { form: 'M' }));
  return { form: 'M', model: 'glass', w: W, h: H, layers, mat: m, light: L, prefix: P, px };
}

/* ================================================================== BAUHAUS: a white radio-cassette, after Braun */
const BAU = { w: 470, h: 250 };
function bauhaus(o) {
  const m = { ink: '#3b3b3a', hi: null, engraved: false, lip: 'rgba(255,255,255,.9)', lipDark: 'rgba(0,0,0,.18)', key: { fill: ['#f1f0ec', '#dcdad4'], icon: '#3b3b3a' }, knob: { skirtC: ['#d9d7d1', '#bdbab3'] } };
  const L = [244, 238, 226], ORANGE = [232, 86, 40], GREEN = [52, 168, 96], st = o.state, px = o.px || 2, P = o.prefix || 'bh', W = BAU.w, H = BAU.h;
  const layers = [], add = (name, kind, x, y, w, h, svg, extra = {}) => layers.push(Object.assign({ name, kind, x, y, w, h, svg }, extra));
  well.n = 0;
  const grille = [102, 142, 74], win = [196, 46, 180, 116], lvl = [196, 172, 112, 14], tm = [318, 170, 58, 18], keysY = 198, disc = [422, 92, 30];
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
  s += `<text x="24" y="30" font-family="${FONT}" font-size="11" font-weight="600" fill="#2e2e2d">retro player</text><text x="104" y="30" font-family="${FONT}" font-size="7" font-weight="400" fill="#7a7872">tc 1  cassette player</text>`;
  s += buttonWells(P, m, [326, 14]);
  // the tape, seen through a window with a narrow grey frame
  s += `<rect x="${win[0] - 3}" y="${win[1] - 3}" width="${win[2] + 6}" height="${win[3] + 6}" rx="6" fill="#bdbbb5"/>` + well(P, m, ...win, 4, '#1e1e1f');
  const k = 1.72, cw = CAS.W * k, ch = CAS.H * k, cx = win[0] + (win[2] - cw) / 2, cy = win[1] + (win[3] - ch) / 2;
  s += addCassette(add, P, L, st, cx, cy, k, null);
  // a small level scale with a moving pointer; elapsed time in a white window
  s += `<rect x="${lvl[0]}" y="${lvl[1]}" width="${lvl[2]}" height="${lvl[3]}" rx="2" fill="#f7f6f2" stroke="#c9c7c1" stroke-width=".6"/>`;
  for (let i = 0; i <= 12; i++) { const x = lvl[0] + 8 + i * (lvl[2] - 16) / 12; s += `<rect x="${r2(x - .3)}" y="${lvl[1] + 3}" width=".6" height="${i % 3 ? 3 : 5}" fill="${i >= 10 ? `rgb(${ORANGE})` : '#3b3b3a'}"/>`; }
  s += `<text x="${lvl[0]}" y="${lvl[1] + 24}" font-family="${FONT}" font-size="6" font-weight="500" fill="#7a7872">level</text>`;
  s += `<rect x="${tm[0]}" y="${tm[1]}" width="${tm[2]}" height="${tm[3]}" rx="2" fill="#f7f6f2" stroke="#c9c7c1" stroke-width=".6"/><text x="${tm[0]}" y="${tm[1] + 26}" font-family="${FONT}" font-size="6" font-weight="500" fill="#7a7872">time</text>`;
  // volume: a flat ribbed disc set into the body
  const [dx, dy, dr] = disc;
  s += `<circle cx="${dx}" cy="${dy}" r="${dr + 3}" fill="#c9c7c1"/><circle cx="${dx}" cy="${dy + .8}" r="${dr + 1}" fill="#000" opacity=".25" filter="url(#${P}b1)"/>`;
  s += `<text x="${dx}" y="${dy + dr + 16}" font-family="${FONT}" font-size="6" font-weight="500" text-anchor="middle" fill="#7a7872">volume</text>`;
  [['shuffle', 150], ['repeat', 196]].forEach(([t, y]) => { s += `<rect x="396" y="${y}" width="52" height="8" rx="4" fill="#c9c7c1"/><rect x="397" y="${y + 1}" width="50" height="6" rx="3" fill="#8f8d87"/><text x="396" y="${y + 20}" font-family="${FONT}" font-size="6" font-weight="500" fill="#7a7872">${t}</text>`; });
  add('base', 'still', 0, 0, W, H, s);
  addCassette.pending();
  add('door', 'still', ...win, `<rect width="${win[2]}" height="${win[3]}" rx="4" fill="#e9eef2" opacity=".06"/>` + glassOver(P, win[2], win[3], 4));
  const lv = Math.max(...(st.levels || [-8, -9])), lx = lvl[0] + 8 + Math.max(0, Math.min(1, (lv + 30) / 33)) * (lvl[2] - 16);
  add('levelPointer', 'part', lx - 1, lvl[1] + 1, 2, lvl[3] - 2, `<rect x=".4" y="0" width="1.2" height="${lvl[3] - 2}" fill="rgb(${ORANGE})"/>`);
  const t = Math.max(0, Math.floor(st.posS || 0));
  add('time', 'part', tm[0], tm[1], tm[2], tm[3], `<text x="${tm[2] / 2}" y="13" font-family="${FONT}" font-size="11" font-weight="500" text-anchor="middle" fill="#2e2e2d">${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</text>`, { act: 'counter', label: true });
  // keys: square, level with the body, one in colour
  const BK = ['rew', 'play', 'pause', 'stop', 'ff', 'heart'];
  BK.forEach((n, i) => {
    const x = win[0] + i * 31, state = (n === 'play' && st.playing) || (n === 'pause' && !st.playing && st.posS > 0) ? 'down' : 'up';
    const icon = n === 'heart' ? (st.liked ? 'heart' : 'heartO') : n;
    add('key_' + n, 'part', x, keysY, 25, 25, flushKey(P, m, 25, 25, icon, state, n === 'play' ? `rgb(${ORANGE})` : null), { act: 'key:' + n });
  });
  add('lampPlay', 'part', 24 + 160, 22, 8, 8, `<circle cx="4" cy="4" r="2.6" fill="${st.playing ? `rgb(${GREEN})` : '#b9b7b1'}"/>${st.playing ? `<circle cx="4" cy="4" r="4" fill="rgba(${GREEN},.35)" filter="url(#${P}b1)"/>` : ''}`);
  const ang = (st.vol == null ? .6 : st.vol) * 300;
  let ribs = `<radialGradient id="${P}dsc" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d8d6d0"/></radialGradient><circle cx="${dr}" cy="${dr}" r="${dr}" fill="url(#${P}dsc)"/>`;
  for (let i = 0; i < 48; i++) ribs += `<line x1="${dr}" y1="1" x2="${dr}" y2="5" stroke="#9b9993" stroke-width=".8" transform="rotate(${i * 7.5} ${dr} ${dr})"/>`;
  ribs += `<circle cx="${dr}" cy="${dr}" r="${dr * .55}" fill="none" stroke="#c9c7c1" stroke-width=".6"/><circle cx="${dr}" cy="${dr - dr * .72}" r="2.4" fill="rgb(${ORANGE})"/>`;
  add('disc', 'part', dx - dr, dy - dr, 2 * dr, 2 * dr, ribs, { origin: [dr, dr], rotate: ang, act: 'knob:vol' });
  [[st.shuffle || 0, 150], [st.repeat || 0, 196]].forEach(([v, y], i) => {
    add('slider' + i, 'part', 397 + v * 16, y - 2, 18, 12, `<rect x="0" y="0" width="18" height="12" rx="3" fill="#f4f3ef" stroke="#a9a7a1" stroke-width=".6"/><rect x="7.5" y="3" width="3" height="6" rx="1" fill="${v ? `rgb(${GREEN})` : '#b9b7b1'}"/>`, { act: i ? 'switch:repeat' : 'switch:shuffle' });
  });
  formButtons(add, P, Object.assign({}, MATS.enamel, { key: m.key }), L, [326, 14], Object.assign({}, st, { form: 'M' }));
  return { form: 'M', model: 'bauhaus', w: W, h: H, layers, mat: m, light: L, prefix: P, px };
}

