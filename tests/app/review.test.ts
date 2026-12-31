import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const db = vi.hoisted(() => ({ tables: {} as Record<string, any[]> }));
const tableOf = (n: string) => (db.tables[n] ??= []);
const upsert = (n: string, v: any) => {
  const t = tableOf(n);
  const i = t.findIndex((x) => x.id === v.id);
  if (i >= 0) t[i] = structuredClone(v); else t.push(structuredClone(v));
};
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (n: string) => structuredClone(tableOf(n)),
  put: async (n: string, v: any) => upsert(n, v),
  putMany: async (n: string, vs: any[]) => { for (const v of vs) upsert(n, v); },
  remove: async () => {},
  replaceFiles: async (frameId: string, files: any[]) => { db.tables.files = [...tableOf('files').filter((f) => f.frameId !== frameId), ...files.map((f) => ({ ...f, frameId }))]; },
  filesOf: async (frameId: string) => tableOf('files').filter((f) => f.frameId === frameId).map((f) => ({ key: `${frameId}/${f.path}`, frameId, blob: f.blob, type: f.type })),
}));

import * as store from '../../src/app/store';
import { RELAY_URL, pullReviewComments, shareForReview, watchReview } from '../../src/app/lib/review';
import { moveOwnerKeys } from '../../src/app/lib/reviewkeys';
import { downloadBackup, restoreFromFile } from '../../src/app/vault';
import { toLibrary } from '../../src/app/lib/backup';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

const LINK = { id: 'a'.repeat(32), ownerKey: 'b'.repeat(32), url: `${RELAY_URL}/r/${'a'.repeat(32)}/` };
let fetchMock: ReturnType<typeof vi.fn>;
let copied: string[];
let local: Map<string, string>;
const keyOf = () => local.get(`canon-review-key:${LINK.id}`);

beforeEach(async () => {
  db.tables = {};
  await store.load();
  copied = [];
  local = new Map();
  vi.stubGlobal('localStorage', { getItem: (k: string) => local.get(k) ?? null, setItem: (k: string, v: string) => { local.set(k, v); } });
  fetchMock = vi.fn(async () => new Response(JSON.stringify(LINK), { status: 201 }));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('navigator', { clipboard: { writeText: async (t: string) => { copied.push(t); } } });
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

async function sample() {
  const made = await store.createSampleProject();
  return { ...made, ring: store.getState().frames.find((f) => f.id === made.ring.id)! };
}
const frameOf = (id: string) => store.getState().frames.find((f) => f.id === id)!;
const comment = (n: number, extra: object = {}) => ({
  id: String(n).padStart(32, '0'), name: 'Ana Ruiz', text: `Comment ${n}`, px: 0.25, py: 140, page: 'index.html',
  created: `2027-01-01T00:00:0${n}.000Z`, ...extra,
});
const answer = (comments: object[]) => fetchMock.mockImplementation(async () => new Response(JSON.stringify({ comments }), { status: 200 }));

describe('who can share for review', () => {
  // Mutation: send a project of the person's own.
  it('refuses a prototype outside the sample project without sending it', async () => {
    const mine = await store.createProject('Fernwell');
    const other = await store.addPrepared(mine.id, { name: 'Mine', entry: 'index.html', files: [{ path: 'index.html', blob: new Blob(['<p>x</p>']), type: 'text/html' }] });
    expect(await shareForReview(other)).toEqual({ error: 'Only the sample project can be shared for now.' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // Mutation: pull for a prototype that was never shared.
  it('sends nothing for a prototype that was not shared', async () => {
    const { ring } = await sample();
    await pullReviewComments(ring);
    const stop = watchReview(ring.id);
    stop();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('sharing', () => {
  // Mutation: leave out the files, the notes or the width.
  it('uploads the stored copy and its open notes, keeps the link and when it ends', async () => {
    const { ring } = await sample();
    await store.addNote({ boardId: '', frameId: ring.id, page: ring.entry, kind: 'comment', author: 'Sam', fx: 0.4, py: 80, said: 'Open one', anchor: { selector: '#ring-total', ox: 0, oy: 0 } });
    const done = await store.addNote({ boardId: '', frameId: ring.id, page: ring.entry, kind: 'comment', author: 'Sam', fx: 0.4, py: 90, said: 'Done one' });
    await store.setResolved(done.id, true);

    await shareForReview(frameOf(ring.id));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${RELAY_URL}/api/links`);
    expect(init.method).toBe('POST');
    const form = init.body as FormData;
    const manifest = JSON.parse(form.get('manifest') as string);
    expect(manifest).toMatchObject({ name: 'Today ring', entry: 'index.html', width: ring.w });
    const said = manifest.notes.map((n: any) => n.text);
    expect(said).toContain('Open one');
    expect(said).toContain('Make the number bigger. It’s the first thing people look for.');
    expect(said).not.toContain('Done one');
    expect(manifest.notes.find((n: any) => n.text === 'Open one')).toEqual({ name: 'Sam', text: 'Open one', px: 0.4, py: 80, page: 'index.html', anchor: { selector: '#ring-total', ox: 0, oy: 0 } });
    expect(await (form.get('file:index.html') as Blob).text()).toContain('ring-total');

    expect(frameOf(ring.id).review).toMatchObject({ id: LINK.id, url: LINK.url });
    // The owner key is kept apart: the prototype's record never holds it.
    expect(keyOf()).toBe(LINK.ownerKey);
    expect(JSON.stringify(db.tables.frames)).not.toContain(LINK.ownerKey);
    expect(JSON.stringify(store.getState().frames)).not.toContain(LINK.ownerKey);
    // Copying is the person's next step, in the popover.
    expect(copied).toEqual([]);
  });

  // Mutation: ignore what the relay says, or count 30 days from nothing.
  it('keeps the relay’s end date when it gives one, else 30 days from sharing', async () => {
    const { ring } = await sample();
    await shareForReview(frameOf(ring.id));
    const link = frameOf(ring.id).review!;
    expect(link.expires).toBe(link.sharedAt + 30 * 86_400_000);
    await store.updateFrame(ring.id, { review: undefined });
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ ...LINK, expires: '2027-03-01T00:00:00.000Z' }), { status: 201 }));
    await shareForReview(frameOf(ring.id));
    expect(frameOf(ring.id).review!.expires).toBe(Date.parse('2027-03-01T00:00:00.000Z'));
  });

  it('makes one link when asked twice at once', async () => {
    const { ring } = await sample();
    await Promise.all([shareForReview(frameOf(ring.id)), shareForReview(frameOf(ring.id))]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  // Mutation: send a copy over the limit.
  it('refuses a copy over 50 MB without sending it', async () => {
    const { ring } = await sample();
    db.tables.files.push({ frameId: ring.id, path: 'big.bin', blob: new Blob([new Uint8Array(50 * 1024 * 1024)]), type: 'application/octet-stream' });
    const made = await shareForReview(frameOf(ring.id));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(made).toEqual({ error: 'The prototype is larger than 50 MB.' });
  });

  it('says what went wrong when the relay refuses', async () => {
    const { ring } = await sample();
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ error: 'The prototype has more than 2000 files. Share a smaller copy.' }), { status: 413 }));
    const made = await shareForReview(frameOf(ring.id));
    expect(frameOf(ring.id).review).toBeUndefined();
    expect(made).toEqual({ error: 'The prototype has more than 2000 files. Share a smaller copy.' });
  });

  it('says how to fix it when the relay cannot be reached', async () => {
    const { ring } = await sample();
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await shareForReview(frameOf(ring.id))).toEqual({ error: 'Check your connection and try again.' });
  });
});

describe('comments coming back', () => {
  async function shared() {
    const { ring } = await sample();
    await shareForReview(frameOf(ring.id));
    fetchMock.mockClear();
    return frameOf(ring.id);
  }
  const reviewNotes = () => store.getState().notes.filter((n) => n.source === 'review');

  // Mutation: drop the author, the source or the anchor.
  it('become notes with the reviewer’s name, on the same spot', async () => {
    const frame = await shared();
    answer([comment(1, { anchor: { selector: '#ring-total', ox: 1, oy: 0, label: 'Minutes' } })]);
    await pullReviewComments(frame);
    expect(fetchMock.mock.calls[0][0]).toBe(`${RELAY_URL}/api/links/${LINK.id}/comments`);
    expect(reviewNotes()).toEqual([expect.objectContaining({
      id: `review-${comment(1).id}`, frameId: frame.id, page: 'index.html', kind: 'comment', author: 'Ana Ruiz', said: 'Comment 1',
      fx: 0.25, py: 140, anchor: { selector: '#ring-total', ox: 1, oy: 0, label: 'Minutes' }, source: 'review',
      createdAt: Date.parse(comment(1).created),
    })]);
    expect(db.tables.notes.some((n) => n.id === `review-${comment(1).id}`)).toBe(true);
  });

  // Mutation: add without checking the id.
  it('arrive once, however often or however close together Canon pulls', async () => {
    const frame = await shared();
    answer([comment(1), comment(2)]);
    await Promise.all([pullReviewComments(frame), pullReviewComments(frame)]);
    await pullReviewComments(frameOf(frame.id));
    answer([comment(1), comment(2), comment(3)]);
    await pullReviewComments(frameOf(frame.id));
    expect(reviewNotes().map((n) => n.said).sort()).toEqual(['Comment 1', 'Comment 2', 'Comment 3']);
  });

  it('asks only for the last minute and later once it has some', async () => {
    const frame = await shared();
    answer([comment(5)]);
    await pullReviewComments(frame);
    await pullReviewComments(frameOf(frame.id));
    expect(fetchMock.mock.calls[1][0]).toBe(`${RELAY_URL}/api/links/${LINK.id}/comments?since=${encodeURIComponent('2026-12-31T23:59:05.000Z')}`);
  });

  it('do not come back after the person deletes one', async () => {
    const frame = await shared();
    answer([comment(1)]);
    await pullReviewComments(frame);
    await store.deleteNote(`review-${comment(1).id}`);
    await pullReviewComments(frameOf(frame.id));
    expect(reviewNotes()).toEqual([]);
  });

  it('forget the link once it has ended, and say so', async () => {
    const frame = await shared();
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 410 }));
    await pullReviewComments(frame);
    expect(frameOf(frame.id).review).toBeUndefined();
    expect(store.getState().toast).toBe('The review link for Today ring has ended. Share it again for a new one.');
  });

  // Mutation: act on an answer for a link the person has since ended.
  it('say nothing about a link that was ended while they were on the way', async () => {
    const frame = await shared();
    fetchMock.mockImplementationOnce(async () => {
      await store.updateFrame(frame.id, { review: undefined });
      return new Response('{}', { status: 404 });
    });
    store.dismissToast();
    await pullReviewComments(frame);
    expect(store.getState().toast).toBeNull();
  });

  // Mutation: change the interval, or keep pulling after the view closes.
  it('are pulled when the prototype opens and every 30 seconds while it is open', async () => {
    const frame = await shared();
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    answer([]);
    const stop = watchReview(frame.id);
    await new Promise((r) => setTimeout(r, 0));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(29_999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await new Promise((r) => setTimeout(r, 0));
    stop();
    vi.advanceTimersByTime(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('the owner key stays out of backups', () => {
  async function backup(): Promise<Record<string, Uint8Array>> {
    let zip: Blob | undefined;
    vi.stubGlobal('document', { createElement: () => ({ click() {} }) });
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => { zip = b as Blob; return 'blob:x'; });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    await downloadBackup();
    return unzipSync(new Uint8Array(await zip!.arrayBuffer()));
  }
  const textOf = (entries: Record<string, Uint8Array>) => Object.values(entries).map((b) => strFromU8(b)).join('\n');
  /** A record as Canon saved it before the key moved out. */
  async function oldRecord() {
    const { ring } = await sample();
    await store.updateFrame(ring.id, { review: { ...LINK, sharedAt: 1, seen: '2027-01-01T00:00:01.000Z', taken: ['c1'] } });
    return ring.id;
  }

  // Mutation: put the key back on the record.
  it('is not in a backup of a shared prototype', async () => {
    const { ring } = await sample();
    await shareForReview(frameOf(ring.id));
    const entries = await backup();
    expect(textOf(entries)).toContain(LINK.url);
    expect(textOf(entries)).not.toContain(LINK.ownerKey);
  });

  // Mutation: write frames into the library as they are.
  it('is not in a backup or folder copy even while an old record still holds it', async () => {
    await oldRecord();
    expect(textOf(await backup())).not.toContain(LINK.ownerKey);
    const s = store.getState();
    expect(JSON.stringify(toLibrary(s, [], 1))).not.toContain(LINK.ownerKey);
    expect(s.frames.find((f) => f.review)?.review?.ownerKey).toBe(LINK.ownerKey);
  });

  it('moves out of an old record on load, keeping the rest', async () => {
    const id = await oldRecord();
    await moveOwnerKeys();
    await store.load();
    expect(keyOf()).toBe(LINK.ownerKey);
    expect(db.tables.frames.find((f) => f.id === id).review).toEqual({ id: LINK.id, url: LINK.url, sharedAt: 1, seen: '2027-01-01T00:00:01.000Z', taken: ['c1'] });
  });

  // Mutation: delete from the record without checking the key was kept.
  it('stays on the record when it can’t be kept anywhere else', async () => {
    const id = await oldRecord();
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('full'); } });
    await moveOwnerKeys();
    expect(db.tables.frames.find((f) => f.id === id).review.ownerKey).toBe(LINK.ownerKey);
  });

  it('moves out when an old backup is restored', async () => {
    const { ring } = await sample();
    const lib = { ...toLibrary(store.getState(), [], 1) };
    lib.frames = lib.frames.map((f) => (f.id === ring.id ? { ...f, review: { ...LINK, sharedAt: 1 } } : f));
    await restoreFromFile(new File([zipSync({ 'canon.json': strToU8(JSON.stringify(lib)) }) as BlobPart], 'old.canon'));
    expect(keyOf()).toBe(LINK.ownerKey);
    expect(JSON.stringify(db.tables.frames)).not.toContain(LINK.ownerKey);
    expect(frameOf(ring.id).review).toMatchObject({ id: LINK.id, url: LINK.url });
  });

  it('is moved before the app first loads its library', () => {
    expect(readFileSync('src/app/main.ts', 'utf8')).toMatch(/await moveOwnerKeys\(\)[^\n]*\n\s*await load\(\)/);
  });
});
