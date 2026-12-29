/**
 * The homepage's small scripts: copy buttons and the waitlist form. The
 * page is complete without them.
 */

import { submitWaitlist } from '../lib/waitlist';

/* Copy buttons */
function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  return new Promise((resolve, reject) => {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    ok ? resolve() : reject(new Error('copy failed'));
  });
}

document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((button) => {
  const label = button.textContent ?? 'Copy';
  const name = button.getAttribute('aria-label') ?? label;
  let timer = 0;
  button.addEventListener('click', async () => {
    try {
      await copyText(button.dataset.copy ?? '');
      button.textContent = 'Copied';
      button.setAttribute('aria-label', 'Copied');
    } catch {
      button.textContent = 'Press Cmd or Ctrl+C';
    }
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      button.textContent = label;
      button.setAttribute('aria-label', name);
    }, 1800);
  });
});

/* The waitlist form posts to the address it was given, and says what happened. */
const form = document.querySelector<HTMLFormElement>('[data-waitlist]');
if (form) {
  const note = form.querySelector<HTMLElement>('[data-waitlist-note]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (submit) submit.disabled = true;
    const result = await submitWaitlist(form.action, new FormData(form));
    if (note) note.textContent = result.message;
    if (result.ok) {
      // The field and button go away, so focus moves to the line that says it worked.
      form.dataset.state = 'done';
      if (note) {
        note.tabIndex = -1;
        note.focus({ preventScroll: true });
      }
    }
    // A failure leaves what the person typed and lets them send again.
    if (!result.ok) {
      if (submit) submit.disabled = false;
    }
  });
}
