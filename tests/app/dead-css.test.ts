import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { css } from './helpers/css';

const root = new URL('../../src/app/', import.meta.url).pathname;
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : n.endsWith('.ts') ? [join(dir, n)] : []));
// samples.ts holds the sample prototypes' own HTML and styles, which are not the app's.
const text = walk(root).filter((f) => !f.endsWith('/samples.ts')).map((f) => readFileSync(f, 'utf8')).join('\n');
// Where a class can be named: a class attribute, a plain quoted word list ('arriving', ' alt', 'dense'), or a selector.
const used = new Set<string>();
const take = (list: string) => list.replace(/\$\{[^}]*\}/g, ' ').split(/[\s.]+/).forEach((t) => t && used.add(t));
for (const m of text.matchAll(/class(?:Name)?\s*=\s*\$\{`((?:[^`$]|\$\{[^}]*\})*)`/g)) take(m[1]);
for (const m of text.matchAll(/class(?:Name)?\s*=\s*["']([^"']*)["']/g)) take(m[1]);
for (const m of text.matchAll(/(['"`])([\w -]+)\1/g)) take(m[2]);
for (const m of text.matchAll(/(?:querySelector(?:All)?|closest|matches)\(\s*[`'"]([^`'"]*)[`'"]/g)) for (const c of m[1].matchAll(/\.([a-zA-Z_][\w-]*)/g)) used.add(c[1]);

/** The class names that selectors in a stylesheet mention, with attribute selectors and declarations left out. */
const classesIn = (sheet: string) => {
  let selectors = '';
  let buffer = '';
  for (const ch of sheet.replace(/\/\*[\s\S]*?\*\//g, '')) {
    if (ch === '{') { selectors += `${buffer}\n`; buffer = ''; }
    else if (ch === '}' || ch === ';') buffer = '';
    else buffer += ch;
  }
  return new Set([...selectors.replace(/\[[^\]]*\]/g, '').matchAll(/\.([a-zA-Z_][\w-]*)/g)].map((m) => m[1]));
};
const named = (cls: string) => used.has(cls);

// Classes built from a variable, so the source never spells them out.
const BUILT = /^tint-/;

describe('dead styles', () => {
  it('keeps no rule for a class that no source file uses', () => {
    const dead = [...classesIn(css)].filter((c) => !BUILT.test(c) && !named(c));
    expect(dead).toEqual([]);
  });

  it('keeps no rule for the bars, sheets and chips the simpler app removed', () => {
    const gone = ['viewer-bar', 'hint-bar', 'dotted', 'fback', 'fwell', 'sheet', 'ffront', 'rscroll', 'tg', 'see-all', 'sample', 'lib-sheet', 'ver-chip', 'lib-ver', 'filter-pop', 'boards-note', 'show-board', 'bar-group', 'chip-toggle', 'nav-item', 'lib-table', 'lib-rows'];
    const mentioned = classesIn(css);
    expect(gone.filter((c) => mentioned.has(c))).toEqual([]);
    expect(css).not.toMatch(/\.rail-foot \.me\b/);
  });

  it('keeps no rule for the list view\'s switch in the project bar', () => {
    expect(css).not.toMatch(/\.lib-bar \.seg/);
  });

  it('styles an inline link in Settings like the other inline links', () => {
    expect(css).toMatch(/a\.link\b/);
  });
});
