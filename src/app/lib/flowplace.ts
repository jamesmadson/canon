/**
 * Where everything on a flow map's canvas goes: the open flow (or every
 * journey), and the sub-flows a person has spread out under their stacks.
 * Also the small rules the canvas follows as it zooms: when an arrow's label
 * has room, how far apart the dots are, and how the camera glides. Pure, so
 * the rules are testable.
 */
import type { Camera, Point } from './layout';
import { edgeGeometry, flowById, flowLayout, journeys, pathTo, type Flow, type FlowFile, type FlowStep } from './flows';

export interface Placed {
  /** Unique on the canvas: a sub-flow spread under a stack has its parent's key in front of its own. */
  key: string;
  flow: Flow;
  step: FlowStep;
  x: number;
  y: number;
  /** The stack this card was spread out of, if any. */
  parent?: string;
  /** The flows to open, from a journey down, to reach this card's flow. */
  trail: string[];
}

export interface PlacedArrow {
  key: string;
  kind: 'side' | 'back' | 'down';
  from: string;
  to: string;
  label?: string;
  /** The free room the label has, in world units: across for side, above for back, down for down. */
  gap: number;
  /** The band this arrow belongs to, for arrows inside or into a spread sub-flow. */
  parent?: string;
}

export interface Gaps { colGap: number; rowGap: number; journeyGap: number }

/** Every card and arrow on the canvas for this path, with these stacks spread out. */
export function placeCanvas(file: FlowFile, path: string[], expanded: Set<string>, size: { w: number; h: number }, gaps: Gaps) {
  const cards: Placed[] = [];
  const arrows: PlacedArrow[] = [];
  const rows: { flow: Flow; y: number }[] = [];
  const open = path.length ? flowById(file, path[path.length - 1]) : undefined;

  /** Places a flow with its top left at (ox, oy). Returns the bottom of everything placed. */
  const place = (flow: Flow, ox: number, oy: number, prefix: string, trail: string[], parent: string | undefined, depth: number): number => {
    const at = flowLayout(flow, size, { colGap: gaps.colGap, rowGap: gaps.rowGap });
    const keyOf = (id: string) => `${prefix}${flow.id}/${id}`;
    const mine: Placed[] = flow.steps.map((step) => ({ key: keyOf(step.id), flow, step, x: ox + at[step.id].x, y: oy + at[step.id].y, parent, trail }));
    cards.push(...mine);
    flow.links.forEach((l, i) => {
      const a = at[l.from], b = at[l.to];
      if (!a || !b || l.from === l.to) return;
      const forward = b.x > a.x;
      arrows.push({
        key: `${prefix}${flow.id}#${i}`, kind: forward ? 'side' : 'back', from: keyOf(l.from), to: keyOf(l.to), label: l.label,
        gap: forward ? b.x - (a.x + size.w) : Math.max(140, Math.abs(a.x - b.x) * 0.18), parent,
      });
    });
    let bottom = oy + Math.max(...flow.steps.map((s) => at[s.id].y)) + size.h;
    // A sub-flow cannot hold itself (the file is checked for loops), so depth only guards against a bad caller.
    if (depth > 12) return bottom;
    for (const c of [...mine].sort((p, q) => p.x - q.x)) {
      if (!c.step.flow || !expanded.has(c.key)) continue;
      const sub = flowById(file, c.step.flow);
      if (!sub) continue;
      const top = bottom + gaps.rowGap;
      const subPrefix = `${c.key}>`;
      const end = place(sub, c.x, top, subPrefix, [...trail, sub.id], c.key, depth + 1);
      arrows.push({ key: `${c.key}>down`, kind: 'down', from: c.key, to: `${subPrefix}${sub.id}/${sub.steps[0].id}`, label: sub.name, gap: gaps.rowGap, parent: c.key });
      bottom = end;
    }
    return bottom;
  };

  if (open) place(open, 0, 0, '', path, undefined, 0);
  else {
    let y = 0;
    for (const j of journeys(file)) {
      rows.push({ flow: j, y });
      y = place(j, 0, y, '', pathTo(file, j.id), undefined, 0) + gaps.journeyGap;
    }
  }
  return { cards, arrows, rows };
}

/** The stacks on the canvas, in order, nested ones once the stack above them is spread out. */
export function stackKeys(file: FlowFile, path: string[], expanded: Set<string>): string[] {
  return placeCanvas(file, path, expanded, { w: 100, h: 100 }, { colGap: 10, rowGap: 10, journeyGap: 10 }).cards.filter((c) => c.step.flow).map((c) => c.key);
}

/* ── Labels ────────────────────────────────────────────────────────────── */

/** About how wide an arrow label is on screen: 13px Geist, plus its padding. */
export const labelWidth = (label: string) => label.length * 6.9 + 20;

const lines = (text: string, perChar: number, widthPx: number) => Math.max(1, Math.ceil((text.length * perChar) / Math.max(40, widthPx)));

/** About how tall the text under a card is on screen, wrapped at widthPx. */
export function textHeight(step: { title: string; caption?: string }, widthPx: number, chip: boolean): number {
  return 12 + 22 * lines(step.title, 8.4, widthPx) + (step.caption ? 2 + 18 * lines(step.caption, 6.9, widthPx) : 0) + (chip ? 30 : 0);
}

/**
 * Whether an arrow's label fits in the room it has at this zoom. A label that
 * does not fit is left off the canvas and stays the arrow's name.
 */
export function labelShown(a: { kind: PlacedArrow['kind']; gap: number; label?: string; textPx?: number }, zoom: number): boolean {
  if (!a.label) return false;
  const room = a.gap * zoom;
  if (a.kind === 'side') return room >= labelWidth(a.label) + 24;
  if (a.kind === 'back') return room * 0.75 >= 32;
  return room - (a.textPx ?? 0) >= 40;
}

/** The line of a downward arrow: from the parent card's bottom, near its right edge, clear of the text, into the first screen below. */
export function downGeometry(a: Point, b: Point, w: number, h: number, zoom: number, textPx: number): { d: string; mid: Point } {
  const x = a.x + w - Math.min(w / 2, 16 / zoom);
  const y1 = a.y + h, y2 = b.y;
  const below = y1 + textPx / zoom;
  return { d: `M${x} ${y1} L${x} ${y2}`, mid: { x, y: below + (y2 - below) / 2 } };
}

/* ── Dots ──────────────────────────────────────────────────────────────── */

/** The dot spacing on screen: 24px at 100%, following the zoom, doubled or halved to stay between 18 and 48. */
export function dotStep(zoom: number): number {
  let s = 24 * zoom;
  if (!(s > 0)) return 24;
  while (s < 18) s *= 2;
  while (s > 48) s /= 2;
  return s;
}

/* ── The camera glide ──────────────────────────────────────────────────── */

/**
 * Canon's one spring (D-114), the same curve as --ease-glide in
 * src/styles/global.css: a damped spring over 360ms that peaks 4.6% past its
 * target and settles. Sampled here because the camera moves in script.
 */
const SPRING = [0, 0.088, 0.277, 0.489, 0.68, 0.83, 0.934, 0.999, 1.033, 1.045, 1.044, 1.037, 1.027, 1.018, 1.01, 1.005, 1.001, 0.999, 0.998, 0.998, 1];
export const GLIDE_MS = 360;

export function glideEase(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const f = t * (SPRING.length - 1);
  const i = Math.floor(f);
  return SPRING[i] + (SPRING[i + 1] - SPRING[i]) * (f - i);
}

/** The camera part of the way from a to b: the point in the middle of the view travels, the zoom changes by ratio. */
export function glideCamera(a: Camera, b: Camera, t: number, view: { w: number; h: number }): Camera {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const e = glideEase(t);
  const ca = { x: (view.w / 2 - a.x) / a.zoom, y: (view.h / 2 - a.y) / a.zoom };
  const cb = { x: (view.w / 2 - b.x) / b.zoom, y: (view.h / 2 - b.y) / b.zoom };
  const zoom = a.zoom * Math.pow(b.zoom / a.zoom, e);
  const cx = ca.x + (cb.x - ca.x) * e, cy = ca.y + (cb.y - ca.y) * e;
  return { zoom, x: view.w / 2 - cx * zoom, y: view.h / 2 - cy * zoom };
}

export { edgeGeometry };
