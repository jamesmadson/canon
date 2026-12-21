/**
 * Notes on a page attach to the element under the click, so they follow it
 * when a later version moves it. The element is found again by a CSS
 * selector: its id when it has a unique one, otherwise the shortest class
 * path that matches only it. Hosted pages from another site can't be read,
 * so notes there keep their page position.
 */

export interface Anchor {
  /** Finds the element again, such as `#signup` or `.pricing .card:nth-of-type(2)`. */
  selector: string;
  /** Where in the element the click was, from 0 to 1 across and down. */
  ox: number;
  oy: number;
  /** The element in words, such as "Sign up" or "Button", for the thread to say what the note is on. */
  label?: string;
}

export interface Spot { x: number; y: number }

const escape = (s: string) => (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(s) : s.replace(/[^\w-]/g, (c) => `\\${c}`));

const matchesOnly = (doc: Document, selector: string, el: Element) => {
  try {
    const found = doc.querySelectorAll(selector);
    return found.length === 1 && found[0] === el;
  } catch {
    return false;
  }
};

/** One step of a path: the tag with its classes, and a position among same-tag siblings when needed. */
function step(el: Element, withIndex: boolean): string {
  const classes = [...el.classList].filter((c) => /^[A-Za-z_-][\w-]*$/.test(c)).slice(0, 3).map((c) => `.${escape(c)}`).join('');
  const tag = el.tagName.toLowerCase();
  if (withIndex && el.parentElement) {
    const same = [...el.parentElement.children].filter((c) => c.tagName === el.tagName);
    if (same.length > 1) return `${tag}${classes}:nth-of-type(${same.indexOf(el) + 1})`;
  }
  return classes || tag;
}

/** The shortest selector that finds only `el` in its document. */
export function selectorFor(el: Element): string | null {
  const doc = el.ownerDocument;
  if (el.id && matchesOnly(doc, `#${escape(el.id)}`, el)) return `#${escape(el.id)}`;
  const path: string[] = [];
  let at: Element | null = el;
  for (let depth = 0; at && at !== doc.documentElement && at !== doc.body && depth < 6; depth++) {
    if (depth > 0 && at.id && matchesOnly(doc, `#${escape(at.id)}`, at)) {
      const withId = [`#${escape(at.id)}`, ...path].join(' ');
      if (matchesOnly(doc, withId, el)) return withId;
    }
    for (const withIndex of [false, true]) {
      const candidate = [step(at, withIndex), ...path].join(' ');
      if (matchesOnly(doc, candidate, el)) return candidate;
    }
    path.unshift(step(at, true));
    at = at.parentElement;
  }
  const full = path.join(' ');
  return full && matchesOnly(doc, full, el) ? full : null;
}

const scrollOf = (doc: Document) => ({ x: doc.defaultView?.scrollX ?? 0, y: doc.defaultView?.scrollY ?? 0 });

const ROLE_WORDS: Record<string, string> = { button: 'Button', a: 'Link', img: 'Image', h1: 'Heading', h2: 'Heading', h3: 'Heading', h4: 'Heading', h5: 'Heading', h6: 'Heading', input: 'Field', textarea: 'Field', select: 'Field' };
const ARIA_ROLES: Record<string, string> = { button: 'Button', link: 'Link', img: 'Image', heading: 'Heading', textbox: 'Field', combobox: 'Field' };

/** The element in words: its aria-label, its visible text, its alt text, else a role word. */
export function labelFor(el: Element): string {
  const aria = el.getAttribute('aria-label')?.trim();
  if (aria) return aria;
  const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (text) return text.length > 40 ? `${text.slice(0, 40)}\u2026` : text;
  const alt = el.getAttribute('alt')?.trim();
  if (alt) return alt;
  return ROLE_WORDS[el.tagName.toLowerCase()] ?? ARIA_ROLES[el.getAttribute('role') ?? ''] ?? 'Element';
}

/** The element a note placed at `x`, `y` (the page's own pixels) attaches to, or null when only the page is there. */
export function elementAtPage(doc: Document, x: number, y: number): Element | null {
  const s = scrollOf(doc);
  const el = doc.elementFromPoint?.(x - s.x, y - s.y);
  return !el || el === doc.documentElement || el === doc.body ? null : el;
}

/** An element's box in the page's own pixels, where a pin on it would be laid out. */
export function pageRect(doc: Document, el: Element) {
  const r = el.getBoundingClientRect();
  const s = scrollOf(doc);
  return { left: r.left + s.x, top: r.top + s.y, width: r.width, height: r.height };
}

/** The anchor for a click at `x`, `y` in the page's own pixels, or null when only the page is there. */
export function anchorAt(doc: Document, x: number, y: number): Anchor | null {
  const s = scrollOf(doc);
  const el = elementAtPage(doc, x, y);
  if (!el) return null;
  const selector = selectorFor(el);
  if (!selector) return null;
  const r = el.getBoundingClientRect();
  const clamp = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
  return { selector, label: labelFor(el), ox: clamp((x - s.x - r.left) / r.width), oy: clamp((y - s.y - r.top) / r.height) };
}

/** Where an anchor sits now, in the page's own pixels, or null when its element is gone. */
export function placeAnchor(doc: Document, a: Anchor): Spot | null {
  let el: Element | null = null;
  try {
    el = doc.querySelector(a.selector);
  } catch {
    return null;
  }
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const s = scrollOf(doc);
  return { x: r.left + s.x + a.ox * r.width, y: r.top + s.y + a.oy * r.height };
}

/** The document inside a frame when Canon may read it: its own stored copies, not another site's pages. */
export function readableDoc(iframe: HTMLIFrameElement | null | undefined): Document | null {
  try {
    const doc = iframe?.contentDocument;
    return doc && doc.readyState !== 'loading' && doc.body ? doc : null;
  } catch {
    return null;
  }
}
