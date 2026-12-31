import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readBuildFolder } from '../src/mcp/folder.js';
import { readBuildPage } from '../src/mcp/site.js';

const FLOWS = '{"flows":[{"id":"a","name":"A","steps":[{"id":"s","title":"S","page":"lab/home/index.html"}]}]}';

function build(files) {
  const dir = mkdtempSync(join(tmpdir(), 'canon-flows-'));
  for (const [path, body] of Object.entries(files)) {
    const full = join(dir, path);
    mkdirSync(join(full, '..'), { recursive: true });
    writeFileSync(full, body);
  }
  return dir;
}

describe('the flow file travels with a stored copy', () => {
  it('a build folder keeps canon-flows.json from its top', async () => {
    const r = await readBuildFolder(build({ 'index.html': '<h1>Hi</h1>', 'canon-flows.json': FLOWS }));
    expect(r.ok).toBe(true);
    const f = r.files.find((x) => x.path === 'canon-flows.json');
    expect(Buffer.from(f.data).toString('utf8')).toBe(FLOWS);
  });

  it('one page of a site keeps canon-flows.json from the build root, as it is', async () => {
    const dir = build({ 'index.html': '<p>Home</p>', 'lab/home/index.html': '<h1>Lab</h1>', 'canon-flows.json': FLOWS, 'lab/other.json': '{}' });
    const r = await readBuildPage(dir, 'lab/home/');
    expect(r.ok).toBe(true);
    expect(r.files.map((f) => f.path)).toEqual(['canon-flows.json', 'lab/home/index.html']);
    expect(Buffer.from(r.files[0].data).toString('utf8')).toBe(FLOWS);
    expect(r.report.missing).toEqual([]);
  });

  it('one page of a site without a flow file keeps only the page', async () => {
    const r = await readBuildPage(build({ 'lab/home/index.html': '<h1>Lab</h1>' }), 'lab/home/');
    expect(r.files.map((f) => f.path)).toEqual(['lab/home/index.html']);
    expect(r.report.missing).toEqual([]);
  });
});

describe('the agent is told about the flow file', () => {
  it('canon_add and canon_update name canon-flows.json, where it goes, and what state means', async () => {
    const { TOOL_DEFS } = await import('../src/mcp/tools.js');
    for (const name of ['canon_add', 'canon_update']) {
      const d = TOOL_DEFS.find((t) => t.name === name).description;
      expect(d, name).toContain('canon-flows.json');
      expect(d, name).toMatch(/top of the build/);
    }
    expect(TOOL_DEFS.find((t) => t.name === 'canon_add').description).toMatch(/state.*query or hash/);
  });
});
