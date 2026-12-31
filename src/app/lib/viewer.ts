/** Small decisions the prototype view makes, kept pure so tests can check them without a browser. */
import type { Frame } from '../db';
import { whenLabel } from './home';

/** "Version 3 of 5", only when there is more than one. */
export const versionTitle = (n: number, total: number) => (total > 1 ? `Version ${n} of ${total}` : '');

/** The version before or after this one in a stack held oldest first. Does not wrap. */
export function neighbour<T extends { id: string }>(stack: T[], id: string, dir: -1 | 1): T | undefined {
  const at = stack.findIndex((v) => v.id === id);
  return at < 0 ? undefined : stack[at + dir];
}

export const kindWord = (f: Pick<Frame, 'kind'>) => (f.kind === 'url' ? 'Link' : 'Stored copy');

/** One line of the versions menu: "Version 2 · Yesterday · Link · Current". */
export function versionLine(n: number, f: Pick<Frame, 'kind' | 'createdAt'>, current: boolean, now = Date.now()) {
  return `Version ${n} · ${whenLabel(f.createdAt, now)} · ${kindWord(f)}${current ? ' · Current' : ''}`;
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "12 November", with the year when it is not this year. Versions are told apart by the day they were filed. */
export function dayLabel(t: number, now = Date.now()): string {
  const d = new Date(t);
  const label = `${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
  return d.getFullYear() === new Date(now).getFullYear() ? label : `${label} ${d.getFullYear()}`;
}

/** The version pill under a prototype: "Version 3 of 3" and "12 November". It shows for a prototype with one version too. */
export function versionPill(n: number, total: number, createdAt: number, now = Date.now()) {
  return { title: `Version ${n} of ${Math.max(total, 1)}`, date: dayLabel(createdAt, now) };
}

export interface VersionRow { id: string; n: number; title: string; meta: string; /** "branch · abc1234", when the version records its commit. */ source?: string; shown: boolean; current: boolean; label: string }

/**
 * The rows of the version list, newest first. Shown is the version on screen and gets the check;
 * current is the one Home and the project show. Who filed it shows when an agent did.
 */
export function versionRows<T extends Pick<Frame, 'id' | 'kind' | 'createdAt' | 'tool' | 'current' | 'commit' | 'commitBranch'>>(stack: T[], shownId: string, currentId: string, now = Date.now()): VersionRow[] {
  const oldest = [...stack].sort((a, b) => a.createdAt - b.createdAt);
  return oldest.map((f, i) => {
    const n = i + 1;
    const who = f.tool?.trim();
    const date = dayLabel(f.createdAt, now);
    const meta = [date, who ? `filed by ${who}` : kindWord(f)].join(' · ');
    const current = f.id === currentId;
    const source = f.commit ? [f.commitBranch, f.commit.slice(0, 7)].filter(Boolean).join(' · ') : undefined;
    const label = `Version ${n}, ${meta}${source ? `, ${source}` : ''}${current ? ', the current version' : ''}`;
    return { id: f.id, n, title: `Version ${n}`, meta, ...(source ? { source } : {}), shown: f.id === shownId, current, label };
  }).reverse();
}

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2;
export const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

/** The scale that shows a page of this width in the room there is, never larger than life. Fill (null) is life size. */
export function fitZoom(width: number | null, room: number): number {
  if (width === null || !room || room >= width) return 1;
  return clampZoom(room / width);
}

/** Whether the key press happened somewhere the person is typing or choosing, so arrow keys belong to that. */
export function typingIn(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable) return true;
  return !!el.closest?.('[role="dialog"], [role="menu"], [role="listbox"]');
}

export const FRAME_BLOCKED = 'This site can’t be shown inside\u00a0Canon';
export const LIVE_HINT = 'Live shows the running version at its localhost address. Off shows the stored copy.';

