import { gsap } from './gsap';
import { isFull } from './tier';

// W3 + W4 — preview card that follows the pointer over the Work list (full tier only).
export function initHoverPreview() {
  const list = document.querySelector<HTMLElement>('[data-work-list]');
  const preview = document.querySelector<HTMLElement>('[data-preview]');
  const card = document.querySelector<HTMLElement>('[data-preview-card]');
  if (!list || !preview || !card) return;

  const mocks = new Map<string, HTMLElement>();
  card.querySelectorAll<HTMLElement>('[data-mock]').forEach((m) => mocks.set(m.dataset.mock!, m));
  const loops = new Map<string, gsap.core.Timeline>([
    ['boardroom', boardroomLoop(mocks.get('boardroom'))],
    ['shagun', shagunLoop(mocks.get('shagun'))],
    ['voidrush', voidrushLoop(mocks.get('voidrush'))],
  ]);

  const W = 360;
  const H = 240;
  const qx = gsap.quickTo(preview, 'x', { duration: 0.6, ease: 'power3.out' });
  const qy = gsap.quickTo(preview, 'y', { duration: 0.6, ease: 'power3.out' });
  let current: string | null = null;
  let shown = false;
  let last = { x: 0, y: 0 };

  const target = (x: number, y: number) => {
    // Card sits to the lower right of the pointer, flipping near the edges.
    let tx = x + 32;
    let ty = y - H / 2;
    if (tx + W > innerWidth - 24) tx = x - 32 - W;
    ty = Math.max(24, Math.min(innerHeight - H - 24, ty));
    return { tx: tx + W / 2, ty: ty + H / 2 };
  };

  const show = (slug: string) => {
    if (slug === current) return;
    const prev = current;
    current = slug;
    mocks.forEach((m, key) => {
      m.style.zIndex = key === slug ? '2' : key === prev ? '1' : '0';
    });
    const next = mocks.get(slug)!;
    gsap.fromTo(next, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.4, ease: 'power3.inOut', overwrite: true });
    loops.forEach((tl, key) => (key === slug ? tl.play() : tl.pause()));
    if (!shown) {
      shown = true;
      const { tx, ty } = target(last.x, last.y);
      gsap.set(preview, { x: tx, y: ty });
      qx(tx); qy(ty);
      gsap.to(card, { opacity: 1, scale: 1, duration: 0.3, ease: 'expo.out', overwrite: true });
    }
  };

  const hide = () => {
    if (!shown) return;
    shown = false;
    current = null;
    loops.forEach((tl) => tl.pause());
    gsap.to(card, { opacity: 0, scale: 0.9, duration: 0.22, ease: 'power2.in', overwrite: true });
  };

  const rowAt = (x: number, y: number) =>
    (document.elementFromPoint(x, y)?.closest('[data-row]') as HTMLElement | null) ?? null;

  list.addEventListener('pointermove', (e) => {
    if (!isFull() || e.pointerType !== 'mouse') return;
    last = { x: e.clientX, y: e.clientY };
    const row = rowAt(e.clientX, e.clientY);
    if (!row) { hide(); return; }
    show(row.dataset.slug!);
    const { tx, ty } = target(e.clientX, e.clientY);
    qx(tx); qy(ty);
  });
  list.addEventListener('pointerleave', hide);
  window.addEventListener('scroll', () => {
    if (!shown) return;
    const row = rowAt(last.x, last.y);
    if (!row || !list.contains(row)) hide(); else show(row.dataset.slug!);
  }, { passive: true });
}

function boardroomLoop(root?: HTMLElement) {
  const tl = gsap.timeline({ paused: true, repeat: -1 });
  if (!root) return tl;
  tl.fromTo(root.querySelectorAll('[data-ping]'), { scale: 0, opacity: 0.6 }, {
    scale: 2.4, opacity: 0, duration: 1.6, ease: 'power2.out', stagger: 0.5,
  });
  return tl;
}

function shagunLoop(root?: HTMLElement) {
  const tl = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 1.2 });
  if (!root) return tl;
  tl.fromTo(root.querySelector('[data-shagun-fill]'), { scaleX: 0 }, { scaleX: 1, duration: 1.2, ease: 'power3.out' })
    .fromTo(root.querySelectorAll('[data-shagun-cat]'), { scaleX: 0 }, { scaleX: 1, duration: 1, ease: 'power3.out', stagger: 0.1 }, 0.2);
  return tl;
}

function voidrushLoop(root?: HTMLElement) {
  const tl = gsap.timeline({ paused: true });
  if (!root) return tl;
  const rings = root.querySelectorAll<SVGGElement>('[data-ring]');
  gsap.set(rings, { transformOrigin: '0px 0px', scale: 0.2, opacity: 0 });
  tl.to(rings, {
    keyframes: { scale: [0.2, 1.6], opacity: [0, 1, 1, 0], easeEach: 'none' },
    duration: 1.8,
    ease: 'power2.in',
    stagger: { each: 0.3, repeat: -1 },
  });
  return tl;
}
