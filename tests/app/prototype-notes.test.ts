// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'preact';
import { act } from 'preact/test-utils';

const db = vi.hoisted(() => ({ lists: {} as Record<string, unknown[]> }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (name: string) => db.lists[name] ?? [],
  put: async () => {},
}));

import * as store from '../../src/app/store';
import { PrototypeView } from '../../src/app/prototype';
import { resetLive } from '../../src/app/live';
import { clear, click, fire, frame, key, mount, nameOf, project } from './helpers/dom';

const address = (id: string) => ({ name: 'full' as const, frame: id, board: null, width: null, path: null });
const anchor = { selector: '.card', ox: 0.5, oy: 0.5 };
const note = (id: string, frameId: string, extra: object = {}) => ({ id, boardId: '', frameId, fx: 0.2, py: 30, said: `Said ${id}`, createdAt: 1, ...extra });

beforeEach(async () => {
  resetLive();
  db.lists = {
    projects: [project('p1', 'Pricing')], boards: [], placements: [],
    frames: [
      frame({ id: 'v1', name: 'Toggle', stackId: 's', createdAt: 1, updatedAt: 1 }),
      frame({ id: 'v2', name: 'Toggle', stackId: 's', createdAt: 2, updatedAt: 2, current: true }),
    ],
    notes: [note('n1', 'v2'), note('old', 'v1', { anchor })],
  };
  await store.load();
});
afterEach(clear);

const open = (id: string) => mount(PrototypeView as any, { address: address(id) });
const pins = (box: HTMLElement) => Array.from(box.querySelectorAll('.focus-pins .pin:not(.draft)'));

describe('notes in the full-size prototype view', () => {
  it('shows a stored note as one pin', async () => {
    db.lists.notes = [note('n1', 'v2')];
    await store.load();
    const box = await open('v2');
    expect(pins(box)).toHaveLength(1);
  });

  it('Escape in the thread\'s More menu closes only the menu, then the thread, then the view', async () => {
    const box = await open('v2');
    await fire(pins(box)[0], new Event('PointerDown', { bubbles: true }));
    const more = box.querySelector<HTMLButtonElement>('.thread button[aria-label="More actions for this note"]')!;
    await click(more);
    const menuItem = box.querySelector<HTMLElement>('.thread [role="menu"] [role="menuitem"]')!;
    expect(document.activeElement).toBe(menuItem);
    await key(menuItem, 'Escape');
    expect(box.querySelector('.thread [role="menu"]')).toBeNull();
    expect(box.querySelector('.thread')).toBeTruthy();
    expect(document.activeElement).toBe(more);
    expect(box.querySelector('.focus')).toBeTruthy();
    await key(window, 'Escape');
    expect(box.querySelector('.thread')).toBeNull();
  });

  it('shows a note carried from an earlier version', async () => {
    const box = await open('v2');
    expect(pins(box)).toHaveLength(2);
  });

  it('opens a thread when a pin is clicked', async () => {
    const box = await open('v2');
    await fire(pins(box)[0], new Event('PointerDown', { bubbles: true }));
    expect(box.querySelector(".thread")).toBeTruthy();
  });

  it('pins a note with C, then a click on the page, and posts it', async () => {
    const add = vi.spyOn(store, 'addNote');
    const box = await open('v2');
    await key(window, 'c');
    const layer = box.querySelector('.focus-pins')!;
    expect(layer.classList.contains('placing')).toBe(true);
    await fire(layer, new MouseEvent('PointerDown', { bubbles: true, clientX: 10, clientY: 20, button: 0 }));
    const area = box.querySelector<HTMLTextAreaElement>('.composer textarea')!;
    expect(area).toBeTruthy();
    area.value = 'Tighten this';
    await fire(area, new Event('input', { bubbles: true }));
    await act(() => { box.querySelector('.composer')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ frameId: 'v2', page: 'index.html', said: 'Tighten this', source: 'canvas' }));
    const arg = add.mock.calls[0][0];
    expect(arg).toHaveProperty('fx');
    expect(arg).toHaveProperty('py');
    expect(arg).toHaveProperty('anchor');
  });

  it('Escape leaves the pin tool before it leaves the view', async () => {
    const box = await open('v2');
    await key(window, 'c');
    await key(window, 'Escape');
    expect(box.querySelector('.focus-pins')!.classList.contains('placing')).toBe(false);
    expect(box.querySelector('.focus')).toBeTruthy();
  });

  it('names the bar button "Brief for your agent"', async () => {
    const box = await open('v2');
    const b = Array.from(box.querySelectorAll('button')).find((x) => /^Brief for your agent, /.test(nameOf(x)))!;
    expect(nameOf(b)).toBe('Brief for your agent, Toggle');
    expect(b.getAttribute('title')).toBe('Brief for your agent');
  });

  it('places an anchored note on its element and marks one whose element is gone', async () => {
    db.lists.notes = [note('here', 'v2', { anchor: { selector: '.card', ox: 0.5, oy: 0.5 } }), note('gone', 'v2', { anchor: { selector: '.missing', ox: 0.5, oy: 0.5 } })];
    await store.load();
    const box = await open('v2');
    const doc = document.implementation.createHTMLDocument('page');
    doc.body.innerHTML = '<div class="card"></div>';
    Object.defineProperty(doc, 'readyState', { value: 'complete' });
    doc.querySelector('.card')!.getBoundingClientRect = () => ({ left: 100, top: 50, width: 200, height: 100, right: 300, bottom: 150, x: 100, y: 50, toJSON() {} });
    const iframe = box.querySelector('iframe')!;
    Object.defineProperty(iframe, 'contentDocument', { get: () => doc });
    await act(() => { iframe.dispatchEvent(new Event('load')); });
    const byLabel = (id: string) => pins(box).find((p) => p.getAttribute('title')!.startsWith(`Said ${id}`)) as HTMLElement;
    expect(byLabel('here').style.left).toBe('200px');
    expect(byLabel('here').classList.contains('lost')).toBe(false);
    expect(byLabel('gone').classList.contains('lost')).toBe(true);
    await fire(byLabel('gone'), new Event('PointerDown', { bubbles: true }));
    expect(box.querySelector('.thread')!.textContent).toContain('Element not found');
  });
});
