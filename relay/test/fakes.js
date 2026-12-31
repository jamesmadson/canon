/**
 * In-memory stand-ins for the Worker's bindings. D1 runs real SQLite (sql.js),
 * so the schema and every query are the ones the Worker sends; R2 is a Map.
 */
import initSqlJs from 'sql.js';

const SQL = await initSqlJs();

class Statement {
  constructor(db, sql, params = []) { this.db = db; this.sql = sql; this.params = params; }
  bind(...params) { return new Statement(this.db, this.sql, params); }
  rows() {
    const stmt = this.db.prepare(this.sql);
    stmt.bind(this.params.map((p) => (p === undefined ? null : p)));
    const out = [];
    while (stmt.step()) out.push(stmt.getAsObject());
    stmt.free();
    return out;
  }
  async all() { return { results: this.rows(), success: true }; }
  async first(column) {
    const row = this.rows()[0] ?? null;
    return column && row ? row[column] : row;
  }
  async run() {
    this.db.run(this.sql, this.params.map((p) => (p === undefined ? null : p)));
    return { success: true, meta: { changes: this.db.getRowsModified() } };
  }
}

export class FakeD1 {
  constructor() { this.db = new SQL.Database(); }
  prepare(sql) { return new Statement(this.db, sql); }
  async batch(statements) {
    const out = [];
    for (const s of statements) out.push(await s.run());
    return out;
  }
}

const bytesOf = async (value) => {
  if (value instanceof Uint8Array) return value.slice();
  if (value instanceof ArrayBuffer) return new Uint8Array(value.slice(0));
  if (typeof value === 'string') return new TextEncoder().encode(value);
  if (value && typeof value.arrayBuffer === 'function') return new Uint8Array(await value.arrayBuffer());
  return new Uint8Array(await new Response(value).arrayBuffer());
};

export class FakeR2 {
  constructor() { this.objects = new Map(); }
  async put(key, value, opts = {}) {
    const bytes = await bytesOf(value);
    this.objects.set(key, { bytes, httpMetadata: opts.httpMetadata ?? {} });
    return { key, size: bytes.length };
  }
  async get(key) {
    const o = this.objects.get(key);
    if (!o) return null;
    return {
      key,
      size: o.bytes.length,
      httpMetadata: o.httpMetadata,
      get body() { return new Response(o.bytes).body; },
      arrayBuffer: async () => o.bytes.slice().buffer,
      text: async () => new TextDecoder().decode(o.bytes),
      writeHttpMetadata(headers) { if (o.httpMetadata.contentType) headers.set('content-type', o.httpMetadata.contentType); },
    };
  }
  async delete(keys) {
    for (const k of [].concat(keys)) this.objects.delete(k);
  }
  async list({ prefix = '', limit = 1000, cursor } = {}) {
    const all = [...this.objects.keys()].filter((k) => k.startsWith(prefix)).sort();
    const start = cursor ? Number(cursor) : 0;
    const page = all.slice(start, start + limit);
    const truncated = start + limit < all.length;
    return { objects: page.map((key) => ({ key })), truncated, ...(truncated ? { cursor: String(start + limit) } : {}) };
  }
}

export const makeEnv = () => ({ DB: new FakeD1(), FILES: new FakeR2() });
