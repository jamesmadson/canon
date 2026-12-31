/** Add, From a git repository: the line to hand an agent, which does the local work (D-167). */
import { useEffect, useRef, useState } from 'preact/hooks';
import { bridgeView, subscribeBridge } from './bridge/client';
import { ConnectDialog } from './connect';
import { Modal } from './feedback';
import { EXAMPLE_ADDRESS, repoLine, setRepoOpener } from './lib/repoline';
import { html } from './shared';

function RepoDialog({ onClose }: { onClose: () => void }) {
  const [, force] = useState(0);
  useEffect(() => subscribeBridge(() => force((n) => n + 1)), []);
  const { agents, connected } = bridgeView();
  const [address, setAddress] = useState(EXAMPLE_ADDRESS);
  const [note, setNote] = useState('');
  const [connecting, setConnecting] = useState(false);
  // Read once: the Add button, so both dialogs hand focus back to it.
  const opener = useRef(document.activeElement as HTMLElement | null);
  if (connecting) return html`<${ConnectDialog} onClose=${() => setConnecting(false)} returnTo=${opener.current} />`;
  const line = repoLine(address);
  const on = agents.find((a) => connected.has(a.id));
  const copy = async () => {
    try { await navigator.clipboard.writeText(line); setNote('Copied. Paste it to your agent.'); } catch { setNote('Copying did not work. Select the line and copy it.'); }
  };
  return html`<${Modal} id="repo-title" title="Add from a git repository" onClose=${onClose} returnTo=${opener.current}>
    <p class="soft" style="margin:0">Your agent asks which branch you want, builds it and adds it here with its commit. It reads your repository and never switches your${'\u00a0'}checkout.</p>
    <label class="fb-label" for="repo-address">Address of your running prototype</label>
    <input class="field" id="repo-address" type="text" inputmode="url" autocomplete="off" spellcheck="false" placeholder=${EXAMPLE_ADDRESS} value=${address} onInput=${(e: Event) => { setAddress((e.target as HTMLInputElement).value); setNote(''); }} />
    <p class="soft" style="margin:0">Paste this line to your${'\u00a0'}agent.</p>
    <pre class="connect-code line"><code>${line}</code></pre>
    <div class="row">
      <button type="button" class="btn primary" onClick=${copy}>Copy</button>
      <span class="hint" role="status">${note}</span>
    </div>
    ${on
      ? html`<p class="connect-state">${on.name} is connected.</p>`
      : agents.length === 0
        ? html`<div class="row repo-connect"><p class="connect-state">No agent is connected yet.</p><button type="button" class="btn" onClick=${() => setConnecting(true)}>Connect an agent</button></div>`
        : html`<p class="connect-state">Your agent connects when it first uses Canon.</p>`}
    <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" onClick=${onClose}>Close</button></div>
  <//>`;
}

/** Mounted once by the app. Opens when the Add menu asks. */
export function RepoHost() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setRepoOpener(() => setOpen(true));
    return () => setRepoOpener(null);
  }, []);
  return open ? html`<${RepoDialog} onClose=${() => setOpen(false)} />` : null;
}
