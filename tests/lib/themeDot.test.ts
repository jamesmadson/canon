// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flip, showingDark, startThemeDot } from '../../src/scripts/themeDot';

function systemIs(dark: boolean) {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('prefers-color-scheme: dark') ? dark : false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

let stop = () => {};
beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  document.head.innerHTML = '<meta name="theme-color" content="#FFFFFF">';
  document.body.innerHTML = '<button type="button" data-theme-dot aria-label="Switch to dark mode"></button>';
});
afterEach(() => {
  stop();
  delete (document as { startViewTransition?: unknown }).startViewTransition;
});

const dot = () => document.querySelector('[data-theme-dot]')!;
const meta = () => document.querySelector('meta[name="theme-color"]')!.getAttribute('content');

describe('the header dot', () => {
  // Mutation: flip to a fixed theme instead of the one not showing.
  it('turns a light system to dark, stores it, and relabels itself', () => {
    systemIs(false);
    stop = startThemeDot();
    expect(dot().getAttribute('aria-label')).toBe('Switch to dark mode');
    (dot() as HTMLButtonElement).click();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('canon-appearance')).toBe('dark');
    expect(dot().getAttribute('aria-label')).toBe('Switch to light mode');
    expect(meta()).toBe('#151413');
    (dot() as HTMLButtonElement).click();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('canon-appearance')).toBe('light');
    expect(meta()).toBe('#FFFFFF');
  });

  // Mutation: read only data-theme and ignore the system.
  it('reads a dark system with no choice as dark, so the first press goes light', () => {
    systemIs(true);
    stop = startThemeDot();
    expect(showingDark(document, window)).toBe(true);
    expect(dot().getAttribute('aria-label')).toBe('Switch to light mode');
    flip();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  // Mutation: always call startViewTransition, or never.
  it('uses a view transition unless motion is reduced', () => {
    systemIs(false);
    const vt = vi.fn((cb: () => void) => cb());
    (document as { startViewTransition?: unknown }).startViewTransition = vt;
    flip();
    expect(vt).toHaveBeenCalledTimes(1);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    flip();
    expect(vt).toHaveBeenCalledTimes(1);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  // Mutation: drop the storage listener.
  it('follows a choice made in another tab', () => {
    systemIs(false);
    stop = startThemeDot();
    localStorage.setItem('canon-appearance', 'dark');
    window.dispatchEvent(new StorageEvent('storage', { key: 'canon-appearance' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(dot().getAttribute('aria-label')).toBe('Switch to light mode');
  });
});
