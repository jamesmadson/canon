import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const flat = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;| /g, ' ').replace(/\s+/g, ' ');

let html = '';
beforeAll(() => {
  const out = execFileSync('node', ['tests/helpers/renderPage.mjs', 'index'], { cwd: root, encoding: 'utf8', maxBuffer: 20_000_000 });
  html = out.slice(out.indexOf('\u0001') + 1);
}, 120_000);

const ways = () => html.slice(html.indexOf('id="add"'), html.indexOf('id="find"'));

describe('the hero', () => {
  it('keeps the hero lede to one line', () => {
    expect(read('src/components/home/HeroText.astro')).toContain('Links, zips and agent builds, filed by project on your machine.');
  });
});

describe('the ways in', () => {
  // Mutation: lengthen a card's sentence, or drop a card.
  it('keeps each card to a title and one short sentence', () => {
    const cards = [...ways().matchAll(/<li class="way">\s*<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)];
    expect(cards.map((c) => flat(c[1]).trim())).toEqual(['Ask your agent', 'Paste a link', 'Drop a zip']);
    for (const c of cards) expect(flat(c[2]).trim().split(' ').length, c[2]).toBeLessThanOrEqual(12);
  });

  // Mutation: draw logos again, or drop the list's name.
  it('names the tools as plain text chips, one list on each card', () => {
    const lists = [...ways().matchAll(/<ul class="chips"[^>]*aria-label="Works with"[^>]*>([\s\S]*?)<\/ul>/g)];
    expect(lists).toHaveLength(3);
    expect(flat(lists[0][1])).toMatch(/Claude Code\s+Codex\s+Cursor/);
    expect(ways()).not.toMatch(/<svg|<img/);
  });

  it('says which links cannot be framed', () => {
    expect(flat(ways())).toContain('Claude artifacts and Webflow staging sites do not allow framing, so add those as a zip.');
  });
});
