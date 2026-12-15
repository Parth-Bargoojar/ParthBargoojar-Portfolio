// Live coin prices from Coinbase's public market data (no key, no cookies).
// If it can't be reached the callers simply show no price; nothing is ever made up.
export type CoinId = 'btc' | 'sol';
export interface Quote { price: number; change: number } // USD, and % against 24 hours ago

const FRESH = 5_000; // the feed itself is cached for 5s
const USABLE = 120_000; // an older price is not "now" any more
const TIMEOUT = 5_000;

const saved = new Map<CoinId, { at: number; quote: Quote }>();
const pending = new Map<CoinId, Promise<Quote | null>>();

/** The last known price, if it is recent enough to still call current. */
export function lastQuote(coin: CoinId, maxAge = USABLE): Quote | null {
  const s = saved.get(coin);
  return s && Date.now() - s.at < maxAge ? s.quote : null;
}

export function fetchQuote(coin: CoinId): Promise<Quote | null> {
  const fresh = lastQuote(coin, FRESH);
  if (fresh) return Promise.resolve(fresh);
  const running = pending.get(coin);
  if (running) return running;

  const job = (async () => {
    const stop = new AbortController();
    const timer = window.setTimeout(() => stop.abort(), TIMEOUT);
    try {
      const res = await fetch(`https://api.exchange.coinbase.com/products/${coin.toUpperCase()}-USD/stats`, {
        signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
      });
      if (!res.ok) throw new Error(String(res.status));
      const { last, open } = await res.json();
      const price = Number(last), from = Number(open);
      if (!(price > 0) || !(from > 0)) throw new Error('bad data');
      const quote = { price, change: (price / from - 1) * 100 };
      saved.set(coin, { at: Date.now(), quote });
      return quote;
    } catch {
      return lastQuote(coin);
    } finally {
      window.clearTimeout(timer);
      pending.delete(coin);
    }
  })();
  pending.set(coin, job);
  return job;
}
