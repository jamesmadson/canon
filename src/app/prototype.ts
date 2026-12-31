/**
 * The prototype view: one prototype, full size, with every control that
 * belongs to it. Home, a project, search and a link from an agent all open
 * it. The board canvas and the page map open it too, over themselves.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import * as store from './store';
import type { Frame, Note } from './db';
import { Composer, PagePins, Thread, anchorIn, notePoint, stageView, stepOpen, usePageScroll, type Draft } from './comments';
import { type Address, buildAddress, joinPath } from './lib/address';
import { leave, openHash, replaceAddress } from './lib/nav';
import { currentOf, isLocal, versionOf } from './lib/versions';
import { safeFrameUrl } from './lib/resolve';
import { FRAME_BLOCKED, clampZoom, fitZoom, neighbour, typingIn, versionTitle } from './lib/viewer';
import { BriefButton, VersionPill } from './bar';
import { MoreMenu, ZoomMenu, type MenuItem } from './menu';
import { prototypeItems } from './protomenu';
import { watchReview } from './lib/review';
import { SharePopover } from './share';
import { askRename } from './rename';
import { PageMap, START_CAMERA, type MapApi } from './map';
import { chooseView, hasMap, isMulti, takeStartPage, viewOf, type PageView } from './lib/pageview';
import { FlowMap, useFlows } from './flowmap';
import { withState } from './lib/flows';
import type { Camera } from './lib/layout';
import { record } from './lib/tester';
import { PHONE, TOUCH, matches } from './lib/phone';
import { framingTip, refusesFraming } from './lib/framing';
import { LiveToggle, ServerOff, adoptTitle, useShown } from './live';
import { addVersion, html, Icon, useStore, type Way, frameSrc, pageName, previewUrl, SANDBOX, SIZES } from './shared';

export type FullAddress = Extract<Address, { name: 'full' }>;

/** Open a prototype from anywhere in the app. Back returns to where the person was. */
export const openPrototype = (f: Pick<Frame, 'id'>) => openHash(buildAddress({ name: 'full', frame: f.id, board: null, width: null, path: null }));

/** In place of a page that says it cannot be shown inside another page. */
function Blocked({ href }: { href: string }) {
  return html`<div class="frame-blocked" role="status">
    <h2>${FRAME_BLOCKED}</h2>
    <p>Open it in a new tab. It stays saved here with its notes and${'\u00a0'}versions.</p>
    <a class="btn" href=${href} target="_blank" rel="noopener" onClick=${() => record('open_new_tab')}><${Icon} name="open" />Open in new tab</a>
    <p class="tip">${framingTip(href)}</p>
  </div>`;
}

/**
 * Above the frame of every link. Canon cannot read another site's headers, so it cannot know
 * whether a site refuses to be framed. A bar that is always there is the one answer that never lies.
 */
function LinkBar() {
  return html`<div class="link-bar" role="note">
    <p>Blank below? The site may not allow being shown here. Open it in a new${'\u00a0'}tab.</p>
  </div>`;
}

/** Whether a key press came from inside an open menu, a dialog over the view, or a menu button that is open. */
function insideMenu(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return !!target.closest('[role="menu"], [role="dialog"], [aria-haspopup][aria-expanded="true"]');
}

/** Whether a media query matches, kept current as the window changes. */
function useMedia(query: string): boolean {
  const q = typeof matchMedia === 'function' ? matchMedia(query) : null;
  const [on, setOn] = useState(!!q?.matches);
  useEffect(() => {
    if (!q) return;
    const change = () => setOn(!!q.matches);
    q.addEventListener?.('change', change);
    change();
    return () => q.removeEventListener?.('change', change);
  }, []);
  return on;
}

export function PrototypeView({ address, askUrl }: { address: FullAddress; askUrl?: () => Promise<string | null> }) {
  const s = useStore();
  const frame = s.frames.find((f) => f.id === address.frame);
  if (!s.ready) return html`<div class="main"></div>`;
  if (!frame) return html`<div class="focus"><div class="empty">That prototype is not in this browser. <a href="#/">All projects</a></div></div>`;
  return html`<${Focus} frame=${frame} address=${address} askUrl=${askUrl} onClose=${() => leave(buildAddress({ name: 'project', project: frame.projectId, tab: 'prototypes' }))} />`;
}

/**
 * With an address, the view is a link: its width, path and version live in
 * the hash and change it in place, so Back leaves the view rather than
 * stepping through widths. Without one (the page map) it keeps its own state.
 */
export function Focus({ frame, page, onClose, address, askUrl }: { frame: Frame; page?: string; onClose: () => void; address?: FullAddress; askUrl?: () => Promise<string | null> }) {
  useStore();
  const [localWidth, setLocalWidth] = useState<number | null>(frame.w);
  const [localId, setLocalId] = useState(frame.id);
  const [pg, setPg] = useState(page);
  // The state of the step a flow map opened, a query or hash the prototype reads.
  const [pgState, setPgState] = useState<string | undefined>(undefined);
  // On a prototype with flows, the map can show its pages and links instead.
  const [pagesMap, setPagesMap] = useState(false);
  const [manual, setManual] = useState<number | null>(null);
  const [room, setRoom] = useState(0);
  const [cam, setCam] = useState<Camera>(START_CAMERA);
  const [, bump] = useState(0);
  const map = useRef<MapApi | null>(null);
  const fromMap = useRef(false);
  const startPage = useRef<string | undefined>(undefined);
  const stage = useRef<HTMLDivElement>(null);
  const frameBox = useRef<HTMLDivElement>(null);
  const [stageH, setStageH] = useState(0);
  const [tool, setTool] = useState<'select' | 'comment'>('select');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [openThread, setOpenThread] = useState<string | null>(null);

  const fid = address ? frame.id : localId;
  const here = store.getState().frames.find((f) => f.id === fid) ?? frame;
  const stack = store.stackOf(here.id);
  const n = versionOf(stack, here.id);
  const total = stack.length;
  const current = total ? currentOf(stack) : here;
  // The boards that show any version of this prototype.
  const boardsHere = [...new Map(stack.flatMap((f) => store.boardsHolding(f.id)).map((b) => [b.id, b])).values()];
  const isCurrent = total < 2 || current.id === here.id;
  const width = address ? (address.width === 'fill' ? null : address.width ?? here.w) : localWidth;
  const setWidth = (w: number | null) => (address ? replaceAddress({ ...address, width: w ?? 'fill' }) : setLocalWidth(w));
  const show = (id: string) => (address ? replaceAddress({ ...address, frame: id }) : setLocalId(id));

  const shown = useShown(here);
  const multi = isMulti(here);
  const mapped = hasMap(here);
  const view: PageView = mapped ? viewOf(here) : 'page';
  const flows = useFlows(here);
  const flowView = view === 'map' && flows.status === 'ok' && !pagesMap;
  // Page and Map cross-fade when the person switches. The first paint shows at once.
  const firstView = useRef(view);
  const viewMoved = useRef(false);
  if (view !== firstView.current) viewMoved.current = true;
  const fadeIn = viewMoved.current ? ' view-fade' : '';
  const choose = (v: PageView) => { chooseView(here, v); fromMap.current = false; bump((n) => n + 1); };
  if (mapped && view === 'map' && startPage.current === undefined) startPage.current = takeStartPage(here.id) ?? '';
  // A page picked in the map opens in the page view, and Back from it returns to the map.
  const pickPage = (p: string, state?: string) => { setPg(p); setPgState(state); chooseView(here, 'page'); fromMap.current = true; bump((n) => n + 1); };
  const goBack = () => {
    if (fromMap.current && mapped && viewOf(here) === 'page') choose('map');
    else onClose();
  };
  const src = shown.show === 'live' ? shown.url : address && here.kind === 'url' ? joinPath(safeFrameUrl(here.url), address.path) : withState(frameSrc(here, pg), pgState);
  const newTab = here.kind === 'url' ? safeFrameUrl(here.url) : withState(previewUrl(here, pg), pgState);
  // The host list is checked here too, so links saved before a host joined it still get the notice.
  const known = shown.show === 'link' && here.kind === 'url' && (here.frameBlocked === true || (typeof here.url === 'string' && refusesFraming(here.url)));

  // The room the page has, so a wide page fits until the person picks a size.
  useEffect(() => {
    const el = stage.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => { setRoom(Math.max(0, el.clientWidth - (matches(PHONE) ? 16 : 40))); setStageH(Math.max(0, el.clientHeight - 16)); };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, [view]);
  const z = manual ?? fitZoom(width, room);

  // Every hint that applies goes in one line under the frame, whose room is always kept, so the frame never moves when one comes or goes.
  const wayOut = here.kind === 'url' && !known && shown.show !== 'off';
  const hints = [
    !isCurrent && `This is ${versionTitle(n, total).toLowerCase()}, not the current version. Open the version list, below, to make it the current one.`,
    address && here.kind === 'url' && !isCurrent && isLocal(here.url ?? '') && `This is localhost, so it shows what is running now, not version ${n}.`,
    view === 'map' && flows.status === 'error' && (flows.error.startsWith('canon-flows.json') ? flows.error : `canon-flows.json: ${flows.error}`),
  ].filter(Boolean);
  // The page is on screen, so there is something to pin a note on.
  const pinnable = view === 'page' && !known && shown.show !== 'off' && shown.show !== 'wait';

  // A new version of this prototype, shown as soon as it is added.
  const add = askUrl ? async (w: Way) => {
    const next = await addVersion(here, w, askUrl);
    if (!next) return;
    store.toast(`Version ${versionOf(store.stackOf(next.id), next.id)} added.`);
    show(next.id);
  } : undefined;

  const prev = neighbour(stack, here.id, -1);
  const next = neighbour(stack, here.id, 1);
  const step = (to: Frame | undefined, dir: 'prev' | 'next') => {
    if (!to) return;
    record('version_step', { dir });
    show(to.id);
  };
  const viewOf_ = useRef(view);
  viewOf_.current = view;
  const keys = useRef({ onClose: goBack, prev, next, step });
  keys.current = { onClose: goBack, prev, next, step };

  // How long the frame took to load, noted once per prototype shown. A page known to refuse framing never loads, so it is noted at once.
  const opening = useRef({ id: '', t0: 0, done: true });
  const noteOpen = (ms?: number) => {
    const o = opening.current;
    if (o.done) return;
    o.done = true;
    record('prototype_open', { kind: here.kind === 'url' ? 'link' : 'stored', blocked: known, ...(ms === undefined ? {} : { ms }) });
  };
  useEffect(() => {
    opening.current = { id: here.id, t0: performance.now(), done: false };
    if (known) noteOpen();
    return () => noteOpen();
  }, [here.id]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      // Keys inside an open menu or a dialog belong to it: arrows never step versions and Escape closes the menu first.
      if (insideMenu(e.target)) return;
      const now = keys.current;
      const p = pins.current;
      if (e.key === 'Escape') {
        if (p.draft) setDraft(null);
        else if (p.openThread) setOpenThread(null);
        else if (p.tool === 'comment') setTool('select');
        else now.onClose();
      } else if (e.key === 'c' && !typingIn(e.target) && viewOf_.current === 'page') setTool('comment');
      else if ((e.key === 'n' || e.key === 'N') && !typingIn(e.target) && viewOf_.current === 'page') p.step(e.shiftKey);
      else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !typingIn(e.target)) {
        const left = e.key === 'ArrowLeft';
        if (left ? now.prev : now.next) { e.preventDefault(); now.step(left ? now.prev : now.next, left ? 'prev' : 'next'); }
      }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);

  const zoomBy = (f: number) => setManual(clampZoom(z * f));
  const fit = () => setManual(null);
  const inner = width ? `${width}px` : `${100 / z}%`;

  // Notes: the pin tool, pins over the page and the thread, as on a board. Pins live in the page's own pixels.
  const notePage = pg ?? here.entry;
  const pageW = width ?? room / z;
  const pageH = stageH / z;
  const notes = store.notesOf(here.id, notePage).filter((n) => !n.resolved || n.id === openThread);
  const thread = store.shownNote(openThread, [here.id]);
  const threadPoint = thread ? notePoint(thread, pageW, pageH) : null;
  // How far the page is scrolled inside its frame. Notes stay in the page's own pixels; the pin layer shifts by this.
  const scroll = usePageScroll(() => frameBox.current, [here.id, view, shown.show, known, src]);
  useEffect(() => { setTool('select'); setDraft(null); setOpenThread(null); }, [here.id, notePage, view]);
  // Comments left on this prototype's review link come in as notes while it is open.
  const reviewId = here.review?.id;
  useEffect(() => (reviewId ? watchReview(here.id) : undefined), [here.id, reviewId]);
  // A link can open a note's thread, also when the view is already on that prototype. Declared after the reset above, so it wins.
  const linked = address?.note ?? null;
  const opened = useRef<{ id: string | null; seen: boolean }>({ id: null, seen: false });
  useEffect(() => {
    if (!linked) { opened.current = { id: null, seen: false }; return; }
    if (store.shownNote(linked, [here.id])?.frameId !== here.id) return;
    opened.current = { id: linked, seen: false };
    setOpenThread(linked);
  }, [linked, here.id]);
  // Once that thread is closed the link has done its job, so a reload or another version does not open it again.
  useEffect(() => {
    const o = opened.current;
    if (!o.id) return;
    if (openThread === o.id) o.seen = true;
    else if (o.seen) {
      opened.current = { id: null, seen: false };
      if (address && address.note) replaceAddress({ ...address, note: undefined });
    }
  }, [openThread, linked, here.id]);
  // N and Shift N: the next and previous open note on this page, with the stage scrolled to its pin.
  const stepNote = (back: boolean) => {
    const next = stepOpen(notes, openThread, back);
    if (!next) return;
    setDraft(null);
    setOpenThread(next.id);
    requestAnimationFrame(() => stage.current?.querySelector('.pin.active')?.scrollIntoView?.({ block: 'center', inline: 'center' }));
  };
  const pins = useRef({ tool, draft, openThread, step: stepNote });
  pins.current = { tool, draft, openThread, step: stepNote };
  const place = (e: PointerEvent) => {
    if (e.button !== 0 || tool !== 'comment') return;
    // A tap must not send mouse events after this, which would take focus from the new note's field.
    e.preventDefault();
    const box = frameBox.current;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    // The layer does not scroll with the page, so a point on it is a point in the page plus how far the page is scrolled.
    const vx = (e.clientX - r.left) / z, vy = (e.clientY - r.top) / z;
    const x = vx + scroll.x, y = vy + scroll.y;
    setOpenThread(null);
    setDraft({ frameId: here.id, page: notePage, fx: pageW ? x / pageW : 0, py: y, anchor: anchorIn(box, x, y), sx: vx * z, sy: vy * z });
  };

  // Share moves into More on a narrow window.
  const narrow = useMedia('(max-width: 1000px)');
  const [shareOpen, setShareOpen] = useState(false);
  const shareWrap = useRef<HTMLDivElement>(null);
  const moreWrap = useRef<HTMLDivElement>(null);
  const shareButton = useRef<HTMLButtonElement>(null);
  useEffect(() => setShareOpen(false), [here.id]);
  // With no C key to press, a button turns the note tool on.
  const touch = useMedia(TOUCH);
  const projectName = store.getState().projects.find((p) => p.id === here.projectId)?.name ?? 'Projects';
  const moreItems: MenuItem[] = [
    ...(address && !address.board
      ? boardsHere.map((b): MenuItem => ({ kind: 'link', icon: 'board', label: boardsHere.length > 1 ? `Show in board view: ${b.name}` : 'Show in board view', href: buildAddress({ name: 'project', project: b.projectId, tab: 'prototypes', view: 'board', board: b.id, show: here.id }) }))
      : []),
    ...(known ? [] : [{ kind: 'link', icon: 'open', label: 'Open in new tab', href: newTab, newTab: true, onSelect: () => record('open_new_tab') } as MenuItem]),
    ...(narrow && address ? [{ label: 'Share', icon: 'link', onSelect: () => setShareOpen(true) } as MenuItem] : []),
    ...prototypeItems(here, { rename: true }),
  ];
  const zoomMenu = html`<${ZoomMenu} className="zoom-float" ...${view === 'map'
    ? { zoom: cam.zoom, onOut: () => map.current?.zoomBy(0.8), onIn: () => map.current?.zoomBy(1.25), onReset: () => map.current?.zoomTo(1), onFit: () => map.current?.fit() }
    : { zoom: z, onOut: () => zoomBy(0.8), onIn: () => zoomBy(1.25), onReset: () => setManual(1), onFit: fit }} />`;
  const pageName_ = view === 'page' && pg && pg !== here.entry ? pageName(pg) : '';
  const sharePop = shareOpen && address && html`<${SharePopover} key=${here.id} frame=${here} viewLink=${location.origin + location.pathname + buildAddress(address)}
    wrap=${narrow ? null : shareWrap} back=${() => (narrow ? moreWrap.current?.querySelector<HTMLElement>('.menu-trigger') : shareButton.current)} onClose=${() => setShareOpen(false)} />`;
  return html`<div class="focus" role="region" aria-label=${here.name}>
    <div class="focus-panel">
    <div class="topbar">
      <h1 class="sr">${here.name}${pageName_ ? html`<span> · ${pageName_}</span>` : ''}${total > 1 && html`<span class="ver-title" aria-live="polite"> ${versionTitle(n, total)}</span>`}</h1>
      <div class="tb-left">
        <button type="button" class="btn back" onClick=${goBack} aria-label=${`Back to ${projectName}`} title="Back (Esc)"><${Icon} name="back" /><span class="back-name">${projectName}</span></button>
        <button type="button" class="proto-name" aria-label=${`Rename ${here.name}`} title="Rename" onClick=${() => askRename(here.id)}>${here.name}</button>
        ${pageName_ && html`<span class="proto-page">${pageName_}</span>`}
        <${VersionPill} frame=${here} stack=${stack} onShow=${show} onAdd=${add} />
      </div>
      <div class="tb-mid">
        ${mapped && html`<div class="seg" role="group" aria-label="View">
          <button type="button" aria-pressed=${view === 'page'} onClick=${() => choose('page')}>Page</button>
          <button type="button" aria-pressed=${view === 'map'} onClick=${() => choose('map')}>Map</button>
        </div>`}
        ${multi && html`<select class=${`select${view === 'map' ? ' away' : ''}`} aria-label="Page" inert=${view === 'map'} value=${pg ?? here.entry} onChange=${(e: Event) => { setPgState(undefined); setPg((e.target as HTMLSelectElement).value); }}>
          ${(here.pages ?? []).map((p) => html`<option value=${p} selected=${p === (pg ?? here.entry)}>${pageName(p)}</option>`)}
        </select>`}
        <div class=${`seg${view === 'map' ? ' away' : ''}`} role="group" aria-label="Width" inert=${view === 'map'}>
          ${SIZES.map((sz) => html`<button type="button" aria-pressed=${width === sz.w} onClick=${() => { setManual(null); setWidth(sz.w); }}>${sz.name}<span class="w"> ${sz.w}</span></button>`)}
          <button type="button" aria-pressed=${width === null} onClick=${() => { setManual(null); setWidth(null); }}>Fill</button>
        </div>
      </div>
      <div class="tb-right">
        <${LiveToggle} frame=${here} />
        <div class="share-anchor" ref=${shareWrap}>
          ${address && !narrow && html`<button type="button" ref=${shareButton} class="btn" aria-haspopup="dialog" aria-expanded=${shareOpen} onClick=${() => { setShareOpen(!shareOpen); if (shareOpen) shareButton.current?.focus(); }}><${Icon} name="link" />Share</button>`}
          ${!narrow && sharePop}
        </div>
        <div class="share-anchor" ref=${moreWrap}>
          <${MoreMenu} label=${`More actions for ${here.name}`} text="More" items=${moreItems} />
          ${narrow && sharePop}
        </div>
        <${BriefButton} frame=${here} primary />
      </div>
    </div>
    <div class="focus-main">
    ${view === 'map'
      ? html`<div class=${`focus-stage map-stage${fadeIn}`}>${flowView && flows.status === 'ok'
        ? html`<${FlowMap} key=${here.id} frame=${here} file=${flows.file} cam=${cam} setCam=${(fn: (c: Camera) => Camera) => setCam(fn)} api=${map} fromPage=${startPage.current || pg || here.entry} fromState=${startPage.current ? undefined : pgState} onOpen=${pickPage} onPages=${() => setPagesMap(true)} />`
        : flows.status === 'loading'
          ? null
          : html`<${PageMap} key=${here.id} frame=${here} cam=${cam} setCam=${(fn: (c: Camera) => Camera) => setCam(fn)} api=${map} startPage=${startPage.current || undefined} onPage=${(p: string) => pickPage(p)} onFlows=${flows.status === 'ok' ? () => setPagesMap(false) : undefined} />`}</div>`
      : html`${wayOut && html`<${LinkBar} />`}<div class=${`focus-stage${fadeIn}`} ref=${stage}>
      ${shown.show === 'off'
        ? html`<${ServerOff} url=${shown.url} />`
        : known
          ? html`<${Blocked} href=${newTab} />`
          : shown.show === 'wait'
            ? null
            : html`<div class="focus-frame" ref=${frameBox} style=${{ width: width ? `${width * z}px` : '100%' }}>
              <iframe key=${src} src=${src} title=${here.name} style=${{ width: inner, height: `${100 / z}%`, transform: `scale(${z})` }} sandbox=${SANDBOX} onLoad=${(e: Event) => { noteOpen(Math.round(performance.now() - opening.current.t0)); adoptTitle(here, e.currentTarget as HTMLIFrameElement); }}></iframe>
              <div class=${`focus-pins${tool === 'comment' ? ' placing' : ''}`} style=${{ width: inner, height: `${100 / z}%`, transform: `scale(${z})`, '--inv': 1 / z }} onPointerDown=${place}>
                <div class="pins-page" style=${{ transform: `translate(${-scroll.x}px, ${-scroll.y}px)` }}>
                  <${PagePins} notes=${notes} w=${pageW} h=${pageH} maxY=${Math.max(pageH, scroll.h)} active=${openThread} holder=${() => frameBox.current} placing=${tool === 'comment'} onOpen=${(n: Note) => { setDraft(null); setOpenThread(n.id); }} />
                  ${draft && html`<span class="pin draft" style=${{ left: (draft.fx ?? 0) * pageW, top: draft.py }}>+</span>`}
                </div>
              </div>
              ${draft && html`<${Composer} at=${draft} view=${stageView(stage.current, frameBox.current)} onCancel=${() => setDraft(null)} onSave=${async (n: Partial<Note>) => {
                await store.addNote({ boardId: address?.board ?? '', frameId: draft.frameId, page: draft.page, fx: draft.fx, py: draft.py, anchor: draft.anchor, source: 'canvas', said: '', ...n });
                setDraft(null);
                setTool('select');
                store.toast('Note added.');
              }} />`}
              ${thread && threadPoint && html`<${Thread} note=${thread} sx=${(threadPoint.x - scroll.x) * z} sy=${(Math.min(threadPoint.y, Math.max(pageH, scroll.h)) - scroll.y) * z} view=${stageView(stage.current, frameBox.current)} onClose=${() => setOpenThread(null)} />`}
            </div>`}
    </div>`}
    ${touch && pinnable && html`<div class="note-bar">
      <button type="button" class="btn note-add" aria-pressed=${tool === 'comment'} onClick=${() => { setDraft(null); setOpenThread(null); setTool(tool === 'comment' ? 'select' : 'comment'); }}><${Icon} name=${tool === 'comment' ? 'x' : 'comment'} />${tool === 'comment' ? 'Cancel note' : 'Add note'}</button>
    </div>`}
    ${!flowView && zoomMenu}
    </div>
    ${here.note && html`<p class="hint view-note view-note-text">${here.note}</p>`}
    <p class="hint view-note view-hints" role="status">${touch && tool === 'comment' && !draft ? 'Tap the prototype where the note goes.\u00a0' : ''}${hints.map((h, i) => html`${i ? ' ' : ''}${h}`)}</p>
    </div>
  </div>`;
}
