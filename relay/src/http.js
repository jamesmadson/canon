/**
 * Pieces of the Worker that aren't handlers. The Worker's main module may
 * export only its handlers, so these live here.
 */

const APP_ORIGINS = ['https://jamesmadson.github.io'];

/** Canon's app on GitHub Pages, or one running on this machine for development. */
export function appOrigin(origin) {
  if (!origin) return false;
  return APP_ORIGINS.includes(origin) || /^http:\/\/localhost(:\d{1,5})?$/.test(origin);
}

export function corsHeaders(request) {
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

