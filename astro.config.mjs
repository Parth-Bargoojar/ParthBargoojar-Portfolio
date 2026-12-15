// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://parthbargoojar.vercel.app',
  integrations: [sitemap()],
  vite: {
    plugins: [tailwindcss()],
    // Keeps -webkit-backdrop-filter in the build: Safari 17 and older need it for the nav glass.
    build: { cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari16.4'] },
  },
  build: { inlineStylesheets: 'always' },
});
