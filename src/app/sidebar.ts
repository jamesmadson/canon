/** The left rail: Canon, search, Home, projects, Connect an agent and Settings. */
import { useEffect, useState } from 'preact/hooks';
import * as store from './store';
import * as vault from './vault';
import type { Address } from './lib/address';
import { countPrototypes } from './lib/home';
import { bridgeView, subscribeBridge } from './bridge/client';
import { html, Icon, go, useStore } from './shared';
import { isMac, openSearch } from './palette';
import { orderProjects } from './lib/projects';
import { askProjectName } from './lib/naming';
import { Settings } from './settings';
import { ConnectRow } from './connect';
import { ThemeDot } from './themedot';
import { carries, draggedIds, moveTo } from './move';

export function useBridge(): ReturnType<typeof bridgeView> {
  const [, force] = useState(0);
  useEffect(() => subscribeBridge(() => force((n) => n + 1)), []);
  return bridgeView();
}

export function pickBackup() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.canon,.zip';
  input.onchange = () => input.files?.[0] && vault.restoreFromFile(input.files[0]);
  input.click();
}

/* ── The rail ──────────────────────────────────────────────────────────── */
const here = (on: boolean) => (on ? 'page' : undefined);

export function Sidebar({ route, activeProject }: { route: Address; activeProject: string | null }) {
  const s = useStore();
  const [dropOn, setDropOn] = useState<string | null>(null);
  // A drag that ends anywhere else leaves no project lit.
  useEffect(() => { const off = () => setDropOn(null); addEventListener('dragend', off); addEventListener('drop', off); return () => { removeEventListener('dragend', off); removeEventListener('drop', off); }; }, []);
  const projects = orderProjects(s.projects);
  const countIn = (id: string) => countPrototypes(s.frames, { projectId: id });
  const newProject = async () => {
    const made = await store.createProject();
    askProjectName(made.id);
    go(`/p/${made.id}`);
  };
  return html`<aside class="rail" aria-label="Canon">
    <div class="workspace"><${ThemeDot} /><a href="#/"><b>Canon</b></a></div>
    <button type="button" class="find" aria-label="Search prototypes" aria-keyshortcuts=${isMac ? 'Meta+K' : 'Control+K'} onClick=${openSearch}>
      <${Icon} name="search" size=${14} />Search<kbd aria-hidden="true">${isMac ? '⌘' : 'Ctrl '}K</kbd>
    </button>
    <div class="rail-scroll">
      <nav aria-label="Library">
        <a class="ni" href="#/" aria-current=${here(route.name === 'home' && !route.tags?.length)}><${Icon} name="home" size=${14} /><span>Home</span><em>${countPrototypes(s.frames)}</em></a>
      </nav>
      <div class="sh"><span>Projects</span><button type="button" class="ibtn" aria-label="New project" onClick=${newProject}><${Icon} name="plus" size=${14} /></button></div>
      <nav aria-label="Projects">
        ${projects.map((p) => html`<a class=${`ni${dropOn === p.id ? ' drop' : ''}`} key=${p.id} href=${`#/p/${p.id}`} data-drop-project=${p.id} aria-current=${route.name === 'project' && route.project === p.id ? 'page' : activeProject === p.id ? 'true' : undefined}
          onDragOver=${(e: DragEvent) => { if (!carries(e)) return; e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'; setDropOn(p.id); }}
          onDragLeave=${(e: DragEvent) => { if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setDropOn((on) => (on === p.id ? null : on)); }}
          onDrop=${(e: DragEvent) => { if (!carries(e)) return; e.preventDefault(); e.stopPropagation(); setDropOn(null); void moveTo(draggedIds(e), { id: p.id }); }}>
          <${Icon} name="project" size=${14} /><span>${p.name}</span><em>${countIn(p.id)}</em>
        </a>`)}
      </nav>
    </div>
    <div class="rail-foot">
      <${ConnectRow} />
      <${Settings} />
    </div>
  </aside>`;
}
