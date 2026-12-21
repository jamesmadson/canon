// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'preact/test-utils';

const db = vi.hoisted(() => ({
  lists: {} as Record<string, unknown[]>,
  writes: [] as [string, any][],
  gate: null as Promise<void> | null,
}));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (name: string) => structuredClone(db.lists[name] ?? []),
  put: async (name: string, value: unknown) => { db.writes.push([name, value]); await db.gate; },
  putMany: async () => {},
  remove: async () => {},
  replaceFiles: async () => {},
}));

import * as store from '../../src/app/store';
import { App } from '../../src/app/ui';
import { resetLive } from '../../src/app/live';
import { clear, click, frame, key, mount, project, type as typeInto } from './helpers/dom';

const board = (id: string, projectId: string, name: string, updatedAt = 1) => ({ id, projectId, name, createdAt: 1, updatedAt, arrangement: 'free' as const });
const spot = (id: string, boardId: string, frameId: string, x = 0, y = 0) => ({ id, boardId, frameId, x, y });
const url = (id: string, projectId: string, name: string) => frame({ id, projectId, name, kind: 'url', url: `https://x.test/${id}`, w: 400, h: 300, createdAt: 1 });

beforeEach(async () => {
  resetLive();
  localStorage.clear();
  db.writes = [];
  db.gate = null;
  db.lists = {
    projects: [project('one', 'Alpha', 3), project('many', 'Beta', 2), project('none', 'Gamma', 1)],
    boards: [board('a1', 'one', 'Flows'), board('m1', 'many', 'Round one', 5), board('m2', 'many', 'Round two', 4)],
    frames: [url('fa', 'one', 'Annual toggle'), url('fb', 'many', 'Three tiers'), url('fc', 'many', 'Plan picker'), url('fd', 'none', 'Loose idea')],
    placements: [spot('s1', 'a1', 'fa'), spot('s2', 'm1', 'fb'), spot('s3', 'm1', 'fc', 500, 0)],
    notes: [{ id: 'n1', boardId: 'm1', frameId: undefined, wx: 40, wy: 40, author: 'Jo', said: 'Canvas note', source: 'canvas', createdAt: 1 }],
  };
  await store.load();
  store.dismissToast();
  history.replaceState(null, '', '#/');
});
afterEach(clear);

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const go = async (hash: string) => { await act(() => { location.hash = hash; }); await settle(); };
const trigger = (box: HTMLElement) => box.querySelector<HTMLButtonElement>('.lib-bar button[aria-haspopup="menu"]')!;
const item = (box: HTMLElement, label: string) => Array.from(box.querySelectorAll<HTMLElement>('[role^="menuitem"]')).find((i) => i.textContent === label)!;
const opened = async () => { const box = await mount(App, {}); await settle(); return box; };

describe('the project page with a board view', () => {
  it('shows Prototypes and Notes tabs and no Boards tab', async () => {
    const box = await opened();
    await go('#/p/many');
    expect(Array.from(box.querySelectorAll('.topbar .tabs a')).map((a) => a.textContent?.replace(/\s*\d+$/, ''))).toEqual(['Prototypes', 'Notes']);
    await go('#/p/many/board');
    expect(Array.from(box.querySelectorAll('.topbar .tabs a')).map((a) => a.textContent?.replace(/\s*\d+$/, ''))).toEqual(['Prototypes', 'Notes']);
  });

  it('switches to the board through View: Board and back through View: Grid', async () => {
    const box = await opened();
    await go('#/p/one');
    expect(box.querySelector('.lib-grid')).toBeTruthy();
    expect(box.querySelector('.canvas')).toBeNull();
    await click(trigger(box));
    await click(item(box, 'Board'));
    await settle();
    expect(location.hash).toBe('#/p/one/board?board=a1');
    expect(box.querySelector('.canvas')).toBeTruthy();
    expect(box.querySelector('.lib-grid')).toBeNull();
    expect(trigger(box).textContent).toContain('View: Board');
    await click(trigger(box));
    await click(item(box, 'Grid'));
    await settle();
    expect(location.hash).toBe('#/p/one');
    expect(box.querySelector('.lib-grid')).toBeTruthy();
  });

  it('lists each board under Board in the View menu when there are several, and opens the one chosen', async () => {
    const box = await opened();
    await go('#/p/many/board');
    expect(box.querySelector('.canvas')).toBeTruthy();
    await click(trigger(box));
    const group = box.querySelector('[role="group"][aria-label="Board"]')!;
    expect(Array.from(group.querySelectorAll('[role="menuitemradio"]')).map((r) => r.textContent)).toEqual(['Round one', 'Round two']);
    expect(item(box, 'Round one').getAttribute('aria-checked')).toBe('true');
    await click(item(box, 'Round two'));
    await settle();
    expect(location.hash).toBe('#/p/many/board?board=m2');
    expect(box.querySelectorAll('.canvas .frame')).toHaveLength(0);
  });

  it('opens the most recently updated board when the address names none', async () => {
    const box = await opened();
    await go('#/p/many/board');
    expect(Array.from(box.querySelectorAll<HTMLElement>('.canvas .frame')).map((f) => f.dataset.frame).sort()).toEqual(['fb', 'fc']);
  });

  it('makes one board, once, when Board is chosen on a project with none', async () => {
    const box = await opened();
    await go('#/p/none');
    let release!: () => void;
    db.gate = new Promise<void>((r) => { release = r; });
    // Two presses before the first write lands.
    await click(trigger(box));
    await click(item(box, 'Board'));
    await click(trigger(box));
    await click(item(box, 'Board'));
    release();
    await settle();
    expect(db.writes.filter(([name]) => name === 'boards')).toHaveLength(1);
    expect(store.boardsOf('none')).toHaveLength(1);
    expect(store.boardsOf('none')[0].name).toBe('Board');
    expect(location.hash).toMatch(/^#\/p\/none\/board\?board=/);
  });

  it('makes one board for a board link to a project with none, even when the page renders twice', async () => {
    const box = await opened();
    await go('#/p/none/board');
    await act(() => { dispatchEvent(new HashChangeEvent('hashchange')); });
    await settle();
    expect(store.boardsOf('none')).toHaveLength(1);
    expect(box.querySelector('.canvas')).toBeTruthy();
  });

  it('dims frames that do not match the project search', async () => {
    const box = await opened();
    await go('#/p/many/board');
    await typeInto(box.querySelector<HTMLInputElement>('.lib-bar .search input')!, 'three');
    const frames = Object.fromEntries(Array.from(box.querySelectorAll<HTMLElement>('.canvas .frame')).map((f) => [f.dataset.frame, f.classList.contains('dim')]));
    expect(frames).toEqual({ fb: false, fc: true });
  });

  it('turns Tidy layout on and off from the View menu, which shows it only in board view', async () => {
    const box = await opened();
    await go('#/p/many');
    await click(trigger(box));
    expect(box.textContent).not.toContain('Tidy layout');
    await go('#/p/many/board');
    await click(trigger(box));
    expect(item(box, 'Tidy layout').getAttribute('aria-checked')).toBe('false');
    await click(item(box, 'Tidy layout'));
    expect(store.getState().boards.find((b) => b.id === 'm1')!.arrangement).toBe('tidy');
    expect(item(box, 'Tidy layout').getAttribute('aria-checked')).toBe('true');
    await click(item(box, 'Tidy layout'));
    expect(store.getState().boards.find((b) => b.id === 'm1')!.arrangement).toBe('free');
  });

  it('has no board toolbar bar of its own: no crumb, no Find on board, no Free and Tidy, no Notes button', async () => {
    const box = await opened();
    await go('#/p/many/board');
    expect(box.querySelectorAll('.topbar')).toHaveLength(1);
    expect(box.querySelector('input[aria-label="Find on board"]')).toBeNull();
    expect(box.querySelector('[aria-label="Arrangement"]')).toBeNull();
    expect(box.querySelector('[aria-label="Board name"]')).toBeNull();
  });

  it('selects and centres the prototype named by show, and opens the thread named by note', async () => {
    const box = await opened();
    await go('#/p/many/board?board=m1&show=fc');
    expect((box.querySelector('.canvas .frame.selected') as HTMLElement).dataset.frame).toBe('fc');
    await go('#/p/many/board?board=m1&note=n1');
    expect(box.querySelector('.thread')?.textContent).toContain('Canvas note');
  });

  it('opens a prototype from the board in the prototype view as a step Back can undo', async () => {
    const box = await opened();
    await go('#/p/many/board?board=m1&show=fb');
    await key(window, 'Enter');
    await settle();
    expect(location.hash).toBe('#/f/fb/full');
    expect(history.state).toMatchObject({ canonFrom: true });
    expect(box.querySelector('.canvas')).toBeNull();
  });

  it('renders an unknown board as a plain message with a link home', async () => {
    const box = await opened();
    await go('#/b/zz');
    expect(box.textContent).toContain('That board is not in this browser.');
    expect(box.querySelector<HTMLAnchorElement>('.empty a')!.getAttribute('href')).toBe('#/');
  });

  it('opens a saved board link that was read before the library loaded', async () => {
    history.replaceState(null, '', '#/b/m2');
    const box = await mount(App, {});
    await settle();
    expect(location.hash).toBe('#/p/many/board?board=m2');
    expect(box.querySelector('.canvas')).toBeTruthy();
  });
});
