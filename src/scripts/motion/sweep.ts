import { gsap, ScrollTrigger } from './gsap';
import { getTier } from './tier';

// F3: the candlestick sweep. Candles rise in a bull market and fall in a bear one. While they cover
// the screen the page jumps to its new place, and they leave the way they were heading.
const DURATION = 1.2;
const SPREAD = 0.2; // the right side leads, so the edge slopes up in Bull and down in Bear
const WOBBLE = [0.02, -0.03, 0.04, -0.02, 0.03, -0.04, 0.02, -0.03, 0.03, 0];
const CLEARED = 0.24; // seconds from the jump until most of the screen is open again
const WICK = 130;

// Fast in, a slow drift while the wall is closed, fast out.
const drift = (t: number) => {
  const u = 2 * t - 1;
  return 0.5 + 0.5 * (0.2 * u + 0.8 * Math.sign(u) * Math.abs(u) ** 2.6);
};

interface Trip { jump: () => void; arrive: () => void }

let tl: gsap.core.Timeline | null = null;
let trip: Trip | null = null; // where the page goes next; null once it has jumped
let openAt = 0;

/** True while the candles are closing in and the page has not jumped yet. */
export const sweeping = () => !!trip;

// How long an entrance should wait so it isn't spent behind the candles.
export const sweepDelay = () => Math.max(0, openAt - gsap.ticker.time);

/**
 * Plays the sweep, calls `jump` behind it and `arrive` once it has gone. A new call before the jump
 * just changes the destination. Returns false when it can't run, so the caller scrolls instead.
 */
export function sweep(jump: () => void, arrive: () => void): boolean {
  if (trip) { trip = { jump, arrive }; return true; }
  const wall = document.querySelector<HTMLElement>('[data-sweep]');
  if (!wall || getTier() === 'none' || tl) return false;

  trip = { jump, arrive };
  let landed = arrive;
  wall.style.opacity = '';
  wall.classList.add('is-on');
  const candles = [...wall.querySelectorAll<HTMLElement>('[data-candle]')].filter((c) => c.offsetWidth);
  const reach = (wall.offsetHeight + candles[0].offsetHeight) / 2 + WICK;
  const dir = document.documentElement.dataset.accent === 'bull' ? 1 : -1;
  const last = candles.length - 1;

  tl = gsap.timeline({
    onComplete: () => { wall.classList.remove('is-on'); tl = null; landed(); },
  });
  candles.forEach((c, i) => {
    const at = 0.04 + SPREAD * (1 - i / last) + WOBBLE[i];
    tl!.fromTo(c, { y: reach * dir }, { y: -reach * dir, duration: DURATION, ease: drift }, Math.max(0, at));
  });
  tl.call(() => {
    openAt = gsap.ticker.time + CLEARED;
    const waiting = ScrollTrigger.getAll().filter((st) => st.vars.once && st.animation && !st.progress);
    landed = trip!.arrive;
    trip!.jump();
    trip = null;
    ScrollTrigger.update();
    // Entrances the jump set off hold their first frame until the candles clear.
    waiting.forEach(({ animation }) => {
      if (!animation || animation.paused()) return;
      animation.pause(0.01); // just past the start, so the browser can paint it behind the wall
      gsap.delayedCall(CLEARED, () => animation.play());
    });
  }, undefined, 0.04 + (SPREAD + DURATION) / 2);
  return true;
}

/** Draws the wall once, too faint to see, when someone reaches for the nav, so the first sweep doesn't drop a frame. */
export function primeSweep(nav: HTMLElement) {
  const wall = document.querySelector<HTMLElement>('[data-sweep]');
  if (!wall || getTier() === 'none') return;
  const ready = new AbortController();
  const prime = () => {
    ready.abort();
    document.querySelectorAll<HTMLImageElement>('[data-avatar] img').forEach((img) => {
      img.loading = 'eager';
      img.decode().catch(() => {});
    });
    if (tl) return;
    wall.style.opacity = '0.004';
    wall.classList.add('is-on');
    gsap.delayedCall(0.12, () => {
      wall.style.opacity = '';
      if (!tl) wall.classList.remove('is-on');
    });
  };
  for (const type of ['pointerenter', 'pointerdown', 'focusin']) {
    nav.addEventListener(type, prime, { signal: ready.signal, passive: true });
  }
}
