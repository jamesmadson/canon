import { describe, expect, it } from 'vitest';
import { cardLine, filterPrototypes, sortPrototypes, type LibraryItem } from '../../src/app/lib/library';

const item = (p: Partial<LibraryItem>): LibraryItem => ({
  id: 'x', name: 'x', kind: 'files', pages: 1, boards: 1, comments: 0, createdAt: 0, updatedAt: 0, ...p,
});
const items = [
  item({ id: 'a', updatedAt: 5, starred: true, tags: ['pricing', 'table'] }),
  item({ id: 'b', updatedAt: 9, tags: ['pricing'] }),
  item({ id: 'c', updatedAt: 7, archived: true, starred: true }),
  item({ id: 'd', updatedAt: 1, starred: true }),
];

describe('the project library: starred, tags and archive', () => {
  it('sorts starred first, then the most recently updated', () => {
    expect(sortPrototypes(items, 'starred').map((i) => i.id)).toEqual(['c', 'a', 'd', 'b']);
  });

  it('hides archived prototypes unless asked for them', () => {
    expect(filterPrototypes(items, {}).map((i) => i.id)).toEqual(['a', 'b', 'd']);
    expect(filterPrototypes(items, { archived: true }).map((i) => i.id)).toEqual(['c']);
  });

  it('filters by tags, keeping prototypes that carry all of them', () => {
    expect(filterPrototypes(items, { tags: ['pricing'] }).map((i) => i.id)).toEqual(['a', 'b']);
    expect(filterPrototypes(items, { tags: ['pricing', 'table'] }).map((i) => i.id)).toEqual(['a']);
    expect(filterPrototypes(items, { tags: [] }).map((i) => i.id)).toEqual(['a', 'b', 'd']);
  });

  it('matches the query against the summary and tags as well as the name', () => {
    const withText = [item({ id: 'n', name: 'Plain', summary: 'Yearly prices', tags: ['annual'] })];
    expect(filterPrototypes(withText, { query: 'yearly' }).map((i) => i.id)).toEqual(['n']);
    expect(filterPrototypes(withText, { query: 'annual' }).map((i) => i.id)).toEqual(['n']);
    expect(filterPrototypes(withText, { query: 'nothing' })).toEqual([]);
  });
});

describe('cardLine', () => {
  const base = { comments: 0, versions: 1, pages: 1, boards: 1 };
  it('is empty when nothing applies', () => {
    expect(cardLine(base, { hasBoard: true })).toBe('');
    expect(cardLine(base, { hasBoard: false })).toBe('');
  });
  it('counts open notes, singular and plural', () => {
    expect(cardLine({ ...base, comments: 1 }, { hasBoard: true })).toBe('1 open note');
    expect(cardLine({ ...base, comments: 2 }, { hasBoard: true })).toBe('2 open notes');
  });
  it('counts versions and pages only above one', () => {
    expect(cardLine({ ...base, versions: 3 }, { hasBoard: true })).toBe('3 versions');
    expect(cardLine({ ...base, pages: 4 }, { hasBoard: true })).toBe('4 pages');
    expect(cardLine({ ...base, comments: 2, versions: 3 }, { hasBoard: true })).toBe('2 open notes · 3 versions');
  });
  it('says Not on the board first, only when the project has a board', () => {
    expect(cardLine({ ...base, boards: 0, comments: 1, pages: 2 }, { hasBoard: true })).toBe('Not on the board · 1 open note · 2 pages');
    expect(cardLine({ ...base, boards: 0 }, { hasBoard: false })).toBe('');
  });
});
