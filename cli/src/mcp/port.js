/** Which folders the servers on a port run from, asked of lsof. It only reads the process table. */

import { execFile } from 'node:child_process';

function exec(command, args) {
  return new Promise((resolve) => {
    execFile(command, args, { timeout: 15_000 }, (error, out) => {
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
