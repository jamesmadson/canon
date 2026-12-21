import { describe, expect, it } from 'vitest';
import { css } from './helpers/css';

/** Every rule in the stylesheet as [selector, declarations]. Media blocks are flattened. */
function rules(source: string): [string, string][] {
  const out: [string, string][] = [];
  for (const m of source.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) out.push([m[1].trim(), m[2]]);
  return out;
}
const all = rules(css);
const specificity = (sel: string) => (sel.match(/\.|\[|:(?!:)/g) ?? []).length;

describe('the board toolbar buttons are never orange when pressed', () => {
  const pressed = all.filter(([sel]) => sel.includes('[aria-pressed="true"]'));

  it('the winning pressed rule for the Pin a note button is ink on a fill', () => {
    const reaching = pressed.filter(([sel]) => sel.split(',').some((s) => /\.toolbar\b/.test(s) && /\.btn\b/.test(s)));
    expect(reaching.length).toBeGreaterThan(0);
    const best = reaching.reduce((a, b) => (specificity(b[0]) >= specificity(a[0]) ? b : a));
    expect(best[1]).toMatch(/background:\s*var\(--raised\)/);
    expect(best[1]).toMatch(/color:\s*var\(--text\)/);
    expect(best[1]).not.toMatch(/accent|255,\s*79,\s*0|FF4F00/i);
  });

  it('no orange pressed rule reaches the toolbar with a higher specificity', () => {
    const best = Math.max(...pressed.filter(([sel]) => /\.toolbar\b/.test(sel) && !/accent/.test(all.find(([s]) => s === sel)![1])).map(([sel]) => specificity(sel)));
    for (const [sel, decl] of pressed) if (/accent/.test(decl) && /\.toolbar/.test(sel)) expect(best, sel).toBeGreaterThan(specificity(sel));
  });
});
