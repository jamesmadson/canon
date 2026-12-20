import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// D-161: the sample opens in the app, and /try/ only redirects there.
const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

function files(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const rel = `${dir}/${name}`;
    return statSync(join(root, rel)).isDirectory() ? files(rel) : [rel];
  });
}

describe('/try/ redirects to the sample in the app (D-161)', () => {
  const page = read('public/try/index.html');

  it('is one small static page with a refresh, a link and noindex', () => {
    expect(files('public/try')).toEqual(['public/try/index.html']);
    expect(page).toMatch(/<meta http-equiv="refresh" content="0; ?url=\/canon\/app\/#try">/);
    expect(page).toContain('<a href="/canon/app/#try">Open the sample in the app</a>');
    expect(page).toContain('<meta name="robots" content="noindex">');
    expect(page).toContain('<title>Canon sample</title>');
  });

  it('is linked from nothing under src/', () => {
    for (const f of files('src')) expect(read(f), f).not.toMatch(/['"`(]\.{0,2}\/?(canon\/)?try\/['"`)]/);
  });

  it('is not served by the old hero pages', () => {
    for (const p of ['hero-a', 'hero-c', 'hero-d']) expect(existsSync(join(root, `src/pages/${p}.astro`)), p).toBe(false);
  });
});
