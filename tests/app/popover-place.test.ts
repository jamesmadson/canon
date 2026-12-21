import { describe, expect, it } from 'vitest';
import { placePopover } from '../../src/app/lib/place';

const view = { viewW: 800, viewH: 600 };
const inside = (p: { left: number; top: number }, w: number, h: number) =>
  p.left >= 0 && p.top >= 0 && p.left + w <= view.viewW && p.top + h <= view.viewH;

describe('where a popover opens', () => {
  it('sits right of the pin and a little above it when there is room', () => {
    expect(placePopover({ x: 100, y: 100, w: 300, h: 150, ...view })).toEqual({ left: 116, top: 80 });
  });

  it('flips left of the pin when there is no room on the right', () => {
    const p = placePopover({ x: 700, y: 100, w: 300, h: 150, ...view });
    expect(p.left + 300).toBeLessThanOrEqual(684);
    expect(inside(p, 300, 150)).toBe(true);
  });

  it('flips up when there is no room below', () => {
    const p = placePopover({ x: 100, y: 580, w: 300, h: 250, ...view });
    expect(p.top + 250).toBeLessThanOrEqual(600);
    expect(p.top).toBeLessThan(580);
  });

  it('stays inside the view in every corner and on tiny views', () => {
    for (const [x, y] of [[0, 0], [800, 0], [0, 600], [800, 600], [790, 595]]) {
      expect(inside(placePopover({ x, y, w: 320, h: 260, ...view }), 320, 260)).toBe(true);
    }
    const small = placePopover({ x: 50, y: 50, w: 320, h: 260, viewW: 300, viewH: 200 });
    expect(small.left).toBe(12);
    expect(small.top).toBe(12);
  });

  // Mutation: clamp to the frame box and cover the pin.
  it('sits beside a narrow frame, inside the stage around it, and not on the pin', () => {
    // A 390px frame in an 800px stage: the frame starts 205px into the stage, the pin is 200px along the frame.
    const p = placePopover({ x: 200, y: 300, w: 344, h: 260, viewW: 800, viewH: 600, viewX: -205, viewY: -4 });
    expect(p.left).toBeGreaterThanOrEqual(200 + 16);
    expect(p.left + 344).toBeLessThanOrEqual(-205 + 800 - 12);
    const small = placePopover({ x: 40, y: 300, w: 344, h: 260, viewW: 800, viewH: 600, viewX: -205 });
    expect(small.left).toBe(40 + 16);
  });

  it('takes the side with more room when neither side has enough', () => {
    const right = placePopover({ x: 100, y: 100, w: 300, h: 100, viewW: 420, viewH: 600 });
    expect(right.left).toBeGreaterThan(100);
    const left = placePopover({ x: 320, y: 100, w: 300, h: 100, viewW: 420, viewH: 600 });
    expect(left.left + 300).toBeLessThanOrEqual(320);
  });
});
