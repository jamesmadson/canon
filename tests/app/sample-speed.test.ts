import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The sample project used to write each record in its own transaction and
 * redraw the screen after every one: about 67 transactions and as many
 * redraws, with the Home screen drawing live previews of each prototype as it
 * arrived. Pressing Try the sample project took over a second on a throttled
 * phone. These tests keep it to one transaction and one redraw.
 */
const db = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, inBatch: false, batches: 0, outside: [] as string[] }));
const tableOf = (n: string) => (db.tables[n] ??= []);
const note = (what: string) => { if (!db.inBatch) db.outside.push(what); };
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (n: string) => structuredClone(tableOf(n)),
  put: async (n: string, v: any) => {
    note(`put ${n}`);
    const t = tableOf(n);
    const i = t.findIndex((x) => x.id === v.id);
    if (i >= 0) t[i] = structuredClone(v); else t.push(structuredClone(v));
  },
  putMany: async (n: string, vs: any[]) => { note(`putMany ${n}`); tableOf(n).push(...structuredClone(vs)); },
  remove: async (n: string) => { note(`remove ${n}`); },
  replaceFiles: async (frameId: string, files: any[]) => {
    note('replaceFiles');
    db.tables.files = [...tableOf('files').filter((f) => f.frameId !== frameId), ...files.map((f) => ({ ...f, frameId }))];
  },
  batch: async (fill: () => Promise<unknown>) => {
    db.batches++;
    db.inBatch = true;
    try { return await fill(); } finally { db.inBatch = false; }
  },
}));

import * as store from '../../src/app/store';

beforeEach(() => { db.tables = {}; db.batches = 0; db.outside = []; });

describe('making the sample project', () => {
  // Mutation: call fillSample directly in createSampleProject, without together().
  it('writes everything in one batch', async () => {
    await store.createSampleProject();
    expect(db.batches).toBe(1);
    expect(db.outside).toEqual([]);
    expect(tableOf('frames').length).toBe(8);
  });

  // Mutation: let set() tell listeners while a batch is filling.
  it('redraws the screen once', async () => {
    let redraws = 0;
    const stop = store.subscribe(() => { redraws++; });
    let project;
    try {
      ({ project } = await store.createSampleProject());
    } finally {
      stop();
    }
    expect(redraws).toBe(1);
    expect(store.prototypesOf(project.id)).toHaveLength(8);
  });
});
