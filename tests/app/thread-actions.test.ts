// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'preact';
import { act } from 'preact/test-utils';

const db = vi.hoisted(() => ({ lists: {} as Record<string, any[]>, removed: [] as string[] }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (name: string) => db.lists[name] ?? [],
  put: async () => {},
  remove: async (_: string, id: string) => { db.removed.push(id); },
}));

import * as store from '../../src/app/store';
import { Thread, stepOpen } from '../../src/app/comments';
import { PrototypeView } from '../../src/app/prototype';
import { useStore } from '../../src/app/shared';
import { resetLive } from '../../src/app/live';
import { clear, click, fire, frame, key, mount, project, type } from './helpers/dom';

const note = (id: string, extra: object = {}) => ({ id, boardId: '', frameId: 'v1', fx: 0.2, py: 30, author: 'Jo', said: `Said ${id}`, createdAt: Number(id.replace(/\D/g, '')) || 1, ...extra });

// A thread that reads its note from the store, so edits show.
const Live = ({ id }: { id: string }) => {
  const n = useStore().notes.find((x) => x.id === id);
  return n ? h(Thread, { note: n, sx: 0, sy: 0, onClose: () => {} }) : null;
};
const mountThread = (id: string) => mount(Live as any, { id });
const buttons = (box: HTMLElement, text: string) => Array.from(box.querySelectorAll('button')).filter((b) => b.textContent?.trim() === text);
const more = (box: HTMLElement) => box.querySelector<HTMLButtonElement>('button[aria-label="More actions for this note"]')!;
const items = (box: HTMLElement) => Array.from(box.querySelectorAll('[role="menuitem"]')).map((b) => b.textContent?.trim());
const choose = async (box: HTMLElement, text: string) => { await click(more(box)); await click(Array.from(box.querySelectorAll('[role="menuitem"]')).find((b) => b.textContent?.trim() === text)!); };
const flush = () => act(async () => { await Promise.resolve(); });

beforeEach(async () => {
  localStorage.clear();
  db.removed = [];
  db.lists = {
    projects: [project('p1', 'Pricing')], boards: [], placements: [],
    frames: [frame({ id: 'v1', name: 'Toggle', entry: 'index.html' })],
    notes: [note('n1', { replies: [{ id: 'r1', author: 'Jo', body: 'First reply', createdAt: 5 }], anchor: { selector: '.card', ox: 0.5, oy: 0.5 } })],
  };
  await store.load();
  store.dismissToast();
});
afterEach(clear);

describe('the header', () => {
  it('shows the author, the time, More and Resolve in the header, and no Note label', async () => {
    const box = await mountThread('n1');
    const meta = box.querySelector('.thread .msg-meta')!;
    expect(meta.querySelector('b')!.textContent).toBe('Jo');
    expect(meta.textContent).toMatch(/ago|now|just|\d/i);
    expect(meta.contains(more(box))).toBe(true);
    expect(buttons(meta as HTMLElement, 'Resolve')).toHaveLength(1);
    expect(meta.querySelector('button[aria-label="Close"]')).toBeTruthy();
    expect(box.querySelector('.thread-head')).toBeNull();
    expect(Array.from(box.querySelectorAll('.thread .label')).some((l) => l.textContent === 'Note')).toBe(false);
  });
  it('has no avatar beside the reply field', async () => {
    const box = await mountThread('n1');
    expect(box.querySelector('.reply .avatar')).toBeNull();
    expect(box.querySelector('.reply textarea')).toBeTruthy();
  });
  it('offers only Delete in More on someone else\'s note', async () => {
    const box = await mountThread('n1');
    await click(more(box));
    expect(items(box)).toEqual(['Delete']);
  });
});

describe('resolving', () => {
  it('is labelled Resolve, then Reopen, and says Resolved with an Undo that reopens it', async () => {
    const box = await mountThread('n1');
    expect(box.querySelector('.msg-head')!.textContent).toContain('Resolve');
    await click(buttons(box, 'Resolve')[0]);
    await flush();
    expect(store.getState().notes[0].resolved).toBe(true);
    expect(store.getState().toast).toBe('Resolved');
    expect(store.getState().toastAction?.label).toBe('Undo');
    await act(async () => { store.getState().toastAction!.run(); });
    expect(store.getState().notes[0].resolved).toBe(false);
  });
  it('says Reopen on a resolved note', async () => {
    db.lists.notes = [note('n1', { resolved: true })];
    await store.load();
    const box = await mountThread('n1');
    expect(buttons(box, 'Reopen')).toHaveLength(1);
  });
});

describe('deleting', () => {
  it('deletes from More, says Deleted, never asks, and Undo brings back the same note', async () => {
    const ask = vi.fn(() => true);
    vi.stubGlobal('confirm', ask);
    const before = store.getState().notes[0];
    const box = await mountThread('n1');
    await choose(box, 'Delete');
    await flush();
    expect(store.getState().notes).toHaveLength(0);
    expect(store.getState().toast).toBe('Deleted');
    await act(async () => { store.getState().toastAction!.run(); });
    expect(store.getState().notes).toEqual([before]);
    expect(store.getState().notes[0].replies).toHaveLength(1);
    expect(ask).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe('editing', () => {
  it('turns your own first message into a field from More, saves on Enter and marks it edited', async () => {
    const box = await mountThread('n1');
    await click(more(box));
    expect(items(box)).toEqual(['Delete']); // Jo is not you
    localStorage.setItem('canon-name', 'Jo');
    await clear();
    const mine = await mountThread('n1');
    await click(more(mine));
    expect(items(mine)).toEqual(['Edit', 'Delete']);
    await click(Array.from(mine.querySelectorAll('[role="menuitem"]'))[0]);
    const area = mine.querySelector<HTMLTextAreaElement>('textarea.msg-field')!;
    expect(area.value).toBe('Said n1');
    await type(area, 'Reworded');
    await key(area, 'Enter');
    await flush();
    expect(store.getState().notes[0].said).toBe('Reworded');
    expect(store.getState().notes[0].editedAt).toBeTypeOf('number');
    expect(mine.textContent).toContain('edited');
  });
  it('keeps the inline Edit on your own replies only', async () => {
    localStorage.setItem('canon-name', 'Jo');
    const box = await mountThread('n1');
    expect(buttons(box, 'Edit')).toHaveLength(1);
  });
  it('cancels on Escape and keeps the words', async () => {
    localStorage.setItem('canon-name', 'Jo');
    const box = await mountThread('n1');
    await click(buttons(box, 'Edit')[0]); // the reply
    const area = box.querySelector<HTMLTextAreaElement>('textarea.msg-field')!;
    await type(area, 'Changed');
    await key(area, 'Escape');
    expect(box.querySelector('textarea.msg-field')).toBeNull();
    expect(store.getState().notes[0].replies![0].body).toBe('First reply');
  });
  it('edits a reply', async () => {
    localStorage.setItem('canon-name', 'Jo');
    const box = await mountThread('n1');
    await click(buttons(box, 'Edit')[0]);
    await type(box.querySelector<HTMLTextAreaElement>('textarea.msg-field')!, 'Better reply');
    await key(box.querySelector('textarea.msg-field')!, 'Enter');
    await flush();
    expect(store.getState().notes[0].replies![0]).toMatchObject({ body: 'Better reply' });
    expect(store.getState().notes[0].replies![0].editedAt).toBeTypeOf('number');
  });
});

describe('the reply field', () => {
  it('is a textarea where Enter sends and Shift Enter adds a line', async () => {
    const box = await mountThread('n1');
    const area = box.querySelector<HTMLTextAreaElement>('.reply textarea')!;
    expect(area).toBeTruthy();
    await type(area, 'Thanks');
    const shift = new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true, cancelable: true });
    await fire(area, shift);
    expect(shift.defaultPrevented).toBe(false);
    expect(store.getState().notes[0].replies).toHaveLength(1);
    await key(area, 'Enter');
    await flush();
    expect(store.getState().notes[0].replies).toHaveLength(2);
  });
  it('does not send while an input method is composing', async () => {
    const box = await mountThread('n1');
    const area = box.querySelector<HTMLTextAreaElement>('.reply textarea')!;
    await type(area, 'こん');
    await key(area, 'Enter', { isComposing: true });
    await flush();
    expect(store.getState().notes[0].replies).toHaveLength(1);
  });
});

describe('the pin key', () => {
  it('is C everywhere it is named', async () => {
    const { readFileSync } = await import('node:fs');
    for (const f of ['canvas', 'map', 'ui', 'prototype', 'comments']) {
      const src = readFileSync(`src/app/${f}.ts`, 'utf8');
      expect(src).not.toMatch(/Pin a note \(N\)|Press N|Press <kbd>N<\/kbd>|e\.key === 'n' \|\| e\.key === 'c'|e\.key === 'c' \|\| e\.key === 'n'/);
    }
  });
});

describe('stepOpen', () => {
  const ns = [note('n1'), note('n2', { resolved: true }), note('n3')] as any[];
  it('skips resolved notes and wraps both ways', () => {
    expect(stepOpen(ns, null)!.id).toBe('n1');
    expect(stepOpen(ns, 'n1')!.id).toBe('n3');
    expect(stepOpen(ns, 'n3')!.id).toBe('n1');
    expect(stepOpen(ns, 'n1', true)!.id).toBe('n3');
    expect(stepOpen(ns, null, true)!.id).toBe('n3');
    expect(stepOpen([note('n2', { resolved: true })] as any[], null)).toBeNull();
  });
});

describe('N and Shift N in the prototype view', () => {
  beforeEach(async () => {
    db.lists.notes = [note('n1'), note('n2', { py: 60 }), note('n3', { resolved: true }), note('n4', { py: 90 })];
    await store.load();
    resetLive();
  });
  const open = () => mount(PrototypeView as any, { address: { name: 'full' as const, frame: 'v1', board: null, width: null, path: null } });
  const shown = (box: HTMLElement) => box.querySelector('.thread .msg-meta')?.parentElement?.querySelector('p')?.textContent;

  it('steps through open notes, opens the thread, scrolls to the pin and wraps', async () => {
    const scroll = vi.fn();
    (Element.prototype as any).scrollIntoView = scroll;
    const box = await open();
    await key(window, 'n');
    expect(shown(box)).toBe('Said n1');
    await key(window, 'n');
    expect(shown(box)).toBe('Said n2');
    await key(window, 'n');
    expect(shown(box)).toBe('Said n4');
    await key(window, 'n');
    expect(shown(box)).toBe('Said n1');
    await key(window, 'N', { shiftKey: true });
    expect(shown(box)).toBe('Said n4');
    await act(async () => { await new Promise((r) => requestAnimationFrame(() => r(null))); });
    expect(scroll).toHaveBeenCalled();
    delete (Element.prototype as any).scrollIntoView;
  });
  it('does nothing while typing in a field', async () => {
    const box = await open();
    await key(window, 'n');
    const area = box.querySelector<HTMLTextAreaElement>('.reply textarea')!;
    await key(area, 'n');
    expect(shown(box)).toBe('Said n1');
  });
});

describe('one primary and sensible focus', () => {
  it('never shows two solid primaries, even while editing', async () => {
    localStorage.setItem('canon-name', 'Jo');
    const box = await mountThread('n1');
    expect(box.querySelectorAll('.btn.primary')).toHaveLength(1);
    await choose(box, 'Edit');
    expect(box.querySelector('textarea.msg-field')).toBeTruthy();
    expect(box.querySelectorAll('.btn.primary')).toHaveLength(1);
  });
  it('edits your own note from More and returns focus to the More button after save and after cancel', async () => {
    localStorage.setItem('canon-name', 'Jo');
    const box = await mountThread('n1');
    await choose(box, 'Edit');
    const area = box.querySelector<HTMLTextAreaElement>('textarea.msg-field')!;
    await type(area, 'Reworded');
    await key(area, 'Enter');
    await flush();
    expect(document.activeElement).toBe(more(box));
    await choose(box, 'Edit');
    await key(box.querySelector('textarea.msg-field')!, 'Escape');
    expect(document.activeElement).toBe(more(box));
  });
  it('returns focus to a reply\'s Edit button after save', async () => {
    localStorage.setItem('canon-name', 'Jo');
    const box = await mountThread('n1');
    await click(buttons(box, 'Edit')[0]);
    await key(box.querySelector('textarea.msg-field')!, 'Escape');
    expect(document.activeElement).toBe(buttons(box, 'Edit')[0]);
  });
  it('moves focus to Undo after Delete, and to the pin after Undo', async () => {
    const Both = () => {
      const s = useStore();
      const n = s.notes.find((x) => x.id === 'n1');
      return h('div', null,
        n ? h(Thread, { note: n, sx: 0, sy: 0, onClose: () => {} }) : null,
        n ? h('button', { class: 'pin', 'data-note': 'n1' }, 'pin') : null,
        s.toast ? h('div', { class: 'toast' }, s.toastAction && h('button', { class: 'toast-act', onClick: () => { const r = s.toastAction!.run; store.dismissToast(); r(); } }, 'Undo')) : null);
    };
    const raf = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    const box = await mount(Both as any, {});
    await choose(box, 'Delete');
    await vi.waitFor(async () => { await raf(); expect(document.activeElement?.classList.contains('toast-act')).toBe(true); }, { timeout: 2000 });
    await click(document.activeElement!);
    await vi.waitFor(async () => { await raf(); expect(document.activeElement?.getAttribute('data-note')).toBe('n1'); }, { timeout: 2000 });
  });
});

describe('N on the board', () => {
  it('opens the next open note on the board and skips resolved ones', async () => {
    const { BoardView } = await import('../../src/app/canvas');
    db.lists.boards = [{ id: 'b1', projectId: 'p1', name: 'Board', createdAt: 1, updatedAt: 1, arrangement: 'free' }];
    db.lists.placements = [{ id: 'pl1', boardId: 'b1', frameId: 'v1', x: 0, y: 0 }];
    db.lists.notes = [note('n1', { boardId: 'b1' }), note('n2', { boardId: 'b1', resolved: true, py: 60 }), note('n3', { boardId: 'b1', py: 90 })];
    await store.load();
    const box = await mount(BoardView as any, { id: 'b1', show: null, note: null, query: '', sort: 'updated', askUrl: async () => null });
    const said = () => box.querySelector('.thread .msg-main p')?.textContent;
    await key(window, 'n');
    expect(said()).toBe('Said n1');
    await key(window, 'n');
    expect(said()).toBe('Said n3');
    await key(window, 'N', { shiftKey: true });
    expect(said()).toBe('Said n1');
  });
});
