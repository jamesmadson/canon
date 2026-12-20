// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';

const db = vi.hoisted(() => ({ lists: {} as Record<string, any[]> }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (name: string) => db.lists[name] ?? [],
  put: async () => {},
  remove: async () => {},
}));

import * as store from '../../src/app/store';
import { PrototypeView } from '../../src/app/prototype';
import { resetLive } from '../../src/app/live';
import { clear, fire, frame, key, mount, project } from './helpers/dom';

const address = (id: string, note?: string) => ({ name: 'full' as const, frame: id, board: null, width: null, path: null, ...(note ? { note } : {}) });
const anchor = { selector: '#go', label: 'Go', ox: 0.5, oy: 0.5 };

beforeEach(async () => {
  resetLive();
  localStorage.clear();
  history.replaceState(null, '', '#/');
  const f = (id: string, t: number, extra: object = {}) => frame({ id, name: 'Ring', stackId: 's', createdAt: t, updatedAt: t, ...extra });
  db.lists = {
    projects: [project('p1', 'P')], boards: [], placements: [],
    frames: [f('v1', 1), f('v2', 2), f('v3', 3, { current: true })],
    notes: [{ id: 'n1', boardId: '', frameId: 'v2', anchor, fx: 0.2, py: 30, author: 'Maya', said: 'Bigger', createdAt: 9 }],
  };
  await store.load();
});
afterEach(clear);

const draw = (box: HTMLElement, a: ReturnType<typeof address>) => act(() => { render(h(PrototypeView as any, { address: a }), box); });

describe('See version 2 from the full view', () => {
  // Mutation: seed the thread from the address only at mount.
  it('switches to that version and opens the note there', async () => {
    const box = await mount(PrototypeView as any, { address: address('v3', 'n1') });
    expect(box.querySelector('.thread .note-carried')).toBeTruthy();
    await draw(box, address('v2', 'n1'));
    expect(box.querySelector('.thread')).toBeTruthy();
    expect(box.querySelector('.thread .note-carried')).toBeNull();
    expect(box.querySelector('.focus')!.getAttribute('aria-label')).toBe('Ring');
  });

  // Mutation: leave note= in the address.
  it('drops note= from the address once its thread is closed', async () => {
    history.replaceState(null, '', '#/f/v3/full?note=n1');
    const box = await mount(PrototypeView as any, { address: address('v3', 'n1') });
    expect(box.querySelector('.thread')).toBeTruthy();
    await key(window, 'Escape');
    expect(box.querySelector('.thread')).toBeNull();
    expect(location.hash).toBe('#/f/v3/full');
  });

  it('drops it when stepping to a version the note is not on, and opens nothing there', async () => {
    history.replaceState(null, '', '#/f/v3/full?note=n1');
    const box = await mount(PrototypeView as any, { address: address('v3', 'n1') });
    await draw(box, address('v1', 'n1'));
    expect(box.querySelector('.thread')).toBeNull();
    expect(location.hash).not.toContain('note=');
  });
});

describe('the link never wraps inside itself', () => {
  it('keeps See version N on one line', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('src/app/app.css', 'utf8')).toMatch(/\.note-carried a \{[^}]*white-space: nowrap/);
  });
});

describe('pins follow the page scroll in the full view', () => {
  const rect = (l: number, t: number, w: number, h: number) => ({ left: l, top: t, right: l + w, bottom: t + h, width: w, height: h, x: l, y: t, toJSON: () => ({}) }) as DOMRect;
  async function scrolled(scrollY: number) {
    const box = await mount(PrototypeView as any, { address: address('v3') });
    const iframe = box.querySelector('iframe')!;
    const doc = iframe.contentDocument!;
    doc.open();
    doc.write('<!doctype html><body><button id="go">Go</button></body>');
    doc.close();
    await new Promise((r) => setTimeout(r, 0));
    const win = doc.defaultView!;
    const go = doc.getElementById('go')!;
    // In the viewport the button is 100px down; the page is scrolled by scrollY, so in the page it is at 100 + scrollY.
    go.getBoundingClientRect = () => rect(20, 100, 80, 40);
    Object.defineProperty(win, 'scrollY', { value: scrollY, configurable: true });
    Object.defineProperty(doc.documentElement, 'scrollHeight', { value: 2000, configurable: true });
    doc.elementFromPoint = (_x: number, y: number) => (y >= 100 && y <= 140 ? go : doc.body);
    // jsdom drops the window's listeners when a document is rewritten; a real page's load event attaches them again.
    await act(() => { iframe.dispatchEvent(new Event('load')); });
    await act(() => { win.dispatchEvent(new Event('scroll')); });
    return { box, go };
  }

  // Mutation: do not shift the pin layer by the scroll.
  it('shifts the layer by the scroll, so a pin anchored to an element sits on it', async () => {
    db.lists.notes = [{ id: 'a1', boardId: '', frameId: 'v3', page: 'index.html', anchor, fx: 0.2, py: 30, author: 'Jo', said: 'Here', createdAt: 9 }];
    await store.load();
    const { box } = await scrolled(300);
    const page = box.querySelector<HTMLElement>('.pins-page')!;
    expect(page.style.transform).toBe('translate(0px, -300px)');
    // Page position of the pin: element top 100 + scroll 300 + half its height; the layer's shift brings it to 120 on screen.
    expect(parseFloat(box.querySelector<HTMLElement>('.pin[data-note="a1"]')!.style.top)).toBe(420);
  });

  // Mutation: place new anchors from viewport pixels.
  it('places a new anchor on the element under the cursor', async () => {
    const add = vi.spyOn(store, 'addNote');
    const { box } = await scrolled(300);
    await key(window, 'c');
    const layer = box.querySelector<HTMLElement>('.focus-pins')!;
    layer.getBoundingClientRect = () => rect(0, 0, 400, 700);
    await fire(layer, new MouseEvent('PointerDown', { bubbles: true, clientX: 30, clientY: 110, button: 0 }));
    const area = box.querySelector<HTMLTextAreaElement>('.composer textarea')!;
    area.value = 'On the button';
    await fire(area, new Event('input', { bubbles: true }));
    await act(() => { box.querySelector('.composer')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    const saved = add.mock.calls[0][0] as any;
    expect(saved.anchor.selector).toBe('#go');
    expect(saved.py).toBe(410);
  });
});

describe('a popover follows its own size', () => {
  const real = globalThis.ResizeObserver;
  afterEach(() => { globalThis.ResizeObserver = real; });

  // Mutation: measure only on render.
  it('is placed again when it grows, such as when a message is edited', async () => {
    let fire: () => void = () => {};
    globalThis.ResizeObserver = class { constructor(cb: () => void) { fire = cb; } observe() {} disconnect() {} } as never;
    history.replaceState(null, '', '#/');
    const { Thread } = await import('../../src/app/comments');
    const note = store.getState().notes[0];
    const box = await mount(Thread as any, { note, sx: 100, sy: 700, view: { w: 1000, h: 768 }, onClose: () => {} });
    const el = box.querySelector<HTMLElement>('.thread')!;
    Object.defineProperty(el, 'offsetHeight', { value: 100, configurable: true });
    Object.defineProperty(el, 'offsetWidth', { value: 344, configurable: true });
    await act(() => fire());
    const before = parseFloat(el.style.top);
    Object.defineProperty(el, 'offsetHeight', { value: 300, configurable: true });
    await act(() => fire());
    expect(parseFloat(el.style.top)).toBeLessThan(before);
    expect(parseFloat(el.style.top) + 300).toBeLessThanOrEqual(768 - 12);
  });
});

describe('a carried note finds its element in the thread', () => {
  const rect = (l: number, t: number, w: number, h: number) => ({ left: l, top: t, right: l + w, bottom: t + h, width: w, height: h, x: l, y: t, toJSON: () => ({}) }) as DOMRect;
  // Mutation: let the thread read the cache once, so a page that loads after it is drawn leaves it saying not found.
  it('says nothing is missing once the page has loaded and the element is there', async () => {
    history.replaceState(null, '', '#/f/v3/full?note=n1');
    const box = await mount(PrototypeView as any, { address: address('v3', 'n1') });
    const iframe = box.querySelector('iframe')!;
    const doc = iframe.contentDocument!;
    await act(() => { iframe.dispatchEvent(new Event('load')); });
    expect(box.querySelector('.thread .note-on')!.textContent).toContain('Element not found');
    doc.open();
    doc.write('<!doctype html><body><button id="go" aria-label="Minutes outside today">Go</button></body>');
    doc.close();
    await new Promise((r) => setTimeout(r, 0));
    doc.getElementById('go')!.getBoundingClientRect = () => rect(20, 100, 80, 40);
    await act(() => { iframe.dispatchEvent(new Event('load')); });
    expect(box.querySelector('.thread .note-on')!.textContent).not.toContain('Element not found');
    expect(box.querySelector('.thread .note-on code')).toBeNull();
    expect(box.querySelector('.thread .note-on .note-label')!.textContent).toBe('Go');
  });
});
