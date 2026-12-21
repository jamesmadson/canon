// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'preact/test-utils';

const db = vi.hoisted(() => ({ tables: {} as Record<string, any[]> }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (n: string) => structuredClone(db.tables[n] ?? []),
  put: async () => {},
}));
const view = { agents: [] as any[], connected: new Set<string>(), connecting: new Set<string>(), blocked: false };
const listeners = new Set<() => void>();
vi.mock('../../src/app/bridge/client', async (orig) => ({
  ...(await orig<typeof import('../../src/app/bridge/client')>()),
  bridgeView: () => view,
  subscribeBridge: (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn); },
}));

import * as store from '../../src/app/store';
import { Sidebar } from '../../src/app/sidebar';
import { clear, click, frame, mount, nameOf, project } from './helpers/dom';

const set = (v: Partial<typeof view>) => act(() => { Object.assign(view, v); listeners.forEach((f) => f()); });
afterEach(() => { clear(); set({ agents: [], connected: new Set() }); });

async function rail() {
  db.tables = { projects: [project('p1', 'Pricing', 1)], boards: [], placements: [], notes: [], agents: [], frames: [frame({ id: 'a', name: 'Annual toggle', projectId: 'p1', kind: 'url', url: 'https://x.test/a', createdAt: 1, tags: ['pricing'] })] };
  await store.load();
  return mount(Sidebar, { route: { name: 'home' } as any, activeProject: null });
}
// The theme dot is the mark in the Canon row, not a row of its own.
const labels = (box: HTMLElement) => [...box.querySelectorAll('aside.rail button:not(.workspace button), aside.rail a')].map((el) => {
  const own = el.cloneNode(true) as HTMLElement;
  own.querySelectorAll('em, kbd').forEach((n) => n.remove());
  return nameOf(el).startsWith('Search') ? 'Search' : (own.textContent ?? '').trim() || nameOf(el);
});

describe('the sidebar', () => {
  it('lists Canon, Search, Home, Projects and its list, Connect an agent and Settings, and nothing else', async () => {
    const box = await rail();
    expect(labels(box)).toEqual(['Canon', 'Search', 'Home', 'New project', 'Pricing', 'Connect an agent', 'Settings']);
  });

  it('has no Starred, Archive, Install, Back up, Restore, Send feedback, Help test Canon or Tags', async () => {
    const box = await rail();
    for (const word of ['Starred', 'Archive', 'Install', 'Back up', 'Restore', 'Send feedback', 'Help test Canon', 'Tags', 'Try the sample project']) expect(box.textContent).not.toContain(word);
  });

  it('drops Connect an agent once an agent is paired, and brings it back when the last one is removed', async () => {
    const box = await rail();
    expect(labels(box)).toContain('Connect an agent');
    await set({ agents: [{ id: 'a1', name: 'Claude Code' }], connected: new Set(['a1']) });
    expect(labels(box)).not.toContain('Connect an agent');
    expect(box.querySelector('aside.rail .agents')).toBeNull();
    await set({ agents: [], connected: new Set() });
    expect(labels(box)).toContain('Connect an agent');
  });
});

describe('Settings from the sidebar', () => {
  it('closes Settings and opens Send feedback, returning focus to the Settings button when it closes', async () => {
    const box = await rail();
    const btn = box.querySelector<HTMLElement>('.settings-btn')!;
    await click(btn);
    expect(nameOf(box.querySelector('[role="dialog"]')!)).toBe('Settings');
    await click([...box.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent === 'Send feedback')!);
    const dialogs = box.querySelectorAll('[role="dialog"]');
    expect(dialogs).toHaveLength(1);
    expect(nameOf(dialogs[0])).toBe('Send feedback');
    await click([...dialogs[0].querySelectorAll('button')].find((b) => b.textContent === 'Cancel')!);
    expect(box.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(btn);
  });

  it('shows the archive link and your library, and the link closes the dialog', async () => {
    const box = await rail();
    await click(box.querySelector('.settings-btn')!);
    const d = box.querySelector('[role="dialog"]')!;
    expect(d.textContent).toContain('Only in this browser');
    await click(d.querySelector<HTMLAnchorElement>('a[href="#/archive"]')!);
    expect(box.querySelector('[role="dialog"]')).toBeNull();
  });
});
