import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describeRepo } from '../src/mcp/repo.js';
import { portFolders } from '../src/mcp/port.js';
import { makeTools, TOOL_DEFS } from '../src/mcp/tools.js';

const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.test', '-c', 'commit.gpgsign=false', ...args], { cwd, env, encoding: 'utf8' }).trim();
const scratch = () => realpathSync(mkdtempSync(join(tmpdir(), 'canon-repo-')));
const put = (dir, path, body) => {
  mkdirSync(join(dir, path, '..'), { recursive: true });
  writeFileSync(join(dir, path), body);
};

function fixture(name = 'shop') {
  const root = join(scratch(), name);
  mkdirSync(root);
  git(root, 'init', '-q', '-b', 'main');
  put(root, 'index.html', '<title>Shop</title>');
  put(root, 'package.json', JSON.stringify({ scripts: { build: 'mkdir -p dist && cp index.html dist/' } }));
  git(root, 'add', '.');
  git(root, 'commit', '-q', '-m', 'Start');
  git(root, 'checkout', '-q', '-b', 'prototype-pricing');
  put(root, 'index.html', '<title>Pricing</title>');
  git(root, 'commit', '-q', '-am', 'Try pricing');
  git(root, 'checkout', '-q', 'main');
  git(root, 'branch', 'zeta');
  return root;
}

const at = (folder) => async () => ({ ok: true, folders: [folder] });
const home = () => scratch();

// Each fixture is several git runs, which are slow when the whole suite runs at once.
describe('describeRepo', { timeout: 60_000 }, () => {
  it('finds the repository behind an address and describes it', async () => {
    const root = fixture();
    const asked = [];
    const r = await describeRepo({ address: 'localhost:5173' }, { home: home(), lookup: async (port) => (asked.push(port), { ok: true, folders: [root] }) });
    expect(r.ok).toBe(true);
    expect(asked).toEqual([5173]);
    expect(r.info).toMatchObject({ root, repo: 'shop', current: { branch: 'main', commit: git(root, 'rev-parse', 'HEAD') }, build: 'npm run build', buildScript: 'mkdir -p dist && cp index.html dist/', buildFolder: join(root, 'dist') });
    expect(r.info.branches.map((b) => b.name)).toEqual(['prototype-pricing', 'main', 'zeta']);
    const pricing = r.info.branches[0];
    expect(pricing).toMatchObject({ commit: git(root, 'rev-parse', 'prototype-pricing'), message: 'Try pricing' });
    expect(pricing.date).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(r.info.branches[1]).toMatchObject({ current: true });
    expect(r.info.branches[1].commands).toBeUndefined();
  });

  it('reads the address as a url too, and accepts a folder path inside the repository', async () => {
    const root = fixture();
    put(root, 'web/note.txt', 'x');
    const asked = [];
    await describeRepo({ address: 'http://127.0.0.1:4498/pricing?x=1' }, { home: home(), lookup: async (p) => (asked.push(p), { ok: true, folders: [root] }) });
    expect(asked).toEqual([4498]);
    const r = await describeRepo({ path: join(root, 'web') }, { home: home() });
    expect(r.info.root).toBe(root);
  });

  it('takes the repo name from the origin remote', async () => {
    const root = fixture();
    git(root, 'remote', 'add', 'origin', 'git@github.com:acme/acme-web.git');
    const r = await describeRepo({ path: root }, { home: home() });
    expect(r.info.repo).toBe('acme-web');
  });

  it('gives commands that export and build another branch without touching the checkout', async () => {
    const root = fixture("my shop's site");
    const base = home();
    const r = await describeRepo({ path: root }, { home: base });
    const pricing = r.info.branches.find((b) => b.name === 'prototype-pricing');
    expect(pricing.folder.startsWith(join(base, '.canon', 'exports'))).toBe(true);
    expect(pricing.folder).toContain('prototype-pricing');
    expect(pricing.buildFolder).toBe(join(pricing.folder, 'dist'));
    const before = git(root, 'rev-parse', 'HEAD');
    for (const command of pricing.commands) execFileSync('sh', ['-c', command], { env, stdio: 'pipe' });
    expect(readFileSync(join(pricing.buildFolder, 'index.html'), 'utf8')).toBe('<title>Pricing</title>');
    expect(readFileSync(join(root, 'index.html'), 'utf8')).toBe('<title>Shop</title>');
    expect(git(root, 'rev-parse', 'HEAD')).toBe(before);
    expect(git(root, 'status', '--porcelain')).toBe('');
  });

  it('never puts a branch name into a shell command', async () => {
    const root = fixture();
    git(root, 'branch', 'prototype-$(id);x');
    const r = await describeRepo({ path: root }, { home: home() });
    const odd = r.info.branches.find((b) => b.name === 'prototype-$(id);x');
    expect(odd.commands.join('\n')).not.toMatch(/\$\(|;x/);
  });

  it('installs with the package manager of the lockfile, only when there are dependencies', async () => {
    const root = fixture();
    put(root, 'package.json', JSON.stringify({ scripts: { build: 'vite build' }, devDependencies: { vite: '^5' } }));
    put(root, 'pnpm-lock.yaml', '');
    git(root, 'add', '.');
    git(root, 'commit', '-q', '-m', 'Vite');
    git(root, 'branch', 'prototype-vite');
    const r = await describeRepo({ path: root }, { home: home() });
    expect(r.info.build).toBe('pnpm run build');
    const vite = r.info.branches.find((b) => b.name === 'prototype-vite');
    expect(vite.commands.some((c) => c.endsWith('&& pnpm install'))).toBe(true);
    const pricing = r.info.branches.find((b) => b.name === 'prototype-pricing');
    expect(pricing.commands.join('\n')).not.toContain('install');
  });

  it('works with an app in a subfolder of the repository', async () => {
    const root = fixture();
    put(root, 'apps/web/package.json', JSON.stringify({ scripts: { build: 'next build' }, dependencies: { next: '^15' } }));
    put(root, 'package-lock.json', '{}');
    git(root, 'add', '.');
    git(root, 'commit', '-q', '-m', 'App');
    git(root, 'branch', 'prototype-next');
    const r = await describeRepo({ address: 'localhost:3000' }, { home: home(), lookup: at(join(root, 'apps', 'web')) });
    expect(r.info.app).toBe('apps/web');
    expect(r.info.buildFolder).toBe(join(root, 'apps', 'web', 'out'));
    const next = r.info.branches.find((b) => b.name === 'prototype-next');
    expect(next.buildFolder).toBe(join(next.folder, 'apps', 'web', 'out'));
    expect(next.commands.some((c) => c.endsWith('npm ci') && !c.includes('apps/web'))).toBe(true);
  });

  it('picks the build folder that exists', async () => {
    const root = fixture();
    mkdirSync(join(root, '.output', 'public'), { recursive: true });
    const r = await describeRepo({ path: root }, { home: home() });
    expect(r.info.buildFolder).toBe(join(root, '.output', 'public'));
  });

  it('says when there is no build script, and what to do', async () => {
    const root = fixture();
    put(root, 'package.json', '{}');
    const r = await describeRepo({ path: root }, { home: home() });
    expect(r.ok).toBe(true);
    expect(r.info.build).toBe(null);
    expect(r.info.notes.join(' ')).toContain('No build script');
  });

  it('gives no commit for a repository with none yet, and the commit of a detached checkout', async () => {
    const empty = scratch();
    git(empty, 'init', '-q', '-b', 'main');
    const r = await describeRepo({ path: empty }, { home: home() });
    expect(r.info.current).toEqual({ branch: 'main', commit: null });
    expect(r.info.branches).toEqual([]);
    const root = fixture();
    git(root, 'checkout', '-q', '--detach');
    const d = await describeRepo({ path: root }, { home: home() });
    expect(d.info.current).toEqual({ branch: null, commit: git(root, 'rev-parse', 'HEAD') });
  });

  it('refuses in plain words', async () => {
    const say = async (input, opts = {}) => {
      const r = await describeRepo(input, { home: home(), ...opts });
      expect(r.ok).toBe(false);
      return r.message;
    };
    expect(await say({})).toContain('address or path');
    expect(await say({ address: 'localhost:1', path: '/x' })).toContain('not both');
    expect(await say({ address: 'example.com' })).toContain('this machine');
    expect(await say({ address: 'localhost:5173' }, { lookup: async () => ({ ok: true, folders: [] }) })).toContain('Nothing is listening on port 5173');
    expect(await say({ path: 'relative/folder' })).toContain('absolute');
    expect(await say({ path: join(scratch(), 'nope') })).toContain('No folder');
    expect(await say({ path: scratch() })).toContain('not a git repository');
  });

  it('asks which folder when servers on the port belong to different repositories', async () => {
    const a = fixture('one');
    const b = fixture('two');
    const r = await describeRepo({ address: 'localhost:5173' }, { home: home(), lookup: async () => ({ ok: true, folders: [a, b] }) });
    expect(r.ok).toBe(false);
    expect(r.message).toContain(a);
    expect(r.message).toContain(b);
  });
});

describe('portFolders', () => {
  it('asks lsof for the listening process and then its working folder', async () => {
    const calls = [];
    const run = async (cmd, args) => {
      calls.push([cmd, ...args].join(' '));
      return args.includes('-d') ? { code: 0, out: 'p42\nfcwd\nn/work/shop\n' } : { code: 0, out: 'p42\nf20\n' };
    };
    expect(await portFolders(5173, { platform: 'darwin', run })).toEqual({ ok: true, folders: ['/work/shop'] });
    expect(calls).toEqual(['lsof -nP -iTCP:5173 -sTCP:LISTEN -Fp', 'lsof -a -p 42 -d cwd -Fn']);
  });

  it('finds nothing when lsof finds nothing', async () => {
    expect(await portFolders(5173, { platform: 'linux', run: async () => ({ code: 1, out: '' }) })).toEqual({ ok: true, folders: [] });
  });

  it('suggests path where it cannot look a port up', async () => {
    const win = await portFolders(5173, { platform: 'win32' });
    expect(win.ok).toBe(false);
    expect(win.message).toContain('path');
    const missing = await portFolders(5173, { platform: 'linux', run: async () => ({ code: 'ENOENT', out: '' }) });
    expect(missing.message).toContain('lsof');
    expect(missing.message).toContain('path');
  });
});

describe('the canon_repo tool', () => {
  const tools = (describeRepo) => makeTools({
    bridge: { port: 47800, send: async () => { throw new Error('canon_repo must not need the Canon tab.'); } },
    appBase: 'https://app/',
    pairing: { file: '/nonexistent', agentId: 'agent', name: 'Agent' },
    ...(describeRepo ? { describeRepo } : {}),
  });

  it('answers from the repository alone, as JSON or as a plain error', { timeout: 60_000 }, async () => {
    const root = fixture();
    const ok = await tools().call('canon_repo', { path: root });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0].text).repo).toBe('shop');
    const no = await tools(async () => ({ ok: false, message: 'Nothing is listening on port 9.' })).call('canon_repo', { address: 'localhost:9' });
    expect(no).toEqual({ content: [{ type: 'text', text: 'Nothing is listening on port 9.' }], isError: true });
    expect((await tools().call('canon_repo', { branch: 'x' })).content[0].text).toBe('branch is not an option for canon_repo.');
  });

  it('tells the agent the whole sequence', () => {
    const said = TOOL_DEFS.find((t) => t.name === 'canon_repo').description;
    for (const word of ['canon_add', 'folder', 'url', 'repo', 'branch', 'commit', 'canon_update']) expect(said).toContain(word);
    for (const name of ['canon_add', 'canon_update']) {
      const tool = TOOL_DEFS.find((t) => t.name === name);
      expect(tool.description).toContain('canon_repo');
      expect(tool.inputSchema.properties).toHaveProperty('commit');
    }
  });
});
