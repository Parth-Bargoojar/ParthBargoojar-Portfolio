import { gsap } from './gsap';
import { getTier } from './tier';

const WINK_MS = 1100;

// The face in the nav (P18). Which face shows is plain CSS: a smile in a bull market, worried in a
// bear one, a wink on keyboard focus or with `is-winking`. This adds the hop when the mood turns and
// the wink under a mouse or after a tap. Not :hover, which stays on after a tap on touch laptops.
export function initBadge() {
  const badge = document.querySelector<HTMLElement>('[data-badge]');
  const face = badge?.querySelector<HTMLElement>('[data-badge-face]');
  if (!badge || !face) return;
  badge.querySelectorAll('img').forEach((img) => void img.decode().catch(() => {}));

  document.addEventListener('accentchange', () => {
    if (getTier() === 'none') return;
    gsap.killTweensOf(face);
    gsap.timeline()
      .to(face, { scaleX: 1.07, scaleY: 0.86, duration: 0.1, ease: 'power2.out' })
      .to(face, { scaleX: 0.96, scaleY: 1.08, duration: 0.14, ease: 'power2.out' })
      .to(face, { scaleX: 1, scaleY: 1, duration: 0.7, ease: 'elastic.out(1, 0.45)', clearProps: 'transform' });
  });

  let timer = 0;
  let over = false;
  const wink = (on: boolean) => badge.classList.toggle('is-winking', on);
  badge.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') wink((over = true)); });
  badge.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') wink((over = false)); });
  badge.addEventListener('click', () => {
    wink(true);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => wink(over), WINK_MS);
  });
}
