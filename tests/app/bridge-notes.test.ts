import { describe, expect, it } from 'vitest';
import { runOp, type OpsDeps } from '../../src/app/bridge/ops';
import type { State } from '../../src/app/store';
import type { Frame, Note } from '../../src/app/db';

const frame = (id: string, createdAt: number, extra: Partial<Frame> = {}): Frame => ({
  id, projectId: 'P', name: 'Pricing page', kind: 'files', entry: 'index.html', stackId: 'v1', x: 0, y: 0, w: 1280, h: 800, rev: 0, createdAt, updatedAt: createdAt, ...extra,
});
const note = (id: string, frameId: string, extra: Partial<Note> = {}): Note => ({ id, boardId: 'B', frameId, said: id, createdAt: 1, ...extra });

function deps(notes: Note[]): OpsDeps {
  const state = {
    projects: [{ id: 'P', name: 'Acme', createdAt: 0, updatedAt: 0 }], boards: [], placements: [],
    frames: [frame('v1', 1000), frame('v2', 2000, { current: true })],
    notes, ready: true, toast: null, vault: { status: 'none' },
  } as unknown as State;
  return { state: () => state, route: () => ({ name: 'home' }), appBase: 'https://example.test/canon/app/', navigate: () => {} } as unknown as OpsDeps;
}

const anchor = { selector: '#plans .price', ox: 0.5, oy: 0.5 };

describe('the notes op', () => {
  it('reads the open notes on the current version, with carried ones marked', async () => {
    const r = await runOp('notes', { frame: 'Pricing page' }, deps([
      note('carried', 'v1', { said: 'Make this number bigger', author: 'Ana', anchor, createdAt: 1 }),
      note('own', 'v2', { said: 'Too much space here', fx: 0.25, py: 400, createdAt: 2, replies: [{ id: 'r', author: 'Ben', body: 'Agreed', createdAt: 3 }] }),
      note('done', 'v2', { resolved: true, createdAt: 3 }),
      note('old-loose', 'v1', { fx: 0.1, py: 10, createdAt: 4 }),
    ]));
    expect(r.ok).toBe(true);
    const res = (r as { result: any }).result;
    expect(res).toMatchObject({ frameId: 'v2', version: 2, versions: 2, resolved: 1, link: 'https://example.test/canon/app/#/f/v2/full' });
    expect(res.open).toEqual([
      { id: 'carried', said: 'Make this number bigger', by: 'Ana', on: '#plans .price', page: 'index.html', fromVersion: 1, left: new Date(1).toISOString() },
      { id: 'own', said: 'Too much space here', by: 'Someone', at: { across: '25%', down: '400px' }, replies: [{ by: 'Ben', said: 'Agreed' }], left: new Date(2).toISOString() },
    ]);
  });

  it('reads an earlier version when asked, and refuses one that does not exist', async () => {
    const d = deps([note('a', 'v1', { anchor })]);
    const r = (await runOp('notes', { frame: 'Pricing page', version: 1 }, d)) as { result: any };
    expect(r.result.open.map((n: any) => n.id)).toEqual(['a']);
    expect(r.result.open[0]).not.toHaveProperty('fromVersion');
    expect(await runOp('notes', { frame: 'Pricing page', version: 3 }, d)).toEqual({ ok: false, error: 'That prototype has 2 versions, so there is no version 3.' });
  });

  it('changes nothing', async () => {
    const notes = [note('a', 'v1', { anchor })];
    const before = structuredClone(notes);
    await runOp('notes', { frame: 'Pricing page' }, deps(notes));
    expect(notes).toEqual(before);
  });
});
