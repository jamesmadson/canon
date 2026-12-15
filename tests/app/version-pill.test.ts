import { describe, expect, it } from 'vitest';
import { dayLabel, versionPill, versionRows } from '../../src/app/lib/viewer';

const now = new Date(2026, 10, 30, 12).getTime();
const day = (d: number, m = 10, y = 2026) => new Date(y, m, d, 9).getTime();

describe('the version pill', () => {
  it('reads "Version 3 of 3" and the day the version was filed', () => {
    expect(versionPill(3, 3, day(12), now)).toEqual({ title: 'Version 3 of 3', date: '12 November' });
  });

  it('shows on a prototype with one version too', () => {
    expect(versionPill(1, 1, day(2), now).title).toBe('Version 1 of 1');
    expect(versionPill(1, 0, day(2), now).title).toBe('Version 1 of 1');
  });

  it('adds the year only when it is not this year', () => {
    expect(dayLabel(day(4, 2, 2025), now)).toBe('4 March 2025');
    expect(dayLabel(day(4, 2), now)).toBe('4 March');
  });

  it('never uses dashes or exclamation marks', () => {
    const p = versionPill(2, 5, day(1), now);
    expect(`${p.title} ${p.date}`).not.toMatch(/[\u2013\u2014!]/);
  });
});

describe('the version list', () => {
  const stack = [
    { id: 'b', kind: 'url' as const, createdAt: day(10), tool: 'Claude Code' },
    { id: 'a', kind: 'files' as const, createdAt: day(2) },
    { id: 'c', kind: 'files' as const, createdAt: day(12), current: true },
  ];

  it('lists newest first, numbered oldest first', () => {
    expect(versionRows(stack, 'c', 'c', now).map((r) => [r.id, r.title])).toEqual([['c', 'Version 3'], ['b', 'Version 2'], ['a', 'Version 1']]);
  });

  it('checks the version on screen and marks the current one apart from it', () => {
    const rows = versionRows(stack, 'a', 'c', now);
    expect(rows.filter((r) => r.shown).map((r) => r.id)).toEqual(['a']);
    expect(rows.filter((r) => r.current).map((r) => r.id)).toEqual(['c']);
  });

  it('says who filed a version when an agent did, else how it came in', () => {
    const rows = versionRows(stack, 'c', 'c', now);
    expect(rows[1].meta).toBe('10 November · filed by Claude Code');
    expect(rows[2].meta).toBe('2 November · Stored copy');
    expect(rows[0].label).toBe('Version 3, 12 November · Stored copy, the current version');
  });
});
