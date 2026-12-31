/**
 * What the relay accepts. Each check returns the cleaned value or throws a
 * Refusal whose message says what is wrong and how to fix it.
 */

export const LIMITS = {
  maxBytes: 50 * 1024 * 1024,
  maxFiles: 2000,
  maxPath: 500,
  maxNotes: 1000,
  text: 2000,
  name: 60,
  title: 200,
  perMinute: 60,
  networkPerMinute: 30,
  days: 30,
  linksPerHour: 10,
  linksPerDay: 30,
  maxTotalBytes: 5 * 1024 * 1024 * 1024,
};

export class Refusal extends Error {
  constructor(message, status = 400, headers = {}) { super(message); this.status = status; this.headers = headers; }
}

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const finite = (v) => typeof v === 'number' && Number.isFinite(v);

// Control characters, NUL among them: no file a person means to share has one in its name.
const CONTROL = /[\u0000-\u001f\u007f]/;

/** A path inside the prototype: relative, forward slashes, no empty, dot or dot-dot parts. */
export function safePath(path) {
  if (typeof path !== 'string' || !path || path.length > LIMITS.maxPath) return false;
  if (path.includes('\\') || CONTROL.test(path) || path.startsWith('/')) return false;
  return path.split('/').every((seg) => seg !== '' && seg !== '.' && seg !== '..');
}

export function anchorOf(a) {
  if (a === undefined || a === null) return undefined;
  const ok = isObject(a) && typeof a.selector === 'string' && a.selector.length > 0 && a.selector.length <= 500
    && finite(a.ox) && finite(a.oy) && a.ox >= 0 && a.ox <= 1 && a.oy >= 0 && a.oy <= 1
    && (a.label === undefined || typeof a.label === 'string');
  if (!ok) throw new Refusal('The anchor must have a selector and ox and oy from 0 to 1. Place the comment again.');
  return { selector: a.selector, ox: a.ox, oy: a.oy, ...(a.label ? { label: a.label.slice(0, 80) } : {}) };
}

export function positionOf(px, py) {
  if (!finite(px) || !finite(py) || px < 0 || px > 1 || py < 0 || py > 1e6) {
    throw new Refusal('The position must be px from 0 to 1 across and py in pixels down. Place the comment again.');
  }
  return { px, py };
}

export function pageOf(page) {
  if (page === undefined || page === null) return undefined;
  if (!safePath(page)) throw new Refusal('The page must be a path inside the prototype.');
  return page;
}

/** A reviewer's comment, trimmed and checked. */
export function commentOf(body) {
  if (!isObject(body)) throw new Refusal('Send the comment as JSON with name, text, px and py.');
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!name) throw new Refusal('Add your name so others know who commented.');
  if (name.length > LIMITS.name) throw new Refusal(`Names can be up to ${LIMITS.name} characters. Shorten it and post again.`);
  if (!text) throw new Refusal('Write a comment before posting.');
  if (text.length > LIMITS.text) throw new Refusal(`Comments can be up to ${LIMITS.text} characters. Shorten it and post again.`);
  return { name, text, ...positionOf(body.px, body.py), anchor: anchorOf(body.anchor), page: pageOf(body.page) };
}

/** The manifest sent with a prototype. Notes that don't check out are left out, not refused. */
export function manifestOf(raw, paths) {
  let m;
  try { m = JSON.parse(raw); } catch { throw new Refusal('The manifest is not JSON. Share the prototype again.'); }
  if (!isObject(m)) throw new Refusal('The manifest is not JSON. Share the prototype again.');
  const name = typeof m.name === 'string' && m.name.trim() ? m.name.trim().slice(0, LIMITS.title) : 'Prototype';
  if (!safePath(m.entry) || !paths.has(m.entry) || !/\.html?$/i.test(m.entry)) {
    throw new Refusal('The entry must be one of the HTML files sent. Share the prototype again.');
  }
  const width = finite(m.width) && m.width >= 200 && m.width <= 4000 ? Math.round(m.width) : undefined;
  const notes = [];
  for (const n of Array.isArray(m.notes) ? m.notes.slice(0, LIMITS.maxNotes) : []) {
    try {
      const c = commentOf(n);
      notes.push({ id: `note-${notes.length + 1}`, name: c.name, text: c.text, px: c.px, py: c.py, ...(c.page ? { page: c.page } : {}), ...(c.anchor ? { anchor: c.anchor } : {}) });
    } catch { /* a note the page could not show */ }
  }
  return { name, entry: m.entry, width, notes };
}
