// Nav glass (P15). Each pill is treated as a slab of glass with a rounded edge:
//   rim    - the page is bent by real refraction (Snell) and split slightly into colours
//   middle - frosted and evened out, so the labels always read
//   light  - a highlight that follows the angle between the edge and a lamp at the top left
// Only Chromium can run an SVG filter on a backdrop; other browsers keep the CSS frosting
// and still get the light.
const NS = 'http://www.w3.org/2000/svg';

const BEZEL = 20;        // px, width of the rounded edge
const DEPTH = 50;        // px, how thick the glass is: more depth bends further
const INDEX = 1.5;       // refractive index of glass
const FRINGE = 0.07;     // how far red, green and blue drift apart
const CLEAR = [4, 18];   // px from the edge where the clear rim fades into the frosted middle
const LAMP = { x: -0.5, y: -0.866 };

// [slope, intercept] applied to the backdrop: middle, rim.
const TONE = {
  dark: { mid: [0.28, 0.105], rim: [0.48, 0.085] },
  light: { mid: [0.34, 0.65], rim: [0.45, 0.54] },
};

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Sideways travel of a straight-down ray that enters `d` px from the edge.
// The surface is a convex squircle, the profile Apple uses: flat on top, curling at the edge.
const height = (t: number) => (1 - (1 - t) ** 4) ** 0.25;
function travel(d: number) {
  const t = d / BEZEL;
  if (t >= 1) return 0;
  const e = 0.002;
  const a = Math.max(e, Math.min(1 - e, t));
  const slope = ((height(a + e) - height(a - e)) / (2 * e)) * (DEPTH / BEZEL) * 0.32;
  const into = Math.atan(slope);
  const out = Math.asin(Math.sin(into) / INDEX);
  return Math.tan(into - out) * (DEPTH * 0.35 + height(a) * DEPTH * 0.65);
}
const TRAVEL = Array.from({ length: BEZEL * 8 + 1 }, (_, i) => travel(i / 8));
const FURTHEST = Math.max(...TRAVEL);

// Paints one image by visiting every pixel with its distance to the rim and the rim's direction.
type Paint = (d: number, nx: number, ny: number) => [number, number, number, number];
function draw(w: number, h: number, scale: number, paint: Paint) {
  const canvas = document.createElement('canvas');
  const W = (canvas.width = Math.round(w * scale));
  const H = (canvas.height = Math.round(h * scale));
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  const r = Math.min(w, h) / 2;
  for (let py = 0, i = 0; py < H; py++) {
    for (let px = 0; px < W; px++, i += 4) {
      const x = (px + 0.5) / scale, y = (py + 0.5) / scale;
      const dx = x - Math.min(Math.max(x, r), w - r);
      const dy = y - Math.min(Math.max(y, r), h - r);
      const len = Math.hypot(dx, dy) || 1;
      img.data.set(paint(r - len, dx / len, dy / len), i);
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

// Red = sideways shift, green = vertical, 128 = none. Shifts point into the pill.
const bendMap = (w: number, h: number) => draw(w, h, 1, (d, nx, ny) => {
  const m = d >= BEZEL ? 0 : TRAVEL[Math.round(Math.max(0, d) * 8)] / FURTHEST;
  return [128 - nx * m * 127, 128 - ny * m * 127, 128, 255];
});
const rimMask = (w: number, h: number) =>
  draw(w, h, 1, (d) => [255, 255, 255, 255 * (1 - smooth(CLEAR[0], CLEAR[1], d))]);

// A bright hairline where the edge faces the lamp, a weaker one where light leaves on the far
// side, and a soft bloom just inside both.
const light = (w: number, h: number) => draw(w, h, Math.min(3, Math.max(2, devicePixelRatio)), (d, nx, ny) => {
  if (d < 0) return [255, 255, 255, 0];
  const facing = nx * LAMP.x + ny * LAMP.y;
  const lit = facing > 0 ? facing ** 1.7 : 0.62 * (-facing) ** 2.4;
  const line = Math.exp(-(((d - 0.7) / 0.62) ** 2));
  const bloom = Math.exp(-d / 3.4) * 0.26;
  return [255, 255, 255, 255 * Math.min(1, line * (0.07 + 0.93 * lit) + bloom * lit)];
});

function make(tag: string, attrs: Record<string, string | number> = {}, ...children: Element[]) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  el.append(...children);
  return el;
}

const only = (channel: number) =>
  [0, 1, 2].map((row) => [0, 1, 2, 3, 4].map((c) => (c === row && row === channel ? 1 : 0)).join(' ')).join(' ') + ' 0 0 0 1 0';

function lensFilter(id: string) {
  const image = (result: string) => make('feImage', { x: 0, y: 0, preserveAspectRatio: 'none', result });
  const tone = (from: string, result: string) => make('feComponentTransfer', { in: from, result },
    ...['R', 'G', 'B'].map((c) => make(`feFunc${c}`, { type: 'linear' })));
  const bend = image('bend'), mask = image('mask');
  const mid = tone('midColour', 'middle'), rim = tone('rimColour', 'rimTone');
  const split = [0, 1, 2].flatMap((c) => [
    make('feDisplacementMap', {
      in: 'sharp', in2: 'bend', xChannelSelector: 'R', yChannelSelector: 'G',
      scale: FURTHEST * 2 * (1 - c * FRINGE), result: `bent${c}`,
    }),
    make('feColorMatrix', { in: `bent${c}`, type: 'matrix', values: only(c), result: `ch${c}` }),
  ]);
  const filter = make('filter', {
    id, x: 0, y: 0, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB',
  },
    bend, mask,
    make('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 7, result: 'soft' }),
    make('feColorMatrix', { in: 'soft', type: 'saturate', values: 1.7, result: 'midColour' }), mid,
    make('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 0.5, result: 'sharp' }), ...split,
    make('feBlend', { in: 'ch0', in2: 'ch1', mode: 'screen', result: 'rg' }),
    make('feBlend', { in: 'rg', in2: 'ch2', mode: 'screen', result: 'rgb' }),
    make('feGaussianBlur', { in: 'rgb', stdDeviation: 0.45, result: 'rimSoft' }),
    make('feColorMatrix', { in: 'rimSoft', type: 'saturate', values: 1.35, result: 'rimColour' }), rim,
    make('feComposite', { in: 'rimTone', in2: 'mask', operator: 'in', result: 'rim' }),
    make('feMerge', {}, make('feMergeNode', { in: 'middle' }), make('feMergeNode', { in: 'rim' })),
  );
  return { filter, bend, mask, mid, rim };
}

const isChromium = () => {
  const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands;
  return !!brands?.some((b) => b.brand === 'Chromium');
};

export function initGlass() {
  const pills = [...document.querySelectorAll<HTMLElement>('[data-glass]')];
  if (!pills.length) return;
  const root = document.documentElement;
  const bends = isChromium() && !matchMedia('(prefers-reduced-transparency: reduce)').matches;

  const lenses = new Map(bends ? pills.map((pill, i) => [pill, lensFilter(`lens-${i}`)] as const) : []);
  if (bends) {
    const svg = make('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' });
    lenses.forEach((l) => svg.append(l.filter));
    document.body.append(svg);

    const setTone = () => {
      const t = TONE[root.dataset.theme === 'dark' ? 'dark' : 'light'];
      lenses.forEach((l) => ([[l.mid, t.mid], [l.rim, t.rim]] as const).forEach(([el, [slope, intercept]]) => {
        for (const f of el.children) { f.setAttribute('slope', String(slope)); f.setAttribute('intercept', String(intercept)); }
      }));
    };
    setTone();
    new MutationObserver(setTone).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  }

  const sizes = new WeakMap<HTMLElement, string>();
  const fit = (pill: HTMLElement) => {
    const w = pill.offsetWidth, h = pill.offsetHeight;
    const size = `${w}x${h}`;
    if (!w || !h || sizes.get(pill) === size) return;
    sizes.set(pill, size);
    pill.style.setProperty('--glass-light', `url(${light(w, h)})`);
    const lens = lenses.get(pill);
    if (!lens) return;
    for (const el of [lens.filter, lens.bend, lens.mask]) { el.setAttribute('width', String(w)); el.setAttribute('height', String(h)); }
    lens.bend.setAttribute('href', bendMap(w, h));
    lens.mask.setAttribute('href', rimMask(w, h));
    pill.style.setProperty('--lens', `url(#${lens.filter.id})`);
    pill.dataset.lens = '';
  };
  const ro = new ResizeObserver((entries) => entries.forEach((e) => fit(e.target as HTMLElement)));
  pills.forEach((pill) => {
    ro.observe(pill);
    // The glass lights up softly under the pointer.
    pill.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = pill.getBoundingClientRect();
      pill.style.setProperty('--gx', `${e.clientX - r.left}px`);
      pill.style.setProperty('--gy', `${e.clientY - r.top}px`);
    }, { passive: true });
  });
}
