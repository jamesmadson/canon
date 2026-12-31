import { describe, expect, it } from 'vitest';
import {
  FLOWS_FILE, parseFlows, journeys, childFlows, screenOf, findHere, pathTo, holdersOf, flowLayout, edgeGeometry, withState, normalPage,
} from '../../src/app/lib/flows';

const PAGES = ['index.html', 'about.html', 'shop/cart.html', 'shop/index.html'];
const good = {
  flows: [
    {
      id: 'today', name: 'Today', summary: 'A morning check.',
      steps: [
        { id: 'ring', title: 'Today ring', caption: 'Minutes outside so far.', page: 'index.html' },
        { id: 'walk', title: 'Start a walk', page: 'index.html', state: '#walk' },
        { id: 'buy', title: 'Buy', flow: 'checkout' },
      ],
      links: [{ from: 'ring', to: 'walk', label: 'Start a walk' }, { from: 'walk', to: 'buy' }],
    },
    {
      id: 'checkout', name: 'Checkout',
      steps: [
        { id: 'cart', title: 'Cart', page: 'shop/cart.html', state: '?items=2' },
        { id: 'pay', title: 'Pay', page: '/shop/' },
      ],
      links: [{ from: 'cart', to: 'pay', label: 'Pay' }],
    },
    { id: 'about', name: 'About', steps: [{ id: 'a', title: 'About', page: 'about.html' }] },
  ],
};
const parse = (v: unknown) => parseFlows(typeof v === 'string' ? v : JSON.stringify(v), PAGES);
const errorOf = (v: unknown) => {
  const r = parse(v);
  if (r.ok) throw new Error('expected an error');
  return r.error;
};
const clone = () => JSON.parse(JSON.stringify(good));

describe('the flow file', () => {
  it('is named canon-flows.json', () => {
    expect(FLOWS_FILE).toBe('canon-flows.json');
  });

  it('reads a good file, with pages made plain and links optional', () => {
    const r = parse(good);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.file.flows.map((f) => f.id)).toEqual(['today', 'checkout', 'about']);
    expect(r.file.flows[1].steps[1].page).toBe('shop/index.html');
    expect(r.file.flows[2].links).toEqual([]);
    expect(r.file.flows[0].steps[0]).toMatchObject({ title: 'Today ring', caption: 'Minutes outside so far.' });
  });

  it('makes paths plain', () => {
    expect(normalPage('/a/b.html')).toBe('a/b.html');
    expect(normalPage('./a/')).toBe('a/index.html');
    expect(normalPage('')).toBe('index.html');
    expect(normalPage('/')).toBe('index.html');
  });

  it('says when the text is not JSON, in one line', () => {
    const e = errorOf('{ "flows": [ }');
    expect(e).toMatch(/^canon-flows\.json is not valid JSON/);
    expect(e).not.toMatch(/\n/);
  });

  it('needs a list of flows', () => {
    expect(errorOf({})).toMatch(/flows/);
    expect(errorOf({ flows: [] })).toMatch(/at least one flow/);
    expect(errorOf([])).toMatch(/flows/);
  });

  it('names the flow and step whose page is not in the prototype', () => {
    const f = clone();
    f.flows[1].steps[0].page = 'shop/gone.html';
    const e = errorOf(f);
    expect(e).toContain('shop/gone.html');
    expect(e).toContain('checkout');
    expect(e).toContain('cart');
    expect(e).not.toMatch(/\n/);
  });

  it('names a sub-flow id the file does not have', () => {
    const f = clone();
    f.flows[0].steps[2].flow = 'onboarding';
    const e = errorOf(f);
    expect(e).toContain('onboarding');
    expect(e).toContain('today');
    expect(e).toContain('buy');
  });

  it('names a link to a step that is not in the flow', () => {
    const f = clone();
    f.flows[0].links[0].to = 'nowhere';
    const e = errorOf(f);
    expect(e).toContain('nowhere');
    expect(e).toContain('today');
  });

  it('finds sub-flows that open each other', () => {
    const f = clone();
    f.flows[1].steps.push({ id: 'back', title: 'Back', flow: 'today' });
    const e = errorOf(f);
    expect(e).toMatch(/today > checkout > today/);
  });

  it('finds a flow that opens itself', () => {
    const f = clone();
    f.flows[2].steps.push({ id: 'again', title: 'Again', flow: 'about' });
    expect(errorOf(f)).toMatch(/about > about/);
  });

  it('refuses repeated ids, steps with neither page nor flow, and a state that is not a query or hash', () => {
    const f1 = clone();
    f1.flows[2].id = 'today';
    expect(errorOf(f1)).toMatch(/today/);
    const f2 = clone();
    f2.flows[0].steps[1].id = 'ring';
    expect(errorOf(f2)).toMatch(/ring/);
    const f3 = clone();
    delete f3.flows[2].steps[0].page;
    expect(errorOf(f3)).toMatch(/page or a flow/);
    const f4 = clone();
    f4.flows[0].steps[1].state = 'walk';
    expect(errorOf(f4)).toMatch(/\? or #/);
    const f5 = clone();
    f5.flows[0].steps[0].title = '';
    expect(errorOf(f5)).toMatch(/title/);
  });

  it('never puts a dash in a message', () => {
    const msgs = [errorOf('nope'), errorOf({}), errorOf({ flows: [{ id: 'a' }] })];
    for (const m of msgs) expect(m).not.toMatch(/[–—]/);
  });
});

describe('reading a good file', () => {
  const r = parse(good);
  if (!r.ok) throw new Error(r.error);
  const file = r.file;

  it('lists journeys: flows no step opens, in file order', () => {
    expect(journeys(file).map((f) => f.id)).toEqual(['today', 'about']);
    expect(childFlows(file, 'today')).toEqual(['checkout']);
    expect(childFlows(file, 'checkout')).toEqual([]);
  });

  it('shows a sub-flow by its first screen', () => {
    expect(screenOf(file, file.flows[0].steps[2])).toEqual({ page: 'shop/cart.html', state: '?items=2' });
    expect(screenOf(file, file.flows[0].steps[1])).toEqual({ page: 'index.html', state: '#walk' });
  });

  it('finds You are here: the first step on that page', () => {
    expect(findHere(file, 'index.html')).toEqual({ flow: 'today', step: 'ring' });
    expect(findHere(file, 'shop/index.html')).toEqual({ flow: 'checkout', step: 'pay' });
    expect(findHere(file, 'nope.html')).toBeNull();
    expect(findHere(file, 'index.html', '#walk')).toEqual({ flow: 'today', step: 'walk' });
    expect(findHere(file, 'index.html', '#other')).toEqual({ flow: 'today', step: 'ring' });
  });

  it('knows the way down to a flow and which flows hold a step', () => {
    expect(pathTo(file, 'checkout')).toEqual(['today', 'checkout']);
    expect(pathTo(file, 'about')).toEqual(['about']);
    expect([...holdersOf(file, { flow: 'checkout', step: 'pay' })].sort()).toEqual(['checkout', 'today']);
  });

  it('lays a flow out left to right', () => {
    const at = flowLayout(file.flows[0], { w: 400, h: 300 }, { colGap: 100, rowGap: 100 });
    expect(at.ring.x).toBeLessThan(at.walk.x);
    expect(at.walk.x).toBeLessThan(at.buy.x);
    expect(at.ring.y).toBe(at.walk.y);
  });

  it('puts an arrow label at the middle of the arrow', () => {
    const g = edgeGeometry({ x: 0, y: 0 }, { x: 600, y: 0 }, 400, 300, true);
    expect(g.d.startsWith('M400 150')).toBe(true);
    expect(g.mid).toEqual({ x: 500, y: 150 });
  });
});

describe('withState', () => {
  it('adds a query to an address that has one, and a hash after it', () => {
    expect(withState('/p/a/index.html?v=2', '?persona=sam')).toBe('/p/a/index.html?v=2&persona=sam');
    expect(withState('/p/a/index.html', '?persona=sam')).toBe('/p/a/index.html?persona=sam');
    expect(withState('/p/a/index.html?v=2', '#walk')).toBe('/p/a/index.html?v=2#walk');
    expect(withState('/p/a/index.html?v=2', undefined)).toBe('/p/a/index.html?v=2');
    expect(withState('/p/a/index.html?v=2', '?a=1#walk')).toBe('/p/a/index.html?v=2&a=1#walk');
  });
});

describe('the example agents copy', () => {
  it('in the CLI README is a good file', async () => {
    const { readFileSync } = await import('node:fs');
    const md = readFileSync('cli/README.md', 'utf8');
    const section = md.slice(md.indexOf('## Flow maps'));
    const json = /```json\n([\s\S]*?)```/.exec(section)![1];
    const r = parseFlows(json, ['index.html', 'goal.html']);
    expect(r.ok ? 'ok' : r.error).toBe('ok');
    expect(section).toMatch(/query or hash/);
  });
});
