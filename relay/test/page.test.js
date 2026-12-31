import { JSDOM } from 'jsdom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/worker.js';
import { FRAME_SANDBOX } from '../src/review.js';
import { makeEnv } from './fakes.js';

const BASE = 'https://canon-review.example.workers.dev';
const parse = (html) => new JSDOM(html).window.document;

describe('the page the relay serves', () => {
  let env;
  beforeEach(() => { env = makeEnv(); });
  const call = (path, init) => worker.fetch(new Request(`${BASE}${path}`, init), env, {});
  async function share(name = 'Today ring') {
    const form = new FormData();
    form.append('manifest', JSON.stringify({ name, entry: 'app/index.html', width: 390, notes: [] }));
    form.append('file:app/index.html', new Blob(['<p>hi</p>']));
    return (await call('/api/links', { method: 'POST', body: form })).json();
  }

  // Mutation: add allow-same-origin to the frame, or point it elsewhere.
  it('shows the prototype in a sandboxed frame from its files', async () => {
    const { id } = await share();
    const res = await call(`/r/${id}/`);
    expect(res.status).toBe(200);
    const page = parse(await res.text());
    const frame = page.querySelector('iframe');
    expect(frame.getAttribute('src')).toBe(`/r/${id}/files/app/index.html`);
    expect(frame.getAttribute('sandbox')).toBe(FRAME_SANDBOX);
    expect(FRAME_SANDBOX).toContain('allow-scripts');
    expect(FRAME_SANDBOX).not.toContain('allow-same-origin');
    expect(page.querySelector('script[type="module"]').getAttribute('src')).toBe('/review/review.js');
    expect(res.headers.get('content-security-policy')).toMatch(/script-src 'self'/);
  });

  it('redirects /r/<id> to /r/<id>/', async () => {
    const { id } = await share();
    const res = await call(`/r/${id}`);
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe(`${BASE}/r/${id}/`);
  });

  // Mutation: serve the review page for a deleted link.
  it('says the link has ended once it is deleted or past 30 days', async () => {
    const a = await share();
    await call(`/api/links/${a.id}`, { method: 'DELETE', headers: { authorization: `Bearer ${a.ownerKey}` } });
    const gone = await call(`/r/${a.id}/`);
    expect(gone.status).toBe(404);
    expect(await gone.text()).toContain('This link has ended');

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-01T00:00:00Z'));
    const b = await share();
    vi.setSystemTime(new Date('2027-02-01T00:00:00Z'));
    const old = await call(`/r/${b.id}/`);
    vi.useRealTimers();
    expect(old.status).toBe(410);
    expect(await old.text()).toContain('This link has ended');
  });

  // Mutation: put the name in the page unescaped.
  it('keeps markup in the prototype’s name as text', async () => {
    const { id } = await share('</script><img src=x onerror=alert(1)>');
    const html = await (await call(`/r/${id}/`)).text();
    expect(html).not.toContain('<img src=x');
    const page = parse(html);
    expect(page.querySelectorAll('img')).toHaveLength(0);
    expect(JSON.parse(page.getElementById('link-data').textContent).name).toBe('</script><img src=x onerror=alert(1)>');
    expect(page.querySelector('h1').textContent).toBe('</script><img src=x onerror=alert(1)>');
  });
});

