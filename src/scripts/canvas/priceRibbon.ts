// PriceRibbon (PLAN §4.3 H2): a live price chart drawn as a 3D ribbon in perspective.
// It enters off-screen on the left, sweeps behind the name and ends at a live head
// on the right: climbing for Bull, falling for Bear, same camera and size for both. Plain Canvas 2D with a hand-rolled projection: no WebGL.

import { readRgb, debounce, type Rgb } from './candleField';

export type RibbonOptions = {
  interactive: boolean; // pointer tilts the camera (full tier)
  lite: boolean;        // fewer points, 30 fps, DPR 1.5
  isStatic: boolean;    // one frame (motion "none")
};

export type Mood = 1 | -1; // bull: climbs; bear: falls
export const moodOf = (): Mood => (document.documentElement.dataset.accent === 'bull' ? 1 : -1);

type P = { x: number; y: number; d: number };

const TICK_MS = 900;
const X0 = -3.7;        // world x of the oldest point (off-screen, near the camera)
const X1 = 2.0;         // world x of the live head
const HALF = 0.15;      // half the ribbon's depth
const YAW = 0.72;       // camera turned so the left end is nearer
const PITCH = 0.4;      // camera looks down onto the floor
const DIST = 4.8;

function gauss(rand: () => number) {
  return (rand() + rand() + rand() - 1.5) / 1.5;
}

export class PriceRibbon {
  private ctx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private count = 0;
  private prices: number[] = [];
  private lo = 0;
  private hi = 1;
  private trend = 0;
  private slide = 0;     // 1 → 0 after a new point, slides the ribbon left
  private seed = 9157;
  private lastTick = 0;
  private last = 0;
  private time = 0;
  private raf = 0;
  private visible = true;
  private paused = false;
  private frameAvg = 0;
  private slowFor = 0;
  // camera
  private yaw = YAW;
  private pitch = PITCH;
  private aim = { x: 0, y: 0 };
  private cy = 1; private sy = 0; private cp = 1; private sp = 0;
  // screen fit
  private s = 1;
  private tx = 0;
  private ty = 0;
  private lean = 1; // side the ribbon's depth goes to: across the line, so both moods show a full band
  private ramp = 0; // bear: tilts the whole scene downhill, without changing its depth
  private amp = 1;
  private base = 2;
  // colours
  private signal: Rgb = [255, 45, 0];
  private fg: Rgb = [243, 241, 236];
  private bg: Rgb = [14, 14, 16];
  private dark = true;
  private dir: Mood = moodOf();
  reveal = 0;   // intro: 0 → 1 draws the ribbon in from the left
  away = 0;     // Bull/Bear flip: 1 = the whole ribbon is pulled off the left edge
  hold = false; // keep the old colour while the ribbon is being pulled out

  constructor(private canvas: HTMLCanvasElement, private opts: RibbonOptions) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas not available');
    this.ctx = ctx;
    this.readColours();
    this.resize();

    new ResizeObserver(debounce(() => { this.resize(); if (!this.raf) this.draw(0); }, 150)).observe(canvas);
    new MutationObserver(() => { this.readColours(); if (!this.raf) this.draw(0); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent'] });

    if (opts.isStatic) { this.reveal = 1; this.draw(0); return; }

    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.sync(); }).observe(canvas);
    document.addEventListener('visibilitychange', () => this.sync());
    this.sync();
  }

  private rand = () => {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  };

  private readColours() {
    if (!this.hold) this.signal = readRgb('--signal');
    this.fg = readRgb('--fg');
    this.bg = readRgb('--bg');
    this.dark = document.documentElement.dataset.theme === 'dark';
  }

  setOptions(next: Partial<RibbonOptions>) {
    const countChanged = next.lite !== undefined && next.lite !== this.opts.lite;
    this.opts = { ...this.opts, ...next };
    if (!this.opts.interactive) this.aim = { x: 0, y: 0 };
    if (countChanged) this.resize();
  }

  /** Pointer in -1..1 across the hero, or null to recentre. */
  setPointer(p: { x: number; y: number } | null) {
    this.aim = this.opts.interactive && p ? p : { x: 0, y: 0 };
  }

  /** True while the ribbon is animating; otherwise changes are drawn at once. */
  get running() { return this.raf !== 0; }

  /** New market, new direction. Swapped while the ribbon is off screen. */
  setMood(dir: Mood) {
    this.dir = dir;
    this.hold = false;
    this.slide = 0;
    this.lastTick = performance.now();
    this.readColours();
    this.build(this.count);
    this.fit();
    if (!this.raf) this.draw(0);
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    this.sync();
  }

  private sync() {
    const run = !this.opts.isStatic && !this.paused && this.visible && !document.hidden;
    if (run && !this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    } else if (!run && this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }

  // ---- data ---------------------------------------------------------------
  private next(prev: number) {
    this.trend += this.dir * 0.09;
    return prev + gauss(this.rand) * 2.6 + (this.trend - prev) * 0.07;
  }

  private build(n: number) {
    this.count = n;
    this.trend = 0;
    this.prices = [0];
    for (let i = 1; i < n + 2; i++) this.prices.push(this.next(this.prices[i - 1]));
    this.fitRange(1);
  }

  private fitRange(k: number) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const p of this.prices) { lo = Math.min(lo, p); hi = Math.max(hi, p); }
    const pad = (hi - lo) * 0.06;
    this.lo += (lo - pad - this.lo) * k;
    this.hi += (hi + pad - this.hi) * k;
  }

  private tick() {
    this.prices.push(this.next(this.prices[this.prices.length - 1]));
    if (this.prices.length > this.count + 2) this.prices.shift();
    this.slide = 1;
  }

  // ---- projection ---------------------------------------------------------
  private setCamera(yaw: number, pitch: number) {
    this.cy = Math.cos(yaw); this.sy = Math.sin(yaw);
    this.cp = Math.cos(pitch); this.sp = Math.sin(pitch);
  }

  private raw(x: number, y: number, z: number): P {
    const x1 = x * this.cy - z * this.sy * this.lean;
    const z1 = x * this.sy + z * this.cy;
    const y1 = y * this.cp + z1 * this.sp + this.ramp * (X1 - x);
    const d = Math.max(0.3, -y * this.sp + z1 * this.cp + DIST);
    return { x: x1 / d, y: y1 / d, d };
  }

  private project(x: number, y: number, z: number): P {
    const r = this.raw(x, y, z);
    return { x: this.tx + this.s * r.x, y: this.ty - this.s * r.y, d: r.d };
  }

  private resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(1, rect.width);
    this.h = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, this.opts.lite ? 1.5 : 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const n = this.opts.lite ? 64 : 110;
    if (n !== this.count) this.build(n);
    this.fit();
  }

  // Place the ribbon on screen: the head on the right, the body crossing off the
  // left edge. Scale and depth are always Bull's, so both moods are the same size.
  private fit() {
    const { w, h } = this;
    const wide = w >= 768;
    const headX = w * (wide ? 0.86 : 0.88);
    const refX = w * 0.02;
    const xr = X0 + 0.24 * (X1 - X0);
    // The camera's downward look already makes the path climb across the screen,
    // so the price height is fixed in world units, not fitted to a target rise.
    this.amp = wide ? 0.62 : 0.55;
    this.ramp = 0;
    this.lean = 1;
    this.setCamera(YAW, PITCH);
    let a = this.raw(X1, 0.92 * this.amp, -HALF);
    let b = this.raw(xr, 0.2 * this.amp, -HALF);
    this.s = (headX - refX) / (a.x - b.x);
    let headY = h * (wide ? 0.26 : 0.3);
    if (this.dir === -1) {
      // Bear: tilt it downhill until it falls as far as Bull climbs, starting no
      // higher than the top of the hero and ending in the gap beside the first name.
      const climb = this.s * (a.y - b.y);
      this.lean = -1;
      headY = h * (wide ? 0.49 : 0.47);
      const fall = Math.min(climb, headY - h * (wide ? 0.1 : 0.16));
      a = this.raw(X1, 0.1 * this.amp, -HALF);
      b = this.raw(xr, 0.8 * this.amp, -HALF);
      this.ramp = ((fall / this.s - (b.y - a.y)) * b.d) / (X1 - xr);
    }
    this.tx = headX - this.s * a.x;
    this.ty = headY + this.s * a.y;
    this.base = Math.max(1.6, Math.min(2.8, w / 560));
  }

  // ---- loop ---------------------------------------------------------------
  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    if (this.opts.lite && now - this.last < 1000 / 30 - 1) return;
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (this.reveal >= 1 && this.away < 0.001 && now - this.lastTick > TICK_MS) { this.lastTick = now; this.tick(); }

    const t0 = performance.now();
    this.draw(dt);
    const cost = performance.now() - t0;
    this.frameAvg = this.frameAvg * 0.9 + cost * 0.1;
    this.slowFor = this.frameAvg > 8 ? this.slowFor + dt : 0;
    if (this.slowFor > 2) { this.opts.isStatic = true; this.reveal = 1; this.sync(); this.draw(0); }
  };

  private rgba(c: Rgb, a: number) {
    return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a.toFixed(3)})`;
  }

  draw(dt: number) {
    const { ctx, w, h } = this;
    if (dt) {
      this.time += dt;
      this.slide = Math.max(0, this.slide - dt * 1.8);
      this.fitRange(1 - Math.exp(-1.5 * dt));
      // Slow sway, plus a small tilt toward the pointer.
      const k = 1 - Math.exp(-3 * dt);
      const swayYaw = YAW + Math.sin(this.time * 0.18) * 0.035 + this.aim.x * 0.07;
      const swayPitch = PITCH + Math.sin(this.time * 0.13) * 0.02 + this.aim.y * 0.05;
      this.yaw += (swayYaw - this.yaw) * k;
      this.pitch += (swayPitch - this.pitch) * k;
    }
    this.setCamera(this.yaw, this.pitch);
    ctx.clearRect(0, 0, w, h);

    const reveal = Math.max(0, Math.min(1, this.reveal));
    if (reveal <= 0) return;

    const amp = this.amp;
    const floorY = -0.3 * amp;
    const span = X1 - X0;
    const n = this.count;
    const slideE = this.slide * this.slide * (3 - 2 * this.slide); // smoothstep

    // Visible points, clipped to the intro reveal (interpolating the last one).
    const pts: { x: number; y: number; v: number }[] = [];
    const len = this.prices.length;
    for (let i = 0; i < len; i++) {
      const u = 1 + (i - (len - 1) + slideE) / (n - 1) - this.away;
      if (u < -0.08) continue;
      // light 3-point smoothing so the ribbon reads as a curve, not a saw
      const pa = this.prices[Math.max(0, i - 1)];
      const pc = this.prices[Math.min(len - 1, i + 1)];
      const v = ((pa + this.prices[i] * 2 + pc) / 4 - this.lo) / (this.hi - this.lo);
      if (u > reveal && reveal < 1) {
        const prev = pts[pts.length - 1];
        if (prev) {
          const pu = (prev.x - X0) / span;
          const t = (reveal - pu) / (u - pu);
          pts.push({ x: X0 + reveal * span, y: prev.y + (v * amp - prev.y) * t, v: prev.v + (v - prev.v) * t });
        }
        break;
      }
      pts.push({ x: X0 + u * span, y: v * amp, v });
    }
    if (pts.length < 2) return;

    const front = pts.map((p) => this.project(p.x, p.y, -HALF));
    const back = pts.map((p) => this.project(p.x, p.y, HALF));
    const floor = pts.map((p) => this.project(p.x, floorY, -HALF));
    const shadow = pts.map((p) => this.project(p.x, floorY, 0.35));
    const fade = Math.max(0, Math.min(1, reveal * 1.6, (1 - this.away) * 1.3));
    const dark = this.dark;

    // 1. Floor grid: depth cue, fades with distance.
    ctx.lineWidth = 1;
    const gridA = (dark ? 0.1 : 0.12) * fade;
    for (let z = -1.6; z <= 1.61; z += 0.4) {
      const a = this.project(X0 - 0.6, floorY, z);
      const b = this.project(X1 + 2.4, floorY, z);
      const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      const edge = 1 - Math.abs(z) / 1.8; // outer lines fainter
      g.addColorStop(0, this.rgba(this.fg, 0));
      g.addColorStop(0.25, this.rgba(this.fg, gridA * edge));
      g.addColorStop(1, this.rgba(this.fg, 0));
      ctx.strokeStyle = g;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (let x = X0 - 0.6; x <= X1 + 2.4; x += 0.5) {
      const a = this.project(x, floorY, -1.6);
      const b = this.project(x, floorY, 1.6);
      const depth = Math.min(1, Math.max(0, (6 - a.d) / 3.5));
      const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      g.addColorStop(0, this.rgba(this.fg, 0));
      g.addColorStop(0.5, this.rgba(this.fg, gridA * depth));
      g.addColorStop(1, this.rgba(this.fg, 0));
      ctx.strokeStyle = g;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    // 2. Shadow of the price line on the floor.
    ctx.strokeStyle = this.rgba(this.fg, (dark ? 0.05 : 0.06) * fade);
    ctx.lineWidth = 3;
    ctx.beginPath();
    shadow.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();

    // 3. Curtain: the area under the line. It fades per column, from the line
    // itself down, and is gone before the floor, so there is no hard bottom edge.
    // Built from nested fills (each reaching a little lower) so there are no seams.
    const layers = 14;
    const reach = 0.85;
    const peak = dark ? 0.26 : 0.18;
    const layerA = 1 - Math.pow(1 - peak, 1 / layers);
    ctx.fillStyle = this.rgba(this.signal, layerA);
    for (let k = 1; k <= layers; k++) {
      const t = (k / layers) * reach;
      ctx.beginPath();
      front.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      for (let i = front.length - 1; i >= 0; i--) {
        ctx.lineTo(front[i].x + (floor[i].x - front[i].x) * t, front[i].y + (floor[i].y - front[i].y) * t);
      }
      ctx.closePath();
      ctx.fill();
    }

    // 4. Drop lines every few points, fading out downward.
    ctx.lineWidth = 1;
    const len2 = this.prices.length;
    for (let i = 0; i < pts.length; i++) {
      const gi = len2 - 1 - (pts.length - 1 - i);
      if (gi % 6 !== 0) continue;
      const a = front[i];
      const b = { x: a.x + (floor[i].x - a.x) * 0.8, y: a.y + (floor[i].y - a.y) * 0.8 };
      const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      g.addColorStop(0, this.rgba(this.signal, dark ? 0.22 : 0.18));
      g.addColorStop(1, this.rgba(this.signal, 0));
      ctx.strokeStyle = g;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    // 5. Ribbon top face, shaded by slope (faces going with the market catch more light).
    for (let i = 0; i < pts.length - 1; i++) {
      const lit = (pts[i + 1].v - pts[i].v) * this.dir >= 0;
      ctx.fillStyle = this.rgba(this.signal, lit ? (dark ? 0.26 : 0.22) : (dark ? 0.1 : 0.09));
      ctx.beginPath();
      ctx.moveTo(front[i].x, front[i].y);
      ctx.lineTo(front[i + 1].x, front[i + 1].y);
      ctx.lineTo(back[i + 1].x, back[i + 1].y);
      ctx.lineTo(back[i].x, back[i].y);
      ctx.closePath();
      ctx.fill();
    }

    // 6. Back edge: a fine line that defines the tape's depth.
    ctx.strokeStyle = this.rgba(this.signal, dark ? 0.55 : 0.5);
    ctx.lineWidth = 1;
    ctx.beginPath();
    back.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();

    // 7. Front edge: soft glow, then the crisp line. Width follows depth.
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const pass of [0, 1]) {
      ctx.strokeStyle = this.rgba(this.signal, pass ? 1 : dark ? 0.16 : 0.12);
      for (let i = 0; i < front.length - 1; i++) {
        const scale = DIST / ((front[i].d + front[i + 1].d) / 2);
        ctx.lineWidth = this.base * scale * (pass ? 1 : 4);
        ctx.beginPath();
        ctx.moveTo(front[i].x, front[i].y);
        ctx.lineTo(front[i + 1].x, front[i + 1].y);
        ctx.stroke();
      }
    }

    // 8. Live head: last-price dashed guide running off the right edge, and a pulsing dot.
    const last = pts[pts.length - 1];
    const head = front[front.length - 1];
    const guideEnd = this.project(X1 + 3, last.y, -HALF);
    ctx.setLineDash([3, 6]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = this.rgba(this.fg, (dark ? 0.32 : 0.4) * fade);
    ctx.beginPath(); ctx.moveTo(head.x, head.y); ctx.lineTo(guideEnd.x, guideEnd.y); ctx.stroke();
    ctx.setLineDash([]);

    const r = Math.max(3.5, this.base * 2);
    const ping = this.opts.isStatic || this.paused ? 0 : (this.time % 2) / 2;
    if (ping > 0) {
      ctx.fillStyle = this.rgba(this.signal, 0.45 * (1 - ping));
      ctx.beginPath(); ctx.arc(head.x, head.y, r * (1 + ping * 2.6), 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = this.rgba(this.bg, 1);
    ctx.beginPath(); ctx.arc(head.x, head.y, r + 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = this.rgba(this.signal, 1);
    ctx.beginPath(); ctx.arc(head.x, head.y, r, 0, Math.PI * 2); ctx.fill();
  }
}
