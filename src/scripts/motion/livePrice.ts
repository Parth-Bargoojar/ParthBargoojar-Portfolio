import { gsap } from './gsap';
import { fetchQuote, lastQuote, type CoinId, type Quote } from '../lib/prices';

const REFRESH_MS = 5000;
const GAP = 3, TRI = 4.2, SPACE = 1.9; // in hundredths of the portrait's width

const name = { btc: 'Bitcoin', sol: 'Solana' };
const money = (coin: CoinId, n: number) => n.toLocaleString('en-US', {
  style: 'currency', currency: 'USD',
  minimumFractionDigits: coin === 'btc' ? 0 : 2, maximumFractionDigits: coin === 'btc' ? 0 : 2,
});

// The price line in a coin's callout (P16): pops in above the label, counts up to the real price,
// and keeps following the market for as long as it is shown.
export function livePrice(call: SVGGElement, button: HTMLElement, still: boolean) {
  const coin = call.dataset.callout as CoinId;
  const line = call.querySelector<SVGGElement>('[data-price]')!;
  const amounts = call.querySelectorAll<SVGTextElement>('[data-amount]');
  const changes = call.querySelectorAll<SVGTextElement>('[data-change]');
  const marks = call.querySelectorAll<SVGPathElement>('[data-mark]');
  const label = button.getAttribute('aria-label') ?? '';
  const at = { value: 0, pop: 0 };
  let shown = false;
  let timer = 0;

  const write = () => amounts.forEach((t) => { t.textContent = money(coin, at.value); });
  const draw = () => {
    line.setAttribute('transform', `translate(0 -10.6) scale(${Math.max(0, at.pop)})`);
    line.style.visibility = at.pop > 0.01 ? 'inherit' : 'hidden';
  };
  draw();

  // Sets the change and centres the line around the final amount, so nothing shifts while it counts.
  const layout = (q: Quote) => {
    const up = q.change >= 0;
    line.dataset.dir = up ? 'up' : 'down';
    changes.forEach((t) => { t.textContent = `${Math.abs(q.change).toFixed(1)}%`; });
    amounts.forEach((t) => { t.textContent = money(coin, q.price); });
    const a = amounts[0].getComputedTextLength(), c = changes[0].getComputedTextLength();
    const left = -(a + GAP + TRI + SPACE + c) / 2;
    amounts.forEach((t) => t.setAttribute('x', String(left + a)));
    marks.forEach((m) => m.setAttribute('transform', `translate(${left + a + GAP + TRI / 2} -2.7) scale(1 ${up ? 1 : -1})`));
    changes.forEach((t) => t.setAttribute('x', String(left + a + GAP + TRI + SPACE)));
    write();
  };

  const tell = (q: Quote) => button.setAttribute('aria-label',
    `${label}. ${name[coin]} is at ${money(coin, q.price)}, ${q.change >= 0 ? 'up' : 'down'} ${Math.abs(q.change).toFixed(1)}% in 24 hours.`);

  const put = (q: Quote | null, delay = 0) => {
    if (!q) return;
    tell(q);
    if (!shown) return;
    layout(q);
    if (still) { at.value = q.price; at.pop = 1; write(); draw(); return; }
    const first = at.pop === 0;
    gsap.to(at, { value: q.price, duration: first ? 1.1 : 0.6, delay, ease: 'power3.out', overwrite: 'auto', onUpdate: write });
    gsap.to(at, { pop: 1, duration: 0.5, delay, ease: 'back.out(2)', overwrite: 'auto', onUpdate: draw });
  };

  const follow = () => {
    fetchQuote(coin).then((q) => put(q));
    timer = window.setTimeout(follow, REFRESH_MS);
  };

  // Ask once as the coins come near, so the price is ready before anyone points at one.
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    fetchQuote(coin).then((q) => put(q));
  }, { rootMargin: '25% 0px' });
  io.observe(button);

  return (on: boolean) => {
    shown = on;
    window.clearTimeout(timer);
    gsap.killTweensOf(at);
    if (on) {
      if (at.pop < 0.05) { at.value = at.pop = 0; draw(); }
      put(lastQuote(coin), still ? 0 : 0.45);
      timer = window.setTimeout(follow, lastQuote(coin) ? 1800 : 0); // let the count finish first
    } else if (still) { at.pop = 0; draw(); } else {
      gsap.to(at, { pop: 0, duration: 0.16, ease: 'power2.in', onUpdate: draw });
    }
  };
}
