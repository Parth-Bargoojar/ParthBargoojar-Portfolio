import { gsap } from './motion/gsap';
import { getTier, watchTier, initMotionSwitch } from './motion/tier';
import { startLenis, stopLenis } from './motion/lenis';
import { initNav } from './motion/nav';
import { initGlass } from './motion/glass';
import { initBadge } from './motion/badge';
import { initCharRoll } from './motion/charRoll';
import { initHero } from './motion/hero';
import { initReveals, completePassedReveals } from './motion/reveal';
import { initAvatar } from './motion/avatar';
import { initProjectObjects } from './motion/projectObjects';
import { initTheme } from './lib/theme';
import { initAccent } from './lib/accent';
import { initCopy } from './lib/copy';
import { initSound } from './lib/sound';
import { initCallouts } from './motion/callouts';
import { initCash } from './motion/cash';
import { initCoins } from './canvas/coin';
import { CandleField } from './canvas/candleField';

const root = document.documentElement;

function boot() {
  const tier = getTier();
  initTheme();
  initAccent();
  initCopy();
  initMotionSwitch();
  initSound();

  if (tier === 'full') startLenis();
  initNav();
  initGlass();
  initBadge();
  initCharRoll();

  const hero = initHero();
  if (!hero) {
    // Pages without a hero (404): static candle field, everything visible.
    document.querySelectorAll<HTMLCanvasElement>('[data-candles][data-static]').forEach((c) => {
      new CandleField(c, { interactive: false, lite: tier !== 'full', isStatic: true });
    });
    gsap.set('[data-reveal]', { visibility: 'visible' });
  }
  initReveals();
  initAvatar();
  initCoins();
  initCallouts();
  initCash();
  initProjectObjects();

  watchTier((next) => {
    if (next === 'full') startLenis(); else stopLenis();
    hero?.onTier(next);
  });

  root.classList.add('motion-ready');
  document.fonts?.ready.then(() => completePassedReveals());
  window.addEventListener('load', () => completePassedReveals(), { once: true });
}

boot();
