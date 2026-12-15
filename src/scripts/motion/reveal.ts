import { gsap, ScrollTrigger, SplitText } from './gsap';
import { getTier } from './tier';
import { sweepDelay } from './sweep';

const once = (trigger: Element, start: string) => ({ trigger, start, once: true, fastScrollEnd: true });
const timelines: gsap.core.Timeline[] = [];

// Scroll reveals (R2, R3), Work rows (W1), About highlight (AB1), email (C1).
export function initReveals() {
  const all = document.querySelectorAll<HTMLElement>('[data-reveal]');
  if (getTier() === 'none') return;

  // R2 — section labels: label fades, rule draws.
  document.querySelectorAll<HTMLElement>('[data-reveal="label"]').forEach((label) => {
    const rule = label.querySelector('[data-label-rule]');
    const parts = Array.from(label.children).filter((c) => c !== rule);
    const tl = gsap.timeline({ scrollTrigger: once(label, 'top 85%') });
    tl.set(label, { visibility: 'visible' })
      .from(parts, { opacity: 0, duration: 0.6, ease: 'power3.inOut', stagger: 0.04 }, 0)
      .from(rule, { scaleX: 0, duration: 0.8, ease: 'power3.inOut' }, 0.1);
    timelines.push(tl);
  });

  // W1 + R3 — work rows: rule draws, name rises from a line mask, meta fades up.
  // Rows are hidden by CSS before first paint (data-reveal="row"), so they never flash.
  const rows = gsap.utils.toArray<HTMLElement>('[data-row]');
  ScrollTrigger.batch(rows, {
    start: 'top 85%',
    once: true,
    onEnter: (batch) => {
      const tl = gsap.timeline({ delay: sweepDelay() });
      batch.forEach((row, i) => {
        const at = i * 0.1;
        const name = row.querySelector('[data-row-name]');
        const mask = row.querySelector('.row__name');
        const rule = row.querySelector('[data-row-rule]');
        const meta = row.querySelectorAll('.row__index, .row__meta, .row__links');
        const object = row.querySelector('.row__object');

        // Start states are applied in the same frame the row becomes visible,
        // so nothing can paint in its final position first.
        gsap.set(mask, { clipPath: 'inset(-20% -5% 0% -5%)' });
        gsap.set(name, { yPercent: 105 });
        gsap.set(rule, { scaleX: 0 });
        gsap.set(meta, { opacity: 0, y: 24 });
        gsap.set(object, { opacity: 0, scale: 0.4, rotation: -14 });
        gsap.set(row, { visibility: 'visible' });

        tl.to(rule, { scaleX: 1, duration: 0.8, ease: 'power3.inOut' }, at)
          .to(name, { yPercent: 0, duration: 0.9, ease: 'power3.inOut' }, at)
          .to(meta, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.06 }, at + 0.2)
          .to(object, { opacity: 1, duration: 0.2, ease: 'none' }, at + 0.45)
          .to(object, { scale: 1, rotation: 0, duration: 0.8, ease: 'back.out(1.9)', clearProps: 'transform' }, at + 0.45)
          .set(mask, { clipPath: 'none' }, at + 0.9)
          .set(name, { clearProps: 'transform' }, at + 0.9);
      });
      timelines.push(tl);
    },
  });

  // C1 — email chars rise from a line mask.
  const emailLines = gsap.utils.toArray<HTMLElement>('[data-reveal="email"]');
  if (emailLines.length) {
    const split = SplitText.create(emailLines, { type: 'chars', aria: 'none' });
    const tl = gsap.timeline({ scrollTrigger: once(emailLines[0], 'top 80%') });
    tl.set(emailLines, { visibility: 'visible', clipPath: 'inset(-20% -2% 0 -2%)' })
      .from(split.chars, { yPercent: 110, duration: 0.9, ease: 'power3.inOut', stagger: 0.015 })
      .set(emailLines, { clipPath: 'none' });
    timelines.push(tl);
  }

  // AB1 — About: each word goes from 46 % to 100 % opacity as it scrolls through.
  // (46 % keeps unread words at ≥ 3:1 contrast in both themes; 15 % failed WCAG.)
  const about = document.querySelector<HTMLElement>('[data-highlight]');
  if (about) {
    const words = SplitText.create(about, { type: 'words', aria: 'none' }).words;
    gsap.fromTo(words, { opacity: 0.46 }, {
      opacity: 1,
      ease: 'none',
      stagger: { each: 1 / words.length },
      // Ends before the spot where the nav lands, so the text is fully lit on arrival.
      scrollTrigger: { trigger: about, start: 'top 90%', end: 'bottom 89%', scrub: true },
    });
  }

  // Anything else marked for reveal that no module claimed is shown now.
  all.forEach((el) => {
    const kind = el.dataset.reveal;
    if (!['label', 'email', 'hero-name', 'hero-role', 'nav', 'row', 'avatar'].includes(kind ?? '')) gsap.set(el, { visibility: 'visible' });
  });
}

// Reveal safety (§4.0): triggers already above the viewport complete instantly.
export function completePassedReveals() {
  ScrollTrigger.refresh();
  ScrollTrigger.getAll().forEach((st) => {
    const el = st.trigger as Element | undefined;
    if (st.vars.once && st.animation && el && el.getBoundingClientRect().bottom < 0) st.animation.progress(1);
  });
  // Batched rows have no attached animation; fire them by hand.
  document.querySelectorAll<HTMLElement>('[data-row]').forEach((row) => {
    if (row.getBoundingClientRect().bottom < 0) gsap.set(row, { visibility: 'visible' });
  });
}
