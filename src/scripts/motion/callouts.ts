import { gsap } from './gsap';
import { getTier } from './tier';
import { livePrice } from './livePrice';

const TAP_MS = 3600; // long enough to read the label and the price

// Coin callouts (P13): hover, focus or tap a coin and its arrow shoots out with a label.
export function initCallouts() {
  document.querySelectorAll<SVGGElement>('[data-callout]').forEach((call) => {
    const coin = document.querySelector<HTMLElement>(`[data-coin="${call.dataset.callout}"]`);
    if (!coin) return;
    const shafts = [...call.querySelectorAll<SVGPathElement>('[data-shaft]')];
    const heads = call.querySelectorAll<SVGPathElement>('[data-head]');
    const label = call.querySelector<SVGGElement>('[data-label]')!;
    const line = shafts[0];
    const len = line.getTotalLength();
    const still = getTier() === 'none';
    const at = { p: 0, label: 0 };
    const price = livePrice(call, coin, still);

    // The head leads and the shaft follows, stopping just inside it.
    const draw = () => {
      const d = at.p * len;
      const tip = line.getPointAtLength(d);
      const back = line.getPointAtLength(Math.max(0, d - 4));
      const angle = (Math.atan2(tip.y - back.y, tip.x - back.x) * 180) / Math.PI;
      const size = Math.min(1, at.p * 3);
      heads.forEach((h) => h.setAttribute('transform', `translate(${tip.x} ${tip.y}) rotate(${angle}) scale(${size})`));
      shafts.forEach((s) => { s.style.strokeDasharray = `${Math.max(0.01, d - 6)} ${len * 2}`; });
      label.setAttribute('transform', `scale(${Math.max(0, at.label)})`);
      label.style.visibility = at.label > 0.01 ? 'inherit' : 'hidden';
      call.style.visibility = at.p > 0.01 ? 'visible' : 'hidden';
    };
    draw();

    let shown = false;
    let timer = 0;
    const show = (on: boolean) => {
      window.clearTimeout(timer);
      if (on === shown) return;
      shown = on;
      price(on);
      gsap.killTweensOf(at);
      if (still) { at.p = at.label = on ? 1 : 0; draw(); return; }
      if (on) {
        gsap.to(at, { p: 1, duration: 0.6, ease: 'back.out(1.1)', onUpdate: draw });
        gsap.to(at, { label: 1, duration: 0.55, delay: 0.28, ease: 'back.out(2.4)', onUpdate: draw });
      } else {
        gsap.to(at, { label: 0, duration: 0.18, ease: 'power2.in', onUpdate: draw });
        gsap.to(at, { p: 0, duration: 0.34, delay: 0.08, ease: 'power3.in', onUpdate: draw });
      }
    };

    let touch = false;
    coin.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') show(true); });
    coin.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') show(false); });
    coin.addEventListener('pointerdown', (e) => { touch = e.pointerType === 'touch'; });
    coin.addEventListener('click', () => {
      if (!touch) return;
      show(true);
      timer = window.setTimeout(() => show(false), TAP_MS);
    });
    coin.addEventListener('focus', () => { if (coin.matches(':focus-visible')) show(true); });
    coin.addEventListener('blur', () => show(false));
  });
}
