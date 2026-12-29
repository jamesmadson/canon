import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

describe('a skill page says each thing once', () => {
  const page = read('src/pages/skills/[slug].astro');

  // Mutation: render the write-up again below Install.
  it('keeps the intro, what it made and install, with no write-up below', () => {
    expect(page).not.toContain('<Content');
    expect(page).not.toContain('What to do with it');
    expect(page).toContain('<InstallBlock name={name} note=');
  });

  // Mutation: move Copy back to its own row under the prompt.
  it('puts Copy inside the prompt box, and in the install box', () => {
    expect(page).toMatch(/<div class="ask">\s*<pre id="prompt-text"[\s\S]*?<button type="button" class="util" data-copy="prompt-text">Copy<\/button>\s*<\/div>/);
    expect(read('src/components/InstallBlock.astro')).toMatch(/<div class="ask">[\s\S]*data-copy=\{`\$\{headingId\}-command`\}>Copy<\/button>/);
  });

  // Mutation: break the pattern that keeps the one Gotcha line.
  it('keeps only the Gotcha line from the write-up', () => {
    const body = read('src/content/skills/graft.mdx');
    const gotcha = body.match(/\*\*Gotcha\*\*:\s*(.+)/)?.[1]?.replace(/\*\*/g, '').trim();
    expect(gotcha).toMatch(/^It reads each agent’?'?s local transcript format/);
    expect(page).toContain(String.raw`entry.body?.match(/\*\*Gotcha\*\*:\s*(.+)/)`);
  });
});

describe('the skills list', () => {
  // Mutation: bring back Try it for page previews.
  it('uses one link label for every skill', () => {
    const list = read('src/components/SkillList.astro');
    expect(list).toContain('See what it made<span aria-hidden="true"> →</span>');
    expect(list).not.toContain('Try it');
  });
});
