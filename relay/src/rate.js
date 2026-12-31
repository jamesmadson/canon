/**
 * How often one network may make things. Addresses are never stored: only a
 * salted SHA-256, in D1, which the daily sweep drops after a day.
 */
import * as store from './store.js';
import { Refusal } from './check.js';
import { randomId, sha256 } from './ids.js';

/** An IPv6 network is handed a /64 at least, so that is what counts as one. */
export function networkOf(ip) {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.toLowerCase().split('::');
  const groups = head ? head.split(':') : [];
  if (tail !== undefined) {
    const rest = tail ? tail.split(':') : [];
    groups.push(...Array(Math.max(0, 8 - groups.length - rest.length)).fill('0'), ...rest);
  }
  return `${groups.slice(0, 4).map((g) => (Number.parseInt(g, 16) || 0).toString(16)).join(':')}::/64`;
}

/** IP_SALT is a secret on the live relay. Without one, a random salt is made once and kept in D1. */
async function whoOf(request, env) {
  // Cloudflare sets this header; it is missing only off Cloudflare, where all callers count as one.
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const salt = env.IP_SALT || await store.saltOf(env.DB, randomId());
  return sha256(`${salt}:${networkOf(ip)}`);
}

const count = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`;
function waitWords(ms) {
  if (ms < 90_000) return count(Math.ceil(ms / 1000), 'second');
  if (ms < 90 * 60_000) return count(Math.ceil(ms / 60_000), 'minute');
  return count(Math.ceil(ms / 3_600_000), 'hour');
}

/**
 * Counts one more `kind` for this network, or throws a 429. Each window is
 * { ms, max, said }, where said finishes "Your network has". Returns a function
 * that takes the count back, for a request that made nothing.
 */
export async function take(request, env, kind, windows) {
  const now = Date.now();
  const hit = { id: randomId(), who: await whoOf(request, env), kind, created: new Date(now).toISOString() };
  const bounds = windows.map((w) => ({ ...w, since: new Date(now - w.ms).toISOString() }));
  if (await store.addHit(env.DB, hit, bounds)) return () => store.removeHit(env.DB, hit.id);
  let wait = 0;
  let said = bounds[0].said;
  for (const w of bounds) {
    // The oldest of the newest `max`: once it leaves the window there is room.
    const oldest = await store.nthNewestHit(env.DB, hit.who, kind, w.max);
    if (!oldest || oldest <= w.since) continue;
    const left = Date.parse(oldest) + w.ms - now;
    if (left > wait) { wait = left; said = w.said; }
  }
  throw new Refusal(`Your network has ${said}, the most allowed. Try again in ${waitWords(wait)}.`, 429, { 'retry-after': String(Math.max(1, Math.ceil(wait / 1000))) });
}
