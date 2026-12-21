// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'preact';

const db = vi.hoisted(() => ({ lists: {} as Record<string, any[]> }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (name: string) => db.lists[name] ?? [],
  put: async () => {},
  remove: async () => {},
}));

import * as store from '../../src/app/store';
import { Thread } from '../../src/app/comments';
import { useStore } from '../../src/app/shared';
import { clear, frame, mount, project } from './helpers/dom';

const anchor = { selector: '.card', label: 'Card', ox: 0.5, oy: 0.5 };
const Shown = ({ id, on }: { id: string; on: string }) => {
  const st = useStore();
  const n = st.notes.find((x) => x.id === id) && store.shownNote(id, [on]);
  return n ? h(Thread, { note: n, sx: 0, sy: 0, onClose: () => {} }) : null;
};
const line = (box: HTMLElement) => box.querySelector('.note-carried');

beforeEach(async () => {
  localStorage.clear();
  const f = (id: string, t: number) => frame({ id, name: 'Landing', stackId: 's', createdAt: t });
  db.lists = {
    projects: [project('p1', 'P')], boards: [], placements: [],
    frames: [f('v1', 1), f('v2', 2), f('v3', 3), f('v4', 4), f('v5', 5)],
    notes: [{ id: 'n1', boardId: '', frameId: 'v2', anchor, fx: 0.2, py: 30, author: 'Jo', said: 'Bigger', createdAt: 9 }],
  };
  await store.load();
});
afterEach(clear);

describe('a carried note’s thread', () => {
  it('says which version it was left on, what was added since, and links back', async () => {
    const box = await mount(Shown as any, { id: 'n1', on: 'v3' });
    expect(line(box)!.textContent).toBe('Left on version 2. Version 3 was added since. See version 2');
    expect(line(box)!.querySelector('a')!.getAttribute('href')).toBe('#/f/v2/full?note=n1');
    expect(box.textContent).not.toContain('From version');
  });
  it('lists two later versions with and', async () => {
    const box = await mount(Shown as any, { id: 'n1', on: 'v4' });
    expect(line(box)!.textContent).toContain('Versions 3 and 4 were added since.');
  });
  it('lists three or more with commas and no Oxford comma', async () => {
    const box = await mount(Shown as any, { id: 'n1', on: 'v5' });
    expect(line(box)!.textContent).toContain('Versions 3, 4 and 5 were added since.');
  });
  it('shows none of it on the version the note was left on', async () => {
    const box = await mount(Shown as any, { id: 'n1', on: 'v2' });
    expect(line(box)).toBeNull();
  });
});
