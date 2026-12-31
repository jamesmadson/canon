// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'preact/test-utils';
import { clear, click, key, mount, type, unnamed } from './helpers/dom';

const view = { agents: [] as any[], connected: new Set<string>(), connecting: new Set<string>(), blocked: false };
const listeners = new Set<() => void>();
vi.mock('../../src/app/bridge/client', async (orig) => ({
  ...(await orig<typeof import('../../src/app/bridge/client')>()),
  bridgeView: () => view,
  subscribeBridge: (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn); },
}));
vi.mock('../../src/app/db', async (orig) => ({ ...(await orig<typeof import('../../src/app/db')>()), getAll: async () => [], put: async () => {} }));

const { RepoHost } = await import('../../src/app/repo');
const { AddMenu } = await import('../../src/app/parts');
const { runWay, WayButtons } = await import('../../src/app/shared');

const set = (v: Partial<typeof view>) => act(() => { Object.assign(view, v); listeners.forEach((f) => f()); });
afterEach(async () => { await set({ agents: [], connected: new Set() }); clear(); });

const button = (box: HTMLElement, text: string) => [...box.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === text);
const line = (box: HTMLElement) => box.querySelector('[role="dialog"] pre')!.textContent;

/** The Add menu beside the dialog's host, as the app lays them out. */
async function open() {
  const host = await mount(RepoHost, {});
  const menu = await mount(AddMenu, { onWay: (w) => void runWay(w, 'p1', undefined, async () => null), label: 'Add', primary: true });
  await click(menu.querySelector('button.add')!);
  await click(button(menu, 'From a git repository…')!);
  return { host, menu };
}

describe('Add, From a git repository', () => {
  it('is a choice in the Add menu, and not among the ways to add a version', async () => {
    const add = await mount(AddMenu, { onWay: () => {}, label: 'Add', primary: true });
    await click(add.querySelector('button.add')!);
    expect(button(add, 'From a git repository…')).toBeTruthy();
    const versions = await mount(WayButtons, { pick: () => {} });
    expect(versions.textContent).not.toContain('git repository');
  });

  it('explains, and fills the line to copy with the address', async () => {
    const { host } = await open();
    const d = host.querySelector('[role="dialog"]')!;
    expect(d.textContent).toContain('Add from a git repository');
    expect(d.textContent).toMatch(/never switches your\s+checkout/);
    expect(line(host)).toBe('Add my prototype at localhost:5173 to Canon from its git repository.');
    const address = d.querySelector('input')!;
    await type(address, ' http://localhost:3000/ ');
    expect(line(host)).toBe('Add my prototype at localhost:3000 to Canon from its git repository.');
    await type(address, '');
    expect(line(host)).toBe('Add my prototype at localhost:5173 to Canon from its git repository.');
    expect(unnamed(d)).toEqual([]);
  });

  it('copies the line, and says so', async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { host } = await open();
    await type(host.querySelector('input')!, 'localhost:4321');
    await click(button(host, 'Copy')!);
    expect(writeText).toHaveBeenCalledWith('Add my prototype at localhost:4321 to Canon from its git repository.');
    await vi.waitFor(() => expect(host.querySelector('[role="status"]')!.textContent).toBe('Copied. Paste it to your agent.'));
  });

  it('offers Connect an agent when none is connected, and comes back afterwards with the address kept', async () => {
    const { host, menu } = await open();
    await type(host.querySelector('input')!, 'localhost:4000');
    await click(button(host, 'Connect an agent')!);
    expect(host.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    expect(host.querySelector('[role="dialog"]')!.getAttribute('aria-labelledby')).toBe('connect-title');
    await click(button(host, 'Close')!);
    expect(line(host)).toContain('localhost:4000');
    await click(button(host, 'Close')!);
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(menu.querySelector('button.add'));
  });

  it('has no Connect an agent once one is connected', async () => {
    const { host } = await open();
    await set({ agents: [{ id: 'a1', name: 'Claude Code' }], connected: new Set(['a1']) });
    expect(button(host, 'Connect an agent')).toBeUndefined();
    expect(host.querySelector('[role="dialog"]')!.textContent).toContain('Claude Code is connected.');
  });

  it('closes on Escape and opens again fresh', async () => {
    const { host, menu } = await open();
    await key(window, 'Escape');
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    await click(menu.querySelector('button.add')!);
    await click(button(menu, 'From a git repository…')!);
    expect(host.querySelector('[role="dialog"]')).not.toBeNull();
  });
});
