// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'preact/test-utils';
import { HomeBody, useHomeView, type HomeBodyProps } from '../../src/app/home';
import { DENSE_AFTER, RECENT_MAX, cardsOf, folderLayout, folderMeta, recentCards, scopeCards, tagCounts } from '../../src/app/lib/home';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { clear, fifty, frame, key, mount, nameOf, project, unnamed } from './helpers/dom';

const css = readFileSync(resolve(process.cwd(), 'src/app/app.css'), 'utf8');

afterEach(() => { clear(); localStorage.clear(); });

describe('the Recent row', () => {
  it('holds the prototypes changed last, newest first, at most eight', () => {
    const cards = cardsOf(Array.from({ length: 12 }, (_, i) => frame({ id: `f${i}`, updatedAt: 100 + ((i * 7) % 12) })));
    const recent = recentCards(cards);
    expect(RECENT_MAX).toBe(8);
    expect(recent).toHaveLength(8);
    const times = recent.map((c) => c.updatedAt);
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(times[0]).toBe(111);
  });

  it('leaves archived prototypes out and holds fewer when there are fewer', () => {
    const cards = cardsOf([frame({ id: 'a', updatedAt: 9, archived: true }), frame({ id: 'b', updatedAt: 5 }), frame({ id: 'c', updatedAt: 7 })]);
    expect(recentCards(cards).map((c) => c.id)).toEqual(['c', 'b']);
    expect(recentCards([])).toEqual([]);
  });
});

describe('the line under a folder', () => {
  it('counts child projects, prototypes and notes', () => {
    expect(folderMeta({ projects: 2, prototypes: 4, notes: 8 })).toBe('2 projects, 4 prototypes · 8 notes');
  });

  it('says one of each in the singular', () => {
    expect(folderMeta({ projects: 1, prototypes: 1, notes: 1 })).toBe('1 project, 1 prototype · 1 note');
  });

  it('leaves out child projects and notes when there are none', () => {
    expect(folderMeta({ prototypes: 3 })).toBe('3 prototypes');
    expect(folderMeta({ prototypes: 1, notes: 0 })).toBe('1 prototype');
    expect(folderMeta({ prototypes: 3, notes: 2 })).toBe('3 prototypes · 2 notes');
  });

  it('says so when a project is empty', () => {
    expect(folderMeta({ prototypes: 0 })).toBe('No prototypes yet');
    expect(folderMeta({ projects: 2, prototypes: 0 })).toBe('2 projects, 0 prototypes');
  });
});

describe('the folder layout', () => {
  it('is empty with no projects, roomy up to twelve, dense past that', () => {
    expect(DENSE_AFTER).toBe(12);
    expect(folderLayout(0)).toBe('empty');
    expect(folderLayout(1)).toBe('roomy');
    expect(folderLayout(12)).toBe('roomy');
    expect(folderLayout(13)).toBe('dense');
    expect(folderLayout(200)).toBe('dense');
  });
});

const props = (over: Partial<HomeBodyProps> = {}): HomeBodyProps => {
  const { frames, projects } = fifty();
  const cards = scopeCards(cardsOf(frames), { kind: 'home' });
  return {
    scope: { kind: 'home' }, cards, projects, view: 'folders', onView: () => {}, chosenTags: [], onTags: () => {}, tagList: tagCounts(cards),
    onOpen: () => {}, onWay: () => {}, arriving: null, landed: null, ...over,
  };
};

describe('Home as folders', () => {
  it('shows Recent, then a folder per project, then New project', async () => {
    const box = await mount(HomeBody, props());
    const recent = box.querySelectorAll('.rrow .rcard');
    expect(recent).toHaveLength(8);
    expect(nameOf(recent[0].querySelector('.ropen')!)).toBe('Empty state screen 49');
    expect(box.querySelectorAll('.fgrid .folder:not(.newp)')).toHaveLength(8);
    const last = box.querySelector('.fgrid > li:last-child')!;
    expect(last.classList.contains('newp')).toBe(true);
    expect(nameOf(last.querySelector('button')!)).toBe('New project');
    expect(box.querySelector('.fhome')!.className).toContain('roomy');
    expect(unnamed(box)).toEqual([]);
  });

  it('names each folder after its project and describes it with its counts', async () => {
    const box = await mount(HomeBody, props());
    const open = box.querySelector<HTMLAnchorElement>('.folder[data-project="p1"] .fopen')!;
    expect(nameOf(open)).toBe('Project 1');
    expect(open.getAttribute('href')).toBe('#/p/p1');
    expect(document.getElementById(open.getAttribute('aria-describedby')!)!.textContent).toBe('7 prototypes');
  });

  it('keeps the full name of a prototype and a project in the page, never cut short in the text', async () => {
    const long = 'A very long prototype name that would never fit on one line of a small card';
    const cards = cardsOf([frame({ id: 'x', name: long, projectId: 'p1' })]);
    const box = await mount(HomeBody, props({ cards, projects: [project('p1', 'A project with a long name as well, longer than the folder')] }));
    expect(box.querySelector('.rcap b')!.textContent).toBe(long);
    expect(box.querySelector('.ffront h3')!.textContent).toBe('A project with a long name as well, longer than the folder');
  });

  it('goes dense past twelve projects', async () => {
    const projects = Array.from({ length: 20 }, (_, i) => project(`q${i}`, `Project ${i}`));
    const cards = cardsOf(projects.map((p, i) => frame({ id: `g${i}`, projectId: p.id, updatedAt: i })));
    const box = await mount(HomeBody, props({ cards, projects }));
    expect(box.querySelectorAll('.fgrid .folder:not(.newp)')).toHaveLength(20);
    expect(box.querySelector('.fhome')!.className).toContain('dense');
  });

  it('shows a calm empty state with New project when there are no projects', async () => {
    const box = await mount(HomeBody, props({ cards: [], projects: [] }));
    expect(box.querySelector('.recent')).toBeNull();
    expect(box.querySelector('.fempty')!.textContent).toMatch(/^No projects yet\./);
    expect(box.querySelector('.fnew')).not.toBeNull();
    expect(box.querySelector('button.add')).not.toBeNull();
  });

  it('moves between Recent cards with the arrow keys, Home and End', async () => {
    const box = await mount(HomeBody, props());
    const opens = Array.from(box.querySelectorAll<HTMLButtonElement>('.rrow .ropen'));
    opens[0].focus();
    await key(opens[0], 'ArrowRight');
    expect(document.activeElement).toBe(opens[1]);
    await key(opens[1], 'End');
    expect(document.activeElement).toBe(opens[7]);
    await key(opens[7], 'ArrowLeft');
    expect(document.activeElement).toBe(opens[6]);
  });

  it('opens a prototype from its Recent card', async () => {
    const opened: string[] = [];
    const box = await mount(HomeBody, props({ onOpen: (c) => opened.push(c.name) }));
    await act(() => { box.querySelector<HTMLButtonElement>('.rrow .ropen')!.click(); });
    expect(opened).toEqual(['Empty state screen 49']);
  });

  it('offers Folders and List on Home, and no switch elsewhere, where the list shows', async () => {
    const home = await mount(HomeBody, props());
    expect(Array.from(home.querySelectorAll('.bar .seg button')).map((b) => b.textContent)).toEqual(['Folders', 'List']);
    clear();
    const starred = await mount(HomeBody, props({ scope: { kind: 'starred' } }));
    expect(starred.querySelector('.bar .seg')).toBeNull();
    expect(starred.querySelector('.fhome')).toBeNull();
    expect(starred.querySelector('.prow')).not.toBeNull();
  });

  it('keeps a long project name to two lines on the card, and the whole name in reach', async () => {
    const long = 'Fieldwork research for the new onboarding flow and the pricing page, round two';
    const cards = cardsOf([frame({ id: 'x', projectId: 'p1' })]);
    const box = await mount(HomeBody, props({ cards, projects: [project('p1', long)] }));
    const open = box.querySelector<HTMLAnchorElement>('.folder .fopen')!;
    expect(nameOf(open)).toBe(long);
    expect(open.title).toBe(long);
    await act(() => { box.querySelector<HTMLButtonElement>('.folder .more')!.click(); });
    expect(box.querySelector('.fmenu-name')!.textContent).toBe(long);
    expect(Array.from(box.querySelectorAll('.fmenu [role="menuitem"]')).map((b) => b.textContent)).toEqual(['Open', 'Pin to top']);
  });

  it('clamps folder names in the styles and keeps every front one height', () => {
    const h3 = /\.ffront h3 \{([^}]*)\}/.exec(css)![1];
    expect(h3).toMatch(/-webkit-line-clamp: 2/);
    expect(h3).toMatch(/overflow: hidden/);
    expect(/\.ffront \{([^}]*)\}/.exec(css)![1]).toMatch(/height: var\(--front-h\)/);
    expect(/\.ffront \{([^}]*)\}/.exec(css)![1]).not.toMatch(/min-height/);
  });
});

describe('the Home view setting', () => {
  const Probe = ({ out }: { out: string[] }) => { out.push(useHomeView()[0]); return null; };
  it('opens as folders unless a person chose the list, and a saved shelf opens as folders', async () => {
    const seen: string[] = [];
    await mount(Probe, { out: seen });
    expect(seen.at(-1)).toBe('folders');
    localStorage.setItem('canon-home-view', 'list');
    await mount(Probe, { out: seen });
    expect(seen.at(-1)).toBe('list');
    localStorage.setItem('canon-home-view', 'shelf');
    await mount(Probe, { out: seen });
    expect(seen.at(-1)).toBe('folders');
  });
});
