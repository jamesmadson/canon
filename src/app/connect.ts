/** The "Connect an agent" row at the rail foot, and the dialog it opens. It shows until an agent is paired. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { CHROME_BLOCKED, bridgeView, subscribeBridge } from './bridge/client';
import { SETUP_AGENTS } from './lib/setup';
import { Modal } from './feedback';
import { html, Icon } from './shared';

const STEPS = [
  'Ask your agent to connect to Canon. It gives you a link.',
  'Open the link and press Connect.',
  'If Chrome asks to reach your local network, allow it.',
];

function useBridgeView() {
  const [, force] = useState(0);
  useEffect(() => subscribeBridge(() => force((n) => n + 1)), []);
  return bridgeView();
}

export function ConnectDialog({ onClose, returnTo }: { onClose: () => void; returnTo: HTMLElement | null }) {
  const { agents, connected, connecting, blocked } = useBridgeView();
  const [pick, setPick] = useState<number>(0);
  const [note, setNote] = useState('');
  const agent = SETUP_AGENTS[pick];
  const on = agents.find((a) => connected.has(a.id));
  const copy = async () => {
    try { await navigator.clipboard.writeText(agent.text); setNote(`Copied the ${agent.name} setup.`); } catch { setNote('Copying did not work. Select the text and copy it.'); }
  };
  return html`<${Modal} id="connect-title" title="Connect an agent" onClose=${onClose} returnTo=${returnTo}>
    <div class="seg" role="group" aria-label="Agent">
      ${SETUP_AGENTS.map((a, i) => html`<button type="button" key=${a.name} aria-pressed=${i === pick} onClick=${() => { setPick(i); setNote(''); }}>${a.name}</button>`)}
    </div>
    <p class="soft" style="margin:0">${agent.where}</p>
    <pre class="connect-code"><code>${agent.text}</code></pre>
    <div class="row">
      <button type="button" class="btn" onClick=${copy}>Copy</button>
      <span class="hint" role="status">${note}</span>
    </div>
    <ol class="connect-steps">${STEPS.map((s) => html`<li key=${s}>${s}</li>`)}</ol>
    <p class="connect-state" role="status">${on ? `Connected to ${on.name}` : blocked ? CHROME_BLOCKED : connecting.size ? 'Connecting…' : 'Waiting for your agent'}</p>
    <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" onClick=${onClose}>Close</button></div>
  <//>`;
}

export function ConnectRow() {
  const { agents } = useBridgeView();
  const [open, setOpen] = useState(false);
  const back = useRef<HTMLElement | null>(null);
  const was = useRef(false);
  // Once paired, this row is gone, so closing the dialog hands focus to Settings, where the agent list now lives.
  useEffect(() => {
    if (was.current && !open && !back.current?.isConnected) document.querySelector<HTMLElement>('.settings-btn')?.focus();
    was.current = open;
  }, [open]);
  return html`<div class="connect-row">
    ${agents.length === 0 && html`<button type="button" class="connect-btn" onClick=${(e: Event) => { back.current = e.currentTarget as HTMLElement; setOpen(true); }}>
      <${Icon} name="plus" size=${14} />Connect an agent
    </button>`}
    ${open && html`<${ConnectDialog} onClose=${() => setOpen(false)} returnTo=${back.current} />`}
  </div>`;
}
