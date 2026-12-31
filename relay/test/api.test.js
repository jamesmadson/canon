import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker, * as main from '../src/worker.js';
import { makeEnv } from './fakes.js';

const BASE = 'https://canon-review.example.workers.dev';
const APP = 'https://jamesmadson.github.io';

let env;
beforeEach(() => { env = makeEnv(); });
afterEach(() => { vi.useRealTimers(); });

const call = (path, init = {}) => worker.fetch(new Request(`${BASE}${path}`, init), env, { waitUntil() {} });

function shareForm({ files = { 'index.html': '<h1 id="title">Hello</h1>' }, manifest = {} } = {}) {
  const form = new FormData();
  form.append('manifest', JSON.stringify({ name: 'Today ring', entry: 'index.html', notes: [], ...manifest }));
  for (const [path, body] of Object.entries(files)) form.append(`file:${path}`, new Blob([body]));
  return form;
}
async function share(opts) {
  const res = await call('/api/links', { method: 'POST', body: shareForm(opts), headers: { origin: APP } });
  return { res, body: await res.json() };
}
const comment = (id, body, headers = {}) => call(`/api/links/${id}/comments`, {
  method: 'POST', headers: { 'content-type': 'application/json', ...headers },
  body: JSON.stringify({ name: 'Ana', text: 'Bigger, please.', px: 0.5, py: 120, page: 'index.html', ...body }),
});

describe('the main module', () => {
  // Workers refuse a main module that exports anything but handlers.
  it('exports only its handlers', () => {
    expect(Object.keys(main)).toEqual(['default']);
    expect(Object.keys(worker).sort()).toEqual(['fetch', 'scheduled']);
  });
});

describe('sharing a prototype', () => {
  // Mutation: return a short or predictable id, or keep the owner key itself.
  it('returns a 128-bit link id, an owner key, and the review url', async () => {
    const { res, body } = await share();
    expect(res.status).toBe(201);
    expect(body.id).toMatch(/^[0-9a-f]{32}$/);
    expect(body.ownerKey).toMatch(/^[0-9a-f]{32}$/);
    expect(body.ownerKey).not.toBe(body.id);
    expect(body.url).toBe(`${BASE}/r/${body.id}/`);
    const row = await env.DB.prepare('SELECT * FROM links WHERE id = ?').bind(body.id).first();
    expect(row.owner_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(row)).not.toContain(body.ownerKey);
  });

  // Mutation: reuse one id for every link.
  it('gives every link its own id', async () => {
    const a = await share();
    const b = await share();
    expect(a.body.id).not.toBe(b.body.id);
  });

  it('stores every file in R2 under the link', async () => {
    const { body } = await share({ files: { 'index.html': '<p>a</p>', 'css/site.css': 'p{}' } });
    expect([...env.FILES.objects.keys()].sort()).toEqual([`${body.id}/css/site.css`, `${body.id}/index.html`]);
  });

  // Mutation: drop the notes from the manifest.
  it('keeps the shared notes, cleaned to the fields the page shows', async () => {
    const notes = [{ name: 'Maya', text: 'Make the number bigger.', px: 0.5, py: 262, page: 'index.html', anchor: { selector: '#ring-total', ox: 1, oy: 0, label: 'Minutes' }, secret: 'x' }];
    const { body } = await share({ manifest: { notes } });
    const link = await (await call(`/api/links/${body.id}`)).json();
    expect(link.notes).toEqual([{ id: 'note-1', name: 'Maya', text: 'Make the number bigger.', px: 0.5, py: 262, page: 'index.html', anchor: { selector: '#ring-total', ox: 1, oy: 0, label: 'Minutes' } }]);
  });

  it('refuses a manifest whose entry is not one of the files', async () => {
    const { res, body } = await share({ manifest: { entry: 'missing.html' } });
    expect(res.status).toBe(400);
    expect(body.error).toMatch(/entry/i);
  });

  // Mutation: allow ../ in a path.
  it('refuses a file path that leaves the prototype', async () => {
    const { res } = await share({ files: { 'index.html': 'x', '../escape.html': 'y' } });
    expect(res.status).toBe(400);
  });

  // Mutation: loosen any one check in safePath.
  it.each([
    ['a dot-dot part', 'css/../../escape.css'],
    ['an absolute path', '/etc/passwd'],
    ['a backslash', 'css\\site.css'],
    ['a NUL', 'site\u0000.css'],
    ['a line break', 'site\u0001.css'],
    ['a delete character', 'site\u007f.css'],
  ])('refuses %s in a file path and stores nothing', async (_what, path) => {
    const { res, body } = await share({ files: { 'index.html': 'x', [path]: 'y' } });
    expect(res.status).toBe(400);
    expect(body.error).toMatch(/is not a path inside the prototype\. Rename the file and share again\./);
    expect(env.FILES.objects.size).toBe(0);
  });

  it('refuses the same path sent twice', async () => {
    const form = shareForm();
    form.append('file:index.html', new Blob(['again']));
    const res = await call('/api/links', { method: 'POST', body: form });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('"index.html" was sent twice. Share the prototype again.');
    expect(env.FILES.objects.size).toBe(0);
  });

  // Mutation: raise or drop the file count limit.
  it('refuses more than 2000 files', async () => {
    const files = { 'index.html': 'x' };
    for (let i = 0; i < 2000; i++) files[`f/${i}.txt`] = '';
    const { res, body } = await share({ files });
    expect(res.status).toBe(413);
    expect(body.error).toMatch(/2000 files/);
  });

  // Mutation: raise or drop the size limit.
  it('refuses more than 50 MB', async () => {
    const big = new Uint8Array(50 * 1024 * 1024 + 1);
    const form = shareForm();
    form.append('file:big.bin', new Blob([big]));
    const res = await call('/api/links', { method: 'POST', body: form });
    expect(res.status).toBe(413);
    expect((await res.json()).error).toMatch(/50 MB/);
    expect(env.FILES.objects.size).toBe(0);
  });
});

describe('reading a link', () => {
  it('returns its name, entry, created and expires 30 days later', async () => {
    const { body } = await share();
    const res = await call(`/api/links/${body.id}`);
    expect(res.status).toBe(200);
    const link = await res.json();
    expect(link).toMatchObject({ id: body.id, name: 'Today ring', entry: 'index.html' });
    expect(Date.parse(link.expires) - Date.parse(link.created)).toBe(30 * 86_400_000);
    expect(link).not.toHaveProperty('owner_hash');
  });

  it('answers 404 for a link that never existed', async () => {
    const res = await call(`/api/links/${'0'.repeat(32)}`);
    expect(res.status).toBe(404);
  });

  // Mutation: skip the expiry check.
  it('answers 410 once the link has expired', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-01T00:00:00Z'));
    const { body } = await share();
    vi.setSystemTime(new Date('2027-02-01T00:00:00Z'));
    const res = await call(`/api/links/${body.id}`);
    expect(res.status).toBe(410);
    expect((await res.json()).error).toMatch(/ended/);
    expect((await call(`/r/${body.id}/files/index.html`)).status).toBe(410);
    expect((await comment(body.id)).status).toBe(410);
  });
});

describe('comments', () => {
  it('adds a comment and lists it', async () => {
    const { body } = await share();
    const res = await comment(body.id, { anchor: { selector: '#title', ox: 0.2, oy: 0.5, label: 'Hello' } });
    expect(res.status).toBe(201);
    const made = await res.json();
    expect(made.id).toMatch(/^[0-9a-f]{32}$/);
    const list = await (await call(`/api/links/${body.id}/comments`)).json();
    expect(list.comments).toEqual([{ ...made }]);
    expect(made).toMatchObject({ name: 'Ana', text: 'Bigger, please.', px: 0.5, py: 120, page: 'index.html', anchor: { selector: '#title', ox: 0.2, oy: 0.5, label: 'Hello' } });
  });

  // Mutation: ignore since, or compare with >= so the same comment returns again.
  it('lists only comments after since', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-01T00:00:00Z'));
    const { body } = await share();
    const first = await (await comment(body.id, { text: 'one' })).json();
    vi.setSystemTime(new Date('2027-01-01T00:00:05Z'));
    await comment(body.id, { text: 'two' });
    const list = await (await call(`/api/links/${body.id}/comments?since=${encodeURIComponent(first.created)}`)).json();
    expect(list.comments.map((c) => c.text)).toEqual(['two']);
  });

  it('keeps each link’s comments apart', async () => {
    const a = (await share()).body;
    const b = (await share()).body;
    await comment(a.id, { text: 'on a' });
    const list = await (await call(`/api/links/${b.id}/comments`)).json();
    expect(list.comments).toEqual([]);
  });

  // Mutation: change any bound to 0 or drop it.
  it.each([
    [{ text: '' }, /comment/i],
    [{ text: '   ' }, /comment/i],
    [{ text: 'x'.repeat(2001) }, /2000/],
    [{ name: '' }, /name/i],
    [{ name: 'x'.repeat(61) }, /60/],
    [{ px: 2 }, /position/i],
    [{ py: 'a' }, /position/i],
    [{ anchor: { selector: 5 } }, /anchor/i],
  ])('refuses %j', async (bad, words) => {
    const { body } = await share();
    const res = await comment(body.id, bad);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(words);
  });

  it('accepts text of exactly 2000 characters and a name of 60', async () => {
    const { body } = await share();
    const res = await comment(body.id, { text: 'x'.repeat(2000), name: 'y'.repeat(60) });
    expect(res.status).toBe(201);
  });

  // Mutation: raise the limit, or count every link together.
  it('takes at most 60 comments a minute per link', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-01T00:00:00Z'));
    const { body } = await share();
    const other = (await share()).body;
    for (let i = 0; i < 60; i++) expect((await comment(body.id, {}, { 'cf-connecting-ip': `198.51.100.${i % 3}` })).status).toBe(201);
    const res = await comment(body.id);
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/minute/);
    expect((await comment(other.id)).status).toBe(201);
    vi.setSystemTime(new Date('2027-01-01T00:01:01Z'));
    expect((await comment(body.id)).status).toBe(201);
  });

  // Mutation: drop the per-network limit, or count each link apart.
  it('takes at most 30 comments a minute from one network, across links', async () => {
    startClock();
    const a = (await share()).body;
    const b = (await share()).body;
    const from = (link, ip = '203.0.113.7') => comment(link.id, {}, { 'cf-connecting-ip': ip });
    for (let i = 0; i < 30; i++) expect((await from(i % 2 ? a : b)).status).toBe(201);
    at('2027-01-01T00:00:20Z');
    const res = await from(a);
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe('40');
    expect((await res.json()).error).toBe('Your network has posted 30 comments in the last minute, the most allowed. Try again in 40 seconds.');
    expect((await from(a, '203.0.113.8')).status).toBe(201);
    at('2027-01-01T00:01:01Z');
    expect((await from(a)).status).toBe(201);
  });

  it('does not count a comment that was refused', async () => {
    const { body } = await share();
    for (let i = 0; i < 40; i++) expect((await comment(body.id, { text: '' })).status).toBe(400);
    expect((await comment(body.id)).status).toBe(201);
  });

  it('keeps markup in a name or comment as plain text', async () => {
    const { body } = await share();
    const made = await (await comment(body.id, { name: '<img src=x onerror=alert(1)>', text: '<script>alert(1)</script>' })).json();
    expect(made.name).toBe('<img src=x onerror=alert(1)>');
    expect(made.text).toBe('<script>alert(1)</script>');
  });
});

describe('ending a link', () => {
  it('deletes the link, its files and its comments with the owner key', async () => {
    const { body } = await share();
    await comment(body.id);
    const res = await call(`/api/links/${body.id}`, { method: 'DELETE', headers: { authorization: `Bearer ${body.ownerKey}` } });
    expect(res.status).toBe(204);
    expect(env.FILES.objects.size).toBe(0);
    expect((await call(`/api/links/${body.id}`)).status).toBe(404);
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM comments').first('n')).toBe(0);
  });

  // Mutation: accept any key, or no key.
  it.each([[undefined], ['Bearer nope'], [`Bearer ${'f'.repeat(32)}`]])('refuses %s', async (authorization) => {
    const { body } = await share();
    const res = await call(`/api/links/${body.id}`, { method: 'DELETE', headers: authorization ? { authorization } : {} });
    expect(res.status).toBe(403);
    expect((await call(`/api/links/${body.id}`)).status).toBe(200);
  });

  it('removes expired links on the daily sweep', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-01T00:00:00Z'));
    const old = (await share()).body;
    vi.setSystemTime(new Date('2027-01-25T00:00:00Z'));
    const fresh = (await share()).body;
    vi.setSystemTime(new Date('2027-02-01T00:00:00Z'));
    await worker.scheduled({}, env, { waitUntil() {} });
    expect([...env.FILES.objects.keys()]).toEqual([`${fresh.id}/index.html`]);
    expect((await call(`/api/links/${old.id}`)).status).toBe(404);
  });
});

describe('files', () => {
  it('serves a file with its type from the extension', async () => {
    const { body } = await share({ files: { 'index.html': '<p>a</p>', 'css/site.css': 'p{color:red}' } });
    const res = await call(`/r/${body.id}/files/css/site.css`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/css; charset=utf-8');
    expect(await res.text()).toBe('p{color:red}');
  });

  it('serves index.html for a folder path', async () => {
    const { body } = await share({ files: { 'index.html': '<p>home</p>', 'about/index.html': '<p>about</p>' } });
    expect(await (await call(`/r/${body.id}/files/about/`)).text()).toContain('about');
  });

  it('answers 404 for a missing file', async () => {
    const { body } = await share();
    expect((await call(`/r/${body.id}/files/nope.css`)).status).toBe(404);
  });

  // Mutation: drop the sandbox header, or add allow-same-origin to it.
  it('sandboxes every file on its own origin, even opened by itself', async () => {
    const { body } = await share();
    const res = await call(`/r/${body.id}/files/index.html`);
    const csp = res.headers.get('content-security-policy');
    expect(csp).toMatch(/sandbox allow-scripts/);
    expect(csp).not.toMatch(/allow-same-origin/);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });

  // Mutation: widen any source to '*', 'self' or https:.
  it('keeps a shared page to its own folder on the relay', async () => {
    const { body } = await share();
    const csp = (await call(`/r/${body.id}/files/index.html`)).headers.get('content-security-policy');
    const own = `${BASE}/r/${body.id}/files/`;
    const directives = Object.fromEntries(csp.split(';').map((d) => d.trim().split(' ')).map(([name, ...v]) => [name, v.join(' ')]));
    expect(directives).toEqual({
      sandbox: 'allow-scripts allow-forms allow-popups allow-modals allow-downloads',
      'default-src': `${own} data: blob:`,
      'script-src': `${own} ${BASE}/review/bridge.js 'unsafe-inline' 'unsafe-eval' blob:`,
      'style-src': `${own} 'unsafe-inline'`,
      'connect-src': `${own} data: blob:`,
      'form-action': own,
      'base-uri': own,
      'object-src': "'none'",
    });
  });

  // Mutation: set nosniff only on files that were found.
  it('says nosniff on every answer about a shared file', async () => {
    const { body } = await share();
    for (const path of [`/r/${body.id}/files/index.html`, `/r/${body.id}/files/nope.css`, `/r/${body.id}/files/%E0%A4%A`, `/r/${'0'.repeat(32)}/files/index.html`, `/r/${body.id}/`, `/r/${body.id}`, `/api/links/${body.id}`]) {
      expect((await call(path, { redirect: 'manual' })).headers.get('x-content-type-options'), path).toBe('nosniff');
    }
  });

  // Mutation: stop adding the bridge.
  it('adds the review bridge to HTML pages only, leaving the stored file as it was', async () => {
    const { body } = await share({ files: { 'index.html': '<html><body><p>a</p></body></html>', 'app.js': 'let a = 1;' } });
    const page = await (await call(`/r/${body.id}/files/index.html`)).text();
    expect(page).toMatch(/<script src="\/review\/bridge\.js"><\/script><\/body>/);
    expect(await (await call(`/r/${body.id}/files/app.js`)).text()).toBe('let a = 1;');
    expect(await (await env.FILES.get(`${body.id}/index.html`)).text()).toBe('<html><body><p>a</p></body></html>');
  });
});

const HOUR = 3_600_000;
const GB = 1024 ** 3;
const shareFrom = (ip, opts) => call('/api/links', { method: 'POST', body: shareForm(opts), headers: { origin: APP, 'cf-connecting-ip': ip } });
const at = (time) => vi.setSystemTime(new Date(time));
const startClock = () => { vi.useFakeTimers({ toFake: ['Date'] }); at('2027-01-01T00:00:00Z'); };
const rows = async (sql) => (await env.DB.prepare(sql).all()).results;

describe('how many links one network can make', () => {
  // Mutation: raise or drop the hourly limit, or count every network together.
  it('takes 10 links an hour from one address and says when to try again', async () => {
    startClock();
    for (let i = 0; i < 10; i++) expect((await shareFrom('203.0.113.7')).status).toBe(201);
    at('2027-01-01T00:18:00Z');
    const res = await shareFrom('203.0.113.7');
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe(String(42 * 60));
    expect((await res.json()).error).toBe('Your network has made 10 review links in the last hour, the most allowed. Try again in 42 minutes.');
    expect((await shareFrom('203.0.113.8')).status).toBe(201);
    at('2027-01-01T01:00:01Z');
    expect((await shareFrom('203.0.113.7')).status).toBe(201);
  });

  // Mutation: drop the daily limit.
  it('takes 30 links a day from one address', async () => {
    startClock();
    for (const hour of [0, 2, 4]) {
      at(Date.parse('2027-01-01T00:00:00Z') + hour * HOUR);
      for (let i = 0; i < 10; i++) expect((await shareFrom('203.0.113.7')).status).toBe(201);
    }
    at('2027-01-01T06:00:00Z');
    const res = await shareFrom('203.0.113.7');
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe(String(18 * 3600));
    expect((await res.json()).error).toBe('Your network has made 30 review links in the last day, the most allowed. Try again in 18 hours.');
    at('2027-01-02T00:00:01Z');
    expect((await shareFrom('203.0.113.7')).status).toBe(201);
  });

  // Mutation: count first and record after, so a burst slips past.
  it('holds the limit when the requests arrive at once', async () => {
    const all = await Promise.all(Array.from({ length: 15 }, () => shareFrom('203.0.113.7')));
    expect(all.filter((r) => r.status === 201)).toHaveLength(10);
    expect(all.filter((r) => r.status === 429)).toHaveLength(5);
  });

  // Mutation: keep the count when no link was made.
  it('does not count an upload that was refused', async () => {
    for (let i = 0; i < 12; i++) expect((await shareFrom('203.0.113.7', { manifest: { entry: 'missing.html' } })).status).toBe(400);
    expect((await shareFrom('203.0.113.7')).status).toBe(201);
  });

  // A home network holds a whole /64 of IPv6 addresses.
  it('counts an IPv6 network as one', async () => {
    for (let i = 1; i <= 10; i++) expect((await shareFrom(`2001:db8:1:2::${i}`)).status).toBe(201);
    expect((await shareFrom('2001:0db8:0001:0002:aaaa:bbbb:cccc:dddd')).status).toBe(429);
    expect((await shareFrom('2001:db8:1:3::1')).status).toBe(201);
  });

  // Mutation: store the address, or hash it without the salt.
  it('keeps only a salted hash of the address', async () => {
    env.IP_SALT = 'pepper';
    await shareFrom('203.0.113.7');
    const [hit] = await rows('SELECT * FROM hits');
    expect(JSON.stringify(hit)).not.toContain('203.0.113.7');
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('pepper:203.0.113.7'));
    expect(hit.who).toBe(Buffer.from(digest).toString('hex'));
  });

  it('makes its own salt when none is set, and keeps using it', async () => {
    await shareFrom('203.0.113.7');
    await shareFrom('203.0.113.7');
    const hits = await rows('SELECT who FROM hits');
    expect(hits[0].who).toMatch(/^[0-9a-f]{64}$/);
    expect(hits[0].who).toBe(hits[1].who);
    expect(await rows('SELECT value FROM settings')).toEqual([{ value: expect.stringMatching(/^[0-9a-f]{32}$/) }]);
  });

  // Mutation: never prune.
  it('forgets addresses after a day on the daily sweep', async () => {
    startClock();
    await shareFrom('203.0.113.7');
    at('2027-01-01T23:00:00Z');
    await shareFrom('203.0.113.8');
    at('2027-01-02T00:00:01Z');
    await worker.scheduled({}, env, { waitUntil() {} });
    expect(await rows('SELECT * FROM hits')).toHaveLength(1);
  });
});

describe('how much all links can hold', () => {
  const filled = async (bytes, expires = '2999-01-01T00:00:00Z') => {
    await call(`/api/links/${'0'.repeat(32)}`); // makes the tables
    await env.DB.prepare('INSERT INTO links (id, owner_hash, name, entry, notes, files, bytes, created, expires) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(`${bytes}`, 'x', 'x', 'index.html', '[]', 1, bytes, '2026-01-01T00:00:00Z', expires).run();
  };

  // Mutation: drop the total limit, or leave the files of a refused link behind.
  it('refuses a link that would pass 5 GB and keeps none of it', async () => {
    await filled(5 * GB - 10);
    const res = await shareFrom('203.0.113.7');
    expect(res.status).toBe(507);
    expect((await res.json()).error).toBe('Review links are full: shared prototypes have reached 5 GB in all. Try again in a few days, when older links have ended.');
    expect(env.FILES.objects.size).toBe(0);
    expect(await rows('SELECT * FROM hits')).toHaveLength(0);
  });

  it('takes a link that fits exactly', async () => {
    await filled(5 * GB - 3);
    expect((await shareFrom('203.0.113.7', { files: { 'index.html': 'abc' } })).status).toBe(201);
  });

  // Mutation: count ended links too.
  it('does not count links that have ended', async () => {
    await filled(5 * GB, '2026-01-31T00:00:00Z');
    expect((await shareFrom('203.0.113.7')).status).toBe(201);
  });
});

describe('cors', () => {
  it.each([APP, 'http://localhost:4400', 'http://localhost'])('allows %s', async (origin) => {
    const res = await call('/api/links', { method: 'OPTIONS', headers: { origin, 'access-control-request-method': 'POST' } });
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe(origin);
    expect(res.headers.get('access-control-allow-headers')).toMatch(/authorization/i);
  });

  // Mutation: allow any origin.
  it.each(['https://evil.example', 'http://localhost.evil.example', 'https://jamesmadson.github.io.evil.example'])('refuses %s', async (origin) => {
    const pre = await call('/api/links', { method: 'OPTIONS', headers: { origin, 'access-control-request-method': 'POST' } });
    expect(pre.headers.get('access-control-allow-origin')).toBeNull();
    const res = await call('/api/links', { method: 'POST', body: shareForm(), headers: { origin } });
    expect(res.status).toBe(403);
    expect(env.FILES.objects.size).toBe(0);
  });

  it('lets the review page post from its own origin', async () => {
    const { body } = await share();
    expect((await comment(body.id, {}, { origin: BASE })).status).toBe(201);
  });
});
