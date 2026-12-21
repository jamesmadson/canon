// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AddMenu } from '../../src/app/parts';
import { clear, key, mount } from './helpers/dom';

vi.mock('../../src/app/db', async (orig) => ({ ...(await orig<typeof import('../../src/app/db')>()), getAll: async () => [], put: async () => {} }));
afterEach(clear);

describe('the Add menu keyboard model', () => {
  it('opens on ArrowDown, wraps, jumps with Home and End, returns focus on Escape and closes on Tab', async () => {
    const box = await mount(AddMenu as any, { onWay: () => {}, label: 'Add', primary: true });
    const trigger = box.querySelector<HTMLButtonElement>('button.add')!;
    trigger.focus();
    await key(trigger, 'ArrowDown');
    const items = Array.from(box.querySelectorAll<HTMLElement>('[role="menuitem"]')).filter((b) => !(b as HTMLButtonElement).disabled);
    expect(document.activeElement).toBe(items[0]);
    await key(items[0], 'ArrowUp');
    expect(document.activeElement).toBe(items[items.length - 1]);
    await key(document.activeElement!, 'Home');
    expect(document.activeElement).toBe(items[0]);
    await key(items[0], 'End');
    expect(document.activeElement).toBe(items[items.length - 1]);
    await key(document.activeElement!, 'Escape');
    expect(box.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    await key(trigger, 'ArrowDown');
    expect(box.querySelector('[role="menu"]')).not.toBeNull();
    await key(document.activeElement!, 'Tab');
    expect(box.querySelector('[role="menu"]')).toBeNull();
  });
});
