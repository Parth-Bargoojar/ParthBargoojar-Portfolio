# Parth Bargoojar: portfolio

One page, four blocks (Home · Work · About · Contact), built from `../PLAN.md` (v2, minimal).

- **Stack:** Astro 7 (static) · TypeScript · Tailwind CSS 4 · GSAP 3.15 (ScrollTrigger, SplitText) · Lenis · self-hosted Archivo / Geist / Geist Mono.
- **Content:** every word on the page lives in `src/data/site.ts`, copied from `../content/content.md`. Edit it there.

## Commands

```sh
npm install
npm run dev       # http://localhost:4321
npm run build     # static site in dist/
npm run preview   # serve dist/ locally
npm run check     # type-check
```

## Deploy (Vercel)

Import the `portfolio` folder as a project. Framework preset: **Astro**, build command `npm run build`, output `dist`. If the final domain is not `parthbargoojar.vercel.app`, change `site` in `astro.config.mjs`, `url` in `src/data/site.ts` and the sitemap line in `public/robots.txt`.

## Where things are

| Piece | File |
|---|---|
| Design tokens (colour, type, spacing, motion) | `src/styles/tokens.css` |
| Theme + motion tier set before first paint | `src/layouts/BaseLayout.astro` (inline script) |
| Candlestick hero canvas | `src/scripts/canvas/candleField.ts` |
| Hero intro, parallax, crosshair, pause | `src/scripts/motion/hero.ts` |
| Nav tabs and section jumps | `src/scripts/motion/nav.ts`, `sweep.ts` (candles) |
| Glass nav, face button | `src/scripts/motion/glass.ts`, `badge.ts` |
| Scroll reveals, About highlight, email reveal | `src/scripts/motion/reveal.ts` |
| Work objects and their tricks | `src/components/objects/`, `src/scripts/motion/projectObjects.ts` |
| Portrait, coins, cash | `src/scripts/motion/avatar.ts`, `cash.ts`, `src/scripts/canvas/coin.ts`, `cashRain.ts` |
| Sounds (made in code) | `src/scripts/lib/sound.ts` |
| Favicon and app icons | `node tools/build-icons.mjs` |
| Social preview image | `public/og.png` (1200 × 630) |

## Motion tiers

`html[data-motion]` is `full` (desktop with a mouse), `lite` (phones, tablets) or `none` (the footer "Motion: Off" switch). With `none`, or without JavaScript, all content is shown in its final state.
