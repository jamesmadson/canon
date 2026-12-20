import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseAddress, buildAddress } from '../../src/app/lib/address';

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
  putMany: async (n: string, vs: any[]) => { for (const v of vs) { const t = tableOf(n); const i = t.findIndex((x) => x.id === v.id); if (i >= 0) t[i] = structuredClone(v); else t.push(structuredClone(v)); } },
  remove: async () => {},
  replaceFiles: async (frameId: string, files: any[]) => { db.tables.files = [...tableOf('files').filter((f) => f.frameId !== frameId), ...files.map((f) => ({ ...f, frameId }))]; },
}));

import * as store from '../../src/app/store';
import { tryDestination } from '../../src/app/lib/tryout';
import { SAMPLES, SAMPLE_ONBOARDING } from '../../src/app/samples';

beforeEach(() => { db.tables = {}; });

describe('the sample shows the loop', () => {
  // Mutation: put the note on the current ring, or drop its anchor.
  it('holds Maya\'s anchored note on version 2, shown on the current ring as carried', async () => {
    const { ring, note } = await store.createSampleProject();
    const s = store.getState();
    const stack = store.stackOf(ring.id);
    expect(stack.map((f) => f.name)).toEqual(['Today ring v1', 'Today ring v2', 'Today ring']);
    const v2 = stack[1];
    expect(note).toMatchObject({ author: 'Maya', frameId: v2.id, page: v2.entry, said: "Make the number bigger. It's the first thing people look for." });
    expect(note.anchor).toEqual({ selector: '#ring-total', ox: 0.5, oy: 0.5 });
    const shown = store.notesOf(ring.id).find((n) => n.id === note.id);
    expect(shown?.carriedFrom).toBe(v2.id);
    expect(s.frames.find((f) => f.current && f.name === 'Today ring')?.id).toBe(ring.id);
  });

  // Mutation: rename the id in one version only.
  it('finds the anchor element in every version', async () => {
    const { ring, note } = await store.createSampleProject();
    for (const f of store.stackOf(ring.id)) {
      const file = db.tables.files.find((x) => x.frameId === f.id && x.path === 'index.html');
      expect(await file.blob.text(), f.name).toContain(`id="${note.anchor!.selector.slice(1)}"`);
    }
  });

  // Mutation: author a sample note "You" or with the person's own name.
  it('authors every note and reply as Maya or Sam', async () => {
    const { project } = await store.createSampleProject();
    const { frames, notes: all } = store.getState();
    const mine = new Set(frames.filter((f) => f.projectId === project.id).map((f) => f.id));
    const notes = all.filter((n) => n.frameId && mine.has(n.frameId));
    expect(notes).toHaveLength(3);
    expect(notes.map((n) => n.author).sort()).toEqual(['Maya', 'Maya', 'Sam']);
    expect(notes.flatMap((n) => n.replies ?? []).map((r) => r.author)).toEqual(['Sam']);
    expect(notes.find((n) => n.said.startsWith('Held and booked'))?.author).toBe('Sam');
    expect(notes.find((n) => n.said.startsWith('Should the ring'))?.author).toBe('Maya');
  });

  // Mutation: copy the ring into the onboarding screen again.
  it('has a real onboarding screen that is not the ring', () => {
    expect(SAMPLE_ONBOARDING.name).toBe('Onboarding, short');
    expect([SAMPLE_ONBOARDING.w, SAMPLE_ONBOARDING.h]).toEqual([390, 844]);
    expect(SAMPLE_ONBOARDING.html).toContain('<h1>Welcome to Fernwell</h1>');
    expect(SAMPLE_ONBOARDING.html).not.toContain('ring-total');
    expect(SAMPLES[0].html).toContain('id="ring-total"');
  });

  // Mutation: lose the note from the address round trip.
  it('opens the thread from the address', async () => {
    const { project, board, ring, note } = await store.createSampleProject();
    const hash = tryDestination(project.id, board.id, { target: null }, ring.id, note.id);
    expect(hash).toBe(`#/f/${ring.id}/full?note=${note.id}`);
    const a = parseAddress(hash);
    expect(a).toMatchObject({ name: 'full', frame: ring.id, note: note.id });
    expect(buildAddress(a)).toBe(hash);
    expect(parseAddress('#/f/x/full')).not.toHaveProperty('note');
  });

  // Mutation: let the first reset on mount clear the linked thread.
  it('keeps the linked thread through the reset on mount', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('src/app/prototype.ts', 'utf8');
    expect(src).toContain("useRef(address?.note ?? null)");
    expect(src).toContain('setOpenThread(linkedNote.current); linkedNote.current = null;');
  });
});
