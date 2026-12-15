import { gsap, SplitText } from './gsap';
import { getTier, isFull, type Tier } from './tier';
import { CandleField } from '../canvas/candleField';
import { PriceRibbon, type Mood } from '../canvas/priceRibbon';

const PAUSE_KEY = 'pbr-paused';

// Hero: intro (H1–H5), candle field (P2), name parallax (P1), crosshair (P4), pause (P10).
export function initHero(): { onTier: (t: Tier) => void } | null {
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  if (!hero) return null;
  const tier = getTier();
  const canvas = hero.querySelector<HTMLCanvasElement>('[data-candles]')!;
  const field = new CandleField(canvas, { interactive: tier === 'full', lite: tier === 'lite', isStatic: tier === 'none' });
  const ribbonCanvas = hero.querySelector<HTMLCanvasElement>('[data-ribbon]')!;
  const ribbon = new PriceRibbon(ribbonCanvas, { interactive: tier === 'full', lite: tier === 'lite', isStatic: tier === 'none' });

  // ---- P10 pause --------------------------------------------------------
  const pauseBtn = hero.querySelector<HTMLButtonElement>('[data-pause]');
  let paused = false;
  try { paused = sessionStorage.getItem(PAUSE_KEY) === '1'; } catch { /* ignore */ }
  const setPaused = (p: boolean) => {
    const midFlip = p && finishFlip();
    paused = p;
    field.setPaused(p);
    ribbon.setPaused(p);
    if (midFlip) { ribbon.draw(0); field.draw(0); } // rest on the finished chart
    pauseBtn?.setAttribute('aria-label', p ? 'Play motion' : 'Pause motion');
    if (p) cross.hide();
    hero.classList.toggle('is-paused', p);
    document.dispatchEvent(new CustomEvent('ambientpause', { detail: p }));
    try { sessionStorage.setItem(PAUSE_KEY, p ? '1' : '0'); } catch { /* ignore */ }
  };
  pauseBtn?.addEventListener('click', () => setPaused(!paused));

  // ---- P11 Bull/Bear flip ------------------------------------------------
  // The old chart is pulled back off the left edge in its old colour. While nothing
  // is showing the market is rebuilt the other way up, then it swipes back in and
  // goes on ticking. Clicking again mid-way simply turns the move around.
  let flip: gsap.core.Timeline | null = null;
  function finishFlip() {
    const was = !!flip;
    flip?.progress(1);
    flip = null;
    return was;
  }
  document.addEventListener('accentchange', (e) => {
    const { accent, chart } = (e as CustomEvent<{ accent: string; chart: boolean }>).detail;
    const mood: Mood = accent === 'bull' ? 1 : -1;
    const swap = () => {
      ribbon.reveal = 1;
      ribbon.setMood(mood);
      field.setMood(mood);
    };
    flip?.kill();
    gsap.killTweensOf([ribbon, field]);
    if (!chart || !ribbon.running) {
      ribbon.away = 0;
      field.grow = 1;
      swap();
      return;
    }
    ribbon.hold = true;
    flip = gsap.timeline({ onComplete: () => { flip = null; } })
      .to(ribbon, { away: 1.12, duration: 0.75, ease: 'back.in(0.7)' }, 0)
      .to(field, { grow: 0, duration: 0.6, ease: 'power2.in' }, 0.1)
      .call(swap)
      .to(ribbon, { away: 0, duration: 1.4, ease: 'power3.out' }, '>0.05')
      .to(field, { grow: 1, duration: 1.3, ease: 'power3.out' }, '<0.2');
  });

  // ---- P4 crosshair -----------------------------------------------------
  const cross = crosshair(hero);

  // ---- P1 parallax + pointer to canvas ----------------------------------
  const nameWrap = hero.querySelector<HTMLElement>('[data-parallax]')!;
  const px = gsap.quickTo(nameWrap, 'x', { duration: 0.6, ease: 'power3.out' });
  const py = gsap.quickTo(nameWrap, 'y', { duration: 0.6, ease: 'power3.out' });
  let idle = 0;
  hero.addEventListener('pointermove', (e) => {
    if (!isFull() || e.pointerType !== 'mouse') return;
    const r = hero.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    px(-nx * 16);
    py(-ny * 9);
    window.clearTimeout(idle);
    idle = window.setTimeout(() => { px(0); py(0); }, 4000);

    const c = canvas.getBoundingClientRect();
    field.setPointer({ x: e.clientX - c.left, y: e.clientY - c.top });
    ribbon.setPointer({ x: nx, y: ny });
    if (!paused) cross.move(e.clientX - r.left, e.clientY - r.top, r.height);
  });
  hero.addEventListener('pointerleave', () => {
    field.setPointer(null);
    ribbon.setPointer(null);
    cross.hide();
  });

  // ---- Intro ------------------------------------------------------------
  intro(hero, field, ribbon, tier);
  setPaused(paused);

  return {
    onTier(t: Tier) {
      field.setOptions({ interactive: t === 'full', lite: t === 'lite' });
      ribbon.setOptions({ interactive: t === 'full', lite: t === 'lite' });
      if (t !== 'full') { px(0); py(0); cross.hide(); }
    },
  };
}

function intro(hero: HTMLElement, field: CandleField, ribbon: PriceRibbon, tier: Tier) {
  const name = hero.querySelector<HTMLElement>('[data-reveal="hero-name"]')!;
  const role = hero.querySelector<HTMLElement>('[data-reveal="hero-role"]')!;
  const nav = document.querySelector<HTMLElement>('[data-nav-wrap]');
  const pills = document.querySelectorAll<HTMLElement>('[data-glass]');

  if (tier === 'none') { field.grow = 1; field.draw(0); ribbon.reveal = 1; ribbon.draw(0); return; }

  const lines = name.querySelectorAll<HTMLElement>('.hero__line');
  lines.forEach((l) => l.classList.add('is-masked'));
  const chars = SplitText.create(lines, { type: 'chars', aria: 'none' });
  const words = SplitText.create(role, { type: 'words', mask: 'words', aria: 'none' });

  gsap.set([name, role, nav], { visibility: 'visible' });

  const tl = gsap.timeline({
    delay: 0.05,
    onComplete: () => {
      lines.forEach((l) => l.classList.remove('is-masked'));
      chars.revert();
    },
  });
  // H1 name chars
  tl.from(chars.chars, { yPercent: 110, duration: 0.9, ease: 'power3.inOut', stagger: 0.04 }, 0);
  // H3 candle field grows
  tl.to(field, { grow: 1, duration: 1.2, ease: 'power3.out' }, 0.2);
  // H2 3D price ribbon sweeps in from the left; the live head follows the draw
  tl.to(ribbon, { reveal: 1, duration: 1.8, ease: 'power2.inOut' }, 0.35);
  // H4 role words
  tl.from(words.words, { yPercent: 100, duration: 0.7, ease: 'power3.inOut', stagger: 0.06 }, 0.5);
  // H5 nav pills drop in from above. No opacity here: it would switch the glass off mid-way.
  // Their own CSS transition (for presses) has to wait, or it fights this and they arrive late.
  gsap.set(pills, { transition: 'none' });
  tl.fromTo(pills, { y: -96 }, { y: 0, duration: 0.8, ease: 'back.out(1.3)', stagger: 0.09, clearProps: 'transform,transition' }, 0.6);
  // The face then pops up out of its ring.
  const face = document.querySelector('[data-badge-face]');
  if (face) tl.from(face, { yPercent: 105, duration: 0.7, ease: 'back.out(1.7)', clearProps: 'transform' }, 1.0);
}

function crosshair(hero: HTMLElement) {
  const root = hero.querySelector<HTMLElement>('[data-crosshair]')!;
  const v = root.querySelector<HTMLElement>('.hero__cross-v')!;
  const h = root.querySelector<HTMLElement>('.hero__cross-h')!;
  const readout = root.querySelector<HTMLElement>('[data-readout]')!;
  const fine = matchMedia('(pointer: fine)');
  const vx = gsap.quickTo(v, 'x', { duration: 0.15, ease: 'power2.out' });
  const hy = gsap.quickTo(h, 'y', { duration: 0.15, ease: 'power2.out' });
  const rx = gsap.quickTo(readout, 'x', { duration: 0.15, ease: 'power2.out' });
  const ry = gsap.quickTo(readout, 'y', { duration: 0.15, ease: 'power2.out' });
  let lastText = 0;
  return {
    move(x: number, y: number, height: number) {
      if (!isFull() || !fine.matches) return;
      root.classList.add('is-on');
      vx(x); hy(y);
      const flip = x > hero.clientWidth - 220;
      rx(flip ? x - 14 - readout.offsetWidth : x + 14);
      ry(y + 14);
      const now = performance.now();
      if (now - lastText > 33) { // ≤ 30 Hz
        lastText = now;
        const val = (100 - (y / height) * 100).toFixed(2);
        readout.textContent = `PB · ${val}`;
      }
    },
    hide() { root.classList.remove('is-on'); },
  };
}
