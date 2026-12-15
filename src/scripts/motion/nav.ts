import { gsap, ScrollTrigger } from './gsap';
import { getTier } from './tier';
import { scrollToTarget } from './lenis';
import { primeSweep, sweep, sweeping } from './sweep';

const SECTIONS = ['work', 'about', 'contact'] as const;

// Where to scroll so a section sits well on screen. Sections carry large padding,
// so this measures the content (label to last line), not the section box:
//   - last section: the page end, so the footer shows too
//   - content fits: centred between the nav pill and the bottom of the frame
//   - content is taller than the screen: its label starts just under the nav pill
function sectionScrollY(section: HTMLElement, wrap: HTMLElement) {
  const box = (section.querySelector('.container-x') ?? section).getBoundingClientRect();
  const top = box.top + window.scrollY;
  const navBottom = wrap.offsetTop + wrap.offsetHeight;
  const viewBottom = window.innerHeight - Math.max(0, wrap.offsetTop - 16); // the pill sits 16px inside the frame
  const gap = 24;
  const under = top - navBottom - gap;
  const end = document.documentElement.scrollHeight - window.innerHeight;

  if (section.id === SECTIONS[SECTIONS.length - 1] && end <= under) return end;
  const spare = viewBottom - navBottom - box.height;
  const y = spare >= gap ? top - navBottom - spare / 2 : under;
  return Math.round(Math.min(Math.max(0, y), end));
}

// Candles (F3) carry the page to another section. Short hops, and clicks while they are
// already flying, scroll smoothly instead.
function goTo(top: () => number, focusEl?: HTMLElement | null) {
  const far = sweeping() || Math.abs(top() - window.scrollY) > window.innerHeight * 0.4;
  // Focus waits for the candles to go: until then the heading may still be hidden for its entrance.
  const swept = far && sweep(() => scrollToTarget(top(), null, true), () => focusEl?.focus({ preventScroll: true }));
  if (!swept) scrollToTarget(top(), focusEl);
}

// Nav: anchor scrolling (S2/S3) and the selected-tab capsule (P7).
export function initNav() {
  const wrap = document.querySelector<HTMLElement>('[data-nav-wrap]');
  const links = document.querySelector<HTMLElement>('[data-nav-links]');
  const indicator = document.querySelector<HTMLElement>('[data-nav-indicator]');
  if (!wrap || !links || !indicator) return;
  const onHome = !!document.querySelector('[data-hero]');
  primeSweep(wrap);

  // S2/S3 — in-page anchors only on the home page.
  document.querySelectorAll<HTMLAnchorElement>('[data-nav-link], [data-to-top]').forEach((a) => {
    a.addEventListener('click', (e) => {
      if (!onHome) return;
      const id = a.dataset.navLink ?? 'top';
      e.preventDefault();
      if (id === 'top') {
        place(null);
        goTo(() => 0, document.getElementById('main'));
        history.replaceState(null, '', location.pathname);
        return;
      }
      const section = document.getElementById(id);
      if (!section) return;
      place(id);
      goTo(() => sectionScrollY(section, wrap), section.querySelector<HTMLElement>('h2'));
      history.replaceState(null, '', `#${id}`);
    });
  });

  // Arriving on a link such as /#about lands in the same place as the nav does.
  const linked = onHome && document.getElementById(location.hash.slice(1));
  const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (linked && SECTIONS.includes(linked.id as (typeof SECTIONS)[number]) && entry?.type === 'navigate') {
    let moved = false;
    const stop = () => { moved = true; };
    for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) {
      window.addEventListener(type, stop, { once: true, passive: true });
    }
    const loaded = new Promise<void>((r) => {
      if (document.readyState === 'complete') r(); else window.addEventListener('load', () => r(), { once: true });
    });
    Promise.all([loaded, document.fonts?.ready]).then(() => {
      if (!moved) scrollToTarget(sectionScrollY(linked, wrap), null, true);
    });
  }

  // P7 — the selected-tab capsule. Its front edge sets off first and the back edge follows,
  // so it stretches like a drop on the way and settles at the new tab's size.
  let active: string | null = null;
  const edge = { left: 0, right: 0 };
  const paint = () => {
    indicator.style.width = `${edge.right - edge.left}px`;
    indicator.style.transform = `translateX(${edge.left}px)`;
  };
  const place = (id: string | null, instant = false) => {
    active = id;
    links.querySelectorAll<HTMLElement>('.nav__link').forEach((l) => {
      const on = l.dataset.navLink === id;
      l.classList.toggle('is-active', on);
      if (on) l.setAttribute('aria-current', 'location'); else l.removeAttribute('aria-current');
    });
    const link = id ? links.querySelector<HTMLElement>(`[data-nav-link="${id}"]`) : null;
    const still = instant || getTier() === 'none';
    // Between two sections there is briefly no tab, so ask the capsule itself whether it is showing.
    const showing = Number(gsap.getProperty(indicator, 'opacity')) > 0.02 && edge.right > 0;
    gsap.to(indicator, { autoAlpha: link ? 1 : 0, duration: still ? 0 : 0.3, ease: 'power2.out', overwrite: true });
    if (!link) return;
    const left = link.offsetLeft;
    const right = left + link.offsetWidth;
    gsap.killTweensOf(edge);
    if (still || !showing) { Object.assign(edge, { left, right }); paint(); return; }
    const forward = left > edge.left;
    const front = { duration: 0.42, ease: 'power3.out', onUpdate: paint };
    const back = { duration: 0.62, ease: 'back.out(1.25)', onUpdate: paint };
    gsap.to(edge, { left, ...(forward ? back : front) });
    gsap.to(edge, { right, ...(forward ? front : back) });
  };
  place(null, true);
  window.addEventListener('resize', () => place(active, true));
  document.fonts?.ready.then(() => place(active, true));

  if (onHome) {
    SECTIONS.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      ScrollTrigger.create({
        trigger: el,
        start: 'top 50%',
        end: 'bottom 50%',
        onToggle: (self) => {
          if (self.isActive) place(id);
          else if (active === id) place(null);
        },
      });
    });
  }
}
