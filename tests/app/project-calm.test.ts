// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ lists: {} as Record<string, unknown[]> }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (name: string) => db.lists[name] ?? [],
  put: async () => {},
}));

import * as store from '../../src/app/store';
import { ProjectView } from '../../src/app/ui';
import { clear, fire, frame, key, mount, project } from './helpers/dom';

const seed = (frames: ReturnType<typeof frame>[]) => {
  db.lists = { projects: [project('p1', 'Pricing')], boards: [], placements: [], notes: [], frames };
};
const view = async () => {
  await store.load();
  return mount(ProjectView, { address: { name: 'project', project: 'p1', tab: 'prototypes' as const }, askUrl: async () => null });
};
const dragOver = (el: Element) => {
  const e = new Event('dragover', { bubbles: true, cancelable: true });
  Object.defineProperty(e, 'dataTransfer', { value: { types: ['Files'] } });
  return fire(el, e);
};

afterEach(clear);

describe('the project page header', () => {
  it('is a title row and one toolbar row, with the one Add pill on the title row', async () => {
    seed([frame({ id: 'a', name: 'Annual toggle' })]);
    const box = await view();
    const top = box.querySelector('.topbar')!;
    expect(top.querySelector('.crumb input')).toBeTruthy();
    expect(top.querySelector('button.add')!.textContent).toBe('Add');
    expect(box.querySelectorAll('button.add')).toHaveLength(1);
    const bar = box.querySelector('.lib-bar')!;
    expect(bar.querySelector('input[placeholder="Search prototypes"]')).toBeTruthy();
    expect(bar.querySelector('button.add')).toBeNull();
    expect(bar.querySelector('button[aria-haspopup="menu"]')!.textContent).toBe('View: Grid');
    expect(bar.querySelector('select')).toBeNull();
    expect(box.querySelector('.board-chips')).toBeNull();
  });

  it('opens the Prototypes and Notes tabs from the title row, with no Boards tab', async () => {
    seed([frame({ id: 'a', name: 'Annual toggle' })]);
    const box = await view();
    expect(Array.from(box.querySelectorAll('.topbar .tabs a')).map((a) => a.textContent?.replace(/\d+$/, '').trim())).toEqual(['Prototypes', 'Notes']);
  });
});

describe('the drop box', () => {
  it('shows only when the project is empty', async () => {
    seed([]);
    const empty = await view();
    expect(empty.querySelector('[data-drop-hint]')).toBeTruthy();
    clear();
    seed([frame({ id: 'a', name: 'Annual toggle' })]);
    const full = await view();
    expect(full.querySelector('[data-drop-hint]')).toBeNull();
  });

  it('is replaced by a full-page overlay while files are dragged over a project that has work', async () => {
    seed([frame({ id: 'a', name: 'Annual toggle' })]);
    const box = await view();
    expect(box.querySelector('.dropzone')).toBeNull();
    await dragOver(box.querySelector('.library')!);
    expect(box.querySelector('.main > .dropzone')!.textContent).toBe('Drop to add to Pricing');
  });
});

describe('the View menu stays reachable', () => {
  it('opens from the keyboard and closes with Escape, returning focus to the button', async () => {
    seed([frame({ id: 'a', name: 'Annual toggle' })]);
    const box = await view();
    const trigger = box.querySelector<HTMLButtonElement>('.lib-bar button[aria-haspopup="menu"]')!;
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    trigger.focus();
    await key(trigger, 'ArrowDown');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement?.getAttribute('role')).toBe('menuitemradio');
    await key(box.querySelector('[role="menu"]')!, 'Escape');
    expect(box.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
