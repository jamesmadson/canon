/**
 * Review links (D-165): from the sample project only, a person shares one
 * prototype as a link, and comments left on it come back as notes. Nothing is
 * sent until the person chooses Share for review, and nothing for a project
 * of their own: the demo never holds real work.
 */
import * as store from '../store';
import * as db from '../db';
import type { Frame, Note, ReviewLink } from '../db';
import type { MenuItem } from '../menu';
import { keepOwnerKey } from './reviewkeys';

/** The relay's address. One setting, so moving it to a domain later is a one-line change. */
export const RELAY_URL: string = ((import.meta.env?.PUBLIC_RELAY_URL as string | undefined) || 'https://canon-review.9jsfwpy9wm-e39.workers.dev').replace(/\/+$/, '');

/** The relay's own limits for one link. */
const MAX_BYTES = 50 * 1024 * 1024;
const MAX_FILES = 2000;
export const PULL_MS = 30_000;
/** Each pull asks again for the minute before the newest comment, so one the relay saved late is not missed. Ids stop it arriving twice. */
const OVERLAP_MS = 60_000;
/** How many comment ids a link remembers, so a note the person deleted is not added back. */
const KEEP_TAKEN = 1000;

export interface ReviewComment {
  id: string; name: string; text: string; px: number; py: number; page?: string;
  anchor?: Note['anchor']; created: string;
}

export const isSample = (frame: Frame) => !!store.getState().projects.find((p) => p.id === frame.projectId)?.sample;

const current = (frame: Frame) => store.getState().frames.find((f) => f.id === frame.id) ?? frame;

async function copy(url: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
}

async function copyLink(link: ReviewLink) {
  store.toast((await copy(link.url)) ? `Review link copied: ${link.url}` : `Review link: ${link.url}`, undefined, 8000);
}

/** What the More menu offers for review links: nothing outside the sample project. */
export function reviewItems(frame: Frame): MenuItem[] {
  if (!isSample(frame)) return [];
  const link = current(frame).review;
  return link
    ? [{ label: 'Copy review link', icon: 'link', onSelect: () => void copyLink(link) }]
    : [{ label: 'Share for review', icon: 'link', onSelect: () => void shareForReview(frame) }];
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

/** Uploads the stored copy and its open notes, keeps the link on the prototype, copies it and says so. */
export async function shareForReview(frame: Frame): Promise<ReviewLink | null> {
  const fail = (why: string) => { store.toast(`Could not share for review. ${why}`, undefined, 8000); return null; };
  if (!isSample(frame)) return fail('Only the sample project can be shared for now.');
  const files = await db.filesOf(frame.id);
  if (!files.length || !frame.entry) return fail('This prototype has no stored copy to share.');
  if (files.length > MAX_FILES) return fail(`The prototype has more than ${MAX_FILES} files.`);
  if (files.reduce((n, f) => n + f.blob.size, 0) > MAX_BYTES) return fail('The prototype is larger than 50 MB.');

  const form = new FormData();
  form.append('manifest', JSON.stringify({ name: frame.name, entry: frame.entry, width: frame.w, notes: sharedNotes(frame) }));
  for (const f of files) form.append(`file:${f.key.slice(frame.id.length + 1)}`, f.blob);

  store.toast('Sharing for review…');
  let res: Response;
  try {
    res = await fetch(`${RELAY_URL}/api/links`, { method: 'POST', body: form });
  } catch {
    return fail('Check your connection and try again.');
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok || typeof body.id !== 'string' || typeof body.url !== 'string') {
    return fail(typeof body.error === 'string' ? body.error : 'The review server did not answer. Try again in a minute.');
  }
  const link: ReviewLink = { id: body.id, url: body.url, sharedAt: Date.now() };
  // Kept away from the record, so no backup or folder copy carries it.
  if (typeof body.ownerKey === 'string') keepOwnerKey(body.id, body.ownerKey);
  await store.updateFrame(frame.id, { review: link }, true, false);
  await copyLink(link);
  return link;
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
