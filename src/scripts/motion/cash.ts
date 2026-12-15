import { gsap } from './gsap';
import { getTier } from './tier';
import { sweepDelay } from './sweep';
import { toast } from '../lib/toast';
import { play } from '../lib/sound';
import type { startRain } from '../canvas/cashRain';

const PRESSES = 5; // quick presses that make it rain
const STREAK_MS = 2600; // a longer pause starts the count again

// Contact cash stack (P14): the bundles drop in one by one, lift a little on hover,
// and on a click the stack jumps, opening up in the air and landing bundle by bundle.
// Cash rain (P17): the fifth quick press bursts the stack. Bills caught bring the bundles back.
export function initCash() {
  const btn = document.querySelector<HTMLButtonElement>('[data-cash]');
  if (!btn) return;
  if (getTier() === 'none') { btn.disabled = true; return; }

  const body = btn.querySelector('[data-cash-body]')!;
  // Every bundle has two parts, its sticker edge and its drawing; they move together.
  const parts = btn.querySelectorAll<SVGElement>('[data-bundle]');
  const count = Math.max(...[...parts].map((p) => Number(p.dataset.bundle))) + 1;
  const bundles = Array.from({ length: count }, (_, i) => btn.querySelectorAll<SVGElement>(`[data-bundle="${i}"]`));
  const lean = [-2, 3, -4, 5];
  bundles.forEach((b, i) => gsap.set(b, { svgOrigin: `0 ${-12 * i}` }));
  gsap.set(body, { svgOrigin: '0 22' });

  let tl: gsap.core.Timeline | null = null;
  let hovered = false;
  let landed = false;

  const thud = (at: gsap.Position, t: gsap.core.Timeline, depth: number) => t
    .to(body, { scaleX: 1 + depth * 0.6, scaleY: 1 - depth, duration: 0.07, ease: 'power2.out' }, at)
    .to(body, { scaleX: 1, scaleY: 1, duration: 0.55, ease: 'elastic.out(1, 0.45)' }, '>');

  const spread = () => {
    if (!landed || tl?.isActive()) return;
    bundles.forEach((b, i) => gsap.to(b, { y: hovered ? -2.6 * i : 0, rotation: 0, duration: 0.45, ease: 'back.out(2.2)', overwrite: true }));
  };

  // Entrance: dropped onto the pile, one at a time.
  bundles.forEach((b) => gsap.set(b, { y: -70, autoAlpha: 0 }));
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    tl = gsap.timeline({ delay: sweepDelay(), onComplete: () => { landed = true; spread(); } });
    bundles.forEach((b, i) => {
      const at = i * 0.13;
      tl!.set(b, { autoAlpha: 1 }, at).fromTo(b, { y: -70, rotation: lean[i] * 1.6 }, { y: 0, rotation: 0, duration: 0.34, ease: 'power2.in' }, at);
    });
    thud('>', tl, 0.09);
  }, { threshold: 0.4 });
  io.observe(btn);

  // ---- the sign above the stack: presses to go, then the running total ---------------
  const sign = btn.querySelector('[data-cash-sign]')!;
  const texts = btn.querySelectorAll('[data-cash-total]');
  gsap.set(sign, { svgOrigin: '0 0', scale: 0 });
  const money = { shown: 0, total: 0 };
  let hideSign: gsap.core.Tween | null = null;
  const say = (text: string) => texts.forEach((t) => { t.textContent = text; });
  const writeTotal = () => say(`$${Math.round(money.shown).toLocaleString('en-US')}`);
  // `y` moves it up out of the way of a jump, or down into the space a burst stack leaves.
  const showSign = (stay: number | null, y = 0, scale = 1) => {
    hideSign?.kill();
    gsap.set(sign, { visibility: 'visible' });
    gsap.to(sign, { y, scale, duration: 0.4, ease: 'back.out(2.4)', overwrite: true });
    if (stay !== null) hideSign = gsap.delayedCall(stay, () => gsap.to(sign, { scale: 0, duration: 0.2, ease: 'power2.in', overwrite: true, onComplete: () => { gsap.set(sign, { visibility: 'hidden' }); } }));
  };

  // ---- the rain -------------------------------------------------------------------
  let rain: ReturnType<typeof startRain> | null = null;
  let back = count; // bundles standing
  const drop = (i: number, at = 0) => {
    const t = gsap.timeline({ delay: at });
    t.set(bundles[i], { autoAlpha: 1, scale: 1 }).fromTo(bundles[i], { y: -70, rotation: lean[i] * 1.6 }, { y: 0, rotation: 0, duration: 0.34, ease: 'power2.in', immediateRender: false });
    return thud('>', t, 0.07);
  };
  // The total stands in the empty space, large, and rides up as the bundles return.
  const placeTotal = (punch = 1) => {
    const size = 1.75 - 0.75 * (back / count);
    showSign(null, 58 - 14.5 * back, size);
    if (punch > 1) gsap.fromTo(sign, { scale: size * punch }, { scale: size, duration: 0.35, ease: 'back.out(2)' });
  };
  let run = 0; // catches in a row, for the rising notes
  let lastCatch = 0;
  const burst = async () => {
    landed = false;
    play('burst');
    const { startRain } = await import('../canvas/cashRain');
    tl?.kill();
    gsap.killTweensOf([body, ...parts]);
    tl = gsap.timeline();
    tl.to(body, { scaleX: 1.14, scaleY: 0.7, duration: 0.16, ease: 'power2.out' }, 0)
      .to(body, { scaleX: 0.9, scaleY: 1.2, duration: 0.08, ease: 'power2.in' }, 0.16);
    bundles.forEach((b, i) => tl!.to(b, { y: -18 - i * 12, scale: 1.12, rotation: lean[i] * 3, duration: 0.1, ease: 'power2.out' }, 0.18).set(b, { autoAlpha: 0 }, 0.28));
    tl.set(body, { scaleX: 1, scaleY: 1 }, 0.3).call(() => {
      back = 0;
      money.shown = money.total;
      writeTotal();
      placeTotal();
      rain = startRain({
        home: () => { const r = btn.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.62 }; },
        onCatch: (value, share) => {
          money.total += value;
          gsap.to(money, { shown: money.total, duration: 0.4, ease: 'power2.out', onUpdate: writeTotal, overwrite: true });
          run = performance.now() - lastCatch < 900 ? run + 1 : 0;
          lastCatch = performance.now();
          play('catch', run);
          while (back < Math.floor(share * count)) { drop(back, 0.45); back += 1; }
          placeTotal(1.14);
        },
        onEnd: (sum, all) => {
          rain = null;
          let last: gsap.core.Timeline | null = null;
          for (let n = 0; back < count; back += 1, n += 1) last = drop(back, n * 0.13);
          const rest = () => { landed = true; spread(); };
          if (last) last.eventCallback('onComplete', rest); else rest();
          showSign(4);
          if (last) play('land');
          const got = `$${sum.toLocaleString('en-US')}`;
          toast(sum === 0 ? 'It all got away' : all ? `Every bill caught: ${got}` : `You caught ${got}`);
        },
      });
    }, undefined, 0.22);
  };

  let presses = 0;
  let pressed = 0;
  btn.addEventListener('click', (e) => {
    if (rain) { if (e.detail === 0) rain.grabLowest(); return; }
    if (!landed) return;
    presses = e.timeStamp - pressed < STREAK_MS ? presses + 1 : 1;
    pressed = e.timeStamp;
    if (presses >= PRESSES) { presses = 0; burst(); return; }
    if (presses === 2) import('../canvas/cashRain'); // fetched early, so the burst is instant
    if (presses > 2) { say(`${PRESSES - presses} more`); showSign(STREAK_MS / 1000 - 0.4, -46); }
    play('cash');

    tl?.kill();
    gsap.killTweensOf([body, ...parts]);
    tl = gsap.timeline({ onComplete: spread });
    tl.to(body, { scaleX: 1.06, scaleY: 0.86, duration: 0.1, ease: 'power2.out' }, 0)
      .to(body, { scaleX: 0.97, scaleY: 1.06, duration: 0.12, ease: 'power2.out' }, 0.1)
      .to(body, { scaleX: 1, scaleY: 1, duration: 0.2 }, 0.24);
    bundles.forEach((b, i) => {
      // Higher bundles fly further, so they also come down later.
      const up = 0.24 + i * 0.035;
      tl!.to(b, { y: -(16 + i * 11), rotation: lean[i], duration: up, ease: 'power2.out' }, 0.1)
        .to(b, { y: 0, rotation: 0, duration: up, ease: 'power2.in' }, 0.1 + up);
    });
    thud('>', tl, 0.08);
  });

  btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hovered = true; spread(); } });
  btn.addEventListener('pointerleave', () => { hovered = false; spread(); });
}
