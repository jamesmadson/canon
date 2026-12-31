import { h } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import htm from 'htm';
import * as store from './store';
import type { Frame, Note } from './db';
import { SIZES } from './lib/sizes';
import { safeFrameUrl } from './lib/resolve';
import { canLinkFolders, groupsFromFiles, linkFolder, prepare, type Group, type Prepared } from './intake';
import { record } from './lib/tester';
import { takeLinkName } from './lib/linkname';
import { inheritedMeta } from './lib/meta';
import { currentOf, versionOf } from './lib/versions';
import { askSameName, sameNameMatch, sameNameQuestion, type SameNameChoice } from './lib/samename';
import { openRepoDialog } from './lib/repoline';

export const html = htm.bind(h);
export const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/');

/* ── Icons: one stroke weight, 16px ─────────────────────────────────────── */
const P: Record<string, string> = {
  boards: 'M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z',
  record: 'M3 3.5h10M3 6.5h10M3 9.5h6M3 12.5h8',
  plus: 'M8 3v10M3 8h10',
  minus: 'M3 8h10',
  cursor: 'M4 2.5l8 5.2-3.6.8-1.6 3.6z',
  pin: 'M8 14s4.5-4.2 4.5-7.5a4.5 4.5 0 10-9 0C3.5 9.8 8 14 8 14z M8 8.2a1.7 1.7 0 100-3.4 1.7 1.7 0 000 3.4z',
  fit: 'M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10',
  file: 'M4 1.5h5.5L12.5 4.5v10h-8.5zM9.5 1.5v3h3',
  folder: 'M1.8 3.35h4.3l1.4 1.5h6.7v7.8H1.8z',
  link: 'M6.5 9.5l3-3M5.2 7.8L3.8 9.2a2.5 2.5 0 003.5 3.5l1.4-1.4M10.8 8.2l1.4-1.4a2.5 2.5 0 00-3.5-3.5L7.3 4.7',
  globe: 'M8 14A6 6 0 108 2a6 6 0 000 12zM2 8h12M8 2c1.8 1.7 2.6 3.7 2.6 6S9.8 12.3 8 14M8 2C6.2 3.7 5.4 5.7 5.4 8S6.2 12.3 8 14',
  spark: 'M8 1.8v3.4M8 10.8v3.4M1.8 8h3.4M10.8 8h3.4M3.6 3.6l2.4 2.4M10 10l2.4 2.4M3.6 12.4L6 10M10 6l2.4-2.4',
  open: 'M9.5 2.5h4v4M13.5 2.5L8 8M12 9.5v4H2.5V4h4',
  refresh: 'M13 3.5v3h-3M3 12.5v-3h3M12.3 6.5A5 5 0 003.8 5M3.7 9.5a5 5 0 008.5 1.5',
  trash: 'M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 9h5.8l.6-9',
  search: 'M7 12A5 5 0 107 2a5 5 0 000 10zM10.6 10.6l3 3',
  download: 'M8 2.5v8M4.5 7L8 10.5 11.5 7M3 13.5h10',
  x: 'M4 4l8 8M12 4l-8 8',
  back: 'M10 3L5 8l5 5',
  pages: 'M5 2.5h7.5v9H5zM3.5 4.5v9H11',
  comment: 'M2.5 3h11v7.5H7l-3 2.5v-2.5H2.5z',
  play: 'M5 3l8 5-8 5z',
  check: 'M3 8.5l3.2 3L13 4.5',
  grid: 'M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z',
  table: 'M2.5 3h11v10h-11zM2.5 6.5h11M2.5 10h11M6.5 3v10',
  project: 'M2 3.5h4.5l1.5 1.5H14v7.5H2z',
  home: 'M2.5 7 8 2.5 13.5 7v6.5h-11z',
  star: 'm8 2 1.8 3.8 4.2.6-3 2.9.7 4.1L8 11.4l-3.7 2 .7-4.1-3-2.9 4.2-.6z',
  archive: 'M2 3.5h12v3H2zM3 6.5v6h10v-6M6.5 9h3',
  more: 'M3.5 8h.01M8 8h.01M12.5 8h.01',
  gear: 'M8 5.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM8 1.8v1.6M8 12.6v1.6M1.8 8h1.6M12.6 8h1.6M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M3.6 12.4l1.1-1.1M11.3 4.7l1.1-1.1',
  move: 'M2 3.5h4.5l1.5 1.5H14v7.5H2zM5.5 8.8h5M8.8 7l1.9 1.8-1.9 1.8',
  board: 'M2.5 3h4.5v10H2.5zM9 3h4.5v6H9z',
  filter: 'M2.5 4h11M4.5 8h7M6.5 12h3',
  chevron: 'm4 6 4 4 4-4',
  theme: 'M8 14A6 6 0 108 2a6 6 0 000 12zM8 2v12M8 5h4.6M8 8h6M8 11h4.6',
  close: 'M4.5 4.5l7 7M11.5 4.5l-7 7',
  note: 'M3 2.5h10v8l-3 3H3zM10 13.5v-3h3M5.5 6h5M5.5 8.5h3',
  edit: 'M3 13h2.5l7-7L10 3.5l-7 7zM8.8 4.7l2.5 2.5',
  copy: 'M5.5 5.5h7v8h-7zM3.5 10.5v-8h7',
  branch: 'M5 5v6M5 5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM5 14a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM11 7a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM11 7c0 2.5-3 2.5-6 4',
  versions: 'M8 2.5l5.5 3L8 8.5 2.5 5.5zM2.5 8.5L8 11.5l5.5-3M2.5 11.5L8 14.5l5.5-3',
};
export const Icon = ({ name, size = 16, fill = false }: { name: string; size?: number; fill?: boolean }) =>
  html`<svg width=${size} height=${size} viewBox="0 0 16 16" fill=${fill ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${P[name]} /></svg>`;

export function useStore() {
  const [, force] = useState(0);
  const drawn = store.getState();
  useEffect(() => {
    const off = store.subscribe(() => force((n) => n + 1));
    // Effects run after the first paint: a change that landed since then still redraws.
    if (store.getState() !== drawn) force((n) => n + 1);
    return off;
  }, []);
  return drawn;
}

export const go = (to: string) => (location.hash = to);

export const ago = (t: number) => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

export const pageCount = (f: Frame) => f.pages?.length ?? 1;
export const pageName = (path: string) => path.replace(/\.html?$/i, '').replace(/\/index$/i, '/') || 'index';

/** Where a prototype page is served from, inside the app. */
export const frameSrc = (f: Frame, page?: string) =>
  f.kind === 'url' ? safeFrameUrl(f.url) : `${BASE}app/p/${f.id}/${encodeURI(page ?? f.entry ?? 'index.html')}?v=${f.rev}`;
/** A link shown as its screenshot rather than live. */
export const showsCover = (f: Frame) => f.kind === 'url' && f.display === 'cover' && !!f.cover;
export const coverSrc = (f: Frame) => `${BASE}app/p/${f.id}/${encodeURIComponent(f.cover ?? '')}?v=${f.rev}`;
/** The same page opened in its own tab, where the comment layer appears. */
export const previewUrl = (f: Frame, page?: string) =>
  f.kind === 'url' ? safeFrameUrl(f.url) : `${BASE}app/p/${f.id}/${encodeURI(page ?? f.entry ?? 'index.html')}`;

export const SANDBOX = 'allow-scripts allow-same-origin allow-forms allow-popups allow-modals';
export const KIND: Record<Frame['kind'], string> = { files: 'Files', linked: 'Linked folder', url: 'URL' };
export { SIZES };

/* ── Intake: picks and drops into a project, optionally onto a board ───── */
export interface AddOpts {
  boardId?: string; at?: { x: number; y: number };
  /** Ask before filing a prototype whose name is taken in the project. Off when the add is already a version. */
  askSameName?: boolean;
}

/**
 * Files dropped or picked prototypes. A name already taken in the project is
 * asked about first, once per name and in order: add as the next version, or
 * keep both. Cancelling any question files nothing at all.
 */
export async function addGroups(projectId: string, groups: Group[], opts: AddOpts = {}) {
  // as: the prototype it becomes a version of. apart: kept as its own prototype.
  const ready: { p: Prepared; as?: Frame; apart?: boolean }[] = [];
  const answers = new Map<string, SameNameChoice>();
  for (const g of groups) {
    const p = await prepare(g);
    if (!p) {
      store.toast(`${g.name} has no HTML file, so there is nothing to show.`);
      continue;
    }
    const s = store.getState();
    const match = opts.askSameName === false ? null : sameNameMatch(s.frames, projectId, p.name);
    if (!match) { ready.push({ p }); continue; }
    const name = match.frame.name.trim().toLowerCase();
    let choice = answers.get(name);
    if (!choice) {
      choice = await askSameName(sameNameQuestion(match, s.projects, s.boards, s.placements));
      if (choice === 'cancel') return 0;
      answers.set(name, choice);
    }
    // Keep both means a separate prototype, so it must not stack on its own either.
    ready.push(choice === 'version' ? { p, as: match.frame } : { p, apart: true });
  }
  let added = 0;
  let stacked = 0;
  let lastVersion: Frame | undefined;
  let x = opts.at?.x;
  for (const { p, as, apart } of ready) {
    const at = x !== undefined && opts.at ? { x, y: opts.at.y } : undefined;
    const file = () => store.addPrepared(projectId, p, { autoTag: true, boardId: opts.boardId, at, stack: as || apart ? false : undefined });
    const f = as ? await asVersionOf(store.getState().frames.find((fr) => fr.id === as.id) ?? as, file) : await file();
    if (!f) continue;
    if (x !== undefined) x += f.w + 120;
    added++;
    if (as) lastVersion = f;
    if (store.getState().frames.find((fr) => fr.id === f.id)?.stackId) stacked++;
  }
  if (added === 1 && lastVersion) {
    const stack = store.stackOf(lastVersion.id);
    store.toast(`Added as version ${versionOf(stack, lastVersion.id)} of ${lastVersion.name}.`);
  }
  // A single prototype that stacked already said so.
  else if (added && !(added === 1 && stacked === 1)) store.toast(added === 1 ? 'Added one prototype.' : `Added ${added} prototypes${stacked ? `, ${stacked} as new versions` : ''}.`);
  return added;
}

function pickFiles(opts: { folder?: boolean }): Promise<FileList | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    if (opts.folder) (input as HTMLInputElement & { webkitdirectory: boolean }).webkitdirectory = true;
    else {
      input.multiple = true;
      input.accept = '.html,.htm,.zip';
    }
    input.onchange = () => resolve(input.files);
    input.click();
  });
}

export type Way = 'files' | 'folder' | 'link' | 'url' | 'git';

/**
 * The ways in, as menu buttons. A link and a linked folder are different things, so each says which.
 * git is for adding a prototype only: a later version of one comes from the agent.
 */
export function WayButtons({ pick, git = false }: { pick: (w: Way) => void; git?: boolean }) {
  return html`<button type="button" role="menuitem" onClick=${() => pick('files')}><${Icon} name="file" />HTML or zip files…</button>
    <button type="button" role="menuitem" onClick=${() => pick('folder')}><${Icon} name="folder" />A folder…</button>
    <button type="button" role="menuitem" onClick=${() => pick('url')}><${Icon} name="globe" />A link…</button>
    <button type="button" role="menuitem" onClick=${() => pick('link')} disabled=${!canLinkFolders()}><${Icon} name="link" />Link a folder on your machine…${!canLinkFolders() && html`<small>Chromium</small>`}</button>
    ${git && html`<button type="button" role="menuitem" onClick=${() => pick('git')}><${Icon} name="branch" />From a git repository…</button>`}`;
}

/**
 * Runs an add and stacks what it added as the newest version of `frame`'s
 * prototype. Every new version goes through here, so history, the version pill
 * and notes behave the same however it arrived. Older versions stay.
 */
async function asVersionOf(frame: Frame, add: () => Promise<unknown>): Promise<Frame | undefined> {
  const before = new Set(store.getState().frames.map((f) => f.id));
  const kept = inheritedMeta(currentOf(store.stackOf(frame.id)));
  await add();
  const added = store.getState().frames.filter((f) => !before.has(f.id));
  const next = added[added.length - 1];
  if (!next) return undefined;
  await store.joinStack(next.id, frame.id);
  // The prototype keeps its name, star, note, tags and archive state, the way a stacked drop does.
  await store.updateFrame(next.id, { name: frame.name, ...kept }, true, false);
  return store.getState().frames.find((f) => f.id === next.id) ?? next;
}

/** Adds something by one of the ways and stacks it as a new version of `frame`. Returns the new version, or undefined when nothing was added. */
export const addVersion = (frame: Frame, w: Way, askUrl: () => Promise<string | null>): Promise<Frame | undefined> =>
  asVersionOf(frame, () => runWay(w, frame.projectId, undefined, askUrl, { askSameName: false }));
/** A project, or a way to make one that runs only once there is something to put in it. */
export type ProjectRef = string | (() => Promise<string>);

/** Runs an add, then opens what it added when that is one prototype. Several at once stay in the list. Returns what was added. */
export async function openWhatIsAdded(run: () => Promise<unknown>, open: (f: Frame) => void): Promise<Frame[]> {
  const before = new Set(store.getState().frames.map((f) => f.id));
  await run();
  const added = store.getState().frames.filter((f) => !before.has(f.id));
  if (added.length === 1) open(added[0]);
  return added;
}

/** Runs one way in. Returns how many prototypes were added. */
export async function runWay(way: Way, projectId: ProjectRef, boardId: string | undefined, askUrl: () => Promise<string | null>, opts: Pick<AddOpts, 'askSameName'> = {}): Promise<number> {
  // The agent does this one, so nothing is added here and no project is made for it.
  if (way === 'git') {
    openRepoDialog();
    return 0;
  }
  const kind = way === 'url' ? 'link' : way === 'files' ? 'file' : 'folder';
  const t0 = Date.now();
  record('add_start', { kind });
  try {
    const n = await runWayInner(way, projectId, boardId, askUrl, opts);
    if (n > 0) record('add_done', { kind, ms: Date.now() - t0 });
    return n;
  } catch (err) {
    record('add_error', { code: 'failed' });
    throw err;
  }
}

async function runWayInner(way: Way, projectId: ProjectRef, boardId: string | undefined, askUrl: () => Promise<string | null>, opts: Pick<AddOpts, 'askSameName'>): Promise<number> {
  const target = () => (typeof projectId === 'string' ? Promise.resolve(projectId) : projectId());
  if (way === 'url') {
    const url = await askUrl();
    if (!url) return 0;
    await store.addUrl(await target(), url, { boardId, name: takeLinkName(url) });
    return 1;
  }
  let groups: Group[] = [];
  if (way === 'files' || way === 'folder') {
    const list = await pickFiles({ folder: way === 'folder' });
    if (!list?.length) return 0;
    const res = await groupsFromFiles(list);
    groups = res.groups;
    if (res.skipped) store.toast(`Skipped ${res.skipped} file${res.skipped > 1 ? 's' : ''} that were not HTML or zip.`);
  } else if (way === 'link') {
    const g = await linkFolder();
    if (!g) return 0;
    groups = [g];
  }
  if (!groups.length) return 0;
  return addGroups(await target(), groups, { boardId, askSameName: opts.askSameName });
}

/* ── A note, wherever it is listed ──────────────────────────────────────── */
export function NoteItem({ note, n, about }: { note: Note; n?: number; about?: string }) {
  const frame = store.getState().frames.find((f) => f.id === note.frameId);
  const onPage = frame && note.page && note.page !== frame.entry ? pageName(note.page) : null;
  return html`<div class="note-item">
    <q>${note.said}</q>
    <div class="foot">
      ${n !== undefined && html`<span>#${n}</span>`}
      ${about && html`<span>${about}</span>`}
      ${onPage && html`<span>${onPage}</span>`}
      ${note.source === 'preview' && html`<span>from preview</span>`}
      <span>${ago(note.createdAt)}</span>
      <button title="Delete note" aria-label="Delete note" onClick=${() => store.deleteNote(note.id)}><${Icon} name="x" size=${14} /></button>
    </div>
  </div>`;
}
