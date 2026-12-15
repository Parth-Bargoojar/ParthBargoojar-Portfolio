// Cartoon Bitcoin and Solana coins (PLAN §4.4 P12): drawn in the portrait's style (ink outline, cream
// sticker edge, flat two-tone shading, shadow on the left) and turned in real 3D.
// Plain Canvas 2D; one loop drives every coin and only the ones on screen are drawn.
import { play } from '../lib/sound';
import { getTier } from '../motion/tier';

const INK = '#121213';
const PAPER = '#F4F0E8';

type Look = {
  rim: string; rimShade: string; glint: string;
  face: string; faceShade: string;
  edge: string; edgeLine: string;
  symbol: string; symbolShade: string;
  roll: number;   // leans a little, like a tossed coin
  turn: number;   // the symbol's own angle on the face
  trace: (c: CanvasRenderingContext2D) => void;
};

const LOOKS: Record<string, Look> = {
  btc: {
    rim: '#FFB640', rimShade: '#E88A14', glint: '#FFF3D6',
    face: '#F7931A', faceShade: '#D5700C',
    edge: '#C8640A', edgeLine: '#8B4206',
    symbol: PAPER, symbolShade: '#CFC6B6',
    roll: -0.2, turn: 0.24, trace: traceBitcoin,
  },
  sol: {
    rim: '#B98CFF', rimShade: '#9A5FF2', glint: '#F3EAFF',
    face: '#8A3FF0', faceShade: '#6A25C9',
    edge: '#5D22B0', edgeLine: '#3A1178',
    symbol: '#2BF5A3', symbolShade: '#12B877',
    roll: 0.2, turn: -0.12, trace: traceSolana,
  },
};

const SPEED = 1.5;      // rad/s at rest
const THICK = 0.32;     // coin thickness, in radii
const TILT = 0.2;       // seen slightly from above
const REST = -0.5;      // angle shown when nothing moves
const RELIEF = 0.1;     // how far the symbol stands out

type V = { x: number; y: number; z: number };

class Coin {
  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  private r = 0;
  private cx = 0;
  private cy = 0;
  private dpr = 1;
  private turn: number;
  private time: number;
  private boost = 0;    // extra spin from clicks, hover and scrolling
  private hop = 0;      // height above rest, in radii
  private vy = 0;
  private grow = 0;
  private look: Look;
  visible = false;

  constructor(private el: HTMLElement, i: number, still: boolean) {
    this.canvas = el.querySelector('canvas')!;
    this.ctx = this.canvas.getContext('2d')!;
    this.turn = REST + i * 0.9;
    this.time = i * 1.7;
    this.look = LOOKS[el.dataset.coin!];
    if (still) { this.grow = 1; this.turn = REST; }
    this.resize();
  }

  resize() {
    const size = this.el.clientWidth;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.r = size * 0.42;
    this.cx = w / 2;
    this.cy = h - (w - size) / 2 - size / 2; // the extra room is above, for the hop
  }

  flip() { this.boost = 15; if (this.hop < 0.3) this.vy = 4.6; }
  push(v: number) { this.boost = Math.min(Math.max(this.boost, 5), this.boost + v); }

  /** Advance; returns false once there is nothing left to animate. */
  step(dt: number, ambient: boolean) {
    if (this.grow < 1) {
      if (this.grow === 0) this.boost = 11;
      this.grow = Math.min(1, this.grow + dt / 0.7);
    }
    this.boost *= Math.exp(-1.7 * dt);
    if (this.boost < 0.05) this.boost = 0;
    if (this.vy || this.hop) {
      this.vy -= 13 * dt;
      this.hop += this.vy * dt;
      if (this.hop <= 0) { this.hop = 0; this.vy = this.vy < -1.6 ? -this.vy * 0.36 : 0; }
    }
    if (ambient) {
      this.time += dt;
      // Lingers a little on each face, so the symbol gets read.
      this.turn += (SPEED * (1 - 0.45 * Math.cos(2 * this.turn)) + this.boost) * dt;
      return true;
    }
    this.turn += this.boost * dt;
    if (this.boost > 1 || this.hop || this.vy || this.grow < 1) return true;
    const face = Math.round((this.turn - REST) / Math.PI) * Math.PI + REST;
    this.turn += (face - this.turn) * (1 - Math.exp(-6 * dt));
    return this.boost > 0 || Math.abs(face - this.turn) > 0.004;
  }

  draw() {
    const { ctx, dpr, look } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);
    if (this.grow <= 0) return;
    const g = this.grow - 1;
    const pop = 1 + 2.4 * g * g * g + 1.4 * g * g; // easeOutBack
    const R = this.r * Math.max(0, pop);
    if (R < 1) return;
    const ox = this.cx;
    const oy = this.cy - this.hop * R + Math.sin(this.time * 1.3) * R * 0.05;

    // Coin axes on screen: turn about the vertical, tilt toward the viewer, then roll.
    const ct = Math.cos(this.turn), st = Math.sin(this.turn);
    const cl = Math.cos(TILT), sl = Math.sin(TILT);
    const cr = Math.cos(look.roll), sr = Math.sin(look.roll);
    const view = (x: number, y: number, z: number): V => {
      const y1 = y * cl - z * sl;
      return { x: (x * cr - y1 * sr) * R, y: (x * sr + y1 * cr) * R, z: y * sl + z * cl };
    };
    const front = ct >= 0 ? 1 : -1; // whichever side faces us shows the symbol the right way round
    const a = view(ct * front, 0, -st * front);
    const b = view(0, 1, 0);
    const n = view(st * front, 0, ct * front);
    const f = { x: ox + n.x * THICK / 2, y: oy + n.y * THICK / 2 };
    const k = { x: ox - n.x * THICK / 2, y: oy - n.y * THICK / 2 };
    const open = Math.min(1, Math.abs(ct) * 1.8); // 0 edge-on: details flatten instead of piling up
    const lit = n.x / R; // -1..1, how far the face looks toward the light on the right

    const disc = (c: { x: number; y: number }, r: number) => {
      ctx.save();
      ctx.transform(a.x, a.y, b.x, b.y, c.x, c.y);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.restore();
    };
    // The side wall joins both faces where their outline runs along the thickness.
    const cross = (p: { x: number; y: number }, q: { x: number; y: number }) => p.x * q.y - p.y * q.x;
    const t0 = Math.atan2(cross(b, n), cross(a, n));
    const tx = a.x * Math.cos(t0) + b.x * Math.sin(t0);
    const ty = a.y * Math.cos(t0) + b.y * Math.sin(t0);
    const body = (paint: () => void) => {
      disc(k, 1); paint();
      ctx.beginPath();
      ctx.moveTo(f.x + tx, f.y + ty); ctx.lineTo(k.x + tx, k.y + ty);
      ctx.lineTo(k.x - tx, k.y - ty); ctx.lineTo(f.x - tx, f.y - ty);
      ctx.closePath(); paint();
      disc(f, 1); paint();
    };

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const ink = Math.max(1.6, R * 0.07);
    const paper = Math.max(1.5, R * 0.055);
    const outline = (colour: string, w: number) => {
      ctx.fillStyle = ctx.strokeStyle = colour;
      ctx.lineWidth = w;
      body(() => { ctx.fill(); ctx.stroke(); });
    };
    outline(PAPER, 2 * (ink + paper));
    outline(INK, 2 * ink);

    // Side wall with its milled ridges.
    ctx.fillStyle = look.edge;
    body(() => ctx.fill());
    ctx.strokeStyle = look.edgeLine;
    ctx.lineWidth = Math.max(1, R * 0.04);
    for (let i = 0; i < 36; i++) {
      const p = (i / 36) * Math.PI * 2;
      const c = Math.cos(p), s = Math.sin(p);
      if (a.z * c + b.z * s < 0.04) continue; // far side
      const x = a.x * c + b.x * s, y = a.y * c + b.y * s;
      ctx.beginPath(); ctx.moveTo(f.x + x, f.y + y); ctx.lineTo(k.x + x, k.y + y); ctx.stroke();
    }

    // Face: raised rim, then the sunken disc. Shadows are flat crescents on the left.
    const crescent = (r: number, shift: number, colour: string) => {
      ctx.save();
      disc(f, r); ctx.clip();
      ctx.save();
      ctx.transform(a.x, a.y, b.x, b.y, f.x, f.y);
      ctx.beginPath();
      ctx.rect(-2, -2, 4, 4);
      ctx.arc(shift, -shift * 0.55, r, 0, Math.PI * 2);
      ctx.restore();
      ctx.fillStyle = colour;
      ctx.fill('evenodd');
      ctx.restore();
    };
    disc(f, 1); ctx.fillStyle = look.rim; ctx.fill();
    crescent(1, 0.1 - lit * 0.08, look.rimShade);
    ctx.strokeStyle = INK; ctx.lineWidth = ink * 0.62 * Math.max(0.45, open);
    disc(f, 1); ctx.stroke();
    disc(f, 0.79); ctx.fillStyle = look.face; ctx.fill();
    crescent(0.79, 0.17 - lit * 0.12, look.faceShade);
    ctx.lineWidth = ink * 0.5 * open;
    disc(f, 0.79); ctx.stroke();
    if (Math.abs(ct) < 0.05) return;

    // The symbol stands out from the face.
    const symbol = (h: number) => {
      ctx.save();
      ctx.transform(a.x, a.y, b.x, b.y, f.x + n.x * h, f.y + n.y * h);
      ctx.rotate(look.turn);
      look.trace(ctx);
      ctx.restore();
    };
    const steps = 5;
    const relief = RELIEF * open * open;
    ctx.fillStyle = ctx.strokeStyle = INK;
    ctx.lineWidth = ink * 1.15 * open;
    for (let i = 0; i <= steps; i++) { symbol((relief * i) / steps); ctx.fill('evenodd'); ctx.stroke(); }
    ctx.fillStyle = look.symbolShade;
    for (let i = 0; i < steps; i++) { symbol((relief * i) / steps); ctx.fill('evenodd'); }
    symbol(relief); ctx.fillStyle = look.symbol; ctx.fill('evenodd');

    // Gloss: two stripes that slide across as the coin turns, and a fixed glint on the rim.
    ctx.save();
    disc(f, 0.965); ctx.clip();
    ctx.transform(a.x, a.y, b.x, b.y, f.x, f.y);
    ctx.fillStyle = 'rgba(255, 250, 235, .3)';
    const at = lit * 2.4;
    for (const [x, w] of [[at, 0.24], [at + 0.36, 0.09]]) {
      ctx.beginPath();
      ctx.moveTo(x + 0.45, -1.1); ctx.lineTo(x + 0.45 + w, -1.1);
      ctx.lineTo(x - 0.45 + w, 1.1); ctx.lineTo(x - 0.45, 1.1);
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.transform(a.x, a.y, b.x, b.y, f.x, f.y);
    ctx.beginPath(); ctx.arc(0, 0, 0.895, -1.05, -0.5); ctx.restore();
    ctx.strokeStyle = look.glint; ctx.lineWidth = Math.max(1, R * 0.055 * Math.max(0.35, Math.abs(ct))); ctx.stroke();
  }
}

// Own chunky drawing of the ₿ sign, in coin radii (y down).
function traceBitcoin(c: CanvasRenderingContext2D) {
  c.beginPath();
  c.moveTo(-0.38, -0.4); c.lineTo(-0.15, -0.4); c.lineTo(-0.15, -0.56); c.lineTo(-0.02, -0.56);
  c.lineTo(-0.02, -0.4); c.lineTo(0.07, -0.4); c.lineTo(0.07, -0.56); c.lineTo(0.2, -0.56); c.lineTo(0.2, -0.375);
  c.bezierCurveTo(0.31, -0.34, 0.37, -0.27, 0.37, -0.18);
  c.bezierCurveTo(0.37, -0.09, 0.32, -0.03, 0.24, 0);
  c.bezierCurveTo(0.35, 0.03, 0.42, 0.1, 0.42, 0.21);
  c.bezierCurveTo(0.42, 0.31, 0.33, 0.38, 0.2, 0.405);
  c.lineTo(0.2, 0.57); c.lineTo(0.07, 0.57); c.lineTo(0.07, 0.42); c.lineTo(-0.02, 0.42);
  c.lineTo(-0.02, 0.57); c.lineTo(-0.15, 0.57); c.lineTo(-0.15, 0.42); c.lineTo(-0.38, 0.42);
  c.lineTo(-0.38, 0.26); c.lineTo(-0.27, 0.26); c.lineTo(-0.27, -0.24); c.lineTo(-0.38, -0.24);
  c.closePath();
  c.moveTo(-0.07, -0.24); c.lineTo(0.05, -0.24);
  c.bezierCurveTo(0.13, -0.24, 0.16, -0.21, 0.16, -0.16);
  c.bezierCurveTo(0.16, -0.105, 0.13, -0.08, 0.05, -0.08); c.lineTo(-0.07, -0.08); c.closePath();
  c.moveTo(-0.07, 0.08); c.lineTo(0.08, 0.08);
  c.bezierCurveTo(0.17, 0.08, 0.2, 0.115, 0.2, 0.17);
  c.bezierCurveTo(0.2, 0.23, 0.17, 0.26, 0.08, 0.26); c.lineTo(-0.07, 0.26); c.closePath();
}

// Own chunky drawing of Solana's three bars: outer two lean one way, the middle the other.
function traceSolana(c: CanvasRenderingContext2D) {
  c.beginPath();
  for (const [y, lean] of [[-0.34, 1], [0, -1], [0.34, 1]]) {
    const w = 0.43, h = 0.1, k = 0.1 * lean;
    c.moveTo(-w + k, y - h); c.lineTo(w + k, y - h);
    c.lineTo(w - k, y + h); c.lineTo(-w - k, y + h);
    c.closePath();
  }
}

export function initCoins() {
  const els = [...document.querySelectorAll<HTMLElement>('[data-coin]')];
  if (!els.length) return;
  const still = getTier() === 'none';
  const coins = new Map(els.map((el, i) => [el, new Coin(el, i, still)]));
  const each = (fn: (c: Coin) => void) => coins.forEach(fn);

  // Elements only change size with the window; redraw so a resized canvas is never blank.
  const ro = new ResizeObserver((list) => list.forEach((e) => {
    const c = coins.get(e.target as HTMLElement)!;
    c.resize(); c.draw();
  }));
  els.forEach((el) => ro.observe(el));
  if (still) { each((c) => c.draw()); return; }

  let raf = 0;
  let last = 0;
  // The hero's Pause button stops every ambient loop, these included.
  let ambient = !document.querySelector('[data-hero].is-paused');

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (getTier() === 'lite' && now - last < 1000 / 30 - 1) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    let busy = false;
    each((c) => { if (c.visible) { busy = c.step(dt, ambient) || busy; c.draw(); } });
    if (!busy) { cancelAnimationFrame(raf); raf = 0; }
  };
  const wake = () => {
    const any = [...coins.values()].some((c) => c.visible);
    if (any && !document.hidden && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
    else if ((!any || document.hidden) && raf) { cancelAnimationFrame(raf); raf = 0; }
  };

  const io = new IntersectionObserver((list) => {
    list.forEach((e) => { coins.get(e.target as HTMLElement)!.visible = e.isIntersecting; });
    wake();
  });
  els.forEach((el) => {
    io.observe(el);
    const coin = coins.get(el)!;
    el.addEventListener('click', () => { coin.flip(); wake(); play('coin'); });
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { coin.push(5); wake(); } });
  });
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('ambientpause', (e) => { ambient = !(e as CustomEvent<boolean>).detail; wake(); });

  // Scrolling gives them a push.
  let y = window.scrollY;
  window.addEventListener('scroll', () => {
    const d = Math.abs(window.scrollY - y);
    y = window.scrollY;
    if (ambient) each((c) => { if (c.visible) c.push(d * 0.012); });
  }, { passive: true });
}
