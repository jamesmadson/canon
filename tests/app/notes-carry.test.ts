import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ tables: {} as Record<string, any[]> }));
const tableOf = (n: string) => (db.tables[n] ??= []);
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (n: string) => structuredClone(tableOf(n)),
  put: async (n: string, v: any) => {
    const t = tableOf(n);
    const i = t.findIndex((x) => x.id === v.id);
    if (i >= 0) t[i] = structuredClone(v); else t.push(structuredClone(v));
  },
  putMany: async () => {},
  remove: async () => {},
  replaceFiles: async () => {},
}));

import * as store from '../../src/app/store';

const frame = (id: string, createdAt: number, extra: object = {}) => ({
  id, projectId: 'A', name: 'Landing', kind: 'files', entry: 'index.html', stackId: 'v1', x: 0, y: 0, w: 400, h: 300, rev: 0, createdAt, updatedAt: createdAt, ...extra,
});
const anchor = { selector: '.card', ox: 0.5, oy: 0.5 };

beforeEach(async () => {
  db.tables = {
    projects: [{ id: 'A', name: 'Alpha', createdAt: 1, updatedAt: 1 }],
    boards: [{ id: 'b', projectId: 'A', name: 'Main', createdAt: 1, updatedAt: 1, arrangement: 'free' }],
    frames: [frame('v1', 1000), frame('v2', 2000, { entry: 'home.html' }), frame('v3', 3000, { current: true }), frame('other', 1500, { stackId: undefined, name: 'Other' })],
    placements: [{ id: 'pl', boardId: 'b', frameId: 'v3', x: 0, y: 0 }],
    notes: [
      { id: 'open', boardId: 'b', frameId: 'v1', anchor, fx: 0.1, py: 20, said: 'Make this number bigger', createdAt: 1 },
      { id: 'done', boardId: 'b', frameId: 'v1', anchor, resolved: true, said: 'Fixed', createdAt: 2 },
      { id: 'loose', boardId: 'b', frameId: 'v1', fx: 0.2, py: 40, said: 'No element', createdAt: 3 },
      { id: 'later', boardId: 'b', frameId: 'v3', anchor, said: 'On the newest', createdAt: 4 },
      { id: 'elsewhere', boardId: 'b', frameId: 'other', anchor, said: 'Not this stack', createdAt: 5 },
    ],
  };
  await store.load();
});

describe('notes carried onto later versions', () => {
  it('shows an open anchored note on every later version, marked with where it was left', () => {
    const onV2 = store.notesOf('v2').find((n) => n.id === 'open');
    expect(onV2).toMatchObject({ frameId: 'v2', page: 'home.html', carriedFrom: 'v1', anchor });
    expect(store.notesOf('v3').map((n) => n.id)).toEqual(['open', 'later']);
  });

  it('leaves resolved, unanchored and other-prototype notes behind, and never carries backwards', () => {
    expect(store.notesOf('v3').map((n) => n.id)).not.toContain('done');
    expect(store.notesOf('v3').map((n) => n.id)).not.toContain('loose');
    expect(store.notesOf('v3').map((n) => n.id)).not.toContain('elsewhere');
    expect(store.notesOf('v1').map((n) => n.id)).toEqual(['open', 'done', 'loose']);
  });

  it('keeps the note itself on its own version', () => {
    const saved = store.getState().notes.find((n) => n.id === 'open');
    expect(saved).toMatchObject({ frameId: 'v1' });
    expect(saved).not.toHaveProperty('carriedFrom');
  });

  it('replying on a later version writes to the note, which stays where it was left', async () => {
    await store.reply('open', 'Done in v3');
    const saved = db.tables.notes.find((n) => n.id === 'open');
    expect(saved.frameId).toBe('v1');
    expect(saved.carriedFrom).toBeUndefined();
    expect(saved.replies.map((r: any) => r.body)).toEqual(['Done in v3']);
  });

  it('stops carrying a note once it is resolved', async () => {
    await store.setResolved('open', true);
    expect(store.notesOf('v3').map((n) => n.id)).toEqual(['later']);
  });

  it('counts carried notes and finds them as the board shows them', () => {
    expect(store.notesShownOn('v3').filter((n) => !n.resolved)).toHaveLength(2);
    expect(store.shownNote('open', ['v3'])).toMatchObject({ frameId: 'v3', carriedFrom: 'v1' });
    expect(store.shownNote('open', ['v1', 'v3'])).toMatchObject({ frameId: 'v1' });
    expect(store.versionNumber('v1')).toBe(1);
  });
});
