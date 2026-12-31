/**
 * The git repository behind a localhost address or a folder, described for an
 * agent. Read only: it reads files and runs git commands that only read
 * (rev-parse, for-each-ref, ls-tree, cat-file). Another branch is built from a
 * copy the agent makes with git archive, so the checkout is never switched.
 */

import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, relative, sep } from 'node:path';

import { findGit, readSource } from './source.js';

const MAX_BRANCHES = 50;
const BUILD_FOLDERS = ['dist', 'build', 'out', '.output/public'];
const LOCKFILES = [
  ['pnpm-lock.yaml', 'pnpm', 'pnpm install'],
  ['yarn.lock', 'yarn', 'yarn install'],
  ['bun.lock', 'bun', 'bun install'],
  ['bun.lockb', 'bun', 'bun install'],
  ['package-lock.json', 'npm', 'npm ci'],
];

function exec(command, args) {
  // Variables that point git somewhere else would make it describe the wrong repository.
  const { GIT_DIR, GIT_WORK_TREE, GIT_COMMON_DIR, ...env } = process.env;
  return new Promise((resolve) => {
    execFile(command, args, { env: { ...env, GIT_OPTIONAL_LOCKS: '0' }, maxBuffer: 8 * 1024 * 1024, timeout: 15_000 }, (error, out) => {
      resolve({ code: error ? (error.code ?? 1) : 0, out: String(out ?? '') });
    });
  });
}

/** The working folders of the processes listening on a port, on macOS and Linux. */
export async function portFolders(port, { platform = process.platform, run = exec } = {}) {
  if (platform !== 'darwin' && platform !== 'linux') {
    return { ok: false, message: 'Canon can only look up a port on macOS and Linux. Pass path, the folder the dev server runs from, instead of address.' };
  }
  const listening = await run('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-Fp']);
  if (listening.code === 'ENOENT') {
    return { ok: false, message: 'lsof is not installed, so Canon cannot look up the port. Install lsof, or pass path, the folder the dev server runs from.' };
  }
  const folders = [];
  for (const [, pid] of listening.out.matchAll(/^p(\d+)$/gm)) {
    const cwd = await run('lsof', ['-a', '-p', pid, '-d', 'cwd', '-Fn']);
    const found = /^n(\/.*)$/m.exec(cwd.out);
    if (found && !folders.includes(found[1])) folders.push(found[1]);
  }
  return { ok: true, folders };
}

const refuse = (message) => ({ ok: false, message });

/** The port of an address on this machine, or null. */
function localPort(address) {
  const text = address.trim();
  try {
    const u = new URL(text.includes('://') ? text : `http://${text}`);
    const local = ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'].includes(u.hostname) || u.hostname.endsWith('.localhost');
    if (!local || (u.protocol !== 'http:' && u.protocol !== 'https:')) return null;
    return Number(u.port || (u.protocol === 'https:' ? 443 : 80));
  } catch {
    return null;
  }
}

function real(folder) {
  try {
    const path = realpathSync(folder);
    return statSync(path).isDirectory() ? path : null;
  } catch {
    return null;
  }
}

/** The folder to describe, and the git root above it. */
async function locate({ address, path }, lookup) {
  if (address && path) return refuse('Pass address or path, not both.');
  if (!address && !path) return refuse('Pass address or path: a localhost address such as localhost:5173, or the folder the prototype is in.');
  if (path) {
    const full = path === '~' || path.startsWith('~/') ? join(homedir(), path.slice(1)) : path;
    if (!isAbsolute(full)) return refuse(`path must be absolute. ${path} is relative.`);
    const folder = real(full);
    if (!folder) return refuse(`No folder at ${full}. Check the path.`);
    const found = findGit(folder);
    if (!found) return refuse(`${folder} is not a git repository. Pass a folder inside one, or add the build folder with canon_add.`);
    return { ok: true, folder, root: found.root };
  }
  const port = localPort(address);
  if (port === null) return refuse('address must be on this machine, such as localhost:5173. For a hosted page, add its URL with canon_add.');
  const looked = await lookup(port);
  if (!looked.ok) return looked;
  if (!looked.folders.length) return refuse(`Nothing is listening on port ${port}. Start the dev server, or pass path, the folder of the repository.`);
  const inside = looked.folders.map((f) => real(f)).filter(Boolean).map((folder) => ({ folder, root: findGit(folder)?.root })).filter((x) => x.root);
  if (!inside.length) return refuse(`The server on port ${port} runs from ${looked.folders[0]}, which is not a git repository. Pass path, the folder of the repository.`);
  if (new Set(inside.map((x) => x.root)).size > 1) {
    return refuse(`Servers on port ${port} belong to different repositories: ${inside.map((x) => x.root).join(', ')}. Ask which one, and pass it as path.`);
  }
  return { ok: true, ...inside[0] };
}

const json = (text) => {
  try {
    const value = JSON.parse(text);
    return value && typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
};

/** Where a framework writes a static build when no build folder exists yet. */
function usualFolder(pkg) {
  const deps = { ...pkg?.dependencies, ...pkg?.devDependencies };
  const has = (name) => Object.hasOwn(deps, name);
  if (has('next')) return 'out';
  if (has('nuxt')) return '.output/public';
  if (has('react-scripts') || has('@sveltejs/kit')) return 'build';
  if (has('gatsby')) return 'public';
  if (has('@11ty/eleventy')) return '_site';
  return 'dist';
}

/** The package.json nearest the folder, not looking above the root. Returns its folder relative to the root. */
function nearestApp(root, folder) {
  const parts = relative(root, folder).split(sep).filter(Boolean);
  for (let n = parts.length; n >= 0; n--) {
    const app = parts.slice(0, n).join('/');
    if (existsSync(join(root, app, 'package.json'))) return app;
  }
  return '';
}

/** The build of an app, from its package.json and the lockfiles above it. `has` says whether a file exists in a folder of the repository. */
async function buildOf(app, pkg, has) {
  const parts = app ? app.split('/') : [];
  let lock = null;
  for (let n = parts.length; n >= 0 && !lock; n--) {
    const folder = parts.slice(0, n).join('/');
    for (const [file, manager, install] of LOCKFILES) {
      if (await has(folder, file)) {
        lock = { folder, manager, install };
        break;
      }
    }
  }
  const script = typeof pkg?.scripts?.build === 'string' ? pkg.scripts.build : null;
  const needs = Object.keys({ ...pkg?.dependencies, ...pkg?.devDependencies }).length > 0;
  return {
    build: script === null ? null : `${lock?.manager ?? 'npm'} run build`,
    buildScript: script,
    install: needs ? { folder: lock?.folder ?? app, command: lock?.install ?? 'npm install' } : null,
  };
}

const quote = (text) => `'${text.replaceAll("'", "'\\''")}'`;

/** A name as a folder name. A changed name gets a short hash, so two branches never share a folder. */
function segment(name) {
  const safe = name.replace(/[^A-Za-z0-9._-]/g, '-').replace(/^\.+/, '-');
  return safe === name && safe ? safe : `${safe}-${createHash('sha256').update(name).digest('hex').slice(0, 6)}`;
}

/**
 * Describes the repository behind an address or a path. Returns { ok, info } or
 * { ok: false, message } with what happened and what to do.
 */
export async function describeRepo(input, { lookup = portFolders, run = exec, home = homedir() } = {}) {
  const where = await locate(input, lookup);
  if (!where.ok) return where;
  const { folder, root } = where;
  const git = (...args) => run('git', ['-C', root, ...args]);

  const listed = await git('for-each-ref', '--sort=-committerdate', '--format=%(refname)%00%(objectname)%00%(committerdate:iso-strict)%00%(subject)', 'refs/heads');
  if (listed.code === 'ENOENT') return refuse('git is not installed, so Canon cannot read the repository.');
  if (listed.code !== 0) return refuse(`git could not read ${root}. Run git status there to see why.`);
  const head = await git('rev-parse', '--verify', '--quiet', 'HEAD');
  const source = readSource(root);
  const current = { branch: source.branch ?? null, commit: head.code === 0 ? head.out.trim() : null };

  const app = nearestApp(root, folder);
  const inApp = (base) => join(base, ...(app ? app.split('/') : []));
  let pkgText = null;
  try {
    pkgText = readFileSync(join(inApp(root), 'package.json'), 'utf8');
  } catch {}
  const pkg = pkgText === null ? null : json(pkgText);
  const here = await buildOf(app, pkg, async (dir, file) => existsSync(join(root, dir, file)));
  const existing = BUILD_FOLDERS.find((name) => real(join(inApp(root), name)));

  const rows = listed.out.split('\n').filter(Boolean).map((line) => {
    const [ref, commit, date, message] = line.split('\0');
    return { name: ref.replace(/^refs\/heads\//, ''), commit, date, message };
  });
  // Already newest first; prototype- branches go ahead of the rest.
  const ordered = [...rows.filter((r) => r.name.startsWith('prototype-')), ...rows.filter((r) => !r.name.startsWith('prototype-'))];

  const repo = source.repo;
  const branches = await Promise.all(ordered.slice(0, MAX_BRANCHES).map(async (row) => {
    if (row.name === current.branch) return { ...row, current: true };
    // The branch's own package.json and lockfile, which can differ from the checkout's.
    const file = (dir, name) => `${row.commit}:${dir ? `${dir}/` : ''}${name}`;
    const shown = await git('cat-file', 'blob', file(app, 'package.json'));
    const theirs = shown.code === 0 ? json(shown.out) : null;
    const built = await buildOf(app, theirs, async (dir, name) => (await git('cat-file', '-e', file(dir, name))).code === 0);
    const out = join(home, '.canon', 'exports', segment(repo), ...row.name.split('/').map(segment), row.commit.slice(0, 7));
    const cd = (dir) => `cd ${quote(dir ? join(out, ...dir.split('/')) : out)} && `;
    return {
      ...row,
      folder: out,
      build: built.build,
      buildFolder: join(inApp(out), usualFolder(theirs)),
      commands: [
        `mkdir -p ${quote(out)}`,
        `git -C ${quote(root)} archive --format=tar ${row.commit} | tar -x -C ${quote(out)}`,
        ...(built.install ? [`${cd(built.install.folder)}${built.install.command}`] : []),
        ...(built.build ? [`${cd(app)}${built.build}`] : []),
      ],
    };
  }));

  const notes = [
    'Ask the person which branch to add, unless they said. Build only when they asked you to.',
    'For the current branch, run build in the app folder, after installing dependencies if they are missing. Changes not yet committed are part of that build and not of the commit.',
    'For another branch, run its commands in order. They copy that commit to folder and never switch the checkout.',
  ];
  if (here.build === null) notes.push('No build script in package.json. If the site is plain static files, pass the folder that has its index.html. Otherwise ask the person how it is built.');
  if (ordered.length > MAX_BRANCHES) notes.push(`${ordered.length - MAX_BRANCHES} older branches are not listed.`);

  return {
    ok: true,
    info: {
      root,
      repo,
      ...(app ? { app } : {}),
      current,
      build: here.build,
      buildScript: here.buildScript,
      buildFolder: join(inApp(root), existing ?? usualFolder(pkg)),
      branches,
      notes,
    },
  };
}
