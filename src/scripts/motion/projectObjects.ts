import { gsap } from './gsap';
import { getTier } from './tier';
import { play } from '../lib/sound';

// Work objects (W5): one cartoon object per project. Pointing at a row wakes its object;
// pressing the object plays its full trick.
// Order Book timing, shared with its sound (lib/sound.ts, `match`).
const MATCH_AT = 0.42, MATCH_GAP = 0.17, REFILL_AT = 1.45;

// EVA timing, shared with its sounds (lib/sound.ts, `gain` and `pain`).
const PAIN_AT = 0.78, GAIN_AT = 1.12, VERDICT_AT = 1.5;

// Direct timing, shared with its sound (lib/sound.ts, `unfeed`).
const SWIPES = [0.16, 0.48, 0.78], RATTLE_AT = 1.1, THROW_AT = 1.44, REPLY_AT = 1.78;

// Crowd Fade timing, shared with its sound (lib/sound.ts, `tide`).
const SWELL_AT = 0.72, TOSS_AT = 0.82, WIN_AT = 1.16;

type Trick = { hover: (on: boolean) => void; play: () => gsap.core.Timeline; sound?: () => 'gain' | 'pain' };

export function initProjectObjects() {
  const tricks: Record<string, (btn: HTMLElement) => Trick> = { crowdfade: boat, boardroom: table, shagun: envelope, turbinerush: ship, direct: phone, orderbook: orderBook, eva: scale };
  document.querySelectorAll<HTMLButtonElement>('[data-object]').forEach((btn) => {
    if (getTier() === 'none') { btn.disabled = true; return; }
    const trick = tricks[btn.dataset.object!]?.(btn);
    const row = btn.closest<HTMLElement>('[data-row]');
    if (!trick || !row) return;

    let awake = false;
    let tl: gsap.core.Timeline | null = null;
    const wake = (on: boolean) => {
      if (on === awake) return;
      awake = on;
      if (!tl?.isActive()) trick.hover(on);
    };
    row.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') wake(true); });
    row.addEventListener('pointerleave', () => wake(!!row.querySelector(':focus-visible')));
    row.addEventListener('focusin', () => { if (row.querySelector(':focus-visible')) wake(true); });
    row.addEventListener('focusout', () => wake(row.matches(':hover')));
    btn.addEventListener('click', () => {
      if (tl?.isActive()) return;
      tl = trick.play();
      play(trick.sound?.() ?? ({ crowdfade: 'tide', boardroom: 'notes', shagun: 'gift', turbinerush: 'ship', direct: 'unfeed', orderbook: 'match' } as const)[btn.dataset.object as 'boardroom']);
      tl.eventCallback('onComplete', () => trick.hover(awake));
    });
  });
}

const thud = (tl: gsap.core.Timeline, body: Element, at: gsap.Position, depth: number) => tl
  .to(body, { scaleX: 1 + depth * 0.5, scaleY: 1 - depth, duration: 0.07, ease: 'power2.out' }, at)
  .to(body, { scaleX: 1, scaleY: 1, duration: 0.5, ease: 'elastic.out(1, 0.45)' }, '>');

// Boardroom: the notes hop to new places on the board.
function table(btn: HTMLElement): Trick {
  const slots: [number, number][] = JSON.parse(btn.querySelector('svg')!.dataset.slots!);
  const body = btn.querySelector('[data-body]')!;
  const notes = [...btn.querySelectorAll<SVGGElement>('[data-note]')];
  let place = notes.map((n) => Number(n.dataset.note));
  gsap.set(body, { svgOrigin: '0 44' });

  const shuffle = () => {
    // Every note has to move, or the press feels half done.
    let next: number[];
    do { next = gsap.utils.shuffle(slots.map((_, i) => i)).slice(0, notes.length); }
    while (next.some((s, i) => s === place[i]));
    return next;
  };

  return {
    hover(on) {
      notes.forEach((n, i) => gsap.to(n, {
        y: slots[place[i]][1] - (on ? 5 : 0), duration: 0.4, delay: on ? i * 0.045 : 0, ease: 'back.out(2.4)', overwrite: true,
      }));
    },
    play() {
      const next = shuffle();
      const tl = gsap.timeline();
      gsap.killTweensOf(notes);
      thud(tl, body, 0, 0.07);
      notes.forEach((n, i) => {
        const [x, y] = slots[next[i]];
        const peak = Math.min(y, slots[place[i]][1]) - gsap.utils.random(30, 42);
        const at = 0.06 + i * 0.07;
        tl.to(n, { x, duration: 0.68, ease: 'sine.inOut' }, at)
          .to(n, { y: peak, duration: 0.34, ease: 'power2.out' }, at)
          .to(n, { y, duration: 0.34, ease: 'power2.in' }, at + 0.34)
          .to(n, { rotation: i % 2 ? 22 : -22, duration: 0.34, ease: 'power1.out' }, at)
          .to(n, { rotation: 0, duration: 0.34, ease: 'power1.in' }, at + 0.34);
      });
      thud(tl, body, 0.06 + (notes.length - 1) * 0.07 + 0.66, 0.05);
      place = next;
      return tl;
    },
  };
}

// Shagun: the flap opens, the gift slides out, coins spill, and it all tucks back in.
function envelope(btn: HTMLElement): Trick {
  const q = (s: string) => btn.querySelectorAll(s);
  const body = q('[data-body]')[0], flap = q('[data-flap]'), open = q('[data-open]'), seal = q('[data-coin-seal]');
  const a = q('[data-cash-note="a"]'), b = q('[data-cash-note="b"]');
  const minis = [...q('[data-mini]')];
  gsap.set(body, { svgOrigin: '0 37' });
  gsap.set([flap, open], { svgOrigin: '0 -29' });
  gsap.set(open, { scaleY: 0 });
  gsap.set([a, b], { svgOrigin: '0 34' });
  gsap.set(seal, { svgOrigin: '0 0' });

  return {
    hover(on) {
      gsap.to(flap, { scaleY: on ? 0.8 : 1, duration: 0.45, ease: 'back.out(2)', overwrite: true });
      gsap.to(seal, { rotation: on ? -14 : 0, duration: 0.5, ease: 'back.out(3)', overwrite: true });
    },
    play() {
      gsap.killTweensOf([flap, seal]);
      const tl = gsap.timeline();
      tl.to(body, { scaleX: 1.05, scaleY: 0.9, duration: 0.12, ease: 'power2.out' }, 0)
        .to(body, { scaleX: 1, scaleY: 1, duration: 0.6, ease: 'elastic.out(1, 0.45)' }, 0.12)
        .to(flap, { scaleY: 0, duration: 0.14, ease: 'power1.in' }, 0.08)
        .set(flap, { autoAlpha: 0 }, 0.22)
        .set(open, { autoAlpha: 1 }, 0.22)
        .to(open, { scaleY: 1, duration: 0.4, ease: 'back.out(1.8)' }, 0.22)
        .to(seal, { rotation: 0, scaleX: -1, duration: 0.3, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 0.2)
        .to(a, { y: -33, x: -9, rotation: -8, duration: 0.6, ease: 'back.out(1.7)' }, 0.32)
        .to(b, { y: -19, x: 8, rotation: 6, duration: 0.6, ease: 'back.out(1.7)' }, 0.42);
      minis.forEach((m, i) => {
        const side = i - (minis.length - 1) / 2;
        const at = 0.4 + i * 0.05;
        tl.set(m, { x: side * 6, y: -12, autoAlpha: 1 }, at)
          .to(m, { x: side * 27, duration: 1, ease: 'none' }, at)
          .to(m, { y: -74 + Math.abs(side) * 9, duration: 0.42, ease: 'power2.out' }, at)
          .to(m, { y: 40, duration: 0.58, ease: 'power2.in' }, at + 0.42)
          .to(m, { scaleX: -1, duration: 0.2, repeat: 4, yoyo: true, ease: 'sine.inOut' }, at)
          .to(m, { autoAlpha: 0, duration: 0.16 }, at + 0.84)
          .set(m, { scaleX: 1 }, at + 1.02);
      });
      tl.to([b, a], { y: 0, x: 0, rotation: 0, duration: 0.36, ease: 'power2.in', stagger: 0.07 }, 1.75)
        .to(open, { scaleY: 0, duration: 0.16, ease: 'power1.in' }, 2.16)
        .set(open, { autoAlpha: 0 }, 2.32)
        .set(flap, { autoAlpha: 1 }, 2.32)
        .to(flap, { scaleY: 1, duration: 0.2, ease: 'power2.out' }, 2.32);
      return thud(tl, body, 2.46, 0.06);
    },
  };
}

// TurbineRush: the ship crouches, blasts off past the edge of the screen and flies back in.
function ship(btn: HTMLElement): Trick {
  const craft = btn.querySelector<SVGGElement>('[data-ship]')!;
  const flame = btn.querySelector<SVGGElement>('[data-flame]')!;
  const puffs = btn.querySelectorAll('[data-puff]');
  gsap.set(craft, { svgOrigin: '0 0' });
  gsap.set(flame, { svgOrigin: '-45 4.6', scaleX: 0 });
  let idle: gsap.core.Timeline | null = null;
  const burn = (power: number, duration = 0.2) => gsap.to(flame, { autoAlpha: power ? 1 : 0, scaleX: power, duration, ease: 'power2.out', overwrite: true });

  return {
    hover(on) {
      idle?.kill();
      if (!on) {
        burn(0);
        gsap.to(craft, { x: 0, y: 0, rotation: 0, duration: 0.5, ease: 'power3.out', overwrite: true });
        return;
      }
      burn(0.62);
      idle = gsap.timeline()
        .to(craft, { x: 4, y: -3, duration: 0.4, ease: 'power3.out', overwrite: 'auto' })
        .to(craft, { y: 2, rotation: 1.5, duration: 0.8, ease: 'sine.inOut', yoyo: true, repeat: -1 })
        .to(flame, { scaleX: 0.8, duration: 0.09, ease: 'none', yoyo: true, repeat: -1 }, 0.4);
    },
    play() {
      idle?.kill();
      gsap.killTweensOf([craft, flame]);
      const box = btn.getBoundingClientRect();
      const unit = 128 / box.width; // screen px to drawing units
      const out = (innerWidth - box.left + 80) * unit;
      const back = -(box.right + 80) * unit;
      const tl = gsap.timeline();
      tl.set(flame, { autoAlpha: 1 }, 0)
        .to(craft, { x: -12, y: 3, rotation: -5, duration: 0.34, ease: 'power2.out' }, 0)
        .to(flame, { scaleX: 0.5, duration: 0.3 }, 0)
        .to(craft, { y: '+=1.6', duration: 0.04, repeat: 5, yoyo: true, ease: 'none' }, 0.34)
        .to(flame, { scaleX: 1.7, duration: 0.14, ease: 'power3.out' }, 0.5)
        .to(craft, { x: out, duration: 0.62, ease: 'power3.in' }, 0.5)
        .to(craft, { y: -out * 0.07, rotation: -6, duration: 0.62, ease: 'power2.in' }, 0.5)
        .set(puffs, { autoAlpha: 1, scale: 0.3, x: 0, y: 0, transformOrigin: '50% 50%' }, 0.52)
        .to(puffs, {
          x: (i) => [-16, -4, 10, -24][i], y: (i) => [4, 10, 3, -5][i], scale: (i) => [1.3, 1, 0.8, 0.7][i],
          duration: 0.6, ease: 'power3.out', stagger: 0.03,
        }, 0.52)
        .to(puffs, { autoAlpha: 0, scale: 0.2, duration: 0.4, ease: 'power2.in', stagger: 0.05 }, 0.95)
        // Back in from the left, braking into place.
        .set(craft, { x: back, y: 14, rotation: 4 }, 1.4)
        .set(flame, { scaleX: 1.3 }, 1.4)
        .to(craft, { x: 0, duration: 1.15, ease: 'back.out(0.9)' }, 1.4)
        .to(craft, { y: 0, rotation: 0, duration: 1.15, ease: 'power2.out' }, 1.4)
        .to(flame, { scaleX: 0, duration: 0.5, ease: 'power2.in' }, 1.9)
        .set(flame, { autoAlpha: 0 }, 2.4);
      return tl;
    },
  };
}

// Crowd Fade: the swimmers push the boat back, until the tide comes in, carries the boat over the
// swell and tosses them out of its way.
function boat(btn: HTMLElement): Trick {
  // The boat and each swimmer are two parts, a sticker edge and a drawing; they move together.
  const craft = btn.querySelectorAll('[data-boat]');
  const sea = btn.querySelectorAll('[data-sea]');
  const swimmers = [0, 1, 2].map((i) => btn.querySelectorAll(`[data-swimmer="${i}"]`));
  const arms = swimmers.map((s) => [...s].map((part) => part.querySelector('[data-arm]')!));
  const minis = [...btn.querySelectorAll('[data-mini]')];
  gsap.set(craft, { svgOrigin: '0 26' });
  gsap.set(sea, { svgOrigin: '0 43' });
  swimmers.forEach((s) => gsap.set(s, { svgOrigin: '0 6' }));
  gsap.set(arms.flat(), { svgOrigin: '-4 8' });
  let idle: gsap.core.Timeline | null = null;
  const paddle = (tl: gsap.core.Timeline, stroke: number, repeat: number) => arms.forEach((a, i) =>
    tl.to(a, { rotation: 48, duration: stroke, ease: 'sine.inOut', yoyo: true, repeat }, i * stroke * 0.5));

  return {
    hover(on) {
      idle?.kill();
      if (!on) {
        gsap.to([...craft, ...arms.flat()], { y: 0, rotation: 0, duration: 0.5, ease: 'power3.out', overwrite: true });
        return;
      }
      idle = gsap.timeline();
      idle.to(craft, { y: -3, rotation: -4, duration: 0.45, ease: 'power2.out', overwrite: 'auto' }, 0)
        .to(craft, { y: 1, rotation: 3, duration: 0.85, ease: 'sine.inOut', yoyo: true, repeat: -1 }, 0.45);
      paddle(idle, 0.3, -1);
    },
    play() {
      idle?.kill();
      gsap.killTweensOf([...craft, ...arms.flat()]);
      const tl = gsap.timeline();
      // The crowd pushes, and for a moment it works.
      paddle(tl, 0.11, 5);
      tl.to(craft, { x: -7, y: 0, rotation: -5, duration: 0.6, ease: 'power2.out' }, 0);
      swimmers.forEach((s, i) => tl.to(s, { x: -9 - i * 2, duration: 0.6, ease: 'power1.out' }, i * 0.03));

      // The tide comes in.
      tl.to(sea, { scaleY: 1.42, duration: 0.3, ease: 'power2.out' }, SWELL_AT)
        .to(sea, { scaleY: 1, duration: 1.2, ease: 'elastic.out(1, 0.4)' }, SWELL_AT + 0.34)
        .to(craft, { x: 32, duration: 0.6, ease: 'power3.out' }, SWELL_AT)
        .to(craft, { y: -15, rotation: -15, duration: 0.3, ease: 'power2.out' }, SWELL_AT)
        .to(craft, { y: 0, rotation: 7, duration: 0.32, ease: 'power2.in' }, SWELL_AT + 0.3)
        .to(craft, { rotation: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)' }, SWELL_AT + 0.62)
        .to(craft, { x: 0, duration: 0.8, ease: 'sine.inOut' }, SWELL_AT + 0.62);

      swimmers.forEach((s, i) => {
        const at = TOSS_AT + i * 0.09;
        tl.to(s, { y: -44 - (i % 2) * 9, duration: 0.5, ease: 'power2.out' }, at)
          .to(s, { x: 0, duration: 1, ease: 'none' }, at)
          .to(s, { rotation: 360, duration: 1, ease: 'sine.inOut' }, at)
          .to(s, { y: 5, duration: 0.5, ease: 'power2.in' }, at + 0.5)
          .set(s, { rotation: 0 }, at + 1)
          .to(s, { y: 0, duration: 0.6, ease: 'back.out(2.4)' }, at + 1.06);
      });
      minis.forEach((m, i) => {
        const at = WIN_AT + i * 0.1;
        tl.set(m, { autoAlpha: 1, x: 0, y: 0, scale: 0.3, transformOrigin: '50% 50%' }, at)
          .to(m, { scale: 1.1, duration: 0.2, ease: 'back.out(3)' }, at)
          .to(m, { y: -30 - (i % 2) * 8, duration: 0.8, ease: 'power2.out' }, at)
          .to(m, { scale: 0, duration: 0.2, ease: 'power2.in' }, at + 0.62)
          .set(m, { autoAlpha: 0 }, at + 0.84);
      });
      return tl;
    },
  };
}

// Direct: the feed takes over the screen, one reel after another, until the phone shakes it off and
// throws it out. Then the messages come back.
function phone(btn: HTMLElement): Trick {
  const page = Number(btn.querySelector('svg')!.dataset.page);
  const body = btn.querySelector('[data-body]')!;
  const strip = btn.querySelector('[data-strip]')!;
  const kicked = btn.querySelector('[data-kicked]')!;
  const lines = btn.querySelectorAll('[data-line]');
  const dots = btn.querySelectorAll('[data-dot]');
  const hearts = [...btn.querySelectorAll('[data-heart]')];
  // Each bubble is two parts, its sticker edge and its drawing; they move together.
  const bubbles = [0, 1].map((i) => [...btn.querySelectorAll<SVGGElement>(`[data-bubble="${i}"]`)]);
  gsap.set(body, { svgOrigin: '0 40' });
  gsap.set(kicked, { svgOrigin: '0 0' });
  bubbles.forEach((b) => gsap.set(b, { svgOrigin: b[0].dataset.origin }));
  let typing: gsap.core.Timeline | null = null;
  const settle = () => { typing?.kill(); gsap.to(dots, { y: 0, duration: 0.2, overwrite: true }); };

  return {
    hover(on) {
      settle();
      bubbles.forEach((b, i) => gsap.to(b, { scale: on ? 1.08 : 1, rotation: on ? (i ? 4 : -4) : 0, duration: 0.45, delay: on ? i * 0.07 : 0, ease: 'back.out(2.6)', overwrite: true }));
      // Someone is typing for as long as someone is looking.
      if (on) typing = gsap.timeline({ repeat: -1, repeatDelay: 0.35, delay: 0.2 }).to(dots, { y: -3.4, duration: 0.2, ease: 'sine.inOut', yoyo: true, repeat: 1, stagger: 0.12 });
    },
    play() {
      settle();
      gsap.killTweensOf(bubbles.flat());
      const tl = gsap.timeline();
      thud(tl, body, 0, 0.06);
      bubbles.forEach((b, i) => tl.to(b, { scale: 0, rotation: 0, duration: 0.2, ease: 'back.in(1.6)' }, i * 0.05).set(b, { autoAlpha: 0 }, 0.2 + i * 0.05));
      tl.set(strip, { autoAlpha: 1, y: page }, 0.1);
      SWIPES.forEach((at, i) => tl.to(strip, { y: -page * i, duration: 0.24, ease: 'power3.out' }, at));
      tl.set(lines, { scale: 0, transformOrigin: '50% 50%' }, 0.7);

      tl.to(body, { rotation: 3.5, duration: 0.05, ease: 'sine.inOut' }, RATTLE_AT)
        .to(body, { rotation: -3.5, duration: 0.05, repeat: 4, yoyo: true, ease: 'sine.inOut' }, RATTLE_AT + 0.05)
        .to(body, { rotation: -9, duration: 0.05, ease: 'power2.out' }, THROW_AT - 0.04)
        .to(body, { rotation: 0, duration: 0.7, ease: 'elastic.out(1, 0.4)' }, THROW_AT + 0.02)
        .set(strip, { autoAlpha: 0 }, THROW_AT)
        .set(kicked, { autoAlpha: 1, x: 0, y: -6, rotation: 0, scale: 1 }, THROW_AT)
        .to(kicked, { x: 78, duration: 0.95, ease: 'none' }, THROW_AT)
        .to(kicked, { y: -58, duration: 0.4, ease: 'power2.out' }, THROW_AT)
        .to(kicked, { y: 52, duration: 0.55, ease: 'power2.in' }, THROW_AT + 0.4)
        .to(kicked, { rotation: 400, scale: 0.55, duration: 0.95, ease: 'none' }, THROW_AT)
        .to(kicked, { autoAlpha: 0, duration: 0.16 }, THROW_AT + 0.79)
        .to(lines, { scale: 1, duration: 0.4, ease: 'back.out(2.2)', stagger: 0.06 }, THROW_AT + 0.12);

      bubbles.forEach((b, i) => {
        const at = REPLY_AT + i * 0.16;
        tl.set(b, { autoAlpha: 1 }, at).to(b, { scale: 1, duration: 0.55, ease: 'back.out(2.6)' }, at);
      });
      hearts.forEach((h, i) => {
        const at = REPLY_AT + 0.34 + i * 0.09;
        tl.set(h, { autoAlpha: 1, x: 0, y: 0, scale: 0.3, transformOrigin: '50% 50%' }, at)
          .to(h, { scale: 1, duration: 0.2, ease: 'back.out(3)' }, at)
          .to(h, { x: (i - 1) * 11, y: -26 - (i % 2) * 9, duration: 0.75, ease: 'power2.out' }, at)
          .to(h, { scale: 0, duration: 0.2, ease: 'power2.in' }, at + 0.58)
          .set(h, { autoAlpha: 0 }, at + 0.8);
      });
      return tl;
    },
  };
}

// Order Book: buy and sell orders run into the spine and match. Every match tosses a coin, and the
// trades print new candles, which pop up out of the page. Then a fresh set of orders comes in.
function orderBook(btn: HTMLElement): Trick {
  const body = btn.querySelector('[data-body]')!;
  const bids = [...btn.querySelectorAll<SVGGElement>('[data-bid]')];
  const asks = [...btn.querySelectorAll<SVGGElement>('[data-ask]')];
  const minis = [...btn.querySelectorAll<SVGGElement>('[data-mini]')];
  // Each candle is two parts, its sticker edge and its drawing; they move together.
  const sticks = [0, 1, 2].map((i) => [...btn.querySelectorAll<SVGGElement>(`[data-stick="${i}"]`)]);
  gsap.set(body, { svgOrigin: '0 40' });
  gsap.set([...bids, ...asks], { svgOrigin: '0 0' }); // the spine, in the pages' own plane
  sticks.forEach((s) => gsap.set(s, { svgOrigin: s[0].dataset.origin }));
  const size = [...bids, ...asks].map(() => 1);
  const height = [1, 1, 1];

  return {
    hover(on) {
      [...bids, ...asks].forEach((o, i) => gsap.to(o, { scaleX: size[i] * (on ? 1.1 : 1), duration: 0.4, delay: on ? (i % 4) * 0.04 : 0, ease: 'back.out(2)', overwrite: true }));
      sticks.forEach((s, i) => gsap.to(s, { scaleY: height[i] * (on ? 1.14 : 1), duration: 0.45, delay: on ? 0.05 + i * 0.06 : 0, ease: 'back.out(2.6)', overwrite: true }));
    },
    play() {
      gsap.killTweensOf([...bids, ...asks, ...sticks.flat()]);
      const tl = gsap.timeline();
      tl.to(body, { scaleX: 1.04, scaleY: 0.92, duration: 0.1, ease: 'power2.out' }, 0)
        .to(body, { scaleX: 1, scaleY: 1, duration: 0.5, ease: 'elastic.out(1, 0.45)' }, 0.1);
      // The old candles fold back into the book.
      sticks.forEach((s, i) => tl.to(s, { scaleY: 0, duration: 0.2, ease: 'back.in(1.6)' }, i * 0.04).set(s, { autoAlpha: 0 }, 0.2 + i * 0.04));

      bids.forEach((bid, i) => {
        const hit = MATCH_AT + i * MATCH_GAP;
        tl.to([bid, asks[i]], { scaleX: 0, duration: 0.24, ease: 'power3.in' }, hit - 0.24)
          .set([bid, asks[i]], { autoAlpha: 0 }, hit);
        const coin = minis[i];
        const side = i % 2 ? 1 : -1;
        tl.set(coin, { autoAlpha: 1, x: 0, y: 0, scale: 0.4 }, hit)
          .to(coin, { scale: 1, duration: 0.14, ease: 'back.out(3)' }, hit)
          .to(coin, { x: side * (16 + i * 5), duration: 0.8, ease: 'none' }, hit)
          .to(coin, { y: -52 - i * 4, duration: 0.36, ease: 'power2.out' }, hit)
          .to(coin, { y: 26, duration: 0.44, ease: 'power2.in' }, hit + 0.36)
          .to(coin, { scaleX: -1, duration: 0.16, repeat: 4, yoyo: true, ease: 'sine.inOut' }, hit + 0.14)
          .to(coin, { autoAlpha: 0, duration: 0.14 }, hit + 0.68);
      });

      // Three trades in, the candles start to print, each a little different from last time.
      sticks.forEach((s, i) => {
        height[i] = gsap.utils.random(0.82, 1.16);
        const at = MATCH_AT + (i + 1) * MATCH_GAP + 0.05;
        tl.set(s, { autoAlpha: 1 }, at).to(s, { scaleY: height[i], duration: 0.6, ease: 'back.out(2.8)' }, at);
      });
      // New orders queue up from the spine outwards.
      [...bids, ...asks].forEach((o, i) => {
        size[i] = gsap.utils.random(0.62, 1.08);
        const at = REFILL_AT + (i % 4) * 0.07;
        tl.set(o, { autoAlpha: 1 }, at).to(o, { scaleX: size[i], duration: 0.42, ease: 'back.out(1.8)' }, at);
      });
      return thud(tl, body, REFILL_AT + 0.4, 0.035);
    },
  };
}

// EVA: both blocks are tossed off the balance, land one after the other, and the heavier side wins.
// One angle drives everything: the beam turns, and the pans hang straight from its ends.
function scale(btn: HTMLElement): Trick {
  const svg = btn.querySelector('svg')!;
  const pivot = Number(svg.dataset.pivot), arm = Number(svg.dataset.arm);
  const body = btn.querySelector('[data-body]')!;
  const beams = btn.querySelectorAll('[data-beam]');
  // Side 0 is the pain, 1 the gain. Each has two parts, its sticker edge and its drawing.
  const pans = [0, 1].map((i) => btn.querySelectorAll(`[data-pan="${i}"]`));
  const loads = [0, 1].map((i) => [...btn.querySelectorAll<SVGGElement>(`[data-load="${i}"]`)]);
  const minis = [0, 1].map((i) => [...btn.querySelectorAll<SVGGElement>(`[data-mini="${i}"]`)]);
  let verdict = Number(svg.dataset.rest); // degrees; more than 0 means the gain is heavier
  const tilt = { a: verdict };
  const place = () => {
    const t = (tilt.a * Math.PI) / 180;
    beams.forEach((b) => b.setAttribute('transform', `translate(0 ${pivot}) rotate(${tilt.a})`));
    pans.forEach((parts, i) => {
      const d = i ? arm : -arm;
      parts.forEach((p) => p.setAttribute('transform', `translate(${d * Math.cos(t)} ${pivot + d * Math.sin(t)})`));
    });
  };
  gsap.set(body, { svgOrigin: '0 42' });
  loads.forEach((l) => gsap.set(l, { svgOrigin: '0 30' }));

  return {
    sound: () => (verdict > 0 ? 'gain' : 'pain'),
    hover(on) {
      // Second thoughts: it leans the other way for as long as someone is looking.
      gsap.to(tilt, { a: on ? verdict * -0.6 : verdict, duration: 1.3, ease: 'elastic.out(1, 0.45)', overwrite: true, onUpdate: place });
    },
    play() {
      verdict = gsap.utils.random(7, 12) * (Math.random() < 0.6 ? 1 : -1);
      gsap.killTweensOf(tilt);
      const tl = gsap.timeline();
      thud(tl, body, 0, 0.06);
      const swing = (a: number, at: number, duration: number, ease: string) => tl.to(tilt, { a, duration, ease, onUpdate: place }, at);
      swing(0, 0.06, 0.6, 'back.out(3)');
      swing(-13, PAIN_AT, GAIN_AT - PAIN_AT, 'back.out(1.6)');
      swing(verdict, GAIN_AT, 1.3, 'elastic.out(1, 0.38)');

      [PAIN_AT, GAIN_AT].forEach((land, i) => {
        const up = (land - 0.04) * 0.5;
        tl.to(loads[i], { y: i ? -56 : -44, duration: up, ease: 'power2.out' }, 0.04)
          .to(loads[i], { y: 0, duration: up, ease: 'power2.in' }, 0.04 + up)
          .to(loads[i], { rotation: i ? 360 : -360, duration: up * 2, ease: 'sine.inOut' }, 0.04)
          .set(loads[i], { rotation: 0 }, land)
          .to(loads[i], { scaleX: 1.12, scaleY: 0.84, y: 1.6, duration: 0.07, ease: 'power2.out' }, land)
          .to(loads[i], { scaleX: 1, scaleY: 1, y: 0, duration: 0.45, ease: 'elastic.out(1, 0.45)' }, land + 0.07);
      });

      // The heavier side says so.
      minis[verdict > 0 ? 1 : 0].forEach((m, i) => {
        const at = VERDICT_AT + i * 0.08;
        tl.set(m, { autoAlpha: 1, x: 0, y: 0, scale: 0.3 }, at)
          .to(m, { scale: 1, duration: 0.2, ease: 'back.out(3)' }, at)
          .to(m, { x: (i - 1) * 9, y: -30 - (i % 2) * 8, duration: 0.8, ease: 'power2.out' }, at)
          .to(m, { scale: 0, duration: 0.22, ease: 'power2.in' }, at + 0.62)
          .set(m, { autoAlpha: 0 }, at + 0.85);
      });
      return tl;
    },
  };
}
