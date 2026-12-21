import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { body, css } from './helpers/css';

const read = (f: string) => readFileSync(new URL(`../../src/app/${f}`, import.meta.url), 'utf8');

describe('the final fixes, in the source', () => {
  it('opens the Brief popover below its button in the top bar, inside the window', () => {
    const rule = body(css, /\.focus \.topbar \.bar-note \.bar-pop\s*\{/);
    expect(rule).toMatch(/top:\s*calc\(100% \+ 8px\)/);
    expect(rule).toMatch(/bottom:\s*auto/);
    expect(rule).toMatch(/right:\s*0/);
    expect(rule).toMatch(/left:\s*auto/);
    expect(rule).toMatch(/transform:\s*none/);
  });

  it('keeps the board inspector Open buttons off the solid primary style', () => {
    const src = read('canvas.ts');
    expect(src).not.toMatch(/class="btn primary"/);
  });

  it('gives the board bar the grid view spacing', () => {
    expect(body(css, /^\.board-bar\s*\{/m)).toMatch(/padding:\s*24px 24px 16px/);
  });

  it('settings does not repeat Install Canon as a section heading', () => {
    expect(read('settings.ts')).not.toContain('<h4 id="set-install">');
  });
});
