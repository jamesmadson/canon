/**
 * Copy buttons on the skill pages. A button names the element whose text it
 * copies (data-copy="prompt-text"); the status line in the same section says
 * what happened. If the browser refuses, the text is selected so the person
 * can copy it by hand.
 */
document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((button) => {
  const target = document.getElementById(button.dataset.copy ?? '');
  const status = button.closest('section')?.querySelector<HTMLElement>('[data-copy-status]');
  if (!target) return;
  let timer: number | undefined;
  const say = (text: string) => {
    if (status) status.textContent = text;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (status) status.textContent = '';
    }, 2400);
  };
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(target.textContent ?? '');
      say('Copied');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(target);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      say('Select and copy');
    }
  });
});
