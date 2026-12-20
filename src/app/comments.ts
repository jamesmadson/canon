import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import * as store from './store';
import type { Note } from './db';
import { initials, personTone } from './lib/library';
import { anchorAt, placeAnchor, readableDoc, type Anchor, type Spot } from './lib/anchor';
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
  return html`<button class=${cls} style=${{ left, top }} title=${lost ? `${note.said} (element not found)` : note.said} aria-label=${`${comment ? `${initials(authorOf(note))}, note` : 'Note'} ${n} by ${authorOf(note)}${note.resolved ? ', resolved' : ''}${lost ? ', element not found' : ''}`}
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

/** The element under a click on a page, when the page can be read. `frameEl` holds the page's frame. */
export function anchorIn(frameEl: Element | null, x: number, y: number): Anchor | undefined {
  const doc = readableDoc(frameEl?.querySelector('iframe'));
  return (doc && anchorAt(doc, x, y)) || undefined;
}

/** The size of the view a popover must stay inside, from the element it is placed in. */
export type View = { w: number; h: number };
export const sizeOf = (el: Element | null | undefined): View => ({ w: el?.clientWidth || innerWidth, h: el?.clientHeight || innerHeight });

/** Places a popover on screen. Its size is measured after the first render; until then a guess stands in. */
function usePopover(sx: number, sy: number, view: View | undefined, guess: View, gap: number, lift: number) {
  const ref = useRef<HTMLElement>(null);
  const [size, setSize] = useState(guess);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && (el.offsetWidth !== size.w || el.offsetHeight !== size.h)) setSize({ w: el.offsetWidth, h: el.offsetHeight });
  });
  const v = view ?? { w: innerWidth, h: innerHeight };
  return { ref, style: placePopover({ x: sx, y: sy, w: size.w, h: size.h, viewW: v.w, viewH: v.h, gap, lift }) };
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
    const layer = out?.parentElement;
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
      const el = doc.elementFromPoint?.((e.clientX - r.left) / scale, (e.clientY - r.top) / scale);
      if (!el || el === doc.documentElement || el === doc.body) return hide();
      const b = el.getBoundingClientRect();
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
export function PagePins({ notes, w, h, active, onOpen, holder: holderOf, placing }: { notes: Note[]; w: number; h: number; active: string | null; onOpen: (n: Note) => void; holder?: () => Element | null; placing?: boolean }) {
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
      if (changed) redraw((v) => v + 1);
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
    return html`<${Pin} key=${n.id} n=${i + 1} note=${n} left=${p.x} top=${Math.min(p.y, h)} lost=${isLost(n)} active=${active === n.id} onOpen=${() => onOpen(n)} />`;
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

/** A thread: the first message, replies, a reply box, resolve. */
export function Thread({ note, sx, sy, view, onClose }: { note: Note; sx: number; sy: number; view?: View; onClose: () => void }) {
  const [text, setText] = useState('');
  const pop = usePopover(sx, sy, view, { w: 344, h: 260 }, 18, 24);
  const frame = store.getState().frames.find((f) => f.id === note.frameId);
  const send = async (e?: Event) => {
    e?.preventDefault();
    if (!text.trim()) return;
    await store.reply(note.id, text);
    setText('');
  };
  return html`<div ref=${pop.ref} class="thread" style=${pop.style} onPointerDown=${(e: Event) => e.stopPropagation()}>
    <div class="thread-head">
      <span class="label">Note</span>
      <span class="spacer"></span>
      <button class="btn ghost icon" title=${note.resolved ? 'Reopen' : 'Resolve'} aria-label=${note.resolved ? 'Reopen' : 'Resolve'} onClick=${() => store.setResolved(note.id, !note.resolved)}>${note.resolved ? html`<${Icon} name="refresh" />` : html`<${Icon} name="check" />`}</button>
      <button class="btn ghost icon" title="Delete thread" aria-label="Delete thread" onClick=${() => confirm('Delete this thread?') && (store.deleteNote(note.id), onClose())}><${Icon} name="trash" /></button>
      <button class="btn ghost icon" title="Close (Esc)" aria-label="Close" onClick=${onClose}><${Icon} name="x" /></button>
    </div>
    <div class="msg">
      <${Avatar} name=${authorOf(note)} />
      <div>
        <div class="msg-meta"><b>${authorOf(note)}</b><span>${ago(note.createdAt)}</span>${note.page && frame && isMulti(frame) && html`<span>${pageName(note.page)}</span>`}</div>
        <p>${note.said}</p>
        ${note.anchor && html`<p class="note-on">On <code title=${note.anchor.selector}>${note.anchor.label ?? note.anchor.selector}</code>${note.carriedFrom && html`<span>From version ${store.versionNumber(note.carriedFrom)}</span>`}${isLost(note) && html`<span>Element not found, shown where it was left</span>`}</p>`}
      </div>
    </div>
    ${(note.replies ?? []).map((r) => html`<div class="msg"><${Avatar} name=${r.author} /><div><div class="msg-meta"><b>${r.author}</b><span>${ago(r.createdAt)}</span></div><p>${r.body}</p></div></div>`)}
    ${note.resolved && html`<div class="hint" style="padding:0 2px">Resolved. Reopen to pick it back up.</div>`}
    <form class="reply" onSubmit=${send}>
      <${Avatar} name=${store.myName() || 'You'} />
      <input class="field" aria-label="Reply to this note" autocomplete="off" placeholder="Reply" value=${text} onInput=${(e: Event) => setText((e.target as HTMLInputElement).value)} />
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
