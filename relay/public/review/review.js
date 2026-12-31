/**
 * The review page. A reviewer gives a name once, turns on Comment, taps the
 * prototype and writes. Everyone with the link sees new comments within ten
 * seconds. Text from anyone is set as text, never as markup.
 */

export const NAME_KEY = 'canon-review-name';
export const POLL_MS = 10_000;
/** Each poll asks again for the last minute, so a comment saved late by a busy server is never missed. Ids keep it from showing twice. */
const OVERLAP_MS = 60_000;

export function initials(name) {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

export function ago(iso, now = Date.now()) {
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 60) return 'Just now';
  const m = Math.round(s / 60);
  if (m < 60) return m === 1 ? '1 minute ago' : `${m} minutes ago`;
  const h = Math.round(m / 60);
  if (h < 24) return h === 1 ? '1 hour ago' : `${h} hours ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'Yesterday' : `${d} days ago`;
}

/** The page of the prototype a path is on, from the frame's address. */
export function pageFromPath(pathname, id) {
  const prefix = `/r/${id}/files/`;
  if (!pathname.startsWith(prefix)) return null;
  let p;
  try { p = decodeURIComponent(pathname.slice(prefix.length)); } catch { return null; }
  return !p || p.endsWith('/') ? `${p}index.html` : p;
}

export function start({
  doc = document, win = window, link,
  fetch = win.fetch.bind(win),
  storage = win.localStorage,
  every = (fn, ms) => win.setInterval(fn, ms),
}) {
  const $ = (id) => doc.getElementById(id);
  const el = (tag, cls, text) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const frame = $('proto');
  const frameBox = $('frame');
  const pinsPage = $('pins-page');
  const placer = $('placer');
  const card = $('card');
  const addBtn = $('add');
  const status = $('status');
  const count = $('count');
  const coarse = win.matchMedia?.('(pointer: coarse)').matches ?? false;
  const narrow = () => win.matchMedia?.('(max-width: 600px)').matches ?? false;

  const s = {
    comments: new Map(),
    page: link.entry,
    view: { sx: 0, sy: 0, w: 0, h: 0 },
    spots: {},
    placing: false,
    draft: null,
    open: null,
    ended: false,
    lastSeen: null,
  };
  if (link.width) frameBox.style.maxWidth = `${link.width}px`;

  /* ── Name ── */
  const savedName = () => { try { return storage.getItem(NAME_KEY) || ''; } catch { return ''; } };
  const saveName = (n) => { try { storage.setItem(NAME_KEY, n); } catch { /* private window: asked again next time */ } };

  /* ── Bridge to the frame ── */
  let reqSeq = 0;
  const waiting = new Map();
  const post = (msg) => { try { frame.contentWindow?.postMessage({ canon: 'review', ...msg }, '*'); } catch { /* frame gone */ } };
  function ask(msg, ms = 800) {
    const req = ++reqSeq;
    return new Promise((resolve) => {
      const t = win.setTimeout(() => { waiting.delete(req); resolve(null); }, ms);
      waiting.set(req, (m) => { win.clearTimeout(t); resolve(m); });
      post({ ...msg, req });
    });
  }
  win.addEventListener('message', (e) => {
    if (e.source !== frame.contentWindow) return;
    const m = e.data;
    if (!m || m.canon !== 'review') return;
    if (m.type === 'state') {
      const page = pageFromPath(String(m.path ?? ''), link.id);
      const moved = page !== s.page || m.w !== s.view.w || m.h !== s.view.h;
      if (page && page !== s.page) { s.page = page; closeCard(); }
      s.view = { sx: Number(m.sx) || 0, sy: Number(m.sy) || 0, w: Number(m.w) || 0, h: Number(m.h) || 0 };
      if (moved) void locate(); else render();
    } else if (waiting.has(m.req)) {
      const done = waiting.get(m.req);
      waiting.delete(m.req);
      done(m);
    }
  });
  frame.addEventListener('load', () => post({ type: 'hello' }));

  /* ── What shows on this page ── */
  const all = () => [...link.notes.map((n) => ({ ...n, shared: true })), ...s.comments.values()];
  const onPage = () => all().filter((c) => (c.page ?? link.entry) === s.page);
  const width = () => s.view.w || frameBox.clientWidth || 0;
  /** Where a comment sits, in the page's pixels: on its element when found, else where it was left. */
  function spotOf(c) {
    const found = s.spots[c.id];
    if (found) return { x: found.x, y: found.y, lost: false };
    return { x: c.px * width(), y: c.py, lost: !!c.anchor && found === null };
  }
  async function locate() {
    const items = onPage().filter((c) => c.anchor).map((c) => ({ id: c.id, anchor: c.anchor }));
    if (items.length) {
      const reply = await ask({ type: 'place', items });
      if (reply?.spots) s.spots = { ...s.spots, ...reply.spots };
    }
    render();
  }

  /* ── Drawing ── */
  function render() {
    pinsPage.style.transform = `translate(${-s.view.sx}px, ${-s.view.sy}px)`;
    const shown = onPage();
    const keep = new Set();
    for (const c of shown) {
      keep.add(c.id);
      let pin = pinsPage.querySelector(`[data-id="${c.id}"]`);
      if (!pin) {
        pin = el('button', 'pin');
        pin.type = 'button';
        pin.dataset.id = c.id;
        pin.textContent = initials(c.name);
        pin.addEventListener('click', (e) => { e.stopPropagation(); openComment(c.id); });
        pinsPage.append(pin);
      }
      const at = spotOf(c);
      pin.style.left = `${at.x}px`;
      pin.style.top = `${at.y}px`;
      pin.classList.toggle('lost', at.lost);
      pin.classList.toggle('active', s.open === c.id);
      pin.setAttribute('aria-label', `Comment by ${c.name}${at.lost ? ', element not found' : ''}: ${c.text}`);
    }
    for (const pin of [...pinsPage.querySelectorAll('.pin[data-id]')]) if (!keep.has(pin.dataset.id)) pin.remove();
    pinsPage.querySelector('.pin.draft')?.remove();
    if (s.draft) {
      const d = el('span', 'pin draft', '+');
      d.setAttribute('aria-hidden', 'true');
      d.style.left = `${s.draft.x}px`;
      d.style.top = `${s.draft.y}px`;
      pinsPage.append(d);
    }
    const n = all().length;
    count.textContent = n === 1 ? '1 comment' : `${n} comments`;
    placeCard();
  }

  /* ── The card ── */
  let returnFocus = null;
  function showCard(build, label) {
    if (card.hidden) returnFocus = doc.activeElement;
    card.replaceChildren();
    card.hidden = false;
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', label);
    build(card);
    card.classList.remove('in');
    void card.offsetWidth;
    card.classList.add('in');
    placeCard();
  }
  function closeCard() {
    if (card.hidden) return;
    card.hidden = true;
    card.replaceChildren();
    s.open = null;
    s.draft = null;
    render();
    if (returnFocus && doc.contains(returnFocus)) returnFocus.focus?.();
    returnFocus = null;
  }
  function placeCard() {
    if (card.hidden) return;
    const at = s.draft ?? (s.open ? spotOf(all().find((c) => c.id === s.open) ?? { px: 0, py: 0 }) : null);
    if (!at || narrow()) { card.style.left = ''; card.style.top = ''; return; }
    const r = frameBox.getBoundingClientRect();
    const x = r.left + at.x - s.view.sx;
    const y = r.top + at.y - s.view.sy;
    const w = card.offsetWidth || 320;
    const h = card.offsetHeight || 200;
    const vw = win.innerWidth;
    const vh = win.innerHeight;
    let left = x + 34;
    if (left + w > vw - 12) left = Math.max(12, x - w - 12);
    const top = Math.min(Math.max(12, y - 30), Math.max(12, vh - h - 12));
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
  }

  function closeButton() {
    const b = el('button', 'icon-btn close');
    b.type = 'button';
    b.setAttribute('aria-label', 'Close');
    b.innerHTML = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
    b.addEventListener('click', closeCard);
    return b;
  }

  function openComment(id) {
    const c = all().find((x) => x.id === id);
    if (!c) return;
    setPlacing(false);
    s.draft = null;
    s.open = id;
    showCard((box) => {
      const head = el('div', 'card-head');
      const who = el('div', 'who');
      who.append(el('span', 'avatar', initials(c.name)), el('b', '', c.name));
      if (c.created) who.append(el('span', 'when', ago(c.created)));
      head.append(who, closeButton());
      const body = el('p', 'said', c.text);
      box.append(head, body);
      if (c.anchor?.label) box.append(el('p', 'on', `On ${c.anchor.label}`));
      if (spotOf(c).lost) box.append(el('p', 'on', 'That element is not on the page any more, so the comment shows where it was left.'));
    }, `Comment by ${c.name}`);
    render();
    card.querySelector('.close')?.focus();
  }

  function draftCard() {
    showCard((box) => {
      const form = el('form', 'compose');
      form.noValidate = true;
      const head = el('div', 'card-head');
      head.append(el('h2', '', 'New comment'), closeButton());
      form.append(head);
      const known = savedName();
      const nameRow = el('div', 'name-row');
      const nameLabel = el('label', 'label', 'Your name');
      nameLabel.htmlFor = 'name-field';
      const nameField = el('input', 'field');
      Object.assign(nameField, { id: 'name-field', name: 'name', autocomplete: 'name', maxLength: 60, value: known, required: true });
      nameRow.append(nameLabel, nameField);
      if (known) {
        nameRow.hidden = true;
        const as = el('p', 'as');
        as.append(doc.createTextNode(`Commenting as ${known}. `));
        const change = el('button', 'link-btn', 'Change');
        change.type = 'button';
        change.addEventListener('click', () => { as.remove(); nameRow.hidden = false; nameField.focus(); nameField.select(); });
        as.append(change);
        form.append(as);
      }
      form.append(nameRow);
      const textLabel = el('label', 'label sr', 'Comment');
      textLabel.htmlFor = 'text-field';
      const text = el('textarea', 'field');
      Object.assign(text, { id: 'text-field', name: 'text', rows: 3, maxLength: 2000, placeholder: 'Write a comment', required: true });
      const error = el('p', 'error');
      error.id = 'card-error';
      error.setAttribute('role', 'alert');
      const row = el('div', 'row');
      const cancel = el('button', 'pill ghost', 'Cancel');
      cancel.type = 'button';
      cancel.addEventListener('click', closeCard);
      const send = el('button', 'pill primary', 'Post');
      send.type = 'submit';
      row.append(cancel, send);
      form.append(textLabel, text, error, row);
      text.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); form.requestSubmit?.(); } });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = nameField.value.trim();
        const said = text.value.trim();
        const fail = (msg, field) => { error.textContent = msg; field?.setAttribute('aria-invalid', 'true'); field?.focus(); };
        nameField.removeAttribute('aria-invalid');
        text.removeAttribute('aria-invalid');
        if (!name) { nameRow.hidden = false; return fail('Add your name so others know who commented.', nameField); }
        if (!said) return fail('Write a comment before posting.', text);
        send.disabled = true;
        error.textContent = '';
        const ok = await postComment({ name, text: said });
        send.disabled = false;
        if (ok === true) return;
        fail(ok);
      });
      box.append(form);
    }, 'New comment');
    const first = !savedName() ? 'name-field' : 'text-field';
    $(first)?.focus();
  }

  /* ── Placing ── */
  function setPlacing(on) {
    s.placing = on && !s.ended;
    placer.hidden = !s.placing;
    addBtn.setAttribute('aria-pressed', String(s.placing));
    addBtn.querySelector('.add-label').textContent = s.placing ? 'Cancel' : 'Comment';
    say(s.placing ? (coarse ? 'Tap the prototype where your comment goes.' : 'Click the prototype where your comment goes. Esc cancels.') : '');
  }
  addBtn.addEventListener('click', () => {
    if (s.placing || s.draft) { closeCard(); setPlacing(false); return; }
    closeCard();
    setPlacing(true);
  });
  placer.addEventListener('pointerdown', async (e) => {
    if (e.button !== 0 && e.button !== undefined) return;
    e.preventDefault();
    const r = placer.getBoundingClientRect();
    const vx = e.clientX - r.left;
    const vy = e.clientY - r.top;
    const x = vx + s.view.sx;
    const y = vy + s.view.sy;
    setPlacing(false);
    s.open = null;
    s.draft = { x, y, px: width() ? Math.min(1, Math.max(0, x / width())) : 0, py: Math.max(0, y), page: s.page };
    render();
    draftCard();
    const reply = await ask({ type: 'anchor', x, y });
    if (s.draft && s.draft.x === x && s.draft.y === y && reply?.anchor) s.draft.anchor = reply.anchor;
  });

  /* ── Talking to the relay ── */
  const api = (path, init) => fetch(`/api/links/${link.id}${path}`, init);
  function ended() {
    s.ended = true;
    closeCard();
    setPlacing(false);
    doc.body.classList.add('is-ended');
    const stage = $('stage');
    const box = el('div', 'ended');
    box.append(el('h2', '', 'This link has ended'));
    const p = el('p', '', 'Review links last 30 days, and the person who shared one can end it sooner. Ask them for a new\u00a0link.');
    box.append(p);
    stage.replaceChildren(box);
    addBtn.hidden = true;
  }
  function take(list) {
    let added = false;
    for (const c of list) {
      if (!s.comments.has(c.id)) added = true;
      s.comments.set(c.id, c);
      if (!s.lastSeen || c.created > s.lastSeen) s.lastSeen = c.created;
    }
    return added;
  }
  async function poll() {
    if (s.ended) return;
    const since = s.lastSeen ? `?since=${encodeURIComponent(new Date(Date.parse(s.lastSeen) - OVERLAP_MS).toISOString())}` : '';
    try {
      const res = await api(`/comments${since}`);
      if (res.status === 404 || res.status === 410) return ended();
      if (!res.ok) return;
      const { comments } = await res.json();
      if (take(comments)) await locate();
    } catch { /* offline for a moment: the next poll tries again */ }
  }
  async function postComment({ name, text }) {
    const d = s.draft;
    if (!d) return 'Place the comment on the prototype again.';
    try {
      const res = await api('/comments', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, text, px: d.px, py: d.py, page: d.page, ...(d.anchor ? { anchor: d.anchor } : {}) }),
      });
      if (res.status === 404 || res.status === 410) { ended(); return true; }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) return body.error || 'The comment was not saved. Try again.';
      saveName(name);
      take([body]);
      if (d.anchor) s.spots[body.id] = { x: d.x, y: d.y };
      s.draft = null;
      closeCard();
      say('Comment posted.');
      return true;
    } catch {
      return 'Could not reach the review server. Check your connection and try again.';
    }
  }

  let sayTimer;
  function say(text) {
    status.textContent = text;
    win.clearTimeout(sayTimer);
    if (text && !s.placing) sayTimer = win.setTimeout(() => { if (!s.placing) status.textContent = ''; }, 3200);
  }

  /* ── Keys and resizing ── */
  doc.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const typing = e.target instanceof win.HTMLElement && e.target.closest('input, textarea, [contenteditable]');
    if (e.key === 'Escape') {
      if (!card.hidden) closeCard();
      else if (s.placing) setPlacing(false);
    } else if ((e.key === 'c' || e.key === 'C') && !typing && !s.ended) {
      e.preventDefault();
      closeCard();
      setPlacing(true);
    }
  });
  win.addEventListener('resize', () => placeCard());

  render();
  void poll();
  every(() => { if (doc.visibilityState !== 'hidden') void poll(); }, POLL_MS);
  doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'visible') void poll(); });

  return { state: s, poll, render };
}

const data = typeof document !== 'undefined' ? document.getElementById('link-data') : null;
if (data) start({ link: JSON.parse(data.textContent) });
