// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'preact';
import { useState } from 'preact/hooks';
import { act } from 'preact/test-utils';

const db = vi.hoisted(() => ({ lists: {} as Record<string, any[]> }));
vi.mock('../../src/app/db', async (orig) => ({
  ...(await orig<typeof import('../../src/app/db')>()),
  getAll: async (name: string) => structuredClone(db.lists[name] ?? []),
  put: async () => {},
  putMany: async () => {},
  remove: async () => {},
}));

import * as store from '../../src/app/store';
import { MoreMenu, ZoomMenu, type MenuItem } from '../../src/app/menu';
import { prototypeItems } from '../../src/app/protomenu';
import { useStore } from '../../src/app/shared';
import { clear, click, frame, key, mount, nameOf, project } from './helpers/dom';

afterEach(clear);

const trigger = (box: HTMLElement) => box.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!;
const items = (box: HTMLElement) => Array.from(box.querySelectorAll<HTMLElement>('[role^="menuitem"]'));
const mountMenu = (menuItems: MenuItem[], extra: object = {}) => mount(MoreMenu as any, { label: 'More actions for Pricing', items: menuItems, ...extra });
const plain = (n: number, onSelect = () => {}): MenuItem[] => Array.from({ length: n }, (_, i) => ({ label: `Item ${i + 1}`, onSelect }));

describe('MoreMenu', () => {
  it('closes a panel quietly when its item is gone after the items change', async () => {
    const panel: MenuItem = { kind: 'panel', label: 'Move', panelLabel: 'Move it', panel: () => 'Pick one' };
    let swap: (n: MenuItem[]) => void = () => {};
    const Swapping = () => {
      const [list, setList] = useState<MenuItem[]>([panel, ...plain(1)]);
      swap = setList;
      return h(MoreMenu as any, { label: 'More', items: list });
    };
    const box = await mount(Swapping as any, {});
    const errors: unknown[] = [];
    const onError = (e: PromiseRejectionEvent) => errors.push(e.reason);
    addEventListener('unhandledrejection', onError);
    await click(trigger(box));
    await click(items(box)[0]);
    expect(box.querySelector('[role="dialog"]')).not.toBeNull();
    await act(async () => { swap(plain(2)); });
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    removeEventListener('unhandledrejection', onError);
    expect(errors).toEqual([]);
    expect(box.querySelector('[role="dialog"]')).toBeNull();
  });

  it('opens from Enter and ArrowDown on the trigger and focuses the first item', async () => {
    for (const k of ['Enter', 'ArrowDown']) {
      clear();
      const box = await mountMenu(plain(3));
      const t = trigger(box);
      t.focus();
      await key(t, k);
      expect(box.querySelector('[role="menu"]')).not.toBeNull();
      expect(document.activeElement).toBe(items(box)[0]);
    }
  });

  it('gives radio and check items their roles and aria-checked', async () => {
    const box = await mountMenu([
      { kind: 'group', label: 'View' },
      { kind: 'radio', label: 'Grid', checked: true, onSelect: () => {} },
      { kind: 'radio', label: 'Board', checked: false, onSelect: () => {} },
      { kind: 'separator' },
      { kind: 'check', label: 'Show archived', checked: false, onSelect: () => {} },
    ]);
    await click(trigger(box));
    const group = box.querySelector('[role="group"][aria-label="View"]')!;
    const radios = Array.from(group.querySelectorAll('[role="menuitemradio"]'));
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false']);
    const checks = box.querySelectorAll('[role="menuitemcheckbox"]');
    expect(checks).toHaveLength(1);
    expect(checks[0].getAttribute('aria-checked')).toBe('false');
    expect(group.contains(checks[0])).toBe(false);
    expect(box.querySelector('[role="separator"]')).not.toBeNull();
  });

  it('keeps the menu open after a check item and closes it after a radio item, returning focus to the trigger', async () => {
    const chose = vi.fn();
    const box = await mountMenu([
      { kind: 'check', label: 'Show archived', checked: false, onSelect: chose },
      { kind: 'radio', label: 'Board', checked: false, onSelect: chose },
    ]);
    const t = trigger(box);
    await click(t);
    await click(items(box)[0]);
    expect(chose).toHaveBeenCalledTimes(1);
    expect(box.querySelector('[role="menu"]')).not.toBeNull();
    await click(items(box)[1]);
    expect(chose).toHaveBeenCalledTimes(2);
    expect(box.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(t);
  });

  it('replaces the menu with the panel for a panel item, labelled by panelLabel', async () => {
    const box = await mountMenu([{ kind: 'panel', label: 'Move', panelLabel: 'Move Pricing to a project', panel: (done) => h('button', { id: 'inside', onClick: done }, 'Inside') }]);
    await click(trigger(box));
    await click(items(box)[0]);
    expect(box.querySelector('[role="menu"]')).toBeNull();
    const dialog = box.querySelector('[role="dialog"]')!;
    expect(dialog.getAttribute('aria-label')).toBe('Move Pricing to a project');
    await click(dialog.querySelector('#inside')!);
    expect(box.querySelector('[role="dialog"]')).toBeNull();
  });

  it('shows the ••• icon with only an aria-label when there is no text, and the text when given', async () => {
    const bare = await mountMenu(plain(1));
    expect(trigger(bare).querySelector('svg')).not.toBeNull();
    expect(trigger(bare).textContent).toBe('');
    expect(nameOf(trigger(bare))).toBe('More actions for Pricing');
    const withText = await mountMenu(plain(1), { label: 'View options', text: 'View' });
    expect(trigger(withText).textContent?.trim()).toBe('View');
    expect(trigger(withText).querySelector('svg')).toBeNull();
  });

  it('opens above the trigger when a panel item would not fit below', async () => {
    const rect = { top: 600, bottom: 632, left: 700, right: 732, width: 32, height: 32, x: 700, y: 600, toJSON: () => ({}) } as DOMRect;
    const spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect);
    const tall = await mountMenu([{ kind: 'panel', label: 'Move', panelLabel: 'Move it', panel: () => h('div', null, 'Picker') }]);
    await click(trigger(tall));
    const menu = tall.querySelector<HTMLElement>('[role="menu"]')!;
    expect(menu.style.bottom).not.toBe('auto');
    expect(menu.style.top).toBe('auto');
    await click(items(tall)[0]);
    expect(tall.querySelector<HTMLElement>('[role="dialog"]')!.style.top).toBe('auto');
    clear();
    const short = await mountMenu(plain(1));
    await click(trigger(short));
    expect(short.querySelector<HTMLElement>('[role="menu"]')!.style.top).not.toBe('auto');
    spy.mockRestore();
  });

  it('closes on Tab', async () => {
    const box = await mountMenu(plain(2));
    await click(trigger(box));
    await key(items(box)[0], 'Tab');
    expect(box.querySelector('[role="menu"]')).toBeNull();
  });
});

describe('ZoomMenu', () => {
  it('names the trigger with the percentage and offers Zoom in, Zoom out, Zoom to 100% and Fit in that order', async () => {
    const calls: string[] = [];
    const box = await mount(ZoomMenu as any, { zoom: 0.5, onIn: () => calls.push('in'), onOut: () => calls.push('out'), onReset: () => calls.push('reset'), onFit: () => calls.push('fit') });
    const t = trigger(box);
    expect(t.textContent?.trim()).toBe('50%');
    expect(nameOf(t)).toBe('Zoom, 50%');
    await click(t);
    expect(items(box).map((i) => i.textContent)).toEqual(['Zoom in', 'Zoom out', 'Zoom to 100%', 'Fit']);
    for (let i = 0; i < 4; i++) {
      await click(items(box)[i]);
      if (i < 3) await click(t);
    }
    expect(calls).toEqual(['in', 'out', 'reset', 'fit']);
  });
});

describe('prototypeItems', () => {
  beforeEach(async () => {
    db.lists = { projects: [project('p1', 'Pricing')], boards: [], placements: [], notes: [], frames: [frame({ id: 'v1', name: 'Toggle' })] };
    await store.load();
    store.dismissToast();
  });
  const Host = ({ rename }: { rename?: boolean }) => {
    const f = useStore().frames.find((x) => x.id === 'v1')!;
    return h(MoreMenu as any, { label: 'More actions for Toggle', items: prototypeItems(f, { rename }) });
  };

  it('reads Star or Unstar, Move, Rename when asked, then Archive or Unarchive', async () => {
    const f = store.getState().frames[0];
    expect(prototypeItems(f).map((i: any) => i.label)).toEqual(['Star', 'Move', 'Archive']);
    expect(prototypeItems(f, { rename: true }).map((i: any) => i.label)).toEqual(['Star', 'Move', 'Rename', 'Archive']);
    expect(prototypeItems(f, { move: false }).map((i: any) => i.label)).toEqual(['Star', 'Archive']);
    expect(prototypeItems({ ...f, starred: true, archived: true }).map((i: any) => i.label)).toEqual(['Unstar', 'Move', 'Unarchive']);
    expect((prototypeItems(f)[1] as any).panelLabel).toBe('Move Toggle to a project');
  });

  it('archives with the same toast as before and the item then reads Unarchive', async () => {
    const box = await mount(Host as any, {});
    await click(trigger(box));
    await click(items(box).find((i) => i.textContent === 'Archive')!);
    await act(async () => { await Promise.resolve(); });
    expect(store.getState().toast).toBe('Archived Toggle. It is out of Home and the project list until you bring it back.');
    expect(store.getState().frames[0].archived).toBe(true);
    await click(trigger(box));
    expect(items(box).map((i) => i.textContent)).toContain('Unarchive');
  });
});
