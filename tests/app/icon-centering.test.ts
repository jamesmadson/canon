import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/app/app.css', 'utf8');

describe('icons sit at the centre of their buttons', () => {
  it('gives icon-only buttons no padding and no nudge on the glyph', () => {
    expect(css).toMatch(/:is\(\.ibtn, \.st, \.more, \.btn\.icon\) \{ padding: 0; \}/);
    expect(css).toMatch(/:is\(\.ibtn, \.st, \.more, \.btn\.icon\) > svg \{ margin: 0; flex: none; \}/);
  });

  it('puts the projects plus in the count column at the size of a count', () => {
    expect(css).toMatch(/\.sh \.ibtn \{ width: 24px; height: 24px; margin-right: -8px; \}/);
  });
});

describe('the prototype name keeps its room in the top bar', () => {
  it('lets the name shrink with an ellipsis and never squeezes the version pill', () => {
    expect(css).toMatch(/\.proto-name \{[^}]*min-width: 0[^}]*text-overflow: ellipsis/);
    expect(css).toMatch(/\.vb-ver \{ display: flex; align-items: center; flex: none;/);
  });

  it('gives the device widths up before the name is cut', () => {
    expect(css).toMatch(/@container \(max-width: 1180px\) \{ \.tb-mid \.w \{ display: none; \}/);
  });
});
