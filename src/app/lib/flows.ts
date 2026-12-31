/**
 * The flow file: canon-flows.json at the top of a prototype's build. It names
 * journeys of screens, the arrows between them and the sub-flows a step
 * opens. Canon reads it and draws the map from it. Pure, so the rules are
 * testable. A file that is wrong gives one line saying what and where.
 */
import type { Point } from './layout';
import { iaLayout } from './bundle';

export const FLOWS_FILE = 'canon-flows.json';

export interface FlowStep {
  id: string;
  title: string;
  caption?: string;
  /** A path inside the build. Absent on a step that opens a sub-flow. */
  page?: string;
  /** A query or hash added to the page, which the prototype reads to show a state. */
  state?: string;
  /** The id of the flow this step opens in place. */
  flow?: string;
}
export interface FlowLink { from: string; to: string; label?: string }
export interface Flow { id: string; name: string; summary?: string; steps: FlowStep[]; links: FlowLink[] }
export interface FlowFile { flows: Flow[] }
export type FlowsResult = { ok: true; file: FlowFile } | { ok: false; error: string };
export interface Here { flow: string; step: string }

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const q = (s: string) => `\u201c${s}\u201d`;

/** A page path as the stored copy keeps it: no leading slash, and a folder means its index.html. */
export function normalPage(path: string): string {
  let p = path.trim().replace(/^(\.\/)+/, '').replace(/^\/+/, '');
  if (p === '' || p.endsWith('/')) p += 'index.html';
  return p;
}

class Wrong extends Error {}
const wrong = (message: string): never => { throw new Wrong(message); };

/** Reads the file's text against the pages the prototype has. */
export function parseFlows(raw: string, pages: string[]): FlowsResult {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    const why = (e as Error).message.split('\n')[0].replace(/[\u2013\u2014]/g, ',');
    return { ok: false, error: `canon-flows.json is not valid JSON (${why}). Fix the file and add the build again.` };
  }
  try {
    return { ok: true, file: read(data, new Set(pages)) };
  } catch (e) {
    if (e instanceof Wrong) return { ok: false, error: e.message };
    throw e;
  }
}

function read(data: unknown, pages: Set<string>): FlowFile {
  if (!isObject(data) || !Array.isArray(data.flows)) wrong('canon-flows.json needs a flows list at its top, such as { "flows": [ ... ] }.');
  const list = (data as { flows: unknown[] }).flows;
  if (list.length === 0) wrong('canon-flows.json needs at least one flow in its flows list.');
  const ids = new Set<string>();
  const flows: Flow[] = list.map((f, i) => {
    const where = `Flow ${i + 1} in canon-flows.json`;
    if (!isObject(f)) wrong(`${where} is not an object with an id, a name and steps.`);
    const fo = f as Record<string, unknown>;
    if (!text(fo.id)) wrong(`${where} has no id. Give it one, such as "today".`);
    const id = fo.id as string;
    if (ids.has(id)) wrong(`Two flows have the id ${q(id)}. Give each flow its own id.`);
    ids.add(id);
    const at = `Flow ${q(id)}`;
    if (!text(fo.name)) wrong(`${at} has no name. Add the name people see, such as "Today".`);
    if (fo.summary !== undefined && typeof fo.summary !== 'string') wrong(`${at}: summary must be text.`);
    if (!Array.isArray(fo.steps) || fo.steps.length === 0) wrong(`${at} has no steps. Add at least one step.`);
    const stepIds = new Set<string>();
    const steps = (fo.steps as unknown[]).map((s, k) => readStep(s, k, at, stepIds, pages));
    if (fo.links !== undefined && !Array.isArray(fo.links)) wrong(`${at}: links must be a list.`);
    const links = ((fo.links as unknown[] | undefined) ?? []).map((l, k) => readLink(l, k, at, stepIds));
    return { id, name: fo.name as string, ...(typeof fo.summary === 'string' && fo.summary ? { summary: fo.summary } : {}), steps, links };
  });
  for (const f of flows) for (const s of f.steps) {
    if (s.flow !== undefined && !ids.has(s.flow)) wrong(`Flow ${q(f.id)}, step ${q(s.id)}: it opens flow ${q(s.flow)}, which the file does not have.`);
  }
  const loop = findLoop(flows);
  if (loop) wrong(`Sub-flows open each other in a loop: ${loop.join(' > ')}. A flow cannot open itself, directly or through another flow.`);
  return { flows };
}

function readStep(s: unknown, k: number, at: string, seen: Set<string>, pages: Set<string>): FlowStep {
  if (!isObject(s)) wrong(`${at}, step ${k + 1} is not an object with an id and a title.`);
  const so = s as Record<string, unknown>;
  if (!text(so.id)) wrong(`${at}, step ${k + 1} has no id.`);
  const id = so.id as string;
  if (seen.has(id)) wrong(`${at} has two steps with the id ${q(id)}. Give each step its own id.`);
  seen.add(id);
  const where = `${at}, step ${q(id)}`;
  if (!text(so.title)) wrong(`${where} has no title.`);
  if (so.caption !== undefined && typeof so.caption !== 'string') wrong(`${where}: caption must be text.`);
  const hasPage = so.page !== undefined;
  const hasFlow = so.flow !== undefined;
  if (!hasPage && !hasFlow) wrong(`${where} needs a page or a flow.`);
  if (hasPage && hasFlow) wrong(`${where} has both a page and a flow. Keep one.`);
  const out: FlowStep = { id, title: so.title as string };
  if (typeof so.caption === 'string' && so.caption) out.caption = so.caption;
  if (hasFlow) {
    if (!text(so.flow)) wrong(`${where}: flow must be the id of another flow.`);
    out.flow = so.flow as string;
  } else {
    if (typeof so.page !== 'string') wrong(`${where}: page must be a path inside the build, such as index.html.`);
    const page = normalPage(so.page as string);
    if (!pages.has(page)) wrong(`${where}: the page ${page} is not in this prototype. Check the path, or add the build that has it.`);
    out.page = page;
  }
  if (so.state !== undefined) {
    if (typeof so.state !== 'string' || !/^[?#]./.test(so.state)) wrong(`${where}: state must start with ? or #, such as ?persona=sam or #walk.`);
    if (hasFlow) wrong(`${where} opens a flow, so it cannot have a state. Put the state on a step of that flow.`);
    out.state = so.state as string;
  }
  return out;
}

function readLink(l: unknown, k: number, at: string, steps: Set<string>): FlowLink {
  const where = `${at}, link ${k + 1}`;
  if (!isObject(l)) wrong(`${where} is not an object with from and to.`);
  const lo = l as Record<string, unknown>;
  for (const end of ['from', 'to'] as const) {
    if (!text(lo[end])) wrong(`${where} has no ${end}.`);
    if (!steps.has(lo[end] as string)) wrong(`${where}: ${end} ${q(lo[end] as string)} is not a step in this flow.`);
  }
  if (lo.label !== undefined && typeof lo.label !== 'string') wrong(`${where}: label must be text.`);
  return { from: lo.from as string, to: lo.to as string, ...(typeof lo.label === 'string' && lo.label ? { label: lo.label } : {}) };
}

/** The first loop of sub-flows, as the ids along it with the first repeated at the end. */
function findLoop(flows: Flow[]): string[] | null {
  const byId = new Map(flows.map((f) => [f.id, f]));
  const done = new Set<string>();
  const walk = (id: string, path: string[]): string[] | null => {
    const at = path.indexOf(id);
    if (at >= 0) return [...path.slice(at), id];
    if (done.has(id)) return null;
    for (const s of byId.get(id)?.steps ?? []) {
      if (!s.flow) continue;
      const found = walk(s.flow, [...path, id]);
      if (found) return found;
    }
    done.add(id);
    return null;
  };
  for (const f of flows) {
    const found = walk(f.id, []);
    if (found) return found;
  }
  return null;
}

/* ── Reading a good file ────────────────────────────────────────────────── */

export const flowById = (file: FlowFile, id: string) => file.flows.find((f) => f.id === id);

/** The flows no step opens: the top of the tree, in file order. */
export function journeys(file: FlowFile): Flow[] {
  const opened = new Set(file.flows.flatMap((f) => f.steps.map((s) => s.flow).filter(Boolean)));
  return file.flows.filter((f) => !opened.has(f.id));
}

/** The sub-flows a flow's steps open, once each, in step order. */
export function childFlows(file: FlowFile, id: string): string[] {
  return [...new Set((flowById(file, id)?.steps ?? []).map((s) => s.flow).filter((x): x is string => !!x))];
}

/** The screen a step shows. A sub-flow shows its first screen. */
export function screenOf(file: FlowFile, step: FlowStep): { page: string; state?: string } {
  let s: FlowStep | undefined = step;
  for (let n = 0; s && s.flow && n < file.flows.length; n++) s = flowById(file, s.flow)?.steps[0];
  return s?.page ? { page: s.page, ...(s.state ? { state: s.state } : {}) } : { page: 'index.html' };
}

/**
 * You are here: the first step, in file order, that shows this page. A step
 * with the same state as well wins, so a step opened from the map is the one
 * marked on the way back.
 */
export function findHere(file: FlowFile, page: string | undefined, state?: string): Here | null {
  if (!page) return null;
  const p = normalPage(page);
  const all = file.flows.flatMap((f) => f.steps.map((s) => ({ f, s })));
  const hit = all.find(({ s }) => s.page === p && (s.state ?? '') === (state ?? '')) ?? all.find(({ s }) => s.page === p);
  return hit ? { flow: hit.f.id, step: hit.s.id } : null;
}

/** The flows to open, from a journey down, to reach this one. */
export function pathTo(file: FlowFile, id: string): string[] {
  const queue = journeys(file).map((f) => [f.id]);
  const seen = new Set<string>();
  while (queue.length) {
    const path = queue.shift()!;
    const last = path[path.length - 1];
    if (last === id) return path;
    if (seen.has(last)) continue;
    seen.add(last);
    for (const c of childFlows(file, last)) queue.push([...path, c]);
  }
  return [id];
}

/** Every flow that holds this step, itself or through a sub-flow. */
export function holdersOf(file: FlowFile, here: Here | null): Set<string> {
  const out = new Set<string>();
  if (!here) return out;
  const add = (id: string) => {
    if (out.has(id)) return;
    out.add(id);
    for (const f of file.flows) if (f.steps.some((s) => s.flow === id)) add(f.id);
  };
  add(here.flow);
  return out;
}

/* ── Drawing ────────────────────────────────────────────────────────────── */

/** Left to right from the first step, with the page map's layout. */
export function flowLayout(flow: Flow, size: { w: number; h: number }, gaps: { colGap: number; rowGap: number }): Record<string, Point> {
  const ids = flow.steps.map((s) => s.id);
  const edges = flow.links.map((l) => [l.from, l.to] as [string, string]);
  // Steps no link reaches follow on in file order, after the last column, rather than A to Z.
  const { positions, unlinked } = iaLayout(ids, ids[0], edges, size, gaps);
  if (unlinked.length) {
    const order = ids.filter((id) => unlinked.includes(id));
    const slots = unlinked.map((id) => positions[id]).sort((a, b) => a.y - b.y);
    order.forEach((id, i) => { positions[id] = slots[i]; });
  }
  return positions;
}

/** An arrow from one card to the next, and the point for its label. */
export function edgeGeometry(a: Point, b: Point, w: number, h: number, forward: boolean): { d: string; mid: Point } {
  if (forward) {
    const x1 = a.x + w, y1 = a.y + h / 2, x2 = b.x, y2 = b.y + h / 2;
    const k = (x2 - x1) / 2;
    return { d: `M${x1} ${y1} C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}`, mid: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 } };
  }
  const x1 = a.x + w / 2, y1 = a.y, x2 = b.x + w / 2, y2 = b.y;
  const lift = Math.max(140, Math.abs(x1 - x2) * 0.18);
  // A cubic's middle is at t = 0.5: three quarters of the way up its lift.
  return { d: `M${x1} ${y1} C${x1} ${y1 - lift} ${x2} ${y2 - lift} ${x2} ${y2}`, mid: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - lift * 0.75 } };
}

/** A page address with a step's state added: a query joins the one there, a hash goes last. */
export function withState(src: string, state: string | undefined): string {
  if (!state) return src;
  const hashAt = state.indexOf('#');
  const query = state.startsWith('?') ? (hashAt < 0 ? state.slice(1) : state.slice(1, hashAt)) : '';
  const hash = hashAt < 0 ? '' : state.slice(hashAt);
  const [base, oldHash = ''] = src.split(/#(.*)/s, 2);
  let out = base;
  if (query) out += (out.includes('?') ? '&' : '?') + query;
  return out + (hash || (oldHash ? `#${oldHash}` : ''));
}
