// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'preact/test-utils';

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
import { openWhatIsAdded } from '../../src/app/shared';
import { PagePins, notePoint } from '../../src/app/comments';
import type { Note } from '../../src/app/db';
import { clear, mount } from './helpers/dom';

beforeEach(async () => {
  db.tables = { projects: [{ id: 'web', name: 'Web app', createdAt: 1, updatedAt: 1 }], boards: [], placements: [], notes: [], frames: [] };
  await store.load();
  clear();
});

describe('adding from the Add button', () => {
  it('opens the prototype it added', async () => {
    const open = vi.fn();
    const added = await openWhatIsAdded(() => store.addUrl('web', 'https://example.com/pricing'), open);
    expect(added).toHaveLength(1);
    expect(open).toHaveBeenCalledWith(added[0]);
  });

  it('stays in the list when several were added at once', async () => {
    const open = vi.fn();
    await openWhatIsAdded(async () => { await store.addUrl('web', 'https://example.com/a'); await store.addUrl('web', 'https://example.com/b'); }, open);
    expect(open).not.toHaveBeenCalled();
  });

  it('does nothing when the person cancels', async () => {
    const open = vi.fn();
    expect(await openWhatIsAdded(async () => 0, open)).toEqual([]);
    expect(open).not.toHaveBeenCalled();
  });
});

describe('pins on a page', () => {
  const note = (id: string, extra: Partial<Note> = {}): Note =>
    ({ id, boardId: '', frameId: 'f', page: 'index.html', kind: 'comment', author: 'James Madson', said: 'Move this', fx: 0.1, py: 20, createdAt: 1, ...extra });

  it('puts an anchored note on its element, and an old note where it was left', async () => {
    const holder = document.createElement('div');
    const iframe = document.createElement('iframe');
    holder.appendChild(iframe);
    document.body.appendChild(holder);
    const doc = iframe.contentDocument!;
    doc.body.innerHTML = '<button id="go">Go</button>';
    doc.getElementById('go')!.getBoundingClientRect = () => ({ left: 300, top: 200, width: 100, height: 40 }) as DOMRect;

    const anchored = note('a', { anchor: { selector: '#go', ox: 0.5, oy: 0.5 } });
    const lost = note('b', { anchor: { selector: '#gone', ox: 0, oy: 0 } });
    const old = note('c');
    const { render, h } = await import('preact');
    await act(() => { render(h(PagePins, { notes: [anchored, lost, old], w: 1000, h: 800, active: null, onOpen: () => {} }), holder); });
    await act(async () => {});

    expect(notePoint(anchored, 1000, 800)).toEqual({ x: 350, y: 220 });
    expect(notePoint(old, 1000, 800)).toEqual({ x: 100, y: 20 });
    const pins = holder.querySelectorAll('button.pin');
    expect(pins).toHaveLength(3);
    expect((pins[0] as HTMLElement).style.left).toBe('350px');
    expect(pins[1].classList.contains('lost')).toBe(true);
    expect(pins[1].getAttribute('aria-label')).toContain('element not found');
    expect((pins[1] as HTMLElement).style.left).toBe('100px');
  });
});
