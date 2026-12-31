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
-- One row for each link made or comment posted, under a salted hash of the
-- network's address. Never the address itself. Dropped after a day.
CREATE TABLE IF NOT EXISTS hits (
  id TEXT PRIMARY KEY,
  who TEXT NOT NULL,
  kind TEXT NOT NULL,
  created TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS hits_by_who ON hits (who, kind, created);
-- The salt for those hashes, when the IP_SALT secret is not set.
CREATE TABLE IF NOT EXISTS settings (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
