// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'preact/test-utils';

import { ThemeDot } from '../../src/app/themedot';
import { APPEARANCE_KEY } from '../../src/app/lib/appearance';
import { clear, mount } from './helpers/dom';

const root = document.documentElement;
let dark = false;

beforeEach(() => {
  localStorage.clear();
  root.removeAttribute('data-theme');
  dark = false;
  window.matchMedia = ((q: string) => ({
    get matches() { return q.includes('dark') && dark; },
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(clear);

const dot = () => document.querySelector<HTMLButtonElement>('button.mark')!;

describe('the mark dot switches light and dark', () => {
  it('is a named button that offers the other theme', async () => {
    await mount(ThemeDot, {});
    expect(dot().getAttribute('aria-label')).toBe('Switch to dark mode');
  });

  it('a click in light saves and shows dark, and a second click goes back', async () => {
    await mount(ThemeDot, {});
    await act(async () => { dot().click(); });
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(APPEARANCE_KEY)).toBe('dark');
    expect(dot().getAttribute('aria-label')).toBe('Switch to light mode');
    await act(async () => { dot().click(); });
    expect(root.getAttribute('data-theme')).toBe('light');
  });

  it('starts from the system when nothing is saved', async () => {
    dark = true;
    await mount(ThemeDot, {});
    expect(dot().getAttribute('aria-label')).toBe('Switch to light mode');
    await act(async () => { dot().click(); });
    expect(root.getAttribute('data-theme')).toBe('light');
  });
});
