/** Settings: the foot button and the dialog that holds Canon's housekeeping. */
import { useEffect, useRef, useState } from 'preact/hooks';
import * as store from './store';
import * as vault from './vault';
import { APPEARANCES, type Appearance, chooseAppearance, readAppearance } from './lib/appearance';
import { CHROME_BLOCKED, removeAgent } from './bridge/client';
import { html, Icon, useStore } from './shared';
import { FeedbackDialog, FeedbackLinks, Modal, TesterPanel } from './feedback';
import { ConnectDialog } from './connect';
import { pickBackup, useBridge } from './sidebar';

/* ── The paired agents ─────────────────────────────────────────────────── */
function Agents() {
  const { agents, connected, connecting, blocked } = useBridge();
  const disconnect = (id: string, name: string) => {
    if (confirm(`Disconnect ${name}? It will stop adding prototypes to Canon, and nothing already here is deleted. To connect it again, ask it to run canon_pair and open the link it gives you.`)) removeAgent(id).catch(() => store.toast(`Could not disconnect ${name}.`));
  };
  return html`<div class="agents" role="group" aria-label="Connected agents">
    ${[...agents].sort((a, b) => a.name.localeCompare(b.name)).map((a) => {
      const state = connected.has(a.id) ? 'on' : connecting.has(a.id) ? 'wait' : 'off';
      const label = { on: 'connected', wait: 'connecting', off: 'not connected' }[state];
      return html`<div class="agent" key=${a.id}>
        <span class="dot" data-state=${state} aria-hidden="true"></span>
        <span class="agent-name"><b>${a.name}</b> ${label}</span>
        <button type="button" class="btn ghost" aria-label=${`Disconnect ${a.name}`} onClick=${() => disconnect(a.id, a.name)}>Disconnect</button>
      </div>`;
    })}
    ${blocked && html`<p class="agent-note" role="alert">${CHROME_BLOCKED}</p>`}
  </div>`;
}

const safariOnly = () => /Safari/.test(navigator.userAgent) && !/Chrome|Chromium|Edg/.test(navigator.userAgent);

export function SettingsDialog({ onClose, returnTo, onOpen }: { onClose: () => void; returnTo: HTMLElement | null; onOpen?: (which: 'feedback' | 'tester' | 'connect') => void }) {
  const s = useStore();
  const { agents } = useBridge();
  const [choice, setChoice] = useState<Appearance>(readAppearance);
  const me = store.myName();
  const closeButton = useRef<HTMLButtonElement>(null);
  // The Disconnect button that had focus goes with the last agent, so focus moves to Close rather than to nothing.
  const had = useRef(agents.length);
  useEffect(() => {
    const lost = had.current > 0 && agents.length === 0;
    had.current = agents.length;
    if (lost && !closeButton.current?.closest('[role="dialog"]')?.contains(document.activeElement)) closeButton.current?.focus();
  }, [agents.length]);
  const pick = (v: Appearance) => { setChoice(v); chooseAppearance(v); };
  const canInstall = !store.isInstalled() && store.canInstall();
  const safari = !store.isInstalled() && !store.canInstall() && safariOnly();
  return html`<${Modal} id="settings-title" title="Settings" onClose=${onClose} returnTo=${returnTo} className="settings-dialog">
    <section class="set-sec" aria-labelledby="set-appearance">
      <h4 id="set-appearance">Appearance</h4>
      <div class="seg" role="group" aria-labelledby="set-appearance">
        ${APPEARANCES.map((a) => html`<button type="button" key=${a.value} aria-pressed=${choice === a.value} onClick=${() => pick(a.value)}>${a.label}</button>`)}
      </div>
    </section>
    ${(canInstall || safari) && html`<section class="set-sec" aria-labelledby="set-install">
      <h4 id="set-install">Install Canon</h4>
      ${canInstall
        ? html`<button type="button" class="install" onClick=${() => store.install()}>
            <img src="/canon/icons/canon-192.png" alt="" width="28" height="28" />
            <span><b>Install Canon</b><small>Its own window, in your Dock or taskbar</small></span>
          </button>`
        : html`<div class="install hint">
            <img src="/canon/icons/canon-192.png" alt="" width="28" height="28" />
            <span><b>Install Canon</b><small>In Safari: File, then Add to Dock</small></span>
          </div>`}
    </section>`}
    ${s.frames.length > 0 && html`<section class="set-sec" aria-labelledby="set-library">
      <h4 id="set-library">Your library</h4>
      <div class="store">
        <div class="store-line warn"><span class="dot"></span><span>Only in this browser. Back up now and then.</span></div>
        <div class="store-tools">
          <button type="button" onClick=${() => vault.downloadBackup()}>Back up</button><button type="button" onClick=${pickBackup}>Restore</button>
        </div>
      </div>
    </section>`}
    ${agents.length > 0 && html`<section class="set-sec" aria-labelledby="set-agents">
      <h4 id="set-agents">Agents</h4>
      <${Agents} />
      <div class="row"><button type="button" class="btn" onClick=${() => onOpen?.('connect')}>Connect another agent</button></div>
    </section>`}
    <section class="set-sec" aria-labelledby="set-feedback">
      <h4 id="set-feedback">Feedback</h4>
      <${FeedbackLinks} onOpen=${(which: 'feedback' | 'tester') => onOpen?.(which)} />
    </section>
    ${me && html`<section class="set-sec" aria-labelledby="set-name">
      <h4 id="set-name">Your name</h4>
      <p class="soft" style="margin:0">${me}</p>
    </section>`}
    <section class="set-sec" aria-labelledby="set-archive">
      <h4 id="set-archive">Archived prototypes</h4>
      <a class="link" href="#/archive" onClick=${onClose}>Open the archive</a>
    </section>
    <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" ref=${closeButton} onClick=${onClose}>Close</button></div>
  <//>`;
}

export function Settings() {
  const [open, setOpen] = useState<null | 'settings' | 'feedback' | 'tester' | 'connect'>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(null);
  const back = () => button.current;
  return html`<div class="settings">
    <button type="button" class="settings-btn" ref=${button} aria-haspopup="dialog" aria-expanded=${open !== null} onClick=${() => setOpen('settings')}><${Icon} name="gear" size=${14} />Settings</button>
    ${open === 'settings' && html`<${SettingsDialog} onClose=${close} returnTo=${back()} onOpen=${setOpen} />`}
    ${open === 'feedback' && html`<${FeedbackDialog} onClose=${close} returnTo=${back()} onSeeList=${() => setOpen('tester')} />`}
    ${open === 'tester' && html`<${TesterPanel} onClose=${close} returnTo=${back()} />`}
    ${open === 'connect' && html`<${ConnectDialog} onClose=${close} returnTo=${back()} />`}
  </div>`;
}
