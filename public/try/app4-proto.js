// One prototype, three views: Live (with notes), History (versions side by side), Screens (the map).
import { esc, plural, versionsOf, livePath, capFor, realScreens, screenOf, newNoteId, reindex } from './app4-store.js';
import { $, icon, reduce, coarse, ease, trackPinch, openMenu, closeMenu, menuOpenFrom, toast, announce } from './app4-ui.js';

const narrowMQ = matchMedia('(max-width: 699px)');
const narrow = () => narrowMQ.matches;

let go = () => {};
export function initProto(hooks) { go = hooks.go; }

// What is on screen for the open prototype. It survives switching views.
export const S = { p: null, view: 'live', screen: null, shown: 0, activeNote: null };
const H = { pos: 0, mode: 'history', pinned: null, wins: [], slot: null, pinnedEl: null };

const subs = { live: $('#pLive'), history: $('#pHistory'), screens: $('#pScreens') };
const pillBtns = [...document.querySelectorAll('.pill button')];

function reset(p) {
  if (S.p === p) return;
  S.p = p; S.screen = realScreens(p)[0].id; S.shown = versionsOf(p).length - 1; S.activeNote = null;
  H.mode = 'history'; H.pinned = null; built.history = built.screens = null;
  endPlace(); closeComposer(false); det = 0;
}
// Called before opening from elsewhere: a search result can point at one screen.
export function prepare(p, screen) {
  reset(p); S.shown = versionsOf(p).length - 1; S.activeNote = null;
  if (screen && screenOf(p, screen) && !screenOf(p, screen).kind) S.screen = screen;
}
// The live prototype only runs while it is on screen: leaving Live or the prototype removes the frame.
export function pauseLive() { if (frame) { frame.remove(); frame = null; } }
export function openProto(p, view) {
  reset(p);
  if (view !== 'live') { pauseLive(); endPlace(); closeComposer(false); }
  const was = S.view; S.view = view;
  for (const [k, el] of Object.entries(subs)) { const on = k === view; el.hidden = !on; el.inert = !on; if (on && was !== view) { el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter'); } }
  pillBtns.forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === view));
  $('#nVersions').textContent = versionsOf(p).length;
  $('#nScreens').textContent = realScreens(p).length;
  paintNotes();
  if (view === 'live') renderLive();
  if (view === 'history') enterHistory();
  if (view === 'screens') enterScreens();
}
// The heading that takes focus when this view opens.
export const protoHeading = () => (S.view === 'live' ? $('#hProto') : S.view === 'history' ? $('#hHistory') : $('#hScreens'));
pillBtns.forEach((b) => b.addEventListener('click', () => go(`#/p/${S.p.id}/${b.dataset.v}`)));

// ---------------- Live ----------------
const win = $('#win'), wview = $('#wview'), area = $('#stageArea');
let frame = null;
const first = (p) => realScreens(p)[0].id;
function stageCapture(p, s, v, newest) { return newest || s.id !== first(p) ? s.cap : v.cap; }

export function renderLive(opts = {}) {
  const p = S.p, vs = versionsOf(p), n = vs.length, v = vs[S.shown], s = screenOf(p, S.screen), newest = S.shown === n - 1;
  const path = newest ? livePath(p, s.id) : null;
  $('#older').hidden = newest;
  $('#olderText').textContent = `You are looking at version ${v.n} of ${n}, from ${v.date}.`;
  win.setAttribute('aria-label', `${s.title}, version ${v.n}${path ? ', live' : ', capture'}`);
  $('#screenBtn').innerHTML = `<span>${esc(s.title)}</span>${icon('chev')}`;
  $('#screenBtn').setAttribute('aria-label', `Screen: ${s.title}`);
  $('#screenBtn').hidden = realScreens(p).length < 2;
  // The version pill: always shown, even for one version, so people learn where history lives.
  $('#verBtn').innerHTML = `<span class="vt">Version ${v.n} of ${n}<span class="vd"> · ${esc(v.date)}</span></span>${icon('chev')}`;
  $('#reload').hidden = !path; paintDevice();
  $('#winBranch').textContent = p.branch;
  if (path) {
    const src = path;
    if (!frame || frame.dataset.src !== src) {
      wview.innerHTML = '';
      ready = false;
      frame = document.createElement('iframe'); frame.dataset.src = src; frame.src = src;
      frame.title = `${p.title}, ${s.title}, live`;
      frame.addEventListener('load', frameLoaded);
      wview.appendChild(frame);
    } else if (!wview.contains(frame)) { wview.innerHTML = ''; wview.appendChild(frame); }
  } else {
    frame = null;
    const cap = shownCap();
    wview.innerHTML = cap ? `<img src="${cap}" alt="${esc(s.title)}, version ${v.n}: ${esc(s.text || '')}">` : '<p class="none">No capture yet. It is taken the first time the prototype runs.</p>';
  }
  wview.querySelectorAll('.pins').forEach((x) => x.remove());
  const pins = document.createElement('div'); pins.className = 'pins';
  for (const note of (p.notes || []).filter((x) => x.screen === s.id && x.version === v.n && x.x != null)) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pin' + (note.id === S.activeNote ? ' on' : '') + (note.id === opts.fresh ? ' new' : '');
    b.dataset.id = note.id; b.textContent = note.who;
    b.setAttribute('aria-label', `Note from ${note.name}: ${note.text}`);
    pins.appendChild(b);
  }
  wview.appendChild(pins);
  renderNotes(); paintNotes();
  sizeWin(); fitBranch();
  setDetent(det);
}
// The capture for the chosen device, since there is no live page to resize.
function shownCap() {
  const p = S.p, vs = versionsOf(p), v = vs[S.shown], s = screenOf(p, S.screen);
  return capFor(stageCapture(p, s, v, S.shown === vs.length - 1), device());
}
function sizeWin() {
  if (!S.p || S.view !== 'live') return;
  const [vw, vh] = S.p.size, aspect = vw / vh, older = $('#older').hidden ? 0 : $('#older').offsetHeight + 16;
  if (narrow()) {
    // On a phone the prototype fills the width: a phone prototype one to one, a wider one scaled to fit.
    const W = area.clientWidth, room = area.clientHeight - 104 - 44 - older;
    if (vw <= 500) { const Hh = Math.max(200, room); win.style.width = W + 'px'; wview.style.height = Hh + 'px'; if (frame) { frame.style.width = W + 'px'; frame.style.height = Hh + 'px'; frame.style.transform = 'none'; } return placePins(); }
    const Hh = Math.min(room, W / aspect); win.style.width = W + 'px'; wview.style.height = Hh + 'px';
    if (frame) { frame.style.width = vw + 'px'; frame.style.height = Hh / (W / vw) + 'px'; frame.style.transform = `scale(${W / vw})`; }
    return placePins();
  }
  const aw = area.clientWidth - 56, ah = area.clientHeight - 44 - 44 - older;
  const dw = DEVICES[device()].w;
  if (dw) {
    // Tablet and phone run at their real width, so the prototype's own breakpoints apply.
    const W = Math.max(200, Math.min(aw, dw)), Hh = Math.max(200, ah);
    win.style.width = W + 'px'; wview.style.height = Hh + 'px';
    if (frame) { frame.style.width = W + 'px'; frame.style.height = Hh + 'px'; frame.style.transform = 'none'; }
    return placePins();
  }
  const W = Math.max(200, Math.min(aw, ah * aspect)), Hh = W / aspect;
  win.style.width = W + 'px'; wview.style.height = Hh + 'px';
  if (frame) { frame.style.width = vw + 'px'; frame.style.height = vh + 'px'; frame.style.transform = `scale(${W / vw})`; }
  placePins();
}
// The branch shows whole or not at all, never cut to "prototype-c…"; the version menu always names it.
function fitBranch() {
  const b = $('#winBranch'); b.classList.remove('cut');
  b.classList.toggle('cut', b.scrollWidth > b.clientWidth + 1);
}

// ---------------- The notes column on a wide screen ----------------
// From 700px up the notes can be put away, so the prototype takes the whole panel. They start open from
// 1100px wide and closed below that, until the person chooses; the choice holds for the visit.
const nToggle = $('#notesToggle'), pLive = $('#pLive');
let notesChoice = null;
const notesOpen = () => (notesChoice ?? innerWidth >= 1100);
function paintNotes() {
  const open = notesOpen(), n = S.p ? (S.p.notes || []).length : 0;
  pLive.classList.toggle('nonotes', !open);
  nToggle.setAttribute('aria-expanded', open);
  nToggle.innerHTML = `${icon('sidebar')}<span>Notes</span>${n ? `<span class="n">${n}</span>` : ''}`;
  nToggle.hidden = S.view !== 'live';
}
function showNotes(open) { notesChoice = open; paintNotes(); sizeWin(); fitBranch(); }
nToggle.addEventListener('click', () => { showNotes(!notesOpen()); announce(notesOpen() ? 'Notes shown' : 'Notes put away'); });
addEventListener('resize', () => { if (notesChoice === null && S.p) { paintNotes(); sizeWin(); fitBranch(); } });

// ---------------- Pins that stay on what they are about ----------------
// On a live screen a note is anchored to an element inside the prototype: a selector (an id, or a
// short nth-of-type path) and the spot as a fraction of that element's box. Its pin is placed from
// that element's box every time the page scrolls, resizes or switches device, so it stays on the
// same thing at every width. Captures and older versions have no page to read, so they use the
// note's x and y, a percentage of the frame. Anchors live in memory, like the notes.
let ready = false, queued = 0;
const unseen = new Set();
function liveDoc() {
  if (!frame || !ready) return null;
  try { const doc = frame.contentDocument; return doc && doc.body && frame.contentWindow.location.pathname === new URL(frame.src).pathname ? doc : null; } catch (e) { return null; }
}
// Frame pixels to view pixels: desktop shows the page scaled down, tablet and phone at full size.
const scaleOf = () => (frame && frame.offsetWidth ? frame.getBoundingClientRect().width / frame.offsetWidth : 1);
function selectorFor(el) {
  const parts = [], doc = el.ownerDocument;
  for (let e = el; e && e !== doc.documentElement; e = e.parentElement) {
    if (e.id && doc.querySelectorAll('#' + CSS.escape(e.id)).length === 1) { parts.unshift('#' + CSS.escape(e.id)); break; }
    if (e === doc.body) { parts.unshift('body'); break; }
    let i = 1; for (let s = e.previousElementSibling; s; s = s.previousElementSibling) if (s.localName === e.localName) i++;
    parts.unshift(`${CSS.escape(e.localName)}:nth-of-type(${i})`);
  }
  return parts.join(' > ');
}
// Anchor a note to whatever sits under a spot in the view (view pixels). False when there is no page to read.
function anchorAt(note, vx, vy) {
  const doc = liveDoc(); if (!doc) return false;
  const k = scaleOf(), x = vx / k, y = vy / k, el = doc.elementFromPoint(x, y);
  if (!el || el === doc.documentElement) return false;
  const r = el.getBoundingClientRect(); if (!r.width || !r.height) return false;
  note.anchor = { sel: selectorFor(el), fx: (x - r.left) / r.width, fy: (y - r.top) / r.height };
  return true;
}
// Where an anchored note sits now, in view pixels, or { hidden } when its element is not shown at this width.
function anchorPoint(note, doc) {
  let el = null; try { el = doc.querySelector(note.anchor.sel); } catch (e) { /* a selector from another page */ }
  if (!el) return { hidden: true };
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height || !el.checkVisibility({ visibilityProperty: true })) return { hidden: true };
  const k = scaleOf();
  return { x: (r.left + note.anchor.fx * r.width) * k, y: (r.top + note.anchor.fy * r.height) * k };
}
function placePins() {
  if (!S.p || S.view !== 'live') return;
  const doc = liveDoc(), W = wview.clientWidth, H = wview.clientHeight, desktop = !DEVICES[device()].w;
  for (const b of wview.querySelectorAll('.pin:not(.pending)')) {
    const note = noteById(b.dataset.id);
    if (pinDrag && pinDrag.b === b && pinDrag.moved) continue;
    // A seeded note has only a percentage, taken at desktop size: it is resolved to its element there, once.
    if (doc && !note.anchor && (desktop || note.fresh)) { anchorAt(note, note.x / 100 * W, note.y / 100 * H); delete note.fresh; }
    const at = doc && note.anchor ? anchorPoint(note, doc) : { x: note.x / 100 * W, y: note.y / 100 * H };
    unseen[at.hidden ? 'add' : 'delete'](note.id);
    // Pins scroll with the page; one scrolled out of the frame is hidden so it cannot take focus.
    b.hidden = !!at.hidden || at.x < 0 || at.y < 0 || at.x > W || at.y > H;
    if (!at.hidden) { b.style.left = at.x + 'px'; b.style.top = at.y + 'px'; }
  }
  markUnseen();
}
// A note whose element is hidden at this width says so in the list, under its text.
function markUnseen() {
  for (const n of document.querySelectorAll('#noteList .note')) {
    const off = unseen.has(n.dataset.id) && wview.querySelector(`.pin[data-id="${n.dataset.id}"]`), line = n.querySelector('.nvis');
    if (off && !line) n.querySelector('.ntext').insertAdjacentHTML('beforeend', '<span class="nvis">Not visible at this width</span>');
    if (!off && line) line.remove();
  }
}
const queuePins = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; placePins(); }); };
async function frameLoaded() {
  ready = false;
  const f = frame; if (!f) return;
  let win = null; try { win = f.contentWindow; win.document; } catch (e) { win = null; }
  if (win) {
    // Wait for the page's fonts, so seeded notes resolve against the layout people will see.
    try { await win.document.fonts.ready; } catch (e) { /* no fonts API */ }
    if (f !== frame) return;
    win.addEventListener('scroll', queuePins, { passive: true });
    win.addEventListener('resize', queuePins);
    for (const t of ['load', 'transitionend', 'animationend']) win.document.addEventListener(t, queuePins, true);
    new win.ResizeObserver(queuePins).observe(win.document.documentElement);
    ready = true;
  }
  placePins();
}
// Device: a segmented control of desktop (fills the panel), tablet 834px and phone 390px. Kept per prototype, in memory only.
// On a phone it is hidden: the prototype already shows at the phone's own size.
const DEVICES = {
  desktop: { w: 0, label: 'Desktop', svg: '<rect x="2" y="3" width="12" height="8" rx="1"/><path d="M5.5 14h5M8 11v3"/>' },
  tablet: { w: 834, label: 'Tablet', svg: '<rect x="3" y="1.5" width="10" height="13" rx="1.5"/><path d="M7 12.5h2"/>' },
  phone: { w: 390, label: 'Phone', svg: '<rect x="4.5" y="1.5" width="7" height="13" rx="1.5"/><path d="M7.2 12.5h1.6"/>' },
};
const devices = new Map();
const device = () => (!narrow() && S.p && devices.get(S.p.id)) || 'desktop';
const dseg = $('#device');
dseg.insertAdjacentHTML('beforeend', Object.entries(DEVICES).map(([k, d]) => `<button type="button" data-d="${k}" aria-pressed="false" aria-label="${d.label}" title="${d.label}"><svg class="i" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d.svg}</svg></button>`).join(''));
function paintDevice() {
  const d = device();
  dseg.querySelectorAll('button').forEach((b) => { const on = b.dataset.d === d; b.setAttribute('aria-pressed', on); if (on) dseg.style.setProperty('--dx', b.offsetLeft - 2 + 'px'); });
}
dseg.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.dataset.d === device()) return;
  devices.set(S.p.id, b.dataset.d); paintDevice();
  const shown = wview.querySelector(':scope > img'); if (shown) shown.src = shownCap();
  wview.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
  sizeWin();
});
new ResizeObserver(() => { sizeWin(); fitBranch(); setDetent(det); if (S.view === 'history') placeHistory(); }).observe(area.parentElement);

function renderNotes() {
  const p = S.p, notes = p.notes || [], s = screenOf(p, S.screen), v = versionsOf(p)[S.shown];
  $('#noteCount').textContent = notes.length || '';
  const groups = realScreens(p).map((sc) => [sc, notes.filter((x) => x.screen === sc.id)]).filter(([, l]) => l.length);
  $('#noteList').innerHTML = groups.length ? groups.map(([sc, list]) => `<section><h3>${esc(sc.title)}</h3><ol>${list.map((x) => `<li><button type="button" class="note" data-id="${x.id}"${x.id === S.activeNote ? ' aria-current="true"' : ''}>
      <span class="initials" aria-hidden="true">${esc(x.who)}</span><span class="ntext"><span class="who"><b>${esc(x.name)}</b>${esc(x.when)}<span class="v">v${x.version}</span></span><p>${esc(x.text)}</p>${x.x == null ? '<span class="nwhole">On the whole screen</span>' : ''}</span></button></li>`).join('')}</ol></section>`).join('')
    : `<p class="nempty">No notes yet. Press Add a note, then ${coarse() ? 'tap' : 'click'} the spot it is about.</p>`;
  $('#noteHint').textContent = `New notes go on ${s.title}, version ${v.n}.`;
  markUnseen();
}
$('#noteList').addEventListener('click', (e) => {
  const b = e.target.closest('.note'); if (!b) return;
  const note = S.p.notes.find((x) => x.id === b.dataset.id);
  S.screen = note.screen; S.shown = note.version - 1; S.activeNote = note.id;
  renderLive();
  revealAnchor(note);
  const pin = wview.querySelector(`.pin[data-id="${note.id}"]`); if (pin && !pin.hidden) pin.focus({ preventScroll: true });
  announce(`Showing ${screenOf(S.p, note.screen).title}, version ${note.version}`);
});
// A pin can be moved to the spot it is about: drag it, or use the arrow keys while it has focus.
let pinDrag = null;
const noteById = (id) => S.p.notes.find((x) => x.id === id);
// Moving a pin sets its spot in the frame (x and y, as percentages) and, on a live screen,
// anchors it again to the element now under it.
function movePin(b, vx, vy) {
  const W = wview.clientWidth, H = wview.clientHeight, n = noteById(b.dataset.id);
  vx = Math.max(.02 * W, Math.min(.98 * W, vx)); vy = Math.max(.02 * H, Math.min(.98 * H, vy));
  b.style.left = vx + 'px'; b.style.top = vy + 'px';
  n.x = (vx / W) * 100; n.y = (vy / H) * 100;
  return { n, vx, vy };
}
wview.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.pin'); if (!b || e.button) return;
  const r = wview.getBoundingClientRect(); pinDrag = { b, r, x: e.clientX, y: e.clientY, moved: false }; b.setPointerCapture(e.pointerId);
});
wview.addEventListener('pointermove', (e) => {
  if (!pinDrag) return; const d = pinDrag;
  if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return; d.moved = true;
  movePin(d.b, e.clientX - d.r.left, e.clientY - d.r.top);
});
wview.addEventListener('pointerup', () => {
  if (pinDrag && pinDrag.moved) {
    const b = pinDrag.b;
    anchorAt(noteById(b.dataset.id), parseFloat(b.style.left), parseFloat(b.style.top));
    setTimeout(() => (pinDrag = null)); announce('Pin moved');
  } else pinDrag = null;
});
wview.addEventListener('keydown', (e) => {
  const b = e.target.closest('.pin'); if (!b || !e.key.startsWith('Arrow')) return;
  e.preventDefault(); e.stopPropagation();
  const W = wview.clientWidth, H = wview.clientHeight, step = (e.shiftKey ? 10 : 2) / 100;
  let vx = parseFloat(b.style.left), vy = parseFloat(b.style.top);
  if (e.key === 'ArrowLeft') vx -= step * W; if (e.key === 'ArrowRight') vx += step * W; if (e.key === 'ArrowUp') vy -= step * H; if (e.key === 'ArrowDown') vy += step * H;
  const m = movePin(b, vx, vy); anchorAt(m.n, m.vx, m.vy);
});
// The wheel over a pin scrolls the page under it, as it would without the pin.
wview.addEventListener('wheel', (e) => {
  if (!e.target.closest('.pin') || !liveDoc()) return;
  e.preventDefault(); const k = scaleOf(); frame.contentWindow.scrollBy(e.deltaX / k, e.deltaY / k);
}, { passive: false });
// A note picked from the list scrolls the page to its element first, if that has scrolled away.
function revealAnchor(note) {
  const doc = liveDoc(), pin = wview.querySelector(`.pin[data-id="${note.id}"]`);
  if (!doc || !note.anchor || !pin || !pin.hidden || unseen.has(note.id)) return;
  const el = doc.querySelector(note.anchor.sel), win = frame.contentWindow; if (!el) return;
  const r = el.getBoundingClientRect();
  win.scrollTo(0, Math.max(0, win.scrollY + r.top + note.anchor.fy * r.height - win.innerHeight / 2));
  placePins();
}
wview.addEventListener('click', (e) => {
  if (pinDrag && pinDrag.moved) { pinDrag = null; return; }
  const b = e.target.closest('.pin'); if (!b) return;
  S.activeNote = b.dataset.id; wview.querySelectorAll('.pin').forEach((x) => x.classList.toggle('on', x === b)); renderNotes();
  if (narrow() && det < 1) setDetent(1);
  else if (!narrow() && !notesOpen()) showNotes(true);
  const n = $(`#noteList .note[data-id="${b.dataset.id}"]`); if (n) { n.scrollIntoView({ block: 'nearest', behavior: reduce() ? 'auto' : 'smooth' }); n.focus({ preventScroll: true }); }
});
// ---------------- Add a note: place first, then type ----------------
// Add a note (or N) arms the view: the next click drops a pin there and a composer pops beside it.
// Enter saves, Escape cancels. "Note on the whole screen" opens the same composer without a pin.
const placer = $('#placer'), placeHint = $('#placeHint'), composer = $('#composer'), noteIn = $('#noteIn'), addBtn = $('#addNote');
let placing = false, draft = null;
addBtn.innerHTML = `${icon('plus')}Add a note`;
addBtn.setAttribute('aria-pressed', 'false');
export function startPlace() {
  if (!S.p || S.view !== 'live') return;
  closeComposer(false);
  placing = true; placer.hidden = false; win.classList.add('placing'); addBtn.setAttribute('aria-pressed', 'true');
  placeHint.textContent = coarse() ? 'Tap the spot the note is about' : 'Click the spot the note is about. Escape cancels.';
  placeHint.hidden = false;
  if (narrow()) setDetent(0);
}
function endPlace() {
  if (!placing) return;
  placing = false; placer.hidden = true; placeHint.hidden = true; win.classList.remove('placing'); addBtn.setAttribute('aria-pressed', 'false');
}
addBtn.addEventListener('click', () => (placing ? endPlace() : startPlace()));
$('#wholeNote').addEventListener('click', () => { endPlace(); closeComposer(false); draft = { whole: true }; openComposer(); });
placer.addEventListener('click', (e) => {
  const r = wview.getBoundingClientRect();
  const vx = Math.max(.02 * r.width, Math.min(.98 * r.width, e.clientX - r.left)), vy = Math.max(.02 * r.height, Math.min(.98 * r.height, e.clientY - r.top));
  endPlace();
  const pin = document.createElement('span'); pin.className = 'pin new pending'; pin.textContent = 'JL'; pin.setAttribute('aria-hidden', 'true');
  pin.style.left = vx + 'px'; pin.style.top = vy + 'px'; wview.querySelector('.pins').appendChild(pin);
  draft = { vx, vy, pin }; openComposer();
});
// Beside the pin: to its right, else its left, else under it; always inside the stage.
function openComposer() {
  const s = screenOf(S.p, S.screen), v = versionsOf(S.p)[S.shown];
  $('#cWhere').textContent = draft.whole ? `On the whole of ${s.title}, version ${v.n}` : `On ${s.title}, version ${v.n}`;
  clearNoteError(); noteIn.value = ''; composer.hidden = false;
  const ar = area.getBoundingClientRect(), wr = wview.getBoundingClientRect(), cw = composer.offsetWidth, ch = composer.offsetHeight;
  const pad = narrow() ? 16 : 12, floor = ar.height - (narrow() ? 104 : 12) - ch;
  let x, y, ox, oy;
  if (draft.whole) { x = (ar.width - cw) / 2; y = Math.max(pad, Math.min(floor, wr.top - ar.top + 24)); ox = '50%'; oy = '0px'; }
  else {
    const px = wr.left - ar.left + draft.vx, py = wr.top - ar.top + draft.vy;
    if (px + 22 + cw <= ar.width - pad) { x = px + 22; y = py - 22; }
    else if (px - 22 - cw >= pad) { x = px - 22 - cw; y = py - 22; }
    else { x = Math.max(pad, Math.min(ar.width - pad - cw, px - cw / 2)); y = py + 22 <= floor ? py + 22 : py - 22 - ch; }
    y = Math.max(pad, Math.min(floor, y));
    ox = px - x + 'px'; oy = py - y + 'px';
  }
  composer.style.left = x + 'px'; composer.style.top = y + 'px'; composer.style.setProperty('--ox', ox); composer.style.setProperty('--oy', oy);
  composer.style.animation = 'none'; void composer.offsetWidth; composer.style.animation = '';
  noteIn.focus({ preventScroll: true });
}
function closeComposer(refocus) {
  if (composer.hidden) return;
  composer.hidden = true; if (draft && draft.pin) draft.pin.remove(); draft = null;
  if (refocus) addBtn.focus({ preventScroll: true });
}
composer.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = noteIn.value.trim();
  if (!text) {
    const m = 'The note is empty. Write something, then press Enter.'; $('#cErr').textContent = m; $('#cErr').hidden = false;
    noteIn.setAttribute('aria-invalid', 'true'); noteIn.setAttribute('aria-describedby', 'cErr'); announce(m); noteIn.focus(); return;
  }
  const p = S.p, v = versionsOf(p)[S.shown], s = screenOf(p, S.screen), whole = draft.whole;
  const note = { id: newNoteId(), screen: s.id, who: 'JL', name: 'Jordan', when: 'just now', text, version: v.n, x: null, y: null };
  if (!whole) { note.x = draft.vx / wview.clientWidth * 100; note.y = draft.vy / wview.clientHeight * 100; anchorAt(note, draft.vx, draft.vy); }
  (p.notes = p.notes || []).push(note); reindex();
  closeComposer(false); S.activeNote = note.id;
  renderLive();
  $('#noteHint').textContent = whole ? 'Your note is on the whole screen.' : 'Your note is pinned. Drag the pin to move it, or focus it and use the arrow keys.';
  announce(`Note added to ${s.title}, version ${v.n}.`);
  const pin = wview.querySelector(`.pin[data-id="${note.id}"]`);
  (pin && !pin.hidden ? pin : $(`#noteList .note[data-id="${note.id}"]`))?.focus({ preventScroll: true });
});
// The error is tied to the field while it shows, and goes as soon as the person types.
function clearNoteError() { $('#cErr').hidden = true; noteIn.removeAttribute('aria-invalid'); noteIn.removeAttribute('aria-describedby'); }
noteIn.addEventListener('input', () => { if (noteIn.hasAttribute('aria-invalid')) clearNoteError(); });
noteIn.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); composer.requestSubmit(); }
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeComposer(true); }
});
$('#noteCancel').addEventListener('click', () => closeComposer(true));

// ---------------- Notes as a bottom sheet on a phone ----------------
// Three heights: a 96px peek (the count and Add a note), half the screen, and 92% of the panel.
// Tap the grabber to step up; drag it (or the header) to any of the three.
const notesEl = $('#notes'), grab = $('#notesGrab');
let det = 0;
function detents() { const H = notesEl.parentElement.clientHeight || innerHeight; return [96, Math.round(Math.min(H * .92, Math.max(240, innerHeight * .5))), Math.round(H * .92)]; }
export function setDetent(i) {
  if (!narrow()) { notesEl.style.height = notesEl.style.transform = ''; return; }
  det = i; const d = detents(), full = d[2];
  notesEl.style.height = full + 'px'; notesEl.style.transform = `translateY(${full - d[i]}px)`;
  notesEl.dataset.detent = ['peek', 'half', 'full'][i];
  grab.setAttribute('aria-expanded', i > 0); grab.setAttribute('aria-label', i < 2 ? 'Show more of the notes' : 'Show fewer notes');
}
{
  let sd = null, eat = false;
  const startDrag = (e) => { if (!narrow() || e.button || (e.target.closest('button') && e.target !== grab)) return; const d = detents(); sd = { y: e.clientY, t: performance.now(), base: d[2] - d[det], moved: false }; e.currentTarget.setPointerCapture(e.pointerId); };
  const moveDrag = (e) => {
    if (!sd) return; const dy = e.clientY - sd.y; if (!sd.moved && Math.abs(dy) < 6) return;
    sd.moved = true; notesEl.classList.add('dragging');
    const d = detents(); notesEl.style.transform = `translateY(${Math.max(0, Math.min(d[2] - d[0], sd.base + dy))}px)`;
  };
  const endDrag = (e) => {
    if (!sd) return; const s0 = sd; sd = null; notesEl.classList.remove('dragging'); if (!s0.moved) return;
    eat = true; setTimeout(() => (eat = false), 0);
    const d = detents(), vel = (e.clientY - s0.y) / Math.max(1, performance.now() - s0.t), shown = d[2] - (s0.base + e.clientY - s0.y) - vel * 160;
    let best = 0; d.forEach((h, k) => { if (Math.abs(h - shown) < Math.abs(d[best] - shown)) best = k; }); setDetent(best);
  };
  for (const el of [grab, notesEl.querySelector('.nh')]) { el.addEventListener('pointerdown', startDrag); el.addEventListener('pointermove', moveDrag); el.addEventListener('pointerup', endDrag); el.addEventListener('pointercancel', endDrag); }
  grab.addEventListener('click', () => { if (!eat) setDetent(det === 2 ? 0 : det + 1); });
}
narrowMQ.addEventListener('change', () => { det = 0; setDetent(0); paintDevice(); sizeWin(); });
$('#screenBtn').addEventListener('click', (e) => {
  const b = e.currentTarget; if (menuOpenFrom() === b) return closeMenu();
  openMenu(realScreens(S.p).map((sc) => ({ label: sc.title, checked: sc.id === S.screen, run: () => { S.screen = sc.id; S.activeNote = null; renderLive(); } })), b, b, 'Screens');
});
$('#reload').addEventListener('click', () => { if (frame) { frame.src = frame.dataset.src; toast('Reloaded'); } });
// Every version, newest first; the one shown is checked. The last row goes to History.
$('#verBtn').addEventListener('click', (e) => {
  const b = e.currentTarget; if (menuOpenFrom() === b) return closeMenu();
  const vs = versionsOf(S.p), n = vs.length;
  openMenu([
    ...vs.map((v, i) => ({ label: `Version ${v.n}`, meta: `${v.date} · ${v.who}`, sub: v.change || '', checked: i === S.shown,
      aria: `Version ${v.n}, ${v.date}, filed by ${v.who}${v.change ? `. ${v.change}` : ''}`,
      run: () => {
        if (i === S.shown) return;
        S.shown = i; S.activeNote = null; renderLive();
        announce(i === n - 1 ? `Showing version ${v.n}, the newest` : `Showing version ${v.n} of ${n}, from ${v.date}`);
      } })).reverse(),
    { sep: true },
    n > 1 ? { label: 'Compare in History', icon: 'history', run: () => { compareNext = true; go(`#/p/${S.p.id}/history`); } }
      : { label: 'Open History', icon: 'history', run: () => go(`#/p/${S.p.id}/history`) },
    { sep: true }, { note: `Branch <code>${esc(S.p.branch)}</code>` },
  ], b, b, 'Versions', { cls: 'wide' });
});
$('#toNewest').addEventListener('click', () => { S.shown = versionsOf(S.p).length - 1; renderLive(); $('#hProto').focus({ preventScroll: true }); });
$('#useVersion').addEventListener('click', () => {
  const vs = versionsOf(S.p), old = vs[S.shown], n = vs.length + 1;
  vs.push({ ...old, n, date: '30 November', who: 'Jordan', change: `Copied forward from version ${old.n}.` });
  S.p.versions = n; S.shown = n - 1; built.history = null;
  $('#nVersions').textContent = n; renderLive(); $('#hProto').focus({ preventScroll: true });
  toast(`Version ${old.n} is now version ${n}. Nothing was lost.`);
});

// ---------------- History ----------------
const hstage = $('#hstage'), scrub = $('#scrub');
const built = { history: null, screens: null };
const VW = 960;
const VH = () => VW * S.p.size[1] / S.p.size[0];
// History follows the screen picked in Live (or here): every version of that one screen.
const hKey = () => `${S.p.id}:${S.screen}`;
function buildHistory() {
  const p = S.p, vs = versionsOf(p), n = vs.length, s = screenOf(p, S.screen);
  hstage.innerHTML = '';
  H.wins = vs.map((v, i) => {
    const el = document.createElement('div'); el.className = 'hw'; el.dataset.i = i;
    el.style.width = VW + 'px'; el.style.height = VH() + 'px';
    const cap = stageCapture(p, s, v, i === n - 1);
    el.innerHTML = cap ? `<img src="${cap}" alt="">` : '';
    hstage.appendChild(el); return el;
  });
  H.slot = document.createElement('div'); H.slot.className = 'hslot'; H.slot.style.width = VW + 'px'; H.slot.style.height = VH() + 'px';
  H.slot.innerHTML = 'Add a version.<br>Paste a link or drop a&nbsp;zip.'; hstage.appendChild(H.slot);
  H.pinnedEl = document.createElement('div'); H.pinnedEl.className = 'hw'; H.pinnedEl.style.width = VW + 'px'; H.pinnedEl.style.height = VH() + 'px'; H.pinnedEl.style.opacity = 0; H.pinnedEl.style.pointerEvents = 'none';
  hstage.appendChild(H.pinnedEl);
  scrub.querySelectorAll('.tk, .gap').forEach((x) => x.remove());
  vs.forEach((v, i) => {
    const t = document.createElement('span'); t.className = 'tk'; t.style.left = (n === 1 ? 50 : (i / (n - 1)) * 100) + '%'; t.dataset.i = i; scrub.appendChild(t);
    if (i) { const g = document.createElement('span'); g.className = 'gap'; g.style.left = ((i - .5) / (n - 1)) * 100 + '%'; g.textContent = gapWords(vs[i - 1].date, v.date); scrub.appendChild(g); }
  });
  scrub.setAttribute('aria-valuemax', n);
  scrub.hidden = n === 1; $('#cmpBtn').hidden = n === 1;
  const hb = $('#hScreenBtn'); hb.hidden = realScreens(p).length < 2;
  hb.innerHTML = `<span>${esc(s.title)}</span>${icon('chev')}`; hb.setAttribute('aria-label', `Screen: ${s.title}`);
  built.history = hKey();
}
function gapWords(a, b) { const d = (s) => new Date(`${s} 2026`); const days = Math.round((d(b) - d(a)) / 864e5); return days < 14 ? plural(days, 'day') : plural(Math.round(days / 7), 'week'); }
// Set by Compare in History on the version pill: History opens in Compare, pinned on the version shown.
let compareNext = false;
function enterHistory() {
  if (built.history !== hKey()) buildHistory();
  H.mode = 'history'; H.pinned = null; H.pos = S.shown;
  if (compareNext) { compareNext = false; toggleCompare(); }
  requestAnimationFrame(placeHistory); placeHistory();
}
// Compare keeps time in order: the older version always on the left (on a phone, on top), the newer on the right.
const pinnedOlder = () => H.pinned != null && H.pinned < Math.round(H.pos);
function hBox() {
  const w = hstage.clientWidth, h = hstage.clientHeight, vh = VH();
  if (narrow()) {
    if (H.mode === 'compare') return { cx: w / 2, cy: h * (pinnedOlder() ? .75 : .25), s: Math.min((w - 32) / VW, (h / 2 - 20) / vh) };
    return { cx: w / 2, cy: h / 2, s: Math.min((w - 32) / VW, (h - 32) / vh) };
  }
  if (H.mode === 'compare') return { cx: w * (pinnedOlder() ? .73 : .27), cy: h / 2, s: Math.min((w * .4) / VW, (h - 56) / vh) };
  return { cx: w / 2, cy: h / 2, s: Math.min((w * .5) / VW, (h - 56) / vh) };
}
function placeHistory() {
  if (!S.p || S.view !== 'history' || !H.wins.length) return;
  const b = hBox(), w = hstage.clientWidth, n = H.wins.length, vh = VH();
  let c = b.s; if (n === 1) c = Math.min(c, (w - 120) / (VW * 1.9));
  const near = c * .86, sp1 = VW * c / 2 + VW * near / 2 + 40, sp2 = VW * near + 40;
  if (n === 1) b.cx -= sp1 / 2;
  const xOf = (k) => (Math.abs(k) <= 1 ? k * sp1 : Math.sign(k) * (sp1 + (Math.abs(k) - 1) * sp2));
  const at = H.pos;
  H.wins.forEach((el, i) => {
    const k = i - at, a = Math.abs(k);
    const s = c * (1 - .14 * Math.min(1, a));
    // Next-door versions step back by size alone: any fade of a dark capture over the light stage reads as a grey cast. Only the far ones fade.
    let op = (1 - .45 * Math.max(0, Math.min(1, a - 1))) * Math.max(0, Math.min(1, 3 - a));
    // In Compare the pinned version holds one side, so the scrubbed ones never pass under it.
    if (H.mode === 'compare' && (narrow() ? a > .5 : pinnedOlder() ? k < -.5 : k > .5)) op = 0;
    el.style.transform = `translate(${b.cx + xOf(k) - VW / 2}px, ${b.cy - vh / 2}px) scale(${s})`; el.style.opacity = op;
    el.style.zIndex = 10 - Math.round(a); el.style.pointerEvents = op > .05 ? 'auto' : 'none';
    el.classList.toggle('at', i === Math.round(at));
  });
  H.slot.style.transform = `translate(${b.cx + xOf(n - at) - VW / 2}px, ${b.cy - vh / 2}px) scale(${c * .86})`;
  H.slot.style.opacity = n === 1 ? 1 : 0;
  const vs = versionsOf(S.p);
  if (H.mode === 'compare' && H.pinned != null) {
    H.pinnedEl.innerHTML = H.wins[H.pinned].innerHTML;
    const px = narrow() ? w / 2 : w * (pinnedOlder() ? .27 : .73), py = narrow() ? hstage.clientHeight * (pinnedOlder() ? .25 : .75) : b.cy;
    H.pinnedEl.style.transform = `translate(${px - VW / 2}px, ${py - vh / 2}px) scale(${c})`; H.pinnedEl.style.opacity = 1;
    H.pinnedEl.dataset.side = pinnedOlder() ? 'older' : 'newer';
  } else H.pinnedEl.style.opacity = 0;
  const sw = scrub.clientWidth; $('#mk').style.setProperty('--mx', (n === 1 ? sw / 2 : (at / (n - 1)) * sw) - 1 + 'px');
  const i = Math.max(0, Math.min(n - 1, Math.round(at))), v = vs[i];
  scrub.setAttribute('aria-valuenow', i + 1); scrub.setAttribute('aria-valuetext', `Version ${v.n} of ${n}, ${v.date}`);
  scrub.querySelectorAll('.tk').forEach((t) => t.style.setProperty('--g', +t.dataset.i === i ? 1.6 : 1));
  $('#cmpBtn').setAttribute('aria-pressed', H.mode === 'compare');
  const pair = H.pinned != null ? [vs[H.pinned].n, v.n].sort((x, y) => x - y) : null;
  $('#hcapV').innerHTML = H.mode === 'compare' && pair ? `<b>Version ${pair[0]}</b> and <b>version ${pair[1]}</b>`
    : `<b>Version ${v.n} of ${n}</b> · ${v.date} · ${esc(v.who)}${i === n - 1 ? ' · newest' : ''}`;
  $('#hcapCh').textContent = H.mode === 'compare' && pair ? v.change : `${v.change} From ${v.from}.`;
  // The solid action only shows when it does something: on the newest, Live already shows it.
  const ov = $('#openVer'); ov.hidden = i === n - 1; ov.innerHTML = `Open version ${v.n} <kbd>Enter</kbd>`;
}
function hGo(i) { H.pos = Math.max(0, Math.min(H.wins.length - 1, i)); hstage.classList.remove('follow'); placeHistory(); }
function toggleCompare() {
  if (H.wins.length < 2) return;
  // Leaving Compare goes back to the version that was pinned, where the person started.
  if (H.mode === 'compare') { H.mode = 'history'; H.pos = H.pinned; H.pinned = null; }
  else { H.mode = 'compare'; H.pinned = Math.round(H.pos); H.pos = H.pinned > 0 ? H.pinned - 1 : H.pinned + 1; }
  placeHistory();
}
function openVersion() { S.shown = Math.round(H.pos); S.activeNote = null; go(`#/p/${S.p.id}/live`); }
hstage.addEventListener('click', (e) => { if (hDragMoved) return; const w = e.target.closest('.hw'); if (!w || w === H.pinnedEl) return; const i = +w.dataset.i; if (i === Math.round(H.pos)) openVersion(); else hGo(i); });
let hWheel;
hstage.addEventListener('wheel', (e) => {
  if (Math.abs(e.deltaX) < Math.abs(e.deltaY)) return;
  e.preventDefault(); const step = VW * hBox().s * .86 + 40; hstage.classList.add('follow');
  H.pos = Math.max(-.3, Math.min(H.wins.length - .7, H.pos + e.deltaX / step)); placeHistory();
  clearTimeout(hWheel); hWheel = setTimeout(() => hGo(Math.round(H.pos)), 120);
}, { passive: false });
let hDrag = null, hDragMoved = false;
hstage.addEventListener('pointerdown', (e) => { if (e.button) return; hDragMoved = false; hDrag = { x: e.clientX, start: H.pos, t: performance.now(), moved: false }; });
addEventListener('pointermove', (e) => {
  if (!hDrag) return; const dx = e.clientX - hDrag.x; if (Math.abs(dx) > 4) hDrag.moved = true; if (!hDrag.moved) return;
  hstage.classList.add('follow'); H.pos = Math.max(-.3, Math.min(H.wins.length - .7, hDrag.start - dx / (VW * hBox().s * .86 + 40))); placeHistory();
});
addEventListener('pointerup', (e) => {
  if (!hDrag) return; const d = hDrag; hDrag = null; if (!d.moved) return; hDragMoved = true; setTimeout(() => (hDragMoved = false), 0);
  const vel = (e.clientX - d.x) / (performance.now() - d.t);
  hGo(Math.abs(vel) > .5 ? Math.round(d.start) - Math.sign(vel) : Math.round(H.pos));
});
let scrubbing = false;
const scrubAt = (e) => { const r = scrub.getBoundingClientRect(); return Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (H.wins.length - 1)); };
scrub.addEventListener('pointerdown', (e) => { scrubbing = true; scrub.setPointerCapture(e.pointerId); hGo(scrubAt(e)); });
scrub.addEventListener('pointermove', (e) => { if (scrubbing) hGo(scrubAt(e)); });
scrub.addEventListener('pointerup', () => (scrubbing = false));
$('#cmpBtn').addEventListener('click', toggleCompare);
$('#openVer').addEventListener('click', openVersion);
$('#hScreenBtn').addEventListener('click', (e) => {
  const b = e.currentTarget; if (menuOpenFrom() === b) return closeMenu();
  openMenu(realScreens(S.p).map((sc) => ({ label: sc.title, checked: sc.id === S.screen, run: () => { S.screen = sc.id; S.activeNote = null; enterHistory(); } })), b, b, 'Screens');
});

// ---------------- Screens ----------------
const canvas = $('#canvas'), world = $('#world');
const cam = { x: 0, y: 0, z: 1 }; let camRaf, bounds;
const zlvl = $('#zlvl');
$('#zin').innerHTML = icon('zin'); $('#zout').innerHTML = icon('zout'); $('#zfit').innerHTML = icon('fit');
function draw() {
  world.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.z})`; canvas.style.setProperty('--z', cam.z); canvas.style.setProperty('--bx', `calc(50% + ${cam.x}px)`); canvas.style.setProperty('--by', `calc(50% + ${cam.y}px)`);
  const t = Math.round(cam.z * 100) + '%'; if (zlvl.textContent !== t) { zlvl.textContent = t; zlvl.setAttribute('aria-label', `Zoom ${t}. Reset to 100%`); }
}
function glideTo(t, d = 360) {
  cancelAnimationFrame(camRaf); if (reduce()) { Object.assign(cam, t); return draw(); }
  const f = { ...cam }, t0 = performance.now();
  const step = (now) => { const k = Math.min(1, (now - t0) / d), e = ease(k); for (const q of ['x', 'y', 'z']) cam[q] = f[q] + (t[q] - f[q]) * e; draw(); if (k < 1) camRaf = requestAnimationFrame(step); };
  camRaf = requestAnimationFrame(step);
}
function zoomAt(f, cx, cy) {
  const r = canvas.getBoundingClientRect(); cx = cx ?? r.left + r.width / 2; cy = cy ?? r.top + r.height / 2;
  const z = Math.min(2.5, Math.max(.15, cam.z * f)), ox = cx - r.left - r.width / 2, oy = cy - r.top - r.height / 2;
  return { z, x: ox - (ox - cam.x) * (z / cam.z), y: oy - (oy - cam.y) * (z / cam.z) };
}
// Opening shows the map at a size you can read, starting from the first screen; Fit shows all of it.
function fit(instant, readable) {
  const w = canvas.clientWidth, h = canvas.clientHeight, b = bounds; if (!b || !w) return;
  const all = Math.min(1, (w - 80) / (b.r - b.l), (h - 80) / (b.b - b.t));
  let t = { z: all, x: -((b.l + b.r) / 2) * all, y: -((b.t + b.b) / 2) * all };
  if (readable && all < .7) { const z = .7; t = { z, x: -w / 2 + 48 - b.l * z, y: -b.start * z }; }
  instant ? (Object.assign(cam, t), draw()) : glideTo(t);
}
let wires = [];
function buildScreens() {
  const p = S.p; world.innerHTML = '';
  const [w, h] = p.kind === 'phone' ? [150, 304] : [320, 200], colW = w + 170, rowH = h + 110, pos = {};
  for (const s of p.screens) {
    const node = !!s.kind, x = s.col * colW, y = s.row * rowH + (node ? h / 2 - 20 : 0);
    const notes = (p.notes || []).filter((n) => n.screen === s.id).length;
    let el;
    if (node) {
      el = document.createElement('div'); el.className = `node ${s.kind}`;
      el.innerHTML = `<b>${s.kind === 'broken' ? 'Broken link' : 'Leaves the site'}</b>${esc(s.title)}`;
    } else {
      el = document.createElement('button'); el.type = 'button'; el.className = 'scr';
      el.setAttribute('aria-label', `${s.title}${notes ? `, ${plural(notes, 'note')}` : ''}`);
      el.innerHTML = `<span class="num" aria-hidden="true"></span><span class="shot" style="width:${w}px;height:${h}px">${s.cap ? `<img src="${s.cap}" alt="" loading="lazy">` : ''}</span>${notes ? `<span class="cnt" aria-hidden="true">${icon('note')}${notes}</span>` : ''}<span class="sname" aria-hidden="true">${esc(s.title)}</span>`;
    }
    el.dataset.id = s.id; el.style.transform = `translate(${x}px, ${y}px)`;
    world.appendChild(el);
    pos[s.id] = { el, x, y, w: node ? 0 : w, h: node ? 40 : h, node };
  }
  for (const s of p.screens) if (s.kind) pos[s.id].w = pos[s.id].el.offsetWidth;
  const NS = 'http://www.w3.org/2000/svg', g = document.createElementNS(NS, 'svg'); g.setAttribute('class', 'wires'); g.setAttribute('width', 1); g.setAttribute('height', 1); g.setAttribute('aria-hidden', 'true'); world.prepend(g);
  wires = p.links.map(([a, b, label]) => {
    const A = pos[a], B = pos[b]; let d, x2, y2, dir;
    if (B.x > A.x + 10) { const x1 = A.x + A.w, y1 = A.y + A.h / 2; x2 = B.x; y2 = B.y + B.h / 2; const m = (x1 + x2) / 2; d = `M${x1},${y1} C${m},${y1} ${m},${y2} ${x2},${y2}`; dir = 0; }
    else if (B.x + 10 < A.x) { const x1 = A.x + A.w / 2, y1 = A.y; x2 = B.x + B.w / 2; y2 = B.y; const top = Math.min(y1, y2) - 80; d = `M${x1},${y1} C${x1},${top} ${x2},${top} ${x2},${y2}`; dir = 90; }
    else { const x1 = A.x + A.w, y1 = A.y + A.h / 2; x2 = B.x + B.w; y2 = B.y + B.h / 2; const bx = Math.max(x1, x2) + 70; d = `M${x1},${y1} C${bx},${y1} ${bx},${y2} ${x2},${y2}`; dir = 180; }
    const path = document.createElementNS(NS, 'path'); path.setAttribute('d', d);
    if (p.screens.find((s) => s.id === b).kind === 'broken') path.classList.add('broken');
    g.appendChild(path);
    const head = document.createElementNS(NS, 'path'); head.setAttribute('d', 'M0,0 L-8,-4.5 L-8,4.5 Z'); head.setAttribute('class', 'head'); head.setAttribute('transform', `translate(${x2},${y2}) rotate(${dir})`); g.appendChild(head);
    const mid = path.getPointAtLength(path.getTotalLength() / 2);
    const lab = document.createElement('div'); lab.className = 'wlabel'; lab.setAttribute('aria-hidden', 'true'); lab.textContent = label; lab.style.left = mid.x + 'px'; lab.style.top = mid.y + 'px'; world.appendChild(lab);
    return { a, b, path, head, lab };
  });
  const all = Object.values(pos);
  const firstPos = pos[first(p)];
  bounds = { start: firstPos.y + firstPos.h / 2, l: Math.min(...all.map((r) => r.x)) - 20, t: Math.min(...all.map((r) => r.y)) - 30, r: Math.max(...all.map((r) => r.x + r.w)) + 80, b: Math.max(...all.map((r) => r.y + r.h)) + 40 };
  const flows = $('#flows');
  flows.innerHTML = `<button type="button" aria-pressed="true" data-flow="">All links</button>` + p.flows.map((f, i) => `<button type="button" aria-pressed="false" data-flow="${i}">${esc(f.name)}</button>`).join('');
  flows.hidden = !p.flows.length;
  showPath(null);
  built.screens = p;
}
function showPath(path) {
  const inPath = (a, b) => path && path.some((x, i) => x === a && path[i + 1] === b);
  wires.forEach((w) => { const on = inPath(w.a, w.b); [w.path, w.head, w.lab].forEach((n) => { n.classList.toggle('on', on); n.classList.toggle('faint', !!path && !on); }); });
  world.querySelectorAll('.scr, .node').forEach((el) => {
    const i = path ? path.indexOf(el.dataset.id) : -1; el.classList.toggle('inpath', i >= 0); el.classList.toggle('faint', !!path && i < 0);
    const n = el.querySelector('.num'); if (n) n.textContent = i >= 0 ? i + 1 : '';
  });
}
function highlight(id) {
  const linked = new Set([id]); wires.forEach((w) => { if (w.a === id || w.b === id) { linked.add(w.a); linked.add(w.b); } });
  wires.forEach((w) => { const on = w.a === id || w.b === id; [w.path, w.head, w.lab].forEach((n) => { n.classList.toggle('on', on); n.classList.toggle('faint', !on); }); });
  world.querySelectorAll('.scr, .node').forEach((el) => el.classList.toggle('faint', !linked.has(el.dataset.id)));
}
const restorePath = () => { const b = $('#flows [aria-pressed="true"]'); showPath(b && b.dataset.flow !== '' ? S.p.flows[+b.dataset.flow].path : null); };
$('#flows').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $('#flows').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); restorePath(); });
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  world.addEventListener('pointerover', (e) => { const s = e.target.closest('.scr'); if (s && !pan?.moved) highlight(s.dataset.id); });
  world.addEventListener('pointerout', (e) => { const s = e.target.closest('.scr'); if (s && !s.contains(e.relatedTarget)) restorePath(); });
}
function enterScreens() {
  if (built.screens !== S.p) buildScreens();
  // On a phone the map opens fitted to the width; pinch to look closer.
  requestAnimationFrame(() => fit(true, !narrow()));
}
// Pan by dragging anywhere, zoom with a pinch or Ctrl and the wheel. A click without a drag opens the screen.
let pan = null, pinch0 = null;
const mapPinch = trackPinch(canvas, {
  start: (st) => { cancelAnimationFrame(camRaf); pan = { moved: true }; pinch0 = { ...cam, mx: st.mx, my: st.my }; },
  move: (k, mx, my) => {
    const r = canvas.getBoundingClientRect(), z = Math.min(2.5, Math.max(.15, pinch0.z * k));
    const wx = (pinch0.mx - r.left - r.width / 2 - pinch0.x) / pinch0.z, wy = (pinch0.my - r.top - r.height / 2 - pinch0.y) / pinch0.z;
    cam.z = z; cam.x = mx - r.left - r.width / 2 - wx * z; cam.y = my - r.top - r.height / 2 - wy * z; draw();
  },
  end: () => { pinch0 = null; setTimeout(() => (pan = null), 0); },
});
canvas.addEventListener('pointerdown', (e) => { if (e.button || mapPinch.fingers() > 1) return; cancelAnimationFrame(camRaf); pan = { x: e.clientX, y: e.clientY, ox: cam.x, oy: cam.y, moved: false, id: e.pointerId }; });
canvas.addEventListener('pointermove', (e) => {
  if (!pan || pinch0 || pan.x == null) return; const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
  if (!pan.moved && Math.hypot(dx, dy) > 4) { pan.moved = true; canvas.classList.add('panning'); canvas.setPointerCapture(pan.id); }
  if (pan.moved) { cam.x = pan.ox + dx; cam.y = pan.oy + dy; draw(); }
});
const endPan = () => { if (!pan) return; const moved = pan.moved; canvas.classList.remove('panning'); setTimeout(() => (pan = null), 0); if (!moved) pan = null; };
canvas.addEventListener('pointerup', endPan); canvas.addEventListener('pointercancel', endPan);
canvas.addEventListener('click', (e) => {
  if (pan && pan.moved) { e.preventDefault(); return; }
  const b = e.target.closest('.scr'); if (!b) return;
  S.screen = b.dataset.id; S.shown = versionsOf(S.p).length - 1; S.activeNote = null; go(`#/p/${S.p.id}/live`);
}, true);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cancelAnimationFrame(camRaf); if (e.ctrlKey || e.metaKey) { Object.assign(cam, zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY)); } else { cam.x -= e.deltaX; cam.y -= e.deltaY; } draw(); }, { passive: false });
// Keyboard: a focused screen is brought into view.
world.addEventListener('focusin', (e) => {
  const b = e.target.closest('.scr'); if (!b) return;
  const r = b.getBoundingClientRect(), c = canvas.getBoundingClientRect();
  if (r.left < c.left + 20 || r.right > c.right - 20 || r.top < c.top + 20 || r.bottom > c.bottom - 20) glideTo({ ...cam, x: cam.x + (c.left + c.width / 2 - (r.left + r.width / 2)), y: cam.y + (c.top + c.height / 2 - (r.top + r.height / 2)) });
});
// The same zoom group and keys as the canvas, 16px from the panel's corner.
export const screensZoom = {
  in: () => glideTo(zoomAt(1.25)),
  out: () => glideTo(zoomAt(0.8)),
  reset: () => glideTo(zoomAt(1 / cam.z)),
  fit: () => fit(false),
};
$('#zin').addEventListener('click', screensZoom.in);
$('#zout').addEventListener('click', screensZoom.out);
$('#zfit').addEventListener('click', screensZoom.fit);
zlvl.addEventListener('click', screensZoom.reset);
addEventListener('resize', () => { if (S.view === 'screens' && S.p) fit(true); });

// ---------------- Keys ----------------
// Returns true when the key was used. Left and Right never change the version in Live.
export function protoKey(e) {
  const k = e.key, inField = e.target.closest('input, textarea');
  if (S.view === 'history' && !inField) {
    const onControl = e.target.closest('button, a, iframe');
    if (k === 'ArrowLeft') { hGo(Math.round(H.pos) - 1); return true; }
    if (k === 'ArrowRight') { hGo(Math.round(H.pos) + 1); return true; }
    if (k === 'Home') { hGo(0); return true; }
    if (k === 'End') { hGo(H.wins.length - 1); return true; }
    if (k === 'c' || k === 'C') { if (e.metaKey || e.ctrlKey) return false; toggleCompare(); return true; }
    if (k === 'Enter' && !onControl) { openVersion(); return true; }
    if (k === 'Escape') { if (H.mode === 'compare') toggleCompare(); else go(`#/p/${S.p.id}/live`); return true; }
  }
  if (S.view === 'screens' && k === 'Escape' && !inField) { go(`#/p/${S.p.id}/live`); return true; }
  if (S.view === 'live') {
    if (k === 'Escape' && placing) { endPlace(); addBtn.focus({ preventScroll: true }); return true; }
    if ((k === 'n' || k === 'N') && !inField && !e.metaKey && !e.ctrlKey && !e.altKey) { startPlace(); return true; }
    if (k === 'Escape' && inField) { e.target.blur(); $('#hProto').focus({ preventScroll: true }); return true; }
  }
  return false;
}
export const resetBuilt = () => { built.history = built.screens = null; };
