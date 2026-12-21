// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'preact/test-utils';

// The real store runs over a fake database: it reads these lists and every write lands in `writes`.
const db = vi.hoisted(() => ({ lists: {} as Record<string, unknown[]>, writes: [] as [string, any][], removed: [] as string[] }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (name: string) => db.lists[name] ?? [],
  put: async (name: string, value: unknown) => { db.writes.push([name, value]); },
  remove: async () => {},
  removeFrameDeep: async (id: string) => { db.removed.push(id); },
}));

import * as store from '../../src/app/store';
import { Library, ProjectView } from '../../src/app/ui';
import { clear, click, frame, mount, project, unnamed } from './helpers/dom';

const T = 1_700_000_000_000;
const seed = () => {
  db.writes = [];
  db.removed = [];
  db.lists = {
    projects: [project('p1', 'Pricing')],
    boards: [], placements: [], notes: [],
    frames: [
      frame({ id: 'a', name: 'Annual toggle', summary: 'Monthly and yearly.', tags: ['pricing', 'toggle'], tool: 'Claude Code', createdAt: T + 1, updatedAt: T + 5 }),
      frame({ id: 'b', name: 'Three tiers', tags: ['pricing'], starred: true, createdAt: T + 2, updatedAt: T + 3 }),
      frame({ id: 'c', name: 'Single plan', tags: ['table'], createdAt: T + 3, updatedAt: T + 9 }),
      frame({ id: 'd', name: 'Old idea', archived: true, createdAt: T + 4, updatedAt: T + 20 }),
      frame({ id: 'e1', name: 'Checkout', stackId: 'e1', createdAt: T + 5, updatedAt: T + 7 }),
      frame({ id: 'e2', name: 'Checkout v2', stackId: 'e1', createdAt: T + 6, updatedAt: T + 8 }),
    ],
  };
};

beforeEach(async () => { seed(); await store.load(); });
afterEach(clear);

const names = (box: HTMLElement) => Array.from(box.querySelectorAll('[data-card] .meta b')).map((n) => n.textContent);
const view = { sort: 'updated' as const, archived: false, tags: [] as string[] };
const lib = () => mount(Library, { projectId: 'p1', askUrl: async () => null, query: '', view });
const page = async () => mount(ProjectView, { address: { name: 'project', project: 'p1', tab: 'prototypes' as const }, askUrl: async () => null });
const settle = () => act(() => new Promise<void>((r) => setTimeout(r, 0)));
const items = (box: ParentNode) => Array.from(box.querySelectorAll<HTMLElement>('[role^="menuitem"]'));

describe('the project view', () => {
  it('lists the prototypes as a grid, hiding archived ones, newest update first', async () => {
    const box = await lib();
    expect(box.querySelector('.lib-grid')).toBeTruthy();
    expect(names(box)).toEqual(['Single plan', 'Checkout v2', 'Annual toggle', 'Three tiers']);
  });

  it('has search, View and Add, and no Filter, sort select, board select or Grid and List switch', async () => {
    const box = await page();
    const bar = box.querySelector('.lib-bar')!;
    expect(bar.querySelector('input[placeholder="Search prototypes"]')).toBeTruthy();
    expect(bar.querySelector('button[aria-haspopup="menu"]')!.textContent).toBe('View: Grid');
    expect(box.querySelector('.topbar button.add')!.textContent).toBe('Add');
    expect(Array.from(box.querySelectorAll('button')).some((b) => b.textContent?.startsWith('Filter'))).toBe(false);
    expect(box.querySelector('select')).toBeNull();
    expect(box.querySelector('.seg')).toBeNull();
    expect(box.querySelector('.active-filters')).toBeNull();
  });

  it('narrows the grid with the search field', async () => {
    const box = await page();
    const input = box.querySelector<HTMLInputElement>('.lib-bar input')!;
    input.value = 'single';
    await act(() => { input.dispatchEvent(new Event('input', { bubbles: true })); });
    expect(names(box)).toEqual(['Single plan']);
  });

  it('shows plain grey meta such as 2 open notes · 3 versions, with no mono chip', async () => {
    db.lists.notes = [
      { id: 'n1', boardId: '', frameId: 'e3', kind: 'comment', author: 'A', createdAt: 1, resolved: false },
      { id: 'n2', boardId: '', frameId: 'e3', kind: 'comment', author: 'A', createdAt: 1, resolved: false },
    ];
    db.lists.frames.push(frame({ id: 'e3', name: 'Checkout v3', stackId: 'e1', createdAt: T + 7, updatedAt: T + 10 }));
    await store.load();
    const box = await lib();
    const line = box.querySelector<HTMLElement>('[data-card="e3"] .lib-line')!;
    expect(line.textContent).toBe('2 open notes · 3 versions');
    expect(box.querySelector('.ver-chip')).toBeNull();
    expect(line.className).not.toMatch(/mono/);
    expect(box.querySelector('.lib-sheet')).toBeNull();
  });

  it('gives every card a More menu with Star, Move and Archive', async () => {
    const box = await lib();
    const more = box.querySelector<HTMLButtonElement>('[data-card="a"] .more')!;
    expect(more.getAttribute('aria-label')).toBe('More actions for Annual toggle');
    await click(more);
    expect(items(box).map((i) => i.textContent)).toEqual(['Star', 'Move', 'Archive']);
    expect(box.querySelectorAll('[data-card] .more')).toHaveLength(4);
    expect(box.querySelector('.st')).toBeNull();
  });

  it('stars a prototype for all of its versions from the menu and the item then reads Unstar', async () => {
    const box = await lib();
    await click(box.querySelector('[data-card="e2"] .more')!);
    expect(items(box)[0].textContent).toBe('Star');
    await click(items(box)[0]);
    await settle();
    const stored = db.writes.filter(([n, v]) => n === 'frames' && v.starred === true).map(([, v]) => v.id).sort();
    expect(stored).toEqual(['e1', 'e2']);
    await click(box.querySelector('[data-card="e2"] .more')!);
    expect(items(box)[0].textContent).toBe('Unstar');
  });

  it('removes a card archived from its menu unless Show archived is on', async () => {
    const box = await page();
    await click(box.querySelector('[data-card="c"] .more')!);
    await click(items(box).find((i) => i.textContent === 'Archive')!);
    await settle();
    expect(names(box)).not.toContain('Single plan');
    expect(names(box)).toHaveLength(3);
    expect(store.getState().toast).toMatch(/^Archived Single plan/);
  });

  it('keeps an archived card out of the grid until Show archived is on', async () => {
    const box = await page();
    await click(box.querySelector('[data-card="c"] .more')!);
    await click(items(box).find((i) => i.textContent === 'Archive')!);
    await settle();
    expect(names(box)).not.toContain('Single plan');
    await click(box.querySelector('.lib-bar button[aria-haspopup="menu"]')!);
    await click(items(box).find((i) => i.textContent === 'Show archived')!);
    expect(names(box).sort()).toEqual(['Old idea', 'Single plan']);
  });

  it('bulk Delete reaches only the picked cards that are still shown', async () => {
    const box = await page();
    for (const id of ['a', 'c']) await click(box.querySelector(`[data-card="${id}"] .lib-check input`)!);
    await click(box.querySelector('[data-card="c"] .more')!);
    await click(items(box).find((i) => i.textContent === 'Archive')!);
    await settle();
    expect(box.querySelector('.selection-bar b')!.textContent).toBe('1 selected');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await click(Array.from(box.querySelectorAll<HTMLButtonElement>('.selection-bar button')).find((b) => b.textContent === 'Delete')!);
    await settle();
    expect(db.removed).toEqual(['a']);
  });

  it('shows a prototype with versions as one card', async () => {
    const box = await lib();
    expect(box.querySelectorAll('[data-card^="e"]').length).toBe(1);
    expect(box.querySelector('[data-card="e2"] .lib-line')!.textContent).toBe('2 versions');
  });

  it('has a name and a real label on every control', async () => {
    const box = await page();
    expect(unnamed(box)).toEqual([]);
    expect(box.querySelectorAll('input[type="checkbox"]').length).toBe(4);
  });
});
