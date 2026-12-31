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
  FLOWS_FILE, childFlows, edgeGeometry, findHere, flowById, flowLayout, holdersOf, journeys, parseFlows, pathTo, screenOf, withState,
  type Flow, type FlowFile, type FlowStep,
} from './lib/flows';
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

interface Placed { flow: Flow; step: FlowStep; x: number; y: number }

export function FlowMap({ frame, file, cam, setCam, api, fromPage, fromState, onOpen, onPages }: Props) {
  const here = useMemo(() => findHere(file, fromPage, fromState), [file, fromPage, fromState]);
  const holders = useMemo(() => holdersOf(file, here), [file, here]);
  // The open flow, as the way down from a journey. Empty is All journeys.
  const [path, setPath] = useState<string[]>(() => pathTo(file, file.flows[0].id));
  const [sheet, setSheet] = useState(false);
  const [panning, setPanning] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);
  const { w, h } = frame;
  // Wide enough for an arrow's label between two cards at the zoom that fits a flow.
  const colGap = Math.max(260, w * 0.6);
  // Room under each card for its title and caption, and above the next row for its name.
  const rowGap = Math.max(300, h * 0.9);
  const journeyGap = Math.max(420, h * 1.3);
  const open = path.length ? flowById(file, path[path.length - 1]) ?? null : null;

  // Every card on the canvas: the open flow, or each journey on a row of its own.
  const { cards, rows } = useMemo(() => {
    const shown = open ? [open] : journeys(file);
    const cards: Placed[] = [];
    const rows: { flow: Flow; y: number }[] = [];
    let y = 0;
    for (const flow of shown) {
      const at = flowLayout(flow, { w, h }, { colGap, rowGap });
      rows.push({ flow, y });
      for (const step of flow.steps) cards.push({ flow, step, x: at[step.id].x, y: at[step.id].y + y });
      const bottom = Math.max(...flow.steps.map((s) => at[s.id].y)) + h;
      y += bottom + journeyGap;
    }
    return { cards, rows };
  }, [file, path.join('/'), w, h]);

  const phone = matches(PHONE);
  // On a phone the tools sit along the bottom, so the cards keep clear of them.
  const view = () => {
    const el = canvasRef.current;
    return el ? { w: el.clientWidth, h: el.clientHeight - (phone ? 64 : 0) } : null;
  };
  const fitTo = (rects: { x: number; y: number; w: number; h: number }[], margin?: number) => {
    const v = view();
    if (!v || !rects.length) return;
    setCam(() => fitCamera(rects, v, margin ?? (phone ? 16 : 80), phone ? TOP_PHONE : TOP));
  };
  const fit = () => fitTo(cards.map((c) => ({ x: c.x, y: c.y, w, h: h + 80 })));
  const zoomBy = (k: number) => { const v = view(); if (v) setCam((c) => zoomAt(c, { x: v.w / 2, y: v.h / 2 }, c.zoom * k)); };
  const zoomTo = (z: number) => { const v = view(); if (v) setCam((c) => zoomAt(c, { x: v.w / 2, y: v.h / 2 }, z)); };
  api.current = { fit, zoomBy, zoomTo };
  useEffect(() => () => { api.current = null; }, []);

  // A new flow on the canvas is fitted, or, when Where am I asked for it, centred on your step.
  const aim = useRef<'fit' | 'here'>('fit');
  useLayoutEffect(() => {
    const mine = aim.current === 'here' && here ? cards.find((c) => c.flow.id === here.flow && c.step.id === here.step) : null;
    aim.current = 'fit';
    if (mine) {
      const v = view();
      fitTo([{ x: mine.x, y: mine.y, w, h: h + 80 }], v ? Math.max(phone ? 16 : 80, v.w * 0.2) : undefined);
    } else if (phone && cards.length > 1) {
      // A whole flow on a phone is too small to read: start on the first screen, with the next one in view at the edge.
      const first = cards.find((c) => here && c.flow.id === here.flow && c.step.id === here.step) ?? cards[0];
      fitTo([{ x: first.x, y: first.y, w, h: h + 80 }], 40);
    } else fit();
  }, [path.join('/')]);
  useWheel(canvasRef, setCam, null);

  const go = (next: string[]) => { setSheet(false); setPath(next); };
  const whereAmI = () => {
    if (!here) return;
    aim.current = 'here';
    const next = pathTo(file, here.flow);
    if (next.join('/') === path.join('/')) {
      const mine = cards.find((c) => c.flow.id === here.flow && c.step.id === here.step);
      if (mine) fitTo([{ x: mine.x, y: mine.y, w, h: h + 80 }], Math.max(phone ? 16 : 80, (view()?.w ?? 0) * 0.2));
      aim.current = 'fit';
    } else go(next);
  };

  // Escape closes the flow list, then steps up out of a sub-flow, before the view takes it to leave.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (sheet) setSheet(false);
      else if (path.length > 1) setPath(path.slice(0, -1));
      else return;
      e.preventDefault();
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, [sheet, path.join('/')]);

  // Drag anywhere to pan. A press that barely moves is a click, so the cards stay real buttons.
  const drag = useRef<null | { sx: number; sy: number; ox: number; oy: number; moved: boolean; id: number }>(null);
  const dragged = useRef(false);
  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('.flow-head, .flow-tools, .flow-side')) return;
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
    if (c.step.flow) go([...(open ? path : pathTo(file, c.flow.id)), c.step.flow]);
    else onOpen(c.step.page!, c.step.state);
  };

  const pct = Math.round(cam.zoom * 100);
  const isHere = (c: Placed) => !!here && c.flow.id === here.flow && c.step.id === here.step;
  const crumbs = path.map((id) => flowById(file, id)!).filter(Boolean);

  return html`<div class="board flow-board">
    <${FlowTree} file=${file} path=${path} holders=${holders} open=${sheet} onGo=${go} onPages=${onPages} onClose=${() => setSheet(false)} />
    <div ref=${canvasRef}
      class=${`canvas flow-canvas${panning ? ' panning' : ''}`}
      style=${{ backgroundSize: `${24 * cam.zoom}px ${24 * cam.zoom}px`, backgroundPosition: `${cam.x}px ${cam.y}px` }}
      onPointerDown=${onPointerDown} onPointerMove=${onPointerMove} onPointerUp=${onPointerUp} onPointerCancel=${onPointerUp} onClickCapture=${onClickCapture}>
      <div class="world" style=${{ transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.zoom})`, '--inv': 1 / cam.zoom }}>
        <div class=${`flow-in${w * cam.zoom < 150 ? ' small' : ''}`} key=${path.join('/') || 'all'}>
          <svg class="links flow-arrows" style=${{ overflow: 'visible', position: 'absolute', left: 0, top: 0, width: 1, height: 1 }} aria-hidden="true">
            <defs><marker id="flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" /></marker></defs>
            ${arrows(cards, w, h).map((a) => html`<path key=${a.key} d=${a.d} class=${`link${a.forward ? '' : ' back'}`} marker-end="url(#flow-arrow)" />`)}
          </svg>
          ${!open && rows.map((r) => html`<button type="button" key=${`r${r.flow.id}`} class="row-label" style=${{ left: 0, top: r.y }} onClick=${() => go(pathTo(file, r.flow.id))}>${r.flow.name}</button>`)}
          ${cards.map((c) => html`<${Card} key=${`${c.flow.id}/${c.step.id}`} frame=${frame} file=${file} c=${c} here=${isHere(c)} holds=${!!c.step.flow && holders.has(c.step.flow)} zoom=${cam.zoom} onPick=${() => pick(c)} />`)}
          ${arrows(cards, w, h).filter((a) => a.label).map((a) => html`<span key=${`l${a.key}`} class="arrow-label" style=${{ left: a.mid.x, top: a.mid.y }}>${a.label}</span>`)}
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
        <button type="button" class="btn util where" disabled=${!here} onClick=${whereAmI} title=${here ? 'Show the step you came from' : 'The page you came from is not in a flow'}><${Icon} name="pin" />Where am I</button>
        <span class="sep" aria-hidden="true"></span>
        <button type="button" class="btn icon util" aria-label="Zoom out" onClick=${() => zoomBy(0.8)}><${Icon} name="minus" /></button>
        <button type="button" class="btn util pct" aria-label=${`Zoom to 100%, now ${pct}%`} onClick=${() => zoomTo(1)}>${pct}%</button>
        <button type="button" class="btn icon util" aria-label="Zoom in" onClick=${() => zoomBy(1.25)}><${Icon} name="plus" /></button>
        <button type="button" class="btn icon util" aria-label="Fit" title="Fit (Shift 1)" onClick=${fit}><${Icon} name="fit" /></button>
      </div>
    </div>
  </div>`;
}

interface Arrow { key: string; d: string; mid: { x: number; y: number }; label?: string; forward: boolean }

function arrows(cards: Placed[], w: number, h: number): Arrow[] {
  const at = new Map(cards.map((c) => [`${c.flow.id}/${c.step.id}`, c]));
  const out: Arrow[] = [];
  for (const c of cards) {
    if (c.flow.steps[0].id !== c.step.id) continue;
    for (const [i, l] of c.flow.links.entries()) {
      const a = at.get(`${c.flow.id}/${l.from}`);
      const b = at.get(`${c.flow.id}/${l.to}`);
      if (!a || !b || a === b) continue;
      const forward = b.x > a.x;
      const g = edgeGeometry(a, b, w, h, forward);
      out.push({ key: `${c.flow.id}/${i}`, d: g.d, mid: g.mid, label: l.label, forward });
    }
  }
  return out;
}

function Card({ frame, file, c, here, holds, zoom, onPick }: { frame: Frame; file: FlowFile; c: Placed; here: boolean; holds: boolean; zoom: number; onPick: () => void }) {
  const { w, h } = frame;
  const screen = screenOf(file, c.step);
  const sub = c.step.flow ? flowById(file, c.step.flow) : null;
  const label = sub ? `Open the sub-flow ${sub.name}` : `Open ${c.step.title}`;
  return html`<div data-step=${c.step.id} class=${`frame flow-card${here ? ' here selected' : ''}${sub ? ' stack' : ''}`} style=${{ left: c.x, top: c.y, width: w, height: h }}>
    ${here && html`<span class="here-tab">You are here</span>`}
    <div class="frame-body">
      <iframe src=${withState(frameSrc(frame, screen.page), screen.state)} title=${c.step.title} loading="lazy" sandbox=${SANDBOX} tabindex="-1"></iframe>
    </div>
    <button type="button" class="card-hit" aria-label=${label} onClick=${onPick}></button>
    <div class="step-text" style=${{ width: w * zoom }}>
      <span class="step-title">${c.step.title}</span>
      ${c.step.caption && html`<span class="step-caption">${c.step.caption}</span>`}
      ${sub && html`<span class="sub-chip">${holds && html`<span class="here-dot" role="img" aria-label="Holds the step you came from"></span>`}Sub-flow, ${sub.steps.length === 1 ? '1 screen' : `${sub.steps.length} screens`}</span>`}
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
