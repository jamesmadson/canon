// Round four: round two's canvas (folders, frames, pan and zoom) with round three's fixes.
// Routes live in the hash so Back works: #/, #/project/<id>, #/p/<id>/<live|history|screens>, #/archived.
// A project can hold child projects, one level deep: #/project/<child> works like any other project.
import { projects, protos, esc, plural, projectOf, protoOf, pname, pathName, parentOf, childrenOf, topProjects, projectTree, liveProjects, protosIn, protosUnder, saveArchive, reindex, getIndex, normalizeParents, versionsOf } from './app4-store.js';
import { search, answer, matchedWords, parseCommand } from './spatial-rag.js';
import { $, icon, reduce, ease, trackPinch, openMenu, closeMenu, menuOpenFrom, menuIsOpen, toast, undoLast, renameInline, themeNow, setTheme, announce } from './app4-ui.js';
import { S, initProto, openProto, prepare, protoHeading, protoKey, resetBuilt, pauseLive, screensZoom } from './app4-proto.js';
import { initPalette, openPalette, paletteIsOpen } from './app4-palette.js';

const narrowMQ = matchMedia('(max-width: 699px)');
const narrow = () => narrowMQ.matches;
const L1 = $('#lvl1'), L2 = $('#lvl2'), w1 = $('#w1'), w2 = $('#w2');
const PROTO = $('#vProto'), ARCH = $('#vArchived'), plist = $('#plist');
const askbar = $('#askbar'), askInput = $('#ask'), results = $('#results'), zoomG = $('#zoom');
const noteCount = (p) => (p.notes || []).length;
// A quiet count for captions, only when there is more than one version.
const versionCount = (p) => { const n = versionsOf(p).length; return n > 1 ? plural(n, 'version') : ''; };
let route = { view: 'home' }, freshId = null, current = null;

$('#settings').innerHTML = `${icon('gear')}<span>Settings</span>`;
$('#askGo').innerHTML = icon('up');
$('#reload').innerHTML = icon('reload');
$('#lzin').innerHTML = icon('zin'); $('#lzout').innerHTML = icon('zout'); $('#lzfit').innerHTML = icon('fit');

// ---------- Camera: pan by dragging, wheel to scroll, Ctrl+wheel or a pinch to zoom, double tap on touch ----------
// With a mouse a drag pans from empty space and moves a frame; with a finger a drag always pans, items included.
// Nothing runs while the canvas is still; will-change is set only while it moves.
const ITEM = '.item, .folder, .rcard';
function camera(stage, world, lvl) {
  const v = { x: 0, y: 0, z: 1 }; let raf, idle;
  const moving = () => { world.classList.add('moving'); clearTimeout(idle); idle = setTimeout(() => world.classList.remove('moving'), 200); };
  const draw = () => {
    world.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.z})`; stage.style.setProperty('--z', v.z); stage.style.setProperty('--bx', `calc(50% + ${v.x}px)`); stage.style.setProperty('--by', `calc(50% + ${v.y}px)`);
    if (level() === lvl) showLevel(v.z);
  };
  const stop = () => cancelAnimationFrame(raf);
  const glideTo = (t, d = 400) => {
    stop(); if (reduce()) { Object.assign(v, t); return draw(); }
    const f = { ...v }, t0 = performance.now();
    const step = (now) => { const p = Math.min(1, (now - t0) / d), e = ease(p); for (const k of ['x', 'y', 'z']) v[k] = f[k] + (t[k] - f[k]) * e; draw(); moving(); if (p < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  };
  const zoomAt = (factor, cx = innerWidth / 2, cy = innerHeight / 2, glide) => {
    const z = Math.min(2.5, Math.max(0.15, v.z * factor)), ox = cx - innerWidth / 2, oy = cy - innerHeight / 2;
    const t = { z, x: ox - (ox - v.x) * (z / v.z), y: oy - (oy - v.y) * (z / v.z) }; glide ? glideTo(t) : (Object.assign(v, t), draw(), moving());
  };
  const zoomTo = (z, cx, cy, glide = true) => zoomAt(z / v.z, cx, cy, glide);
  stage.addEventListener('wheel', (e) => { e.preventDefault(); stop(); if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY); else { v.x -= e.deltaX; v.y -= e.deltaY; draw(); moving(); } }, { passive: false });

  // A click that ends a pan, a pinch or a long press never opens what is under it.
  let eatUntil = 0, eatNextUp = false;
  const eatClick = () => { eatUntil = performance.now() + 450; };
  // On the window, not the stage: after a long press the action sheet opens under the finger, and the
  // click that ends the press must not land on one of its rows.
  addEventListener('click', (e) => { if (performance.now() < eatUntil) { e.preventDefault(); e.stopPropagation(); eatUntil = 0; } }, true);
  let pan = null, press = null, lastTap = null, p0 = null;
  const cancelPress = () => { clearTimeout(press); press = null; };
  // Two fingers: scale about their midpoint, 0.5 to 2.5, keeping the spot under the fingers under them.
  const pinch = trackPinch(stage, {
    start: (st) => { stop(); pan = null; cancelPress(); stage.classList.remove('panning'); p0 = { ...v, mx: st.mx, my: st.my }; },
    move: (k, mx, my) => {
      const z = Math.min(2.5, Math.max(0.5, p0.z * k)), wx = (p0.mx - innerWidth / 2 - p0.x) / p0.z, wy = (p0.my - innerHeight / 2 - p0.y) / p0.z;
      v.z = z; v.x = mx - innerWidth / 2 - wx * z; v.y = my - innerHeight / 2 - wy * z; draw(); moving();
    },
    end: () => eatClick(),
  });
  stage.addEventListener('pointerdown', (e) => {
    if (e.button || pinch.active() || pinch.fingers() > 1) return;
    const touch = e.pointerType === 'touch', onItem = e.target.closest(ITEM);
    if (!touch && onItem) return;
    stop(); pan = { x: e.clientX, y: e.clientY, ox: v.x, oy: v.y, moved: false, touch, axis: null, onItem };
    if (!touch) stage.setPointerCapture(e.pointerId);
    // Hold a finger on a folder or a frame for half a second: its options open as an action sheet.
    if (touch && onItem && !onItem.classList.contains('newp')) press = setTimeout(() => { press = null; if (pan && !pan.moved) { pan = null; eatNextUp = true; longPress(onItem); } }, 500);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!pan || pinch.active()) return;
    const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
    if (!pan.moved && Math.hypot(dx, dy) > (pan.touch ? 8 : 4)) {
      pan.moved = true; cancelPress(); stage.classList.add('panning');
      // On a phone at 100% the canvas reads like a list: a mostly vertical drag only scrolls.
      if (pan.touch && narrow() && v.z <= 1.01 && Math.abs(dy) >= Math.abs(dx)) pan.axis = 'y';
    }
    if (pan.moved) { if (pan.axis !== 'y') v.x = pan.ox + dx; v.y = pan.oy + dy; draw(); moving(); }
  });
  const end = (e) => {
    cancelPress();
    if (eatNextUp) { eatNextUp = false; eatClick(); }
    if (!pan) return;
    const p = pan; pan = null; stage.classList.remove('panning');
    if (p.moved) { eatClick(); return; }
    if (e.type !== 'pointerup' || p.onItem) return;
    closeResults(false);
    // Double tap on the canvas: 2x about the tap, and back to 100% the next time.
    if (p.touch) {
      const now = performance.now();
      if (lastTap && now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) { lastTap = null; v.z > 1.2 ? zoomTo(1, e.clientX, e.clientY) : zoomTo(Math.min(2.5, v.z * 2), e.clientX, e.clientY); }
      else lastTap = { t: now, x: e.clientX, y: e.clientY };
    }
  };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  // A focused folder or frame that sits off screen is brought into view.
  world.addEventListener('focusin', (e) => {
    const it = e.target.closest('.folder, .item, .rcard'); if (!it) return;
    const r = it.getBoundingClientRect(), top = padTop() - 16, bottom = innerHeight - padBottom();
    if (r.left < 20 || r.right > innerWidth - 20 || r.top < top || r.bottom + 60 > bottom) {
      const dx = r.width > innerWidth - 40 ? 0 : innerWidth / 2 - (r.left + r.width / 2);
      const dy = r.height + 60 > bottom - top ? top - r.top : (top + bottom) / 2 - (r.top + r.height / 2 + 30);
      glideTo({ ...v, x: v.x + dx, y: v.y + dy });
    }
  });
  draw();
  return { v, draw, glideTo, zoomAt, zoomTo, stop };
}
// The zoom level, shown in the group and read out as its label.
let shownLevel = '';
function showLevel(z) {
  const t = Math.round(z * 100) + '%'; if (t === shownLevel) return; shownLevel = t;
  const b = $('#lzlvl'); b.textContent = t; b.setAttribute('aria-label', `Zoom ${t}. Reset to 100%`);
}
let b1, b2;
const level = () => (route.view === 'home' ? 1 : route.view === 'project' ? 2 : 3);
const c1 = camera(L1, w1, 1), c2 = camera(L2, w2, 2);
const camNow = () => (level() === 1 ? c1 : c2);
// Room kept clear for the top chrome (and on a phone the title under it) and for the bar below.
function padTop() { const h = $('#crumbs h1'); return narrow() && h ? Math.round(h.getBoundingClientRect().bottom + 20) : 96; }
const padBottom = () => (narrow() ? 88 : 124);
const sideMargin = () => (narrow() ? 24 : 120);
// Fit never goes below half size, where names are still readable: past that it shows the top of
// everything at half size, centred across, and people scroll down for the rest.
const FIT_MIN = 0.5;
function fitTo(cam, b, max, instant) {
  const top = padTop(), bottom = padBottom(), side = narrow() ? 48 : 240;
  const all = Math.min(max, (innerWidth - side) / (b.r - b.l), (innerHeight - top - bottom) / (b.b - b.t)), z = Math.max(FIT_MIN, all);
  const t = all >= FIT_MIN ? { z, x: -((b.l + b.r) / 2) * z, y: -((b.t + b.b) / 2) * z + (top - bottom) / 2 }
    : { z, x: -((b.l + b.r) / 2) * z, y: top - innerHeight / 2 - b.t * z };
  instant ? (Object.assign(cam.v, t), cam.draw()) : cam.glideTo(t);
}
// Both levels open at 100%, laid out to the window, anchored at the top: people scroll down for more.
// Fit (the button or Shift+1) shows everything at once.
function fitNow(instant, all) {
  const L = level(); if (L > 2) return;
  const cam = L === 1 ? c1 : c2, b = L === 1 ? b1 : b2; if (!b) return;
  if (all) return fitTo(cam, b, L === 1 ? 1 : .95, instant);
  // Centred like the projects; on a phone that leaves the 24px gutters.
  const left = Math.max(narrow() ? 24 : 48, (innerWidth - b.gridW) / 2);
  const t = { z: 1, x: -innerWidth / 2 + left, y: -innerHeight / 2 + padTop() + (L === 1 ? 0 : 8) };
  instant ? (Object.assign(cam.v, t), cam.draw()) : cam.glideTo(t);
}

// ---------- Folders ----------
// The folder front and its tab as one outline: tab corners of 11, a concave fillet of 11 into the
// front's top edge, front corners of 14. Returns the front's path (in its own box), its top edge
// for the rim, and the clip for the captures (in the folder's box): everything above that outline.
export function folderShape(w, h, front = 96, tab = 16, tabEnd = 96) {
  const r = 11, R = 14, fh = front + tab, y0 = h - fh, a = tabEnd, n = (v) => +v.toFixed(2);
  let down, up, tabRight;
  if (tab >= 2 * r) {
    tabRight = a + 2 * r;
    down = (y) => `A${r} ${r} 0 0 1 ${a + r} ${y + r} V${y + tab - r} A${r} ${r} 0 0 0 ${tabRight} ${y + tab}`;
    up = (y) => `A${r} ${r} 0 0 1 ${a + r} ${y + tab - r} V${y + r} A${r} ${r} 0 0 0 ${a} ${y}`;
  } else {
    // Too short for two quarter turns: the convex and concave arcs meet halfway, tangent to each other.
    const dy = 2 * r - tab, dx = n(Math.sqrt(4 * r * r - dy * dy)), px = n(a + dx / 2);
    tabRight = n(a + dx);
    down = (y) => `A${r} ${r} 0 0 1 ${px} ${n(y + tab / 2)} A${r} ${r} 0 0 0 ${tabRight} ${y + tab}`;
    up = (y) => `A${r} ${r} 0 0 1 ${px} ${n(y + tab / 2)} A${r} ${r} 0 0 0 ${a} ${y}`;
  }
  const top = `M0 ${r} A${r} ${r} 0 0 1 ${r} 0 H${a} ${down(0)} H${w - R} A${R} ${R} 0 0 1 ${w} ${tab + R}`;
  return {
    fh, top,
    front: `${top} V${fh - R} A${R} ${R} 0 0 1 ${w - R} ${fh} H${R} A${R} ${R} 0 0 1 0 ${fh - R} Z`,
    stack: `M-160 -360 H${w + 160} V${y0 + tab} H${tabRight} ${up(y0)} H-160 Z`,
  };
}
// A child project inside its parent's stack: a small folder with a tab, its cover set into it.
function miniFolder(w, h) {
  const r = 9, tw = 96, th = 14;
  return `M0 ${r} A${r} ${r} 0 0 1 ${r} 0 H${tw - r} A${r} ${r} 0 0 1 ${tw} ${r} V${th} H${w - r} A${r} ${r} 0 0 1 ${w} ${th + r} V${h - r} A${r} ${r} 0 0 1 ${w - r} ${h} H${r} A${r} ${r} 0 0 1 0 ${h - r} Z`;
}
const coverOf = (projId) => (protosUnder(projId).find((p) => p.cap) || {}).cap;
// Folder size and grid: 320 by 260 with 48 across and 64 down; on a phone one column, the window less two 24 gutters.
function folderMetrics() {
  const n = narrow(), W = n ? innerWidth - 48 : 320, H = n ? 236 : 260, gx = n ? 24 : 48, gy = n ? 24 : 64;
  return { W, H, gx, gy, cols: n ? 1 : Math.max(1, Math.floor((innerWidth - 96) / (W + gx))) };
}
function folderEl(proj, W, H) {
  const kids = childrenOf(proj.id), items = protosUnder(proj.id), notes = items.reduce((k, p) => k + noteCount(p), 0), shape = folderShape(W, H);
  const meta = [kids.length ? plural(kids.length, 'project') : '', plural(items.length, 'prototype'), notes ? plural(notes, 'note') : ''].filter(Boolean).join(' · ');
  let stack;
  if (kids.length) {
    const mini = miniFolder(W - 44, 176);
    stack = kids.slice(0, 3).map((k, i) => { const c = coverOf(k.id); return `<div class="sheet sub s${3 - i}" data-child="${k.id}"><div class="mf" style="clip-path: path('${mini}')">${c ? `<img src="${c}" alt="" loading="lazy" decoding="async">` : ''}</div></div>`; }).reverse().join('');
  } else stack = items.filter((p) => p.cap).slice(0, 3).map((p, k) => `<div class="sheet s${3 - k}"><img src="${p.cap}" alt="" loading="lazy" decoding="async"></div>`).reverse().join('');
  const el = document.createElement('div'); el.className = 'folder'; el.dataset.id = proj.id;
  el.style.width = W + 'px'; el.style.height = H + 'px';
  // Paint order matters: the glass front comes before the captures, so its blur only ever reads the
  // folder's back. The captures are clipped to the front's outline, so they never overlap it.
  el.innerHTML = `<div class="back"></div>
    <div class="front" style="clip-path: path('${shape.front}')"><h2 id="fn-${proj.id}">${esc(proj.name)}</h2><span id="fm-${proj.id}">${meta}</span></div>
    <div class="stack" style="clip-path: path('${shape.stack}')">${stack}</div>
    <button type="button" class="open" aria-labelledby="fn-${proj.id}" aria-describedby="fm-${proj.id}" aria-keyshortcuts="F2 Shift+F10"></button>
    <svg class="rim" width="${W}" height="${shape.fh}" viewBox="0 0 ${W} ${shape.fh}" aria-hidden="true"><path class="lo" d="${shape.top}" transform="translate(0 -.5)"/><path class="hi" d="${shape.top}" transform="translate(0 .5)"/></svg>
    <button type="button" class="ib more" aria-label="Options for ${esc(proj.name)}" aria-haspopup="menu" aria-expanded="false">${icon('dots')}</button>`;
  return el;
}

// ---------- Level 1: Recent, then the top-level projects ----------
function drawProjects() {
  w1.innerHTML = '';
  const m = folderMetrics(), top = topProjects(), tiles = top.length + 1, cols = Math.min(m.cols, tiles);
  const gridW = cols * m.W + (cols - 1) * m.gx;
  // Recent comes first in the page, so it comes first in the tab order too.
  const recent = drawRecent((innerWidth - gridW) / 2);
  const y0 = recent.has ? (narrow() ? 238 : 232) : 0;
  const place = (el, i) => { el.style.setProperty('--x', (i % cols) * (m.W + m.gx) + 'px'); el.style.setProperty('--y', y0 + Math.floor(i / cols) * (m.H + m.gy) + 'px'); el.style.setProperty('--i', i); };
  top.forEach((proj, i) => { const el = folderEl(proj, m.W, m.H); place(el, i); w1.appendChild(el); });
  const add = document.createElement('div'); add.className = 'folder newp'; add.style.width = m.W + 'px'; add.style.height = m.H + 'px';
  add.innerHTML = `<button type="button" class="open" id="newProject"><span>${icon('plus')}New project</span></button>`;
  place(add, top.length); w1.appendChild(add);
  const rows = Math.ceil(tiles / cols);
  b1 = { l: -40, r: Math.max(gridW, recent.w) + 40, t: recent.has ? -40 : -20, b: y0 + rows * m.H + (rows - 1) * m.gy + 20, gridW };
}
// Recent: the last six prototypes opened (or, before any is opened, in listing order), starred first.
// Archived prototypes and prototypes in archived projects never show.
export function recentProtos() {
  return protos.map((p, i) => ({ p, i })).filter(({ p }) => !p.archived && !(projectOf(p.project) || {}).archived)
    .sort((a, b) => (b.p.openedAt || 0) - (a.p.openedAt || 0) || a.i - b.i).map((x) => x.p)
    .slice(0, 6).sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0));
}
function drawRecent(left) {
  let list = recentProtos(); if (!list.length) return { has: false, w: 0 };
  // On a wide window as many as fit beside the grid; on a phone all six, in a row that scrolls sideways.
  if (!narrow()) list = list.slice(0, Math.max(1, Math.min(6, Math.floor((innerWidth - left - 24 + 32) / 202))));
  const sec = document.createElement('section'); sec.className = 'recent'; sec.setAttribute('aria-labelledby', 'recentH');
  sec.style.setProperty('--x', (narrow() ? -left : 0) + 'px');
  sec.innerHTML = `<div class="rhead"><h2 id="recentH">Recent</h2><p class="sample">Test copy with sample data. Nothing is saved anywhere but this&nbsp;browser.</p></div><div class="rrow">${list.map((p) => `<div class="rcard" data-id="${p.id}">
      <div class="frame"><div class="shot">${p.cap ? `<img src="${p.cap}" alt="" loading="lazy" decoding="async">` : ''}</div></div>
      <button type="button" class="open" aria-labelledby="rn-${p.id}" aria-describedby="rp-${p.id}"></button>
      <div class="rcap"><b id="rn-${p.id}">${esc(p.title)}</b>${p.starred ? `<span class="st">${icon('star')}<span class="sr">Starred</span></span>` : ''}<span id="rp-${p.id}" class="rmeta"><span class="pth" data-p="${p.project}">${esc(pathName(p.project))}</span>${versionCount(p) ? `<span class="vc">&nbsp;· ${versionCount(p)}</span>` : ''}</span></div></div>`).join('')}</div>`;
  w1.appendChild(sec);
  // A path that would cut off beside the version count shows its own project name, and keeps the parent for screen readers.
  sec.querySelectorAll('.rmeta .pth').forEach((el) => {
    const up = parentOf(el.dataset.p);
    if (up && el.nextElementSibling && el.scrollWidth > el.clientWidth + 1) el.innerHTML = `<span class="sr">${esc(up.name)} / </span>${esc(pname(el.dataset.p))}`;
  });
  return { has: true, w: narrow() ? 0 : list.length * 170 + (list.length - 1) * 32 };
}
// Folders behave the same on both levels: open, options, F2, Shift+F10, right-click.
function folderClick(e) {
  const f = e.target.closest('.folder'); if (!f) return false;
  if (f.classList.contains('newp')) { newProjectHere(); return true; }
  const more = e.target.closest('.more');
  if (more) { if (menuOpenFrom() === more) closeMenu(); else projectMenu(projectOf(f.dataset.id), more, more, true); return true; }
  if (e.target.closest('.open')) openProject(f.dataset.id, f);
  return true;
}
function folderKey(e) {
  const f = e.target.closest('.folder:not(.newp)'); if (!f || !e.target.closest('.open')) return;
  if (e.key === 'F2') { e.preventDefault(); renameProject(projectOf(f.dataset.id), 'folder'); }
  if ((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu') { e.preventDefault(); const m = f.querySelector('.more'); projectMenu(projectOf(f.dataset.id), m, m, true); }
}
function folderContext(e) {
  const f = e.target.closest('.folder:not(.newp)'); if (!f) return false;
  e.preventDefault(); if (e.pointerType === 'touch') return true;
  const m = f.querySelector('.more'); projectMenu(projectOf(f.dataset.id), e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : m, m, true); return true;
}
w1.addEventListener('click', (e) => {
  const rc = e.target.closest('.rcard');
  if (rc && e.target.closest('.open')) { const p = protoOf(rc.dataset.id); current = p.project; prepare(p); go(`#/p/${p.id}/live`); return; }
  folderClick(e);
});
L1.addEventListener('contextmenu', (e) => { if (folderContext(e)) return; const rc = e.target.closest('.rcard'); if (rc) { e.preventDefault(); if (e.pointerType !== 'touch') protoMenu(protoOf(rc.dataset.id), { x: e.clientX, y: e.clientY }, rc.querySelector('.open'), true); } });
w1.addEventListener('keydown', folderKey);
// A long press on touch opens the same options, as an action sheet.
function longPress(el) {
  if (el.classList.contains('folder')) { const m = el.querySelector('.more'); return projectMenu(projectOf(el.dataset.id), m, m, true); }
  const p = protoOf(el.dataset.id); if (!p) return;
  protoMenu(p, el, el.querySelector('.more') || el.querySelector('.open'), true);
}

// ---------- Level 2: a project's child projects, then its prototypes ----------
// Frames get smaller as a project grows, so more fit across: 400 wide up to 6 items, 280 up to 12, 200 past that.
const SIZE = (count = 1) => { const w = narrow() ? Math.min(400, innerWidth - 58) : count <= 6 ? 400 : count <= 12 ? 280 : 200; return { web: [w, Math.round(w * .625)], phone: [170, 344] }; };
let els = new Map();
function frameHTML(p, sz) {
  const [w, h] = sz[p.kind], n = noteCount(p);
  const sheets = p.versions > 2 ? `<div class="sheet-v s2">${p.older ? `<img src="${p.older}" alt="" loading="lazy">` : ''}</div><div class="sheet-v s1"></div>` : p.versions > 1 ? `<div class="sheet-v s1">${p.older ? `<img src="${p.older}" alt="" loading="lazy">` : ''}</div>` : '';
  return `${sheets}<div class="frame">
      ${p.kind === 'phone' ? '' : `<div class="titlebar">${icon('folder')}<span class="name" title="${esc(p.branch)}">${esc(p.branch)}</span>${p.starred ? `<span class="st">${icon('star')}<span class="sr">Starred</span></span>` : ''}</div>`}
      <div class="shot" style="width:${w}px;height:${h}px">${p.cap ? `<img src="${p.cap}" alt="" loading="lazy" decoding="async">` : '<span class="none">No capture yet</span>'}</div></div>
    <button type="button" class="open" aria-labelledby="pn-${p.id}" aria-describedby="pm-${p.id}" aria-keyshortcuts="F2 Shift+F10"></button>
    <div class="caption"><h2 id="pn-${p.id}">${esc(p.title)}</h2><span id="pm-${p.id}">${[versionCount(p), n ? plural(n, 'note') : '', esc(p.source)].filter(Boolean).join(' · ')}</span></div>
    <button type="button" class="ib more" aria-label="Options for ${esc(p.title)}" aria-haspopup="menu" aria-expanded="false">${icon('dots')}</button>`;
}
function drawProject() {
  w2.innerHTML = ''; els = new Map();
  const list = listMode();
  plist.hidden = !list; if (list) L2.inert = true;
  if (list) { b2 = null; drawList(); emptyState(); return; }
  plist.innerHTML = '';
  const m = folderMetrics(), sz = SIZE(itemCount(current));
  for (const k of childrenOf(current)) { const el = folderEl(k, m.W, m.H); els.set('f:' + k.id, el); w2.appendChild(el); }
  for (const p of protosIn(current)) {
    const el = document.createElement('div'); el.className = 'item' + (p.kind === 'phone' ? ' phone' : '') + (p.id === freshId ? ' fresh' : ''); el.dataset.id = p.id; el.innerHTML = frameHTML(p, sz);
    els.set(p.id, el); w2.appendChild(el);
  }
  emptyState();
  layoutProject(false);
}

// ---------- A big project as a list ----------
// Past 12 prototypes a project opens as a list: name, versions, notes and the date of its newest version.
// The project's options switch between the list and the canvas; the choice is kept per project for this visit.
const LIST_AT = 12, viewOf = new Map();
let listNow = false;
const itemCount = (id) => protosIn(id).length + childrenOf(id).length;
const listMode = () => route.view === 'project' && listNow;
const chooseView = () => { listNow = (viewOf.get(current) || (itemCount(current) > LIST_AT ? 'list' : 'canvas')) === 'list'; };
function setView(v) {
  viewOf.set(current, v); listNow = v === 'list';
  closeResults(false); drawProject(); if (!listNow) { L2.inert = false; fitNow(true); }
  announce(listNow ? `Showing ${pname(current)} as a list` : `Showing ${pname(current)} as a canvas`);
}
function drawList() {
  const kids = childrenOf(current), items = protosIn(current), dots = icon('dots');
  const kidRows = kids.map((k) => {
    const n = protosUnder(k.id).reduce((a, p) => a + noteCount(p), 0), meta = `Project · ${plural(protosUnder(k.id).length, 'prototype')}`;
    return `<tr data-kind="project" data-id="${k.id}"><td class="c-thumb"><span class="lthumb dir">${icon('folder')}</span></td>
      <td><div class="lcell"><span class="lname"><button type="button" class="lopen" aria-describedby="lm-${k.id}" aria-keyshortcuts="F2 Shift+F10">${esc(k.name)}</button></span><span class="lmeta always" id="lm-${k.id}">${meta}</span></div></td>
      <td class="c-n"></td><td class="c-notes">${n || ''}</td><td class="c-up"></td>
      <td class="c-more"><button type="button" class="ib more" aria-label="Options for ${esc(k.name)}" aria-haspopup="menu" aria-expanded="false">${dots}</button></td></tr>`;
  });
  const protoRows = items.map((p) => {
    const v = versionsOf(p), n = noteCount(p), date = v[v.length - 1].date;
    const meta = [plural(v.length, 'version'), n ? plural(n, 'note') : '', date].filter(Boolean).join(' · ');
    return `<tr data-kind="proto" data-id="${p.id}"${p.id === freshId ? ' class="fresh"' : ''}><td class="c-thumb">${p.cap ? `<img class="lthumb" src="${p.cap}" alt="" loading="lazy" decoding="async">` : '<span class="lthumb"></span>'}</td>
      <td><div class="lcell"><span class="lname"><button type="button" class="lopen" aria-describedby="lm-${p.id}" aria-keyshortcuts="F2 Shift+F10">${esc(p.title)}</button>${p.starred ? `<span class="st">${icon('star')}<span class="sr">Starred</span></span>` : ''}</span><span class="lmeta" id="lm-${p.id}">${meta}</span></div></td>
      <td class="c-n">${v.length}</td><td class="c-notes">${n || ''}</td><td class="c-up">${date}</td>
      <td class="c-more"><button type="button" class="ib more" aria-label="Options for ${esc(p.title)}" aria-haspopup="menu" aria-expanded="false">${dots}</button></td></tr>`;
  });
  plist.innerHTML = `<h2 class="sr" id="plistH">${esc(pname(current))}: ${[kids.length ? plural(kids.length, 'project') : '', plural(items.length, 'prototype')].filter(Boolean).join(', ')}</h2>
    <table><thead><tr><th class="c-thumb"><span class="sr">Capture</span></th><th>Name</th><th class="c-n">Versions</th><th class="c-notes">Notes</th><th class="c-up">Updated</th><th class="c-more"><span class="sr">Options</span></th></tr></thead>
    <tbody>${kidRows.join('') + protoRows.join('')}</tbody></table>`;
  plist.querySelectorAll('tbody tr').forEach((tr) => els.set(tr.dataset.kind === 'project' ? 'f:' + tr.dataset.id : tr.dataset.id, tr));
}
const rowItem = (tr) => (tr.dataset.kind === 'project' ? projectOf(tr.dataset.id) : protoOf(tr.dataset.id));
function rowMenu(tr, at, from) { return tr.dataset.kind === 'project' ? projectMenu(rowItem(tr), at, from, true) : protoMenu(rowItem(tr), at, from, true); }
plist.addEventListener('click', (e) => {
  const tr = e.target.closest('tbody tr'); if (!tr) return;
  const more = e.target.closest('.more');
  if (more) { if (menuOpenFrom() === more) return closeMenu(); return rowMenu(tr, more, more); }
  if (e.target.closest('.rn')) return;
  if (tr.dataset.kind === 'project') return openProject(tr.dataset.id);
  prepare(protoOf(tr.dataset.id)); go(`#/p/${tr.dataset.id}/live`);
});
plist.addEventListener('keydown', (e) => {
  const tr = e.target.closest('tbody tr'); if (!tr || !e.target.closest('.lopen')) return;
  if (e.key === 'F2') { e.preventDefault(); tr.dataset.kind === 'project' ? renameProject(rowItem(tr), 'folder') : renameProto(rowItem(tr), 'frame'); }
  if ((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu') { e.preventDefault(); const m = tr.querySelector('.more'); rowMenu(tr, m, m); }
});
plist.addEventListener('contextmenu', (e) => {
  const tr = e.target.closest('tbody tr'); if (!tr) return; e.preventDefault(); if (e.pointerType === 'touch') return;
  const m = tr.querySelector('.more'); rowMenu(tr, e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : m, m);
});
// Rows wrap at the window (less 120 a side, 24 on a phone), so every row fits across and only scrolling down is left.
function layoutProject(glide = true) {
  if (listMode()) return;
  const m = folderMetrics(), sz = SIZE(itemCount(current)), n = narrow();
  const maxW = innerWidth - 2 * sideMargin(), gap = n ? 24 : sz.web[0] < 400 ? 64 : 90, rowGap = n ? 72 : 120;
  const list = [...childrenOf(current).map((k) => ({ key: 'f:' + k.id, w: m.W, h: m.H })),
    ...protosIn(current).map((p) => { const [w, h] = sz[p.kind]; return { key: p.id, w: p.kind === 'phone' ? w + 12 + 110 : w + 10, h: h + (p.kind === 'phone' ? 12 : 36) + 46 }; })];
  if (!list.length) { b2 = { l: -400, r: 400, t: -200, b: 200, gridW: 800 }; return; }
  let x = 0, y = 0, rowH = 0; const rows = [[]];
  for (const s of list) { if (x > 0 && x + s.w > maxW) { x = 0; y += rowH + rowGap - 46; rowH = 0; rows.push([]); } rows[rows.length - 1].push({ ...s, x, y }); x += s.w + gap; rowH = Math.max(rowH, s.h); }
  const widest = Math.max(...rows.map((r) => (r.length ? r[r.length - 1].x + r[r.length - 1].w : 0))), total = y + rowH;
  for (const r of rows) for (const s of r) {
    const el = els.get(s.key); if (!el) continue;
    el.classList.toggle('glide', glide);
    el._x = s.x; el._y = s.y; el.style.setProperty('--x', s.x + 'px'); el.style.setProperty('--y', s.y + 'px');
  }
  b2 = { l: -30, r: widest + 30, t: -20, b: total + 20, gridW: widest };
}
// With a mouse, press and drag a frame onto another project to move it; a click without a drag opens it.
// On touch a drag pans the canvas instead, and Move to in the frame's menu moves it.
const dock = $('#dock');
let drag = null, dragged = false;
w2.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') return;
  const item = e.target.closest('.item'); if (!item || e.button || e.target.closest('.more')) return;
  c2.stop(); dragged = false; drag = { item, sx: e.clientX, sy: e.clientY, ox: item._x, oy: item._y, moved: false, id: e.pointerId }; e.stopPropagation();
});
L2.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
  if (!drag.moved && Math.hypot(dx, dy) > 4) {
    drag.moved = true; L2.setPointerCapture(drag.id); drag.item.classList.remove('glide'); drag.item.classList.add('lifted'); w2.appendChild(drag.item); L2.classList.add('panning');
    dock.innerHTML = `<span class="lbl">Move to</span>` + projectTree().filter(({ p }) => p.id !== current).map(({ p }) => `<span class="t" data-id="${p.id}">${esc(pathName(p.id))}</span>`).join('');
    dock.classList.add('on');
  }
  if (!drag.moved) return;
  const x = drag.ox + dx / c2.v.z, y = drag.oy + dy / c2.v.z; drag.item._x = x; drag.item._y = y;
  drag.item.style.setProperty('--x', x + 'px'); drag.item.style.setProperty('--y', y + 'px');
  dock.querySelectorAll('.t').forEach((t) => { const r = t.getBoundingClientRect(); t.classList.toggle('over', e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom); });
});
L2.addEventListener('pointerup', () => {
  if (!drag) return; const d = drag; drag = null; L2.classList.remove('panning'); d.item.classList.remove('lifted');
  const over = dock.querySelector('.t.over'); dock.classList.remove('on');
  if (!d.moved) return;
  dragged = true; setTimeout(() => (dragged = false));
  if (over) move(protoOf(d.item.dataset.id), over.dataset.id);
  else layoutProject(true); // no free placement: it settles back into the grid
});
w2.addEventListener('click', (e) => {
  if (folderClick(e)) return;
  const it = e.target.closest('.item'); if (!it) return;
  if (dragged) { e.preventDefault(); return; }
  const more = e.target.closest('.more');
  if (more) { if (menuOpenFrom() === more) return closeMenu(); return protoMenu(protoOf(it.dataset.id), more, more, true); }
  if (e.target.closest('.open')) { prepare(protoOf(it.dataset.id)); go(`#/p/${it.dataset.id}/live`); }
});
L2.addEventListener('contextmenu', (e) => {
  if (folderContext(e)) return;
  const it = e.target.closest('.item'); if (!it) return; e.preventDefault(); if (e.pointerType === 'touch') return;
  const m = it.querySelector('.more'); protoMenu(protoOf(it.dataset.id), e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : m, m, true);
});
w2.addEventListener('keydown', (e) => {
  folderKey(e);
  const it = e.target.closest('.item'); if (!it || !e.target.closest('.open')) return;
  if (e.key === 'F2') { e.preventDefault(); renameProto(protoOf(it.dataset.id), 'frame'); }
  if ((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu') { e.preventDefault(); const m = it.querySelector('.more'); protoMenu(protoOf(it.dataset.id), m, m, true); }
});

// ---------- Routing and levels ----------
function parse() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'project') return { view: 'project', id: parts[1] };
  if (parts[0] === 'p') return { view: 'proto', id: parts[1], sub: ['live', 'history', 'screens'].includes(parts[2]) ? parts[2] : 'live' };
  if (parts[0] === 'archived') return { view: 'archived' };
  return { view: 'home' };
}
export function go(hash) { if (location.hash === hash) render(true); else location.hash = hash; }
initProto({ go });
const ORDER = { home: 1, project: 2, proto: 3, archived: 3 };
const isGone = (pid) => { const p = projectOf(pid); return !p || p.archived; };
// Where to go when a project is not there any more: its parent if that is live, otherwise home.
const upFrom = (pid) => { const up = parentOf(pid); return up && !up.archived ? `#/project/${up.id}` : '#/'; };
function render(focus) {
  let r = parse();
  closeMenu(false); closeResults(false);
  if (r.view === 'project' && isGone(r.id)) r = { view: 'home' };
  if (r.view === 'proto') { const p = protoOf(r.id); if (!p || p.archived || isGone(p.project)) r = { view: 'home' }; }
  const was = route;
  route = r;
  // A level that is not showing is faded, inert, and out of the tab order.
  const show = { home: L1, project: L2, proto: PROTO, archived: ARCH };
  for (const [k, el] of Object.entries(show)) {
    const on = k === r.view;
    el.classList.toggle('off', !on); el.inert = !on;
    el.classList.toggle('in', !on && ORDER[k] < ORDER[r.view]); el.classList.toggle('out', !on && ORDER[k] > ORDER[r.view]);
  }
  const inLayer = r.view === 'proto' || r.view === 'archived';
  document.body.classList.toggle('in-layer', inLayer);
  document.body.classList.toggle('at-home', r.view === 'home');
  askbar.inert = zoomG.inert = inLayer;
  $('#skip').hidden = inLayer;
  if (r.view !== 'project') plist.hidden = true;
  // Text left in the bar is stale once the person moves on, unless it is a link and they just opened an empty project.
  if (was.view !== r.view || was.id !== r.id) {
    const keep = r.view === 'project' && pendingAdd() && !protosIn(r.id).length && !childrenOf(r.id).length;
    if (!keep) askInput.value = '';
  }
  if (r.view !== 'proto') pauseLive();
  drawCrumbs();
  if (r.view === 'home') { drawProjects(); fitNow(true); }
  if (r.view === 'project') {
    const changed = current !== r.id || was.view === 'home' || was.view === 'archived', sibling = was.view === 'project' && was.id !== r.id;
    current = r.id; if (changed) chooseView(); drawProject();
    if (changed) fitNow(true); else layoutProject(false);
    // Into a child project, or back out to its parent: the same level, so the canvas only fades across.
    if (sibling && !reduce()) w2.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
  }
  if (r.view === 'proto') { const p = protoOf(r.id); current = p.project; p.openedAt = Date.now(); openProto(p, r.sub); }
  if (r.view === 'archived') drawArchived();
  emptyState();
  showLevel(level() === 1 ? c1.v.z : c2.v.z);
  document.title = `${r.view === 'home' ? 'Projects' : r.view === 'archived' ? 'Archived' : r.view === 'project' ? pname(r.id) : protoOf(r.id).title} · Fieldwork sample`;
  if (focus) heading().focus({ preventScroll: true });
  if (afterRender) { const f = afterRender; afterRender = null; f(); }
}
// Something to do once the next route has drawn, for palette actions that change the view first.
let afterRender = null;
function thenGo(hash, f) { const here = hash === '#/' ? route.view === 'home' : location.hash === hash; if (here) return f(); afterRender = f; go(hash); }
const heading = () => (route.view === 'proto' ? protoHeading() : $('#crumbs h1'));
addEventListener('hashchange', () => render(true));
function openProject(id, fromEl) {
  if (fromEl && !reduce() && level() === 1) { const r = fromEl.getBoundingClientRect(); c1.zoomAt(1.6, r.left + r.width / 2, r.top + r.height / 2, true); }
  go(`#/project/${id}`);
}
// One level up: a prototype to its project, a child project to its parent, anything else to the projects.
function goUp() {
  if (route.view === 'proto') go(`#/project/${protoOf(route.id).project}`);
  else if (route.view === 'project') go(upFrom(route.id));
  else if (route.view === 'archived') go('#/');
}
function ancestry() {
  const r = route, parts = [];
  if (r.view === 'home') return { parts, title: 'Projects' };
  parts.push(['Projects', '#/']);
  if (r.view === 'archived') return { parts, title: 'Archived' };
  const pid = r.view === 'project' ? r.id : protoOf(r.id).project, up = parentOf(pid);
  if (up) parts.push([up.name, `#/project/${up.id}`]);
  if (r.view === 'proto') parts.push([pname(pid), `#/project/${pid}`]);
  return { parts, title: r.view === 'project' ? pname(r.id) : protoOf(r.id).title };
}
// Wide: the trail between the mark and Settings. Levels that do not fit fold into one "…" button, the
// middle ones first, so the title is the last thing to be cut. Phone: one back pill to the level above,
// and the title under the top bar. A title that is still cut shows whole in its options menu and its tooltip,
// and the heading always holds the whole name for screen readers.
let folded = [];
const titleCut = () => { const h = $('#crumbs h1'); return !!h && h.scrollWidth > h.clientWidth + 1; };
function crumbRoom() {
  const m = $('.mark').getBoundingClientRect(), st = $('.settings').getBoundingClientRect();
  return Math.max(160, Math.floor(innerWidth - 2 * (Math.max(m.right, innerWidth - st.left) + 16)));
}
function drawCrumbs() {
  const r = route, { parts, title } = ancestry(), nav = $('#crumbs');
  const hid = { home: 'hHome', project: 'hProject', proto: 'hProto', archived: 'hArchived' }[r.view];
  const more = r.view === 'project' || r.view === 'proto' ? `<button type="button" class="ib" id="headMore" aria-label="Options for ${esc(title)}" aria-haspopup="menu" aria-expanded="false">${icon('dots')}</button>` : '';
  const head = `<h1 id="${hid}" tabindex="-1">${esc(title)}</h1>${more}`;
  folded = [];
  if (narrow()) {
    const last = parts[parts.length - 1];
    nav.style.maxWidth = '';
    nav.innerHTML = (last ? `<a class="back glass" href="${last[1]}" aria-label="Back to ${esc(last[0])}">${icon('back')}<span>${esc(last[0])}</span></a>` : '') + head;
  } else {
    nav.style.maxWidth = crumbRoom() + 'px';
    const folds = [[], parts.slice(1, -1), parts.slice(1), parts].filter((f, i, all) => i === 0 || (f.length && f.length !== all[i - 1].length));
    for (const fold of folds) {
      folded = fold;
      nav.innerHTML = parts.map((p, i) => (p === fold[0] ? `<button type="button" class="cmore" aria-haspopup="menu" aria-expanded="false" aria-label="Show ${fold.length === 1 ? 'the level' : `${fold.length} levels`} above">…</button><span aria-hidden="true">/</span>` : '')
        + (fold.includes(p) ? '' : `<a href="${p[1]}">${esc(p[0])}</a><span aria-hidden="true">/</span>`)).join('') + head;
      if (!titleCut()) break;
    }
  }
  const h = $('#crumbs h1'); if (titleCut()) h.title = title; else h.removeAttribute('title');
}
// The whole title, at the top of its options menu, when the heading cuts it.
const fullTitle = () => (titleCut() ? [{ lbl: $('#crumbs h1').textContent.replace(/ (\S+)$/, '\u00a0$1') }] : []);
$('#crumbs').addEventListener('click', (e) => {
  const c = e.target.closest('.cmore');
  if (c) { if (menuOpenFrom() === c) return closeMenu(); return openMenu(folded.map(([t, h]) => ({ label: t, run: () => go(h) })), c, c, 'Levels above'); }
  const b = e.target.closest('#headMore'); if (!b) return;
  if (menuOpenFrom() === b) return closeMenu();
  if (route.view === 'project') projectMenu(projectOf(route.id), b, b, false); else protoMenu(protoOf(route.id), b, b, false);
});

// ---------- Menus ----------
const KEY_HINT = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘K' : 'Ctrl K';
function projectMenu(proj, at, from, onItem) {
  const here = !onItem && route.view === 'project' && route.id === proj.id && itemCount(proj.id) > 0;
  openMenu([
    ...(onItem ? [] : fullTitle()),
    ...(onItem ? [{ label: 'Open', icon: 'open', run: () => openProject(proj.id, document.querySelector(`.stage:not(.off) .folder[data-id="${proj.id}"]`)) }] : []),
    { label: 'Rename', icon: 'rename', hint: 'F2', keepFocus: true, run: () => renameProject(proj, onItem ? 'folder' : 'head') },
    ...(onItem ? [] : [{ label: 'Search everything', icon: 'search', hint: KEY_HINT, keepFocus: true, run: () => openPalette(from) }]),
    ...(here ? [{ sep: true }, { lbl: 'View' }, { label: 'Canvas', checked: !listNow, run: () => setView('canvas') }, { label: 'List', checked: listNow, run: () => setView('list') }] : []),
    { sep: true },
    { label: 'Archive', icon: 'archive', run: () => archive(proj, 'project') },
  ], at, from, `${proj.name} options`);
}
// Move to lists every other live project, child projects indented under their parent.
function protoMenu(p, at, from, onItem) {
  openMenu([
    ...(onItem ? [] : fullTitle()),
    ...(onItem ? [{ label: 'Open', icon: 'open', run: () => { prepare(p); go(`#/p/${p.id}/live`); } }] : []),
    { label: 'Rename', icon: 'rename', hint: 'F2', keepFocus: true, run: () => renameProto(p, onItem ? 'frame' : 'head') },
    { label: p.starred ? 'Remove the star' : 'Star', icon: 'star', run: () => {
      p.starred = !p.starred; refresh(); toast(p.starred ? `Starred ${p.title}` : `Removed the star from ${p.title}`); if (onItem) focusItem('proto', p.id);
    } },
    ...(onItem ? [] : [{ label: 'Search everything', icon: 'search', hint: KEY_HINT, keepFocus: true, run: () => openPalette(from) }]),
    { sep: true }, { lbl: 'Move to' },
    ...projectTree().filter(({ p: x }) => x.id !== p.project).map(({ p: x, depth }) => ({ label: x.name, icon: 'folder', indent: depth === 1, aria: depth ? pathName(x.id) : '', run: () => move(p, x.id) })),
    { sep: true },
    { label: 'Archive', icon: 'archive', run: () => archive(p, 'proto') },
  ], at, from, `${p.title} options`);
}
// Redraw what is showing without moving focus or the camera.
function refresh() {
  if (route.view === 'home') drawProjects();
  else if (route.view === 'project') drawProject();
  else if (route.view === 'archived') drawArchived();
  else render(false);
  drawCrumbs();
}
const listRow = (kind, id) => plist.querySelector(`tr[data-kind="${kind}"][data-id="${id}"]`);
function focusItem(kind, id) {
  const el = listMode() ? listRow(kind, id)?.querySelector('.lopen') : kind === 'project' ? document.querySelector(`.stage:not(.off) .folder[data-id="${id}"] .open`) : w2.querySelector(`.item[data-id="${id}"] .open`);
  if (el) el.focus(); return !!el;
}
function renameProject(proj, where) {
  const host = where !== 'folder' ? $('#crumbs h1') : listMode() ? listRow('project', proj.id)?.querySelector('.lname') : document.querySelector(`.stage:not(.off) .folder[data-id="${proj.id}"] h2`);
  const back = () => (where === 'folder' ? focusItem('project', proj.id) : $('#crumbs h1').focus());
  renameInline(host, proj.name, (v) => { proj.name = v; reindex(); refresh(); toast(`Renamed to ${v}`); back(); }, back);
}
function renameProto(p, where) {
  const host = where !== 'frame' ? $('#crumbs h1') : listMode() ? listRow('proto', p.id)?.querySelector('.lname') : w2.querySelector(`.item[data-id="${p.id}"] h2`);
  const back = () => (where === 'frame' ? focusItem('proto', p.id) : $('#crumbs h1').focus());
  renameInline(host, p.title, (v) => { p.title = v; reindex(); refresh(); toast(`Renamed to ${v}`); back(); }, back);
}
// Archive is never a dead end: Undo stays until used or dismissed, Cmd+Z works, and Settings lists it all.
// Archiving a parent archives its child projects with it, and Undo brings them all back.
function archive(item, kind) {
  const name = kind === 'project' ? item.name : item.title, along = kind === 'project' ? childrenOf(item.id) : [];
  item.archived = true; along.forEach((c) => { c.archived = true; c.archivedWith = item.id; }); saveArchive(); reindex();
  if (route.view === 'project' && isGone(route.id)) go(upFrom(route.id));
  else if (route.view === 'proto' && (protoOf(route.id).archived || isGone(protoOf(route.id).project))) { const pid = protoOf(route.id).project; go(isGone(pid) ? upFrom(pid) : `#/project/${pid}`); }
  else if (route.view === 'home') drawProjects();
  else if (route.view === 'project') { const el = els.get(kind === 'project' ? 'f:' + item.id : item.id); if (el) { el.classList.add('glide', 'gone'); setTimeout(drawProject, 240); } else refresh(); }
  else refresh();
  const msg = along.length ? `Archived ${name} and its ${plural(along.length, 'project')}. Everything stays in this browser.` : `Archived ${name}. Everything stays in this browser.`;
  const undo = toast(msg, () => {
    item.archived = false; along.forEach((c) => { c.archived = false; delete c.archivedWith; }); saveArchive(); reindex();
    refresh(); toast(`Restored ${name}`); focusItem(kind, item.id);
  });
  undo.focus();
}
function move(p, to) {
  const was = p.project; p.project = to; reindex();
  if (route.view === 'proto') drawCrumbs();
  else if (route.view === 'project') { const el = els.get(p.id); if (el) { el.classList.add('glide', 'gone'); setTimeout(() => { drawProject(); layoutProject(true); }, 240); } }
  else refresh();
  const undo = toast(`Moved ${p.title} to ${pathName(to)}`, () => {
    p.project = was; reindex(); if (route.view === 'project') { drawProject(); layoutProject(true); } else refresh(); focusItem('proto', p.id);
  });
  if (route.view === 'project') undo.focus();
}

// ---------- Archived ----------
// A child archived along with its parent is listed under the parent, not on its own row.
function drawArchived() {
  const under = (id) => protos.filter((x) => x.project === id || projectOf(x.project)?.parent === id);
  const rows = [...projects.filter((p) => p.archived && !(p.archivedWith && projectOf(p.archivedWith)?.archived)).map((p) => {
    const kids = projects.filter((c) => c.parent === p.id).length, n = under(p.id).length;
    return { kind: 'project', item: p, name: p.name, cap: (under(p.id).find((x) => x.cap) || {}).cap, detail: ['Project', kids ? plural(kids, 'project') : '', plural(n, 'prototype')].filter(Boolean).join(' · ') };
  }),
  ...protos.filter((p) => p.archived).map((p) => ({ kind: 'proto', item: p, name: p.title, cap: p.cap, detail: `Prototype in ${pathName(p.project)}` }))];
  $('#archList').innerHTML = rows.map((r) => `<li data-kind="${r.kind}" data-id="${r.item.id}">${r.cap ? `<img class="sw" src="${r.cap}" alt="">` : '<span class="sw"></span>'}
    <div><b>${esc(r.name)}</b><span>${esc(r.detail)}</span></div>
    <button type="button" class="btn" aria-label="Restore ${esc(r.name)}">${icon('restore')}Restore</button></li>`).join('');
  $('#archEmpty').hidden = rows.length > 0;
}
// Restoring a project brings back the children archived with it, and its parent if that was archived.
function restoreProject(p) {
  const back = [p]; p.archived = false; delete p.archivedWith;
  projects.filter((c) => c.archivedWith === p.id).forEach((c) => { c.archived = false; delete c.archivedWith; });
  const up = parentOf(p.id); if (up && up.archived) back.push(...restoreProject(up));
  return back;
}
$('#archList').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const li = b.closest('li'), { kind, id } = li.dataset, next = li.nextElementSibling || li.previousElementSibling;
  const item = kind === 'project' ? projectOf(id) : protoOf(id);
  let also = [];
  if (kind === 'project') also = restoreProject(item).slice(1);
  else { item.archived = false; if (isGone(item.project) && projectOf(item.project)) also = restoreProject(projectOf(item.project)); }
  saveArchive(); reindex(); drawArchived();
  toast(`Restored ${kind === 'project' ? item.name : item.title}${also.length ? ` and ${also.map((x) => x.name).join(' and ')}` : ''}`);
  const target = next && $(`#archList li[data-kind="${next.dataset.kind}"][data-id="${next.dataset.id}"] button`);
  (target || $('#crumbs h1')).focus();
});

// ---------- Settings and the theme dot ----------
$('#settings').addEventListener('click', (e) => {
  const b = e.currentTarget; if (menuOpenFrom() === b) return closeMenu();
  settingsMenu(b, b);
});
// From the palette the Settings button can be hidden (a prototype on a phone): the menu then opens at the top right.
function settingsMenu(at, from) {
  const n = projects.filter((p) => p.archived && !(p.archivedWith && projectOf(p.archivedWith)?.archived)).length + protos.filter((p) => p.archived).length;
  openMenu([
    { lbl: 'Appearance' },
    ...[['system', 'Match the system'], ['light', 'Light'], ['dark', 'Dark']].map(([k, label]) => ({ label, checked: themeNow() === k, run: () => setTheme(k) })),
    { sep: true },
    { label: 'Archived', icon: 'archive', hint: n ? String(n) : '', run: () => go('#/archived') },
    { sep: true },
    { note: 'This is a test copy with sample data. Nothing is saved anywhere but this browser.' },
  ], at, from, 'Settings');
}
{
  const dot = $('#themeDot'), mq = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => (themeNow() === 'system' ? mq.matches : themeNow() === 'dark');
  const label = () => dot.setAttribute('aria-label', isDark() ? 'Switch to light mode' : 'Switch to dark mode');
  dot.addEventListener('click', () => {
    const flip = () => { setTheme(isDark() ? 'light' : 'dark'); label(); };
    if (document.startViewTransition && !reduce()) document.startViewTransition(flip); else flip();
  });
  mq.addEventListener('change', label); label();
  new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}

// ---------- New project ----------
function newProject(name) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
  let id = base, k = 2; while (projectOf(id)) id = `${base}-${k++}`;
  const proj = { id, name }; projects.push(proj); reindex(); return proj;
}
function newProjectHere() { const proj = newProject('Untitled project'); drawProjects(); renameProject(proj, 'folder'); }

// ---------- The bar: find, add, start a project, move ----------
let resultsOpen = false;
function openResults(html) { results.innerHTML = html; results.inert = false; results.classList.add('show'); resultsOpen = true; askInput.setAttribute('aria-expanded', 'true'); els.forEach((el) => el.classList.remove('found', 'dim')); }
function closeResults(refocus) {
  if (!resultsOpen) return; results.classList.remove('show'); results.inert = true; resultsOpen = false; askInput.setAttribute('aria-expanded', 'false');
  els.forEach((el) => el.classList.remove('found', 'dim')); if (refocus) askInput.focus();
}
function showFind(q) {
  const index = getIndex(), hits = search(index, q);
  openResults(`<p>${esc(answer(index, q, hits))}</p><ol>${hits.map((h) => `<li><button type="button" data-id="${h.proto.id}" data-screen="${h.screen || ''}">${h.proto.cap ? `<img class="sw" src="${h.proto.cap}" alt="">` : '<span class="sw"></span>'}
    <span style="min-width:0"><span class="t">${esc(h.proto.title)}<span>${esc(pathName(h.proto.project))}${h.kind === 'details' ? '' : ` · ${esc(h.why)}`}</span></span>
    ${h.kind === 'details' ? '' : `<span class="q">${matchedWords(h.passage, h.terms).map(({ w, hit }) => (hit ? `<mark>${esc(w)}</mark>` : esc(w))).join('')}</span>`}</span></button></li>`).join('')}</ol>`);
  if (level() === 2) els.forEach((el) => {
    const isProject = el.classList.contains('folder') || el.dataset.kind === 'project';
    const ids = isProject ? protosUnder(el.dataset.id).map((p) => p.id) : [el.dataset.id];
    const hit = hits.some((h) => ids.includes(h.proto.id)); el.classList.toggle('found', hit && !isProject); el.classList.toggle('dim', hits.length > 0 && !hit);
  });
  // In a list the first match is scrolled into view, above the bar.
  if (listMode()) plist.querySelector('tr.found')?.scrollIntoView({ block: 'center', behavior: reduce() ? 'auto' : 'smooth' });
}
function addProto(c, projectId) {
  const host = c.url.replace(/^https?:\/\//, ''), seg = host.split(/[/?#]/).filter(Boolean).pop() || host;
  const title = c.title || (/^[a-z][a-z0-9-]*$/i.test(seg) && seg !== host ? seg.replace(/-/g, ' ').replace(/^./, (m) => m.toUpperCase()) : 'New prototype');
  const id = 'p' + Date.now().toString(36);
  const p = { id, title, project: projectId, kind: 'web', source: host.split('/')[0] + (host.includes('/') ? '/…' : ''), branch: 'prototype-' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    size: [1440, 900], versions: 1, cap: null, screens: [{ id: 's', title, text: '', cap: null, col: 0, row: 0 }], links: [], flows: [], notes: [] };
  protos.push(p); reindex(); resetBuilt(); freshId = id;
  if (route.view === 'project' && route.id === projectId) { drawProject(); fitNow(false); } else go(`#/project/${projectId}`);
  toast(`Added ${title} to ${pathName(projectId)}`);
}
const chooser = (what) => `<p>Add ${esc(what)} to which project?</p><div class="row">${projectTree().map(({ p }) => `<button type="button" class="btn" data-add="${p.id}">${esc(pathName(p.id))}</button>`).join('')}</div>`;
// A link typed into the bar and not yet added, or null.
function pendingAdd() { const t = askInput.value.trim(); if (!t) return null; const c = parseCommand(t, liveProjects(), []); return c.type === 'add' ? c : null; }
const linkName = (url) => url.replace(/^https?:\/\//, '').split(/[/?#]/).filter(Boolean).pop() || url;
// An empty project gives one next step. When a link is still waiting in the bar, that step is adding it here.
function emptyState() {
  const show = route.view === 'project' && !protosIn(current).length && !childrenOf(current).length;
  $('#projectEmpty').hidden = !show;
  // An empty project and a list have nothing to zoom.
  document.body.classList.toggle('no-zoom', show || listMode());
  zoomG.inert = show || listMode() || route.view === 'proto' || route.view === 'archived';
  if (!show) return;
  const c = pendingAdd();
  $('#peAdd').hidden = !c;
  $('#peH').textContent = c ? `Add ${linkName(c.url)} here?` : 'No prototypes yet';
  $('#peP').textContent = c ? `The link is still in the bar: ${c.url}` : 'Paste a link in the bar below, or drop a zip anywhere on this page.';
}
$('#peAdd').addEventListener('click', () => { const c = pendingAdd(); if (!c) return; askInput.value = ''; addProto(c, current); });
askInput.addEventListener('input', () => { if (route.view === 'project') emptyState(); });
$('#askForm').addEventListener('submit', (e) => {
  e.preventDefault(); const text = askInput.value.trim();
  if (!text) { closeResults(); return; }
  const c = parseCommand(text, liveProjects(), protos.filter((p) => !p.archived));
  if (c.type === 'find') return showFind(c.query);
  closeResults();
  if (c.type === 'project') { const proj = newProject(c.name); askInput.value = ''; go(`#/project/${proj.id}`); toast(`Started ${c.name}`); return; }
  if (c.type === 'move') { askInput.value = ''; move(protoOf(c.proto), c.project); return; }
  if (c.type === 'add') {
    const target = c.project || (route.view === 'project' ? route.id : null);
    if (target) { askInput.value = ''; addProto(c, target); return; }
    // No project named and none open: ask instead of guessing. Escape leaves the link in the bar to fix.
    openResults(chooser(c.url)); results._pending = c; results.querySelector('button')?.focus();
  }
});
results.addEventListener('click', (e) => {
  const add = e.target.closest('[data-add]');
  if (add) { const c = results._pending; closeResults(); askInput.value = ''; addProto(c, add.dataset.add); return; }
  const b = e.target.closest('li button'); if (!b) return;
  const p = protoOf(b.dataset.id); closeResults(); askInput.value = '';
  prepare(p, b.dataset.screen); go(`#/p/${p.id}/live`);
});
results.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const b = e.target.closest('li button'); if (b && b !== document.activeElement) b.focus({ preventScroll: true }); });
results.addEventListener('keydown', (e) => {
  const bs = [...results.querySelectorAll('button')], i = bs.indexOf(document.activeElement);
  if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); bs[Math.min(bs.length - 1, i + 1)]?.focus(); }
  if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); if (i <= 0) askInput.focus(); else bs[i - 1].focus(); }
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeResults(true); }
});
askInput.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' && resultsOpen) { e.preventDefault(); results.querySelector('button')?.focus(); }
  if (e.key === 'Escape') { e.stopPropagation(); if (resultsOpen) closeResults(true); else if (askInput.value) askInput.value = ''; else askInput.blur(); }
});
document.addEventListener('pointerdown', (e) => { if (resultsOpen && !askbar.contains(e.target) && !e.target.closest('.stage')) closeResults(false); });
addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
addEventListener('drop', (e) => {
  const f = [...(e.dataTransfer?.files || [])].find((x) => /\.zip$/i.test(x.name)); if (!f) return;
  e.preventDefault();
  const c = { url: f.name, title: f.name.replace(/\.zip$/i, '').replace(/[-_]+/g, ' ') };
  const target = route.view === 'project' ? route.id : route.view === 'proto' ? protoOf(route.id).project : null;
  if (target) addProto(c, target); else { openResults(chooser(f.name)); results._pending = c; }
});
// On a phone the bar rides above the keyboard.
if (window.visualViewport) {
  const vv = window.visualViewport;
  const onVV = () => askbar.style.setProperty('--kb', Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) + 'px');
  vv.addEventListener('resize', onVV); vv.addEventListener('scroll', onVV);
}

// ---------- The prototype sheet on a phone: drag its grabber down to close it ----------
{
  const g = $('#lgrab'), crumbs = $('#crumbs'); let d = null;
  g.addEventListener('pointerdown', (e) => { if (route.view !== 'proto') return; d = { y: e.clientY, t: performance.now() }; g.setPointerCapture(e.pointerId); PROTO.classList.add('dragging'); });
  g.addEventListener('pointermove', (e) => { if (!d) return; const dy = Math.max(0, e.clientY - d.y); PROTO.style.transform = crumbs.style.transform = `translateY(${dy}px)`; });
  const up = (e) => {
    if (!d) return; const dy = e.clientY - d.y, vel = dy / Math.max(1, performance.now() - d.t); d = null;
    PROTO.classList.remove('dragging'); PROTO.style.transform = crumbs.style.transform = '';
    if (dy > 120 || (dy > 24 && vel > .6)) goUp();
  };
  g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
}

// The skip link moves focus to the find bar without changing the address.
$('#skip').addEventListener('click', (e) => { e.preventDefault(); askInput.focus(); });
// The trail is measured to fold it; measure again once the fonts are in.
document.fonts?.ready.then(() => drawCrumbs());

// A shorter hint fits a phone's bar at 16px.
const placeholder = () => { askInput.placeholder = narrow() ? 'Find, or paste a link' : 'Find a prototype, or paste a link to add one'; };
placeholder(); narrowMQ.addEventListener('change', placeholder);

// ---------- Zoom and keys ----------
// One zoom group on the canvas and one in Screens; the same keys drive whichever is showing.
const canvasZoom = {
  in: () => camNow().zoomAt(1.25, undefined, undefined, true),
  out: () => camNow().zoomAt(0.8, undefined, undefined, true),
  reset: () => camNow().zoomTo(1),
  fit: () => fitNow(false, true),
};
$('#lzfit').onclick = canvasZoom.fit; $('#lzin').onclick = canvasZoom.in; $('#lzout').onclick = canvasZoom.out; $('#lzlvl').onclick = canvasZoom.reset;
function zoomSurface() {
  if (route.view === 'proto') return S.view === 'screens' ? screensZoom : null;
  return level() < 3 && !document.body.classList.contains('no-zoom') ? canvasZoom : null;
}
document.addEventListener('keydown', (e) => {
  // Cmd or Ctrl+K opens the palette in every view, over a menu if one is open.
  if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); const from = menuIsOpen() ? menuOpenFrom() : document.activeElement; closeMenu(false); openPalette(from); return; }
  if (menuIsOpen() || paletteIsOpen()) return;
  const inField = e.target.closest('input, textarea'), mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey && !inField) { if (undoLast()) e.preventDefault(); return; }
  // Cmd or Ctrl with = and - zoom, 0 is 100%; Shift+1 fits.
  const zs = zoomSurface();
  if (zs && mod && !e.altKey && ['=', '+', '-', '_', '0'].includes(e.key)) { e.preventDefault(); ({ '=': zs.in, '+': zs.in, '-': zs.out, _: zs.out, 0: zs.reset })[e.key](); return; }
  if (zs && !mod && e.shiftKey && e.code === 'Digit1' && !inField) { e.preventDefault(); zs.fit(); return; }
  const barOn = level() < 3;
  if (e.key === '/' && !inField && barOn) { e.preventDefault(); askInput.focus(); return; }
  if (route.view === 'proto' && protoKey(e)) { e.preventDefault(); return; }
  if (e.key === 'Escape' && !inField) {
    if (resultsOpen) return closeResults(true);
    goUp();
  }
  if (e.key === 'F2' && route.view === 'proto' && S.view === 'live' && !inField) { e.preventDefault(); renameProto(protoOf(route.id), 'head'); }
});
// Re-lay the canvas when the width changes. A height change alone (a phone keyboard) leaves it where it is.
let lastW = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === lastW) return; lastW = innerWidth;
  drawCrumbs();
  if (level() === 1) { drawProjects(); fitNow(true); } else if (level() === 2) { drawProject(); fitNow(true); }
});

// ---------- The palette's hooks into the app ----------
const placeholderHint = () => { askInput.placeholder = 'Paste a link to a prototype to add it'; askInput.addEventListener('blur', placeholder, { once: true }); askInput.focus(); };
initPalette({
  go, recent: recentProtos,
  newProject: () => thenGo('#/', newProjectHere),
  // The bar adds to the project that is open; from a prototype that is its project.
  addLink: () => {
    if (route.view === 'proto') thenGo(`#/project/${protoOf(route.id).project}`, placeholderHint);
    else if (route.view === 'archived') thenGo('#/', placeholderHint);
    else placeholderHint();
  },
  toggleTheme: () => $('#themeDot').click(),
  isDark: () => (themeNow() === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : themeNow() === 'dark'),
  settings: (from) => { const b = $('#settings'); const shown = b.getClientRects().length > 0; settingsMenu(shown ? b : { x: innerWidth - 24, y: 64 }, shown ? b : from); },
  heading: () => heading(),
});

render(false);
if (!reduce() && route.view === 'home') { document.body.classList.add('intro'); setTimeout(() => document.body.classList.remove('intro'), 900); }
window.__app4 = { go, get route() { return route; }, S, projects, protos, c1, c2, normalizeParents, pathName };
announce('');
