import { describe, expect, it } from 'vitest';
import { parseFlows } from '../../src/app/lib/flows';
import { placeCanvas, stackKeys, labelShown, textHeight, dotStep, glideEase, glideCamera } from '../../src/app/lib/flowplace';

const FILE = {
  flows: [
    {
      id: 'buy', name: 'Buy',
      steps: [
        { id: 'home', title: 'Home', page: 'index.html' },
        { id: 'plus', title: 'Upgrade', flow: 'checkout' },
        { id: 'more', title: 'More', flow: 'extras' },
      ],
      links: [{ from: 'home', to: 'plus', label: 'Pricing' }, { from: 'plus', to: 'more' }],
    },
    {
      id: 'checkout', name: 'Checkout',
      steps: [
        { id: 'plans', title: 'Plans', page: 'pricing.html' },
        { id: 'pay', title: 'Pay', page: 'pay.html' },
        { id: 'gift', title: 'Gift', flow: 'extras' },
      ],
      links: [{ from: 'plans', to: 'pay', label: 'Choose' }, { from: 'pay', to: 'gift' }],
    },
    { id: 'extras', name: 'Extras', steps: [{ id: 'x', title: 'X', page: 'x.html' }, { id: 'y', title: 'Y', page: 'x.html', state: '#y' }], links: [{ from: 'x', to: 'y' }] },
    { id: 'app', name: 'App', steps: [{ id: 'a', title: 'A', page: 'index.html' }] },
  ],
};
const r = parseFlows(JSON.stringify(FILE), ['index.html', 'pricing.html', 'pay.html', 'x.html']);
if (!r.ok) throw new Error(r.error);
const file = r.file;
const size = { w: 400, h: 300 };
const gaps = { colGap: 200, rowGap: 250, journeyGap: 350 };

describe('placing a canvas', () => {
  it('lays out the open flow alone when nothing is expanded', () => {
    const p = placeCanvas(file, ['buy'], new Set(), size, gaps);
    expect(p.cards.map((c) => c.key)).toEqual(['buy/home', 'buy/plus', 'buy/more']);
    expect(p.cards.every((c) => c.y === 0)).toBe(true);
    expect(p.arrows.map((a) => a.kind)).toEqual(['side', 'side']);
    expect(p.cards[1].trail).toEqual(['buy']);
  });

  it('spreads an expanded stack in a row below its card, with an arrow down into the first screen and along the row', () => {
    const p = placeCanvas(file, ['buy'], new Set(['buy/plus']), size, gaps);
    const plus = p.cards.find((c) => c.key === 'buy/plus')!;
    const sub = p.cards.filter((c) => c.parent === 'buy/plus');
    expect(sub.map((c) => c.step.id)).toEqual(['plans', 'pay', 'gift']);
    expect(sub[0].x).toBe(plus.x);
    expect(sub[0].y).toBe(plus.y + size.h + gaps.rowGap);
    expect(sub.every((c) => c.y === sub[0].y)).toBe(true);
    expect(sub[0].trail).toEqual(['buy', 'checkout']);
    const down = p.arrows.find((a) => a.kind === 'down')!;
    expect(down.from).toBe('buy/plus');
    expect(down.to).toBe(sub[0].key);
    expect(down.label).toBe('Checkout');
    expect(p.arrows.filter((a) => a.from.startsWith('buy/plus>')).map((a) => a.label)).toEqual(['Choose', undefined]);
  });

  it('expands a stack inside an expanded sub-flow, and stacks bands so none overlap', () => {
    const p = placeCanvas(file, ['buy'], new Set(['buy/plus', 'buy/plus>checkout/gift', 'buy/more']), size, gaps);
    const nested = p.cards.filter((c) => c.parent === 'buy/plus>checkout/gift');
    expect(nested.map((c) => c.step.id)).toEqual(['x', 'y']);
    const more = p.cards.filter((c) => c.parent === 'buy/more');
    expect(more.map((c) => c.step.id)).toEqual(['x', 'y']);
    const bottomOf = (cs: typeof more) => Math.max(...cs.map((c) => c.y)) + size.h;
    expect(more[0].y).toBeGreaterThanOrEqual(bottomOf(nested) + gaps.rowGap);
    const keys = p.cards.map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('lists every stack on the canvas, nested ones included once their parent is open', () => {
    expect(stackKeys(file, ['buy'], new Set())).toEqual(['buy/plus', 'buy/more']);
    expect(stackKeys(file, ['buy'], new Set(['buy/plus']))).toEqual(['buy/plus', 'buy/more', 'buy/plus>checkout/gift']);
  });

  it('puts every journey on its own row under All journeys', () => {
    const p = placeCanvas(file, [], new Set(), size, gaps);
    expect(p.rows.map((row) => row.flow.id)).toEqual(['buy', 'app']);
    const app = p.cards.find((c) => c.key === 'app/a')!;
    expect(app.y).toBe(size.h + gaps.journeyGap);
    expect(app.trail).toEqual(['app']);
  });
});

describe('arrow labels', () => {
  it('show only when the gap between the cards holds them at this zoom', () => {
    const side = { kind: 'side' as const, gap: 200, label: 'About in the nav' };
    expect(labelShown(side, 1)).toBe(true);
    expect(labelShown(side, 0.3)).toBe(false);
    expect(labelShown({ ...side, label: undefined }, 1)).toBe(false);
  });

  it('show on a downward arrow only when there is room under the parent card text', () => {
    expect(labelShown({ kind: 'down', gap: 400, label: 'Checkout', textPx: 80 }, 1)).toBe(true);
    expect(labelShown({ kind: 'down', gap: 400, label: 'Checkout', textPx: 80 }, 0.2)).toBe(false);
  });

  it('estimate how tall a card’s wrapped text is', () => {
    const short = textHeight({ title: 'Pay', caption: 'Short.' }, 300, false);
    const long = textHeight({ title: 'Pay', caption: 'A much longer caption that will wrap over several lines at this width.' }, 160, true);
    expect(long).toBeGreaterThan(short);
  });
});

describe('the canvas dots', () => {
  it('scale with the camera but keep between 18 and 48 pixels apart', () => {
    expect(dotStep(1)).toBe(24);
    expect(dotStep(1.5)).toBe(36);
    expect(dotStep(0.18)).toBeGreaterThanOrEqual(18);
    expect(dotStep(0.18)).toBeLessThanOrEqual(48);
    expect(dotStep(4)).toBeLessThanOrEqual(48);
  });
});

describe('the camera glide', () => {
  it('starts at 0, ends at 1, and overshoots a little like the spring', () => {
    expect(glideEase(0)).toBe(0);
    expect(glideEase(1)).toBe(1);
    expect(Math.max(...Array.from({ length: 41 }, (_, i) => glideEase(i / 40)))).toBeGreaterThan(1.02);
  });

  it('moves between two cameras, through the zoom in between', () => {
    const a = { x: 0, y: 0, zoom: 1 };
    const b = { x: -400, y: -200, zoom: 0.25 };
    const view = { w: 1000, h: 800 };
    expect(glideCamera(a, b, 0, view)).toEqual(a);
    const end = glideCamera(a, b, 1, view);
    expect(end.x).toBeCloseTo(b.x);
    expect(end.zoom).toBeCloseTo(b.zoom);
    const mid = glideCamera(a, b, 0.2, view);
    expect(mid.zoom).toBeLessThan(1);
    expect(mid.zoom).toBeGreaterThan(0.25);
  });
});
