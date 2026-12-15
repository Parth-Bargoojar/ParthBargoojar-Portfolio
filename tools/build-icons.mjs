// Draws the site's own coin, a "P" whose stem is a candlestick, and writes every icon size.
// Same construction as the Bitcoin and Solana coins in src/scripts/canvas/coin.ts, as SVG.
//   favicon.svg, favicon.ico   the bold version: made for 16-32px, so it drops the fine detail
//   apple-touch-icon.png       the full coin on the site's dark background (iOS adds the corners)
//   icon-192.png, icon-512.png the full coin, transparent
//   icon-maskable.png          the full coin with room around it, for Android's shaped icons
// Run from portfolio/:  node tools/build-icons.mjs [out folder]
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp'; // comes with astro

const OUT = process.argv[2] ?? 'public';
const INK = '#121213', PAPER = '#F4F0E8', NIGHT = '#0E0E10';
const GREEN = {
  rim: '#5FE39B', rimShade: '#2FB86F', glint: '#E9FFF2', face: '#14A85C', faceShade: '#0B8345',
  edge: '#0A7440', edgeLine: '#054526', symbol: PAPER, symbolShade: '#CFC6B6',
};

const FULL = { turn: -0.5, tilt: 0.2, roll: -0.2, sign: 0.2, thick: 0.32, rim: 0.79, ink: 0.07, paper: 0.055, relief: 0.1, scale: 1.04, shift: 0.055, wick: 0.14, detail: true };
const BOLD = { turn: -0.42, tilt: 0.14, roll: -0.12, sign: 0.12, thick: 0.28, rim: 0.88, ink: 0.085, paper: 0, relief: 0, scale: 1.36, shift: 0.055, wick: 0.1, detail: false };

// The P, in coin radii, y down. Its stem carries a wick (length w) above and below.
const K = 0.5523;
const letterP = (w) => [
  ['M', -0.37, -0.47], ['L', -0.28, -0.47], ['L', -0.28, -0.47 - w], ['L', -0.14, -0.47 - w], ['L', -0.14, -0.47], ['L', 0.06, -0.47],
  ['C', 0.06 + 0.35 * K, -0.47, 0.41, -0.12 - 0.35 * K, 0.41, -0.12], ['C', 0.41, -0.12 + 0.35 * K, 0.06 + 0.35 * K, 0.23, 0.06, 0.23],
  ['L', -0.05, 0.23], ['L', -0.05, 0.47], ['L', -0.14, 0.47], ['L', -0.14, 0.47 + w], ['L', -0.28, 0.47 + w], ['L', -0.28, 0.47], ['L', -0.37, 0.47], ['Z'],
  ['M', -0.05, -0.25], ['L', 0.04, -0.25], ['C', 0.04 + 0.13 * K, -0.25, 0.17, -0.12 - 0.13 * K, 0.17, -0.12],
  ['C', 0.17, -0.12 + 0.13 * K, 0.04 + 0.13 * K, 0.01, 0.04, 0.01], ['L', -0.05, 0.01], ['Z'],
];

const num = (v) => String(Math.round(v * 100) / 100);

function coin(o, { size = 64, fill = 1, background } = {}) {
  const c = GREEN;
  const { cos, sin } = Math;
  const raw = (x, y, z) => { // coin space to the screen, as in coin.ts
    const x1 = x * cos(o.turn) + z * sin(o.turn), z1 = -x * sin(o.turn) + z * cos(o.turn);
    const y1 = y * cos(o.tilt) - z1 * sin(o.tilt);
    return [x1 * cos(o.roll) - y1 * sin(o.roll), x1 * sin(o.roll) + y1 * cos(o.roll)];
  };
  const [fx, fy] = raw(0, 0, o.thick / 2), [kx, ky] = raw(0, 0, -o.thick / 2);
  const ring = Array.from({ length: 180 }, (_, i) => i / 90 * Math.PI);
  const box = ring.flatMap((t) => [raw(cos(t), sin(t), o.thick / 2), raw(cos(t), sin(t), -o.thick / 2)]);
  const ext = (i) => [Math.min(...box.map((p) => p[i])), Math.max(...box.map((p) => p[i]))];
  const [x0, x1] = ext(0), [y0, y1] = ext(1);
  const edge = o.ink + o.paper;
  const R = (size * fill) / (Math.max(x1 - x0, y1 - y0) + 2 * edge);
  const at = (x, y, z) => { const [a, b] = raw(x, y, z); return [size / 2 + (a - (x0 + x1) / 2) * R, size / 2 + (b - (y0 + y1) / 2) * R]; };
  const pt = (x, y, z) => at(x, y, z).map(num).join(' ');
  const face = o.thick / 2, back = -face;

  const circle = (r, z, cx = 0, cy = 0) => {
    const k = K * r;
    return `M${pt(cx + r, cy, z)}C${pt(cx + r, cy + k, z)} ${pt(cx + k, cy + r, z)} ${pt(cx, cy + r, z)}`
      + `S${pt(cx - r, cy + k, z)} ${pt(cx - r, cy, z)}S${pt(cx - k, cy - r, z)} ${pt(cx, cy - r, z)}S${pt(cx + r, cy - k, z)} ${pt(cx + r, cy, z)}Z`;
  };
  // Where the outline runs along the thickness, the side wall joins both faces.
  const [ax, ay] = raw(1, 0, 0), [bx, by] = raw(0, 1, 0), [nx, ny] = [fx - kx, fy - ky];
  const t0 = Math.atan2(bx * ny - by * nx, ax * ny - ay * nx);
  const wall = (t) => [cos(t), sin(t)];
  const [w1, w2] = [wall(t0), wall(t0 + Math.PI)];
  const body = `${circle(1, back)}M${pt(...w1, face)}L${pt(...w1, back)}L${pt(...w2, back)}L${pt(...w2, face)}Z${circle(1, face)}`;
  const path = (d, attrs) => `<path d="${d}" ${attrs}/>`;
  const line = (d, colour, w, more = '') => path(d, `fill="none" stroke="${colour}" stroke-width="${num(w * R)}" ${more}`);
  const solid = (d, colour, w) => path(d, `fill="${colour}" stroke="${colour}" stroke-width="${num(w * R)}"`);

  const cs = cos(o.sign), sn = sin(o.sign);
  const letter = (h) => letterP(o.wick).map(([cmd, ...v]) => {
    const pts = [];
    for (let i = 0; i < v.length; i += 2) {
      const x = v[i] * o.scale + o.shift, y = v[i + 1] * o.scale;
      pts.push(pt(x * cs - y * sn, x * sn + y * cs, face + h));
    }
    return cmd + pts.join(' ');
  }).join('');

  const out = [];
  if (background) out.push(`<rect width="${size}" height="${size}" fill="${background}"/>`);
  if (o.paper) out.push(solid(body, PAPER, 2 * edge));
  out.push(solid(body, INK, 2 * o.ink), path(body, `fill="${c.edge}"`));
  if (o.detail) {
    const ridges = Array.from({ length: 36 }, (_, i) => (i / 36) * Math.PI * 2)
      .map((t) => `M${pt(cos(t), sin(t), face)}L${pt(cos(t), sin(t), back)}`).join('');
    out.push(`<g clip-path="url(#w)">${line(ridges, c.edgeLine, 0.04)}</g>`);
  }
  const crescent = (r, shift, colour, id) =>
    `<g clip-path="url(#${id})">${path(`M-9 -9H${size + 9}V${size + 9}H-9Z${circle(r, face, shift, -shift * 0.55)}`, `fill="${colour}" fill-rule="evenodd"`)}</g>`;
  out.push(path(circle(1, face), `fill="${c.rim}"`));
  out.push(crescent(1, 0.14, c.rimShade, 'o'));
  if (o.detail) out.push(line(circle(1, face), INK, o.ink * 0.62));
  out.push(path(circle(o.rim, face), `fill="${c.face}"`));
  if (o.detail) out.push(crescent(o.rim, 0.25, c.faceShade, 'i'), line(circle(o.rim, face), INK, o.ink * 0.5));

  const steps = o.relief ? 5 : 0;
  const levels = Array.from({ length: steps + 1 }, (_, i) => (o.relief * i) / (steps || 1));
  const rule = 'fill-rule="evenodd"';
  const inkW = num(o.ink * (o.detail ? 1.15 : 1.5) * R);
  levels.forEach((h) => out.push(path(letter(h), `fill="${INK}" stroke="${INK}" stroke-width="${inkW}" ${rule}`)));
  levels.slice(0, -1).forEach((h) => out.push(path(letter(h), `fill="${c.symbolShade}" ${rule}`)));
  out.push(path(letter(o.relief), `fill="${c.symbol}" ${rule}`));

  const arc = (r, a, b) => Array.from({ length: 13 }, (_, i) => a + ((b - a) * i) / 12).map((t, i) => (i ? 'L' : 'M') + pt(r * cos(t), r * sin(t), face)).join('');
  if (o.detail) {
    const stripe = (x, w) => `M${pt(x + 0.45, -1.1, face)}L${pt(x + 0.45 + w, -1.1, face)}L${pt(x - 0.45 + w, 1.1, face)}L${pt(x - 0.45, 1.1, face)}Z`;
    out.push(`<g clip-path="url(#g)">${path(stripe(-1.02, 0.24) + stripe(-0.66, 0.09), 'fill="#FFFAEB" fill-opacity=".3"')}</g>`);
    out.push(line(arc(0.895, -1.05, -0.5), c.glint, 0.055, 'stroke-linecap="round"'));
  }
  const clip = (id, d) => `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
  const defs = clip('o', circle(1, face)) + (o.detail ? clip('i', circle(o.rim, face)) + clip('g', circle(0.965, face)) + clip('w', body) : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><defs>${defs}</defs><g stroke-linejoin="round">${out.join('')}</g></svg>`;
}

// An .ico holding ready-made PNGs, which every browser since IE11 reads.
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2); head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, png }, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(size, e); head.writeUInt8(size, e + 1);
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(png.length, e + 8); head.writeUInt32LE(offset, e + 12);
    offset += png.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.png)]);
}

const png = (svg, size) => sharp(Buffer.from(svg), { density: (72 * size) / 64 * 2 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();
const bold = coin(BOLD), full = coin(FULL, { fill: 0.98 });
const files = {
  'favicon.svg': bold,
  'favicon.ico': ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, png: await png(bold, size) })))),
  'apple-touch-icon.png': await png(coin(FULL, { fill: 0.8, background: NIGHT }), 180),
  'icon-192.png': await png(full, 192),
  'icon-512.png': await png(full, 512),
  'icon-maskable.png': await png(coin(FULL, { fill: 0.68, background: NIGHT }), 512),
};
for (const [name, data] of Object.entries(files)) {
  writeFileSync(join(OUT, name), data);
  console.log(name.padEnd(22), `${(Buffer.byteLength(data) / 1024).toFixed(1)} KB`);
}
