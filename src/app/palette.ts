/**
 * The search palette: Command K or Control K from every view, including inside a prototype.
 * Before anything is typed it lists notes waiting on a reply, recent prototypes, projects and a
 * few actions. Type, move with the arrow keys, Enter. It works from the keyboard alone.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Card } from './lib/home';
import type { Frame, Note, Project } from './db';
import { isSearchHotkey, moveSelection } from './lib/keys';
import { type ActionId, type PaletteRow, paletteGroups } from './lib/palette';
import { buildAddress } from './lib/address';
import { openHash } from './lib/nav';
import { askProjectName } from './lib/naming';
import { chooseAppearance } from './lib/appearance';
import { go, html, Icon } from './shared';
import * as store from './store';
import { record } from './lib/tester';

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
export const SEARCH_EVENT = 'canon:switcher';
export const RESULT_CAP = 12;
export const openSearch = () => dispatchEvent(new Event(SEARCH_EVENT));

/** Whether the app is drawn dark right now: a chosen theme, else the system's. */
export const isDark = () => {
  const t = document.documentElement.getAttribute('data-theme');
  return t ? t === 'dark' : !!matchMedia?.('(prefers-color-scheme: dark)').matches;
};

/**
 * A prototype shown in a frame from Canon's own origin gets the keyboard while the person works
 * in it, so Command K never reaches the app. Listen inside it too. A page from another site
 * cannot be listened to; the shortcut works again once focus is back on Canon's own controls.
 */
export function hearSearchKeyIn(frame: HTMLIFrameElement) {
  try {
    const win = frame.contentWindow as (Window & { __canonK?: boolean }) | null;
    if (!win || win.__canonK) return;
    win.__canonK = true;
    win.addEventListener('keydown', (e: KeyboardEvent) => {
      if (!isSearchHotkey(e)) return;
      e.preventDefault();
      openSearch();
    });
  } catch {
    /* another site's page: its keys are its own */
  }
}

interface PaletteProps {
  cards: Card[];
  projects?: Project[];
  notes?: Note[];
  frames?: Frame[];
  projectName: (projectId: string) => string;
  onPick: (card: Card) => void;
  onClose: () => void;
}

const fullAddress = (id: string) => buildAddress({ name: 'full', frame: id, board: null, width: null, path: null });

export function Palette({ cards, projects = [], notes = [], frames = [], projectName, onPick, onClose }: PaletteProps) {
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const [all, setAll] = useState(false);
  const [dark, setDark] = useState(isDark);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const back = useRef<Element | null>(typeof document !== 'undefined' ? document.activeElement : null);
  useEffect(() => {
    input.current?.focus();
    const was = back.current as HTMLElement | null;
    return () => { if (was?.isConnected) was.focus?.(); };
  }, []);
  const groups = paletteGroups({ query: q, cards, projects, notes, frames, projectName, dark, cap: all ? Infinity : RESULT_CAP });
  const rows = groups.flatMap((g) => g.rows);
  const protos = groups.find((g) => g.name === 'Prototypes');
  const here = Math.min(at, Math.max(rows.length - 1, 0));
  // How long the query was and how many results it had, noted when the palette closes. Never the words.
  const seen = useRef({ length: 0, results: 0 });
  seen.current = { length: q.trim().length, results: protos?.found ?? 0 };
  useEffect(() => () => { if (seen.current.length) record('search', seen.current); }, []);
  useEffect(() => { list.current?.querySelector(`#${id(here)}`)?.scrollIntoView?.({ block: 'nearest' }); }, [here]);

  const runAction = async (a: ActionId) => {
    if (a === 'theme') { const next = dark ? 'light' : 'dark'; chooseAppearance(next); setDark(!dark); input.current?.focus(); return; }
    onClose();
    if (a === 'starred') go('/starred');
    else if (a === 'new-project') { const made = await store.createProject(); askProjectName(made.id); go(`/p/${made.id}`); }
  };
  const run = (r: PaletteRow) => {
    if (r.kind === 'action') return void runAction(r.action.id);
    onClose();
    if (r.kind === 'proto') onPick(r.card);
    else if (r.kind === 'note') openHash(fullAddress(r.frame.id));
    else openHash(buildAddress({ name: 'project', project: r.project.id, tab: 'prototypes' }));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (rows[here]) run(rows[here]); }
    else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) { e.preventDefault(); setAt(moveSelection(here, rows.length, e.key)); }
  };
  const id = (i: number) => `result-${i}`;
  let i = -1;
  const row = (r: PaletteRow) => {
    const k = ++i;
    const on = k === here;
    const body = r.kind === 'proto'
      ? html`<span class="sw-lead" aria-hidden="true"><${Icon} name="file" /></span><span class="sw-main"><b>${r.card.name}</b><small>${projectName(r.card.projectId)}</small></span>
          ${r.card.starred && html`<span class="sw-star" role="img" aria-label="Starred"><${Icon} name="star" size=${13} fill /></span>`}
          ${r.card.versions > 1 && html`<span class="sw-meta">${r.card.versions} versions</span>`}`
      : r.kind === 'note'
        ? html`<span class="sw-lead" aria-hidden="true"><${Icon} name="comment" /></span><span class="sw-main"><b>${r.note.said}</b><small>${r.frame.name}${r.note.author ? ` · ${r.note.author}` : ''}</small></span>`
        : r.kind === 'project'
          ? html`<span class="sw-lead" aria-hidden="true"><${Icon} name="project" /></span><span class="sw-main"><b>${r.project.name}</b></span><span class="sw-meta">${r.count === 1 ? '1 prototype' : `${r.count} prototypes`}</span>`
          : html`<span class="sw-lead" aria-hidden="true"><${Icon} name=${r.action.id === 'new-project' ? 'plus' : r.action.id === 'theme' ? 'theme' : 'star'} /></span><span class="sw-main"><b>${r.action.title}</b></span>${r.action.meta && html`<span class="sw-meta">${r.action.meta}</span>`}`;
    return html`<li id=${id(k)} key=${r.key} role="option" aria-selected=${on} class=${on ? 'on' : ''} onMouseMove=${() => k !== here && setAt(k)} onClick=${() => run(r)}>${body}</li>`;
  };
  return html`<div class="scrim pal-scrim" onClick=${(e: MouseEvent) => e.target === e.currentTarget && onClose()}>
    <div class="switcher" role="dialog" aria-modal="true" aria-label="Search">
      <label class="search"><${Icon} name="search" /><span class="sr">Search prototypes, projects and actions</span>
        <input ref=${input} role="combobox" aria-expanded="true" aria-controls="results" aria-activedescendant=${rows.length ? id(here) : undefined} aria-autocomplete="list" autocomplete="off" spellcheck=${false} placeholder="Search prototypes, projects and actions" value=${q}
          onInput=${(e: Event) => { setQ((e.target as HTMLInputElement).value); setAt(0); setAll(false); }} onKeyDown=${onKey} />
      </label>
      <div id="results" class="sw-list" role="listbox" aria-label="Results" ref=${list}>
        ${rows.length === 0 && html`<p class="sw-empty">${cards.length ? `Nothing matches “${q.trim()}”. Try fewer words.` : 'No prototypes yet.'}</p>`}
        ${groups.map((g) => html`<ul role="group" aria-label=${g.name} key=${g.name}>
          <li class="sw-group" role="presentation" aria-hidden="true">${g.name}</li>
          ${g.rows.map(row)}
        </ul>`)}
      </div>
      ${protos && (protos.found ?? 0) > protos.rows.length && html`<div class="sw-more"><span>Showing ${protos.rows.length} of ${protos.found}</span><button type="button" onClick=${() => { setAll(true); input.current?.focus(); }}>Show all</button></div>`}
      <div class="sw-foot" aria-hidden="true"><span>Open <kbd>Enter</kbd></span><span>Move <kbd>↑</kbd><kbd>↓</kbd></span><span>Close <kbd>Esc</kbd></span></div>
    </div>
  </div>`;
}

/**
 * Owns whether the palette is open: Command K or Control K toggles it from any view, and so does
 * the sidebar's search button. Frames that show a prototype from Canon's origin pass the keys on.
 */
export function SearchHost(props: Omit<PaletteProps, 'onClose'>) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (isSearchHotkey(e)) { e.preventDefault(); setOpen((v) => !v); }
    };
    const show = () => setOpen(true);
    // A frame's load event does not bubble and stops short of the window, but it passes the document on the way down.
    const loaded = (e: Event) => { if (e.target instanceof HTMLIFrameElement) hearSearchKeyIn(e.target); };
    document.querySelectorAll('iframe').forEach(hearSearchKeyIn);
    addEventListener('keydown', key);
    addEventListener(SEARCH_EVENT, show);
    document.addEventListener('load', loaded, true);
    return () => { removeEventListener('keydown', key); removeEventListener(SEARCH_EVENT, show); document.removeEventListener('load', loaded, true); };
  }, []);
  return open ? html`<${Palette} ...${props} onClose=${() => setOpen(false)} />` : null;
}
