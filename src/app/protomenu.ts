/** What a prototype's ••• menu holds, shared by the grid, the board and the prototype view. */
import * as store from './store';
import type { Frame } from './db';
import { html } from './shared';
import { record } from './lib/tester';
import { MoveMenu } from './move';
import { askRename } from './rename';
import type { MenuItem } from './menu';

export function toggleStar(frame: Frame): void {
  record('star', { on: !frame.starred });
  void store.setStarred(frame.id, !frame.starred);
}

export async function archiveWithToast(frame: Frame): Promise<void> {
  const next = !frame.archived;
  record('archive', { on: next });
  await store.setArchived(frame.id, next);
  store.toast(next ? `Archived ${frame.name}. It is out of Home and the project list until you bring it back.` : `${frame.name} is back in Home and the project list.`);
}

/** Star or Unstar, Move, Rename when asked, then Archive or Unarchive. */
export function prototypeItems(frame: Frame, opts: { rename?: boolean; move?: boolean } = {}): MenuItem[] {
  const items: MenuItem[] = [{ label: frame.starred ? 'Unstar' : 'Star', icon: 'star', onSelect: () => toggleStar(frame) }];
  if (opts.move ?? true) {
    items.push({ kind: 'panel', label: 'Move', icon: 'move', panelLabel: `Move ${frame.name} to a project`, panel: (done) => html`<${MoveMenu} ids=${[frame.id]} onDone=${done} />` });
  }
  if (opts.rename) items.push({ label: 'Rename', icon: 'edit', onSelect: () => askRename(frame.id) });
  items.push({ label: frame.archived ? 'Unarchive' : 'Archive', icon: 'archive', onSelect: () => void archiveWithToast(frame) });
  return items;
}
