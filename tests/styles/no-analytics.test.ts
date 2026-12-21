import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// D-160: the website counts nothing, and shows no cookie prompt.
const root = join(__dirname, '..', '..');
const src = join(root, 'src');

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (path === join(src, 'app')) return [];
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

describe('the site carries no analytics (D-160)', () => {
  const banned: [string, RegExp][] = [
    ['gtag', /gtag/],
    ['googletagmanager', /googletagmanager/],
    ['data-ga', /data-ga/],
    ['a G- measurement id', /\bG-[A-Z0-9]{8,}\b/],
    ['Cookie choice', /Cookie choice/],
  ];

  for (const [name, pattern] of banned) {
    it(`no file under src/ contains ${name}`, () => {
      const hits = files(src).filter((f) => pattern.test(readFileSync(f, 'utf8')));
      expect(hits.map((f) => relative(root, f))).toEqual([]);
    });
  }

  it('BaseLayout does not import Analytics', () => {
    expect(readFileSync(join(src, 'layouts/BaseLayout.astro'), 'utf8')).not.toMatch(/import\s+Analytics/);
  });
});
