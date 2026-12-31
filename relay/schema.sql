-- Review links. The Worker runs this on its first request, so a new
-- database needs no separate step. Every statement is safe to run again.
CREATE TABLE IF NOT EXISTS links (
  id TEXT PRIMARY KEY,
  owner_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  entry TEXT NOT NULL,
  width INTEGER,
  notes TEXT NOT NULL DEFAULT '[]',
  files INTEGER NOT NULL,
  bytes INTEGER NOT NULL,
  created TEXT NOT NULL,
  expires TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  link_id TEXT NOT NULL,
  name TEXT NOT NULL,
  text TEXT NOT NULL,
  anchor TEXT,
  px REAL NOT NULL,
  py REAL NOT NULL,
  page TEXT,
  created TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS comments_by_link ON comments (link_id, created);
