import { isFull } from '../motion/tier';

// The cash rain (P17). Bills burst out of the stack, climb past the top of the screen and flutter
// down. Pass the mouse over one, or tap it, and it flies back to the stack.
// Same drawing rules as the stack: ink outline, cream sticker edge, flat two-tone colour.
export interface RainOptions {
  home: () => { x: number; y: number }; // where the stack stands now, in screen pixels
  onCatch: (value: number, share: number) => void; // share of all bills caught so far, 0 to 1
  onEnd: (caught: number, all: boolean) => void;
}

const INK = '#121213', PAPER = '#F4F0E8';
const GREEN = { base: '#5CC26B', shade: '#3C9A50', line: '#1E6A38', seal: PAPER };
const GOLD = { base: '#FFB640', shade: '#E8930F', line: '#8A4E06', seal: '#FFF1CF' };
const TAU = Math.PI * 2;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

interface Bill {
  value: number; skin: typeof GREEN;
  from: { x: number; y: number }; peak: { x: number; y: number };
  rise: number; delay: number; age: number;
  x: number; y: number; speed: number;
  sway: number; swayRate: number; phase: number;
  spin: number; spinRate: number; roll: number; yaw: number;
  size: number; state: 'rising' | 'falling' | 'caught' | 'gone';
  held: number; hx: number; hy: number;
}
interface Pop { text: string; x: number; y: number; age: number; gold: boolean }

// A few big notes among many small ones, so some are worth chasing.
function deal(count: number) {
  return Array.from({ length: count }, (_, i) => (i % 8 === 3 ? 100 : i % 3 === 1 ? 50 : 10));
}

export function startRain({ home, onCatch, onEnd }: RainOptions) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:var(--z-rain);pointer-events:none';
  document.body.append(canvas);
  const ctx = canvas.getContext('2d')!;
  const font = getComputedStyle(document.querySelector('.display') ?? document.body).fontFamily;
  let w = 0, h = 0;
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  };
  resize();

  const full = isFull();
  const values = deal(full ? 42 : 24);
  const start = home();
  const half = Math.max(36, Math.min(58, w * 0.036 + 22)); // half a bill's length
  const bills: Bill[] = values.map((value, i) => {
    // Even lanes across the screen, shuffled a little, so it rains everywhere.
    const lane = ((i * 0.618034) % 1) * (w - half * 1.6) + half * 0.8;
    return {
      value, skin: value === 100 ? GOLD : GREEN,
      from: { x: start.x + rand(-30, 30), y: start.y + rand(-16, 10) },
      peak: { x: lane, y: rand(-h * 0.5, h * 0.06) },
      rise: rand(0.7, 1.05), delay: i * 0.011, age: 0,
      x: start.x, y: start.y, speed: h * rand(0.17, 0.25),
      sway: half * rand(0.35, 0.9), swayRate: rand(1.5, 2.5), phase: rand(0, TAU),
      spin: rand(0, TAU), spinRate: rand(2, 3.6) * (Math.random() < 0.5 ? -1 : 1), roll: rand(-0.4, 0.4), yaw: rand(-0.5, 0.5),
      size: half * rand(0.92, 1.08), state: 'rising', held: 0, hx: 0, hy: 0,
    };
  });
  const pops: Pop[] = [];
  let caught = 0, sum = 0, done = false, lastTake = -1e9;

  // ---- drawing --------------------------------------------------------------------
  // A bill is a flat sheet turned in 3D and bent along its length. `at` maps the sheet
  // (u along it, v across it, both -1 to 1) to the screen.
  const drawBill = (b: Bill) => {
    const shrink = b.state === 'caught' ? 1 - 0.72 * b.held : 1;
    const L = b.size * shrink, D = L * 0.46;
    const ca = Math.cos(b.spin), sa = Math.sin(b.spin);
    const roll = b.roll + Math.sin(b.age * b.swayRate + b.phase) * 0.32;
    const cr = Math.cos(roll), sr = Math.sin(roll), cy = Math.cos(b.yaw), sy = Math.sin(b.yaw);
    // Keep a sliver of thickness, so a bill seen edge-on is still a bill.
    const flat = Math.abs(ca) < 0.14 ? 0.14 * (ca < 0 ? -1 : 1) : ca;
    const U = [cy * L * cr, cy * L * sr];
    const vx = sy * sa * D, vy = flat * D;
    const V = [vx * cr - vy * sr, vx * sr + vy * cr];
    const bend = L * 0.3 * sa;
    const N = [-sr * -bend, cr * -bend];
    const at = (u: number, v: number): [number, number] => {
      const k = u * u - 0.35;
      return [b.x + U[0] * u + V[0] * v + N[0] * k, b.y + U[1] * u + V[1] * v + N[1] * k];
    };
    const curve = (v: number, u0: number, u1: number) => {
      // Exact quadratic for the bent edge between u0 and u1.
      const [ax, ay] = at(u0, v), [ex, ey] = at(u1, v), [mx, my] = at((u0 + u1) / 2, v);
      ctx.quadraticCurveTo(2 * mx - (ax + ex) / 2, 2 * my - (ay + ey) / 2, ex, ey);
    };
    const sheet = (u0: number, u1: number, v: number) => {
      ctx.beginPath();
      ctx.moveTo(...at(u0, -v)); curve(-v, u0, u1);
      ctx.lineTo(...at(u1, v)); curve(v, u1, u0);
      ctx.closePath();
    };
    const px = b.size / 50 * shrink;
    sheet(-1, 1, 1);
    ctx.strokeStyle = PAPER; ctx.lineWidth = 8.4 * px; ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 4.6 * px; ctx.stroke();
    const { base, shade, line, seal } = b.skin;
    const front = ca > 0;
    ctx.fillStyle = front ? base : shade; ctx.fill();
    sheet(-1, -0.52, 1); ctx.fillStyle = front ? shade : line; ctx.globalAlpha = front ? 1 : 0.45; ctx.fill(); ctx.globalAlpha = 1;
    sheet(-0.86, 0.86, 0.72); ctx.strokeStyle = line; ctx.lineWidth = 1.7 * px; ctx.stroke();

    const [cx, cyy] = at(0, 0);
    ctx.save();
    ctx.transform(U[0] / L, U[1] / L, V[0] / D, V[1] / D, cx, cyy);
    ctx.beginPath(); ctx.arc(0, 0, D * 0.78, 0, TAU);
    ctx.fillStyle = front ? seal : base; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8 * px; ctx.stroke();
    if (Math.abs(ca) > 0.3) {
      ctx.scale(Math.sign(U[0]) || 1, Math.sign(V[1]) || 1); // never upside down or mirrored
      ctx.font = `800 ${D * (front ? (b.value === 100 ? 0.74 : 0.92) : 1)}px ${font}`;
      ctx.fillStyle = front ? line : INK;
      ctx.fillText(front ? String(b.value) : '$', 0, D * 0.05);
    }
    ctx.restore();
  };

  const drawPop = (p: Pop) => {
    const t = p.age / 0.8;
    const s = t < 0.2 ? 0.5 + 3 * t : 1.1 - Math.min(0.1, (t - 0.2) * 0.5);
    ctx.save();
    ctx.globalAlpha = t > 0.7 ? Math.max(0, (1 - t) / 0.3) : 1;
    ctx.translate(Math.min(Math.max(p.x, 40), w - 40), p.y - 34 * (1 - (1 - t) ** 2)); ctx.scale(s, s);
    ctx.font = `800 ${half * 0.52}px ${font}`;
    ctx.strokeStyle = PAPER; ctx.lineWidth = 9; ctx.strokeText(p.text, 0, 0);
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.strokeText(p.text, 0, 0);
    ctx.fillStyle = p.gold ? GOLD.base : '#7BE08A'; ctx.fillText(p.text, 0, 0);
    ctx.restore();
  };

  // ---- catching -------------------------------------------------------------------
  const take = (b: Bill) => {
    b.state = 'caught'; b.held = 0; b.hx = b.x; b.hy = b.y;
    caught += 1; sum += b.value; lastTake = performance.now();
    pops.push({ text: `+$${b.value}`, x: b.x, y: b.y - 10, age: 0, gold: b.value === 100 });
    onCatch(b.value, caught / bills.length);
  };
  const free = (b: Bill) => (b.state === 'falling' || (b.state === 'rising' && b.age > 0.4)) && b.y > -b.size;

  // Everything along the pointer's path, so a fast swipe doesn't jump over bills.
  const grab = (x0: number, y0: number, x1: number, y1: number, pad: number, most = Infinity) => {
    let hits = 0;
    const steps = Math.min(40, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 18) || 1);
    for (let i = 1; i <= steps && hits < most; i++) {
      const x = x0 + ((x1 - x0) * i) / steps, y = y0 + ((y1 - y0) * i) / steps;
      for (const b of bills) {
        if (hits >= most) break;
        if (free(b) && Math.abs(b.x - x) < b.size * 0.95 + pad && Math.abs(b.y - y) < b.size * 0.5 + pad) { take(b); hits += 1; }
      }
    }
    return hits;
  };

  const stop = new AbortController();
  let mouse: { x: number; y: number } | null = null;
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    grab(mouse?.x ?? e.clientX, mouse?.y ?? e.clientY, e.clientX, e.clientY, 4);
    mouse = { x: e.clientX, y: e.clientY };
  }, { signal: stop.signal, passive: true });
  // A finger that lands on a bill catches, and can slide on to others; anywhere else it scrolls as usual.
  let finger: { x: number; y: number } | null = null;
  addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    finger = grab(t.clientX, t.clientY, t.clientX, t.clientY, 14) ? { x: t.clientX, y: t.clientY } : null;
    if (finger && e.cancelable) e.preventDefault();
  }, { signal: stop.signal, passive: false });
  addEventListener('touchmove', (e) => {
    if (!finger) return;
    const t = e.touches[0];
    grab(finger.x, finger.y, t.clientX, t.clientY, 12);
    finger = { x: t.clientX, y: t.clientY };
  }, { signal: stop.signal, passive: true });
  // Going for a bill must never open the link behind it, even on a near miss.
  addEventListener('click', (e) => {
    if (e.detail === 0 || (e.target as Element).closest?.('[data-cash], [data-nav-wrap]')) return; // keyboard, stack, nav
    const near = performance.now() - lastTake < 500
      || bills.some((b) => free(b) && Math.hypot(b.x - e.clientX, b.y - e.clientY) < b.size + 50);
    if (near) { e.preventDefault(); e.stopPropagation(); }
  }, { signal: stop.signal, capture: true });
  addEventListener('resize', resize, { signal: stop.signal });

  // ---- motion ---------------------------------------------------------------------
  const step = (b: Bill, dt: number) => {
    if (b.delay > 0) { b.delay -= dt; return; }
    b.age += dt;
    b.spin += b.spinRate * dt * (b.state === 'rising' ? 3 : 1);
    if (b.state === 'rising') {
      const t = Math.min(1, b.age / b.rise);
      b.x = b.from.x + (b.peak.x - b.from.x) * (1 - (1 - t) ** 1.6);
      b.y = b.from.y + (b.peak.y - b.from.y) * (1 - (1 - t) ** 2);
      if (t === 1) { b.state = 'falling'; b.phase -= b.age * b.swayRate; b.held = 0; }
    } else if (b.state === 'falling') {
      b.held = Math.min(1, b.held + dt * 1.6); // eases from the top of the climb into the fall
      const s = b.age * b.swayRate + b.phase;
      b.x = b.peak.x + Math.sin(s) * b.sway * b.held;
      // Paper slows at the end of each swing and drops through the middle.
      b.y += b.speed * b.held * (0.75 + 0.5 * Math.cos(s) ** 2) * dt;
      if (b.y - b.size > h) b.state = 'gone';
    } else if (b.state === 'caught') {
      b.held = Math.min(1, b.held + dt / 0.5);
      const t = b.held ** 2, to = home(), lift = Math.sin(b.held * Math.PI) * 46;
      b.x = b.hx + (to.x - b.hx) * t;
      b.y = b.hy + (to.y - b.hy) * t - lift;
      if (b.held === 1) b.state = 'gone';
    }
  };

  let raf = 0, last = performance.now();
  const end = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf); stop.abort(); canvas.remove();
    onEnd(sum, caught === bills.length);
  };
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    ctx.clearRect(0, 0, w, h);
    for (const b of bills) { step(b, dt); if (b.delay <= 0 && b.state !== 'gone') drawBill(b); }
    // A resting mouse catches whatever falls on it.
    if (mouse) grab(mouse.x, mouse.y, mouse.x, mouse.y, 0);
    for (const p of pops) { p.age += dt; if (p.age < 0.8) drawPop(p); }
    if (bills.every((b) => b.state === 'gone') && pops.every((p) => p.age >= 0.8)) end();
  };
  raf = requestAnimationFrame(loop);

  return {
    /** Keyboard players: each press of the stack takes the lowest bill in sight. */
    grabLowest() {
      const b = bills.filter((x) => free(x) && x.y < h).sort((p, q) => q.y - p.y)[0];
      if (b) take(b);
    },
  };
}
