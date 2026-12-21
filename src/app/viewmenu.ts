/** The project page's View menu: grid or board, sort, archived and tags in one place. */
import { html } from './shared';
import { MoreMenu, type MenuItem } from './menu';
import type { Board } from './db';
import type { LibrarySort } from './lib/library';

export interface ViewState { sort: Extract<LibrarySort, 'updated' | 'name'>; archived: boolean; tags: string[] }

interface Props {
  state: ViewState;
  onChange: (next: ViewState) => void;
  tags: { tag: string; count: number }[];
  view: 'grid' | 'board';
  boards: Board[];
  /** The board on screen, in board view. */
  board: string | null;
  tidy: boolean;
  onView: (view: 'grid' | 'board', board?: string) => void;
  onTidy: (on: boolean) => void;
  onNewBoard: () => void;
  onRenameBoard: () => void;
}

export function ViewMenu({ state, onChange, tags, view, boards, board, tidy, onView, onTidy, onNewBoard, onRenameBoard }: Props) {
  const several = boards.length > 1;
  const items: MenuItem[] = [{ kind: 'group', label: 'View' }, { kind: 'radio', label: 'Grid', checked: view === 'grid', onSelect: () => onView('grid') }];
  if (!several) items.push({ kind: 'radio', label: 'Board', checked: view === 'board', onSelect: () => onView('board') });
  else {
    items.push({ kind: 'group', label: 'Board' });
    for (const b of boards) items.push({ kind: 'radio', label: b.name, checked: view === 'board' && board === b.id, onSelect: () => onView('board', b.id) });
  }
  items.push({ label: 'New board', onSelect: onNewBoard });
  if (view === 'board' && board) items.push({ label: 'Rename board', onSelect: onRenameBoard });
  items.push(
    { kind: 'separator' },
    { kind: 'group', label: 'Sort' },
    { kind: 'radio', label: 'Updated', checked: state.sort === 'updated', onSelect: () => onChange({ ...state, sort: 'updated' }) },
    { kind: 'radio', label: 'Name', checked: state.sort === 'name', onSelect: () => onChange({ ...state, sort: 'name' }) },
  );
  if (view === 'board') items.push({ kind: 'separator' }, { kind: 'check', label: 'Tidy layout', checked: tidy, onSelect: () => onTidy(!tidy) });
  else {
    items.push({ kind: 'separator' }, { kind: 'check', label: 'Show archived', checked: state.archived, onSelect: () => onChange({ ...state, archived: !state.archived }) });
    if (tags.length) {
      items.push({ kind: 'separator' }, { kind: 'group', label: 'Tags' });
      for (const { tag } of tags) {
        const on = state.tags.includes(tag);
        items.push({ kind: 'check', label: tag, checked: on, onSelect: () => onChange({ ...state, tags: on ? state.tags.filter((t) => t !== tag) : [...state.tags, tag] }) });
      }
    }
  }
  const text = view === 'board' ? 'View: Board' : 'View: Grid';
  return html`<${MoreMenu} label=${text} text=${text} chevron align="start" items=${items} />`;
}
