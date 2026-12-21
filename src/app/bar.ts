/** The prototype view's shared parts: the Brief button, the version pill and the older action group. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import * as store from './store';
import type { Frame } from './db';
import { html, Icon, WayButtons, type Way } from './shared';
import { currentOf, versionOf } from './lib/versions';
import { neighbour, versionPill, versionRows } from './lib/viewer';
import { record } from './lib/tester';
import { MoveMenu, useDismiss } from './move';
import { archiveWithToast } from './protomenu';

const NONE = 'select a prototype first';

/**
 * The Brief toggle and its popover, a note on the prototype for the person and their agent. In the
 * prototype view it is the one solid button (primary) and always shows its word.
 */
export function BriefButton({ frame, primary = false, compact = false }: { frame: Frame | undefined; primary?: boolean; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const live = useRef({ open, draft });
  live.current = { open, draft };

  // A different prototype closes the note and keeps what was typed for the one it belonged to.
  useEffect(() => {
    const id = frame?.id;
    const saved = frame?.note ?? '';
    return () => {
      if (id && live.current.open && live.current.draft !== saved) void store.setNote(id, live.current.draft.trim());
      setOpen(false);
    };
  }, [frame?.id]);
  useEffect(() => { if (open) field.current?.focus(); }, [open]);

  const name = frame?.name ?? '';
  const noteText = frame?.note ?? '';
  const toggleNote = () => {
    if (!frame) return;
    if (open) return close(true);
    setDraft(noteText);
    setOpen(true);
  };
  const close = (save: boolean) => {
    if (save && frame && draft.trim() !== noteText) { void store.setNote(frame.id, draft.trim()); record('note_save', { length: draft.trim().length }); }
    setOpen(false);
    button.current?.focus();
  };
  const word = primary ? 'Brief' : compact ? null : html`<span class="lbl lbl-note">Brief</span>`;
  return html`<div class="bar-note">
      <button type="button" ref=${button} class=${`btn vb-note${primary ? ' primary' : compact ? ' icon' : ''}`} disabled=${!frame} aria-expanded=${open} aria-haspopup="dialog" aria-label=${frame ? `Brief for your agent, ${name}${noteText ? ', has text' : ''}` : `Brief for your agent: ${NONE}`} title=${frame ? 'Brief for your agent' : `Brief for your agent: ${NONE}`} onClick=${toggleNote}>
        <${Icon} name="note" />${word}${noteText && html`<i class="badge" aria-hidden="true"></i>`}
      </button>
      ${open && frame && html`<div class="bar-pop" role="dialog" aria-label=${`Brief for your agent, ${name}`}>
        <label class="sr" for="proto-note">Brief for your agent, ${name}</label>
        <textarea id="proto-note" ref=${field} class="field" rows="4" placeholder="A note on this prototype, for you and your agent" value=${draft}
          onInput=${(e: Event) => setDraft((e.target as HTMLTextAreaElement).value)}
          onKeyDown=${(e: KeyboardEvent) => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
            else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); close(true); }
          }}></textarea>
        <div class="row"><button type="button" class="btn ghost" onClick=${() => close(false)}>Cancel</button><button type="button" class="btn" onClick=${() => close(true)}>Save</button></div>
      </div>`}
    </div>`;
}

/**
 * Brief, Star, Move and Archive for a prototype, with whatever the caller puts between Star and Archive.
 * Each has a word beside its icon unless compact. The accessible name and the tooltip stay either way.
 */
export function PrototypeActions({ frame, compact = false, children }: { frame: Frame | undefined; compact?: boolean; children?: ComponentChildren }) {
  const star = () => { if (!frame) return; record('star', { on: !frame.starred }); void store.setStarred(frame.id, !frame.starred); };
  const archive = () => { if (frame) void archiveWithToast(frame); };

  const name = frame?.name ?? '';
  const starred = !!frame?.starred;
  const archived = !!frame?.archived;
  const word = (text: string, cls: string) => (compact ? null : html`<span class=${`lbl ${cls}`}>${text}</span>`);
  return html`<div class="bar-group" role="group" aria-label="Prototype">
    <${BriefButton} frame=${frame} compact=${compact} />
    <button type="button" class=${`btn vb-star${compact ? ' icon' : ''}`} disabled=${!frame} aria-pressed=${starred} aria-label=${frame ? `${starred ? 'Starred' : 'Star'}, ${name}` : `Star: ${NONE}`} title=${frame ? (starred ? 'Starred' : 'Star') : `Star: ${NONE}`} onClick=${star}><${Icon} name="star" fill=${starred} />${word(starred ? 'Starred' : 'Star', 'lbl-star')}</button>
    ${children}
    <button type="button" class=${`btn vb-archive${compact ? ' icon' : ''}`} disabled=${!frame} aria-pressed=${archived} aria-label=${frame ? `${archived ? 'Archived' : 'Archive'}, ${name}` : `Archive: ${NONE}`} title=${frame ? (archived ? 'Archived' : 'Archive') : `Archive: ${NONE}`} onClick=${archive}><${Icon} name="archive" />${word(archived ? 'Archived' : 'Archive', 'lbl-archive')}</button>
    ${!compact && frame && html`<${MoveButton} frame=${frame} />`}
  </div>`;
}

/** Move: opens the project picker above the bar. Its word drops just after Archive's does. */
function MoveButton({ frame }: { frame: Frame }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useDismiss(open, () => setOpen(false), wrap, button);
  useEffect(() => setOpen(false), [frame.id]);
  return html`<div class="bar-note" ref=${wrap}>
    <button type="button" ref=${button} class="btn vb-move" aria-expanded=${open} aria-haspopup="dialog" aria-label=${`Move ${frame.name} to a project`} title="Move to project" onClick=${() => setOpen(!open)}><${Icon} name="move" /><span class="lbl lbl-move">Move</span></button>
    ${open && html`<div class="bar-pop move-pop" role="dialog" aria-label=${`Move ${frame.name} to a project`}><${MoveMenu} ids=${[frame.id]} onDone=${() => setOpen(false)} /></div>`}
  </div>`;
}

export function ZoomControls({ zoom, onOut, onIn, onReset, onFit }: { zoom: number; onOut?: () => void; onIn?: () => void; onReset?: () => void; onFit: () => void }) {
  const pct = `${Math.round(zoom * 100)}%`;
  return html`<div class="bar-group zoom-group" role="group" aria-label="Zoom">
    ${onOut && html`<button type="button" class="btn icon" aria-label="Zoom out" title="Zoom out (-)" onClick=${onOut}><${Icon} name="minus" /></button>`}
    <button type="button" class="btn zoom" aria-label=${`Zoom ${pct}${onReset ? ', press for 100%' : ', press to fit'}`} title=${onReset ? 'Zoom to 100%' : 'Fit (Shift+1)'} onClick=${onReset ?? onFit}>${pct}</button>
    ${onIn && html`<button type="button" class="btn icon" aria-label="Zoom in" title="Zoom in (+)" onClick=${onIn}><${Icon} name="plus" /></button>`}
    <button type="button" class="btn icon" aria-label="Fit everything" title="Fit everything (Shift+1)" onClick=${onFit}><${Icon} name="fit" /></button>
  </div>`;
}

/**
 * The version pill: "Version 3 of 3", beside the prototype's name, on a prototype with one version
 * too, so people learn where its history lives. It opens a menu: Previous and Next version (when
 * there are several), then the versions newest first with the one on screen checked and each row's
 * date. Choosing a row shows it. Making one the current version is a separate action, so looking
 * never changes what Home and the project show.
 */
export function VersionPill({ frame, stack, onShow, onAdd, now }: { frame: Frame; stack: Frame[]; onShow: (id: string) => void; onAdd?: (w: Way) => void; now?: number }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = stack.length ? stack : [frame];
  const total = list.length;
  const many = total > 1;
  const current = currentOf(list);
  const n = Math.max(versionOf(list, frame.id), 1);
  const pill = versionPill(n, total, frame.createdAt, now);
  const rows = versionRows(list, frame.id, current.id, now);
  const close = (refocus: boolean) => { setOpen(false); if (refocus) button.current?.focus(); };
  useDismiss(open, () => setOpen(false), wrap, button);

  // Open on the checked row, so Up and Down start from the version on screen.
  useEffect(() => {
    const node = wrap.current;
    if (!open || !node) return;
    const items = () => Array.from(node.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([disabled])'));
    (node.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]') ?? items()[0])?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Tab') { setOpen(false); return; }
      const all = items();
      const at = all.indexOf(document.activeElement as HTMLElement);
      const next = e.key === 'ArrowDown' ? Math.min(at + 1, all.length - 1) : e.key === 'ArrowUp' ? Math.max(at - 1, 0) : e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : -1;
      if (next < 0) return;
      e.preventDefault();
      all[next]?.focus();
    };
    node.addEventListener('keydown', onKey);
    return () => node.removeEventListener('keydown', onKey);
  }, [open]);
  useEffect(() => () => setOpen(false), [frame.id]);

  const pick = (id: string) => {
    close(true);
    if (id === frame.id) return;
    onShow(id);
  };
  const step = (to: Frame | undefined, dir: 'prev' | 'next') => {
    close(true);
    if (!to) return;
    record('version_step', { dir });
    onShow(to.id);
  };
  const prev = neighbour(list, frame.id, -1);
  const next = neighbour(list, frame.id, 1);
  const label = `Versions of ${frame.name}, ${pill.title.toLowerCase()}, ${pill.date}`;
  return html`<div class="vb-ver" role="group" aria-label="Versions">
    <div class="bar-note vpill-wrap" ref=${wrap}>
      <button type="button" ref=${button} class="btn vpill" aria-haspopup="menu" aria-expanded=${open} aria-label=${label} title="Versions"
        onClick=${() => { if (!open) record('versions_menu'); setOpen(!open); }}
        onKeyDown=${(e: KeyboardEvent) => { if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !open) { e.preventDefault(); setOpen(true); } }}>
        <span class="vt">${pill.title}</span><${Icon} name="chevron" size=${14} />
      </button>
      ${open && html`<div class="bar-pop versions-pop" role="menu" aria-label=${`Versions of ${frame.name}`}>
        ${many && html`<div class="vstep">
          <button type="button" role="menuitem" class="vrow vrow-act" disabled=${!prev} onClick=${() => step(prev, 'prev')}><${Icon} name="back" />Previous version</button>
          <button type="button" role="menuitem" class="vrow vrow-act" disabled=${!next} onClick=${() => step(next, 'next')}><span class="next-ic"><${Icon} name="back" /></span>Next version</button>
        </div>
        <div role="separator" class="vsep"></div>`}
        <div role="group" aria-label="Versions, newest first">
          ${rows.map((r) => html`<button type="button" key=${r.id} role="menuitemradio" class="vrow" aria-checked=${r.shown} aria-label=${r.label} onClick=${() => pick(r.id)}>
            <span class="vrow-text"><span class="vrow-title">${r.title}${r.current && html`<span class="vrow-cur">Current</span>`}</span><span class="vrow-meta">${r.meta}</span></span>
            <span class="vrow-ck" aria-hidden="true"><${Icon} name="check" size=${14} /></span>
          </button>`)}
        </div>
        ${many && current.id !== frame.id && html`<div role="separator" class="vsep"></div>
          <button type="button" role="menuitem" class="vrow vrow-act" onClick=${() => { record('make_current'); void store.makeCurrent(frame.id); store.toast(`Version ${n} is now the current version.`); close(true); }}>Make version ${n} the current version</button>`}
        ${onAdd && html`<div class="vsep" role="separator"></div>
          <div class="add-version" role="group" aria-label="Add a version"><p class="hint" aria-hidden="true">Add a version</p><${WayButtons} pick=${(w: Way) => { close(false); onAdd(w); }} /></div>`}
      </div>`}
    </div>
  </div>`;
}
