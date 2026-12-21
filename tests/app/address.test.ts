import { describe, expect, it } from 'vitest';
import { buildAddress, canonicalAddress, joinPath, parseAddress, safePath, type Address } from '../../src/app/lib/address';

describe('addresses', () => {
  it('round-trips every shape', () => {
    const shapes: Address[] = [
      { name: 'home' },
      { name: 'project', project: 'p1', tab: 'prototypes' },
      { name: 'project', project: 'p1', tab: 'prototypes', view: 'board' },
      { name: 'project', project: 'p1', tab: 'prototypes', view: 'board', board: 'b2', show: 'f1' },
      { name: 'project', project: 'p1', tab: 'prototypes', view: 'board', note: 'n1' },
      { name: 'project', project: 'p1', tab: 'comments' },
      { name: 'board', board: 'b1', frame: null },
      { name: 'board', board: 'b1', frame: 'f1' },
      { name: 'bundle', frame: 'f1', from: null, page: null },
      { name: 'bundle', frame: 'f1', from: 'b1', page: 'a.html' },
      { name: 'full', frame: 'f1', board: 'b1', width: 390, path: '/checkout' },
      { name: 'full', frame: 'f1', board: null, width: 'fill', path: null },
    ];
    for (const a of shapes) expect(parseAddress(buildAddress(a))).toEqual(a);
    expect(buildAddress({ name: 'home' })).toBe('#/');
  });
  it("reads today's routes as parseRoute did", () => {
    expect(parseAddress('#/')).toEqual({ name: 'home' });
    expect(parseAddress('#/p/x')).toEqual({ name: 'project', project: 'x', tab: 'prototypes' });
    expect(parseAddress('#/p/x/boards')).toEqual({ name: 'project', project: 'x', tab: 'prototypes', view: 'board' });
    expect(parseAddress('#/p/x/board')).toEqual({ name: 'project', project: 'x', tab: 'prototypes', view: 'board' });
    expect(parseAddress('#/p/x/comments')).toEqual({ name: 'project', project: 'x', tab: 'comments' });
    expect(parseAddress('#/b/x')).toEqual({ name: 'board', board: 'x', frame: null });
    expect(parseAddress('#/f/x?from=b&page=a.html')).toEqual({ name: 'bundle', frame: 'x', from: 'b', page: 'a.html' });
    expect(parseAddress('#pair=abc')).toEqual({ name: 'home' });
    expect(parseAddress('#nonsense')).toEqual({ name: 'home' });
    expect(parseAddress('')).toEqual({ name: 'home' });
  });
  it('accepts the older slashless and canon-mcp forms', () => {
    expect(parseAddress('#b/x')).toEqual({ name: 'board', board: 'x', frame: null });
    const a = parseAddress('#b/x/f/y/full?w=390&v=3');
    expect(a).toEqual({ name: 'full', frame: 'y', board: 'x', width: 390, path: null });
    expect('version' in a).toBe(false);
  });
  it('writes the board view as #/p/<id>/board with only the query keys that are present', () => {
    const at = (a: Partial<Extract<Address, { name: 'project' }>>) => buildAddress({ name: 'project', project: 'p1', tab: 'prototypes', view: 'board', ...a });
    expect(at({})).toBe('#/p/p1/board');
    expect(at({ board: 'b2', show: 'f1' })).toBe('#/p/p1/board?board=b2&show=f1');
    expect(at({ note: 'n1' })).toBe('#/p/p1/board?note=n1');
  });
  it('bad width is null', () => {
    for (const w of ['-3', '1.5', 'huge']) expect(parseAddress(`#/b/b/f/f/full?w=${w}`)).toMatchObject({ name: 'full', width: null });
  });
  it('ids are encoded', () => {
    const a: Address = { name: 'board', board: 'a/b c', frame: 'x/y' };
    expect(parseAddress(buildAddress(a))).toEqual(a);
  });
  it('safePath refuses anything that could leave the origin', () => {
    for (const p of ['//evil.example/x', 'https://evil.example', 'javascript:alert(1)', '\\\\evil', '', '/\t/evil.example', '/\n/evil.example'])
      expect(safePath(p)).toBeNull();
    expect(safePath('/checkout?step=2#top')).toBe('/checkout?step=2#top');
    expect(safePath('checkout')).toBe('/checkout');
  });
  it('joinPath keeps the frame origin', () => {
    expect(joinPath('http://localhost:5173/app/', '/checkout')).toBe('http://localhost:5173/checkout');
    expect(joinPath('http://localhost:5173/', null)).toBe('http://localhost:5173/');
  });
});

describe('old links', () => {
  const full = (board: string | null, extra = {}) => ({ name: 'full' as const, frame: 'f1', board, width: null, path: null, ...extra });
  const known = (id: string) => (id === 'b1' ? 'p1' : null);

  it('sends a saved board-and-prototype link to the prototype view', () => {
    expect(canonicalAddress({ name: 'board', board: 'b1', frame: 'f1' }, known)).toEqual(full(null));
  });

  it('sends a saved board full-screen link there too, keeping its width and path', () => {
    expect(canonicalAddress(full('b1', { width: 390, path: '/a' }), known)).toEqual(full(null, { width: 390, path: '/a' }));
    expect(canonicalAddress(full('b1', { note: 'n1' }), known)).toEqual(full(null, { note: 'n1' }));
  });

  it('sends a board link to its project in board view, keeping show', () => {
    expect(canonicalAddress({ name: 'board', board: 'b1', frame: null }, known)).toEqual({ name: 'project', project: 'p1', tab: 'prototypes', view: 'board', board: 'b1' });
    expect(canonicalAddress({ name: 'board', board: 'b1', frame: null, show: 'f1' }, known)).toEqual({ name: 'project', project: 'p1', tab: 'prototypes', view: 'board', board: 'b1', show: 'f1' });
  });

  it('leaves a link to a board that is not here as it is, so the app can say so', () => {
    expect(canonicalAddress({ name: 'board', board: 'zz', frame: null }, known)).toBeNull();
  });

  it('leaves project links and plain prototype links alone', () => {
    for (const a of [{ name: 'home' }, { name: 'project', project: 'p', tab: 'comments' }, { name: 'project', project: 'p', tab: 'prototypes', view: 'board' }, full(null)] as Address[]) {
      expect(canonicalAddress(a, known)).toBeNull();
    }
  });
});
