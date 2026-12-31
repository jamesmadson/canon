/**
 * Links, comments and rate counts in D1. Every query the Worker sends is here.
 */
import SCHEMA from '../schema.sql';

/** The schema as single statements, without comment lines. */
export const statements = (sql) => sql
  .split('\n').filter((line) => !line.trim().startsWith('--')).join('\n')
  .split(';').map((s) => s.trim()).filter(Boolean);

const ready = new WeakMap();
/** Creates the tables on the first request a database sees. Tried again if it fails. */
export function ensureSchema(db) {
  let p = ready.get(db);
  if (!p) {
    p = db.batch(statements(SCHEMA).map((s) => db.prepare(s)));
    p.catch(() => ready.delete(db));
    ready.set(db, p);
  }
  return p;
}

const linkOut = (row) => row && {
  id: row.id, name: row.name, entry: row.entry, ...(row.width ? { width: row.width } : {}), notes: JSON.parse(row.notes),
  created: row.created, expires: row.expires,
};
const commentOut = (row) => ({
  id: row.id, name: row.name, text: row.text, anchor: row.anchor ? JSON.parse(row.anchor) : undefined,
  px: row.px, py: row.py, page: row.page ?? undefined, created: row.created,
});

const LIVE_BYTES = 'SELECT COALESCE(SUM(bytes), 0) AS n FROM links WHERE expires > ?';

/** Bytes held by links that have not ended. */
export async function liveBytes(db, nowIso) {
  return db.prepare(LIVE_BYTES).bind(nowIso).first('n');
}

/** Adds the link unless it would take live links past maxTotal. One statement, so two uploads can't both take the last room. */
export async function createLink(db, l, maxTotal) {
  const { meta } = await db.prepare(`INSERT INTO links (id, owner_hash, name, entry, width, notes, files, bytes, created, expires) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE (${LIVE_BYTES}) + ? <= ?`)
    .bind(l.id, l.ownerHash, l.name, l.entry, l.width ?? null, JSON.stringify(l.notes), l.files, l.bytes, l.created, l.expires, l.created, l.bytes, maxTotal).run();
  return meta.changes > 0;
}

/** The link as the API shows it, plus its owner hash for the Worker alone. */
export async function getLink(db, id) {
  const row = await db.prepare('SELECT * FROM links WHERE id = ?').bind(id).first();
  return row ? { ...linkOut(row), ownerHash: row.owner_hash } : null;
}

export async function deleteLink(db, id) {
  await db.batch([
    db.prepare('DELETE FROM comments WHERE link_id = ?').bind(id),
    db.prepare('DELETE FROM links WHERE id = ?').bind(id),
  ]);
}

export async function expiredLinks(db, nowIso) {
  const { results } = await db.prepare('SELECT id FROM links WHERE expires <= ? LIMIT 100').bind(nowIso).all();
  return results.map((r) => r.id);
}

export async function listComments(db, linkId, since) {
  const { results } = since
    ? await db.prepare('SELECT * FROM comments WHERE link_id = ? AND created > ? ORDER BY created, id LIMIT 1000').bind(linkId, since).all()
    : await db.prepare('SELECT * FROM comments WHERE link_id = ? ORDER BY created, id LIMIT 1000').bind(linkId).all();
  return results.map(commentOut);
}

export async function countSince(db, linkId, sinceIso) {
  return (await db.prepare('SELECT COUNT(*) AS n FROM comments WHERE link_id = ? AND created > ?').bind(linkId, sinceIso).first('n')) ?? 0;
}

export async function addComment(db, c) {
  await db.prepare('INSERT INTO comments (id, link_id, name, text, anchor, px, py, page, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(c.id, c.linkId, c.name, c.text, c.anchor ? JSON.stringify(c.anchor) : null, c.px, c.py, c.page ?? null, c.created).run();
  return commentOut({ ...c, anchor: c.anchor ? JSON.stringify(c.anchor) : null });
}

/* ── Rate counts ───────────────────────────────────────────────────────── */
/** Records the hit if every window has room. One statement, so a burst can't pass the count. */
export async function addHit(db, hit, windows) {
  const room = windows.map(() => '(SELECT COUNT(*) FROM hits WHERE who = ? AND kind = ? AND created > ?) < ?').join(' AND ');
  const { meta } = await db.prepare(`INSERT INTO hits (id, who, kind, created) SELECT ?, ?, ?, ? WHERE ${room}`)
    .bind(hit.id, hit.who, hit.kind, hit.created, ...windows.flatMap((w) => [hit.who, hit.kind, w.since, w.max])).run();
  return meta.changes > 0;
}

export async function removeHit(db, id) {
  await db.prepare('DELETE FROM hits WHERE id = ?').bind(id).run();
}

export async function nthNewestHit(db, who, kind, n) {
  return db.prepare('SELECT created FROM hits WHERE who = ? AND kind = ? ORDER BY created DESC LIMIT 1 OFFSET ?').bind(who, kind, n - 1).first('created');
}

export async function pruneHits(db, beforeIso) {
  await db.prepare('DELETE FROM hits WHERE created <= ?').bind(beforeIso).run();
}

/** The salt kept for address hashes: the first one offered stays. */
export async function saltOf(db, fresh) {
  await db.prepare("INSERT OR IGNORE INTO settings (name, value) VALUES ('ip_salt', ?)").bind(fresh).run();
  return db.prepare("SELECT value FROM settings WHERE name = 'ip_salt'").first('value');
}
