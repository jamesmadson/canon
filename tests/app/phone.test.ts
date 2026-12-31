// @vitest-environment jsdom
// Phone width (D-152): browsing, opening a prototype, and reading and writing notes.
import type { ComponentType } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ tables: {} as Record<string, any[]> }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (n: string) => structuredClone(db.tables[n] ?? []),
  put: async () => {},
  remove: async () => {},
}));

import * as store from '../../src/app/store';
import { App } from '../../src/app/ui';
import { Composer, Thread } from '../../src/app/comments';
import { PHONE, TOUCH } from '../../src/app/lib/phone';
import { clear, click, mount } from './helpers/dom';

/** A window that answers yes to the queries named. */
const screen = (...yes: string[]) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: yes.includes(q), addEventListener: () => {}, removeEventListener: () => {} }));
const phone = () => screen(PHONE, TOUCH, '(max-width: 1000px)');

const at = Date.now();
beforeEach(async () => {
  db.tables = {
    projects: [{ id: 'p1', name: 'Fernwell', createdAt: at, updatedAt: at }],
    boards: [], placements: [], agents: [],
    frames: [{ id: 'f1', projectId: 'p1', name: 'Today ring', kind: 'html', html: '<p>Today</p>', entry: 'index.html', w: 390, h: 844, createdAt: at, updatedAt: at }],
    notes: [{ id: 'n1', frameId: 'f1', boardId: '', said: 'Bigger number.', kind: 'comment', author: 'Maya', fx: 0.5, py: 100, source: 'canvas', createdAt: at }],
  };
  await store.load();
  history.replaceState(null, '', '#/f/f1/full');
});
afterEach(() => { clear(); vi.unstubAllGlobals(); });

const view = () => mount(App as ComponentType<any>, {});
const addButton = (box: Element) => box.querySelector<HTMLButtonElement>('.note-add');
const pointer = (el: Element, type: string) => el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, detail: 1 }));

describe('a phone', () => {
  // Mutation: bring back the screen that replaced the app below 760px.
  it('gets the app, not a screen asking for a wider window', async () => {
    phone();
    history.replaceState(null, '', '#/');
    const box = await view();
    expect(box.querySelector('.narrow')).toBeNull();
    expect(box.querySelector('.shell .main')).not.toBeNull();
  });

  // Mutation: leave the note tool reachable only by the C key.
  it('turns the note tool on and off with a button', async () => {
    phone();
    const box = await view();
    const add = addButton(box)!;
    expect(add.textContent).toBe('Add note');
    await click(add);
    expect(add.getAttribute('aria-pressed')).toBe('true');
    expect(box.querySelector('.focus-pins')!.classList.contains('placing')).toBe(true);
    expect(box.querySelector('.view-hints')!.textContent).toContain('Tap the prototype where the note goes.');
    await click(add);
    expect(box.querySelector('.focus-pins')!.classList.contains('placing')).toBe(false);
  });

  // Mutation: show the button on a desktop too.
  it('leaves the desktop view without the button', async () => {
    screen();
    expect(addButton(await view())).toBeNull();
  });

  // Mutation: let the click that follows the opening tap press a button in the new card.
  it('ignores a click in a note card whose press started outside it', async () => {
    phone();
    const onCancel = vi.fn();
    const box = await mount(Composer as ComponentType<any>, { at: { sx: 0, sy: 0 }, onCancel, onSave: () => {} });
    const cancel = box.querySelector('.composer .btn.ghost')!;
    await act(() => { pointer(cancel, 'click'); });
    expect(onCancel).not.toHaveBeenCalled();
    await act(() => { pointer(cancel, 'PointerDown'); pointer(cancel, 'click'); });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  // Mutation: block keyboard presses along with stray taps.
  it('still takes a click made by a key', async () => {
    const onClose = vi.fn();
    const box = await mount(Thread as ComponentType<any>, { note: store.getState().notes[0], sx: 0, sy: 0, onClose });
    await click(box.querySelector('[aria-label="Close"]')!);
    expect(onClose).toHaveBeenCalled();
  });

  // Mutation: keep placing the card beside its pin on a phone.
  it('leaves the note card unplaced, so the styles can make it a sheet', async () => {
    const note = store.getState().notes[0];
    phone();
    const small = await mount(Thread as ComponentType<any>, { note, sx: 40, sy: 40, onClose: () => {} });
    expect(small.querySelector<HTMLElement>('.thread')!.style.left).toBe('');
    clear();
    screen();
    const wide = await mount(Thread as ComponentType<any>, { note, sx: 40, sy: 40, onClose: () => {} });
    expect(wide.querySelector<HTMLElement>('.thread')!.style.left).not.toBe('');
  });
});

