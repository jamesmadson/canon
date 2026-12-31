import { describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ stored: new Map<string, { path: string }[]>(), puts: [] as [string, any][] }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async () => [],
  put: async (name: string, value: any) => { db.puts.push([name, value]); },
  remove: async () => {},
  replaceFiles: async (id: string, files: { path: string }[]) => { db.stored.set(id, files); },
}));

import * as store from '../../src/app/store';
import { prepare } from '../../src/app/intake';
import { FLOWS_FILE } from '../../src/app/lib/flows';
import { FLOWS_FILE as CLI_FLOWS_FILE } from '../../cli/src/mcp/site.js';

const blob = (s: string) => new Blob([s]);
const FLOWS = '{"flows":[{"id":"a","name":"A","steps":[{"id":"s","title":"S","page":"index.html"}]}]}';

describe('the flow file in a drop', () => {
  it('has one name in the app and the agent server', () => {
    expect(CLI_FLOWS_FILE).toBe(FLOWS_FILE);
  });

  it('is kept at the top of a dropped folder, and the copy is marked as having flows', async () => {
    const p = await prepare({ name: 'dist', files: [
      { path: 'dist/index.html', blob: blob('<title>A</title>') },
      { path: 'dist/canon-flows.json', blob: blob(FLOWS) },
    ] });
    expect(p!.files.map((f) => f.path).sort()).toEqual(['canon-flows.json', 'index.html']);
    expect(p!.flows).toBe(true);
  });

  it('is not looked for below the top', async () => {
    const p = await prepare({ name: 'x', files: [
      { path: 'index.html', blob: blob('<title>A</title>') },
      { path: 'lab/canon-flows.json', blob: blob(FLOWS) },
    ] });
    expect(p!.flows).toBe(false);
  });

  it('marks a build an agent sends, and a build without one stays unmarked', async () => {
    await store.load();
    const proj = await store.createProject('P');
    const enc = (s: string) => new TextEncoder().encode(s);
    const a = await store.addBuild(proj.id, [{ path: 'index.html', bytes: enc('<h1>a</h1>') }, { path: 'canon-flows.json', bytes: enc(FLOWS) }], { fallbackName: 'A' });
    expect(a.flows).toBe(true);
    expect(db.stored.get(a.id)!.map((f) => f.path)).toContain('canon-flows.json');
    const b = await store.addBuild(proj.id, [{ path: 'index.html', bytes: enc('<h1>b</h1>') }], { fallbackName: 'B' });
    expect(b.flows).toBeUndefined();
  });
});
