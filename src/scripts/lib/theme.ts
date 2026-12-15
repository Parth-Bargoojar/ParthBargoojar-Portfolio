import { getTier } from '../motion/tier';

type Theme = 'light' | 'dark';
const root = document.documentElement;

function apply(theme: Theme, btn: HTMLButtonElement) {
  root.dataset.theme = theme;
  btn.setAttribute('aria-pressed', String(theme === 'dark'));
  btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to Market open (light theme)' : 'Switch to After hours (dark theme)');
}

// ThemeToggle + P9: circular reveal from the button with the View Transitions API.
export function initTheme() {
  const btn = document.querySelector<HTMLButtonElement>('[data-theme-toggle]');
  if (!btn) return;
  apply((root.dataset.theme as Theme) || 'light', btn);

  btn.addEventListener('click', () => {
    const next: Theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', next); } catch { /* ignore */ }

    circleReveal(btn, () => apply(next, btn));
  });
}

/** Runs `update` inside a View Transition that grows a circle out of `btn`. */
export function circleReveal(btn: HTMLElement, update: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
  if (!doc.startViewTransition || getTier() === 'none') { update(); return; }
  const r = btn.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const transition = doc.startViewTransition(update);
  transition.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(150vmax at ${x}px ${y}px)`] },
      { duration: 600, easing: 'cubic-bezier(.65, 0, .35, 1)', pseudoElement: '::view-transition-new(root)' },
    );
  });
}
