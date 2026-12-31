/**
 * Canon's review relay. A person shares one prototype from Canon's sample
 * project; anyone with the link opens it at /r/<id>/ and pins comments,
 * which Canon pulls back as notes. Files live in R2 (FILES), links and
 * comments in D1 (DB). Web APIs only.
 */
import * as store from './store.js';
import { LIMITS, Refusal, commentOf, manifestOf, safePath } from './check.js';
import { endedPage, reviewPage } from './review.js';

const DAY = 86_400_000;
const ID = /^[0-9a-f]{32}$/;
const APP_ORIGINS = ['https://jamesmadson.github.io'];

/* ── Small helpers ─────────────────────────────────────────────────────── */
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
/** 128 random bits as 32 hex digits. */
const randomId = () => hex(crypto.getRandomValues(new Uint8Array(16)));
const sha256 = async (text) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
const iso = (ms = Date.now()) => new Date(ms).toISOString();

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
});
const refuse = (message, status = 400) => json({ error: message }, status);
const ENDED = 'This link has ended. Ask whoever shared it for a new one.';
const MISSING = 'There is no review link at this address. Check the link, or ask whoever shared it for a new one.';

/** Canon's app on GitHub Pages, or one running on this machine for development. */
export function appOrigin(origin) {
  if (!origin) return false;
  return APP_ORIGINS.includes(origin) || /^http:\/\/localhost(:\d{1,5})?$/.test(origin);
}

function corsHeaders(request) {
  const origin = request.headers.get('origin');
  if (!appOrigin(origin)) return { vary: 'Origin' };
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
    'access-control-allow-headers': 'Content-Type, Authorization',
    'access-control-max-age': '600',
    vary: 'Origin',
  };
}

/* ── File types ────────────────────────────────────────────────────────── */
const TYPES = {
  html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', json: 'application/json; charset=utf-8',
  map: 'application/json; charset=utf-8', txt: 'text/plain; charset=utf-8', xml: 'application/xml; charset=utf-8',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  avif: 'image/avif', ico: 'image/x-icon', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
  mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav', wasm: 'application/wasm', pdf: 'application/pdf',
};
export const typeOf = (path) => TYPES[path.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream';

/** The prototype's pages tell the review page where they are scrolled and where anchors sit. */
export const BRIDGE_TAG = '<script src="/review/bridge.js"></script>';
export function withBridge(html) {
  const at = html.toLowerCase().lastIndexOf('</body>');
  return at === -1 ? html + BRIDGE_TAG : html.slice(0, at) + BRIDGE_TAG + html.slice(at);
}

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
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > LIMITS.maxBytes + 1024 * 1024) throw new Refusal('The prototype is larger than 50 MB. Share a smaller copy.', 413);
  let form;
  try { form = await request.formData(); } catch { throw new Refusal('Send the prototype as multipart form data with a manifest and its files.'); }
  const files = [];
  let bytes = 0;
  for (const [key, value] of form) {
    if (!key.startsWith('file:') || typeof value === 'string') continue;
    const path = key.slice(5);
    if (!safePath(path)) throw new Refusal(`"${path.slice(0, 80)}" is not a path inside the prototype.`);
    files.push({ path, file: value });
    bytes += value.size;
    if (files.length > LIMITS.maxFiles) throw new Refusal(`The prototype has more than ${LIMITS.maxFiles} files. Share a smaller copy.`, 413);
    if (bytes > LIMITS.maxBytes) throw new Refusal('The prototype is larger than 50 MB. Share a smaller copy.', 413);
  }
  const manifest = manifestOf(String(form.get('manifest') ?? ''), new Set(files.map((f) => f.path)));
  const id = randomId();
  const ownerKey = randomId();
  try {
    // A few at a time, so a large prototype doesn't open thousands of writes at once.
    for (let i = 0; i < files.length; i += 20) {
      await Promise.all(files.slice(i, i + 20).map(async ({ path, file }) =>
        env.FILES.put(`${id}/${path}`, await file.arrayBuffer(), { httpMetadata: { contentType: typeOf(path) } })));
    }
    const created = Date.now();
    await store.createLink(env.DB, {
      id, ownerHash: await sha256(ownerKey), name: manifest.name, entry: manifest.entry, width: manifest.width,
      notes: manifest.notes, files: files.length, bytes, created: iso(created), expires: iso(created + LIMITS.days * DAY),
    });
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
  const made = await store.addComment(env.DB, { id: randomId(), linkId: link.id, ...c, created: iso() });
  return json(made, 201);
}

/* ── Files ─────────────────────────────────────────────────────────────── */
// The prototype runs on an opaque origin wherever it is opened, so its scripts can't read the review page or its storage.
const FILE_HEADERS = {
  'content-security-policy': 'sandbox allow-scripts allow-forms allow-popups allow-modals allow-downloads',
  'x-content-type-options': 'nosniff',
  'access-control-allow-origin': '*',
  'cache-control': 'private, max-age=60',
};

async function serveFile(env, link, rawPath) {
  let path;
  try { path = decodeURIComponent(rawPath); } catch { return new Response('Not found', { status: 404 }); }
  if (path === '' || path.endsWith('/')) path += 'index.html';
  if (!safePath(path)) return new Response('Not found', { status: 404 });
  const obj = await env.FILES.get(`${link.id}/${path}`);
  if (!obj) return new Response('That file is not in this prototype.', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  const type = typeOf(path);
  const headers = { ...FILE_HEADERS, 'content-type': type };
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
      return serveFile(env, found, parts.slice(4).join('/'));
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
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'self'; frame-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
};

export default {
  async fetch(request, env) {
    let res;
    try {
      res = await route(request, env);
    } catch (err) {
      res = err instanceof Refusal ? refuse(err.message, err.status) : refuse('Something went wrong on the relay. Try again in a minute.', 500);
      if (!(err instanceof Refusal)) console.error(err);
    }
    if (new URL(request.url).pathname.startsWith('/api/')) {
      const headers = new Headers(res.headers);
      for (const [k, v] of Object.entries(corsHeaders(request))) headers.set(k, v);
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
    }
    return res;
  },

  /** Once a day: remove links past their 30 days, with their files and comments. */
  async scheduled(_event, env) {
    await store.ensureSchema(env.DB);
    for (const id of await store.expiredLinks(env.DB, iso())) {
      await removeFiles(env, id);
      await store.deleteLink(env.DB, id);
    }
  },
};
