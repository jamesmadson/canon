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
    const steps = band.split('<li class="panel loop-step">').slice(1);
    expect(steps).toHaveLength(3);
    for (const step of steps) expect(step).toMatch(/role="img" aria-label="[^"]{20,}"/);
    const text = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\u00a0/g, ' ').replace(/\s+/g, ' ');
    // Step 1: Solo is selected and the pin is on Team, with the note.
    expect(steps[0]).toMatch(/loop-opt on[^>]*>\s*Solo/);
    expect(steps[0]).toMatch(/loop-opt">\s*Team\s*<span class="loop-pin">MO/);
    expect(text(steps[0])).toContain('Make the Team plan the default.');
    // Step 2: the ask, the reply and the tool name in mono.
    expect(text(steps[1])).toContain('Read the notes on the pricing page and fix them.');
    expect(text(steps[1])).toContain('Changed the default to Team. Added version 4.');
    expect(steps[1]).toMatch(/class="loop-tool mono"[^>]*>canon_notes</);
    // Step 3: version 4 with Team selected, the same pin, and where it came from.
    expect(text(steps[2])).toContain('Version 4');
    expect(text(steps[2])).toContain('From version 3');
    expect(steps[2]).toMatch(/loop-opt on[^>]*>\s*Team\s*<span class="loop-pin">MO/);
    expect(steps[2]).not.toMatch(/loop-opt on[^>]*>\s*Solo/);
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
