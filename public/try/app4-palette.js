// The palette: Cmd or Ctrl+K in every view. A search field, then grouped rows: notes that need an answer,
// recent prototypes, projects and a few actions. Typing filters across prototypes, projects, screens and notes.
// A combobox with a listbox: focus stays in the field, the arrow keys move the highlighted row.
import { protos, esc, plural, projectOf, pathName, projectTree, protosUnder, getIndex, versionsOf, realScreens } from './app4-store.js';
import { search } from './spatial-rag.js';
import { $, icon } from './app4-ui.js';
import { S, prepare } from './app4-proto.js';

let h = {};
export function initPalette(hooks) { h = hooks; }

const scrim = document.createElement('div'); scrim.className = 'scrim pscrim'; scrim.setAttribute('aria-hidden', 'true');
const pal = document.createElement('div');
pal.className = 'pal'; pal.inert = true;
pal.setAttribute('role', 'dialog'); pal.setAttribute('aria-modal', 'true'); pal.setAttribute('aria-labelledby', 'palH');
pal.innerHTML = `<h2 class="sr" id="palH">Search everything</h2>
  <div class="psearch">${icon('search')}<label class="sr" for="palIn">Search prototypes, projects, screens and notes</label>
    <input id="palIn" type="text" role="combobox" aria-expanded="true" aria-controls="palList" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Search prototypes, projects, notes and people">
    <button type="button" class="ib pclose" aria-label="Close">${icon('close')}</button></div>
  <div class="plist" id="palList" role="listbox" aria-label="Results"></div>
  <p class="pempty" id="palEmpty" hidden></p>
  <div class="pfoot"><span>Open <kbd>Enter</kbd></span><span>Move <kbd>↑</kbd><kbd>↓</kbd></span><span>Close <kbd>Esc</kbd></span></div>
  <p class="sr" role="status" id="palStatus"></p>`;
document.body.append(scrim, pal);
const input = $('#palIn', pal), list = $('#palList', pal), empty = $('#palEmpty', pal), status = $('#palStatus', pal), closeBtn = $('.pclose', pal);

let isOpen = false, opener = null, rows = [], active = 0, statusTimer;
export const paletteIsOpen = () => isOpen;
// A shorter hint fits a phone's field at 16px.
const narrowMQ = matchMedia('(max-width: 699px)');
const hint = () => { input.placeholder = narrowMQ.matches ? 'Search everything' : 'Search prototypes, projects, notes and people'; };
hint(); narrowMQ.addEventListener('change', hint);

// ---------- What can be found ----------
const live = () => protos.filter((p) => !p.archived && !(projectOf(p.project) || {}).archived);
const wordsOf = (t) => String(t || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
// Every word typed starts a word in the text.
const matches = (text, q) => { const ws = wordsOf(text), qs = wordsOf(q); return qs.length > 0 && qs.every((t) => ws.some((w) => w.startsWith(t))); };
// Seeded notes say when in words; newest first.
const WHEN = { 'just now': 0, today: 1, yesterday: 2, 'last week': 8 };
const whenRank = (w) => (w in WHEN ? WHEN[w] : /(\d+) days? ago/.test(w) ? +RegExp.$1 + 1 : 30);
const noteRows = (list) => list.map(({ p, n }) => ({
  lead: `<span class="initials" aria-hidden="true">${esc(n.who)}</span>`, title: `<b>${esc(n.name)}</b>`, sub: esc(n.text), ink: true, meta: p.title,
  label: `Note from ${n.name} on ${p.title}: ${n.text}`,
  run: () => { prepare(p, n.screen); S.shown = n.version - 1; S.activeNote = n.id; h.go(`#/p/${p.id}/live`); },
}));
const allNotes = () => live().flatMap((p) => (p.notes || []).map((n) => ({ p, n })));
const versionWord = (p) => { const k = versionsOf(p).length; return k > 1 ? plural(k, 'version') : ''; };
const thumb = (cap) => (cap ? `<img class="pthumb" src="${cap}" alt="">` : '<span class="pthumb"></span>');
const protoRow = (p, extra = {}) => ({
  lead: thumb(p.cap), title: esc(p.title), sub: esc(pathName(p.project)), meta: versionWord(p), label: `${p.title}, ${pathName(p.project)}`,
  run: () => { prepare(p, extra.screen); h.go(`#/p/${p.id}/live`); }, ...extra,
});
const projectRows = (list) => list.map((proj) => ({
  lead: icon('folder'), title: esc(pathName(proj.id)), meta: plural(protosUnder(proj.id).length, 'prototype'), label: `Project ${pathName(proj.id)}`,
  run: () => h.go(`#/project/${proj.id}`),
}));
function actions() {
  const dark = h.isDark();
  return [
    { lead: icon('plus'), title: 'New project', label: 'New project', run: () => h.newProject() },
    { lead: icon('link'), title: 'Add a prototype from a link', label: 'Add a prototype from a link', run: () => h.addLink() },
    { lead: icon('theme'), title: 'Switch theme', meta: dark ? 'To light' : 'To dark', label: `Switch theme, to ${dark ? 'light' : 'dark'}`, keep: true, run: () => h.toggleTheme() },
    { lead: icon('gear'), title: 'Settings', label: 'Settings', run: () => h.settings(opener) },
  ];
}

function groupsFor(q) {
  if (!q.trim()) {
    const waiting = allNotes().filter(({ n }) => !(n.replies && n.replies.length)).sort((a, b) => whenRank(a.n.when) - whenRank(b.n.when)).slice(0, 4);
    return [
      ['Needs attention', noteRows(waiting)],
      ['Recent', h.recent().slice(0, 5).map((p) => protoRow(p))],
      ['Projects', projectRows(projectTree().map(({ p }) => p))],
      ['Actions', actions()],
    ];
  }
  // Prototypes: the bar's own search first (titles, screens, notes, branches), then title and project path.
  // Every match is listed; the list scrolls, and the highlighted row is kept in view.
  const hits = search(getIndex(), q, Infinity), seen = new Set(hits.map((x) => x.proto.id));
  const why = (x) => (x.kind === 'details' ? versionWord(x.proto) : x.kind === 'note' ? x.why.replace(/^in a note from /, 'Note from ') : x.why.replace(/^on (.+)$/, '$1 screen'));
  const found = hits.map((x) => protoRow(x.proto, { screen: x.screen || undefined, meta: why(x) }));
  for (const p of live()) if (!seen.has(p.id) && matches(`${p.title} ${pathName(p.project)}`, q)) found.push(protoRow(p));
  const notes = allNotes().filter(({ n }) => matches(`${n.name} ${n.text}`, q)).sort((a, b) => whenRank(a.n.when) - whenRank(b.n.when));
  // Screens only for prototypes with more than one: otherwise the screen is the prototype.
  const screens = live().filter((p) => realScreens(p).length > 1).flatMap((p) => realScreens(p).filter((s) => matches(s.title, q)).map((s) => ({
    lead: thumb(s.cap), title: esc(s.title), sub: `in ${esc(p.title)}`, label: `Screen ${s.title} in ${p.title}`, run: () => { prepare(p, s.id); h.go(`#/p/${p.id}/live`); },
  })));
  return [
    ['Prototypes', found],
    ['Notes', noteRows(notes)],
    ['Screens', screens],
    ['Projects', projectRows(projectTree().map(({ p }) => p).filter((p) => matches(pathName(p.id), q)))],
    ['Actions', actions().filter((a) => matches(a.title, q))],
  ];
}

// ---------- Drawing ----------
function draw() {
  const q = input.value, groups = groupsFor(q).filter(([, r]) => r.length);
  rows = groups.flatMap(([, r]) => r); active = 0;
  let i = 0;
  list.innerHTML = groups.map(([name, r], g) => `<div role="group" aria-labelledby="pg-${g}"><div class="pg" id="pg-${g}">${name}</div>${r.map((row) => {
    const k = i++;
    return `<div class="prow" role="option" id="po-${k}" data-i="${k}" aria-selected="${k === 0}" aria-label="${esc(row.label)}"><span class="plead">${row.lead}</span>
      <span class="ptext"><span class="pt">${row.title}</span>${row.sub ? `<span class="ps${row.ink ? ' ink' : ''}">${row.sub}</span>` : ''}</span>${row.meta ? `<span class="pmeta">${esc(row.meta)}</span>` : ''}</div>`;
  }).join('')}</div>`).join('');
  list.hidden = !rows.length;
  empty.hidden = !!rows.length;
  if (!rows.length) empty.textContent = `No matches for “${q.trim()}”. Try a project or a person’s name.`;
  if (rows.length) input.setAttribute('aria-activedescendant', 'po-0'); else input.removeAttribute('aria-activedescendant');
  list.scrollTop = 0;
  clearTimeout(statusTimer);
  if (q.trim()) statusTimer = setTimeout(() => { status.textContent = rows.length ? plural(rows.length, 'result') : empty.textContent; }, 300);
}
function highlight(i, scroll = true) {
  if (!rows.length) return;
  active = (i + rows.length) % rows.length;
  list.querySelectorAll('.prow').forEach((r) => r.setAttribute('aria-selected', +r.dataset.i === active));
  input.setAttribute('aria-activedescendant', `po-${active}`);
  // The first row brings its group label into view with it.
  if (scroll) { const el = $(`#po-${active}`, list); if (active === 0) list.scrollTop = 0; else el.scrollIntoView({ block: 'nearest' }); }
}
function activate(i) {
  const r = rows[i]; if (!r) return;
  closePalette(!!r.keep);
  r.run();
}

// ---------- Opening and closing ----------
// While it is open the rest of the page is inert, so focus and the screen reader stay inside.
let made = [];
function setInert(on) {
  if (on) made = [$('#main'), $('.top')].filter((el) => el && !el.inert).map((el) => ((el.inert = true), el));
  else { made.forEach((el) => (el.inert = false)); made = []; }
}
export function openPalette(from) {
  if (isOpen) return;
  isOpen = true;
  opener = from && from !== document.body && from.focus ? from : null;
  input.value = ''; status.textContent = ''; draw();
  pal.inert = false; scrim.classList.add('show'); pal.classList.add('show');
  input.focus({ preventScroll: true });
  setInert(true);
}
export function closePalette(refocus = true) {
  if (!isOpen) return;
  isOpen = false; clearTimeout(statusTimer);
  setInert(false);
  pal.classList.remove('show'); pal.inert = true; scrim.classList.remove('show');
  if (!refocus) return;
  const back = opener && document.contains(opener) && !opener.closest('[inert]') && opener.getClientRects().length ? opener : h.heading();
  if (back) back.focus({ preventScroll: true });
}

input.addEventListener('input', draw);
pal.addEventListener('keydown', (e) => {
  e.stopPropagation();
  const k = e.key;
  if ((e.metaKey || e.ctrlKey) && k.toLowerCase() === 'k') { e.preventDefault(); closePalette(); return; }
  if (k === 'Escape') { e.preventDefault(); closePalette(); return; }
  if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); highlight(active + (k === 'ArrowDown' ? 1 : -1)); return; }
  // Page Down and Page Up move eight rows, and stop at the ends.
  if (k === 'PageDown' || k === 'PageUp') { e.preventDefault(); if (rows.length) highlight(Math.max(0, Math.min(rows.length - 1, active + (k === 'PageDown' ? 8 : -8)))); return; }
  if (k === 'Enter' && e.target === input && !e.isComposing) { e.preventDefault(); activate(active); return; }
  if (k === 'Tab') {
    // Focus stays inside: the field, and the close button where it shows.
    const stops = [input, closeBtn].filter((el) => el.getClientRects().length);
    e.preventDefault(); stops[(stops.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
  }
});
// Rows never take focus: the field keeps it, so typing carries on after a click.
list.addEventListener('pointerdown', (e) => { if (e.target.closest('.prow')) e.preventDefault(); });
list.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const r = e.target.closest('.prow'); if (r && +r.dataset.i !== active) highlight(+r.dataset.i, false); });
list.addEventListener('click', (e) => { const r = e.target.closest('.prow'); if (r) activate(+r.dataset.i); });
closeBtn.addEventListener('click', () => closePalette());
scrim.addEventListener('click', (e) => { e.stopPropagation(); closePalette(); });
document.addEventListener('focusin', (e) => { if (isOpen && !pal.contains(e.target)) input.focus({ preventScroll: true }); });
