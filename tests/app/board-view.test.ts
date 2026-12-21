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
import { clear, click, frame, key, mount, nameOf, project, type as typeInto } from './helpers/dom';
import { readFileSync } from 'node:fs';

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

const stored = (id: string) => db.writes.filter(([n, v]) => n === 'frames' && v.id === id).map(([, v]) => v);
const bar = (box: HTMLElement) => box.querySelector<HTMLElement>('.canvas .toolbar')!;
const barNames = (box: HTMLElement) => Array.from(bar(box).querySelectorAll<HTMLButtonElement>(':scope > button, :scope > .rowmenu > button')).map((b) => nameOf(b));
const select = async (box: HTMLElement, fid: string) => { await go(`#/p/many/board?board=m1&show=${fid}`); return box; };

describe('the board toolbar', () => {
  it('has Add, Pin a note, the zoom menu and Fit in the toolbar, and nothing else with nothing selected', async () => {
    const box = await opened();
    await go('#/p/many/board?board=m1');
    expect(barNames(box).map((n) => n.replace(/^Zoom, \d+%$/, 'Zoom'))).toEqual(['Add prototypes', 'Pin a note', 'Zoom', 'Fit everything']);
    const pin = bar(box).querySelector<HTMLButtonElement>('button[aria-pressed]')!;
    expect(pin.textContent).toContain('Pin a note');
    expect(pin.getAttribute('aria-pressed')).toBe('false');
    await click(pin);
    expect(pin.getAttribute('aria-pressed')).toBe('true');
    await click(bar(box).querySelector<HTMLButtonElement>('button[aria-label^="Zoom"]')!);
    expect(Array.from(box.querySelectorAll('.rowmenu-pop [role="menuitem"]')).map((i) => i.textContent)).toEqual(['Zoom in', 'Zoom out', 'Zoom to 100%', 'Fit']);
  });

  it('adds a More menu with Star and Archive while a prototype is selected', async () => {
    const box = await opened();
    await select(box, 'fb');
    const more = bar(box).querySelector<HTMLButtonElement>('button[aria-label="More actions for Three tiers"]')!;
    expect(more).toBeTruthy();
    await click(more);
    expect(Array.from(box.querySelectorAll('.rowmenu-pop [role="menuitem"]')).map((i) => i.textContent)).toEqual(['Star', 'Archive']);
  });

  it('stars and archives the selected prototype from it', async () => {
    const box = await opened();
    await select(box, 'fb');
    const more = () => bar(box).querySelector<HTMLButtonElement>('button[aria-label="More actions for Three tiers"]')!;
    await click(more());
    await click(item(box, 'Star'));
    await settle();
    expect(stored('fb').at(-1)!.starred).toBe(true);
    await click(more());
    await click(item(box, 'Archive'));
    await settle();
    expect(stored('fb').at(-1)!.archived).toBe(true);
    expect(store.getState().toast).toMatch(/^Archived Three tiers\./);
  });

  it('labels frames with the name only, and keeps the size for the selected frame', async () => {
    const box = await opened();
    await select(box, 'fb');
    const labels = Array.from(box.querySelectorAll<HTMLElement>('.canvas .frame'));
    for (const f of labels) {
      expect(f.querySelector('.frame-label .frame-name')).toBeTruthy();
      expect(f.querySelector('.pages-chip, .ver-chip')).toBeNull();
    }
    expect(box.querySelector('.frame[data-frame="fb"]')!.classList.contains('selected')).toBe(true);
    expect(box.querySelector('.frame[data-frame="fb"] .kind')!.textContent).toBe('400×300');
    expect(box.querySelector('.frame[data-frame="fc"]')!.classList.contains('selected')).toBe(false);
  });

  it('keeps the hover rule for the size behind a fine pointer', () => {
    const css = readFileSync('src/app/app.css', 'utf8');
    expect(css).toMatch(/^\.frame-label \.kind \{ display: none;/m);
    expect(css).toMatch(/\.frame\.selected \.frame-label \.kind, \.frame\.live \.frame-label \.kind \{ display: inline; \}/);
    expect(css).toMatch(/@media \(hover: hover\) and \(pointer: fine\) \{ \.frame:hover \.frame-label \.kind \{ display: inline; \} \}/);
  });
});

describe('the board keys', () => {
  it('keeps the selection when Escape closes a menu', async () => {
    const box = await opened();
    await select(box, 'fb');
    await click(bar(box).querySelector<HTMLButtonElement>('button[aria-label^="Zoom"]')!);
    const first = box.querySelector<HTMLElement>('[role="menu"] [role="menuitem"]')!;
    expect(first).toBeTruthy();
    await key(first, 'Escape');
    expect(box.querySelector('[role="menu"]')).toBeNull();
    expect(box.querySelector('.frame[data-frame="fb"]')!.classList.contains('selected')).toBe(true);
  });

  it('ignores Escape that was already handled, and still clears the selection from the canvas', async () => {
    const box = await opened();
    await select(box, 'fb');
    const handled = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    handled.preventDefault();
    await act(() => { window.dispatchEvent(handled); });
    expect(box.querySelector('.frame[data-frame="fb"]')!.classList.contains('selected')).toBe(true);
    await key(box.querySelector('.canvas')!, 'Escape');
    expect(box.querySelector('.frame[data-frame="fb"]')!.classList.contains('selected')).toBe(false);
  });

  it('does not open the prototype on Enter pressed on a focused button', async () => {
    const box = await opened();
    await select(box, 'fb');
    const pin = bar(box).querySelector<HTMLButtonElement>('button[aria-pressed]')!;
    await key(pin, 'Enter');
    await settle();
    expect(location.hash).toBe('#/p/many/board?board=m1&show=fb');
  });
});
