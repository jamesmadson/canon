import { useEffect, useState } from 'preact/hooks';
import { chooseAppearance, readAppearance } from './lib/appearance';
import { html } from './shared';

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];
const systemDark = () => !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;

/** Whether the page shows dark right now, from the saved choice or the system. */
export function showingDark(): boolean {
  const choice = readAppearance();
  return choice === 'system' ? systemDark() : choice === 'dark';
}

/**
 * The mark's dot is the light and dark switch, as in the site header. Hover previews
 * the other theme: a crescent in light, rays in dark.
 */
export function ThemeDot() {
  const [dark, setDark] = useState(showingDark);
  useEffect(() => {
    const sync = () => setDark(showingDark());
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener?.('change', sync);
    const watch = new MutationObserver(sync);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => { mq?.removeEventListener?.('change', sync); watch.disconnect(); };
  }, []);
  const flip = () => {
    const swap = () => { chooseAppearance(dark ? 'light' : 'dark'); setDark(!dark); };
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (doc.startViewTransition && !still) doc.startViewTransition(swap); else swap();
  };
  return html`<button type="button" class="mark" data-dark=${dark ? 'true' : 'false'} aria-label=${dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick=${flip}>
    <span class="dot" aria-hidden="true"></span>
    <span class="rays" aria-hidden="true">${RAYS.map((a, i) => html`<i style=${`--a:${a}deg;--d:${i * 18}ms`}></i>`)}</span>
    <span class="shade" aria-hidden="true"></span>
  </button>`;
}
