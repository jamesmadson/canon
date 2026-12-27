import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://jamesmadson.github.io',
  base: '/canon',
  // Dev-only: honor an assigned PORT (e.g. from the editor's preview runner)
  // so parallel worktrees don't fight over 4321. No effect on builds.
  server: process.env.PORT ? { port: Number(process.env.PORT) } : undefined,
  integrations: [mdx()],
  // Prune shipped first as "dieter", then as "deter", and the scattered hero
  // lived at /hero-b/ before it became the homepage; keep the old URLs landing
  // somewhere.
  redirects: {
    '/skills/dieter': '/canon/skills/prune/',
    '/skills/deter': '/canon/skills/prune/',
    '/hero-b': '/canon/',
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
