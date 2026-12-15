import Lenis from 'lenis';
import { gsap, ScrollTrigger } from './gsap';
import { getTier } from './tier';

let lenis: Lenis | null = null;
const raf = (time: number) => lenis?.raf(time * 1000);

// S1: smooth scroll on the full tier only.
export function startLenis() {
  if (lenis) return;
  lenis = new Lenis({ lerp: 0.12, smoothWheel: true, wheelMultiplier: 1, syncTouch: false, anchors: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);
}

export function stopLenis() {
  if (!lenis) return;
  gsap.ticker.remove(raf);
  gsap.ticker.lagSmoothing(500, 33);
  lenis.destroy();
  lenis = null;
}

// S2 / S3: anchor and back-to-top scrolling, then move focus to the heading.
export function scrollToTarget(top: number, focusEl?: HTMLElement | null, instant = false) {
  const done = () => focusEl?.focus({ preventScroll: true });
  if (lenis) {
    lenis.scrollTo(top, {
      immediate: instant,
      duration: 1.2,
      easing: (t: number) => 1 - Math.pow(2, -10 * t),
      onComplete: done,
    });
    return;
  }
  const behavior: ScrollBehavior = instant || getTier() === 'none' ? 'instant' : 'smooth';
  window.scrollTo({ top, behavior });
  if (behavior === 'instant') done();
  else window.setTimeout(done, 700);
}
