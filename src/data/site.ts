// All copy comes from content/content.md (v4). Do not add facts here that are not there.

export type ProjectLink = { label: string; href: string };
export type Project = {
  slug: 'crowdfade' | 'orderbook' | 'eva' | 'shagun' | 'turbinerush' | 'direct' | 'boardroom';
  name: string;
  line: string;
  tech: string[];
  primary: ProjectLink;
  secondary?: ProjectLink;
};

export const site = {
  url: 'https://parthbargoojar.vercel.app',
  name: 'Parth Bargoojar',
  nameLines: ['Parth', 'Bargoojar'],
  role: ['Building what I wish existed.', 'Focused on finance, fintech and Web3.'],
  title: 'Parth Bargoojar: finance, fintech and Web3',
  description:
    'Commerce student in India focused on finance, fintech and Web3. Builder of Crowd Fade, Order Book, EVA, Shagun, TurbineRush, Direct and BoardRoom.',
  location: 'India',
  about:
    "I'm a commerce student in India, focused on core finance. Alongside my studies, I build products around it: a market simulator, a risk tool for everyday decisions and a wedding finance planner. Long term, I aim to work in high finance or build companies of my own.",
  email: 'parthbargoojar.official@gmail.com',
  socials: [
    { label: 'GitHub', href: 'https://github.com/Parth-Bargoojar' },
    { label: 'Instagram', href: 'https://www.instagram.com/parthbargoojar/' },
  ],
  year: 2026,
} as const;

// Most important first: finance work, then the other shipped products. The page numbers rows in this order.
export const projects: Project[] = [
  {
    slug: 'crowdfade',
    name: 'Crowd Fade',
    line: 'A backtested Bitcoin strategy: with the trend, against the crowd.',
    tech: ['TypeScript', 'OpenMarket', 'Binance data'],
    // The PDF lives in public/. The indicator's code is private: don't add it here or to the repo.
    primary: { label: 'PDF', href: '/crowd-fade-4h.pdf' },
  },
  {
    slug: 'orderbook',
    name: 'Order Book',
    line: 'A simulator that shows how buy and sell orders match in a market.',
    tech: ['JavaScript', 'Tailwind CSS', 'GSAP'],
    primary: { label: 'Live', href: 'https://marketmicrostructure.vercel.app/' },
    secondary: { label: 'GitHub', href: 'https://github.com/Parth-Bargoojar/orderbook-simulator' },
  },
  {
    slug: 'eva',
    name: 'EVA',
    line: 'A tool that weighs the upside and downside of everyday choices.',
    tech: ['JavaScript', 'Tailwind CSS', 'GSAP'],
    primary: { label: 'Live', href: 'https://eva-riskengine.vercel.app/' },
    secondary: { label: 'GitHub', href: 'https://github.com/Parth-Bargoojar/EVA-Daily-EV-Risk-Engine' },
  },
  {
    slug: 'shagun',
    name: 'Shagun',
    line: 'A wedding expense and finance planner for Indian families.',
    tech: ['Next.js', 'TypeScript', 'Tailwind CSS'],
    primary: { label: 'Website', href: 'https://getshagun.vercel.app/' },
    secondary: { label: 'App', href: 'https://shagunfinance.vercel.app/' },
  },
  {
    slug: 'turbinerush',
    name: 'TurbineRush',
    line: 'A first-person 3D endless flight game that runs in the browser.',
    tech: ['React', 'Three.js', 'TypeScript', 'Web Audio API'],
    primary: { label: 'Live', href: 'https://turbinerush.vercel.app/' },
    secondary: { label: 'GitHub', href: 'https://github.com/Parth-Bargoojar/TurbineRush' },
  },
  {
    slug: 'direct',
    name: 'Direct',
    line: 'An unofficial app for Instagram DMs, with no Reels and no feed.',
    tech: ['Android', 'Kotlin', 'Jetpack Compose'],
    primary: { label: 'Website', href: 'https://getdirect.vercel.app/' },
    secondary: { label: 'GitHub', href: 'https://github.com/Parth-Bargoojar/Direct-web' },
  },
  {
    slug: 'boardroom',
    name: 'BoardRoom',
    line: 'A planning-board app set in a cinematic operations room.',
    tech: ['Next.js', 'TypeScript', 'Tailwind CSS', 'Framer Motion', 'Supabase'],
    primary: { label: 'Live', href: 'https://boardroom-studio.vercel.app/' },
    secondary: { label: 'GitHub', href: 'https://github.com/Parth-Bargoojar/BoardRoom' },
  },
];
