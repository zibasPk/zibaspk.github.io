import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://zibaspk.github.io',
  redirects: {
    '/archives': '/blog/',
    '/categories': '/blog/',
    '/tags': '/blog/',
  },
});
