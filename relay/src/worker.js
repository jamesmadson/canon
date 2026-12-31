/**
 * Canon's review relay. A person shares one prototype from Canon's sample
 * project; anyone with the link opens it at /r/<id>/ and pins comments,
 * which Canon pulls back as notes. Files live in R2 (FILES), links and
 * comments in D1 (DB). Web APIs only.
 */
import * as store from './store.js';
import { LIMITS, Refusal, commentOf, manifestOf, safePath } from './check.js';
import { endedPage, reviewPage } from './review.js';
import { appOrigin, corsHeaders, typeOf, withBridge } from './http.js';
import { randomId, sha256 } from './ids.js';
import { take } from './rate.js';

const DAY = 86_400_000;
const LINKS_PER_NETWORK = [
  { ms: 3_600_000, max: LIMITS.linksPerHour, said: `made ${LIMITS.linksPerHour} review links in the last hour` },
  { ms: DAY, max: LIMITS.linksPerDay, said: `made ${LIMITS.linksPerDay} review links in the last day` },
];
const COMMENTS_PER_NETWORK = [{ ms: 60_000, max: LIMITS.networkPerMinute, said: `posted ${LIMITS.networkPerMinute} comments in the last minute` }];
const FULL = 'Review links are full: shared prototypes have reached 5 GB in all. Try again in a few days, when older links have ended.';
const ID = /^[0-9a-f]{32}$/;

/* ── Small helpers ─────────────────────────────────────────────────────── */
const iso = (ms = Date.now()) => new Date(ms).toISOString();

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
});
const refuse = (message, status = 400, headers = {}) => json({ error: message }, status, headers);
const ENDED = 'This link has ended. Ask whoever shared it for a new one.';
const MISSING = 'There is no review link at this address. Check the link, or ask whoever shared it for a new one.';

/* ── Links ─────────────────────────────────────────────────────────────── */
const isEnded = (link) => Date.parse(link.expires) <= Date.now();

/** The link, or a Response saying it is gone. */
async function liveLink(env, id) {
  if (!ID.test(id)) return { gone: refuse(MISSING, 404) };
  const link = await store.getLink(env.DB, id);
  if (!link) return { gone: refuse(MISSING, 404) };
  if (isEnded(link)) return { gone: refuse(ENDED, 410) };
  return { link };
}

async function removeFiles(env, id) {
  let cursor;
  do {
    const page = await env.FILES.list({ prefix: `${id}/`, cursor, limit: 1000 });
    if (page.objects.length) await env.FILES.delete(page.objects.map((o) => o.key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}

async function createLink(request, env) {
  // Counted before the upload is read, so a burst can't slip past; given back when no link is made.
  const giveBack = await take(request, env, 'link', LINKS_PER_NETWORK);
  try {
    return await storeLink(request, env);
  } catch (err) {
    await giveBack().catch(() => {});
    throw err;
  }
}

async function storeLink(request, env) {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > LIMITS.maxBytes + 1024 * 1024) throw new Refusal('The prototype is larger than 50 MB. Share a smaller copy.', 413);
  let form;
  try { form = await request.formData(); } catch { throw new Refusal('Send the prototype as multipart form data with a manifest and its files.'); }
  const files = [];
  const paths = new Set();
  let bytes = 0;
  for (const [key, value] of form) {
    if (!key.startsWith('file:') || typeof value === 'string') continue;
    const path = key.slice(5);
    if (!safePath(path)) throw new Refusal(`"${path.slice(0, 80)}" is not a path inside the prototype. Rename the file and share again.`);
    if (paths.has(path)) throw new Refusal(`"${path.slice(0, 80)}" was sent twice. Share the prototype again.`);
    paths.add(path);
    files.push({ path, file: value });
    bytes += value.size;
    if (files.length > LIMITS.maxFiles) throw new Refusal(`The prototype has more than ${LIMITS.maxFiles} files. Share a smaller copy.`, 413);
    if (bytes > LIMITS.maxBytes) throw new Refusal('The prototype is larger than 50 MB. Share a smaller copy.', 413);
  }
  const manifest = manifestOf(String(form.get('manifest') ?? ''), paths);
  if ((await store.liveBytes(env.DB, iso())) + bytes > LIMITS.maxTotalBytes) throw new Refusal(FULL, 507);
  const id = randomId();
  const ownerKey = randomId();
  try {
    // A few at a time, so a large prototype doesn't open thousands of writes at once.
    for (let i = 0; i < files.length; i += 20) {
      await Promise.all(files.slice(i, i + 20).map(async ({ path, file }) =>
        env.FILES.put(`${id}/${path}`, await file.arrayBuffer(), { httpMetadata: { contentType: typeOf(path) } })));
    }
    const created = Date.now();
    const kept = await store.createLink(env.DB, {
      id, ownerHash: await sha256(ownerKey), name: manifest.name, entry: manifest.entry, width: manifest.width,
      notes: manifest.notes, files: files.length, bytes, created: iso(created), expires: iso(created + LIMITS.days * DAY),
    }, LIMITS.maxTotalBytes);
    // Another upload took the room while this one was being stored.
    if (!kept) throw new Refusal(FULL, 507);
  } catch (err) {
    await removeFiles(env, id).catch(() => {});
    throw err;
  }
  const url = `${new URL(request.url).origin}/r/${id}/`;
  return json({ id, ownerKey, url }, 201);
}

async function endLink(request, env, id) {
  if (!ID.test(id)) return refuse(MISSING, 404);
  const link = await store.getLink(env.DB, id);
  if (!link) return refuse(MISSING, 404);
  const key = /^Bearer ([0-9a-f]{32})$/.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!key || (await sha256(key)) !== link.ownerHash) return refuse('Only the person who shared this link can end it.', 403);
  await removeFiles(env, id);
  await store.deleteLink(env.DB, id);
  return new Response(null, { status: 204 });
}

/* ── Comments ──────────────────────────────────────────────────────────── */
async function postComment(request, env, link) {
  let body;
  try { body = await request.json(); } catch { throw new Refusal('Send the comment as JSON with name, text, px and py.'); }
  const c = commentOf(body);
  const recent = await store.countSince(env.DB, link.id, iso(Date.now() - 60_000));
  if (recent >= LIMITS.perMinute) throw new Refusal('This link has had 60 comments in the last minute. Wait a minute and post again.', 429);
  await take(request, env, 'comment', COMMENTS_PER_NETWORK);
  const made = await store.addComment(env.DB, { id: randomId(), linkId: link.id, ...c, created: iso() });
  return json(made, 201);
}

/* ── Files ─────────────────────────────────────────────────────────────── */
// The prototype runs on an opaque origin wherever it is opened, so its scripts can't read the review page or
// its storage. It may load and send only within its own folder, plus the review bridge. There is no
// frame-ancestors here: a prototype framing its own pages has an opaque ancestor, which 'self' would refuse.
function filePolicy(origin, id) {
  const own = `${origin}/r/${id}/files/`;
  return [
    'sandbox allow-scripts allow-forms allow-popups allow-modals allow-downloads',
    `default-src ${own} data: blob:`,
    `script-src ${own} ${origin}/review/bridge.js 'unsafe-inline' 'unsafe-eval' blob:`,
    `style-src ${own} 'unsafe-inline'`,
    `connect-src ${own} data: blob:`,
    `form-action ${own}`,
    `base-uri ${own}`,
    "object-src 'none'",
  ].join('; ');
}

async function serveFile(env, link, rawPath, origin) {
  let path;
  try { path = decodeURIComponent(rawPath); } catch { return new Response('Not found', { status: 404 }); }
  if (path === '' || path.endsWith('/')) path += 'index.html';
  if (!safePath(path)) return new Response('Not found', { status: 404 });
  const obj = await env.FILES.get(`${link.id}/${path}`);
  if (!obj) return new Response('That file is not in this prototype.', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  const type = typeOf(path);
  const headers = {
    'content-security-policy': filePolicy(origin, link.id),
    'access-control-allow-origin': '*',
    'cache-control': 'private, max-age=60',
    'content-type': type,
  };
  if (type.startsWith('text/html')) return new Response(withBridge(await obj.text()), { headers });
  return new Response(obj.body, { headers });
}

/* ── Routing ───────────────────────────────────────────────────────────── */
async function route(request, env) {
  const url = new URL(request.url);
  const parts = url.pathname.split('/');
  const method = request.method;

  if (parts[1] === 'api') {
    const origin = request.headers.get('origin');
    const own = origin === url.origin;
    if (method === 'OPTIONS') return new Response(null, { status: 204 });
    if (origin && !own && !appOrigin(origin)) return refuse('Requests from this site are not allowed.', 403);
    await store.ensureSchema(env.DB);
    const [, , what, id, sub] = parts;
    if (what !== 'links') return refuse('Not found.', 404);
    if (!id && method === 'POST') return createLink(request, env);
    if (id && !sub && method === 'DELETE') return endLink(request, env, id);
    if (id && (!sub || sub === 'comments')) {
      const { link, gone } = await liveLink(env, id);
      if (gone) return gone;
      if (!sub && method === 'GET') { const { ownerHash, ...shown } = link; return json(shown); }
      if (sub === 'comments' && method === 'GET') return json({ comments: await store.listComments(env.DB, id, url.searchParams.get('since') || undefined) });
      if (sub === 'comments' && method === 'POST') return postComment(request, env, link);
    }
    return refuse('Not found.', 404);
  }

  if (parts[1] === 'r' && parts[2]) {
    const id = parts[2];
    await store.ensureSchema(env.DB);
    if (parts.length === 3) return Response.redirect(`${url.origin}/r/${id}/`, 301);
    const found = ID.test(id) ? await store.getLink(env.DB, id) : null;
    const ended = !found || isEnded(found);
    if (parts[3] === 'files') {
      if (ended) return new Response(ENDED, { status: found ? 410 : 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
      return serveFile(env, found, parts.slice(4).join('/'), url.origin);
    }
    if (parts.length === 4 && parts[3] === '') {
      const page = ended ? endedPage() : reviewPage(found);
      return new Response(page, { status: ended ? (found ? 410 : 404) : 200, headers: PAGE_HEADERS });
    }
  }
  return new Response('Not found', { status: 404 });
}

const PAGE_HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'self'; frame-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; object-src 'none'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
};

export default {
  async fetch(request, env) {
    let res;
    try {
      res = await route(request, env);
    } catch (err) {
      res = err instanceof Refusal ? refuse(err.message, err.status, err.headers) : refuse('Something went wrong on the relay. Try again in a minute.', 500);
      if (!(err instanceof Refusal)) console.error(err);
    }
    const headers = new Headers(res.headers);
    headers.set('x-content-type-options', 'nosniff');
    if (new URL(request.url).pathname.startsWith('/api/')) {
      for (const [k, v] of Object.entries(corsHeaders(request))) headers.set(k, v);
    }
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  },

  /** Once a day: remove links past their 30 days, with their files and comments. */
  async scheduled(_event, env) {
    await store.ensureSchema(env.DB);
    for (const id of await store.expiredLinks(env.DB, iso())) {
      await removeFiles(env, id);
      await store.deleteLink(env.DB, id);
    }
    await store.pruneHits(env.DB, iso(Date.now() - DAY));
  },
};
