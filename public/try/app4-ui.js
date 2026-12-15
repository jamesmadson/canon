// Shared pieces: icons, the one menu component, toasts with Undo, rename in place, appearance.
import { esc } from './app4-store.js';

export const $ = (s, r = document) => r.querySelector(s);
// Read at call time, so a change to the setting while the page is open applies to the JavaScript glides too.
const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
export const reduce = () => reduceMQ.matches;
// Touch first: under a coarse pointer menus become action sheets and controls grow to 44.
const coarseMQ = matchMedia('(pointer: coarse)');
export const coarse = () => coarseMQ.matches;

// ---------- The house curve, cubic-bezier(0.2, 0, 0, 1), solved for the JavaScript glides ----------
export function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = (t) => ((ax * t + bx) * t + cx) * t, Y = (t) => ((ay * t + by) * t + cy) * t, dX = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) { const e = X(t) - x, d = dX(t); if (Math.abs(e) < 1e-5) return Y(t); if (Math.abs(d) < 1e-6) break; t -= e / d; }
    let lo = 0, hi = 1; t = x;
    for (let i = 0; i < 24; i++) { const v = X(t); if (Math.abs(v - x) < 1e-5) break; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; }
    return Y(t);
  };
}
export const ease = bezier(0.2, 0, 0, 1);

// ---------- Two-finger pinch on a surface. Listens in the capture phase, before anything else. ----------
export function trackPinch(el, { start, move, end }) {
  const pts = new Map(); let st = null;
  const pair = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };
  el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { st = pair(); start(st); } }, true);
  el.addEventListener('pointermove', (e) => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (st && pts.size >= 2) { const now = pair(); move(now.d / st.d, now.mx, now.my, st); } }, true);
  const up = (e) => { if (!pts.delete(e.pointerId)) return; if (st && pts.size < 2) { st = null; end(); } };
  el.addEventListener('pointerup', up, true); el.addEventListener('pointercancel', up, true);
  return { active: () => !!st, fingers: () => pts.size };
}

const PATHS = {
  open: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  rename: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  star: '<path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"/>',
  archive: '<rect x="3.5" y="4.5" width="17" height="4" rx="1"/><path d="M5 8.5V18a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 18V8.5M10 12.5h4"/>',
  folder: '<path d="M4 7a2 2 0 0 1 2-2h3.5l2 2H18a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>',
  external: '<path d="M14 5h5v5M19 5l-8 8M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/>',
  dots: '<circle cx="6" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.3" fill="currentColor" stroke="none"/>',
  gear: '<circle cx="12" cy="12" r="2.8"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4.9a7.5 7.5 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.4A7.5 7.5 0 0 0 7 6.4l-2.4-.9-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-.9a7.5 7.5 0 0 0 2.6 1.5l.4 2.4h4l.4-2.4a7.5 7.5 0 0 0 2.6-1.5l2.4.9 2-3.4z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  reload: '<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19 4v4h-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  chev: '<path d="m7 10 5 5 5-5"/>',
  restore: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>',
  zin: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4M8.5 11h5M11 8.5v5"/>',
  zout: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4M8.5 11h5"/>',
  fit: '<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/>',
  note: '<path d="M5 5h14v10h-8l-4 4v-4H5z"/>',
  back: '<path d="m14.5 6-6 6 6 6"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4M12 8v4l3 2"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  theme: '<circle cx="12" cy="12" r="7.5"/><path d="M12 4.5v15a7.5 7.5 0 0 0 0-15z" fill="currentColor" stroke="none"/>',
  sidebar: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M9.5 5v14"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.2"/>',
};
export const icon = (k, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[k]}</svg>`;

// ---------- Menu: one component for settings, projects, prototypes and screens ----------
const menuEl = document.createElement('div');
menuEl.className = 'menu'; menuEl.setAttribute('role', 'menu'); menuEl.inert = true;
const scrim = document.createElement('div'); scrim.className = 'scrim'; scrim.setAttribute('aria-hidden', 'true');
document.body.append(scrim, menuEl);
let menuFrom = null;
export const menuOpenFrom = () => menuFrom;
export const menuIsOpen = () => menuEl.classList.contains('show');
export function closeMenu(refocus = true) {
  if (!menuIsOpen()) return;
  menuEl.classList.remove('show'); menuEl.inert = true;
  // The scrim keeps catching taps for a moment, so the tap that closed the sheet never lands on a folder under it.
  if (scrim.classList.contains('show')) { scrim.classList.remove('show'); scrim.classList.add('eat'); setTimeout(() => scrim.classList.remove('eat'), 400); }
  if (menuFrom && menuFrom.setAttribute) menuFrom.setAttribute('aria-expanded', 'false');
  if (refocus && menuFrom && document.contains(menuFrom)) menuFrom.focus({ preventScroll: true });
  menuFrom = null;
}
// items: { label, icon, run, checked, keepFocus, hint, indent, aria, meta, sub } | { sep: true } | { lbl } | { note }
// meta sits beside the label in muted type; sub is a second, muted line under it.
// Under a coarse pointer the same menu opens as an action sheet from the bottom, with a Cancel row.
// opts.cls adds a class to the menu for this opening only (wide, for two-line rows).
export function openMenu(items, at, from, label, opts = {}) {
  closeMenu(false); menuFrom = from; menuEl.setAttribute('aria-label', label);
  const sheet = coarse();
  if (sheet) items = [...items, { sep: true }, { label: 'Cancel', cancel: true, run: () => {} }];
  menuEl.classList.toggle('as-sheet', sheet);
  menuEl.classList.toggle('wide', opts.cls === 'wide');
  const text = (it) => it.sub || it.meta
    ? `<span class="mtwo"><span class="mline"><span>${esc(it.label)}</span>${it.meta ? `<span class="mmeta">${esc(it.meta)}</span>` : ''}</span>${it.sub ? `<span class="msub">${esc(it.sub)}</span>` : ''}</span>`
    : `<span>${esc(it.label)}</span>`;
  const cls = (it) => [it.indent && 'indent', it.cancel && 'cancel', it.sub && 'two'].filter(Boolean).join(' ');
  menuEl.innerHTML = items.map((it, i) => it.sep ? '<hr>' : it.lbl ? `<div class="lbl" role="presentation">${esc(it.lbl)}</div>` : it.note ? `<div class="mnote" role="presentation">${it.note}</div>`
    : `<button type="button" tabindex="-1" data-i="${i}" role="${'checked' in it ? 'menuitemradio' : 'menuitem'}"${'checked' in it ? ` aria-checked="${it.checked}"` : ''}${cls(it) ? ` class="${cls(it)}"` : ''}${it.aria ? ` aria-label="${esc(it.aria)}"` : ''}>${it.icon ? icon(it.icon) : ''}${text(it)}${it.hint && !sheet ? `<span class="mhint">${esc(it.hint)}</span>` : ''}${'checked' in it ? icon('check', 'ck') : ''}</button>`).join('');
  menuEl._items = items;
  if (sheet) {
    menuEl.style.left = menuEl.style.top = '';
    if (from && from.setAttribute) from.setAttribute('aria-expanded', 'true');
    menuEl.inert = false; scrim.classList.add('show'); menuEl.classList.add('show');
    const f = menuEl.querySelector('[aria-checked="true"]') || menuEl.querySelector('button'); if (f) f.focus({ preventScroll: true });
    return;
  }
  const r = at.getBoundingClientRect ? at.getBoundingClientRect() : { left: at.x, right: at.x, top: at.y, bottom: at.y };
  menuEl.style.left = '0px'; menuEl.style.top = '0px'; menuEl.style.maxHeight = '';
  const w = menuEl.offsetWidth, h = menuEl.offsetHeight;
  let x = r.left, y = r.bottom + 6, ox = '0', oy = '0';
  if (x + w > innerWidth - 12) { x = r.right - w; ox = '100%'; }
  // Under the opener if it fits, else above it; a long menu takes the side with more room and scrolls.
  const below = innerHeight - 12 - y, above = r.top - 6 - 12;
  if (h > below) {
    if (h <= above || above > below) { oy = '100%'; if (h > above) menuEl.style.maxHeight = above + 'px'; y = r.top - 6 - Math.min(h, above); }
    else menuEl.style.maxHeight = below + 'px';
  }
  menuEl.style.left = Math.max(12, x) + 'px'; menuEl.style.top = Math.max(12, y) + 'px';
  menuEl.style.setProperty('--ox', ox); menuEl.style.setProperty('--oy', oy);
  if (from && from.setAttribute) from.setAttribute('aria-expanded', 'true');
  menuEl.inert = false; menuEl.classList.add('show');
  const first = menuEl.querySelector('[aria-checked="true"]') || menuEl.querySelector('button');
  if (first) first.focus({ preventScroll: true });
}
menuEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const it = menuEl._items[+b.dataset.i]; closeMenu(!it.keepFocus); it.run(); });
// Mouse and keyboard share one highlight: the pointer moves focus, arrow keys continue from there.
menuEl.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const b = e.target.closest('[role^="menuitem"]'); if (b && b !== document.activeElement) b.focus({ preventScroll: true }); });
menuEl.addEventListener('keydown', (e) => {
  const bs = [...menuEl.querySelectorAll('button')], i = bs.indexOf(document.activeElement);
  const go = (n) => { e.preventDefault(); bs[(n + bs.length) % bs.length].focus(); };
  if (e.key === 'ArrowDown') go(i + 1); else if (e.key === 'ArrowUp') go(i - 1); else if (e.key === 'Home') go(0); else if (e.key === 'End') go(bs.length - 1);
  else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); closeMenu(); }
  else if (e.key.length === 1 && e.key !== ' ') {
    const k = e.key.toLowerCase(), j = bs.findIndex((b, n) => n > i && b.textContent.trim().toLowerCase().startsWith(k));
    const f = j >= 0 ? j : bs.findIndex((b) => b.textContent.trim().toLowerCase().startsWith(k)); if (f >= 0) go(f);
  }
  e.stopPropagation();
});
document.addEventListener('pointerdown', (e) => { if (!menuEl.contains(e.target) && !(menuFrom && menuFrom.contains && menuFrom.contains(e.target))) closeMenu(false); }, true);
// A tap on the scrim closes the sheet without the tap reaching what sits under it.
scrim.addEventListener('click', (e) => e.stopPropagation());
addEventListener('resize', () => { if (!menuEl.classList.contains('as-sheet')) closeMenu(false); });

// ---------- Toasts. A toast with Undo stays until it is used or dismissed. ----------
const toasts = document.createElement('div');
toasts.className = 'toasts'; toasts.setAttribute('role', 'region'); toasts.setAttribute('aria-label', 'Notifications');
const say = document.createElement('div'); say.className = 'sr'; say.setAttribute('role', 'status');
document.body.append(toasts, say);
const undos = [];
export function announce(text) { say.textContent = ''; requestAnimationFrame(() => (say.textContent = text)); }
function removeToast(el) { el.classList.add('leaving'); setTimeout(() => el.remove(), reduce() ? 0 : 160); }
export function toast(text, undo) {
  announce(text);
  const el = document.createElement('div'); el.className = 'toast';
  el.innerHTML = `<span>${esc(text)}</span>`;
  if (!undo) {
    // Plain notices never push an Undo away; they sit beside it and leave on their own.
    toasts.prepend(el); setTimeout(() => removeToast(el), 2600); return;
  }
  const entry = { run: undo, el };
  const u = document.createElement('button'); u.type = 'button'; u.className = 'tbtn'; u.textContent = 'Undo';
  u.setAttribute('aria-keyshortcuts', 'Meta+Z Control+Z');
  const x = document.createElement('button'); x.type = 'button'; x.className = 'tx'; x.setAttribute('aria-label', 'Dismiss'); x.innerHTML = icon('close');
  u.onclick = () => runUndo(entry);
  x.onclick = () => { const i = undos.indexOf(entry); if (i >= 0) undos.splice(i, 1); removeToast(el); };
  el.append(u, x); toasts.prepend(el); undos.push(entry);
  while (undos.length > 3) { const old = undos.shift(); removeToast(old.el); }
  return u;
}
function runUndo(entry) {
  const i = undos.indexOf(entry); if (i < 0) return;
  undos.splice(i, 1); removeToast(entry.el); entry.run();
}
export function undoLast() { const e = undos[undos.length - 1]; if (!e) return false; runUndo(e); return true; }

// ---------- Rename in place ----------
export function renameInline(host, value, commit, cancel) {
  if (!host) return;
  const keep = host.innerHTML, input = document.createElement('input');
  input.className = 'rn'; input.value = value; input.setAttribute('aria-label', 'Name'); input.spellcheck = false;
  host.innerHTML = ''; host.appendChild(input); input.focus(); input.select();
  let done = false;
  const finish = (save) => {
    if (done) return; done = true;
    const v = input.value.trim();
    if (save && v && v !== value) commit(v); else { host.innerHTML = keep; if (cancel) cancel(); }
  };
  input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); finish(true); } if (e.key === 'Escape') { e.preventDefault(); finish(false); } });
  input.addEventListener('blur', () => finish(true));
  ['pointerdown', 'click', 'dblclick'].forEach((t) => input.addEventListener(t, (e) => e.stopPropagation()));
}

// ---------- Appearance, remembered as in the earlier spike ----------
export const themeNow = () => document.documentElement.dataset.theme || 'system';
export function setTheme(t) {
  const root = document.documentElement; root.classList.add('theme-swap');
  if (t === 'system') delete root.dataset.theme; else root.dataset.theme = t;
  try { localStorage.setItem('canon-try-theme', t); } catch (e) { /* not remembered this time */ }
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-swap')));
}
