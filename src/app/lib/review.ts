/**
 * Review links (D-165): from the sample project only, a person shares one
 * prototype as a link, and comments left on it come back as notes. Nothing is
 * sent until the person chooses Create review link, and nothing for a project
 * of their own: the demo never holds real work.
 */
import * as store from '../store';
import * as db from '../db';
import type { Frame, Note, ReviewLink } from '../db';
import { MONTHS } from './home';
import { dropOwnerKey, keepOwnerKey, ownerKeyOf } from './reviewkeys';

/** The relay's address. One setting, so moving it to a domain later is a one-line change. */
export const RELAY_URL: string = ((import.meta.env?.PUBLIC_RELAY_URL as string | undefined) || 'https://canon-review.9jsfwpy9wm-e39.workers.dev').replace(/\/+$/, '');

/** The relay's own limits for one link. */
const MAX_BYTES = 50 * 1024 * 1024;
const MAX_FILES = 2000;
export const PULL_MS = 30_000;
/** How long the relay keeps a link. */
const LIFE_MS = 30 * 86_400_000;
/** Each pull asks again for the minute before the newest comment, so one the relay saved late is not missed. Ids stop it arriving twice. */
const OVERLAP_MS = 60_000;
/** How many comment ids a link remembers, so a note the person deleted is not added back. */
const KEEP_TAKEN = 1000;
const NO_ANSWER = 'The review server did not answer. Try again in a minute.';

export interface ReviewComment {
  id: string; name: string; text: string; px: number; py: number; page?: string;
  anchor?: Note['anchor']; created: string;
}

export const isSample = (frame: Frame) => !!store.getState().projects.find((p) => p.id === frame.projectId)?.sample;

const current = (frame: Frame) => store.getState().frames.find((f) => f.id === frame.id) ?? frame;

/** The day a link ends, as the rest of the app writes dates: 31 Jan. */
export function endsOn(link: ReviewLink): string {
  const d = new Date(link.expires ?? link.sharedAt + LIFE_MS);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** The notes a reviewer should see, in the shape the review page shows. */
function sharedNotes(frame: Frame) {
  const owner = store.myName() || 'Designer';
  return store.notesShownOn(frame.id)
    .filter((n) => !n.resolved && n.frameId && n.said.trim() && n.wx === undefined)
    .map((n) => ({
      name: (n.author || owner).slice(0, 60), text: n.said.slice(0, 2000),
      px: Math.min(1, Math.max(0, n.fx ?? 0)), py: Math.max(0, store.noteY(n, frame.h)),
      page: n.page ?? frame.entry,
      ...(n.anchor ? { anchor: n.anchor } : {}),
    }));
}

export type Shared = { link: ReviewLink } | { error: string };

const sharing = new Map<string, Promise<Shared>>();
export const isSharing = (frameId: string) => sharing.has(frameId);

/** Uploads the stored copy and its open notes and keeps the link on the prototype. Asked twice at once, it makes one. */
export function shareForReview(frame: Frame): Promise<Shared> {
  const running = sharing.get(frame.id);
  if (running) return running;
  const run = share(frame).finally(() => sharing.delete(frame.id));
  sharing.set(frame.id, run);
  return run;
}

async function share(frame: Frame): Promise<Shared> {
  if (!isSample(frame)) return { error: 'Only the sample project can be shared for now.' };
  const files = await db.filesOf(frame.id);
  if (!files.length || !frame.entry) return { error: 'This prototype has no stored copy to share.' };
  if (files.length > MAX_FILES) return { error: `The prototype has more than ${MAX_FILES} files.` };
  if (files.reduce((n, f) => n + f.blob.size, 0) > MAX_BYTES) return { error: 'The prototype is larger than 50 MB.' };

  const form = new FormData();
  form.append('manifest', JSON.stringify({ name: frame.name, entry: frame.entry, width: frame.w, notes: sharedNotes(frame) }));
  for (const f of files) form.append(`file:${f.key.slice(frame.id.length + 1)}`, f.blob);

  let res: Response;
  try {
    res = await fetch(`${RELAY_URL}/api/links`, { method: 'POST', body: form });
  } catch {
    return { error: 'Check your connection and try again.' };
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok || typeof body.id !== 'string' || typeof body.url !== 'string') {
    return { error: typeof body.error === 'string' ? body.error : NO_ANSWER };
  }
  const sharedAt = Date.now();
  const link: ReviewLink = { id: body.id, url: body.url, sharedAt, expires: Date.parse(body.expires) || sharedAt + LIFE_MS };
  // Kept away from the record, so no backup or folder copy carries it.
  if (typeof body.ownerKey === 'string') keepOwnerKey(body.id, body.ownerKey);
  await store.updateFrame(frame.id, { review: link }, true, false);
  return { link };
}

/** Ends the link on the relay, which removes its copy and comments, then forgets it here. Returns why it could not, or null. */
export async function endReviewLink(frame: Frame): Promise<string | null> {
  const link = current(frame).review;
  if (!link) return null;
  const key = ownerKeyOf(link.id) ?? link.ownerKey;
  if (!key) return `This browser does not have its key. The link ends by itself on ${endsOn(link)}.`;
  // The relay deletes the comments with the link, so bring in any that are waiting.
  await pullReviewComments(frame);
  let res: Response;
  try {
    res = await fetch(`${RELAY_URL}/api/links/${link.id}`, { method: 'DELETE', headers: { authorization: `Bearer ${key}` } });
  } catch {
    return 'Check your connection and try again.';
  }
  // Already gone counts as ended.
  if (!res.ok && res.status !== 404 && res.status !== 410) {
    const body = await res.json().catch(() => ({}));
    return typeof body.error === 'string' ? body.error : NO_ANSWER;
  }
  dropOwnerKey(link.id);
  if (current(frame).review?.id === link.id) await store.updateFrame(frame.id, { review: undefined }, true, false);
  return null;
}

const pulling = new Map<string, Promise<void>>();

/** New comments on a shared prototype's link, added as notes. One pull at a time per prototype. */
export function pullReviewComments(frame: Frame): Promise<void> {
  const running = pulling.get(frame.id);
  if (running) return running;
  const run = pull(frame.id).finally(() => pulling.delete(frame.id));
  pulling.set(frame.id, run);
  return run;
}

async function pull(frameId: string) {
  const frame = store.getState().frames.find((f) => f.id === frameId);
  const link = frame?.review;
  if (!frame || !link) return;
  const since = link.seen ? `?since=${encodeURIComponent(new Date(Date.parse(link.seen) - OVERLAP_MS).toISOString())}` : '';
  let res: Response;
  try {
    res = await fetch(`${RELAY_URL}/api/links/${link.id}/comments${since}`);
  } catch {
    return; // Offline for a moment: the next pull tries again.
  }
  // Ended while this was on its way.
  if (current(frame).review?.id !== link.id) return;
  if (res.status === 404 || res.status === 410) {
    await store.updateFrame(frame.id, { review: undefined }, true, false);
    store.toast(`The review link for ${frame.name} has ended. Share it again for a new one.`);
    return;
  }
  if (!res.ok) return;
  const { comments } = (await res.json().catch(() => ({ comments: [] }))) as { comments: ReviewComment[] };
  if (!Array.isArray(comments) || !comments.length) return;
  const taken = new Set(link.taken ?? []);
  const fresh = comments.filter((c) => typeof c?.id === 'string' && !taken.has(c.id));
  await store.takeNotes(fresh.map((c) => ({
    id: `review-${c.id}`, boardId: '', frameId: frame.id, page: c.page ?? frame.entry, kind: 'comment',
    author: c.name, said: c.text, fx: c.px, py: c.py, ...(c.anchor ? { anchor: c.anchor } : {}),
    source: 'review', createdAt: Date.parse(c.created) || Date.now(),
  })));
  const seen = comments.reduce((max, c) => (c.created > max ? c.created : max), link.seen ?? '');
  const now = store.getState().frames.find((f) => f.id === frameId)?.review;
  if (!now || now.id !== link.id) return;
  await store.updateFrame(frameId, { review: { ...now, seen, taken: [...taken, ...fresh.map((c) => c.id)].slice(-KEEP_TAKEN) } }, true, false);
  if (fresh.length) store.toast(fresh.length === 1 ? `New review comment from ${fresh[0].name}.` : `${fresh.length} new review comments.`);
}

/** While a shared prototype is open: pull now and every 30 seconds. Returns the stop. */
export function watchReview(frameId: string): () => void {
  const tick = () => {
    const frame = store.getState().frames.find((f) => f.id === frameId);
    if (frame?.review) void pullReviewComments(frame);
  };
  tick();
  const timer = setInterval(tick, PULL_MS);
  return () => clearInterval(timer);
}
