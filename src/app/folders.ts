/** Home: a Recent row, a Starred row when something is starred, then each project as a plain card with its latest prototype. */
import * as store from './store';
import type { Project } from './db';
import { type Card, folderLayout, folderMeta, recentCards, starredCards } from './lib/home';
import { moveSelection } from './lib/keys';
import { askProjectName } from './lib/naming';
import { StarButton, Thumb, metaOf } from './parts';
import { startDrag } from './move';
import { MoreMenu } from './menu';
import { html, Icon, go } from './shared';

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
function RecentCard({ card, prefix, project, arriving, onOpen }: { card: Card; prefix: string; project: string; arriving: boolean; onOpen: (c: Card) => void }) {
  const meta = [project, metaOf(card)].filter(Boolean).join(' · ');
  return html`<li class=${`rcard${arriving ? ' arriving' : ''}`} data-card=${card.id} draggable="true" onDragStart=${(e: DragEvent) => startDrag(e, [card.id])}>
    <button type="button" class="ropen" aria-labelledby=${`${prefix}n-${card.id}`} aria-describedby=${`${prefix}m-${card.id}`} onClick=${() => onOpen(card)}></button>
    <span class="rshot"><${Thumb} card=${card} big /></span>
    <span class="rcap"><b id=${`${prefix}n-${card.id}`}>${card.name}</b><small id=${`${prefix}m-${card.id}`}>${meta}</small></span>
    <${StarButton} card=${card} />
  </li>`;
}

function RecentRow({ title, id, cards, projectName, arriving, onOpen }: { title: string; id: string; cards: Card[]; projectName: (id: string) => string; arriving: string | null; onOpen: (c: Card) => void }) {
  return html`<section class="recent" aria-labelledby=${id}>
    <div class="fhead"><h2 id=${id}>${title}</h2></div>
    <ul class="rrow" onKeyDown=${arrowsBetween('.ropen')}>
      ${cards.map((c) => html`<${RecentCard} key=${c.id} card=${c} prefix=${id === 'recent-h' ? 'r' : 's'} project=${projectName(c.projectId)} arriving=${arriving === c.stack} onOpen=${onOpen} />`)}
    </ul>
  </section>`;
}

/* ── A project as a plain card ─────────────────────────────────────────── */
function ProjectCard({ project, cards, notes }: { project: Project; cards: Card[]; notes: number }) {
  const latest = cards[0];
  return html`<li class="pcard" data-project=${project.id}>
    <span class="pshot">${latest ? html`<${Thumb} card=${latest} big />` : html`<span class="th big" aria-hidden="true"></span>`}</span>
    <span class="pcap">
      <h3 id=${`fn-${project.id}`}>${project.name}</h3>
      <span class="fmeta" id=${`fm-${project.id}`}>${folderMeta({ prototypes: cards.length, notes })}</span>
    </span>
    <a class="fopen" href=${`#/p/${project.id}`} title=${project.name} aria-labelledby=${`fn-${project.id}`} aria-describedby=${`fm-${project.id}`}></a>
    <${MoreMenu} className="pmenu" label=${`More actions for ${project.name}`} items=${[
      { label: 'Open', icon: 'open', onSelect: () => go(`/p/${project.id}`) },
      { label: project.pinned ? 'Unpin' : 'Pin to top', icon: 'pin', onSelect: () => { void store.pinProject(project.id, !project.pinned); } },
    ]} />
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
  const starred = starredCards(cards);
  const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? '';
  const newProject = async () => {
    const made = await store.createProject();
    askProjectName(made.id);
    go(`/p/${made.id}`);
  };
  return html`<div class=${`fhome ${layout}`}>
    ${recent.length > 0 && html`<${RecentRow} title="Recent" id="recent-h" cards=${recent} projectName=${projectName} arriving=${arriving} onOpen=${onOpen} />`}
    ${starred.length > 0 && html`<${RecentRow} title="Starred" id="starred-h" cards=${starred} projectName=${projectName} arriving=${arriving} onOpen=${onOpen} />`}
    <section class="projects" aria-labelledby="projects-h">
      <div class="fhead"><h2 id="projects-h">Projects</h2></div>
      ${layout === 'empty' && html`<p class="fempty">No projects yet. Make one, or add a prototype and it gets a project of its own.</p>`}
      <ul class="fgrid">
        ${groups.map(({ project, cards: own }) => html`<${ProjectCard} key=${project.id} project=${project} cards=${own}
          notes=${store.notesInProject(project.id).filter((n) => !n.resolved).length} />`)}
        <li class="pcard newp"><button type="button" class="fnew" onClick=${newProject}><${Icon} name="plus" size=${14} /><span>New project</span></button></li>
      </ul>
    </section>
  </div>`;
}
