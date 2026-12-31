import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import { parseSourceUrl } from '../../src/lib/parseSourceUrl';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '../..');

const marketplace = JSON.parse(
  readFileSync(path.join(root, '.claude-plugin/marketplace.json'), 'utf-8')
);

describe('plugin marketplace', () => {
  it('lists at least one plugin', () => {
    expect(Array.isArray(marketplace.plugins)).toBe(true);
    expect(marketplace.plugins.length).toBeGreaterThan(0);
  });

  it('has unique plugin names', () => {
    const names = marketplace.plugins.map((p: { name: string }) => p.name);
    expect(new Set(names).size).toBe(names.length);
  });

  // Claude Code moves an install made under an old name to the new one
  // through this map. Without the entry it reports the old plugin as not
  // found in the marketplace (D-59).
  it('carries an install made as deter over to prune', () => {
    const names = marketplace.plugins.map((p: { name: string }) => p.name);
    expect(names).not.toContain('deter');
    expect(names).toContain('prune');
    expect(marketplace.renames).toMatchObject({ deter: 'prune' });
  });

  for (const plugin of marketplace.plugins as { name: string; source: string }[]) {
    // A marketplace entry pointing at a directory that does not exist installs
    // nothing and fails only on the user's machine.
    it(`${plugin.name}: its source directory exists`, () => {
      const dir = path.join(root, plugin.source);
      expect(existsSync(dir), `${plugin.source} is missing`).toBe(true);
    });

    it(`${plugin.name}: ships a plugin.json whose name matches the listing`, () => {
      const manifestPath = path.join(root, plugin.source, '.claude-plugin/plugin.json');
      expect(existsSync(manifestPath), `${manifestPath} is missing`).toBe(true);
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
      expect(manifest.name).toBe(plugin.name);
      expect(typeof manifest.description).toBe('string');
    });

    it(`${plugin.name}: every skill it ships has frontmatter with a name`, () => {
      const skillsDir = path.join(root, plugin.source, 'skills');
      expect(existsSync(skillsDir), `${plugin.source}/skills is missing`).toBe(true);

      const skillDirs = readdirSync(skillsDir, { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .map((e) => e.name);
      expect(skillDirs.length).toBeGreaterThan(0);

      for (const skill of skillDirs) {
        const file = path.join(skillsDir, skill, 'SKILL.md');
        expect(existsSync(file), `${skill} has no SKILL.md`).toBe(true);
        const raw = readFileSync(file, 'utf-8');
        expect(raw.startsWith('---\n'), `${skill} has no frontmatter`).toBe(true);
        expect(raw).toMatch(/\nname:\s*\S+/);
      }
    });
  }
});

// Each skill's page on the site says it installs from this marketplace, and
// its entry names a folder here as its source. When the site was ahead of the
// repository, it named a plugin that was not listed and a folder that was not
// there (D-118).
const skillsDir = path.join(root, 'src/content/skills');
const siteSkills = readdirSync(skillsDir)
  .filter((f) => f.endsWith('.mdx'))
  .map((f) => matter(readFileSync(path.join(skillsDir, f), 'utf-8')).data as { slug: string; sourceUrl: string });

describe('the skills the site shows can be installed from here', () => {
  it('include lath', () => {
    expect(siteSkills.map((s) => s.slug)).toContain('lath');
  });

  for (const skill of siteSkills) {
    // Mutation: drop the lath entry from marketplace.json; this fails for lath.
    it(`${skill.slug}: the marketplace lists it`, () => {
      const names = marketplace.plugins.map((p: { name: string }) => p.name);
      expect(names).toContain(skill.slug);
    });

    // Mutation: delete plugin/lath; this fails for lath.
    it(`${skill.slug}: its source link points at a skill folder in this repository`, () => {
      const { owner, repo, path: folder } = parseSourceUrl(skill.sourceUrl);
      expect(`${owner}/${repo}`).toBe('jamesmadson/canon');
      expect(folder).toBe(`plugin/${skill.slug}/skills/${skill.slug}`);
      expect(existsSync(path.join(root, folder, 'SKILL.md')), `${folder}/SKILL.md is missing`).toBe(true);
    });
  }
});
