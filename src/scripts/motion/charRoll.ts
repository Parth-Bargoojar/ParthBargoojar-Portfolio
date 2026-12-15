import { gsap, SplitText } from './gsap';
import { getTier } from './tier';

// P6 — character roll on nav links (technique from Site B): 0.4 s power3.inOut, stagger .012.
export function initCharRoll() {
  if (getTier() === 'none') return;
  document.querySelectorAll<HTMLElement>('[data-roll]').forEach((link) => {
    const a = link.querySelector<HTMLElement>('.roll__a');
    const b = link.querySelector<HTMLElement>('.roll__b');
    if (!a || !b) return;
    const sa = SplitText.create(a, { type: 'chars', aria: 'none' });
    const sb = SplitText.create(b, { type: 'chars', aria: 'none' });
    const tl = gsap.timeline({ paused: true, defaults: { duration: 0.4, ease: 'power3.inOut', stagger: 0.012 } });
    tl.to(sa.chars, { yPercent: -100 }, 0).to(sb.chars, { yPercent: -100 }, 0);
    const play = () => tl.play();
    const back = () => tl.reverse();
    link.addEventListener('pointerenter', play);
    link.addEventListener('pointerleave', back);
    link.addEventListener('focus', () => { if (link.matches(':focus-visible')) play(); });
    link.addEventListener('blur', back);
  });
}
