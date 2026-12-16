import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildSite } from '../helpers/buildSite';

let out = '';

// A page's own markup plus every stylesheet it links.
function styleOf(file: string): string {
  const html = readFileSync(file, 'utf8');
  const linked = [...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)].map((m) => m[1].replace(/^\/canon\//, ''));
  return html + linked.map((href) => readFileSync(join(out, href), 'utf8')).join('\n');
}

beforeAll(() => {
  out = buildSite('canon-theme');
}, 240_000);
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('the marketing site follows light and dark', () => {
  const pages = ['index.html', 'skills/index.html', 'skills/lath/index.html', 'roadmap/index.html'];

  // Mutation: remove the prefers-color-scheme dark block or the data-theme dark block from global.css.
  it('has dark rules for the system setting and for a stored dark choice on every site page', () => {
    for (const page of pages) {
      const text = styleOf(join(out, page)).replace(/\s+/g, ' ');
      expect(text, page).toMatch(/@media ?\(prefers-color-scheme: ?dark\) ?\{ ?:root:not\(\[data-theme=["']?light["']?\]\) ?\{[^}]*--color-ground: ?#151413/i);
      expect(text, page).toMatch(/:root\[data-theme=["']?dark["']?\] ?\{[^}]*--color-ground: ?#151413/i);
    }
  });

  // Mutation: change the key the head script reads, or move the script after the stylesheet.
  it('applies the stored choice from canon-appearance in the head, before the page paints', () => {
    for (const page of pages) {
      const html = readFileSync(join(out, page), 'utf8');
      const head = html.slice(0, html.indexOf('</head>'));
      expect(head, page).toContain("localStorage.getItem('canon-appearance')");
      expect(head, page).toContain('<meta name="color-scheme" content="light dark">');
    }
  });

  // Mutation: turn the dot back into a span, or drop its label.
  it('makes the header dot a labelled button beside the home link', () => {
    const html = readFileSync(join(out, 'index.html'), 'utf8');
    expect(html).toMatch(/<button type="button" class="theme-dot" data-theme-dot aria-label="Switch to dark mode">/);
    expect(html).toMatch(/<a class="lockup" href="[^"]*" aria-label="Canon, home">\s*Canon\s*<\/a>/);
    expect(existsSync(join(out, 'app', 'index.html'))).toBe(true);
  });
});
