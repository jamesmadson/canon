/**
 * Open notes left on an element in an earlier version of a prototype are shown
 * on its later versions too. Kept pure so the store and the agent bridge share it.
 */
import type { Frame, Note } from '../db';
import { stackKey } from './versions';

/**
 * Each carried note is a copy for display: it keeps its id, so replies and
 * resolving reach the note itself, and frameId names this version while
 * carriedFrom names the version it was left on. A note on the old entry page
 * lands on the new entry page.
 */
export function carriedOnto(frames: Frame[], notes: Note[], frame: Frame): Note[] {
  const key = stackKey(frame);
  const earlier = frames.filter((f) => f.id !== frame.id && stackKey(f) === key && f.createdAt < frame.createdAt);
  return earlier.flatMap((old) =>
    notes
      .filter((n) => n.frameId === old.id && n.anchor && !n.resolved && n.wx === undefined)
      .map((n) => {
        const left = n.page ?? old.entry;
        return { ...n, frameId: frame.id, page: left === old.entry ? frame.entry : left, carriedFrom: old.id };
      }),
  );
}
