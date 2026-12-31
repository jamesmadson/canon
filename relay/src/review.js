/**
 * The review page at /r/<id>/: the prototype in a sandboxed frame, pins over
 * it and a comment card. The page's script, styles, the bridge the frame
 * runs and the fonts are static files in public/.
 */

/** JSON for a script tag: no markup in a name can close the tag. */
export const embed = (data) => JSON.stringify(data)
  .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
  .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

const escapeAttr = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The frame runs the prototype's own scripts on an opaque origin: no allow-same-origin. */
export const FRAME_SANDBOX = 'allow-scripts allow-forms allow-popups allow-modals';

const head = (title) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<link rel="icon" href="data:,">
<title>${escapeAttr(title)}</title>
<link rel="preload" href="/fonts/Geist-Regular.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/review/review.css">
</head>`;

export function reviewPage(link) {
  const shown = { id: link.id, name: link.name, entry: link.entry, width: link.width, notes: link.notes, expires: link.expires };
  const src = `/r/${link.id}/files/${link.entry.split('/').map(encodeURIComponent).join('/')}`;
  return `${head(`${link.name}: review`)}
<body>
<header class="bar">
  <div class="title">
    <span class="mark" aria-hidden="true"><span class="dot"></span></span>
    <h1 id="name">${escapeAttr(link.name)}</h1>
  </div>
  <div class="actions">
    <span class="count" id="count" aria-live="polite"></span>
    <button type="button" class="pill add" id="add" aria-pressed="false" aria-keyshortcuts="C">
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 3.5h10a1 1 0 0 1 1 1V10a1 1 0 0 1-1 1H7l-3 2.5V11H3a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>
      <span class="add-label">Comment</span>
    </button>
  </div>
</header>
<main class="stage" id="stage">
  <div class="frame" id="frame">
    <iframe id="proto" title="${escapeAttr(link.name)}" src="${escapeAttr(src)}" sandbox="${FRAME_SANDBOX}" referrerpolicy="no-referrer"></iframe>
    <div class="pins" id="pins"><div class="pins-page" id="pins-page"></div></div>
    <div class="placer" id="placer" hidden></div>
  </div>
</main>
<p class="status" id="status" role="status"></p>
<section class="card" id="card" hidden></section>
<script type="application/json" id="link-data">${embed(shown)}</script>
<script type="module" src="/review/review.js"></script>
</body>
</html>`;
}

export function endedPage() {
  return `${head('Link ended')}
<body class="ended-body">
<main class="ended">
  <span class="mark" aria-hidden="true"><span class="dot"></span></span>
  <h1>This link has ended</h1>
  <p>Review links last 30 days, and the person who shared one can end it sooner. Ask them for a new&nbsp;link.</p>
</main>
</body>
</html>`;
}
