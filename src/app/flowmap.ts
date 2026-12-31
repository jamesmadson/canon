/**
 * The flow map: a prototype's journeys, from its canon-flows.json. Each step
 * is a live preview of its screen with a title and a caption, arrows carry
 * their labels, and a step that opens a sub-flow is drawn as a stack that
 * opens in place. It takes the page map's place in the prototype view's Map
 * when the file is there and right.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import * as db from './db';
import type { Frame } from './db';
import { type Camera, fitCamera, zoomAt } from './lib/layout';
import {
  FLOWS_FILE, childFlows, edgeGeometry, findHere, flowById, holdersOf, journeys, parseFlows, pathTo, screenOf, withState, type FlowFile,
} from './lib/flows';
import { GLIDE_MS, dotStep, downGeometry, glideCamera, labelShown, placeCanvas, stackKeys, type Placed } from './lib/flowplace';
import { PHONE, matches } from './lib/phone';
import { useWheel, type MapApi } from './map';
import { html, Icon, frameSrc, SANDBOX } from './shared';

/* ── Reading the file ──────────────────────────────────────────────────── */

export type FlowsState = { status: 'none' | 'loading' } | { status: 'ok'; file: FlowFile } | { status: 'error'; error: string };

/** Read once per stored copy: a new version is a new copy with its own file. */
const cache = new Map<string, FlowsState>();
const pending = new Map<string, Promise<FlowsState>>();
export const resetFlows = () => { cache.clear(); pending.clear(); };

const textOf = (blob: Blob): Promise<string> =>
  typeof blob.text === 'function'
    ? blob.text()
    : new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error);
      r.readAsText(blob);
    });

async function readFlows(f: Frame): Promise<FlowsState> {
  const stored = await db.get<db.StoredFile>('files', `${f.id}/${FLOWS_FILE}`).catch(() => undefined);
  if (!stored) return { status: 'error', error: `${FLOWS_FILE} is missing from this copy. Add the build again.` };
  const r = parseFlows(await textOf(stored.blob), f.pages ?? [f.entry ?? 'index.html']);
  return r.ok ? { status: 'ok', file: r.file } : { status: 'error', error: r.error };
}

export function useFlows(f: Frame): FlowsState {
  const has = f.kind !== 'url' && !!f.flows;
  const k = `${f.id}:${f.rev}`;
  const [, bump] = useState(0);
  useEffect(() => {
    if (!has || cache.has(k)) return;
    let read = pending.get(k);
    if (!read) {
      read = readFlows(f)
        .catch((): FlowsState => ({ status: 'error', error: `Canon could not read ${FLOWS_FILE}. Add the build again.` }))
        .then((s) => { cache.set(k, s); pending.delete(k); return s; });
      pending.set(k, read);
    }
    let live = true;
    read.then(() => { if (live) bump((n) => n + 1); });
    return () => { live = false; };
  }, [k, has]);
  if (!has) return { status: 'none' };
  return cache.get(k) ?? { status: 'loading' };
}

/* ── The map ───────────────────────────────────────────────────────────── */

interface Props {
  frame: Frame;
  file: FlowFile;
  cam: Camera;
  setCam: (fn: (c: Camera) => Camera) => void;
  api: { current: MapApi | null };
  /** The page the person came from, and its state, for You are here. */
  fromPage?: string;
  fromState?: string;
  onOpen: (page: string, state?: string) => void;
  onPages: () => void;
}

/** Room above the cards for the heading, and beside them on a phone. */
const TOP = 150;
const TOP_PHONE = 130;

/** Motion is off when the person asks for less of it, and where there is no screen to watch (tests). */
const still = () => typeof matchMedia !== 'function' || !!matchMedia('(prefers-reduced-motion: reduce)')?.matches;
const FADE_MS = 200;
const FOLD_MS = 280;
const SPREAD_MS = 360;

type Aim = { kind: 'fit' } | { kind: 'here' } | { kind: 'from'; flow: string };
type Rect = { x: number; y: number; w: number; h: number };

export function FlowMap({ frame, file, cam, setCam, api, fromPage, fromState, onOpen, onPages }: Props) {
  const here = useMemo(() => findHere(file, fromPage, fromState), [file, fromPage, fromState]);
  const holders = useMemo(() => holdersOf(file, here), [file, here]);
  // The open flow, as the way down from a journey. Empty is All journeys.
  const [path, setPath] = useState<string[]>(() => pathTo(file, file.flows[0].id));
  const [sheet, setSheet] = useState(false);
  const [panning, setPanning] = useState(false);
  // Stacks spread out in place, by card key, and the ones moving out of or back into their stack.
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [spreading, setSpreading] = useState<string[]>([]);
  const [folding, setFolding] = useState<string[]>([]);
  const [leaving, setLeaving] = useState(false);
  const [dive, setDive] = useState<string | null>(null);
  const entered = useRef(false);
  const canvasRef = useRef<HTMLDivElement>(null);
  const camRef = useRef(cam);
  camRef.current = cam;
  const { w, h } = frame;
  // Wide enough for an arrow's label between two cards at the zoom that fits a flow.
  const gaps = { colGap: Math.max(280, w * 0.7), rowGap: Math.max(300, h * 0.9), journeyGap: Math.max(420, h * 1.3), bandGap: Math.max(360, h * 1.4) };
  const open = path.length ? flowById(file, path[path.length - 1]) ?? null : null;
  const pathKey = path.join('/');

  // Folding stacks keep their place until they are back in the stack.
  const laidOut = useMemo(() => new Set([...expanded, ...folding]), [expanded, folding]);
  const { cards, arrows, rows } = useMemo(() => placeCanvas(file, path, laidOut, { w, h }, gaps), [file, pathKey, laidOut, w, h]);
  const byKey = useMemo(() => new Map(cards.map((c) => [c.key, c])), [cards]);
  const stacks = useMemo(() => stackKeys(file, path, expanded), [file, pathKey, expanded]);
  const allOpen = stacks.length > 0 && stacks.every((k) => expanded.has(k));

  const phone = matches(PHONE);
  // On a phone the tools sit along the bottom, so the cards keep clear of them.
  const view = () => {
    const el = canvasRef.current;
    return el ? { w: el.clientWidth, h: el.clientHeight - (phone ? 64 : 0) } : null;
  };
  const rectOf = (c: Placed): Rect => ({ x: c.x, y: c.y, w, h: h + 80 });
  const camFor = (rects: Rect[], margin?: number): Camera | null => {
    const v = view();
    if (!v || !rects.length) return null;
    return fitCamera(rects, v, margin ?? (phone ? 16 : 80), phone ? TOP_PHONE : TOP);
  };

  // The camera glides on the one spring, unless motion is off. A new glide, a drag or a wheel stops the last one.
  const frameId = useRef(0);
  const stopGlide = () => cancelAnimationFrame?.(frameId.current);
  useEffect(() => stopGlide, []);
  const glide = (to: Camera | null, done?: () => void, from?: Camera) => {
    stopGlide();
    const v = view();
    if (!to) { done?.(); return; }
    if (still() || !v) { setCam(() => to); done?.(); return; }
    const start = from ?? camRef.current;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / GLIDE_MS);
      setCam(() => glideCamera(start, to, t, v));
      if (t < 1) frameId.current = requestAnimationFrame(step);
      else done?.();
    };
    frameId.current = requestAnimationFrame(step);
  };
  const fitAll = () => camFor(cards.map(rectOf));
  const fit = () => glide(fitAll());
  const zoomBy = (k: number) => { stopGlide(); const v = view(); if (v) setCam((c) => zoomAt(c, { x: v.w / 2, y: v.h / 2 }, c.zoom * k)); };
  const zoomTo = (z: number) => { stopGlide(); const v = view(); if (v) setCam((c) => zoomAt(c, { x: v.w / 2, y: v.h / 2 }, z)); };
  api.current = { fit, zoomBy, zoomTo };
  useEffect(() => () => { api.current = null; }, []);

  const hereCard = here ? cards.find((c) => c.flow.id === here.flow && c.step.id === here.step) : undefined;
  const nearHere = () => {
    const v = view();
    return hereCard ? camFor([rectOf(hereCard)], v ? Math.max(phone ? 16 : 80, v.w * 0.2) : undefined) : null;
  };

  // A new canvas: fitted at once on first paint; after that it arrives as its aim says.
  const aim = useRef<Aim>({ kind: 'fit' });
  useLayoutEffect(() => {
    const a = aim.current;
    aim.current = { kind: 'fit' };
    if (a.kind === 'here' && hereCard) { setCam(() => nearHere() ?? camRef.current); return; }
    if (a.kind === 'from') {
      // Back out of a sub-flow: start close on its stack, then pull out to the whole flow.
      const stack = cards.find((c) => !c.parent && c.step.flow === a.flow);
      const close = stack ? camFor([rectOf(stack)], 24) : null;
      if (close && !still()) {
        setCam(() => close);
        glide(fitAll(), undefined, close);
        return;
      }
    }
    if (phone && cards.length > 1) {
      // A whole flow on a phone is too small to read: start on the first screen, with the next one in view at the edge.
      const first = (hereCard && !hereCard.parent ? hereCard : null) ?? cards[0];
      const c = camFor([rectOf(first)], 40);
      if (c) setCam(() => c);
      return;
    }
    const c = fitAll();
    if (c) setCam(() => c);
  }, [pathKey]);
  useWheel(canvasRef, (fn) => { stopGlide(); setCam(fn); }, null);

  // Spreading or folding a stack ends with everything in view. On a phone that is too small to read,
  // so it shows the stack just spread and the first screens below it.
  const refit = useRef(false);
  const focusOn = useRef<string | null>(null);
  useEffect(() => {
    if (!refit.current) return;
    refit.current = false;
    const key = focusOn.current;
    focusOn.current = null;
    const stack = key ? byKey.get(key) : undefined;
    if (phone && stack) {
      const near = cards.filter((c) => c === stack || (c.parent === key && c.x <= stack.x + w));
      glide(camFor(near.map(rectOf), 40));
    } else fit();
  }, [laidOut]);

  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, fn: () => void) => { timers.current.push(setTimeout(fn, ms)); };

  const spread = (keys: string[]) => {
    const next = new Set([...expanded, ...keys]);
    refit.current = true;
    focusOn.current = keys[0] ?? null;
    setExpanded(next);
    if (!still()) {
      setSpreading(keys);
      later(SPREAD_MS + 40, () => setSpreading([]));
    }
  };
  const fold = (keys: string[]) => {
    // A stack folds with every stack spread inside it.
    const gone = [...expanded].filter((k) => keys.some((f) => k === f || k.startsWith(`${f}>`)));
    const next = new Set([...expanded].filter((k) => !gone.includes(k)));
    if (still()) {
      refit.current = true;
      setExpanded(next);
      return;
    }
    setFolding(gone);
    setExpanded(next);
    later(FOLD_MS, () => { refit.current = true; setFolding([]); });
  };
  const toggle = (key: string) => (expanded.has(key) ? fold([key]) : spread([key]));
  const toggleAll = () => {
    if (allOpen) { fold([...expanded]); return; }
    // Every stack, nested ones too: spreading one can show more.
    let keys = new Set(expanded);
    for (let n = 0; n < 12; n++) {
      const more = stackKeys(file, path, keys).filter((k) => !keys.has(k));
      if (!more.length) break;
      keys = new Set([...keys, ...more]);
    }
    spread([...keys].filter((k) => !expanded.has(k)));
  };

  /**
   * Moving to another canvas. Into a sub-flow, the camera flies into its stack
   * while the flow fades; back out, it starts on that stack and pulls out.
   * Anything else fades across.
   */
  const go = (next: string[], into?: Placed) => {
    setSheet(false);
    if (next.join('/') === pathKey) return;
    const up = next.length > 0 && next.length < path.length && next.every((id, i) => path[i] === id);
    const commit = () => {
      entered.current = true;
      if (up) aim.current = { kind: 'from', flow: path[next.length] };
      setLeaving(false);
      setDive(null);
      setPath(next);
    };
    if (still()) { commit(); return; }
    stopGlide();
    if (into) {
      setDive(into.key);
      glide(camFor([rectOf(into)], 24), commit);
    } else {
      setLeaving(true);
      later(FADE_MS, commit);
    }
  };
  const whereAmI = () => {
    if (!here) return;
    if (hereCard) { glide(nearHere()); return; }
    aim.current = { kind: 'here' };
    entered.current = true;
    setSheet(false);
    setPath(pathTo(file, here.flow));
  };

  // Escape closes the flow list, then steps up out of a sub-flow, before the view takes it to leave.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (sheet) setSheet(false);
      else if (path.length > 1) go(path.slice(0, -1));
      else return;
      e.preventDefault();
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  });

  // Drag anywhere to pan. A press that barely moves is a click, so the cards stay real buttons.
  const drag = useRef<null | { sx: number; sy: number; ox: number; oy: number; moved: boolean; id: number }>(null);
  const dragged = useRef(false);
  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('.flow-head, .flow-tools, .flow-side')) return;
    stopGlide();
    drag.current = { sx: e.clientX, sy: e.clientY, ox: cam.x, oy: cam.y, moved: false, id: e.pointerId };
    dragged.current = false;
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
    if (!d.moved) {
      d.moved = true;
      setPanning(true);
      (e.currentTarget as HTMLElement).setPointerCapture?.(d.id);
    }
    setCam((c) => ({ ...c, x: d.ox + e.clientX - d.sx, y: d.oy + e.clientY - d.sy }));
  };
  const onPointerUp = () => {
    dragged.current = !!drag.current?.moved;
    drag.current = null;
    setPanning(false);
  };
  const onClickCapture = (e: MouseEvent) => {
    if (!dragged.current) return;
    dragged.current = false;
    e.stopPropagation();
    e.preventDefault();
  };

  const pick = (c: Placed) => {
    if (c.step.flow) go([...c.trail, c.step.flow], c);
    else onOpen(c.step.page!, c.step.state);
  };

  const zoom = cam.zoom;
  const pct = Math.round(zoom * 100);
  const small = w * zoom < 150;
  const crumbs = path.map((id) => flowById(file, id)!).filter(Boolean);
  const dots = dotStep(zoom);

  // A card moving out of its stack, or back in, starts or ends on the outermost stack that is moving.
  const moving = (key: string, keys: string[]) => keys.filter((k) => key.startsWith(`${k}>`)).sort((a, b) => a.length - b.length)[0];
  const motionOf = (c: Placed) => {
    const out = moving(c.key, spreading);
    const back = out ? undefined : moving(c.key, folding);
    const from = byKey.get(out ?? back ?? '');
    if (!from) return null;
    return { cls: out ? 'unstack' : 'restack', style: { '--fx': `${from.x - c.x}px`, '--fy': `${from.y - c.y}px` } };
  };
  const bandClass = (key: string) => (moving(key, spreading) ? ' band-in' : moving(key, folding) ? ' band-out' : '');

  const drawn = arrows.flatMap((a) => {
    const A = byKey.get(a.from), B = byKey.get(a.to);
    if (!A || !B) return [];
    const g = a.kind === 'down' ? downGeometry(A, B, w, h, zoom, gaps.colGap, a.gap) : edgeGeometry(A, B, w, h, a.kind === 'side');
    return [{ ...a, ...g, name: a.label ?? `${A.step.title} to ${B.step.title}`, show: labelShown(a, zoom), cls: bandClass(a.key) }];
  });

  return html`<div class="board flow-board">
    <${FlowTree} file=${file} path=${path} holders=${holders} open=${sheet} onGo=${(p: string[]) => go(p)} onPages=${onPages} onClose=${() => setSheet(false)} />
    <div ref=${canvasRef}
      class=${`canvas flow-canvas${panning ? ' panning' : ''}`}
      style=${{ backgroundSize: `${dots}px ${dots}px`, backgroundPosition: `${cam.x}px ${cam.y}px` }}
      onPointerDown=${onPointerDown} onPointerMove=${onPointerMove} onPointerUp=${onPointerUp} onPointerCancel=${onPointerUp} onClickCapture=${onClickCapture}>
      <div class="world" style=${{ transform: `translate(${cam.x}px, ${cam.y}px) scale(${zoom})`, '--inv': 1 / zoom }}>
        <div class=${`flow-in${small ? ' small' : ''}${entered.current ? ' enter' : ''}${leaving ? ' leaving' : ''}${dive ? ' diving' : ''}`} key=${pathKey || 'all'}>
          <svg class="links flow-arrows" style=${{ overflow: 'visible', position: 'absolute', left: 0, top: 0, width: 1, height: 1 }}>
            <defs><marker id="flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" /></marker></defs>
            ${drawn.map((a) => html`<path key=${a.key} d=${a.d} class=${`link${a.kind === 'back' ? ' back' : ''}${a.kind === 'down' ? ' down' : ''}${a.cls}`} marker-end="url(#flow-arrow)" role="img" aria-label=${a.name}><title>${a.name}</title></path>`)}
          </svg>
          ${!open && rows.map((r) => html`<button type="button" key=${`r${r.flow.id}`} class="row-label" style=${{ left: 0, top: r.y }} onClick=${() => go(pathTo(file, r.flow.id))}>${r.flow.name}</button>`)}
          ${cards.map((c) => html`<${Card} key=${c.key} frame=${frame} file=${file} c=${c} here=${c === hereCard} holds=${!!c.step.flow && holders.has(c.step.flow)}
            zoom=${zoom} spread=${expanded.has(c.key)} dive=${dive === c.key} motion=${motionOf(c)} onPick=${() => pick(c)} onToggle=${() => toggle(c.key)} />`)}
          ${drawn.filter((a) => a.show).map((a) => html`<span key=${`l${a.key}`} class=${`arrow-label${a.cls}`} aria-hidden="true" style=${{ left: a.mid.x, top: a.mid.y }}>${a.label}</span>`)}
        </div>
      </div>

      <header class="flow-head">
        <button type="button" class="btn flow-menu" aria-expanded=${sheet} aria-controls="flow-side" onClick=${() => setSheet(!sheet)}><${Icon} name="filter" />Flows</button>
        ${crumbs.length > 0 && html`<nav aria-label="Breadcrumb" class="flow-crumbs">
          <button type="button" class="crumb-btn" onClick=${() => go([])}>All journeys</button>
          ${crumbs.map((f, i) => html`<span class="crumb-sep" aria-hidden="true">/</span>${i === crumbs.length - 1
            ? html`<span class="crumb-now" aria-current="page">${f.name}</span>`
            : html`<button type="button" class="crumb-btn" onClick=${() => go(path.slice(0, i + 1))}>${f.name}</button>`}`)}
        </nav>`}
        <h2>${open ? open.name : 'All journeys'}</h2>
        ${open?.summary ? html`<p>${open.summary}</p>` : !open && html`<p>${journeys(file).length === 1 ? 'One journey.' : `${journeys(file).length} journeys.`}</p>`}
      </header>

      <div class="flow-tools" role="toolbar" aria-label="Map view">
        <button type="button" class="btn util where" disabled=${!here} onClick=${whereAmI} title=${here ? 'Show the step you came from' : 'The page you came from is not in a flow'}><${Icon} name="pin" /><span class="word">Where am I</span></button>
        ${stacks.length > 0 && html`<button type="button" class="btn util all" onClick=${toggleAll} title=${allOpen ? 'Fold every sub-flow back into its stack' : 'Spread every sub-flow out in place'}><${Icon} name=${allOpen ? 'pages' : 'grid'} /><span class="word">${allOpen ? 'Collapse all' : 'Expand all'}</span></button>`}
        <span class="sep" aria-hidden="true"></span>
        <button type="button" class="btn icon util" aria-label="Zoom out" onClick=${() => zoomBy(0.8)}><${Icon} name="minus" /></button>
        <button type="button" class="btn util pct" aria-label=${`Zoom to 100%, now ${pct}%`} onClick=${() => zoomTo(1)}>${pct}%</button>
        <button type="button" class="btn icon util" aria-label="Zoom in" onClick=${() => zoomBy(1.25)}><${Icon} name="plus" /></button>
        <button type="button" class="btn icon util" aria-label="Fit" title="Fit (Shift 1)" onClick=${fit}><${Icon} name="fit" /></button>
      </div>
    </div>
  </div>`;
}

interface CardProps {
  frame: Frame; file: FlowFile; c: Placed; here: boolean; holds: boolean; zoom: number; spread: boolean; dive: boolean;
  motion: { cls: string; style: Record<string, string> } | null;
  onPick: () => void; onToggle: () => void;
}

function Card({ frame, file, c, here, holds, zoom, spread, dive, motion, onPick, onToggle }: CardProps) {
  const { w, h } = frame;
  const screen = screenOf(file, c.step);
  const sub = c.step.flow ? flowById(file, c.step.flow) : null;
  const label = sub ? `Open the sub-flow ${sub.name}` : `Open ${c.step.title}`;
  const count = sub ? (sub.steps.length === 1 ? '1 screen' : `${sub.steps.length} screens`) : '';
  return html`<div data-step=${c.step.id} class=${`frame flow-card${here ? ' here selected' : ''}${sub ? ' stack' : ''}${spread ? ' spread' : ''}${dive ? ' dive' : ''}${motion ? ` ${motion.cls}` : ''}`} style=${{ left: c.x, top: c.y, width: w, height: h, ...(motion?.style ?? {}) }}>
    ${here && html`<span class="here-tab">You are here</span>`}
    <div class="frame-body">
      <iframe src=${withState(frameSrc(frame, screen.page), screen.state)} title=${c.step.title} loading="lazy" sandbox=${SANDBOX} tabindex="-1"></iframe>
    </div>
    <button type="button" class="card-hit" aria-label=${label} onClick=${onPick}></button>
    <div class="step-text" style=${{ width: w * zoom }}>
      <span class="step-title">${c.step.title}</span>
      ${c.step.caption && html`<span class="step-caption">${c.step.caption}</span>`}
      ${sub && html`<button type="button" class="sub-chip" aria-expanded=${spread ? 'true' : 'false'} onClick=${onToggle}
        title=${spread ? `Fold the ${count} back into the stack` : `Spread the ${count} out below`}>${holds && html`<span class="here-dot" role="img" aria-label="Holds the step you came from"></span>`}Sub-flow, ${count}</button>`}
    </div>
  </div>`;
}

/** The sidebar: All journeys, each journey, and its sub-flows beneath. On a phone it is a sheet the Flows button opens. */
function FlowTree({ file, path, holders, open, onGo, onPages, onClose }: { file: FlowFile; path: string[]; holders: Set<string>; open: boolean; onGo: (p: string[]) => void; onPages: () => void; onClose: () => void }) {
  const current = path.join('/');
  const item = (id: string, trail: string[]): unknown => {
    const f = flowById(file, id)!;
    const here = [...trail, id];
    const kids = childFlows(file, id);
    return html`<li key=${here.join('/')}>
      <button type="button" aria-current=${here.join('/') === current ? 'page' : undefined} onClick=${() => onGo(here)}>
        <span class="tree-name">${f.name}</span>${holders.has(id) && html`<span class="here-dot" role="img" aria-label="Holds the step you came from"></span>`}
      </button>
      ${kids.length > 0 && html`<ul>${kids.map((k) => item(k, here))}</ul>`}
    </li>`;
  };
  return html`<aside id="flow-side" class=${`flow-side${open ? ' open' : ''}`} aria-label="Flows">
    <div class="side-head">
      <h2>Flows</h2>
      <button type="button" class="btn icon util side-close" aria-label="Close the flow list" onClick=${onClose}><${Icon} name="close" /></button>
    </div>
    <nav class="flow-tree" aria-label="Journeys">
      <ul>
        <li><button type="button" aria-current=${current === '' ? 'page' : undefined} onClick=${() => onGo([])}><span class="tree-name">All journeys</span></button></li>
        ${journeys(file).map((j) => item(j.id, []))}
      </ul>
    </nav>
    <div class="side-foot">
      <button type="button" class="btn ghost" onClick=${onPages}><${Icon} name="pages" />Pages and links</button>
    </div>
  </aside>`;
}
