import { toast } from './toast';

// Sounds (F4). All made in code with Web Audio, so there is nothing to download. Off until the
// visitor turns them on; the choice is remembered. Nothing is created before the first sound.
type Ctx = BaseAudioContext;
interface At { ctx: Ctx; out: AudioNode; t: number }

let on = false;
let ctx: AudioContext | null = null;
let master: AudioNode | null = null;
const noises = new WeakMap<Ctx, AudioBuffer>();

// ---- building blocks -----------------------------------------------------------
const noise = (c: Ctx) => {
  let b = noises.get(c);
  if (!b) {
    b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noises.set(c, b);
  }
  return b;
};

function envelope({ ctx: c, out, t }: At, peak: number, attack: number, decay: number) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(out);
  return g;
}

function tone(a: At, freq: number, peak: number, decay: number, to = freq, type: OscillatorType = 'sine') {
  const o = a.ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, a.t);
  if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, a.t + decay);
  o.connect(envelope(a, peak, 0.002, decay));
  o.start(a.t); o.stop(a.t + decay + 0.05);
}

// A short burst of air through a narrow opening: one sheet of paper moving.
function rustle(a: At, freq: number, peak: number, length: number) {
  const s = a.ctx.createBufferSource(), f = a.ctx.createBiquadFilter();
  s.buffer = noise(a.ctx);
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.9;
  s.connect(f).connect(envelope(a, peak, 0.003, length));
  s.start(a.t, Math.random() * 1.5, length + 0.05);
}

// ---- the sounds ----------------------------------------------------------------
// Coin: the uneven overtones of a small metal disc, struck twice.
const clink = (a: At, pitch = 1, level = 1) => {
  for (const [dt, p, l] of [[0, 1, 1], [0.075, 1.06, 0.55]]) {
    const at = { ...a, t: a.t + dt };
    for (const [ratio, gain, decay] of [[1, 0.16, 0.5], [1.51, 0.12, 0.36], [2.32, 0.09, 0.22], [3.37, 0.05, 0.12]]) {
      tone(at, 2350 * pitch * p * ratio, gain * l * level, decay);
    }
    rustle(at, 7000, 0.12 * l * level, 0.012);
  }
};

const thump = (a: At, level = 1) => { tone(a, 150, 0.5 * level, 0.14, 55); rustle(a, 420, 0.28 * level, 0.05); };

// Cash: a thumb running along the edge of the bundle, speeding up as it goes.
const flutter = (a: At, sheets = 13, level = 1) => {
  let t = a.t;
  for (let i = 0; i < sheets; i++) {
    const k = i / sheets;
    rustle({ ...a, t }, 1700 + 2300 * k + Math.random() * 500, (0.34 + 0.22 * k) * level, 0.026);
    t += 0.034 - 0.014 * k;
  }
};

// Ship: air rushing past while the engine rumbles. `from` and `to` are left (-1) to right (1).
const whoosh = (a: At, length: number, from: number, to: number, crest: number, level = 1) => {
  const { ctx: c, t } = a;
  const pan = c.createStereoPanner();
  pan.pan.setValueAtTime(from, t); pan.pan.linearRampToValueAtTime(to, t + length);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.9 * level, t + length * crest);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  pan.connect(g).connect(a.out);

  const air = c.createBufferSource(), band = c.createBiquadFilter();
  air.buffer = noise(c); air.loop = true;
  band.type = 'bandpass'; band.Q.value = 0.8;
  band.frequency.setValueAtTime(260, t);
  band.frequency.exponentialRampToValueAtTime(2300, t + length * crest);
  band.frequency.exponentialRampToValueAtTime(240, t + length);
  air.connect(band).connect(pan);

  const engine = c.createOscillator(), low = c.createBiquadFilter(), eg = c.createGain();
  engine.type = 'sawtooth'; low.type = 'lowpass'; low.frequency.value = 380; eg.gain.value = 0.32;
  engine.frequency.setValueAtTime(58, t);
  engine.frequency.exponentialRampToValueAtTime(128, t + length * crest);
  engine.frequency.exponentialRampToValueAtTime(52, t + length);
  engine.connect(low).connect(eg).connect(pan);
  air.start(t); engine.start(t); air.stop(t + length); engine.stop(t + length);
};

// EVA: two blocks tossed, one landing on each pan, then the verdict: two notes up or two down.
const weigh = (a: At, up: boolean) => {
  const at = (dt: number) => ({ ...a, t: a.t + dt });
  rustle(at(0.04), 1500, 0.22, 0.09);
  thump(at(0.78), 0.65); tone(at(0.78), 294, 0.16, 0.3);
  thump(at(1.12), 0.75); tone(at(1.12), 392, 0.18, 0.3);
  (up ? [587, 880] : [349, 262]).forEach((f, i) => { tone(at(1.5 + i * 0.13), f, 0.24, 0.42); tone(at(1.5 + i * 0.13), f * 2, 0.07, 0.2); });
};

// Times match the animations they belong to.
export const sounds = {
  coin: (a: At) => clink(a, 0.97 + Math.random() * 0.06),
  /** The stack jumps, riffling in the air, and lands bundle by bundle. */
  cash: (a: At) => {
    flutter({ ...a, t: a.t + 0.1 });
    for (let i = 0; i < 4; i++) thump({ ...a, t: a.t + 0.58 + i * 0.07 }, 0.4 + i * 0.1);
  },
  burst: (a: At) => {
    thump({ ...a, t: a.t + 0.24 }, 1.3);
    for (let i = 0; i < 4; i++) flutter({ ...a, t: a.t + 0.26 + i * 0.16 }, 16, 1 - i * 0.2);
  },
  /** A caught bill. Climbs a pentatonic scale while the catches keep coming. */
  catch: (a: At, run = 0) => {
    const notes = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    const pitch = 0.5 * 2 ** (notes[Math.min(run, notes.length - 1)] / 12);
    rustle(a, 2600, 0.3, 0.04);
    tone({ ...a, t: a.t + 0.01 }, 1760 * pitch, 0.3, 0.26);
    tone({ ...a, t: a.t + 0.01 }, 3520 * pitch, 0.1, 0.16);
  },
  land: (a: At) => thump(a, 0.6),
  ship: (a: At) => {
    whoosh({ ...a, t: a.t + 0.12 }, 1.2, -0.1, 1, 0.68);
    whoosh({ ...a, t: a.t + 1.35 }, 1.15, -1, 0, 0.35, 0.7);
  },
  /** The gift envelope: paper, then its coins. */
  gift: (a: At) => {
    flutter({ ...a, t: a.t + 0.1 }, 8, 0.8);
    for (let i = 0; i < 4; i++) clink({ ...a, t: a.t + 0.42 + i * 0.11 }, 1 + i * 0.09, 0.45);
    thump({ ...a, t: a.t + 2.46 }, 0.5);
  },
  /** Crowd Fade: strokes against the tide, the swell, three rising notes, then the swimmers landing. */
  tide: (a: At) => {
    const at = (dt: number) => ({ ...a, t: a.t + dt });
    for (let i = 0; i < 4; i++) rustle(at(0.04 + i * 0.16), 1100 + (i % 2) * 400, 0.2, 0.09);
    rustle(at(0.72), 480, 0.6, 0.7); rustle(at(0.8), 1500, 0.3, 0.55);
    [523, 659, 784].forEach((f, i) => { tone(at(1.16 + i * 0.1), f, 0.2, 0.34); tone(at(1.16 + i * 0.1), f * 2, 0.06, 0.18); });
    for (let i = 0; i < 3; i++) { tone(at(1.82 + i * 0.09), 420 + i * 60, 0.22, 0.1, 150); rustle(at(1.82 + i * 0.09), 1300, 0.28, 0.08); }
  },
  /** Direct: three swipes through the feed, a rattle, the throw, then two messages popping in. */
  unfeed: (a: At) => {
    const at = (dt: number) => ({ ...a, t: a.t + dt });
    [0.16, 0.48, 0.78].forEach((t, i) => rustle(at(t), 1300 + i * 500, 0.3, 0.14));
    for (let i = 0; i < 6; i++) rustle(at(1.1 + i * 0.05), 700, 0.24, 0.02);
    thump(at(1.44), 0.8); tone(at(1.44), 320, 0.2, 0.4, 900);
    [587, 880].forEach((f, i) => { tone(at(1.78 + i * 0.16), f * 0.7, 0.26, 0.09, f); tone(at(1.84 + i * 0.16), f, 0.16, 0.22); });
  },
  gain: (a: At) => weigh(a, true),
  pain: (a: At) => weigh(a, false),
  /** Orders matching: a click and a note for each trade, climbing like the price, then paper. */
  match: (a: At) => {
    [0, 4, 7, 12].forEach((n, i) => {
      const at = { ...a, t: a.t + 0.42 + i * 0.17 };
      rustle(at, 3200, 0.3, 0.014);
      tone(at, 784 * 2 ** (n / 12), 0.26, 0.24);
      tone(at, 1568 * 2 ** (n / 12), 0.09, 0.14);
    });
    flutter({ ...a, t: a.t + 1.46 }, 7, 0.7);
    thump({ ...a, t: a.t + 1.85 }, 0.4);
  },
  /** Sticky notes: lifted off, then patted down one by one. */
  notes: (a: At) => {
    flutter({ ...a, t: a.t + 0.05 }, 6, 0.7);
    for (let i = 0; i < 5; i++) { rustle({ ...a, t: a.t + 0.74 + i * 0.07 }, 900, 0.4, 0.035); tone({ ...a, t: a.t + 0.74 + i * 0.07 }, 210, 0.16, 0.06, 120); }
  },
};

/** Everything goes through one quiet, limited output, so overlapping sounds can't get loud. */
export function output(c: Ctx): AudioNode {
  const g = c.createGain(), limit = c.createDynamicsCompressor();
  g.gain.value = 0.85;
  limit.threshold.value = -14; limit.ratio.value = 8; limit.attack.value = 0.002; limit.release.value = 0.12;
  g.connect(limit).connect(c.destination);
  return g;
}

export function play(name: keyof typeof sounds, run?: number) {
  if (!on || document.hidden) return;
  try {
    if (!ctx) { ctx = new AudioContext(); master = output(ctx); }
    const now = () => sounds[name]({ ctx: ctx!, out: master!, t: ctx!.currentTime + 0.01 }, run);
    if (ctx.state === 'running') now(); else ctx.resume().then(now, () => {});
  } catch { /* no audio here: stay silent */ }
}

// The speaker button in the nav and the switch in the footer do the same thing.
export function initSound() {
  try { on = localStorage.getItem('sound') === 'on'; } catch { /* ignore */ }
  const switches = document.querySelectorAll<HTMLButtonElement>('[data-sound-toggle]');
  const show = () => {
    document.documentElement.dataset.sound = on ? 'on' : 'off';
    switches.forEach((b) => {
      b.setAttribute('aria-pressed', String(on));
      const state = b.querySelector('[data-sound-state]');
      if (state) state.textContent = on ? 'On' : 'Off';
    });
  };
  show();
  switches.forEach((b) => b.addEventListener('click', () => {
    on = !on;
    try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch { /* ignore */ }
    show();
    if (on) play('coin'); else ctx?.suspend().catch(() => {});
    toast(on ? 'Sound on' : 'Sound off');
  }));
}
