import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(__dirname, '..', '..', 'src/app/app.css'), 'utf8');

describe('pins', () => {
  // Mutation: paint any pin in the brighter blue, or give it ink initials.
  it('are the pin blue with white initials, every kind of pin and the note card initial', () => {
    expect(css).toMatch(/--pin: #0062CC;/);
    for (const sel of ['\\.pin', '\\.pin\\.draft', '\\.pin\\.from-preview', '\\.pin\\.comment']) {
      const rule = css.match(new RegExp(`\\n${sel} \\{([^}]*)\\}`))?.[1];
      expect(rule, sel).toMatch(/background: var\(--pin\); color: #fff;/);
    }
    // The initial in the note card matches the pin it belongs to.
    expect(css.match(/\n\.avatar \{([^}]*)\}/)?.[1]).toMatch(/background: var\(--pin\); color: #fff;/);
    for (const m of css.matchAll(/\n(\.pin[^{\n]*) \{([^}]*)\}/g)) {
      expect(m[2], m[1]).not.toMatch(/background: var\(--accent\)|ink-on-orange/);
    }
  });
});
