// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'preact/test-utils';
import { click, clear, mount } from './helpers/dom';

const view = { agents: [] as any[], connected: new Set<string>(), connecting: new Set<string>(), blocked: false };
const listeners = new Set<() => void>();
vi.mock('../../src/app/bridge/client', async (orig) => ({
  ...(await orig<typeof import('../../src/app/bridge/client')>()),
  bridgeView: () => view,
  subscribeBridge: (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn); },
  removeAgent: async (id: string) => { view.agents = view.agents.filter((a) => a.id !== id); listeners.forEach((f) => f()); },
}));
const { ConnectRow } = await import('../../src/app/connect');
const { Settings } = await import('../../src/app/settings');
const { PairDialog } = await import('../../src/app/ui');
const { SETUP_COMMAND, CODEX_CONFIG } = await import('../../src/app/lib/setup');

const set = (v: Partial<typeof view>) => act(() => { Object.assign(view, v); listeners.forEach((f) => f()); });
afterEach(() => { clear(); set({ agents: [], connected: new Set() }); });
const btn = (box: HTMLElement) => [...box.querySelectorAll('button')].find((b) => b.textContent?.includes('Connect an agent'));

describe('Connect an agent', () => {
  it('shows a button while no agent is paired, and the dialog has tabs, setup text, copy and steps', async () => {
    const box = await mount(ConnectRow, {});
    await click(btn(box)!);
    const d = box.querySelector('[role="dialog"]')!;
    const tabs = [...d.querySelectorAll('.seg button')].map((b) => b.textContent);
    expect(tabs).toEqual(['Claude Code', 'Codex', 'Cursor']);
    expect(d.textContent).toContain(SETUP_COMMAND);
    await click([...d.querySelectorAll('.seg button')][1]);
    expect(d.textContent).toContain('[mcp_servers.canon]');
    expect(d.querySelector('pre')!.textContent).toBe(CODEX_CONFIG);
    expect([...d.querySelectorAll('button')].some((b) => b.textContent === 'Copy')).toBe(true);
    for (const s of ['Ask your agent to connect to Canon. It gives you a link.', 'Open the link and press Connect.', 'If Chrome asks to reach your local network, allow it.']) expect(d.textContent).toContain(s);
  });
  it('copies the shown setup text', async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const box = await mount(ConnectRow, {});
    await click(btn(box)!);
    await click([...box.querySelectorAll('button')].find((b) => b.textContent === 'Copy')!);
    expect(writeText).toHaveBeenCalledWith(SETUP_COMMAND);
  });
  it('waits, then says who connected', async () => {
    const box = await mount(ConnectRow, {});
    await click(btn(box)!);
    expect(box.querySelector('.connect-state')!.textContent).toBe('Waiting for your agent');
    await set({ agents: [{ id: 'a1', name: 'Claude Code' }], connected: new Set(['a1']) });
    expect(box.querySelector('.connect-state')!.textContent).toBe('Connected to Claude Code');
    expect(btn(box)).toBeUndefined();
  });
  it('returns focus to Settings when the row vanished while the dialog was open', async () => {
    const settings = document.createElement('button');
    settings.className = 'settings-btn';
    document.body.appendChild(settings);
    const box = await mount(ConnectRow, {});
    await click(btn(box)!);
    await set({ agents: [{ id: 'a1', name: 'Claude Code' }], connected: new Set(['a1']) });
    await click([...box.querySelectorAll('button')].find((b) => b.textContent === 'Close')!);
    expect(document.activeElement).toBe(settings);
  });
  it('offers Connect another agent and the agent list in Settings once paired', async () => {
    await set({ agents: [{ id: 'a1', name: 'Claude Code' }], connected: new Set(['a1']) });
    const box = await mount(Settings, {});
    await click(box.querySelector('.settings-btn')!);
    const d = box.querySelector('[role="dialog"]')!;
    expect(d.querySelector('.agents')!.textContent).toContain('Claude Code');
    await click([...d.querySelectorAll('button')].find((b) => b.textContent === 'Connect another agent')!);
    const next = box.querySelector('[role="dialog"]')!;
    expect(next.getAttribute('aria-labelledby')).toBe('connect-title');
    await click([...next.querySelectorAll('button')].find((b) => b.textContent === 'Close')!);
    expect(box.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(box.querySelector('.settings-btn'));
  });
  it('keeps focus inside Settings after the last agent is disconnected', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await set({ agents: [{ id: 'a1', name: 'Claude Code' }], connected: new Set(['a1']) });
    const box = await mount(Settings, {});
    await click(box.querySelector('.settings-btn')!);
    const d = box.querySelector('[role="dialog"]')!;
    const disconnect = d.querySelector<HTMLButtonElement>('button[aria-label="Disconnect Claude Code"]')!;
    disconnect.focus();
    await click(disconnect);
    await act(async () => { await Promise.resolve(); });
    expect(d.querySelector('.agents')).toBeNull();
    expect(d.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe([...d.querySelectorAll('button')].find((b) => b.textContent === 'Close'));
  });
  it('says when Chrome blocks it, and when it is connecting', async () => {
    const box = await mount(ConnectRow, {});
    await click(btn(box)!);
    await set({ blocked: true });
    expect(box.querySelector('.connect-state')!.textContent).toMatch(/Chrome is blocking Canon/);
    await set({ blocked: false, connecting: new Set(['a1']) });
    expect(box.querySelector('.connect-state')!.textContent).toBe('Connecting…');
    await set({ connecting: new Set() });
  });
  it('is gone when an agent is already paired', async () => {
    await set({ agents: [{ id: 'a1', name: 'Claude Code' }] });
    const box = await mount(ConnectRow, {});
    expect(btn(box)).toBeUndefined();
  });
  it('words the pairing dialog with the open-notes sentence', async () => {
    const box = await mount(PairDialog, { pair: { agentId: 'a.1', name: 'Agent', port: 47800, secret: 'ab'.repeat(32) } as any, onClose: () => {} });
    expect(box.textContent).toContain('It will be able to add prototypes to your projects, add versions, move them between boards, open views and read the open notes on a prototype. It can’t delete anything, change a note or read your files.');
  });
});
