// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'preact/test-utils';

const db = vi.hoisted(() => ({ lists: {} as Record<string, unknown[]> }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (name: string) => db.lists[name] ?? [],
  put: async () => {},
}));

import * as store from '../../src/app/store';
import { ProjectView } from '../../src/app/ui';
import { clear, click, frame, mount, project } from './helpers/dom';

const seed = (withTags: boolean) => {
  db.lists = {
    projects: [project('p1', 'Pricing')], boards: [], placements: [], notes: [],
    frames: [
      frame({ id: 'a', name: 'Beta', tags: withTags ? ['pricing'] : [], updatedAt: 9 }),
      frame({ id: 'b', name: 'Alpha', tags: withTags ? ['pricing', 'table'] : [], updatedAt: 5 }),
      frame({ id: 'c', name: 'Gamma', tags: withTags ? ['table'] : [], updatedAt: 7 }),
      frame({ id: 'd', name: 'Old idea', archived: true, updatedAt: 20 }),
    ],
  };
};
const page = async () => { await store.load(); return mount(ProjectView, { address: { name: 'project', project: 'p1', tab: 'prototypes' as const }, askUrl: async () => null }); };
const names = (box: HTMLElement) => Array.from(box.querySelectorAll('[data-card] .meta b')).map((n) => n.textContent);
const trigger = (box: HTMLElement) => box.querySelector<HTMLButtonElement>('.lib-bar button[aria-haspopup="menu"]')!;
const item = (box: HTMLElement, label: string) => Array.from(box.querySelectorAll<HTMLElement>('[role^="menuitem"]')).find((i) => i.textContent === label)!;

afterEach(clear);
beforeEach(() => seed(true));

describe('the View menu', () => {
  it('offers Sort by Updated or Name, Show archived, and Tags only when the project has tags', async () => {
    const box = await page();
    await click(trigger(box));
    expect(box.querySelector('[role="group"][aria-label="Sort"]')).toBeTruthy();
    expect(item(box, 'Updated').getAttribute('role')).toBe('menuitemradio');
    expect(item(box, 'Updated').getAttribute('aria-checked')).toBe('true');
    expect(item(box, 'Name').getAttribute('aria-checked')).toBe('false');
    expect(item(box, 'Show archived').getAttribute('role')).toBe('menuitemcheckbox');
    const tags = box.querySelector('[role="group"][aria-label="Tags"]')!;
    expect(Array.from(tags.querySelectorAll('[role="menuitemcheckbox"]')).map((t) => t.textContent)).toEqual(['pricing', 'table']);
    clear();
    seed(false);
    const bare = await page();
    await click(trigger(bare));
    expect(bare.querySelector('[role="group"][aria-label="Tags"]')).toBeNull();
    expect(item(bare, 'Show archived')).toBeTruthy();
  });

  it('sorts by name when Name is chosen and back by update', async () => {
    const box = await page();
    expect(names(box)).toEqual(['Beta', 'Gamma', 'Alpha']);
    await click(trigger(box));
    await click(item(box, 'Name'));
    expect(names(box)).toEqual(['Alpha', 'Beta', 'Gamma']);
    await click(trigger(box));
    await click(item(box, 'Updated'));
    expect(names(box)).toEqual(['Beta', 'Gamma', 'Alpha']);
  });

  it('shows archived prototypes only with Show archived on', async () => {
    const box = await page();
    expect(names(box)).not.toContain('Old idea');
    await click(trigger(box));
    await click(item(box, 'Show archived'));
    expect(names(box)).toEqual(['Old idea']);
    expect(item(box, 'Show archived').getAttribute('aria-checked')).toBe('true');
    await click(item(box, 'Show archived'));
    expect(names(box)).toEqual(['Beta', 'Gamma', 'Alpha']);
  });

  it('filters by a tag chosen in the menu and clears it again', async () => {
    const box = await page();
    await click(trigger(box));
    await click(item(box, 'table'));
    expect(names(box)).toEqual(['Gamma', 'Alpha']);
    expect(item(box, 'table').getAttribute('aria-checked')).toBe('true');
    await click(item(box, 'table'));
    expect(names(box)).toEqual(['Beta', 'Gamma', 'Alpha']);
  });

  it('clears the search, tags and archived from the empty state', async () => {
    const box = await page();
    await click(trigger(box));
    await click(item(box, 'table'));
    const input = box.querySelector<HTMLInputElement>('.lib-bar input')!;
    input.value = 'zzz';
    await act(() => { input.dispatchEvent(new Event('input', { bubbles: true })); });
    expect(box.querySelector('.empty')!.textContent).toContain('Nothing matches.');
    await click(box.querySelector('.empty button')!);
    expect(names(box)).toEqual(['Beta', 'Gamma', 'Alpha']);
    expect(box.querySelector<HTMLInputElement>('.lib-bar input')!.value).toBe('');
  });
});
