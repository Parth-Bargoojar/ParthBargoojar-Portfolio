import { gsap } from './gsap';
import { getTier, isFull } from './tier';

type Pose = 'neutral' | 'left' | 'right' | 'happy' | 'surprised' | 'sleepy' | 'worried';

const SLEEP_MS = 20_000;
const HOLD_MS = 1500;

// About portrait (AB2): looks at the cursor, reacts to clicks, follows the
// market mood, and falls asleep when nothing happens for a while.
export function initAvatar() {
  const root = document.querySelector<HTMLButtonElement>('[data-avatar]');
  if (!root) return;
  const lean = root.querySelector<HTMLElement>('[data-avatar-lean]')!;
  const squash = root.querySelector<HTMLElement>('[data-avatar-squash]')!;
  const heads = new Map<Pose, HTMLImageElement>();
  root.querySelectorAll<HTMLImageElement>('[data-pose]').forEach((img) => {
    heads.set(img.dataset.pose as Pose, img);
    // Decode ahead of time, so the first swap to a pose does not blink.
    const warm = () => void img.decode().catch(() => {});
    if (img.complete) warm(); else img.addEventListener('load', warm, { once: true });
  });

  const still = getTier() === 'none';
  let live = false;                 // on screen and revealed
  let revealed = still;
  let visible = false;
  let shown: Pose = 'neutral';
  let look: Pose = 'neutral';
  let reaction: Pose | null = null;
  let asleep = false;
  let pending: Pose | null = 'happy'; // greeting on first sight
  let clicks = 0;
  let holdTimer = 0, sleepTimer = 0, glanceTimer = 0;

  // ---- face ---------------------------------------------------------------
  const paint = () => {
    const next = reaction ?? (asleep ? 'sleepy' : look);
    const img = heads.get(next);
    if (next === shown || !img?.complete || !img.naturalWidth) return;
    heads.get(shown)?.classList.remove('is-on');
    img.classList.add('is-on');
    shown = next;
  };

  const bounce = (swap: () => void) => {
    if (still) { swap(); return; }
    gsap.killTweensOf(squash);
    gsap.timeline()
      .to(squash, { scaleX: 1.05, scaleY: 0.92, duration: 0.09, ease: 'power2.out' })
      .call(swap)
      .to(squash, { scaleX: 0.975, scaleY: 1.045, duration: 0.14, ease: 'power2.out' })
      .to(squash, { scaleX: 1, scaleY: 1, duration: 0.7, ease: 'elastic.out(1, 0.45)' });
  };

  const react = (pose: Pose, hold = HOLD_MS) => {
    window.clearTimeout(holdTimer);
    bounce(() => { reaction = pose; asleep = false; paint(); });
    holdTimer = window.setTimeout(() => { reaction = null; paint(); }, hold);
  };

  // ---- sleep --------------------------------------------------------------
  const setAsleep = (on: boolean) => {
    asleep = on;
    root.classList.toggle('is-asleep', on);
    paint();
  };
  const stir = () => {
    if (asleep) setAsleep(false);
    window.clearTimeout(sleepTimer);
    if (live && !still) sleepTimer = window.setTimeout(() => setAsleep(true), SLEEP_MS);
  };

  // ---- glances (touch screens have no cursor to follow) -------------------
  const glance = () => {
    window.clearTimeout(glanceTimer);
    if (!live || still || isFull()) return;
    glanceTimer = window.setTimeout(() => {
      look = look === 'neutral' ? (Math.random() < 0.5 ? 'left' : 'right') : 'neutral';
      paint();
      glance();
    }, look === 'neutral' ? 2600 + Math.random() * 2600 : 1100);
  };

  // ---- on and off screen --------------------------------------------------
  const sync = () => {
    const next = visible && revealed && !document.hidden;
    if (next === live) return;
    live = next;
    root.classList.toggle('is-live', live);
    stir();
    glance();
    if (live && pending) {
      if (!still) react(pending, 1700);
      pending = null;
    }
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }, { threshold: 0.35 }).observe(root);
  document.addEventListener('visibilitychange', sync);

  // ---- cursor -------------------------------------------------------------
  const toX = gsap.quickTo(lean, 'x', { duration: 0.7, ease: 'power3.out' });
  const toR = gsap.quickTo(lean, 'rotation', { duration: 0.7, ease: 'power3.out' });
  const rest = () => { toX(0); toR(0); look = 'neutral'; paint(); };

  window.addEventListener('pointermove', (e) => {
    if (!live) return;
    stir();
    if (!isFull() || e.pointerType !== 'mouse') return;
    const r = root.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const nx = gsap.utils.clamp(-1, 1, dx / (window.innerWidth / 2));
    toX(nx * 10);
    toR(nx * 1.6);
    // Turning needs a bit more distance than turning back, so it never flickers.
    const edge = r.width * (look === 'neutral' ? 0.36 : 0.28);
    look = dx < -edge ? 'left' : dx > edge ? 'right' : 'neutral';
    paint();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', rest);
  for (const type of ['scroll', 'keydown', 'pointerdown'] as const) {
    window.addEventListener(type, () => { if (live) stir(); }, { passive: true });
  }

  // ---- click and market mood ----------------------------------------------
  root.addEventListener('click', () => {
    const bull = document.documentElement.dataset.accent === 'bull';
    const order: Pose[] = bull ? ['surprised', 'happy'] : ['surprised', 'happy', 'worried'];
    react(order[clicks++ % order.length]);
  });
  document.addEventListener('accentchange', (e) => {
    const pose: Pose = (e as CustomEvent<{ accent: string }>).detail.accent === 'bull' ? 'happy' : 'worried';
    if (live) react(pose, 2200); else pending = pose; // shown on next view
  });

  // ---- entrance: the figure pops up from behind the panel ------------------------
  if (still) return;
  const panel = root.querySelector('[data-avatar-panel]');
  const rise = root.querySelector('[data-avatar-rise]');
  // Under the text on phones and tablets: come in sooner, so the coins never wait there alone.
  const stacked = matchMedia('(max-width: 899.98px)').matches;
  gsap.timeline({
    scrollTrigger: { trigger: root, start: stacked ? 'top 88%' : 'top 72%', once: true, fastScrollEnd: true },
    onComplete: () => { revealed = true; sync(); },
  })
    .set(root, { visibility: 'visible' })
    .from(panel, { clipPath: 'inset(100% 0% 0% 0%)', duration: 0.7, ease: 'power3.inOut', clearProps: 'clipPath' }, 0)
    .from(rise, { yPercent: 102, duration: 0.8, ease: 'power3.out', clearProps: 'transform' }, 0.45);
}
