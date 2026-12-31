// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'preact';
import { act } from 'preact/test-utils';
import { useEffect, useState } from 'preact/hooks';

const db = vi.hoisted(() => ({ lists: {} as Record<string, unknown[]>, files: {} as Record<string, string> }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (name: string) => db.lists[name] ?? [],
  put: async () => {},
  get: async (name: string, key: string) => (name === 'files' && key in db.files ? { key, frameId: key.split('/')[0], type: 'application/json', blob: { text: async () => db.files[key] } } : undefined),
}));

import * as store from '../../src/app/store';
import { PrototypeView, openPrototype } from '../../src/app/prototype';
import { parseAddress } from '../../src/app/lib/address';
import { resetViews } from '../../src/app/lib/pageview';
import { resetFlows } from '../../src/app/flowmap';
import { resetLive } from '../../src/app/live';
import { clear, click, frame, key, mount, nameOf, project, unnamed } from './helpers/dom';

const Router = () => {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const a = parseAddress(hash);
  return a.name === 'full' ? h(PrototypeView, { address: a }) : h('div', { id: 'elsewhere' }, hash);
};

const FLOWS = {
  flows: [
    {
      id: 'today', name: 'Today', summary: 'A morning check, from the ring to a walk.',
      steps: [
        { id: 'ring', title: 'Today ring', caption: 'Minutes outside so far.', page: 'index.html' },
        { id: 'walk', title: 'Start a walk', caption: 'One tap from the ring.', page: 'index.html', state: '#walk' },
        { id: 'goal', title: 'Set a goal', flow: 'goal' },
      ],
      links: [{ from: 'ring', to: 'walk', label: 'Start a walk' }, { from: 'walk', to: 'goal', label: 'No goal yet' }],
    },
    {
      id: 'goal', name: 'Goal setup', summary: 'Three screens to a daily goal.',
      steps: [
        { id: 'g1', title: 'Pick minutes', page: 'goal.html' },
        { id: 'g2', title: 'Pick a time', page: 'goal.html', state: '?step=2' },
        { id: 'g3', title: 'Done', page: 'goal.html', state: '?step=3' },
      ],
      links: [{ from: 'g1', to: 'g2' }, { from: 'g2', to: 'g3' }],
    },
    { id: 'streak', name: 'Streak', steps: [{ id: 's', title: 'Streak', page: 'streak.html' }] },
  ],
};

const flush = async () => { for (let i = 0; i < 5; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
const btn = (box: HTMLElement, label: RegExp) => Array.from(box.querySelectorAll<HTMLButtonElement>('button')).find((b) => label.test(nameOf(b)));
const titles = (box: HTMLElement) => Array.from(box.querySelectorAll('.flow-card .step-title')).map((e) => e.textContent);

beforeEach(async () => {
  resetLive();
  resetViews();
  resetFlows();
  db.files = { 'app1/canon-flows.json': JSON.stringify(FLOWS), 'bad/canon-flows.json': '{ "flows": [ }', 'gone/canon-flows.json': JSON.stringify({ flows: [{ id: 'a', name: 'A', steps: [{ id: 'x', title: 'X', page: 'missing.html' }] }] }) };
  const pages = ['index.html', 'goal.html', 'streak.html'];
  db.lists = {
    projects: [project('p1', 'Fernwell')], boards: [], placements: [], notes: [],
    frames: [
      frame({ id: 'app1', name: 'App', pages, flows: true, createdAt: 1, updatedAt: 1 }),
      frame({ id: 'bad', name: 'Bad file', pages, flows: true, createdAt: 2, updatedAt: 2 }),
      frame({ id: 'gone', name: 'Gone page', pages, flows: true, createdAt: 3, updatedAt: 3 }),
      frame({ id: 'one', name: 'One page, flows', flows: true, createdAt: 4, updatedAt: 4 }),
      frame({ id: 'plain', name: 'Three pages', pages, createdAt: 5, updatedAt: 5 }),
    ],
  };
  db.files['one/canon-flows.json'] = JSON.stringify({ flows: [{ id: 'a', name: 'A', steps: [{ id: 'x', title: 'X', page: 'index.html' }, { id: 'y', title: 'Y', page: 'index.html', state: '#y' }], links: [{ from: 'x', to: 'y' }] }] });
  await store.load();
  history.replaceState(null, '', '#/');
});
afterEach(() => { clear(); });

const open = async (id: string) => {
  const box = await mount(Router, {});
  await act(() => { openPrototype({ id }); });
  await flush();
  return box;
};

describe('the flow map', () => {
  it('opens on the map, drawing the first flow with its heading and summary', async () => {
    const box = await open('app1');
    expect(box.querySelector('.flow-board')).toBeTruthy();
    expect(box.querySelector('.flow-head h2')!.textContent).toBe('Today');
    expect(box.querySelector('.flow-head p')!.textContent).toBe('A morning check, from the ring to a walk.');
    expect(titles(box)).toEqual(['Today ring', 'Start a walk', 'Set a goal']);
    expect(box.querySelector('.flow-card .step-caption')!.textContent).toBe('Minutes outside so far.');
  });

  it('gives a one-page prototype with flows a map', async () => {
    const box = await open('one');
    expect(box.querySelector('[role="group"][aria-label="View"]')).toBeTruthy();
    expect(titles(box)).toEqual(['X', 'Y']);
  });

  it('shows each step live, with its state on the address', async () => {
    const box = await open('app1');
    const srcs = Array.from(box.querySelectorAll<HTMLIFrameElement>('.flow-card iframe')).map((f) => f.getAttribute('src'));
    expect(srcs[0]).toMatch(/app\/p\/app1\/index\.html\?v=0$/);
    expect(srcs[1]).toMatch(/app\/p\/app1\/index\.html\?v=0#walk$/);
    // A sub-flow shows its first screen.
    expect(srcs[2]).toMatch(/app\/p\/app1\/goal\.html\?v=0$/);
  });

  it('labels the arrows when the gap holds the label, and always names them', async () => {
    const box = await open('app1');
    const paths = Array.from(box.querySelectorAll('.flow-arrows path.link'));
    expect(paths.length).toBe(2);
    expect(paths.map((p) => p.querySelector('title')!.textContent)).toEqual(['Start a walk', 'No goal yet']);
    await click(btn(box, /^Zoom to 100%/)!);
    expect(Array.from(box.querySelectorAll('.arrow-label')).map((e) => e.textContent)).toEqual(['Start a walk', 'No goal yet']);
    for (let i = 0; i < 12; i++) await click(btn(box, /^Zoom out$/)!);
    expect(box.querySelectorAll('.arrow-label').length).toBe(0);
  });

  it('spreads a stack in place from its chip, and folds it back', async () => {
    const box = await open('app1');
    const chip = box.querySelector<HTMLButtonElement>('.flow-card.stack button.sub-chip')!;
    expect(chip.getAttribute('aria-expanded')).toBe('false');
    await click(chip);
    await flush();
    expect(box.querySelector('.flow-card.stack button.sub-chip')!.getAttribute('aria-expanded')).toBe('true');
    expect(titles(box)).toEqual(['Today ring', 'Start a walk', 'Set a goal', 'Pick minutes', 'Pick a time', 'Done']);
    expect(box.querySelector('.flow-head h2')!.textContent).toBe('Today');
    // An arrow from the stack into its first screen, named for the sub-flow, and the sub-flow's own arrows.
    expect(Array.from(box.querySelectorAll('.flow-arrows path.link title')).map((t) => t.textContent)).toEqual(['Start a walk', 'No goal yet', 'Pick minutes to Pick a time', 'Pick a time to Done', 'Goal setup']);
    await click(box.querySelector('.flow-card.stack button.sub-chip')!);
    await flush();
    expect(titles(box)).toEqual(['Today ring', 'Start a walk', 'Set a goal']);
  });

  it('still opens the sub-flow when the stacked card itself is pressed', async () => {
    const box = await open('app1');
    await click(box.querySelector('.flow-card.stack button.sub-chip')!);
    await flush();
    await click(box.querySelector('.flow-card.stack button.card-hit')!);
    await flush();
    expect(box.querySelector('.flow-head h2')!.textContent).toBe('Goal setup');
  });

  it('expands every stack and collapses them again from the toolbar', async () => {
    const box = await open('app1');
    const all = () => btn(box.querySelector('.flow-tools') as HTMLElement, /^(Expand|Collapse) all$/)!;
    expect(all().textContent).toBe('Expand all');
    await click(all());
    await flush();
    expect(all().textContent).toBe('Collapse all');
    expect(titles(box)).toContain('Pick minutes');
    await click(all());
    await flush();
    expect(all().textContent).toBe('Expand all');
    expect(titles(box)).not.toContain('Pick minutes');
  });

  it('draws dots that follow the camera at a readable spacing', async () => {
    const box = await open('app1');
    const canvas = box.querySelector<HTMLElement>('.flow-canvas')!;
    const size = parseFloat(canvas.style.backgroundSize);
    expect(size).toBeGreaterThanOrEqual(18);
    expect(size).toBeLessThanOrEqual(48);
    await click(btn(box, /^Zoom to 100%/)!);
    expect(canvas.style.backgroundSize).toBe('24px 24px');
  });

  it('animates nothing on first paint, and fades in a flow picked after', async () => {
    const box = await open('app1');
    expect(box.querySelector('.flow-in')!.classList.contains('enter')).toBe(false);
    expect(box.querySelector('.focus-stage')!.classList.contains('view-fade')).toBe(false);
    await click(btn(box.querySelector('.flow-side') as HTMLElement, /^Streak/)!);
    await flush();
    expect(box.querySelector('.flow-in')!.classList.contains('enter')).toBe(true);
    await click(btn(box, /^Page$/)!);
    await flush();
    expect(box.querySelector('.focus-stage')!.classList.contains('view-fade')).toBe(true);
  });

  it('lists journeys in a tree, sub-flows beneath, and marks the flows that hold your step', async () => {
    const box = await open('app1');
    const side = box.querySelector('.flow-side')!;
    expect(side.querySelector('h2')!.textContent).toBe('Flows');
    const items = Array.from(side.querySelectorAll<HTMLElement>('.flow-tree button')).map((b) => b.textContent!.trim());
    expect(items).toEqual(['All journeys', 'Today', 'Goal setup', 'Streak']);
    const goal = btn(side as HTMLElement, /^Goal setup/)!;
    expect(goal.closest('ul')!.closest('li')!.querySelector('button')!.textContent).toContain('Today');
    expect(btn(side as HTMLElement, /^Today/)!.querySelector('.here-dot')).toBeTruthy();
    expect(btn(side as HTMLElement, /^Streak/)!.querySelector('.here-dot')).toBeNull();
    expect(btn(side as HTMLElement, /^Today/)!.getAttribute('aria-current')).toBe('page');
  });

  it('marks You are here on the step for the page you came from', async () => {
    const box = await open('app1');
    const here = box.querySelector('.flow-card.here')!;
    expect(here.querySelector('.step-title')!.textContent).toBe('Today ring');
    expect(here.querySelector('.here-tab')!.textContent).toBe('You are here');
    expect(box.querySelectorAll('.flow-card.here').length).toBe(1);
  });

  it('draws a sub-flow as a stack that opens in place, with a breadcrumb back', async () => {
    const box = await open('app1');
    const stack = box.querySelector<HTMLElement>('.flow-card.stack')!;
    expect(stack.querySelector('.sub-chip')!.textContent).toBe('Sub-flow, 3 screens');
    await click(stack.querySelector('button.card-hit')!);
    await flush();
    expect(box.querySelector('.flow-head h2')!.textContent).toBe('Goal setup');
    expect(titles(box)).toEqual(['Pick minutes', 'Pick a time', 'Done']);
    const crumbs = box.querySelector('nav[aria-label="Breadcrumb"]')!;
    expect(crumbs.textContent).toBe('All journeys/Today/Goal setup');
    await click(btn(crumbs as HTMLElement, /^Today$/)!);
    await flush();
    expect(box.querySelector('.flow-head h2')!.textContent).toBe('Today');
  });

  it('shows every journey under All journeys', async () => {
    const box = await open('app1');
    await click(btn(box.querySelector('.flow-side') as HTMLElement, /^All journeys/)!);
    await flush();
    expect(box.querySelector('.flow-head h2')!.textContent).toBe('All journeys');
    expect(titles(box)).toEqual(['Today ring', 'Start a walk', 'Set a goal', 'Streak']);
  });

  it('opens the screen of a step in the page view, with its state, and Back returns to the map', async () => {
    const box = await open('app1');
    const walk = Array.from(box.querySelectorAll<HTMLElement>('.flow-card')).find((c) => c.textContent!.includes('Start a walk'))!;
    await click(walk.querySelector('button.card-hit')!);
    await flush();
    expect(box.querySelector('.flow-board')).toBeNull();
    expect(box.querySelector('.focus-stage iframe')!.getAttribute('src')).toMatch(/index\.html\?v=0#walk$/);
    await click(btn(box, /^Back to/)!);
    await flush();
    expect(box.querySelector('.flow-card.here .step-title')!.textContent).toBe('Start a walk');
  });

  it('Where am I opens the flow that holds your step', async () => {
    const box = await open('app1');
    await click(btn(box.querySelector('.flow-side') as HTMLElement, /^Streak/)!);
    await flush();
    expect(box.querySelector('.flow-card.here')).toBeNull();
    await click(btn(box, /^Where am I/)!);
    await flush();
    expect(box.querySelector('.flow-head h2')!.textContent).toBe('Today');
    expect(box.querySelector('.flow-card.here')).toBeTruthy();
  });

  it('has where am I, expand all, zoom out, the zoom, zoom in and fit at the top right', async () => {
    const box = await open('app1');
    const tools = box.querySelector<HTMLElement>('.flow-tools')!;
    const names = Array.from(tools.querySelectorAll('button')).map(nameOf);
    expect(names.slice(0, 2)).toEqual(['Where am I', 'Expand all']);
    expect(names.slice(2)).toEqual(['Zoom out', expect.stringMatching(/^Zoom to 100%, now \d+%$/), 'Zoom in', 'Fit']);
    expect(box.querySelector('.zoom-float')).toBeNull();
    expect(unnamed(box)).toEqual([]);
  });

  it('switches to Pages and links and back', async () => {
    const box = await open('app1');
    await click(btn(box, /^Pages and links$/)!);
    await flush();
    expect(box.querySelector('.flow-board')).toBeNull();
    expect(box.querySelector('.map-board')).toBeTruthy();
    await click(btn(box, /^Flows$/)!);
    await flush();
    expect(box.querySelector('.flow-board')).toBeTruthy();
  });

  it('Escape leaves a sub-flow before it leaves the view', async () => {
    const box = await open('app1');
    await click(box.querySelector('.flow-card.stack button.card-hit')!);
    await flush();
    await key(window, 'Escape');
    await flush();
    expect(box.querySelector('.flow-head h2')!.textContent).toBe('Today');
    expect(box.querySelector('#elsewhere')).toBeNull();
  });
});

describe('a flow file that is wrong', () => {
  it('shows the automatic map and one line saying what is wrong', async () => {
    const box = await open('bad');
    expect(box.querySelector('.flow-board')).toBeNull();
    expect(box.querySelector('.map-board')).toBeTruthy();
    const line = box.querySelector('.view-hints')!.textContent!;
    expect(line).toMatch(/canon-flows\.json is not valid JSON/);
    expect(btn(box, /^Flows$/)).toBeUndefined();
  });

  it('names a page that is not there', async () => {
    const box = await open('gone');
    expect(box.querySelector('.view-hints')!.textContent).toMatch(/missing\.html/);
  });
});

describe('without a flow file', () => {
  it('the map stays the page map', async () => {
    const box = await open('plain');
    expect(box.querySelector('.map-board')).toBeTruthy();
    expect(box.querySelector('.flow-board')).toBeNull();
    expect(btn(box, /^Flows$/)).toBeUndefined();
  });
});

describe('the flow map styles', () => {
  it('let captions wrap in full, and keep dots and motion on the rules', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync('src/app/app.css', 'utf8');
    const caption = /^\.step-caption \{([^}]*)\}/m.exec(css)![1];
    expect(caption).not.toMatch(/line-clamp|ellipsis|overflow: hidden/);
    expect(css).toMatch(/\.flow-canvas \{[^}]*radial-gradient\(circle, var\(--flow-dot\) 1px, transparent 1\.4px\)/);
    const flow = css.slice(css.indexOf('/* ── Flow map'), css.indexOf('/* ── Home screen'));
    for (const m of flow.matchAll(/(\d+)ms/g)) {
      expect(Number(m[1])).toBeGreaterThanOrEqual(120);
      expect(Number(m[1])).toBeLessThanOrEqual(400);
    }
    expect(flow).toMatch(/prefers-reduced-motion: reduce/);
  });
});
