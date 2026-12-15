// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'preact';

// The real store over an in-memory database.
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
import { addGroups } from '../../src/app/shared';
import { sameNameMatch, sameNameQuestion, setSameNameAsker, type SameNameChoice, type SameNameQuestion } from '../../src/app/lib/samename';
import { SameNameDialog } from '../../src/app/samename';
import { versionOf } from '../../src/app/lib/versions';
import type { Frame } from '../../src/app/db';
import { clear, click, key, mount } from './helpers/dom';

const frame = (id: string, projectId: string, name: string, extra: Partial<Frame> = {}): Frame => ({
  id, projectId, name, kind: 'files', entry: 'index.html', x: 0, y: 0, w: 1280, h: 800, rev: 0, createdAt: 1000, updatedAt: 1000, ...extra,
});

describe('which prototype a name matches', () => {
  const frames = [
    frame('c1', 'web', 'Checkout', { stackId: 'c1', createdAt: 1 }),
    frame('c2', 'web', 'Checkout', { stackId: 'c1', createdAt: 2, current: true, updatedAt: 50 }),
    frame('c3', 'web', 'Checkout', { stackId: 'c1', createdAt: 3, updatedAt: 40 }),
    frame('o1', 'other', 'Checkout', { updatedAt: 999 }),
    frame('a1', 'web', 'Settings', { archived: true }),
  ];
  it('ignores case and spaces at the ends', () => {
    expect(sameNameMatch(frames, 'web', '  cHeCkOuT ')?.frame.id).toBe('c2');
  });
  it('gives the next version number', () => {
    expect(sameNameMatch(frames, 'web', 'checkout')?.next).toBe(4);
  });
  it('never matches an archived prototype', () => {
    expect(sameNameMatch(frames, 'web', 'settings')).toBeNull();
  });
  it('never matches another project', () => {
    expect(sameNameMatch(frames, 'web', 'checkout')?.frame.projectId).toBe('web');
    expect(sameNameMatch(frames, 'nowhere', 'checkout')).toBeNull();
  });
  it('does not match a different name or an empty one', () => {
    expect(sameNameMatch(frames, 'web', 'checkout v2')).toBeNull();
    expect(sameNameMatch(frames, 'web', ' ')).toBeNull();
  });
  it('picks the one changed most recently when several match, and names its board', () => {
    const more = [...frames, frame('d1', 'web', 'checkout', { updatedAt: 5000 }), frame('e1', 'web', 'CHECKOUT', { updatedAt: 30 })];
    const m = sameNameMatch(more, 'web', 'Checkout')!;
    expect(m.frame.id).toBe('d1');
    expect(m.several).toBe(true);
    expect(m.next).toBe(2);
    const q = sameNameQuestion(m, [{ id: 'web', name: 'Web app', createdAt: 0, updatedAt: 0 }],
      [{ id: 'b1', projectId: 'web', name: 'Flows', createdAt: 0, updatedAt: 0, arrangement: 'free' } as any],
      [{ id: 'pl', boardId: 'b1', frameId: 'd1', x: 0, y: 0 }]);
    expect(q.where).toBe('on Flows in Web app');
  });
  it('says only the project when one matches', () => {
    const m = sameNameMatch(frames, 'web', 'Checkout')!;
    expect(sameNameQuestion(m, [{ id: 'web', name: 'Web app', createdAt: 0, updatedAt: 0 }], [], [])).toEqual({ name: 'Checkout', where: 'in Web app', next: 4, several: false });
  });
});

/* ── The decision flow, through the real store ─────────────────────────── */
const page = (title: string) => `<title>${title}</title><h1>${title}</h1>`;
// jsdom's Blob cannot read itself back, so the page is a stand-in that can.
const group = (fileName: string, html: string) => ({ name: fileName, files: [{ path: 'index.html', blob: { text: async () => html } as unknown as Blob }] });

let asked: SameNameQuestion[] = [];
const answerWith = (...choices: SameNameChoice[]) => {
  asked = [];
  setSameNameAsker(async (q) => { asked.push(q); return choices.shift() ?? 'cancel'; });
};

async function seed() {
  db.tables = {
    projects: [{ id: 'web', name: 'Web app', createdAt: 1, updatedAt: 1 }, { id: 'ios', name: 'iOS', createdAt: 1, updatedAt: 1 }],
    boards: [], placements: [], notes: [],
    frames: [
      frame('c1', 'web', 'Checkout', { stackId: 'c1', createdAt: 1, note: 'Keep me', starred: true }),
      frame('c2', 'web', 'Checkout', { stackId: 'c1', createdAt: 2, note: 'Keep me', starred: true }),
      frame('c3', 'web', 'Checkout', { stackId: 'c1', createdAt: 3, current: true, note: 'Keep me', starred: true }),
      frame('s1', 'web', 'Settings', { createdAt: 4 }),
    ],
  };
  await store.load();
}

const inWeb = () => store.getState().frames.filter((f) => f.projectId === 'web');

describe('dropping a prototype whose name is taken', () => {
  beforeEach(seed);
  afterEach(() => setSameNameAsker(null));

  it('asks with the real names and the next version number', async () => {
    answerWith('cancel');
    await addGroups('web', [group('checkout', page('Checkout'))]);
    expect(asked).toEqual([{ name: 'Checkout', where: 'in Web app', next: 4, several: false }]);
  });

  it('adds it as version 4 and keeps every older version', async () => {
    answerWith('version');
    expect(await addGroups('web', [group('checkout', page('checkout'))])).toBe(1);
    const stack = store.stackOf('c1');
    expect(stack.map((f) => f.id).slice(0, 3)).toEqual(['c1', 'c2', 'c3']);
    expect(stack).toHaveLength(4);
    const added = stack[3];
    expect(versionOf(stack, added.id)).toBe(4);
    expect(added.current).toBe(true);
    expect(stack.filter((f) => f.current)).toHaveLength(1);
    // It takes the prototype's name and meta, as a version added by hand does.
    expect(added).toMatchObject({ name: 'Checkout', note: 'Keep me', starred: true });
    expect(store.getState().toast).toBe('Added as version 4 of Checkout.');
  });

  it('keeps both as separate prototypes', async () => {
    answerWith('both');
    expect(await addGroups('web', [group('checkout', page('Checkout'))])).toBe(1);
    expect(store.stackOf('c1')).toHaveLength(3);
    const fresh = inWeb().find((f) => !['c1', 'c2', 'c3', 's1'].includes(f.id))!;
    expect(fresh.name).toBe('Checkout');
    expect(fresh.stackId).toBeUndefined();
  });

  it('files nothing when cancelled, even what came before it in the same drop', async () => {
    answerWith('cancel');
    const n = await addGroups('web', [group('new-thing', page('New thing')), group('checkout', page('Checkout'))]);
    expect(n).toBe(0);
    expect(inWeb()).toHaveLength(4);
  });

  it('asks once per matching name, in order, and files the rest as today', async () => {
    answerWith('both', 'version');
    const n = await addGroups('web', [
      group('settings', page('Settings')),
      group('fresh', page('Fresh')),
      group('checkout', page('Checkout')),
      group('checkout-copy', page('CHECKOUT')),
    ]);
    expect(asked.map((q) => q.name)).toEqual(['Settings', 'Checkout']);
    expect(n).toBe(4);
    expect(inWeb().filter((f) => f.name === 'Settings')).toHaveLength(2);
    expect(store.stackOf('s1')).toHaveLength(1);
    expect(inWeb().some((f) => f.name === 'Fresh')).toBe(true);
    // Both Checkout files took the one answer, as versions 4 and 5.
    expect(store.stackOf('c1')).toHaveLength(5);
  });

  it('never asks about a name in another project', async () => {
    answerWith('version');
    await addGroups('ios', [group('checkout', page('Checkout'))]);
    expect(asked).toEqual([]);
    expect(store.stackOf('c1')).toHaveLength(3);
  });

  it('never asks when the add is already a version', async () => {
    answerWith('version');
    await addGroups('web', [group('checkout', page('Checkout'))], { askSameName: false });
    expect(asked).toEqual([]);
  });
});

/* ── The dialog ────────────────────────────────────────────────────────── */
describe('the same name dialog', () => {
  afterEach(() => { document.body.querySelectorAll(':scope > div').forEach((b) => render(null, b)); clear(); });
  const q: SameNameQuestion = { name: 'Checkout', where: 'in Web app', next: 4, several: false };

  it('says what is taken and offers the version', async () => {
    const box = await mount(SameNameDialog, { q, onAnswer: () => {} });
    const d = box.querySelector('[role="dialog"]')!;
    expect(d.getAttribute('aria-modal')).toBe('true');
    expect(document.getElementById(d.getAttribute('aria-labelledby')!)?.textContent).toBe('Checkout already exists in Web app.');
    expect(d.textContent).toContain('Add this as version 4?');
    const buttons = Array.from(d.querySelectorAll('button')).map((b) => b.textContent);
    expect(buttons).toEqual(['Keep both', 'Add as version 4']);
  });

  it('puts focus on Add as version, so Enter adds it', async () => {
    const onAnswer = vi.fn();
    const box = await mount(SameNameDialog, { q, onAnswer });
    const primary = Array.from(box.querySelectorAll('button')).find((b) => b.textContent === 'Add as version 4')!;
    expect(document.activeElement).toBe(primary);
    expect(primary.type).toBe('submit');
    await click(primary);
    expect(onAnswer).toHaveBeenCalledWith('version');
  });

  it('keeps both, or cancels on Escape', async () => {
    const onAnswer = vi.fn();
    const box = await mount(SameNameDialog, { q, onAnswer });
    await click(Array.from(box.querySelectorAll('button')).find((b) => b.textContent === 'Keep both')!);
    expect(onAnswer).toHaveBeenLastCalledWith('both');
    await key(box.querySelector('[role="dialog"]')!, 'Escape');
    expect(onAnswer).toHaveBeenLastCalledWith('cancel');
  });
});
