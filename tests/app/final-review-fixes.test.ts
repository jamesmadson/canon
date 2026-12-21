// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'preact/test-utils';

const db = vi.hoisted(() => ({ lists: {} as Record<string, unknown[]>, writes: [] as [string, any][] }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (name: string) => db.lists[name] ?? [],
  put: async (name: string, value: unknown) => { db.writes.push([name, value]); },
}));

import * as store from '../../src/app/store';
import { ProjectView } from '../../src/app/ui';
import { RenameHost } from '../../src/app/rename';
import { Fragment } from 'preact';
import { html } from '../../src/app/shared';
import { clear, click, frame, mount, project } from './helpers/dom';

const settle = () => act(() => new Promise<void>((r) => setTimeout(r, 0)));

beforeEach(async () => {
  db.writes = [];
  db.lists = {
    projects: [project('p1', 'Pricing')],
    boards: [{ id: 'b1', projectId: 'p1', name: 'Explorations', createdAt: 1, updatedAt: 1, arrangement: 'free' }],
    placements: [{ id: 'pl', boardId: 'b1', frameId: 'a', x: 0, y: 0 }],
    notes: [],
    frames: [frame({ id: 'a', name: 'Annual toggle' })],
  };
  await store.load();
});
afterEach(clear);

const board = () => mount(() => html`<${Fragment}><${ProjectView} address=${{ name: 'project', project: 'p1', tab: 'prototypes', view: 'board', board: 'b1' }} askUrl=${async () => null} /><${RenameHost} /><//>`, {});
const viewMenu = (box: HTMLElement) => Array.from(box.querySelectorAll<HTMLButtonElement>('.lib-bar button[aria-haspopup="menu"]'))[0];
const labels = (box: HTMLElement) => Array.from(box.querySelectorAll('[role^="menuitem"]')).map((n) => n.textContent?.trim());

describe('the final fixes', () => {
  it('puts New board and Rename board in the View menu of a board', async () => {
    const box = await board();
    await settle();
    await click(viewMenu(box));
    expect(labels(box)).toEqual(expect.arrayContaining(['New board', 'Rename board']));
  });

  it('offers New board but not Rename board in the grid', async () => {
    const box = await mount(ProjectView, { address: { name: 'project', project: 'p1', tab: 'prototypes' as const }, askUrl: async () => null });
    await click(viewMenu(box));
    expect(labels(box)).toContain('New board');
    expect(labels(box)).not.toContain('Rename board');
  });

  it('New board makes a board and shows it', async () => {
    const box = await board();
    await settle();
    await click(viewMenu(box));
    await click(Array.from(box.querySelectorAll<HTMLElement>('[role^="menuitem"]')).find((n) => n.textContent?.trim() === 'New board')!);
    await settle();
    expect(store.boardsOf('p1')).toHaveLength(2);
    expect(location.hash).toContain('/board');
  });

  it('Rename board opens a dialog that renames the board', async () => {
    const box = await board();
    await settle();
    await click(viewMenu(box));
    await click(Array.from(box.querySelectorAll<HTMLElement>('[role^="menuitem"]')).find((n) => n.textContent?.trim() === 'Rename board')!);
    const dialog = document.querySelector('[role="dialog"][aria-label="Rename board"]')!;
    expect(dialog).toBeTruthy();
    const input = dialog.querySelector<HTMLInputElement>('input')!;
    expect(input.value).toBe('Explorations');
    input.value = 'Round two';
    await act(() => { input.dispatchEvent(new Event('input', { bubbles: true })); });
    await act(() => { dialog.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    await settle();
    expect(store.boardsOf('p1')[0].name).toBe('Round two');
  });
});
