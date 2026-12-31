// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { embed, reviewPage } from '../src/review.js';
import { NAME_KEY, POLL_MS, ago, initials, pageFromPath, start } from '../public/review/review.js';

const css = readFileSync(join(dirname(new URL(import.meta.url).pathname), '../public/review/review.css'), 'utf8');

/* ── The page in a browser ── */
const LINK = {
  id: 'a'.repeat(32), name: 'Today ring', entry: 'index.html', width: 390, expires: '2027-02-01T00:00:00.000Z',
  notes: [{ id: 'note-1', name: 'Maya Lin', text: 'Make the number bigger.', px: 0.5, py: 262, page: 'index.html', anchor: { selector: '#ring-total', ox: 1, oy: 0, label: 'Minutes' } }],
};

function mount({ comments = [], name } = {}) {
  document.documentElement.innerHTML = new DOMParser().parseFromString(reviewPage(LINK), 'text/html').documentElement.innerHTML;
  localStorage.clear();
  if (name) localStorage.setItem(NAME_KEY, name);
  const posted = [];
  const fetch = vi.fn(async (url, init) => {
    if (init?.method === 'POST') {
      const body = JSON.parse(init.body);
      posted.push(body);
      const made = { id: `c${posted.length}`.padEnd(32, '0'), created: new Date().toISOString(), ...body };
      return new Response(JSON.stringify(made), { status: 201 });
    }
    return new Response(JSON.stringify({ comments }), { status: 200 });
  });
  let tick;
  const every = vi.fn((fn) => { tick = fn; });
  const frame = document.getElementById('proto');
  // The bridge inside the frame: answers where a click lands.
  frame.contentWindow.addEventListener('message', (e) => {
    const m = e.data;
    if (m.type === 'anchor') window.dispatchEvent(new MessageEvent('message', { source: frame.contentWindow, data: { canon: 'review', type: 'anchor', req: m.req, anchor: { selector: '#cta', ox: 0.5, oy: 0.5, label: 'Start' } } }));
    if (m.type === 'place') window.dispatchEvent(new MessageEvent('message', { source: frame.contentWindow, data: { canon: 'review', type: 'spots', req: m.req, spots: Object.fromEntries(m.items.map((i) => [i.id, null])) } }));
  });
  const app = start({ link: LINK, fetch, every, storage: localStorage });
  return { app, fetch, posted, every, tick: () => tick(), frame };
}
const flush = () => new Promise((r) => setTimeout(r, 0));
const tap = (el, x = 100, y = 50) => el.dispatchEvent(new MouseEvent('pointerdown', { clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true }));
const pins = () => [...document.querySelectorAll('#pins-page .pin:not(.draft)')];

describe('the review page', () => {
  afterEach(() => { document.documentElement.innerHTML = ''; });

  it('shows the shared notes as pins with initials', async () => {
    mount();
    await flush();
    expect(pins().map((p) => p.textContent)).toEqual(['ML']);
    expect(document.getElementById('count').textContent).toBe('1 comment');
  });

  // Mutation: drop the stored-position fallback.
  it('shows a note whose element is gone where it was left, marked as lost', async () => {
    const { frame } = mount();
    window.dispatchEvent(new MessageEvent('message', { source: frame.contentWindow, data: { canon: 'review', type: 'state', path: `/r/${LINK.id}/files/index.html`, sx: 0, sy: 0, w: 390, h: 900 } }));
    await new Promise((r) => setTimeout(r, 20));
    const pin = pins()[0];
    expect(pin.style.left).toBe('195px');
    expect(pin.style.top).toBe('262px');
    expect(pin.classList.contains('lost')).toBe(true);
  });

  // Mutation: ask for the name every time, or never keep it.
  it('asks for the name once and keeps it in localStorage', async () => {
    const first = mount();
    await flush();
    document.getElementById('add').click();
    tap(document.getElementById('placer'));
    await flush();
    const name = document.getElementById('name-field');
    expect(name.closest('.name-row').hidden).toBe(false);
    name.value = 'Ana Ruiz';
    document.getElementById('text-field').value = 'Bigger, please.';
    document.querySelector('.compose').dispatchEvent(new Event('submit', { cancelable: true }));
    await new Promise((r) => setTimeout(r, 20));
    expect(first.posted[0].name).toBe('Ana Ruiz');
    expect(localStorage.getItem(NAME_KEY)).toBe('Ana Ruiz');

    document.getElementById('add').click();
    tap(document.getElementById('placer'));
    await flush();
    expect(document.getElementById('name-field').closest('.name-row').hidden).toBe(true);
    expect(document.querySelector('.compose .as').textContent).toContain('Commenting as Ana Ruiz');
  });

  // Mutation: post without the anchor, or put the pin elsewhere.
  it('places a draft pin where the frame is tapped and posts it as a pin', async () => {
    const { posted } = mount({ name: 'Ana' });
    await flush();
    document.getElementById('add').click();
    expect(document.getElementById('placer').hidden).toBe(false);
    tap(document.getElementById('placer'), 120, 300);
    const draft = document.querySelector('.pin.draft');
    expect(draft.style.left).toBe('120px');
    expect(draft.style.top).toBe('300px');
    await new Promise((r) => setTimeout(r, 20));
    document.getElementById('text-field').value = 'Start is hard to find.';
    document.querySelector('.compose').dispatchEvent(new Event('submit', { cancelable: true }));
    await new Promise((r) => setTimeout(r, 20));
    expect(posted).toEqual([{ name: 'Ana', text: 'Start is hard to find.', px: expect.any(Number), py: 300, page: 'index.html', anchor: { selector: '#cta', ox: 0.5, oy: 0.5, label: 'Start' } }]);
    expect(document.querySelector('.pin.draft')).toBeNull();
    expect(pins().map((p) => p.textContent)).toEqual(['ML', 'A']);
    expect(document.getElementById('card').hidden).toBe(true);
    expect(document.getElementById('status').textContent).toBe('Comment posted.');
  });

  it('refuses an empty comment with words that say how to fix it', async () => {
    const { posted } = mount({ name: 'Ana' });
    await flush();
    document.getElementById('add').click();
    tap(document.getElementById('placer'));
    document.querySelector('.compose').dispatchEvent(new Event('submit', { cancelable: true }));
    await flush();
    expect(posted).toEqual([]);
    expect(document.getElementById('card-error').textContent).toBe('Write a comment before posting.');
  });

  // Mutation: change the interval, or stop merging by id.
  it('polls every 10 seconds and shows each comment once', async () => {
    const c = { id: 'b'.repeat(32), name: 'Lee', text: 'Nice', px: 0.1, py: 10, page: 'index.html', created: '2027-01-01T00:00:00.000Z' };
    const { every, tick, fetch } = mount({ comments: [c] });
    await flush();
    expect(every).toHaveBeenCalledWith(expect.any(Function), 10_000);
    expect(POLL_MS).toBe(10_000);
    tick();
    await flush();
    tick();
    await flush();
    expect(fetch.mock.calls.filter(([u]) => String(u).includes('/comments')).length).toBeGreaterThanOrEqual(3);
    expect(pins().map((p) => p.textContent)).toEqual(['ML', 'L']);
    expect(String(fetch.mock.calls.at(-1)[0])).toContain('since=2026-12-31T23%3A59%3A00.000Z');
  });

  // Mutation: set text with innerHTML.
  it('shows markup in a reviewer’s name or comment as text', async () => {
    const c = { id: 'b'.repeat(32), name: '<img src=x onerror=alert(1)>', text: '<b>bold</b>', px: 0.1, py: 10, page: 'index.html', created: new Date().toISOString() };
    mount({ comments: [c] });
    await new Promise((r) => setTimeout(r, 20));
    pins()[1].click();
    const card = document.getElementById('card');
    expect(card.querySelector('img')).toBeNull();
    expect(card.querySelector('.said b')).toBeNull();
    expect(card.querySelector('.said').textContent).toBe('<b>bold</b>');
    expect(card.querySelector('.who b').textContent).toBe('<img src=x onerror=alert(1)>');
  });

  it('says the link has ended when a poll finds it gone', async () => {
    const { fetch, tick } = mount();
    await flush();
    fetch.mockResolvedValueOnce(new Response('{}', { status: 410 }));
    tick();
    await flush();
    expect(document.getElementById('stage').textContent).toContain('This link has ended');
    expect(document.getElementById('add').hidden).toBe(true);
  });

  it('follows the frame to another page and shows that page’s pins only', async () => {
    const { frame } = mount();
    window.dispatchEvent(new MessageEvent('message', { source: frame.contentWindow, data: { canon: 'review', type: 'state', path: `/r/${LINK.id}/files/about/`, sx: 0, sy: 0, w: 390, h: 900 } }));
    await new Promise((r) => setTimeout(r, 20));
    expect(pins()).toEqual([]);
  });

  // Mutation: accept messages from any window.
  it('ignores messages that do not come from the frame', async () => {
    mount();
    window.dispatchEvent(new MessageEvent('message', { source: window, data: { canon: 'review', type: 'state', path: `/r/${LINK.id}/files/about/`, sx: 0, sy: 500, w: 390, h: 900 } }));
    await flush();
    expect(pins()).toHaveLength(1);
  });
});

describe('helpers', () => {
  it('reads the page from the frame’s path', () => {
    expect(pageFromPath(`/r/${LINK.id}/files/index.html`, LINK.id)).toBe('index.html');
    expect(pageFromPath(`/r/${LINK.id}/files/about/`, LINK.id)).toBe('about/index.html');
    expect(pageFromPath('/elsewhere', LINK.id)).toBeNull();
  });
  it('makes initials and times in plain words', () => {
    expect(initials('maya lin')).toBe('ML');
    expect(initials('  ')).toBe('?');
    expect(ago('2027-01-01T00:00:00Z', Date.parse('2027-01-01T00:05:00Z'))).toBe('5 minutes ago');
  });
  it('embeds JSON that cannot close its script tag', () => {
    expect(embed({ a: '</script>' })).not.toContain('</');
  });
});

describe('touch and phones', () => {
  // Mutation: drop the coarse-pointer sizes.
  it('gives every control a 44px target on touch, pins included', () => {
    const touch = css.slice(css.indexOf('@media (pointer: coarse)'));
    expect(touch).toMatch(/\.pill, \.field \{ min-height: var\(--h-ctl-lg\); \}/);
    expect(touch).toMatch(/\.icon-btn \{ width: 44px; height: 44px; \}/);
    expect(touch).toMatch(/\.pin::after \{ content: ""; position: absolute; inset: -9px; \}/);
    expect(css).toMatch(/--h-ctl-lg: 44px/);
  });
  it('turns the card into a sheet and the action into a thumb button at 390px', () => {
    const phone = css.slice(css.indexOf('@media (max-width: 600px)'));
    expect(phone).toMatch(/\.add \{\s*position: fixed;/);
    expect(phone).toMatch(/\.card \{[^}]*bottom: 0;/);
  });
  it('uses one motion curve and moves only transform and opacity', () => {
    expect([...new Set(css.match(/cubic-bezier\([^)]*\)/g))]).toEqual(['cubic-bezier(0.2, 0, 0, 1)']);
    for (const t of css.match(/transition:[^;]+;/g)) expect(t).toMatch(/^transition: (transform|opacity|none)/);
  });
  it('never puts white type on the bright blue', () => {
    expect(css).not.toMatch(/background: var\(--accent\);[^}]*color: #fff/);
  });
});
