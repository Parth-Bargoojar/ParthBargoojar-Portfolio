// All copy comes from content/content.md (v4). Do not add facts here that are not there.

export type ProjectLink = { label: string; href: string };
export type Project = {
  slug: 'boardroom' | 'shagun' | 'voidrush' | 'orderbook' | 'eva';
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
    'Parth Bargoojar is a commerce student in India focused on finance, fintech and Web3, and the builder of Order Book, EVA, BoardRoom, Shagun and VoidRush.',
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

export const projects: Project[] = [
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
    slug: 'boardroom',
    name: 'BoardRoom',
    line: 'A planning-board app set in a cinematic operations room.',
    tech: ['Next.js', 'TypeScript', 'Tailwind CSS', 'Framer Motion', 'Supabase'],
    primary: { label: 'Live', href: 'https://boardroom-studio.vercel.app/' },
    secondary: { label: 'GitHub', href: 'https://github.com/Parth-Bargoojar/BoardRoom' },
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
    slug: 'voidrush',
    name: 'VoidRush',
    line: 'A first-person 3D endless flight game that runs in the browser.',
    tech: ['React', 'Three.js', 'TypeScript', 'Web Audio API'],
    primary: { label: 'Live', href: 'https://getvoidrush.vercel.app/' },
    secondary: { label: 'GitHub', href: 'https://github.com/Parth-Bargoojar/VoidRush' },
  },
];
