import { beforeEach, describe, expect, it, vi } from 'vitest';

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
  replaceFiles: async (frameId: string, files: any[]) => { db.tables.files = [...tableOf('files').filter((f) => f.frameId !== frameId), ...files.map((f) => ({ ...f, frameId }))]; },
}));

import * as store from '../../src/app/store';
import { FLOWS_FILE, childFlows, journeys, parseFlows } from '../../src/app/lib/flows';
import { SAMPLE_SITE } from '../../src/app/samples';

beforeEach(async () => { db.tables = {}; await store.load(); });

describe('the Fernwell site demos flow maps', () => {
  it('carries a flow file with two journeys and one sub-flow of three screens, on its own pages', async () => {
    await store.createSampleProject();
    const site = store.getState().frames.find((f) => f.name === SAMPLE_SITE.name)!;
    expect(site.flows).toBe(true);
    const file = tableOf('files').find((f) => f.frameId === site.id && f.path === FLOWS_FILE)!;
    const r = parseFlows(await file.blob.text(), site.pages!);
    if (!r.ok) throw new Error(r.error);
    expect(journeys(r.file)).toHaveLength(2);
    const subs = r.file.flows.flatMap((f) => childFlows(r.file, f.id));
    expect(subs).toHaveLength(1);
    expect(r.file.flows.find((f) => f.id === subs[0])!.steps).toHaveLength(3);
    for (const f of r.file.flows) for (const s of f.steps) {
      expect(s.caption ?? (s.flow ? 'sub-flow' : ''), `${f.id}/${s.id} has a caption`).not.toBe('');
      expect(`${s.title} ${s.caption ?? ''} ${f.summary ?? ''}`).not.toMatch(/[\u2013\u2014]/);
    }
  });

  it('leaves the other samples without one', async () => {
    await store.createSampleProject();
    expect(store.getState().frames.filter((f) => f.flows).map((f) => f.name)).toEqual([SAMPLE_SITE.name]);
  });
});
