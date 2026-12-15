// CandleField (PLAN §4.4 P2, §4.3 H3): a live candlestick chart drawn on Canvas 2D.
// Site A's pointer-reactive grass, re-imagined as a market that leans toward the cursor.

type Candle = { o: number; c: number; h: number; l: number; tc: number; prox: number };
export type Rgb = [number, number, number];

export type CandleOptions = {
  interactive: boolean; // pointer proximity (full tier)
  lite: boolean;        // N/2, 30 fps, DPR 1.5
  isStatic: boolean;    // one frame (motion "none" or 404)
};

const TICK_MS = 900;
const TICKS_PER_CANDLE = 4;
const RADIUS = 160;

export function readRgb(name: string): Rgb {
  const probe = document.createElement('span');
  probe.style.color = `var(${name})`;
  probe.style.display = 'none';
  document.body.appendChild(probe);
  const m = getComputedStyle(probe).color.match(/[\d.]+/g) ?? ['0', '0', '0'];
  probe.remove();
  return [Number(m[0]), Number(m[1]), Number(m[2])];
}

function gauss(rand: () => number) {
  return (rand() + rand() + rand() - 1.5) / 1.5;
}

export class CandleField {
  private ctx: CanvasRenderingContext2D;
  private candles: Candle[] = [];
  private count = 0;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private lo = 0;
  private hi = 1;
  private shift = 0; // 0..1, slides the chart left when a new candle is added
  private ticks = 0;
  private lastTick = 0;
  private last = 0;
  private frameAvg = 0;
  private slowFor = 0;
  private raf = 0;
  private visible = true;
  private paused = false;
  private fg: Rgb = [14, 14, 16];
  private signal: Rgb = [255, 45, 0];
  private dark = false;
  private pointer: { x: number; y: number } | null = null;
  private seed = 20261214;
  private trend = 100;
  private dir = document.documentElement.dataset.accent === 'bull' ? 1 : -1;
  grow = 0; // H3 intro: 0 → 1

  constructor(private canvas: HTMLCanvasElement, private opts: CandleOptions) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas not available');
    this.ctx = ctx;
    this.readColours();
    this.resize();

    new ResizeObserver(debounce(() => { this.resize(); if (!this.running()) this.draw(0); }, 150)).observe(canvas);
    new MutationObserver(() => { this.readColours(); if (!this.running()) this.draw(0); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent'] });

    if (opts.isStatic) { this.grow = 1; this.draw(0); return; }

    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.sync(); }).observe(canvas);
    document.addEventListener('visibilitychange', () => this.sync());
    this.sync();
  }

  private rand = () => {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  };

  private readColours() {
    this.fg = readRgb('--fg');
    this.signal = readRgb('--signal');
    this.dark = document.documentElement.dataset.theme === 'dark';
  }

  setOptions(next: Partial<CandleOptions>) {
    const countChanged = next.lite !== undefined && next.lite !== this.opts.lite;
    this.opts = { ...this.opts, ...next };
    if (!this.opts.interactive) this.pointer = null;
    if (countChanged) this.resize();
  }

  setPointer(p: { x: number; y: number } | null) {
    this.pointer = this.opts.interactive ? p : null;
  }

  /** Bull/Bear flip: rebuild the candles with the trend going the other way. */
  setMood(dir: 1 | -1) {
    this.dir = dir;
    this.shift = 0;
    this.build(this.count);
    if (!this.raf) this.draw(0);
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    this.sync();
  }

  private running() {
    return this.raf !== 0;
  }

  private sync() {
    const shouldRun = !this.opts.isStatic && !this.paused && this.visible && !document.hidden;
    if (shouldRun && !this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    } else if (!shouldRun && this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }

  private resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(1, rect.width);
    this.h = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, this.opts.lite ? 1.5 : 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    let n = Math.min(96, Math.max(24, Math.floor(this.w / 22)));
    if (this.opts.lite) n = Math.max(12, Math.round(n / 2));
    if (n !== this.count) this.build(n);
  }

  private build(n: number) {
    this.count = n;
    this.candles = [];
    let price = 100;
    this.trend = 100;
    for (let i = 0; i < n + 1; i++) this.candles.push(this.makeCandle((price = this.candles[i - 1]?.c ?? price)));
    this.fitRange(1);
  }

  private makeCandle(open: number): Candle {
    const vol = 2.2;
    this.trend += this.dir * 0.14; // gentle trend, up or down; closes are pulled back toward it
    const c = open + gauss(this.rand) * vol + (this.trend - open) * 0.22;
    const top = Math.max(open, c);
    const bot = Math.min(open, c);
    return { o: open, c, tc: c, h: top + this.rand() * vol * 0.8, l: bot - this.rand() * vol * 0.8, prox: 0 };
  }

  private fitRange(k: number) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const c of this.candles) { lo = Math.min(lo, c.l); hi = Math.max(hi, c.h); }
    const pad = (hi - lo) * 0.08;
    this.lo += (lo - pad - this.lo) * k;
    this.hi += (hi + pad - this.hi) * k;
  }

  private tick() {
    // Every 900 ms the live candle's close random-walks; every 4 ticks a new candle opens.
    const live = this.candles[this.candles.length - 1];
    this.ticks++;
    if (this.ticks % TICKS_PER_CANDLE === 0) {
      live.c = live.tc;
      this.candles.push(this.makeCandle(live.c));
      const fresh = this.candles[this.candles.length - 1];
      fresh.c = fresh.o;
      this.shift = 1;
      if (this.candles.length > this.count + 2) this.candles.shift();
    } else {
      live.tc = live.tc + gauss(this.rand) * 1.2 + (this.trend - live.tc) * 0.1;
      live.h = Math.max(live.h, live.tc);
      live.l = Math.min(live.l, live.tc);
    }
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, (now - this.last) / 1000);
    if (this.opts.lite && now - this.last < 1000 / 30 - 1) return; // 30 fps cap
    this.last = now;

    if (now - this.lastTick > TICK_MS) { this.lastTick = now; this.tick(); }

    const t0 = performance.now();
    this.draw(dt);
    const cost = performance.now() - t0;

    // Auto-downgrade to a static frame on very slow devices (drawing alone > 8 ms for 2 s).
    this.frameAvg = this.frameAvg * 0.9 + cost * 0.1;
    this.slowFor = this.frameAvg > 8 ? this.slowFor + dt : 0;
    if (this.slowFor > 2) { this.opts.isStatic = true; this.grow = 1; this.sync(); this.draw(0); }
  };

  draw(dt: number) {
    const { ctx, w, h } = this;
    const k = dt ? 1 - Math.exp(-4 * dt) : 1;
    const kp = dt ? 1 - Math.exp(-10 * dt) : 1;
    this.fitRange(dt ? 1 - Math.exp(-2 * dt) : 1);
    if (dt) this.shift = Math.max(0, this.shift - dt * 2.2);

    ctx.clearRect(0, 0, w, h);
    const n = this.count;
    const step = w / n;
    const body = Math.max(3, Math.min(10, step * 0.46));
    const padY = h * 0.1;
    const y = (p: number) => padY + (1 - (p - this.lo) / (this.hi - this.lo)) * (h - padY * 2);
    const mid = h / 2;
    const baseAlpha = this.dark ? 0.34 : 0.26;
    const list = this.candles.slice(-(n + 1));
    const offset = this.shift * step;

    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (dt) c.c += (c.tc - c.c) * k;
      const cx = (i - (list.length - n) + 0.5) * step + offset;
      if (cx < -step || cx > w + step) continue;

      // Intro grow: per-candle delay i/n × .4 of the timeline.
      const g = Math.min(1, Math.max(0, (this.grow * 1.4 - (i / list.length) * 0.4)));
      const ease = 1 - Math.pow(1 - g, 3);
      if (ease <= 0) continue;

      // Pointer proximity: height × (1 + .35 × (1 − d/R)²), colour → signal.
      let target = 0;
      if (this.pointer) {
        const ycen = y((c.o + c.c) / 2);
        const d = Math.hypot(this.pointer.x - cx, (this.pointer.y - ycen) * 0.6);
        if (d < RADIUS) target = Math.pow(1 - d / RADIUS, 2);
      }
      c.prox += (target - c.prox) * kp;
      const grow = 1 + 0.35 * c.prox;

      const centre = y((c.h + c.l) / 2);
      const scaleY = (v: number) => mid + (centre - mid) * ease + (y(v) - centre) * ease * grow;
      const yH = scaleY(c.h);
      const yL = scaleY(c.l);
      const yO = scaleY(c.o);
      const yC = scaleY(c.c);

      const age = 0.45 + 0.55 * (i / list.length);
      const a = (baseAlpha + (1 - baseAlpha) * c.prox) * age;
      const r = this.fg[0] + (this.signal[0] - this.fg[0]) * c.prox;
      const gg = this.fg[1] + (this.signal[1] - this.fg[1]) * c.prox;
      const b = this.fg[2] + (this.signal[2] - this.fg[2]) * c.prox;
      const colour = `rgba(${r | 0}, ${gg | 0}, ${b | 0}, ${a.toFixed(3)})`;

      ctx.strokeStyle = colour;
      ctx.fillStyle = colour;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(cx) + 0.5, yH);
      ctx.lineTo(Math.round(cx) + 0.5, yL);
      ctx.stroke();

      const top = Math.min(yO, yC);
      const height = Math.max(2, Math.abs(yC - yO));
      const x0 = Math.round(cx - body / 2);
      if (c.c >= c.o) {
        ctx.fillRect(x0, top, body, height);          // up: solid
      } else {
        ctx.fillStyle = this.dark ? 'rgb(14,14,16)' : 'rgb(243,241,236)';
        ctx.fillRect(x0, top, body, height);          // down: hollow
        ctx.strokeRect(x0 + 0.5, top + 0.5, body - 1, Math.max(1, height - 1));
      }
    }
  }
}

export function debounce(fn: () => void, ms: number) {
  let t = 0;
  return () => { window.clearTimeout(t); t = window.setTimeout(fn, ms); };
}
