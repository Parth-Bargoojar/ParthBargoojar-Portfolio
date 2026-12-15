import { getTier } from '../motion/tier';
import { circleReveal } from './theme';
import { toast } from './toast';

export type Accent = 'bear' | 'bull';
const root = document.documentElement;

function apply(accent: Accent, btn: HTMLButtonElement) {
  root.dataset.accent = accent;
  btn.setAttribute('aria-pressed', String(accent === 'bull'));
  btn.setAttribute('aria-label', accent === 'bull' ? 'Switch to bear market (red accent)' : 'Switch to bull market (green accent)');
}

/** Is the hero chart there to carry the change itself? */
function chartOnScreen() {
  const hero = document.querySelector('[data-hero]');
  return !!hero && getTier() !== 'none' && !hero.classList.contains('is-paused')
    && hero.getBoundingClientRect().bottom > window.innerHeight * 0.35;
}

// Market mood: Bull = green, and how every visit starts; Bear = red. With the hero on screen the
// chart plays the change (hero.ts); anywhere else it is the theme switch's circle reveal.
export function initAccent() {
  const btn = document.querySelector<HTMLButtonElement>('[data-accent-toggle]');
  if (!btn) return;
  apply(root.dataset.accent === 'bear' ? 'bear' : 'bull', btn);

  btn.addEventListener('click', () => {
    const next: Accent = root.dataset.accent === 'bull' ? 'bear' : 'bull';
    try { sessionStorage.setItem('accent', next); } catch { /* ignore */ }
    const chart = chartOnScreen();
    if (chart) apply(next, btn); else circleReveal(btn, () => apply(next, btn));
    document.dispatchEvent(new CustomEvent('accentchange', { detail: { accent: next, chart } }));
    toast(next === 'bull' ? 'Bull market ▲' : 'Bear market ▼');
  });
}
