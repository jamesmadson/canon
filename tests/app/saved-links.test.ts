// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ lists: {} as Record<string, unknown[]> }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (name: string) => db.lists[name] ?? [],
  put: async () => {},
}));

import * as store from '../../src/app/store';
import { currentAddress } from '../../src/app/lib/nav';
import { project } from './helpers/dom';

beforeAll(async () => {
  db.lists = {
    projects: [project('p1', 'Pricing')],
    boards: [{ id: 'b1', projectId: 'p1', name: 'Flows', createdAt: 1, updatedAt: 1, arrangement: 'free' }],
    placements: [], frames: [], notes: [],
  };
  await store.load();
});

describe('opening a saved link', () => {
  it('moves an old board and prototype link to the prototype view in place, without a history entry', () => {
    const before = history.length;
    history.replaceState(null, '', '#/b/b1/f/f1');
    expect(currentAddress()).toEqual({ name: 'full', frame: 'f1', board: null, width: null, path: null });
    expect(location.hash).toBe('#/f/f1/full');
    history.replaceState(null, '', '#/b/b1/f/f1/full?w=390');
    expect(currentAddress()).toMatchObject({ name: 'full', frame: 'f1', board: null, width: 390 });
    expect(location.hash).toBe('#/f/f1/full?w=390');
    expect(history.length).toBe(before);
  });

  it('moves an old board link to the project board view', () => {
    history.replaceState(null, '', '#/b/b1');
    expect(currentAddress()).toEqual({ name: 'project', project: 'p1', tab: 'prototypes', view: 'board', board: 'b1' });
    expect(location.hash).toBe('#/p/p1/board?board=b1');
  });

  it('moves a board full-screen link even when the app opened it', () => {
    history.replaceState({ canonFrom: true }, '', '#/b/b1/f/f1/full');
    expect(currentAddress()).toMatchObject({ name: 'full', frame: 'f1', board: null });
    expect(location.hash).toBe('#/f/f1/full');
  });

  it('leaves a link to an unknown board as it is, and does not throw', () => {
    history.replaceState(null, '', '#/b/zz');
    expect(currentAddress()).toEqual({ name: 'board', board: 'zz', frame: null });
    expect(location.hash).toBe('#/b/zz');
  });

  it('opens #/p/<id>/boards as the board view', () => {
    history.replaceState(null, '', '#/p/p1/boards');
    expect(currentAddress()).toEqual({ name: 'project', project: 'p1', tab: 'prototypes', view: 'board' });
  });
});
