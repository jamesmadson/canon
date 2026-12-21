/** The project page's View menu: sort, archived and tags in one place. Task 5 adds the board view to it. */
import { html } from './shared';
import { MoreMenu, type MenuItem } from './menu';
import type { LibrarySort } from './lib/library';

export interface ViewState { sort: Extract<LibrarySort, 'updated' | 'name'>; archived: boolean; tags: string[] }

export function ViewMenu({ state, onChange, tags }: { state: ViewState; onChange: (next: ViewState) => void; tags: { tag: string; count: number }[] }) {
  const items: MenuItem[] = [
    { kind: 'group', label: 'Sort' },
    { kind: 'radio', label: 'Updated', checked: state.sort === 'updated', onSelect: () => onChange({ ...state, sort: 'updated' }) },
    { kind: 'radio', label: 'Name', checked: state.sort === 'name', onSelect: () => onChange({ ...state, sort: 'name' }) },
    { kind: 'separator' },
    { kind: 'check', label: 'Show archived', checked: state.archived, onSelect: () => onChange({ ...state, archived: !state.archived }) },
  ];
  if (tags.length) {
    items.push({ kind: 'separator' }, { kind: 'group', label: 'Tags' });
    for (const { tag } of tags) {
      const on = state.tags.includes(tag);
      items.push({ kind: 'check', label: tag, checked: on, onSelect: () => onChange({ ...state, tags: on ? state.tags.filter((t) => t !== tag) : [...state.tags, tag] }) });
    }
  }
  return html`<${MoreMenu} label="View: Grid" text="View: Grid" chevron align="start" items=${items} />`;
}
