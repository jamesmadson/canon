import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '../..');
const skillsDir = path.join(root, 'src/content/skills');
const files = readdirSync(skillsDir).filter((f) => f.endsWith('.mdx'));
const page = readFileSync(path.join(root, 'src/pages/skills/[slug].astro'), 'utf-8');
const sandbox = readFileSync(path.join(root, 'src/lib/frameSandbox.ts'), 'utf-8');

describe('a skill page is a run page', () => {
  it('has the four skills', () => {
    expect(files.sort()).toEqual(['graft.mdx', 'lath.mdx', 'prune.mdx', 'strata.mdx']);
  });

  for (const file of files) {
    const data = matter(readFileSync(path.join(skillsDir, file), 'utf-8')).data;

    // Mutation: deleting `prompt` from lath.mdx fails this.
    it(`${file} carries the prompt that made its preview`, () => {
      expect(typeof data.prompt).toBe('string');
      expect(data.prompt.length).toBeGreaterThan(20);
    });

    // Mutation: adding a fifth line, or deleting two, to any notice list fails this.
    it(`${file} has two to four notice lines, each under 120 characters, with no dashes`, () => {
      expect(Array.isArray(data.notice)).toBe(true);
      expect(data.notice.length).toBeGreaterThanOrEqual(2);
      expect(data.notice.length).toBeLessThanOrEqual(4);
      for (const line of data.notice) {
        expect(line.length, line).toBeLessThan(120);
        expect(line, line).not.toMatch(/[–—]/);
      }
    });

    // Mutation: deleting `next` from prune.mdx fails this.
    it(`${file} says what to do with the output`, () => {
      expect(typeof data.next).toBe('string');
      expect(data.next.trim().length).toBeGreaterThan(20);
    });
  }

  // Mutation: putting a real session id in graft.mdx's prompt fails this.
  it('keeps real session ids and home folders out of every prompt', () => {
    for (const file of files) {
      const { prompt } = matter(readFileSync(path.join(skillsDir, file), 'utf-8')).data;
      expect(prompt, file).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
      expect(prompt, file).not.toMatch(/\/Users\/|\/home\/|\/private\/tmp\//);
    }
    const graft = matter(readFileSync(path.join(skillsDir, 'graft.mdx'), 'utf-8')).data;
    expect(graft.prompt).toContain('<session id>');
  });

  // Mutation: removing `subject` from prune.mdx fails this.
  it("Prune's subject is a page that exists in public/", () => {
    const prune = matter(readFileSync(path.join(skillsDir, 'prune.mdx'), 'utf-8')).data;
    expect(prune.subject).toBe('/previews/prune/pricing.html');
    expect(existsSync(path.join(root, 'public', prune.subject))).toBe(true);
  });

  // Mutation: removing `subjectAfter` from prune.mdx, or the after frame from [slug].astro, fails this.
  it("Prune's after page exists, differs from the page it reviewed, and is framed below the reply", () => {
    const prune = matter(readFileSync(path.join(skillsDir, 'prune.mdx'), 'utf-8')).data;
    // It opens at the table the cut changed.
    expect(prune.subjectAfter).toBe('/previews/prune/after.html#compare');
    const after = readFileSync(path.join(root, 'public', prune.subjectAfter.split('#')[0]), 'utf-8');
    const before = readFileSync(path.join(root, 'public', prune.subject), 'utf-8');
    expect(after).not.toBe(before);
    expect(page).toContain('withBase(subjectAfter)');
    expect(page.indexOf('withBase(subjectAfter)')).toBeGreaterThan(page.indexOf('set:html={replyHtml}'));
  });

  // Mutation: removing the marked frame or the diff list from [slug].astro fails this.
  it('the one cut shows as a diff list and a marked page beside the after page', () => {
    expect(page).toContain('lineDiff(fromPublic(subject), fromPublic(subjectAfter))');
    expect(page).toContain('cut.lines.map');
    expect(page).toContain('/previews/${slug}/marked.html${cut.hash}');
    expect(page.indexOf('marked.html')).toBeLessThan(page.indexOf('withBase(subjectAfter)'));
    const route = readFileSync(path.join(root, 'src/pages/previews/[slug]/marked.html.ts'), 'utf-8');
    expect(route).toContain('markRemoved(before, lineDiff(before, fromPublic(props.after)))');
  });

  // Mutation: in [slug].astro, set the subject iframe back to `sandbox=""`.
  it('the reviewed page, its marked and after pages and the Lath sketch are framed with scripts blocked and an origin, so they draw', () => {
    expect(sandbox).toContain("export const STATIC_SANDBOX = 'allow-same-origin';");
    expect(page).toContain("from '../../lib/frameSandbox'");
    expect(page.match(/sandbox=\{STATIC_SANDBOX\}/g)).toHaveLength(4);
    expect(page).not.toContain('sandbox=""');
    expect(sandbox).toContain("export const SCRIPTED_SANDBOX = 'allow-scripts allow-same-origin';");
    expect(page).not.toContain('sandbox="allow-scripts"');
    // Blocking scripts is only safe for a sketch that has none to run.
    const sketch = readFileSync(path.join(root, 'public/previews/lath/checkout-payment.html'), 'utf-8');
    expect(sketch).not.toContain('<script');
  });

  // Mutation: restoring a "Depth" heading in [slug].astro fails this.
  it('the page template has the run sections in order and none of the gallery', () => {
    // What to notice is the caption under the picture; the write-up below Install is gone.
    const order = ['What to say', 'What it made', '{caption}', '<InstallBlock name'];
    for (const gone of ['What to notice', 'What to do with it', '<Content']) expect(page, gone).not.toContain(gone);
    const at = order.map((h) => page.indexOf(h));
    expect(at.every((i) => i >= 0), order.join(', ')).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(page).toContain('What it reviewed');
    for (const gone of ['Depth', 'Last verified', 'StructureMap', 'ToolBadge', 'Categories']) {
      expect(page, gone).not.toContain(gone);
    }
  });
});
