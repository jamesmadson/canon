/** Home as folders: a Recent row of the prototypes changed last, then each project as a folder with its prototypes peeking out. */
import { useEffect, useRef, useState } from 'preact/hooks';
import * as store from './store';
import type { Project } from './db';
import { type Card, folderLayout, folderMeta, recentCards } from './lib/home';
import { moveSelection } from './lib/keys';
import { askProjectName } from './lib/naming';
import { StarButton, Thumb, metaOf } from './parts';
import { startDrag, useDismiss, useMenuKeys } from './move';
import { html, Icon, go } from './shared';

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Left and right arrows, Home and End move between the cards of a row, so a long row is quick to cross by keyboard. */
const STEP: Record<string, string> = { ArrowRight: 'ArrowDown', ArrowLeft: 'ArrowUp', Home: 'Home', End: 'End' };
function arrowsBetween(selector: string) {
  return (e: KeyboardEvent) => {
    const t = e.target as HTMLElement;
    const key = STEP[e.key];
    if (!key || !t.matches?.(selector)) return;
    const items = Array.from((e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>(selector));
    e.preventDefault();
    items[moveSelection(items.indexOf(t), items.length, key)]?.focus();
  };
}

/* ── Recent ────────────────────────────────────────────────────────────── */
function RecentCard({ card, project, arriving, onOpen }: { card: Card; project: string; arriving: boolean; onOpen: (c: Card) => void }) {
  const meta = [project, metaOf(card)].filter(Boolean).join(' · ');
  return html`<li class=${`rcard${arriving ? ' arriving' : ''}`} data-card=${card.id} draggable="true" onDragStart=${(e: DragEvent) => startDrag(e, [card.id])}>
    <button type="button" class="ropen" aria-labelledby=${`rn-${card.id}`} aria-describedby=${`rm-${card.id}`} onClick=${() => onOpen(card)}></button>
    <span class="rshot"><${Thumb} card=${card} big /></span>
    <span class="rcap"><b id=${`rn-${card.id}`}>${card.name}</b><small id=${`rm-${card.id}`}>${meta}</small></span>
    <${StarButton} card=${card} />
  </li>`;
}

function RecentRow({ cards, projectName, arriving, onOpen }: { cards: Card[]; projectName: (id: string) => string; arriving: string | null; onOpen: (c: Card) => void }) {
  const row = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const measure = () => setEdge({ start: el.scrollLeft <= 1, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 });
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    ro?.observe(el);
    return () => { el.removeEventListener('scroll', measure); ro?.disconnect(); };
  }, [cards.length]);
  const page = (dir: 1 | -1) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: reduced() ? 'auto' : 'smooth' });
  const scrolls = !(edge.start && edge.end);
  return html`<section class="recent" aria-labelledby="recent-h">
    <div class="fhead">
      <h2 id="recent-h">Recent</h2>
      ${scrolls && html`<span class="rscroll">
        <button type="button" class="ibtn" aria-label="Scroll Recent left" disabled=${edge.start} onClick=${() => page(-1)}><${Icon} name="back" size=${14} /></button>
        <button type="button" class="ibtn fwd" aria-label="Scroll Recent right" disabled=${edge.end} onClick=${() => page(1)}><${Icon} name="back" size=${14} /></button>
      </span>`}
    </div>
    <ul class="rrow" ref=${row} data-start=${edge.start} data-end=${edge.end} onKeyDown=${arrowsBetween('.ropen')}>
      ${cards.map((c) => html`<${RecentCard} key=${c.id} card=${c} project=${projectName(c.projectId)} arriving=${arriving === c.stack} onOpen=${onOpen} />`)}
    </ul>
  </section>`;
}

/* ── A project as a folder ─────────────────────────────────────────────── */
function FolderMenu({ project }: { project: Project }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useDismiss(open, () => setOpen(false), wrap, button);
  useMenuKeys(open, wrap);
  return html`<div class=${`fmenu${open ? ' open' : ''}`} ref=${wrap}>
    <button type="button" ref=${button} class="more" aria-haspopup="menu" aria-expanded=${open} aria-label=${`More actions for ${project.name}`} onClick=${() => setOpen(!open)}><${Icon} name="more" size=${16} /></button>
    ${open && html`<div class="menu rowmenu-pop" role="menu" aria-label=${project.name}>
      <p class="fmenu-name" role="presentation">${project.name}</p>
      <button type="button" role="menuitem" onClick=${() => { setOpen(false); go(`/p/${project.id}`); }}><${Icon} name="open" />Open</button>
      <button type="button" role="menuitem" onClick=${() => { setOpen(false); void store.pinProject(project.id, !project.pinned); }}><${Icon} name="pin" />${project.pinned ? 'Unpin' : 'Pin to top'}</button>
    </div>`}
  </div>`;
}

function Folder({ project, cards, notes, live }: { project: Project; cards: Card[]; notes: number; live: number }) {
  // The newest prototype sits on top of the stack, so it is drawn last.
  const sheets = cards.slice(0, 3).reverse();
  return html`<li class="folder" data-project=${project.id}>
    <span class="fback" aria-hidden="true"></span>
    <span class="fwell" aria-hidden="true">
      ${sheets.map((c, i) => {
        const depth = sheets.length - i;
        return html`<span class=${`sheet s${depth}`} key=${c.id}>${depth <= live ? html`<${Thumb} card=${c} big />` : null}</span>`;
      })}
    </span>
    <span class="ffront">
      <h3 id=${`fn-${project.id}`}>${project.name}</h3>
      <span class="fmeta" id=${`fm-${project.id}`}>${folderMeta({ prototypes: cards.length, notes })}</span>
    </span>
    <a class="fopen" href=${`#/p/${project.id}`} title=${project.name} aria-labelledby=${`fn-${project.id}`} aria-describedby=${`fm-${project.id}`}></a>
    <${FolderMenu} project=${project} />
  </li>`;
}

/* ── The view ──────────────────────────────────────────────────────────── */
export interface FolderHomeProps {
  groups: { project: Project; cards: Card[] }[];
  cards: Card[];
  projects: Project[];
  onOpen: (c: Card) => void;
  arriving: string | null;
}

export function FolderHome({ groups, cards, projects, onOpen, arriving }: FolderHomeProps) {
  const layout = folderLayout(groups.length);
  const recent = recentCards(cards);
  const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? '';
  const newProject = async () => {
    const made = await store.createProject();
    askProjectName(made.id);
    go(`/p/${made.id}`);
  };
  // Live pictures cost a page each: a roomy folder shows three, a dense one only its top sheet.
  const live = layout === 'dense' ? 1 : 3;
  return html`<div class=${`fhome ${layout}`}>
    ${recent.length > 0 && html`<${RecentRow} cards=${recent} projectName=${projectName} arriving=${arriving} onOpen=${onOpen} />`}
    <section class="projects" aria-labelledby="projects-h">
      <div class="fhead"><h2 id="projects-h">Projects</h2></div>
      ${layout === 'empty' && html`<p class="fempty">No projects yet. Make one, or add a prototype and it gets a project of its own.</p>`}
      <ul class="fgrid">
        ${groups.map(({ project, cards: own }) => html`<${Folder} key=${project.id} project=${project} cards=${own} live=${live}
          notes=${store.notesInProject(project.id).filter((n) => !n.resolved).length} />`)}
        <li class="folder newp"><button type="button" class="fnew" onClick=${newProject}><${Icon} name="plus" size=${14} /><span>New project</span></button></li>
      </ul>
    </section>
  </div>`;
}
