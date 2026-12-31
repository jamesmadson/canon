/**
 * The line a person hands their agent to add a prototype from a git
 * repository, and the way the Add menu asks for the dialog that shows it.
 */

export const EXAMPLE_ADDRESS = 'localhost:5173';

export function repoLine(address: string): string {
  const where = address.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '') || EXAMPLE_ADDRESS;
  return `Add my prototype at ${where} to Canon from its git repository.`;
}

let opener: (() => void) | null = null;
export const setRepoOpener = (fn: (() => void) | null) => { opener = fn; };
export const openRepoDialog = () => opener?.();
