// Phone width (D-152): the rules that fit the app to a phone and to fingers.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { body, css } from './helpers/css';

describe('the phone styles', () => {
  const small = body(css, /@media \(max-width: 760px\) \{\s*\.shell \{ height: 100dvh/);
  const coarse = body(css, /@media \(pointer: coarse\) \{\s*:root \{ --h-ctl: 44px/);

  // Mutation: hide the app below a width again.
  it('never hides the app', () => {
    expect(css).not.toMatch(/\.shell \{ display: none/);
  });
  // Mutation: drop the sheet rule, so a card can open off screen.
  it('pins the note card to the bottom of the screen', () => {
    expect(small).toMatch(/\.focus-frame \.thread \{\s*position: fixed; left: 8px; right: 8px; top: auto; bottom: 8px/);
  });
  // Mutation: let a field fall under 16px, so iOS zooms the page when it takes focus.
  it('keeps every field at 16px for fingers', () => {
    expect(coarse).toMatch(/input, textarea, select \{ font-size: 16px !important; \}/);
  });
  // Mutation: shrink a shared control height, or leave a card's actions behind a hover.
  it('gives fingers 44px targets and shows what hover would', () => {
    expect(coarse).toMatch(/--h-ctl: 44px; --h-nav: 44px; --h-chip: 44px/);
    expect(coarse).toMatch(/\.more, \.st, \.ibtn, \.sh \.ibtn \{ width: 44px; height: 44px; \}/);
    expect(coarse).toMatch(/\.lib-card \.more, \.lib-card \.lib-check[^{]*\{ opacity: 1; \}/);
    expect(coarse).toMatch(/\.pin::after \{[^}]*inset: -9px/);
  });
  // Mutation: keep the pre-phone viewport, so the Android keyboard covers the sheet.
  it('lets the keyboard resize the page', () => {
    expect(readFileSync('src/pages/app/index.astro', 'utf8')).toContain('interactive-widget=resizes-content');
  });
});

describe('card menu button', () => {
  // Mutation: put the 1px ring back on the card's ••• button.
  it('is a fill with no outline ring', () => {
    const rule = css.match(/\n\.scard \.more, \.lib-card \.more \{([^}]*)\}/)?.[1];
    expect(rule).toMatch(/background: var\(--ground\)/);
    expect(rule).not.toMatch(/box-shadow/);
  });
});
