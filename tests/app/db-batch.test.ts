import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Just enough IndexedDB to count transactions and see what each one wrote. */
type Range = { lower: string; upper: string };
const fake = vi.hoisted(() => ({ stores: {} as Record<string, Map<string, unknown>>, transactions: [] as { names: string[]; ops: string[] }[] }));
const keyOf = (store: string, v: any) => (store === 'files' ? v.key : v.id);
class FakeTx {
  oncomplete: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  error = null;
  record: { names: string[]; ops: string[] };
  constructor(names: string | string[]) {
    this.record = { names: ([] as string[]).concat(names), ops: [] };
    fake.transactions.push(this.record);
    setTimeout(() => this.oncomplete?.(), 0);
  }
  objectStore(name: string) {
    const map = (fake.stores[name] ??= new Map());
    return {
      put: (v: unknown) => { this.record.ops.push(`put ${name}`); map.set(keyOf(name, v), structuredClone(v)); },
      delete: (k: string | Range) => {
        this.record.ops.push(`delete ${name}`);
        if (typeof k === 'string') map.delete(k);
        else for (const key of [...map.keys()]) if (key >= k.lower && key <= k.upper) map.delete(key);
      },
    };
  }
}
vi.stubGlobal('IDBKeyRange', { bound: (lower: string, upper: string) => ({ lower, upper }) });
vi.stubGlobal('indexedDB', {
  open: () => {
    const req: any = {};
    setTimeout(() => {
      req.result = { transaction: (names: string | string[]) => new FakeTx(names), objectStoreNames: [] };
      req.onsuccess?.();
    }, 0);
    return req;
  },
});

import * as db from '../../src/app/db';

beforeEach(() => { fake.stores = {}; fake.transactions = []; });

describe('batch', () => {
  // Mutation: let put open its own transaction while a batch is filling.
  it('writes everything it holds in one transaction, in order', async () => {
    await db.batch(async () => {
      await db.put('projects', { id: 'p' });
      await db.replaceFiles('f1', [{ path: 'index.html', blob: new Blob(['x']), type: 'text/html' }]);
      await db.put('frames', { id: 'f1' });
      await db.putMany('notes', [{ id: 'n1' }, { id: 'n2' }]);
      await db.remove('notes', 'n2');
    });
    expect(fake.transactions).toHaveLength(1);
    expect(fake.transactions[0].names.sort()).toEqual(['files', 'frames', 'notes', 'projects']);
    expect(fake.transactions[0].ops).toEqual(['put projects', 'delete files', 'put files', 'put frames', 'put notes', 'put notes', 'delete notes']);
    expect([...fake.stores.notes.keys()]).toEqual(['n1']);
    expect([...fake.stores.files.keys()]).toEqual(['f1/index.html']);
  });

  // Mutation: queue replaceFiles' puts without clearing the frame's old files first.
  it('clears only that prototype\'s old files when it replaces them', async () => {
    fake.stores.files = new Map<string, unknown>([['f1/old.html', {}], ['f10/keep.html', {}], ['f2/keep.html', {}]]);
    await db.batch(() => db.replaceFiles('f1', [{ path: 'new.html', blob: new Blob(['x']), type: 'text/html' }]));
    expect([...fake.stores.files.keys()].sort()).toEqual(['f1/new.html', 'f10/keep.html', 'f2/keep.html']);
  });

  // Mutation: commit what was queued even when the fill throws.
  it('writes nothing when the fill fails', async () => {
    await expect(db.batch(async () => {
      await db.put('projects', { id: 'p' });
      throw new Error('stop');
    })).rejects.toThrow('stop');
    expect(fake.transactions).toHaveLength(0);
    await db.put('projects', { id: 'q' });
    expect(fake.transactions).toHaveLength(1);
  });
});
