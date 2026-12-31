// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'preact';
import { act } from 'preact/test-utils';
import { useEffect, useState } from 'preact/hooks';
import { readFileSync } from 'node:fs';

const db = vi.hoisted(() => ({ lists: {} as Record<string, any[]> }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (name: string) => structuredClone(db.lists[name] ?? []),
  put: async () => {},
  putMany: async () => {},
  remove: async () => {},
  filesOf: async (id: string) => [{ key: `${id}/index.html`, frameId: id, blob: new Blob(['<p>ring</p>']), type: 'text/html' }],
}));

import * as store from '../../src/app/store';
import { PrototypeView, openPrototype } from '../../src/app/prototype';
import { parseAddress } from '../../src/app/lib/address';
import { RELAY_URL } from '../../src/app/lib/review';
import { resetLive } from '../../src/app/live';
import { clear, click, frame, key, mount, nameOf, project } from './helpers/dom';

const Router = () => {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const a = parseAddress(hash);
  return a.name === 'full' ? h(PrototypeView, { address: a }) : h('div', { id: 'elsewhere' }, hash);
};

const ID = 'a'.repeat(32);
const KEY = 'b'.repeat(32);
const URL_ = `${RELAY_URL}/r/${ID}/`;
const SHARED = { id: ID, url: URL_, sharedAt: new Date(2027, 0, 1, 12).getTime() };
let local: Map<string, string>;
let writeText: ReturnType<typeof vi.fn>;
let fetchMock: ReturnType<typeof vi.fn>;
let narrow = false;

beforeEach(async () => {
  resetLive();
  narrow = false;
  local = new Map();
  writeText = vi.fn(async () => {});
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') return new Response(JSON.stringify({ id: ID, ownerKey: KEY, url: URL_ }), { status: 201 });
    if (init?.method === 'DELETE') return new Response(null, { status: 204 });
    return new Response(JSON.stringify({ comments: [] }), { status: 200 });
  });
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('localStorage', { getItem: (k: string) => local.get(k) ?? null, setItem: (k: string, v: string) => { local.set(k, v); }, removeItem: (k: string) => { local.delete(k); } });
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: narrow && q.includes('1000px'), media: q, addEventListener() {}, removeEventListener() {} }));
  db.lists = {
    projects: [project('p1', 'Pricing'), { ...project('s', 'Sample'), sample: true }], boards: [], placements: [], notes: [],
    frames: [
      frame({ id: 'ring', projectId: 's', name: 'Today ring' }),
      frame({ id: 'done', projectId: 's', name: 'Shared ring', review: { ...SHARED } }),
      frame({ id: 'mine', name: 'Three tiers' }),
      frame({ id: 'site', name: 'Some site', kind: 'url', url: 'https://example.org/pricing', entry: undefined }),
    ],
  };
  await store.load();
  store.dismissToast();
  history.replaceState(null, '', '#/');
});
afterEach(() => { clear(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const open = async (id: string) => {
  const box = await mount(Router, {});
  await act(() => { openPrototype({ id }); });
  return box;
};
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 10)); });
const button = (root: Element, label: string) => Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find((b) => nameOf(b) === label)!;
const share = (box: Element) => button(box.querySelector('.topbar')!, 'Share');
const pop = (box: Element) => box.querySelector<HTMLElement>('.share-pop')!;
const openShare = async (id: string) => {
  const box = await open(id);
  share(box).focus();
  await click(share(box));
  await settle();
  return box;
};
const press = async (box: Element, label: string) => { await click(button(pop(box), label)); await settle(); };
const calls = (method: string) => fetchMock.mock.calls.filter((c) => c[1]?.method === method);
const status = (box: Element) => pop(box).querySelector('[role="status"]')!.textContent;
const linkOf = (id: string) => store.getState().frames.find((f) => f.id === id)!.review;

describe('the share popover', () => {
  it('opens from Share with focus inside, and sends and copies nothing by opening', async () => {
    const box = await openShare('mine');
    expect(pop(box).getAttribute('role')).toBe('dialog');
    expect(share(box).getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(button(pop(box), 'Copy link for you'));
    expect(pop(box).textContent).toContain('Opens this view in your Canon, in this browser.');
    expect(writeText).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('closes on Escape, on an outside press and on Share again, with focus back on Share', async () => {
    const box = await openShare('mine');
    await key(document.activeElement!, 'Escape');
    expect(pop(box)).toBeNull();
    expect(box.querySelector('.focus')).toBeTruthy();
    expect(document.activeElement).toBe(share(box));
    await click(share(box));
    await settle();
    await act(() => { document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })); (document.activeElement as HTMLElement).blur(); });
    await settle();
    expect(pop(box)).toBeNull();
    expect(document.activeElement).toBe(share(box));
    await click(share(box));
    await click(share(box));
    expect(pop(box)).toBeNull();
  });

  // Mutation: read the active element inside the blur event itself.
  it('closes on a press inside the prototype’s frame', async () => {
    const box = await openShare('mine');
    await act(() => {
      window.dispatchEvent(new Event('blur'));
      box.querySelector('iframe')!.focus();
    });
    await settle();
    expect(pop(box)).toBeNull();
  });

  it('copies the view’s address, confirms in place for 2 seconds, says it politely and shows no toast', async () => {
    const box = await openShare('mine');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const b = button(pop(box), 'Copy link for you');
    await click(b);
    await act(async () => { await Promise.resolve(); });
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('#/f/mine/full'));
    expect(nameOf(b)).toBe('Copied link for you');
    expect(b.querySelector('.copy-face:not([aria-hidden="true"])')!.textContent).toBe('Copied');
    expect(b.querySelector('.copy-face:not([aria-hidden="true"]) svg')).toBeTruthy();
    // Both words stay in the button, so its width does not change.
    expect(b.querySelectorAll('.copy-face')).toHaveLength(2);
    expect(pop(box).querySelector('[role="status"]')!.getAttribute('aria-live')).toBe('polite');
    expect(status(box)).toBe('Copied link for you.');
    expect(store.getState().toast).toBeNull();
    await act(() => { vi.advanceTimersByTime(1999); });
    expect(nameOf(b)).toBe('Copied link for you');
    await act(() => { vi.advanceTimersByTime(1); });
    expect(nameOf(b)).toBe('Copy link for you');
    expect(status(box)).toBe('');
  });

  it('shows the text to copy by hand when the clipboard refuses', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    const box = await openShare('mine');
    await press(box, 'Copy link for you');
    const field = pop(box).querySelector<HTMLInputElement>('input[readonly]')!;
    expect(field.value).toContain('#/f/mine/full');
    expect(document.activeElement).toBe(field);
    expect(field.selectionEnd! - field.selectionStart!).toBe(field.value.length);
    expect(pop(box).querySelector('[role="alert"]')!.textContent).toBe('Copying did not work. Select the text in the field and copy it.');
    expect(button(pop(box), 'Copy link for you')).toBeTruthy();
    expect(store.getState().toast).toBeNull();
  });

  it('offers the original address only for a prototype added as a link', async () => {
    const box = await openShare('site');
    expect(pop(box).textContent).toContain('https://example.org/pricing');
    await press(box, 'Copy original address');
    expect(writeText).toHaveBeenCalledWith('https://example.org/pricing');
    clear();
    expect(pop(await openShare('mine')).textContent).not.toContain('Original address');
  });

  it('dims the review row outside the sample project, with nothing to focus', async () => {
    const box = await openShare('mine');
    const row = pop(box).querySelector('.share-row.off')!;
    expect(row.textContent).toContain('Review link');
    expect(row.textContent).toContain('Comes with hosted Canon');
    expect(row.querySelectorAll('button, a, input, [tabindex]')).toHaveLength(0);
  });

  it('creates a review link, then offers Copy, the end date and End link', async () => {
    const box = await openShare('ring');
    await press(box, 'Create review link');
    expect(calls('POST')).toHaveLength(1);
    expect(local.get(`canon-review-key:${ID}`)).toBe(KEY);
    const link = linkOf('ring')!;
    expect(link.url).toBe(URL_);
    expect(link.expires).toBe(link.sharedAt + 30 * 86_400_000);
    expect(writeText).not.toHaveBeenCalled();
    expect(button(pop(box), 'Create review link')).toBeUndefined();
    expect(document.activeElement).toBe(button(pop(box), 'Copy review link'));
    expect(button(pop(box), 'End link')).toBeTruthy();
    await press(box, 'Copy review link');
    expect(writeText).toHaveBeenCalledWith(URL_);
    expect(store.getState().toast).toBeNull();
  });

  it('shows the date the link ends, 30 days after sharing or as the relay said', async () => {
    const box = await openShare('done');
    expect(pop(box).textContent).toContain('Ends 31 Jan');
    await act(async () => { await store.updateFrame('done', { review: { ...SHARED, expires: new Date(2027, 1, 14).getTime() } }); });
    expect(pop(box).textContent).toContain('Ends 14 Feb');
  });

  it('says why a link could not be made, inside the popover', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const box = await openShare('ring');
    await press(box, 'Create review link');
    expect(pop(box).querySelector('[role="alert"]')!.textContent).toBe('Could not create the link. Check your connection and try again.');
    expect(button(pop(box), 'Create review link')).toBeTruthy();
  });

  it('asks before ending a link, then deletes it with the owner key and clears it', async () => {
    local.set(`canon-review-key:${ID}`, KEY);
    const box = await openShare('done');
    await press(box, 'End link');
    expect(calls('DELETE')).toHaveLength(0);
    expect(document.activeElement).toBe(button(pop(box), 'Cancel'));
    await press(box, 'Cancel');
    expect(linkOf('done')).toBeTruthy();
    expect(document.activeElement).toBe(button(pop(box), 'End link'));
    await press(box, 'End link');
    await press(box, 'End link');
    const [url, init] = calls('DELETE')[0];
    expect(url).toBe(`${RELAY_URL}/api/links/${ID}`);
    expect(init.headers).toEqual({ authorization: `Bearer ${KEY}` });
    expect(linkOf('done')).toBeUndefined();
    expect(local.has(`canon-review-key:${ID}`)).toBe(false);
    expect(document.activeElement).toBe(button(pop(box), 'Create review link'));
    expect(status(box)).toBe('Review link ended.');
  });

  it('keeps the link and says why when it cannot be ended', async () => {
    local.set(`canon-review-key:${ID}`, KEY);
    const box = await openShare('done');
    fetchMock.mockImplementation(async (_u: string, init?: RequestInit) => {
      if (init?.method === 'DELETE') throw new TypeError('Failed to fetch');
      return new Response(JSON.stringify({ comments: [] }));
    });
    await press(box, 'End link');
    await press(box, 'End link');
    expect(pop(box).querySelector('[role="alert"]')!.textContent).toBe('Could not end the link. Check your connection and try again.');
    expect(linkOf('done')).toBeTruthy();
    expect(local.get(`canon-review-key:${ID}`)).toBe(KEY);
  });

  it('says so when this browser has no key for the link', async () => {
    const box = await openShare('done');
    await press(box, 'End link');
    await press(box, 'End link');
    expect(calls('DELETE')).toHaveLength(0);
    expect(pop(box).querySelector('[role="alert"]')!.textContent).toBe('Could not end the link. This browser does not have its key. The link ends by itself on 31 Jan.');
  });

  it('opens from More in a narrow window and gives focus back to More', async () => {
    narrow = true;
    const box = await open('mine');
    expect(share(box)).toBeUndefined();
    const more = button(box, 'More actions for Three tiers');
    await click(more);
    await click(Array.from(box.querySelectorAll('[role="menuitem"]')).find((i) => i.textContent!.trim() === 'Share')!);
    await settle();
    expect(document.activeElement).toBe(button(pop(box), 'Copy link for you'));
    expect(writeText).not.toHaveBeenCalled();
    await key(document.activeElement!, 'Escape');
    expect(pop(box)).toBeNull();
    expect(document.activeElement).toBe(more);
  });

  it('leaves no review items in More', async () => {
    const box = await open('ring');
    await click(button(box, 'More actions for Today ring'));
    const words = Array.from(box.querySelectorAll('[role="menuitem"]')).map((i) => i.textContent!.trim());
    expect(words.filter((w) => /review/i.test(w))).toEqual([]);
  });

  it('is a filled bottom sheet on a phone, with reduced motion keeping only the fade', () => {
    const css = readFileSync('src/app/app.css', 'utf8');
    expect(css).toMatch(/\.focus \.topbar \.share-pop \{[^}]*position: fixed[^}]*sheet-in/);
    expect(css).toMatch(/\.focus \.topbar \.share-pop \.btn \{[^}]*background: var\(--ctl-fill\)/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{[^\n]*\n?[^}]*\.share-pop[^}]*animation-name: pop-fade/);
  });
});
