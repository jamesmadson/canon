// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

const picker = vi.hoisted(() => vi.fn());
const db = vi.hoisted(() => ({ tables: {} as Record<string, any[]> }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (n: string) => structuredClone(db.tables[n] ?? []),
  put: async () => {},
}));

import * as vault from '../../src/app/vault';
import * as store from '../../src/app/store';
import { Sidebar } from '../../src/app/sidebar';
import { clear, click, frame, mount, project } from './helpers/dom';

afterEach(() => { clear(); vi.restoreAllMocks(); });

const rail = async () => {
  const box = await mount(Sidebar, { route: { name: 'home' } as any, activeProject: null });
  await click(box.querySelector('.settings-btn')!);
  return box;
};
const dialog = (box: HTMLElement) => box.querySelector('[role="dialog"]')!;

describe('the folder library is parked', () => {
  it('offers no Save to a folder, Reconnect or Stop saving, only Back up and Restore', async () => {
    db.tables = { projects: [project('p1', 'Pricing', 1)], boards: [], placements: [], notes: [], agents: [], frames: [frame({ id: 'a', name: 'Annual toggle', projectId: 'p1', kind: 'url', url: 'https://x.test/a', createdAt: 1 })] };
    await store.load();
    for (const status of ['none', 'unsupported', 'needs-permission', 'connected'] as const) {
      store.setVault(status === 'connected' ? { status, name: 'x', saving: false } as any : status === 'needs-permission' ? { status, name: 'x' } as any : { status });
      const box = await rail();
      const labels = Array.from(dialog(box).querySelectorAll('.store button')).map((b) => b.textContent?.trim());
      expect(labels).toEqual(['Back up', 'Restore']);
      expect(dialog(box).querySelector('.store')!.textContent).toContain('Only in this browser');
      clear();
    }
  });

  it('hides the backup notice and buttons while there are no prototypes', async () => {
    db.tables = { projects: [], boards: [], frames: [], placements: [], notes: [], agents: [] };
    await store.load();
    const box = await rail();
    expect(dialog(box)).not.toBeNull();
    expect(dialog(box).querySelector('.store')).toBeNull();
    expect(box.textContent).not.toContain('Only in this browser');
    expect(box.textContent).not.toContain('Try the sample project');
  });

  it('never opens the folder picker or connects on start', async () => {
    (window as any).showDirectoryPicker = picker;
    await vault.initVault();
    expect(picker).not.toHaveBeenCalled();
    expect(store.getState().vault.status).toBe('unsupported');
    expect(vault.FOLDER_LIBRARY).toBe(false);
  });
});
