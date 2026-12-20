import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const page = (name: string) => {
  const out = execFileSync('node', ['tests/helpers/renderPage.mjs', name], { cwd: root, encoding: 'utf8', maxBuffer: 20_000_000 });
  return out.slice(out.indexOf('\u0001') + 1);
};

let home = '';
beforeAll(() => {
  home = page('index');
}, 240_000);

describe('the tabs hero', () => {
  it('holds a decorative, hidden stage with no layout of its own that can scroll sideways', () => {
    expect(home).toContain('aria-hidden="true" data-scatter data-variant="tabs"');
    expect(home).toContain('data-prompt="Put all my prototypes in Canon, by project."');
    const css = read('src/components/home/HeroVariantStyles.astro');
    expect(css).toContain('clip-path: inset(-700px -50vw 0 -50vw)');
    expect(read('src/components/home/HomeStyles.astro')).toMatch(/overflow-x: clip/);
  });

  it('draw 30 or more tabs and one Canon tab in the tabs hero', () => {
    expect(home.match(/class="btab"/g)!.length).toBeGreaterThanOrEqual(30);
    expect(home.match(/class="btab canon-tab"/g)).toHaveLength(1);
    expect(read('src/components/home/HeroVariantStyles.astro')).toContain('.btab:nth-child(n + 13):not(.canon-tab)');
    expect(read('src/scripts/scatter.ts')).toMatch(/CARDS_WIDE[\s\S]*\[-0\.1,[\s\S]*\[1\.07,/);
  });

  it('opens on eight readable tabs and a real page, then crowds in more tabs before filing', () => {
    const tabs = [...home.matchAll(/<div class="btab"[^>]*>[\s\S]*?<span>([^<]+)<\/span>/g)].map((m) => m[1]);
    expect(tabs.slice(0, 8)).toEqual(['Pricing · Lovable', 'Dashboard · v0', 'Onboarding · Figma Make', 'localhost:5173', 'Today · Claude Code', 'Landing page · Bolt', 'settings-new.zip', 'Profile · Codex']);
    // Each of the first eight names its tool or a local address.
    for (const t of tabs.slice(0, 8)) expect(t).toMatch(/ · |localhost|\.zip/);
    const page = home.slice(home.indexOf('class="bpage"'), home.indexOf('data-card'));
    expect(page).toContain('Simple pricing for small');
    // Plan names are 13px and prices 24px, not display sizes.
    const styles = read('src/components/home/HeroVariantStyles.astro');
    expect(styles).toMatch(/\.pg-plan b \{[^}]*font-size: 13px/);
    expect(styles).toMatch(/\.pg-plan strong \{[^}]*font-size: 24px/);
    expect(page.match(/class="pg-plan[" ]/g)).toHaveLength(3);
    expect(page).toContain('Start a trial');
    expect(home).toContain('fieldnote-pricing.lovable.app');
    const script = read('src/scripts/scatter.ts');
    expect(script).toContain('const CROWD_WIDE = [8,');
    expect(script).toMatch(/CROWD_PHONE = \[4,/);
    expect(script).toMatch(/forced === 'squeeze'/);
  });

  // Mutation: add a left, top, width, height or margin transition, or another curve.
  it('animate only transform and opacity, on the one curve', () => {
    const css = read('src/components/home/HeroVariantStyles.astro');
    const decls = [...css.matchAll(/transition:\s*([^;]+);/g)].map((m) => m[1]);
    expect(decls.length).toBeGreaterThan(3);
    for (const d of decls) {
      for (const part of d.split(/,(?![^(]*\))/)) {
        const [prop, dur, curve] = part.trim().replace(/cubic-bezier\(([^)]*)\)/, 'cubic-bezier($1)').split(/\s+(?![^(]*\))/);
        if (prop === 'none') continue;
        expect(prop).toMatch(/^(transform|opacity)$/);
        expect(Number.parseInt(dur)).toBeLessThanOrEqual(400);
        expect(curve).toBe('cubic-bezier(0.2, 0, 0, 1)');
      }
    }
    expect(css).not.toMatch(/animation:|@keyframes/);
  });

  // Mutation: drop the reduced motion block, or make the first frame the start state in the markup's own styles.
  it('show the final state without script and with reduced motion, and pause off screen and in a hidden tab', () => {
    const css = read('src/components/home/HeroVariantStyles.astro');
    expect(css).toMatch(/\.xcard \{[^}]*opacity: 0/);
    expect(css).toMatch(/\.btab:not\(\.canon-tab\) \.btab-in \{\s*opacity: 0/);
    expect(css).toMatch(/\.sstage\.live:not\(\.is-filed\) \.canon-tab \.btab-in/);
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toMatch(/\.xcard \{\s*display: none !important/);
    expect(reduced).toMatch(/\.canon-tab \.btab-in \{\s*opacity: 1 !important/);
    const script = read('src/scripts/scatter.ts');
    expect(script).toContain("matchMedia('(prefers-reduced-motion: reduce)').matches");
    expect(script).toContain('document.hidden');
    expect(script).toContain('IntersectionObserver');
    expect(script).toMatch(/forced === 'filed' \? 'filed' : forced === 'squeeze' \? 'squeeze' : forced === 'scattered' \|\| forced === 'start' \? 'start' : null/);
    // The states only exist once the page has marked itself as scripted.
    expect(css).not.toMatch(/\n  \.hero-[cd] \.scard \{[^}]*opacity: 0/);
  });
});
