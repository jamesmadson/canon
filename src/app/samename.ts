/** The question asked when a dropped or picked prototype has a name already taken in its project. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { html } from './shared';
import { Modal } from './feedback';
import { setSameNameAsker, type SameNameChoice, type SameNameQuestion } from './lib/samename';

export function SameNameDialog({ q, onAnswer }: { q: SameNameQuestion; onAnswer: (c: SameNameChoice) => void }) {
  const primary = useRef<HTMLButtonElement>(null);
  // Runs after the dialog focuses its first button, so Enter adds the version.
  useEffect(() => { primary.current?.focus(); }, []);
  const add = (e: Event) => { e.preventDefault(); onAnswer('version'); };
  return html`<${Modal} id="same-name-title" title=${`${q.name} already exists ${q.where}.`} onClose=${() => onAnswer('cancel')}>
    <form onSubmit=${add} style="display:flex;flex-direction:column;gap:12px">
      <p class="soft" style="margin:0">${q.several ? `Add this as version ${q.next} of the one changed most recently?` : `Add this as version ${q.next}?`}</p>
      <div class="row" style="justify-content:flex-end">
        <button type="button" class="btn ghost" onClick=${() => onAnswer('both')}>Keep both</button>
        <button class="btn primary" ref=${primary}>Add as version ${q.next}</button>
      </div>
    </form>
  <//>`;
}

/** Mounted once by the app. Each question waits for its answer, so several files are asked about in order. */
export function SameNameHost() {
  const [asking, setAsking] = useState<{ q: SameNameQuestion; answer: (c: SameNameChoice) => void } | null>(null);
  useEffect(() => {
    setSameNameAsker((q) => new Promise((resolve) => setAsking({ q, answer: resolve })));
    return () => setSameNameAsker(null);
  }, []);
  if (!asking) return null;
  const done = (c: SameNameChoice) => { setAsking(null); asking.answer(c); };
  return html`<${SameNameDialog} key=${asking.q.name + asking.q.next} q=${asking.q} onAnswer=${done} />`;
}
