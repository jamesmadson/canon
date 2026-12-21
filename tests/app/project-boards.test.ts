// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ lists: {} as Record<string, unknown[]>, writes: [] as [string, any][] }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (name: string) => db.lists[name] ?? [],
  put: async (name: string, value: unknown) => { db.writes.push([name, value]); },
}));

import * as store from '../../src/app/store';
import { Library, ProjectView } from '../../src/app/ui';
import { clear, frame, mount, project } from './helpers/dom';

const board = (id: string, name: string) => ({ id, projectId: 'p1', name, createdAt: 1, updatedAt: 1, arrangement: 'free' });
const place = (id: string, boardId: string, frameId: string) => ({ id, boardId, frameId, x: 0, y: 0 });

const seed = (boards: ReturnType<typeof board>[]) => {
  db.writes = [];
  db.lists = {
    projects: [project('p1', 'Pricing')],
    boards,
    placements: [place('1', 'b1', 'a'), place('2', 'b2', 'b'), place('3', 'b1', 'c'), place('4', 'b2', 'c')],
    notes: [],
    frames: [
      frame({ id: 'a', name: 'Annual toggle', createdAt: 3, updatedAt: 3 }),
      frame({ id: 'b', name: 'Three tiers', createdAt: 2, updatedAt: 2 }),
      frame({ id: 'c', name: 'Both boards', createdAt: 1, updatedAt: 1, pages: ['index.html', 'a.html', 'b.html', 'c.html'] }),
      frame({ id: 'd', name: 'Loose one', createdAt: 0, updatedAt: 0 }),
    ],
  };
};
const two = () => seed([board('b1', 'Explorations'), board('b2', 'Round two')]);

afterEach(clear);

const lib = async (extra: Partial<{ query: string }> = {}) => {
  await store.load();
  return mount(Library, { projectId: 'p1', askUrl: async () => null, query: '', view: { sort: 'updated', archived: false, tags: [] }, ...extra });
};
const line = (box: HTMLElement, id: string) => box.querySelector(`[data-card="${id}"] .lib-line`)!.textContent;

describe('boards in the grid', () => {
  it('has no board names line and no Board select, however many boards there are', async () => {
    two();
    const box = await lib();
    expect(box.querySelector('select')).toBeNull();
    expect(box.querySelector('[data-card="c"]')!.textContent).not.toContain('Explorations');
  });

  it('says Not on the board for a prototype that is on no board, when the project has boards', async () => {
    two();
    const box = await lib();
    expect(line(box, 'd')).toBe('Not on the board');
    expect(line(box, 'a')).toBe('');
  });

  it('says nothing about boards when the project has none', async () => {
    seed([]);
    db.lists.placements = [];
    const box = await lib();
    expect(line(box, 'd')).toBe('');
  });
});

describe('the Boards tab', () => {
  it('says what boards are, at the top', async () => {
    two();
    await store.load();
    const box = await mount(ProjectView, { id: 'p1', tab: 'boards' as const, askUrl: async () => null });
    const note = box.querySelector('.boards-note')!;
    expect(note.textContent?.replace(/ /g, ' ')).toBe('Boards lay prototypes side by side. Agents file new prototypes onto a board.');
    expect(note.nextElementSibling?.classList.contains('grid')).toBe(true);
  });
});

describe('a grid card counts pages and versions in its meta line', () => {
  it('shows 4 pages, and both counts together', async () => {
    seed([board('b1', 'Explorations')]);
    (db.lists.frames as any[]).push(frame({ id: 'v1', name: 'Many', stackId: 'v1', pages: ['index.html', 'a.html', 'b.html', 'c.html'], createdAt: 5, updatedAt: 5 }), frame({ id: 'v2', name: 'Many 2', stackId: 'v1', pages: ['index.html', 'a.html', 'b.html', 'c.html'], createdAt: 6, updatedAt: 6 }));
    await store.load();
    const box = await lib();
    expect(line(box, 'c')).toBe('4 pages');
    expect(line(box, 'v2')).toBe('Not on the board · 2 versions · 4 pages');
    expect(line(box, 'a')).toBe('');
  });
});
