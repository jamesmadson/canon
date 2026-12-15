/**
 * What the search palette lists. Before anything is typed it offers a way in:
 * notes still waiting on a reply, recent prototypes, projects and a few
 * actions. Typing searches prototypes first, then projects and actions.
 * Kept pure so tests can check it without a browser.
 */
import type { Frame, Note, Project } from '../db';
import type { Card } from './home';
import { searchCards } from './search';
import { orderProjects } from './projects';

export type ActionId = 'new-project' | 'theme' | 'starred';
export interface Action { id: ActionId; title: string; meta?: string }

export type PaletteRow =
  | { kind: 'proto'; key: string; card: Card }
  | { kind: 'note'; key: string; note: Note; frame: Frame }
  | { kind: 'project'; key: string; project: Project; count: number }
  | { kind: 'action'; key: string; action: Action };

export interface PaletteGroup { name: string; rows: PaletteRow[]; found?: number }

export interface PaletteInput {
  query: string;
  cards: Card[];
  projects: Project[];
  notes: Note[];
  frames: Frame[];
  projectName: (id: string) => string;
  /** Whether the app shows dark right now, so the theme action can say where it goes. */
  dark: boolean;
  /** How many prototype results to show while searching; Infinity once Show all is pressed. */
  cap: number;
}

export const RECENT_MAX = 5;
export const ATTENTION_MAX = 4;
export const PROJECTS_MAX = 5;

const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** Every word typed starts a word in the text. */
export const matches = (text: string, query: string) => {
  const have = words(text);
  const want = words(query);
  return want.length > 0 && want.every((q) => have.some((w) => w.startsWith(q)));
};

export function actionsFor(dark: boolean): Action[] {
  return [
    { id: 'new-project', title: 'New project' },
    { id: 'theme', title: 'Switch theme', meta: dark ? 'To light' : 'To dark' },
    { id: 'starred', title: 'Show starred prototypes' },
  ];
}

/** Notes on a prototype that are still open and have no reply yet, newest first. Archived prototypes are left out. */
export function waitingNotes(notes: Note[], frames: Frame[]): { note: Note; frame: Frame }[] {
  const byId = new Map(frames.map((f) => [f.id, f]));
  return notes
    .filter((n) => !n.resolved && !(n.replies && n.replies.length) && n.frameId && n.said.trim())
    .map((note) => ({ note, frame: byId.get(note.frameId!) }))
    .filter((x): x is { note: Note; frame: Frame } => !!x.frame && !x.frame.archived)
    .sort((a, b) => b.note.createdAt - a.note.createdAt);
}

const protoRows = (cards: Card[]): PaletteRow[] => cards.map((card) => ({ kind: 'proto', key: `p:${card.id}`, card }));
const projectRows = (projects: Project[], cards: Card[]): PaletteRow[] =>
  projects.map((project) => ({ kind: 'project', key: `j:${project.id}`, project, count: cards.filter((c) => c.projectId === project.id && !c.archived).length }));
const noteRows = (list: { note: Note; frame: Frame }[]): PaletteRow[] => list.map(({ note, frame }) => ({ kind: 'note', key: `n:${note.id}`, note, frame }));
const actionRows = (list: Action[]): PaletteRow[] => list.map((action) => ({ kind: 'action', key: `a:${action.id}`, action }));

/** The groups to show, in order, with empty groups left out. */
export function paletteGroups(p: PaletteInput): PaletteGroup[] {
  const q = p.query.trim();
  const actions = actionsFor(p.dark);
  if (!q) {
    return [
      { name: 'Needs attention', rows: noteRows(waitingNotes(p.notes, p.frames).slice(0, ATTENTION_MAX)) },
      { name: 'Recent prototypes', rows: protoRows(searchCards(p.cards, '', p.projectName, RECENT_MAX)) },
      { name: 'Projects', rows: projectRows(orderProjects(p.projects).slice(0, PROJECTS_MAX), p.cards) },
      { name: 'Actions', rows: actionRows(actions) },
    ].filter((g) => g.rows.length);
  }
  const found = searchCards(p.cards, q, p.projectName, Infinity);
  return [
    { name: 'Prototypes', rows: protoRows(found.slice(0, p.cap)), found: found.length },
    { name: 'Projects', rows: projectRows(orderProjects(p.projects).filter((j) => matches(j.name, q)), p.cards) },
    { name: 'Actions', rows: actionRows(actions.filter((a) => matches(a.title, q))) },
  ].filter((g) => g.rows.length);
}
