/**
 * The Share popover: the link to this view, a review link on the sample project (D-165) and, for a
 * prototype added as a link, its original address. Opening it sends and copies nothing.
 */
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import * as store from './store';
import type { Frame } from './db';
import { html, Icon } from './shared';
import { endReviewLink, endsOn, isSample, isSharing, shareForReview } from './lib/review';

/** How long a button says Copied. */
export const COPIED_MS = 2000;

type Row = 'view' | 'review' | 'original';
const WHAT: Record<Row, string> = { view: 'link for you', review: 'review link', original: 'original address' };

type Props = {
  frame: Frame;
  /** The address of this view in the person's own Canon. */
  viewLink: string;
  /** Holds the trigger too, so pressing it is not a press outside. Without one, only the popover is inside. */
  wrap: { current: HTMLElement | null } | null;
  /** The control focus returns to. */
  back: () => HTMLElement | null | undefined;
  onClose: () => void;
};

export function SharePopover({ frame, viewLink, wrap, back, onClose }: Props) {
  const dialog = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState<Row | null>(null);
  const [byHand, setByHand] = useState<Row | null>(null);
  const [said, setSaid] = useState('');
  const [creating, setCreating] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const alive = useRef(true);
  // The control to focus after the next draw, when the one that had focus is gone.
  const next = useRef<string | null>(null);
  const link = frame.review;

  const focus = (name: string) => dialog.current?.querySelector<HTMLElement>(`[data-focus="${name}"]`)?.focus();
  useLayoutEffect(() => {
    if (!next.current) return;
    focus(next.current);
    next.current = null;
  });
  // By hand: the field arrives selected, ready for the copy shortcut.
  useLayoutEffect(() => {
    const field = dialog.current?.querySelector<HTMLInputElement>('input[readonly]');
    field?.focus();
    field?.select();
  }, [byHand]);

  const dismiss = () => { onClose(); back()?.focus(); };
  // Before the first draw, so the popover has focus and listens as soon as it is on screen.
  useLayoutEffect(() => {
    alive.current = true;
    focus('view');
    // A link already on its way, asked for before the popover was last closed.
    if (isSharing(frame.id)) void create();
    const inside = () => wrap?.current ?? dialog.current;
    // Focus goes back only when the press did not put it somewhere else.
    const leave = () => {
      onClose();
      setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) back()?.focus(); }, 0);
    };
    const press = (e: Event) => { if (!inside()?.contains(e.target as Node)) leave(); };
    // A press inside the prototype's frame reaches no listener here; the window loses focus to the frame.
    // The frame is not the active element yet while the event runs.
    const blur = () => setTimeout(() => { if (alive.current && document.activeElement?.tagName === 'IFRAME') onClose(); }, 0);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      dismiss();
    };
    addEventListener('pointerdown', press);
    addEventListener('blur', blur);
    addEventListener('keydown', esc, true);
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
      removeEventListener('pointerdown', press);
      removeEventListener('blur', blur);
      removeEventListener('keydown', esc, true);
    };
  }, []);

  const copy = async (row: Row, text: string) => {
    clearTimeout(timer.current);
    setSaid('');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      if (!alive.current) return;
      setCopied(null);
      setByHand(row);
      return;
    }
    if (!alive.current) return;
    setByHand(null);
    setCopied(row);
    timer.current = setTimeout(() => setCopied(null), COPIED_MS);
  };

  const create = async () => {
    setError('');
    setCreating(true);
    const made = await shareForReview(frame);
    if (!alive.current) {
      store.toast('error' in made ? `Could not create the review link. ${made.error}` : `Review link ready. Open Share to copy it.`);
      return;
    }
    setCreating(false);
    if ('error' in made) return setError(`Could not create the link. ${made.error}`);
    setSaid('Review link created.');
    next.current = 'review';
  };

  const ask = (on: boolean) => {
    setError('');
    setSaid('');
    setConfirming(on);
    next.current = on ? 'cancel' : 'end';
  };
  const end = async () => {
    if (ending) return;
    setError('');
    setEnding(true);
    const why = await endReviewLink(frame);
    if (!alive.current) {
      if (why) store.toast(`Could not end the review link. ${why}`, undefined, 8000);
      return;
    }
    setEnding(false);
    if (why) return setError(`Could not end the link. ${why}`);
    setConfirming(false);
    setByHand(null);
    setCopied(null);
    setSaid('Review link ended.');
    next.current = 'create';
  };

  const copyButton = (row: Row, text: string) => {
    const done = copied === row;
    return html`<button type="button" class="btn" data-focus=${row} aria-label=${`${done ? 'Copied' : 'Copy'} ${WHAT[row]}`} onClick=${() => void copy(row, text)}>
      <span class="copy-faces">
        <span class="copy-face" aria-hidden=${done ? 'true' : undefined}>Copy</span>
        <span class="copy-face" aria-hidden=${done ? undefined : 'true'}><${Icon} name="check" size=${14} />Copied</span>
      </span>
    </button>`;
  };
  const fallback = (row: Row, text: string) => byHand === row && html`
    <input class="field" readonly value=${text} aria-label=${`Text of the ${WHAT[row]}`} onFocus=${(e: Event) => (e.target as HTMLInputElement).select()} />
    <p class="share-error" role="alert">Copying did not work. Select the text in the field and copy it.</p>`;
  const words = (name: string, note: string, mono = false) => html`<div class="share-text">
    <span class="share-name">${name}</span><span class=${`share-note${mono ? ' mono' : ''}`} title=${mono ? note : undefined}>${note}</span>
  </div>`;

  const review = () => {
    if (!isSample(frame)) return html`<div class="share-row off">${words('Review link', 'Comes with hosted Canon')}</div>`;
    return html`<div class="share-row">
      ${words('Review link', !link ? 'Uploads a copy that anyone with the link can comment on, for 30 days.'
        : confirming ? 'End this link? It stops opening for everyone. Comments already here stay.'
        : `Ends ${endsOn(link)}`)}
      <div class="share-acts">
        ${!link
          ? html`<button type="button" class="btn" data-focus="create" aria-disabled=${creating} onClick=${() => { if (!creating) void create(); }}>${creating ? 'Creating link…' : 'Create review link'}</button>`
          : confirming
            ? html`<button type="button" class="btn ghost" data-focus="cancel" onClick=${() => ask(false)}>Cancel</button>
              <button type="button" class="btn" data-focus="confirm" aria-disabled=${ending} onClick=${() => void end()}>${ending ? 'Ending…' : 'End link'}</button>`
            : html`<button type="button" class="btn ghost" data-focus="end" onClick=${() => ask(true)}>End link</button>${copyButton('review', link.url)}`}
      </div>
      ${link && fallback('review', link.url)}
      ${error && html`<p class="share-error" role="alert">${error}</p>`}
    </div>`;
  };

  return html`<div class="bar-pop share-pop" role="dialog" aria-label=${`Share ${frame.name}`} tabindex="-1" ref=${dialog}
    onFocusOut=${(e: FocusEvent) => {
      const to = e.relatedTarget as Node | null;
      if (to && !(wrap?.current ?? dialog.current)?.contains(to)) onClose();
    }}>
    <div class="share-row">
      ${words('Link for you', 'Opens this view in your Canon, in this browser.')}
      <div class="share-acts">${copyButton('view', viewLink)}</div>
      ${fallback('view', viewLink)}
    </div>
    ${review()}
    ${frame.kind === 'url' && frame.url && html`<div class="share-row">
      ${words('Original address', frame.url, true)}
      <div class="share-acts">${copyButton('original', frame.url)}</div>
      ${fallback('original', frame.url)}
    </div>`}
    <p class="sr" role="status" aria-live="polite">${copied ? `Copied ${WHAT[copied]}.` : said}</p>
  </div>`;
}
