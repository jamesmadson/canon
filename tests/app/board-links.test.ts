// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'preact/test-utils';

const db = vi.hoisted(() => ({ lists: {} as Record<string, unknown[]> }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (name: string) => structuredClone(db.lists[name] ?? []),
  put: async () => {},
  putMany: async () => {},
  remove: async () => {},
  replaceFiles: async () => {},
}));

import * as store from '../../src/app/store';
import { App } from '../../src/app/ui';
import { buildAddress, parseAddress } from '../../src/app/lib/address';
import { resetLive } from '../../src/app/live';
import { openHash } from '../../src/app/lib/nav';
import { clear, click, frame, mount, nameOf, project } from './helpers/dom';

const board = (id: string, projectId: string, name: string, updatedAt = 1) => ({ id, projectId, name, createdAt: 1, updatedAt, arrangement: 'free' as const });
const spot = (id: string, boardId: string, frameId: string, x = 0, y = 0) => ({ id, boardId, frameId, x, y });

beforeEach(async () => {
  resetLive();
  localStorage.clear();
  db.lists = {
    projects: [project('one', 'Alpha', 3), project('many', 'Beta', 2), project('none', 'Gamma', 1)],
    boards: [board('a1', 'one', 'Flows'), board('m1', 'many', 'Round one', 5), board('m2', 'many', 'Round two', 4)],
    frames: [
      frame({ id: 'fa', projectId: 'one', name: 'Annual toggle', kind: 'url', url: 'https://x.test/a', w: 400, h: 300, createdAt: 3 }),
      frame({ id: 'fb', projectId: 'many', name: 'Three tiers', kind: 'url', url: 'https://x.test/b', w: 400, h: 300, createdAt: 2 }),
      frame({ id: 'fc', projectId: 'many', name: 'Plan picker', kind: 'url', url: 'https://x.test/c', w: 400, h: 300, createdAt: 1 }),
      frame({ id: 'fd', projectId: 'none', name: 'Loose idea', kind: 'url', url: 'https://x.test/d', w: 400, h: 300, createdAt: 1 }),
    ],
    placements: [spot('s1', 'a1', 'fa'), spot('s2', 'm1', 'fb'), spot('s3', 'm2', 'fb', 900, 0), spot('s4', 'm1', 'fc', 500, 0)],
    notes: [],
  };
  await store.load();
  store.dismissToast();
  history.replaceState(null, '', '#/');
});
afterEach(clear);

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const go = async (hash: string) => { await act(() => { location.hash = hash; }); await settle(); };
const back = async () => { await act(() => { history.back(); }); await vi.waitFor(() => expect(location.hash).not.toBe('')); await settle(); };

describe('Open board on Home', () => {
  it('is not on a project card: boards are reached from the project', async () => {
    const box = await mount(App, {});
    await settle();
    expect(box.querySelector('.pcard[data-project="one"]')).toBeTruthy();
    expect(box.querySelector('.pcard .quiet-link')).toBeNull();
  });

  it('has no Boards tab in the project view: the board is a view of the project', async () => {
    const box = await mount(App, {});
    await go('#/p/one');
    expect(Array.from(box.querySelectorAll('.tabs a')).map((a) => a.textContent)).toEqual(['Prototypes 1', 'Notes 0']);
  });

  it('opens a board link from Home in the project board view', async () => {
    const box = await mount(App, {});
    await go('#/p/many');
    const trigger = box.querySelector<HTMLButtonElement>('.lib-bar button[aria-haspopup="menu"]')!;
    await click(trigger);
    const radios = Array.from(box.querySelectorAll<HTMLElement>('[role="menuitemradio"]')).map((i) => i.textContent);
    expect(radios).toEqual(['Grid', 'Round one', 'Round two', 'Updated', 'Name']);
    await go('#/b/m2');
    expect(location.hash).toBe('#/p/many/board?board=m2');
    expect(box.querySelector('.canvas')).toBeTruthy();
  });
});

describe('Show in board view in the prototype view', () => {
  const open = async (id: string) => {
    const box = await mount(App, {});
    await go(buildAddress({ name: 'full', frame: id, board: null, width: null, path: null }));
    return box;
  };

  const openMore = async (box: HTMLElement) => {
    await click(box.querySelector('.topbar .tb-right .menu-trigger')!);
    return Array.from(box.querySelectorAll<HTMLElement>('[role="menu"] [role^="menuitem"]'));
  };

  it('is the first item in More when the prototype is on one board', async () => {
    const box = await open('fa');
    const link = (await openMore(box))[0] as HTMLAnchorElement;
    expect(link.textContent).toContain('Show in board view');
    expect(parseAddress(link.getAttribute('href')!)).toEqual({ name: 'project', project: 'one', tab: 'prototypes', view: 'board', board: 'a1', show: 'fa' });
    expect(box.querySelector('.topbar a.quiet-link')).toBeNull();
  });

  it('lists each board in More when it is on several, and nothing when it is on none', async () => {
    const box = await open('fb');
    expect((await openMore(box)).slice(0, 2).map((i) => i.textContent)).toEqual(['Show in board view: Round one', 'Show in board view: Round two']);
    clear();
    const none = await open('fd');
    expect((await openMore(none)).some((i) => /board view/.test(i.textContent!))).toBe(false);
  });

  it('opens the board centred on the prototype with it selected, and Back returns to the prototype', async () => {
    const box = await open('fc');
    await click((await openMore(box))[0]);
    await settle();
    expect(location.hash).toBe('#/p/many/board?board=m1&show=fc');
    await vi.waitFor(() => expect(box.querySelectorAll('.canvas .frame.selected')).toHaveLength(1));
    expect((box.querySelector('.canvas .frame.selected') as HTMLElement).dataset.frame).toBe('fc');
    await act(() => { history.back(); });
    await vi.waitFor(() => expect(location.hash).toBe('#/f/fc/full'));
    await settle();
    expect(box.querySelector('.canvas')).toBeNull();
    expect(box.querySelector('.focus')).toBeTruthy();
  });

  it('is there when an old board full-screen link opens the prototype view', async () => {
    const box = await mount(App, {});
    await act(() => { openHash('#/b/a1/f/fa/full'); });
    await settle();
    expect(location.hash).toBe('#/f/fa/full');
    expect((await openMore(box))[0].textContent).toContain('Show in board view');
  });
});

describe('the old board address', () => {
  it('still reads show, and a plain board link has none', () => {
    expect(buildAddress({ name: 'board', board: 'b', frame: null, show: 'f 1' })).toBe('#/b/b?show=f%201');
    expect(parseAddress('#/b/b?show=f%201')).toEqual({ name: 'board', board: 'b', frame: null, show: 'f 1' });
    expect(parseAddress('#/b/b')).toEqual({ name: 'board', board: 'b', frame: null });
  });
});
