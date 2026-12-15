/**
 * A dropped or picked prototype whose name is already taken in its project:
 * which prototype it matches, what to ask, and who asks. Pure apart from the
 * asker, so the rules are testable without a browser.
 */
import type { Board, Frame, Placement, Project } from '../db';
import { currentOf, stacks } from './versions';

export type SameNameChoice = 'version' | 'both' | 'cancel';

export interface SameNameMatch {
  /** The version that shows now. The new one stacks onto its prototype. */
  frame: Frame;
  /** The number the new version would get. */
  next: number;
  /** More than one prototype in the project has this name. */
  several: boolean;
}

const key = (name: string) => name.trim().toLowerCase();

/** The prototype in this project with the same name, case aside. Archived ones never match; of several, the one changed last. */
export function sameNameMatch(frames: Frame[], projectId: string, name: string): SameNameMatch | null {
  const want = key(name);
  if (!want) return null;
  const found = stacks(frames.filter((f) => f.projectId === projectId))
    .map((stack) => ({ stack, current: currentOf(stack) }))
    .filter(({ current }) => !current.archived && key(current.name) === want);
  if (!found.length) return null;
  const changed = (s: Frame[]) => Math.max(...s.map((f) => f.updatedAt));
  const best = found.reduce((a, b) => (changed(b.stack) > changed(a.stack) ? b : a));
  return { frame: best.current, next: best.stack.length + 1, several: found.length > 1 };
}

export interface SameNameQuestion { name: string; where: string; next: number; several: boolean }

/** What the dialog says. When several match, the board names which one is meant. */
export function sameNameQuestion(m: SameNameMatch, projects: Project[], boards: Board[], placements: Placement[]): SameNameQuestion {
  const project = projects.find((p) => p.id === m.frame.projectId)?.name ?? 'this project';
  const spot = m.several ? placements.find((pl) => pl.frameId === m.frame.id) : undefined;
  const board = spot ? boards.find((b) => b.id === spot.boardId)?.name : undefined;
  return { name: m.frame.name, where: board ? `on ${board} in ${project}` : `in ${project}`, next: m.next, several: m.several };
}

/* The app mounts one dialog that answers. Without it, a same name files as a separate prototype. */
type Asker = (q: SameNameQuestion) => Promise<SameNameChoice>;
let asker: Asker | null = null;

export function setSameNameAsker(fn: Asker | null) { asker = fn; }
export const askSameName = (q: SameNameQuestion): Promise<SameNameChoice> => (asker ? asker(q) : Promise.resolve('both'));
