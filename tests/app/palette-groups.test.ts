// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'preact/test-utils';
import type { Note } from '../../src/app/db';
import { cardsOf } from '../../src/app/lib/home';
import { paletteGroups, waitingNotes } from '../../src/app/lib/palette';
import { SearchHost } from '../../src/app/palette';
import { clear, click, frame, key, mount, project, type } from './helpers/dom';

afterEach(clear);

const frames = [
  frame({ id: 'r1', name: 'Today ring', projectId: 'p1', stackId: 'r', createdAt: 1, updatedAt: 1 }),
  frame({ id: 'r2', name: 'Today ring', projectId: 'p1', stackId: 'r', createdAt: 2, updatedAt: 9, current: true }),
  frame({ id: 's', name: 'Streak', projectId: 'p1', updatedAt: 5 }),
  frame({ id: 'c', name: 'Checkout', projectId: 'p2', updatedAt: 7 }),
  frame({ id: 'z', name: 'Old idea', projectId: 'p2', updatedAt: 8, archived: true }),
];
const projects = [project('p1', 'Fernwell', 3), project('p2', 'Payments', 2)];
const note = (id: string, frameId: string, extra: Partial<Note> = {}): Note => ({ id, boardId: 'b', frameId, said: `Note ${id}`, createdAt: 1, ...extra });
const notes = [
  note('n1', 's', { createdAt: 5 }),
  note('n2', 'r2', { createdAt: 9 }),
  note('n3', 'c', { resolved: true }),
  note('n4', 'c', { replies: [{ id: 'x', author: 'A', body: 'Done', createdAt: 2 }] }),
  note('n5', 'z'),
];
const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? '';
const input = (query: string) => ({ query, cards: cardsOf(frames), projects, notes, frames, projectName, dark: false, cap: 12 });

describe('the palette before anything is typed', () => {
  it('offers notes waiting on a reply, recent prototypes, projects and actions, in that order', () => {
    expect(paletteGroups(input('')).map((g) => g.name)).toEqual(['Needs attention', 'Recent prototypes', 'Projects', 'Actions']);
  });

  it('counts a note as waiting only when it is open, has no reply, and its prototype is not archived, newest first', () => {
    expect(waitingNotes(notes, frames).map((x) => x.note.id)).toEqual(['n2', 'n1']);
  });

  it('lists recent prototypes once per stack, newest first, without archived ones', () => {
    const recent = paletteGroups(input('')).find((g) => g.name === 'Recent prototypes')!;
    expect(recent.rows.map((r) => (r.kind === 'proto' ? r.card.name : ''))).toEqual(['Today ring', 'Checkout', 'Streak']);
  });

  it('leaves out Needs attention when nothing is waiting', () => {
    expect(paletteGroups({ ...input(''), notes: [] }).map((g) => g.name)).toEqual(['Recent prototypes', 'Projects', 'Actions']);
  });

  it('says where Switch theme goes', () => {
    const act = (dark: boolean) => paletteGroups({ ...input(''), dark }).find((g) => g.name === 'Actions')!.rows.find((r) => r.kind === 'action' && r.action.id === 'theme');
    expect(act(false)).toMatchObject({ action: { meta: 'To dark' } });
    expect(act(true)).toMatchObject({ action: { meta: 'To light' } });
  });
});

describe('the palette while typing', () => {
  it('searches prototypes first, then projects and actions whose words start with what was typed', () => {
    expect(paletteGroups(input('pay')).map((g) => [g.name, g.rows.length])).toEqual([['Prototypes', 1], ['Projects', 1]]);
    expect(paletteGroups(input('theme')).map((g) => g.name)).toEqual(['Actions']);
    expect(paletteGroups(input('qqq'))).toEqual([]);
  });
});

describe('the palette on screen', () => {
  const host = () => mount(SearchHost, { cards: cardsOf(frames), projects, notes, frames, projectName, onPick: () => {} });

  it('shows the groups with their names, and the hints at the foot', async () => {
    await host();
    await key(window, 'k', { metaKey: true });
    expect(Array.from(document.querySelectorAll('[role="listbox"] [role="group"]')).map((g) => g.getAttribute('aria-label'))).toEqual(['Needs attention', 'Recent prototypes', 'Projects', 'Actions']);
    expect(document.querySelector('.sw-foot')!.textContent).toBe('Open EnterMove ↑↓Close Esc');
    expect(document.querySelector('[role="option"][aria-selected="true"]')!.textContent).toContain('Note n2');
  });

  it('opens a waiting note on its own version of the prototype', async () => {
    await host();
    await key(window, 'k', { ctrlKey: true });
    await key(document.querySelector('input')!, 'Enter');
    expect(location.hash).toBe('#/f/r2/full');
    expect(document.querySelector('.switcher')).toBeNull();
  });

  it('opens a project from its row', async () => {
    await host();
    await key(window, 'k', { metaKey: true });
    const field = document.querySelector<HTMLInputElement>('input')!;
    await type(field, 'payments');
    await click(Array.from(document.querySelectorAll('[role="option"]')).find((o) => o.textContent!.startsWith('Payments'))!);
    expect(location.hash).toBe('#/p/p2');
  });

  it('opens from inside a prototype shown in a frame, where the keys go to the frame', async () => {
    const box = await host();
    const iframe = document.createElement('iframe');
    box.appendChild(iframe);
    await act(() => { iframe.dispatchEvent(new Event('load')); });
    const inside = iframe.contentWindow! as unknown as typeof globalThis;
    const press = new inside.KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true, cancelable: true });
    await act(() => { inside.document.body.dispatchEvent(press); });
    expect(press.defaultPrevented).toBe(true);
    expect(document.querySelector('.switcher')).toBeTruthy();
  });
});

describe('the palette over the prototype view', () => {
  it('sits above the prototype view, so Command K shows there too', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync('src/app/app.css', 'utf8');
    const z = (sel: string) => Number(new RegExp(`${sel.replace('.', '\\.')} \\{[^}]*z-index: (\\d+)`).exec(css)![1]);
    expect(z('.pal-scrim')).toBeGreaterThan(z('.focus'));
  });
});
