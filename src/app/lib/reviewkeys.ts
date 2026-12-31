/**
 * Owner keys for review links, kept in localStorage by link id. A backup and
 * a Canon folder are made from IndexedDB, so a key kept here is in neither.
 */
import * as db from '../db';
import type { Frame } from '../db';

const PREFIX = 'canon-review-key:';

/** False when the browser would not keep it. */
export function keepOwnerKey(linkId: string, ownerKey: string): boolean {
  try {
    localStorage.setItem(PREFIX + linkId, ownerKey);
    return true;
  } catch {
    return false;
  }
}

export function ownerKeyOf(linkId: string): string | null {
  try {
    return localStorage.getItem(PREFIX + linkId);
  } catch {
    return null;
  }
}

export function dropOwnerKey(linkId: string): void {
  try {
    localStorage.removeItem(PREFIX + linkId);
  } catch {
    // A key for an ended link opens nothing.
  }
}

/** Moves keys saved on prototype records by earlier versions. A key that can't be kept stays where it is. */
export async function moveOwnerKeys(): Promise<void> {
  try {
    for (const frame of await db.getAll<Frame>('frames')) {
      if (!frame.review?.ownerKey) continue;
      const { ownerKey, ...review } = frame.review;
      if (keepOwnerKey(review.id, ownerKey)) await db.put('frames', { ...frame, review });
    }
  } catch (err) {
    console.warn('Canon: review link keys could not be moved.', err);
  }
}
