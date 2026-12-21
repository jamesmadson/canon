// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'preact';
import { act } from 'preact/test-utils';
import { useEffect, useState } from 'preact/hooks';

const db = vi.hoisted(() => ({ lists: {} as Record<string, unknown[]>, writes: [] as [string, any][] }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (name: string) => db.lists[name] ?? [],
  put: async (name: string, value: unknown) => { db.writes.push([name, value]); },
}));

import * as store from '../../src/app/store';
import { PrototypeView, openPrototype } from '../../src/app/prototype';
import { parseAddress } from '../../src/app/lib/address';
import { RenameHost } from '../../src/app/rename';
import { resetLive } from '../../src/app/live';
import { readFileSync } from 'node:fs';
import { clear, click, frame, key, mount, nameOf, project } from './helpers/dom';

const Router = () => {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const a = parseAddress(hash);
  return a.name === 'full' ? h(PrototypeView, { address: a }) : h('div', { id: 'elsewhere' }, hash);
};

const css = readFileSync('src/app/app.css', 'utf8');

beforeEach(async () => {
  resetLive();
  db.writes = [];
  db.lists = {
    projects: [project('p1', 'Pricing')], notes: [],
    boards: [{ id: 'bd1', projectId: 'p1', name: 'Round one', createdAt: 1, updatedAt: 1, arrangement: 'free' }, { id: 'bd2', projectId: 'p1', name: 'Round two', createdAt: 1, updatedAt: 1, arrangement: 'free' }],
    placements: [{ id: 's1', boardId: 'bd1', frameId: 'a2', x: 0, y: 0 }, { id: 's2', boardId: 'bd1', frameId: 'm', x: 0, y: 0 }, { id: 's3', boardId: 'bd2', frameId: 'm', x: 0, y: 0 }],
    frames: [
      frame({ id: 'a1', name: 'Annual toggle', stackId: 'a', createdAt: 1, updatedAt: 1 }),
      frame({ id: 'a2', name: 'Annual toggle', stackId: 'a', createdAt: 2, updatedAt: 2, current: true, tags: ['Pricing', 'Billing', 'Forms', 'Mobile', 'Search'], liveUrl: 'https://preview.example.com/' }),
      frame({ id: 'b', name: 'Three tiers', createdAt: 5, updatedAt: 5, tags: ['Pricing'] }),
      frame({ id: 'm', name: 'Many pages', createdAt: 6, updatedAt: 6, pages: ['index.html', 'a.html'] }),
    ],
  };
  await store.load();
  history.replaceState(null, '', '#/');
});
afterEach(clear);

const open = async (id: string) => {
  const box = await mount(Router, {});
  await act(() => { openPrototype({ id }); });
  return box;
};
const trigger = (box: Element, label: RegExp) => Array.from(box.querySelectorAll<HTMLButtonElement>('button')).find((b) => label.test(nameOf(b)))!;
const items = (box: Element) => Array.from(box.querySelectorAll('[role="menu"] [role^="menuitem"]'));
const words = (box: Element) => items(box).map((i) => i.textContent!.trim());
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

describe('the top bar of the prototype view', () => {
  it('has no bottom bar', async () => {
    const box = await open('a2');
    expect(box.querySelector('.viewer-bar')).toBeNull();
    expect(css).not.toMatch(/\.viewer-bar \{/);
  });

  it('puts the project name back button, the name and the version menu on the left', async () => {
    const left = (await open('a2')).querySelector('.topbar .tb-left')!;
    const back = left.querySelector('.back')!;
    expect(back.textContent).toBe('Pricing');
    expect(nameOf(back)).toBe('Back to Pricing');
    expect(back.getAttribute('title')).toBe('Back (Esc)');
    const name = left.querySelector('.proto-name')!;
    expect(name.textContent).toBe('Annual toggle');
    expect(nameOf(name)).toBe('Rename Annual toggle');
    expect(left.querySelector('.vpill .vt')!.textContent).toBe('Version 2 of 2');
    expect(left.querySelectorAll('[aria-label="Previous version"], [aria-label="Next version"]')).toHaveLength(0);
  });

  it('opens the rename dialog from the name', async () => {
    const box = await mount(() => h('div', null, h(Router, {}), h(RenameHost, {})), {});
    await act(() => { openPrototype({ id: 'a2' }); });
    await click(box.querySelector('.proto-name')!);
    expect(document.querySelector('[role="dialog"][aria-label="Rename prototype"]')).toBeTruthy();
    await key(window, 'Escape');
    expect(document.querySelector('[role="dialog"][aria-label="Rename prototype"]')).toBeNull();
  });

  it('puts Share, More and Brief on the right, with Brief the one solid button', async () => {
    const box = await open('a2');
    const right = box.querySelector('.topbar .tb-right')!;
    const order = Array.from(right.querySelectorAll('button')).map((b) => nameOf(b));
    expect(order.indexOf('Live')).toBeLessThan(order.indexOf('Share'));
    expect(order.indexOf('Share')).toBeLessThan(order.indexOf('More actions for Annual toggle'));
    expect(order.indexOf('More actions for Annual toggle')).toBeLessThan(order.findIndex((l) => l.startsWith('Brief for your agent')));
    const solid = box.querySelectorAll('.btn.primary');
    expect(solid).toHaveLength(1);
    expect(solid[0].textContent).toBe('Brief');
    expect(box.querySelector('.topbar')!.contains(solid[0])).toBe(true);
  });

  it('lists Show in board view, Open in new tab, Star, Move, Rename and Archive in More, in that order', async () => {
    const box = await open('a2');
    await click(trigger(box, /^More actions for/));
    expect(words(box)).toEqual(['Show in board view', 'Open in new tab', 'Star', 'Move', 'Rename', 'Archive']);
    const show = box.querySelector<HTMLAnchorElement>('[role="menu"] a')!;
    expect(parseAddress(show.getAttribute('href')!)).toEqual({ name: 'project', project: 'p1', tab: 'prototypes', view: 'board', board: 'bd1', show: 'a2' });
    const tab = box.querySelectorAll<HTMLAnchorElement>('[role="menu"] a')[1];
    expect(tab.target).toBe('_blank');
  });

  it('leaves Show in board view out when the prototype is on no board, and lists each board when on several', async () => {
    const none = await open('b');
    await click(trigger(none, /^More actions for/));
    expect(words(none)[0]).toBe('Open in new tab');
    expect(words(none).some((w) => /board view/.test(w))).toBe(false);
    clear(); history.replaceState(null, '', '#/');
    const many = await open('m');
    await click(trigger(many, /^More actions for/));
    expect(words(many).slice(0, 2)).toEqual(['Show in board view: Round one', 'Show in board view: Round two']);
  });

  it('steps versions from Previous version and Next version in the version menu, and with the arrow keys', async () => {
    const box = await open('a2');
    await click(box.querySelector('.vpill')!);
    expect(words(box).slice(0, 2)).toEqual(['Previous version', 'Next version']);
    expect(items(box)[1].hasAttribute('disabled')).toBe(true);
    await click(items(box)[0]);
    expect(location.hash).toBe('#/f/a1/full');
    expect(box.querySelector('.vpill .vt')!.textContent).toBe('Version 1 of 2');
    await key(window, 'ArrowRight');
    expect(location.hash).toBe('#/f/a2/full');
    await key(window, 'ArrowLeft');
    expect(location.hash).toBe('#/f/a1/full');
    await click(box.querySelector('.vpill')!);
    expect(items(box)[0].hasAttribute('disabled')).toBe(true);
  });

  it('shows the dates in the version rows and not in the pill', async () => {
    const box = await open('a2');
    expect(box.querySelector('.vpill .vd')).toBeNull();
    await click(box.querySelector('.vpill')!);
    expect(box.querySelector('[role="menuitemradio"] .vrow-meta')!.textContent).toMatch(/·/);
  });

  it('does not step versions or leave the view when arrows or Escape are pressed inside an open menu', async () => {
    const box = await open('a2');
    await click(trigger(box, /^More actions for/));
    const first = box.querySelector<HTMLElement>('[role="menu"] [role^="menuitem"]')!;
    await key(first, 'ArrowRight');
    await key(first, 'ArrowLeft');
    expect(location.hash).toBe('#/f/a2/full');
    await key(first, 'Escape');
    expect(box.querySelector('[role="menu"]')).toBeNull();
    expect(location.hash).toBe('#/f/a2/full');
    expect(box.querySelector('.focus')).toBeTruthy();
    expect(document.activeElement).toBe(trigger(box, /^More actions for/));
    await key(document.activeElement!, 'Escape');
    await vi.waitFor(() => expect(box.querySelector('.focus')).toBeNull());
  });

  it('does the same inside the version menu', async () => {
    const box = await open('a2');
    await click(box.querySelector('.vpill')!);
    const row = box.querySelector<HTMLElement>('[role="menuitemradio"]')!;
    await key(row, 'ArrowLeft');
    expect(location.hash).toBe('#/f/a2/full');
    await key(row, 'Escape');
    expect(box.querySelector('[role="menu"]')).toBeNull();
    expect(box.querySelector('.focus')).toBeTruthy();
  });

  it('archives the open prototype from More, keeps the view open, and then reads Unarchive', async () => {
    const box = await open('b');
    await click(trigger(box, /^More actions for/));
    await click(items(box).find((i) => i.textContent!.trim() === 'Archive')!);
    await settle();
    expect(store.getState().frames.find((f) => f.id === 'b')!.archived).toBe(true);
    expect(box.querySelector('.focus')).toBeTruthy();
    expect(store.getState().toast).toBeTruthy();
    await click(trigger(box, /^More actions for/));
    expect(words(box)).toContain('Unarchive');
    expect(words(box)).not.toContain('Archive');
  });

  it('copies the link from Share and says so', async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const box = await open('a2');
    await click(trigger(box, /^Share$/));
    await settle();
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('#/f/a2/full'));
    expect(store.getState().toast).toMatch(/Link copied/);
    vi.unstubAllGlobals();
  });

  it('moves Share into More in a narrow window', async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} }));
    const box = await open('a2');
    expect(trigger(box, /^Share$/)).toBeUndefined();
    await click(trigger(box, /^More actions for/));
    expect(words(box)).toContain('Share');
    await click(items(box).find((i) => i.textContent!.trim() === 'Share')!);
    await settle();
    expect(writeText).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('zooms from the 100% menu: in, out, to 100% and fit', async () => {
    const box = await open('b');
    const zoom = () => box.querySelector<HTMLElement>('.zoom-float [aria-haspopup]')!;
    expect(zoom().textContent).toBe('100%');
    await click(zoom());
    expect(words(box)).toEqual(['Zoom in', 'Zoom out', 'Zoom to 100%', 'Fit']);
    await click(items(box)[1]);
    expect(zoom().textContent).toBe('80%');
    await click(zoom());
    await click(items(box)[0]);
    expect(zoom().textContent).toBe('100%');
    await click(zoom());
    await click(items(box)[1]);
    await click(zoom());
    await click(items(box)[2]);
    expect(zoom().textContent).toBe('100%');
    await click(zoom());
    await click(items(box)[1]);
    await click(zoom());
    await click(items(box)[3]);
    expect(zoom().textContent).toBe('100%');
  });

  it('keeps the name as the view\'s heading for screen readers', async () => {
    const h1 = (await open('a2')).querySelector('h1')!;
    expect(h1.classList.contains('sr')).toBe(true);
    expect(h1.textContent).toContain('Annual toggle');
  });

  it('uses the same top bar and zoom menu on the page map', async () => {
    db.lists.frames = [frame({ id: 'mm', name: 'Many pages', pages: ['index.html', 'a.html', 'b.html', 'c.html'] })];
    await store.load();
    const box = await open('mm');
    expect(box.querySelector('.map-board')).toBeTruthy();
    expect(box.querySelectorAll('.topbar')).toHaveLength(1);
    expect(box.querySelector('.topbar .proto-name')!.textContent).toBe('Many pages');
    expect(box.querySelector('.viewer-bar')).toBeNull();
    expect(box.querySelector('.map-stage')!.parentElement!.querySelector('.zoom-float')).toBeTruthy();
    expect(box.querySelectorAll('.btn.primary')).toHaveLength(1);
  });
});
