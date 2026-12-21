import type { VNode } from 'preact';
import { MoreMenu, type MenuItem } from './menu';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import * as store from './store';
import type { Note } from './db';
import { initials, personTone } from './lib/library';
import { anchorAt, elementAtPage, pageRect, placeAnchor, readableDoc, type Anchor, type Spot } from './lib/anchor';
import { placePopover } from './lib/place';
import { isMulti } from './lib/pageview';
import { html, Icon, ago, pageName } from './shared';

/** Where a new thread will go, plus where on screen to open the composer. */
export type Draft = { frameId?: string; page?: string; fx?: number; py?: number; anchor?: Anchor; wx?: number; wy?: number; sx: number; sy: number };

export const isComment = (n: Note) => n.kind === 'comment';
const authorOf = (n: Note) => n.author || 'You';

export const Avatar = ({ name, size = 22 }: { name: string; size?: number }) =>
  html`<span class=${`avatar${personTone(name) === 'pin' ? ' alt' : ''}`} style=${{ width: size, height: size, fontSize: size * 0.42 }}>${initials(name)}</span>`;

/** Comments are round with the author's initials, Figma style; older notes without an author are numbered. */
export function Pin({ n, note, left, top, active, lost, onOpen }: { n: number; note: Note; left: number; top: number; active?: boolean; lost?: boolean; onOpen: () => void }) {
  const comment = isComment(note);
  const cls = `pin${comment ? ` comment${personTone(authorOf(note)) === 'pin' ? ' alt' : ''}` : ''}${note.source === 'preview' && !comment ? ' from-preview' : ''}${note.resolved ? ' resolved' : ''}${lost ? ' lost' : ''}${active ? ' active' : ''}`;
  return html`<button class=${cls} style=${{ left, top }} title=${lost ? `${note.said} (element not found)` : note.said} data-note=${note.id} aria-label=${`${comment ? `${initials(authorOf(note))}, note` : 'Note'} ${n} by ${authorOf(note)}${note.resolved ? ', resolved' : ''}${lost ? ', element not found' : ''}`}
    onPointerDown=${(e: Event) => { e.stopPropagation(); onOpen(); }}>${comment ? initials(authorOf(note)) : n}${(note.replies?.length ?? 0) > 0 && html`<i>${note.replies!.length + 1}</i>`}</button>`;
}

/* ── Notes on an element ───────────────────────────────────────────────── */
// Where each anchored note was last found on its page, or false when its element is gone.
// Keyed by version and note, since a carried note shows on more than one version.
const found = new Map<string, Spot | false>();
const spotKey = (n: Note) => `${n.frameId}:${n.id}`;

/** Where a note sits on its page, in the page's pixels: on its element when found, else where it was left. */
export function notePoint(n: Note, w: number, h: number): Spot {
  const spot = found.get(spotKey(n));
  if (spot) return spot;
  return { x: (n.fx ?? 0) * w, y: Math.min(store.noteY(n, h), h) };
}
export const isLost = (n: Note) => found.get(spotKey(n)) === false;
// A thread is drawn apart from the pins, so it hears when a page finishes loading and a note's element is found or lost.
const foundWatchers = new Set<() => void>();
function useFoundChanges() {
  const [, bump] = useState(0);
  useEffect(() => {
    const again = () => bump((v) => v + 1);
    foundWatchers.add(again);
    return () => { foundWatchers.delete(again); };
  }, []);
}

/** The element under a click on a page, when the page can be read. `frameEl` holds the page's frame. */
export function anchorIn(frameEl: Element | null, x: number, y: number): Anchor | undefined {
  const doc = readableDoc(frameEl?.querySelector('iframe'));
  return (doc && anchorAt(doc, x, y)) || undefined;
}

/** The size of the view a popover must stay inside, from the element it is placed in. */
export type View = { w: number; h: number; x?: number; y?: number };
export const sizeOf = (el: Element | null | undefined): View => ({ w: el?.clientWidth || innerWidth, h: el?.clientHeight || innerHeight });
/** The stage around a frame, as a view in the frame's own coordinates, so a popover can sit beside a narrow frame. */
export const stageView = (stage: Element | null | undefined, frame: Element | null | undefined): View => {
  if (!stage || !frame) return sizeOf(frame);
  const s = stage.getBoundingClientRect(), f = frame.getBoundingClientRect();
  return { w: stage.clientWidth || innerWidth, h: stage.clientHeight || innerHeight, x: s.left - f.left, y: s.top - f.top };
};

/** Places a popover on screen. Its size is measured after the first render; until then a guess stands in. */
function usePopover(sx: number, sy: number, view: View | undefined, guess: View, gap: number, lift: number) {
  const ref = useRef<HTMLElement>(null);
  const [size, setSize] = useState(guess);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && (el.offsetWidth !== size.w || el.offsetHeight !== size.h)) setSize({ w: el.offsetWidth, h: el.offsetHeight });
  });
  // The popover grows when a message is edited or the reply field gets taller, with no render of its own to measure on.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => setSize((was) => (was.w === el.offsetWidth && was.h === el.offsetHeight ? was : { w: el.offsetWidth, h: el.offsetHeight })));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const v = view ?? { w: innerWidth, h: innerHeight };
  return { ref, style: placePopover({ x: sx, y: sy, w: size.w, h: size.h, viewW: v.w, viewH: v.h, viewX: v.x, viewY: v.y, gap, lift }) };
}

/**
 * How far the page inside a frame is scrolled, and how tall it is, in the page's own pixels. Notes are kept
 * in those pixels on every view; a view whose frame scrolls inside itself shifts its pin layer by this.
 */
export type PageScroll = { x: number; y: number; h: number };
const NO_SCROLL: PageScroll = { x: 0, y: 0, h: 0 };
export function usePageScroll(holder: () => Element | null, deps: unknown[]): PageScroll {
  const [scroll, setScroll] = useState(NO_SCROLL);
  useEffect(() => {
    const box = holder();
    if (!box) return setScroll(NO_SCROLL);
    let frame: HTMLIFrameElement | null = null;
    let view: Window | null = null;
    const read = () => {
      const doc = readableDoc(frame);
      const next = doc ? { x: doc.defaultView?.scrollX ?? 0, y: doc.defaultView?.scrollY ?? 0, h: doc.documentElement.scrollHeight } : NO_SCROLL;
      setScroll((was) => (was.x === next.x && was.y === next.y && was.h === next.h ? was : next));
    };
    const attach = () => {
      view?.removeEventListener('scroll', read);
      view = readableDoc(frame)?.defaultView ?? null;
      view?.addEventListener('scroll', read, { passive: true });
      read();
    };
    const bind = () => {
      const next = box.querySelector('iframe');
      if (next === frame) return;
      frame?.removeEventListener('load', attach);
      view?.removeEventListener('scroll', read);
      frame = next;
      frame?.addEventListener('load', attach);
      attach();
    };
    bind();
    const watch = new MutationObserver(bind);
    watch.observe(box, { childList: true, subtree: true });
    return () => { watch.disconnect(); frame?.removeEventListener('load', attach); view?.removeEventListener('scroll', read); };
  }, deps);
  return scroll;
}

/**
 * While the pin tool is on, an outline around the element under the pointer, so the person sees what
 * a note will attach to. It sits in the pins layer, so it moves with the page's own pixels, and is left
 * out when the page can't be read.
 */
function HoverOutline({ on, holder }: { on: boolean; holder?: () => Element | null }) {
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const out = box.current;
    // The layer that gets the pointer: the pins layer itself, which does not move when the page scrolls inside it.
    const layer = out?.closest<HTMLElement>('.focus-pins') ?? out?.parentElement;
    if (!on || !out || !layer) return;
    let raf = 0;
    let last: PointerEvent | null = null;
    const hide = () => { out.hidden = true; };
    const draw = () => {
      raf = 0;
      const e = last;
      const doc = readableDoc((holder?.() ?? layer).querySelector('iframe'));
      const frame = doc?.defaultView?.frameElement as HTMLElement | null | undefined;
      if (!e || !doc || !frame) return hide();
      const r = frame.getBoundingClientRect();
      const scale = frame.offsetWidth ? r.width / frame.offsetWidth : 1;
      // The pointer is over the frame's window; the page's own pixels start where the page is scrolled to.
      const sx = doc.defaultView?.scrollX ?? 0, sy = doc.defaultView?.scrollY ?? 0;
      const el = elementAtPage(doc, (e.clientX - r.left) / scale + sx, (e.clientY - r.top) / scale + sy);
      if (!el) return hide();
      const b = pageRect(doc, el);
      Object.assign(out.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
      out.hidden = false;
    };
    const move = (e: PointerEvent) => { last = e; if (!raf) raf = requestAnimationFrame(draw); };
    const leave = () => { last = null; hide(); };
    layer.addEventListener('pointermove', move);
    layer.addEventListener('pointerleave', leave);
    return () => {
      layer.removeEventListener('pointermove', move);
      layer.removeEventListener('pointerleave', leave);
      if (raf) cancelAnimationFrame(raf);
      hide();
    };
  }, [on]);
  return html`<span ref=${box} class="pin-outline" hidden aria-hidden="true"></span>`;
}

/**
 * The pins on one page. Anchored notes are placed on their element once the
 * page has loaded, and again whenever the page inside is swapped. The pins find
 * the page's iframe in their parent, or in `holder` when they sit beside it.
 */
export function PagePins({ notes, w, h, active, onOpen, holder: holderOf, placing, maxY }: { notes: Note[]; w: number; h: number; active: string | null; onOpen: (n: Note) => void; holder?: () => Element | null; placing?: boolean; maxY?: number }) {
  const probe = useRef<HTMLSpanElement>(null);
  const [, redraw] = useState(0);
  const key = notes.map((n) => n.id).join();
  useEffect(() => {
    const holder = holderOf?.() ?? probe.current?.parentElement;
    if (!holder) return;
    let frame: HTMLIFrameElement | null = null;
    const place = () => {
      const doc = readableDoc(frame);
      if (!doc) return;
      let changed = false;
      for (const n of notes) {
        if (!n.anchor) continue;
        const spot = placeAnchor(doc, n.anchor) ?? false;
        const was = found.get(spotKey(n));
        if (spot === false ? was !== false : !was || was.x !== spot.x || was.y !== spot.y) { found.set(spotKey(n), spot); changed = true; }
      }
      if (changed) { redraw((v) => v + 1); foundWatchers.forEach((w) => w()); }
    };
    const bind = () => {
      const next = holder.querySelector('iframe');
      if (next === frame) return;
      frame?.removeEventListener('load', place);
      frame = next;
      frame?.addEventListener('load', place);
      place();
    };
    bind();
    const watch = new MutationObserver(bind);
    watch.observe(holder, { childList: true, subtree: true });
    return () => { watch.disconnect(); frame?.removeEventListener('load', place); };
  }, [key]);
  return html`<span ref=${probe} hidden></span><${HoverOutline} on=${!!placing} holder=${holderOf} />${notes.map((n, i) => {
    const p = notePoint(n, w, h);
    return html`<${Pin} key=${n.id} n=${i + 1} note=${n} left=${p.x} top=${Math.min(p.y, maxY ?? h)} lost=${isLost(n)} active=${active === n.id} onOpen=${() => onOpen(n)} />`;
  })}`;
}

/** New note. */
export function Composer({ at, view, onCancel, onSave }: { at: Draft; view?: View; onCancel: () => void; onSave: (n: Pick<Note, 'said' | 'kind' | 'author'>) => void }) {
  const [body, setBody] = useState('');
  const pop = usePopover(at.sx, at.sy, view, { w: 324, h: 150 }, 16, 20);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => field.current?.focus({ preventScroll: true }), []);
  const me = store.myName();
  const submit = (e?: Event) => {
    e?.preventDefault();
    if (!body.trim()) return;
    onSave({ kind: 'comment', author: me || 'You', said: body.trim() });
  };
  return html`<form ref=${pop.ref} class="composer" style=${pop.style} onSubmit=${submit} onPointerDown=${(e: Event) => e.stopPropagation()}>
    ${at.anchor?.label && html`<p class="composer-on" title=${at.anchor.selector}>On ${at.anchor.label}</p>`}
    <div class="row" style="flex-wrap:nowrap;align-items:flex-start">
      <${Avatar} name=${me || 'You'} />
      <textarea ref=${field} class="field" rows="3" aria-label="Add a note" placeholder="Add a note" value=${body}
        onInput=${(e: Event) => setBody((e.target as HTMLTextAreaElement).value)}
        onKeyDown=${(e: KeyboardEvent) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), submit())}></textarea>
    </div>
    <div class="row"><span class="hint" style="margin-right:auto">Enter to post</span><button type="button" class="btn ghost" onClick=${onCancel}>Cancel</button><button class="btn primary" disabled=${!body.trim()}>Post</button></div>
  </form>`;
}

/**
 * The next open note after `current`, or the one before it with `back`, in the order the pins are
 * numbered. Resolved notes are skipped, and the ends wrap round. A note carried onto a later version
 * appears once.
 */
export function stepOpen(notes: Note[], current: string | null, back = false): Note | null {
  const all = notes.filter((n, i) => notes.findIndex((m) => m.id === n.id) === i);
  if (!all.some((n) => !n.resolved)) return null;
  const at = all.findIndex((n) => n.id === current);
  const dir = back ? -1 : 1;
  let i = at < 0 ? (back ? 0 : -1) : at;
  for (let k = 0; k < all.length; k++) {
    i = (i + dir + all.length) % all.length;
    if (!all[i].resolved) return all[i];
  }
  return null;
}

const MAX_REPLY_LINES = 6;
const sendsOn = (e: KeyboardEvent) => e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229;

/**
 * One message in a thread. Replies you wrote have a quiet inline Edit. The first message sets
 * `editable` to false, puts its actions in `head`, and is edited from the thread's More menu
 * through `editing` and `onEditing`; focus then returns to that More button.
 */
function Message({ author, at, editedAt, body, mine, onSave, page, below, head, editable = true, editing: editingProp, onEditing }: { author: string; at: number; editedAt?: number; body: string; mine: boolean; onSave: (body: string) => void; page?: string; below?: unknown; head?: VNode; editable?: boolean; editing?: boolean; onEditing?: (on: boolean) => void }) {
  const [own, setOwn] = useState(false);
  const editing = editingProp ?? own;
  const setEditing = (on: boolean) => { setOwn(on); onEditing?.(on); };
  const [draft, setDraft] = useState(body);
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (editing) { setDraft(body); const el = field.current; el?.focus({ preventScroll: true }); el?.setSelectionRange(el.value.length, el.value.length); } }, [editing]);
  // Back from the edit field, focus returns to what opened it: the Edit button, or the More button.
  const editBtn = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  useEffect(() => {
    if (wasEditing.current && !editing) (editable ? editBtn.current : root.current?.querySelector<HTMLElement>('.msg-meta .more'))?.focus({ preventScroll: true });
    wasEditing.current = editing;
  }, [editing]);
  const save = () => { if (!draft.trim()) return; if (draft.trim() !== body) onSave(draft); setEditing(false); };
  return html`<div class="msg" ref=${root}><${Avatar} name=${author} /><div class="msg-main">
    <div class="msg-meta"><b>${author}</b><span>${ago(at)}</span>${editedAt && html`<span>edited</span>`}${page && html`<span>${page}</span>`}${editable && mine && !editing && html`<button ref=${editBtn} type="button" class="msg-edit" onClick=${() => setEditing(true)}>Edit</button>`}${head}</div>
    ${editing
      ? html`<textarea ref=${field} class="field msg-field" rows="2" aria-label="Edit message" value=${draft}
          onInput=${(e: Event) => setDraft((e.target as HTMLTextAreaElement).value)}
          onKeyDown=${(e: KeyboardEvent) => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setEditing(false); }
            else if (sendsOn(e)) { e.preventDefault(); save(); }
          }}></textarea>
        <div class="row msg-actions"><span class="hint" style="margin-right:auto">Enter to save, Esc to cancel</span><button type="button" class="btn ghost" onClick=${() => setEditing(false)}>Cancel</button><button type="button" class="btn" disabled=${!draft.trim()} onClick=${save}>Save</button></div>`
      : html`<p>${body}</p>`}
    ${below}
  </div></div>`;
}

/** "3", "3 and 4", "3, 4 and 5". */
const listed = (ns: number[]) => (ns.length < 2 ? `${ns[0]}` : `${ns.slice(0, -1).join(', ')} and ${ns[ns.length - 1]}`);

/** For a carried note: the version it was left on, what came after, and a way back to it. */
function CarriedLine({ note }: { note: Note }) {
  const left = store.versionNumber(note.carriedFrom!);
  const here = store.versionNumber(note.frameId!);
  const added: number[] = [];
  for (let n = left + 1; n <= here; n++) added.push(n);
  const since = added.length ? ` ${added.length === 1 ? 'Version' : 'Versions'} ${listed(added)} ${added.length === 1 ? 'was' : 'were'} added since.` : '';
  return html`<p class="note-carried">Left on version ${left}.${since} <a href=${`#/f/${note.carriedFrom}/full?note=${note.id}`}>See version ${left}</a></p>`;
}

/** A thread: the first message, replies, a reply box, resolve. */
export function Thread({ note, sx, sy, view, onClose }: { note: Note; sx: number; sy: number; view?: View; onClose: () => void }) {
  const [text, setText] = useState('');
  const [editingFirst, setEditingFirst] = useState(false);
  useFoundChanges();
  const pop = usePopover(sx, sy, view, { w: 344, h: 260 }, 18, 24);
  const frame = store.getState().frames.find((f) => f.id === note.frameId);
  const me = store.myName() || 'You';
  const box = useRef<HTMLTextAreaElement>(null);
  // The reply field grows with what is typed, up to six lines, then scrolls.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    const line = parseFloat(getComputedStyle(el).lineHeight) || 20;
    const pad = el.offsetHeight - el.clientHeight;
    el.style.height = `${Math.min(el.scrollHeight + pad, line * MAX_REPLY_LINES + 14)}px`;
  }, [text]);
  const send = async (e?: Event) => {
    e?.preventDefault();
    if (!text.trim()) return;
    await store.reply(note.id, text);
    setText('');
  };
  const toggle = () => {
    void store.setResolved(note.id, !note.resolved);
    if (!note.resolved) store.toast('Resolved', { label: 'Undo', run: () => { void store.setResolved(note.id, false); } });
  };
  const remove = async () => { const gone = store.deleteNote(note.id); onClose(); await gone; requestAnimationFrame(() => document.querySelector<HTMLElement>('.toast-act')?.focus()); };
  const menu: MenuItem[] = [
    ...(authorOf(note) === me ? [{ label: 'Edit', onSelect: () => setEditingFirst(true) }] : []),
    { label: 'Delete', onSelect: () => { void remove(); } },
  ];
  return html`<div ref=${pop.ref} class="thread" style=${pop.style} onPointerDown=${(e: Event) => e.stopPropagation()}>
    <${Message} author=${authorOf(note)} at=${note.createdAt} editedAt=${note.editedAt} body=${note.said} mine=${authorOf(note) === me} onSave=${(b: string) => store.editNote(note.id, b)}
      editable=${false} editing=${editingFirst} onEditing=${setEditingFirst}
      head=${html`<span class="msg-head"><${MoreMenu} label="More actions for this note" items=${menu} /><button type="button" class="btn ghost" onClick=${toggle}>${note.resolved ? 'Reopen' : 'Resolve'}</button><button type="button" class="btn ghost icon" title="Close (Esc)" aria-label="Close" onClick=${onClose}><${Icon} name="x" /></button></span>`}
      page=${note.page && frame && isMulti(frame) ? pageName(note.page) : undefined}
      below=${note.anchor && html`<p class="note-on">On ${note.anchor.label ? html`<span class="note-label" title=${note.anchor.selector}>${note.anchor.label}</span>` : html`<code title=${note.anchor.selector}>${note.anchor.selector}</code>`}${isLost(note) && html`<span>Element not found, shown where it was left</span>`}</p>`} />
    ${note.carriedFrom && html`<${CarriedLine} note=${note} />`}
    ${(note.replies ?? []).map((r) => html`<${Message} key=${r.id} author=${r.author} at=${r.createdAt} editedAt=${r.editedAt} body=${r.body} mine=${r.author === me} onSave=${(b: string) => store.editReply(note.id, r.id, b)} />`)}
    ${note.resolved && html`<div class="hint" style="padding:0 2px">Resolved. Reopen to pick it back up.</div>`}
    <form class="reply" onSubmit=${send}>
      <textarea ref=${box} class="field" rows="1" aria-label="Reply to this note" placeholder="Reply" value=${text}
        onInput=${(e: Event) => setText((e.target as HTMLTextAreaElement).value)}
        onKeyDown=${(e: KeyboardEvent) => { if (sendsOn(e)) { e.preventDefault(); void send(); } }}></textarea>
      <button class="btn primary" disabled=${!text.trim()}>Reply</button>
    </form>
  </div>`;
}

/** The comments sidebar: every thread on this surface, open first. */
export function CommentsPanel({ notes, onPick, onClose }: { notes: Note[]; onPick: (n: Note) => void; onClose: () => void }) {
  const [show, setShow] = useState<'open' | 'resolved'>('open');
  const list = notes.filter((n) => (show === 'open' ? !n.resolved : n.resolved)).sort((a, b) => b.createdAt - a.createdAt);
  const frames = store.getState().frames;
  return html`<aside class="inspector" onPointerDown=${(e: Event) => e.stopPropagation()}>
    <div class="insp-sec" style="flex-direction:row;align-items:center">
      <div class="label" style="flex:1">Notes</div>
      <div class="seg"><button aria-pressed=${show === 'open'} onClick=${() => setShow('open')}>Open</button><button aria-pressed=${show === 'resolved'} onClick=${() => setShow('resolved')}>Resolved</button></div>
      <button class="btn ghost icon" onClick=${onClose} title="Close" aria-label="Close notes"><${Icon} name="x" /></button>
    </div>
    <div class="insp-sec" style="border:0;gap:8px">
      ${list.length === 0 && html`<p class="hint" style="margin:0">${show === 'open' ? 'No open threads. Press C and click anywhere to start one.' : 'Nothing resolved yet.'}</p>`}
      ${list.map((n) => {
        const f = frames.find((x) => x.id === n.frameId);
        return html`<button class="thread-row" onClick=${() => onPick(n)}>
          <${Avatar} name=${authorOf(n)} />
          <span class="thread-row-body">
            <span class="msg-meta"><b>${authorOf(n)}</b><span>${ago(n.createdAt)}</span></span>
            <span class="thread-row-text">${n.said}</span>
            <span class="faint" style="font-size:var(--fs-meta)">${f ? f.name : 'On the canvas'}${(n.replies?.length ?? 0) > 0 ? ` · ${n.replies!.length} ${n.replies!.length === 1 ? 'reply' : 'replies'}` : ''}</span>
          </span>
        </button>`;
      })}
    </div>
  </aside>`;
}
