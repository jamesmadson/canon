import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

let html = '';
beforeAll(() => {
  const out = execFileSync('node', ['tests/helpers/renderPage.mjs', 'index'], { cwd: root, encoding: 'utf8', maxBuffer: 20_000_000 });
  html = out.slice(out.indexOf('\u0001') + 1);
}, 120_000);

describe('the note loop band', () => {
  it('has the heading and sits above the Skills band', () => {
    const loop = html.indexOf('Leave a note.');
    expect(loop).toBeGreaterThan(-1);
    expect(html).toContain('Your agent does the rest.');
    expect(loop).toBeLessThan(html.indexOf('Skills for your'));
  });

  it('draws the three steps, each with a text description of its picture', () => {
    const band = html.slice(html.indexOf('id="loop"'), html.indexOf('id="skills"'));
    expect(band.match(/role="img" aria-label="[^"]{20,}"/g)).toHaveLength(3);
    for (const text of ['Make the Team plan the default.', 'Read the notes on the pricing page and fix them.', 'canon_notes', 'Version 4', 'From version 3']) {
      expect(band, text).toContain(text);
    }
  });

  it('draws the pin in the pin blue with white initials', () => {
    const css = read('src/components/home/HomeStyles.astro');
    expect(css).toMatch(/\.loop-pin \{[^}]*background: var\(--color-pin\)[^}]*color: #fff/);
  });

  it('is named in both READMEs', () => {
    expect(read('README.md')).toContain('canon_notes');
    expect(read('cli/README.md')).toContain('canon_notes');
  });
});
