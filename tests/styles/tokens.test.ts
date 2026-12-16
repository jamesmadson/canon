import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');
const css = readFileSync(join(root, 'src/styles/global.css'), 'utf8');
const layout = readFileSync(join(root, 'src/layouts/BaseLayout.astro'), 'utf8');

// The site's colours (D-133 replaces the CLAUDE.md table for the site): token, light, dark. The dark values are the app's own.
const TABLE: Array<[string, string, string]> = [
  ['--color-ground', '#FFFFFF', '#151413'],
  ['--color-panel', '#F3F4F5', '#1F1E1C'],
  ['--color-recess', '#E6E8EA', '#2E2D2A'],
  ['--color-fill-2', '#EDEEF0', '#262522'],
  ['--color-ink', '#1A1918', '#EDEBE6'],
  ['--color-ink-soft', '#5C6066', '#A29E96'],
  ['--color-input-border', '#85888D', '#77736B'],
  ['--color-orange', '#007FFF', '#3D9BFF'],
  ['--color-pin', '#0062CC', '#0062CC'],
];

// Every declaration of a token in the file, in order.
function values(token: string): string[] {
  const re = new RegExp(`${token}:\\s*(#[0-9a-fA-F]{6})`, 'g');
  return [...css.matchAll(re)].map((m) => m[1].toUpperCase());
}

// The dark palette as the system's choice, and as the visitor's.
function darkMedia(): string {
  const start = css.indexOf('@media (prefers-color-scheme: dark)');
  return css.slice(start, css.indexOf(':root[data-theme="dark"]', start));
}
function darkChoice(): string {
  const start = css.indexOf(':root[data-theme="dark"] {');
  return css.slice(start, css.indexOf('}', start));
}

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const darkOf = (block: string, token: string) => block.match(new RegExp(`${token}:\\s*(#[0-9a-fA-F]{6})`))![1];

describe('site tokens', () => {
  for (const [token, light, dark] of TABLE) {
    // Mutation: change this token's light hex in global.css to any other value.
    it(`${token} carries the light value ${light}`, () => {
      expect(values(token)).toContain(light);
    });
    // Mutation: change this token's dark hex in either dark block of global.css.
    it(`${token} carries the dark value ${dark} in both dark blocks`, () => {
      for (const block of [darkMedia(), darkChoice()]) expect(block).toMatch(new RegExp(`${token}:\\s*${dark}\\b`, 'i'));
    });
  }

  it('has none of the old near-miss colours', () => {
    // Mutation: reintroduce #ff4b12 anywhere in global.css.
    for (const old of ['#ff4b12', '#ff5c28', '#e9b824', '#f0c441', '#eeede9', '#171814']) {
      expect(css.toLowerCase()).not.toContain(old);
      expect(layout.toLowerCase()).not.toContain(old);
    }
  });
});

describe('dark contrast', () => {
  // Mutation: darken --color-ink-soft or lighten a surface in a dark block until muted text drops under 4.5:1.
  it('keeps muted and body text at 4.5:1 on the ground, panel and recess in dark', () => {
    for (const block of [darkMedia(), darkChoice()]) {
      for (const text of ['--color-ink-soft', '--color-ink']) {
        for (const surface of ['--color-ground', '--color-panel', '--color-recess']) {
          const [t, s] = [darkOf(block, text), darkOf(block, surface)];
          expect(ratio(t, s), `${text} ${t} on ${surface} ${s}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
});

describe('BaseLayout theme', () => {
  it('follows the system and lets a stored choice override it', () => {
    // Mutation: drop the dark media block, the data-theme block, or the head script's storage key.
    expect(layout).not.toContain('data-app-theme');
    expect(layout).toContain('<meta name="color-scheme" content="light dark" />');
    expect(layout).toMatch(/name="theme-color" content="#FFFFFF" \/>/);
    expect(layout).toContain("localStorage.getItem('canon-appearance')");
    expect(css).toMatch(/:root \{\s*\/\*[^*]*\*\/\s*color-scheme: light;/);
    expect(css).toMatch(/@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-theme="light"\]\) \{\s*color-scheme: dark;/);
    expect(css).toMatch(/:root\[data-theme="dark"\] \{\s*color-scheme: dark;/);
  });
});
