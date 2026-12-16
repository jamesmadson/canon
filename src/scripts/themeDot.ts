/**
 * The header dot is the light and dark switch, as in the app and on /try/.
 * It flips to whichever theme is not showing, keeps the choice under the
 * app's key so it carries between the site and the app, and keeps its label
 * and the theme-color meta in step. The head script in BaseLayout applies a
 * stored choice before first paint; this only handles the press and changes.
 */

export const APPEARANCE_KEY = 'canon-appearance';
export const THEME_COLOR = { light: '#FFFFFF', dark: '#151413' } as const;

type Choice = 'system' | 'light' | 'dark';

function stored(win: Window): Choice {
  try {
    const v = win.localStorage.getItem(APPEARANCE_KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

const systemDark = (win: Window) => !!win.matchMedia?.('(prefers-color-scheme: dark)').matches;

/** Whether the page shows dark right now, from the attribute or the system. */
export function showingDark(doc: Document, win: Window): boolean {
  const theme = doc.documentElement.getAttribute('data-theme');
  if (theme === 'dark') return true;
  if (theme === 'light') return false;
  return systemDark(win);
}

function label(doc: Document, win: Window) {
  const dark = showingDark(doc, win);
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? THEME_COLOR.dark : THEME_COLOR.light);
  for (const dot of doc.querySelectorAll<HTMLElement>('[data-theme-dot]')) {
    dot.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  }
}

function apply(choice: Choice, doc: Document, win: Window) {
  const root = doc.documentElement;
  if (choice === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', choice);
  label(doc, win);
}

/** Flip to the theme that is not showing and remember it. */
export function flip(doc: Document = document, win: Window = window) {
  const next: Choice = showingDark(doc, win) ? 'light' : 'dark';
  try {
    win.localStorage.setItem(APPEARANCE_KEY, next);
  } catch {
    /* kept for this visit only */
  }
  const swap = () => apply(next, doc, win);
  const still = !!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const d = doc as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (typeof d.startViewTransition === 'function' && !still) d.startViewTransition(swap);
  else swap();
}

/** Wire every dot on the page. Returns a function that undoes it. */
export function startThemeDot(doc: Document = document, win: Window = window): () => void {
  const dots = [...doc.querySelectorAll<HTMLElement>('[data-theme-dot]')];
  const onClick = () => flip(doc, win);
  for (const dot of dots) dot.addEventListener('click', onClick);
  label(doc, win);
  // The system changing, or the choice made in another tab of the site or app.
  const mq = win.matchMedia?.('(prefers-color-scheme: dark)');
  const onSystem = () => label(doc, win);
  const onStorage = (e: StorageEvent) => {
    if (e.key === APPEARANCE_KEY) apply(stored(win), doc, win);
  };
  mq?.addEventListener?.('change', onSystem);
  win.addEventListener('storage', onStorage);
  return () => {
    for (const dot of dots) dot.removeEventListener('click', onClick);
    mq?.removeEventListener?.('change', onSystem);
    win.removeEventListener('storage', onStorage);
  };
}
