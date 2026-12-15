// Motion tiers (PLAN §4.0): none | lite | full, stored as html[data-motion].
export type Tier = 'none' | 'lite' | 'full';

const root = document.documentElement;
const fullQuery = matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');

export const getTier = (): Tier => (root.dataset.motion as Tier) || 'lite';
export const isFull = () => getTier() === 'full';

function userMotionOff() {
  try { return localStorage.getItem('motion') === 'off'; } catch { return false; }
}

function compute(): Tier {
  // By the owner's choice motion starts on for everyone, whatever the system's reduced-motion
  // setting says; the footer switch is the way to turn it off.
  if (userMotionOff()) return 'none';
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  return fullQuery.matches && !saveData ? 'full' : 'lite';
}

export function watchTier(onChange: (tier: Tier, prev: Tier) => void) {
  const update = () => {
    const prev = getTier();
    const next = compute();
    if (next === prev) return;
    // Switching to or from "none" rebuilds every animation, so reload instead.
    if (next === 'none' || prev === 'none') { location.reload(); return; }
    root.dataset.motion = next;
    onChange(next, prev);
  };
  fullQuery.addEventListener('change', update);
}

// Footer "Motion: On / Off" switch (PLAN §2.4). Saved in localStorage.
export function initMotionSwitch() {
  const btn = document.querySelector<HTMLButtonElement>('[data-motion-switch]');
  if (!btn) return;
  const off = getTier() === 'none';
  const state = btn.querySelector('[data-motion-state]');
  if (state) state.textContent = off ? 'Off' : 'On';
  btn.setAttribute('aria-pressed', String(!off));
  btn.addEventListener('click', () => {
    try { localStorage.setItem('motion', off ? 'on' : 'off'); } catch { /* ignore */ }
    location.reload();
  });
}
