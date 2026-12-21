/**
 * One menu for every ••• button, the zoom button and the View button. A trigger that opens a
 * popover of items: plain items, links, checks, radios, a panel that replaces the menu (the move
 * picker), group headings and separators. The keyboard model comes from `useMenuKeys` and
 * `useDismiss` in move.ts.
 */
import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { html, Icon } from './shared';
import { useDismiss, useMenuKeys } from './move';

export type MenuItem =
  | { kind?: 'item'; label: string; icon?: string; onSelect: () => void; disabled?: boolean }
  | { kind: 'link'; label: string; icon?: string; href: string; newTab?: boolean; onSelect?: () => void }
  | { kind: 'check'; label: string; checked: boolean; onSelect: () => void }
  | { kind: 'radio'; label: string; checked: boolean; onSelect: () => void }
  | { kind: 'panel'; label: string; icon?: string; panelLabel: string; panel: (done: () => void) => ComponentChildren }
  | { kind: 'group'; label: string }
  | { kind: 'separator' };

type Props = {
  label: string;
  items: MenuItem[];
  text?: string;
  icon?: string | null;
  chevron?: boolean;
  className?: string;
  align?: 'start' | 'end';
};

/** The items as a list of nodes, with the ones after a group heading gathered into a labelled group. */
function renderItems(items: MenuItem[], select: (item: MenuItem) => void): ComponentChildren[] {
  const out: ComponentChildren[] = [];
  let group: { label: string; nodes: ComponentChildren[] } | null = null;
  const flush = () => {
    if (!group) return;
    out.push(html`<div role="group" aria-label=${group.label} key=${`g-${out.length}`}><div class="menu-head" aria-hidden="true">${group.label}</div>${group.nodes}</div>`);
    group = null;
  };
  const push = (node: ComponentChildren) => (group ? group.nodes.push(node) : out.push(node));
  const check = (on: boolean) => html`<span class="mi-ck" aria-hidden="true">${on && html`<${Icon} name="check" size=${14} />`}</span>`;
  items.forEach((item, i) => {
    if (item.kind === 'group') { flush(); group = { label: item.label, nodes: [] }; return; }
    if (item.kind === 'separator') { flush(); out.push(html`<div role="separator" class="menu-sep" key=${`s-${i}`}></div>`); return; }
    if (item.kind === 'link') {
      return push(html`<a key=${i} role="menuitem" href=${item.href} target=${item.newTab ? '_blank' : undefined} rel=${item.newTab ? 'noopener' : undefined} onClick=${() => select(item)}>${item.icon && html`<${Icon} name=${item.icon} />`}${item.label}</a>`);
    }
    if (item.kind === 'check' || item.kind === 'radio') {
      return push(html`<button type="button" key=${i} role=${item.kind === 'check' ? 'menuitemcheckbox' : 'menuitemradio'} aria-checked=${item.checked} onClick=${() => select(item)}>${item.label}${check(item.checked)}</button>`);
    }
    if (item.kind === 'panel') {
      return push(html`<button type="button" key=${i} role="menuitem" aria-haspopup="dialog" onClick=${() => select(item)}>${item.icon && html`<${Icon} name=${item.icon} />`}${item.label}</button>`);
    }
    push(html`<button type="button" key=${i} role="menuitem" disabled=${(item as { disabled?: boolean }).disabled} onClick=${() => select(item)}>${(item as { icon?: string }).icon && html`<${Icon} name=${(item as { icon: string }).icon} />`}${item.label}</button>`);
  });
  flush();
  return out;
}

export function MoreMenu({ label, items, text, icon, chevron, className = '', align = 'end' }: Props) {
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<number | null>(null);
  const [at, setAt] = useState<Record<string, string>>({});
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => { setOpen(false); setPanel(null); };
  useDismiss(open, close, wrap, button);
  useMenuKeys(open && panel === null, wrap);

  const show = () => {
    const r = button.current!.getBoundingClientRect();
    // A panel (the move picker) is taller than the menu that opens it, so leave room for it.
    const height = items.some((i) => i.kind === 'panel') ? 330 : Math.min(items.length * 40 + 16, 420);
    const above = r.bottom + height > innerHeight && r.top > height;
    // Fixed, so a list's own scrolling never clips it; above the trigger when there is no room below.
    const side = align === 'end' ? { left: 'auto', right: `${innerWidth - r.right}px` } : { left: `${r.left}px`, right: 'auto' };
    setAt(above ? { position: 'fixed', ...side, top: 'auto', bottom: `${innerHeight - r.top + 6}px` } : { position: 'fixed', ...side, bottom: 'auto', top: `${r.bottom + 6}px` });
    setPanel(null);
    setOpen(true);
  };
  const toggle = (e: Event) => {
    e.stopPropagation();
    if (open) return close();
    show();
  };
  const select = (item: MenuItem) => {
    if (item.kind === 'panel') return setPanel(items.indexOf(item));
    if (item.kind === 'check') return item.onSelect();
    close();
    button.current?.focus();
    if ('onSelect' in item && item.onSelect) item.onSelect();
  };

  const shown = icon === undefined ? (text ? null : 'more') : icon;
  // The items can change while a panel is open, so the index may no longer point at a panel.
  const found = panel !== null ? items[panel] : null;
  const active = found && found.kind === 'panel' ? found : null;
  return html`<div class=${`rowmenu ${className}${open ? ' open' : ''}`} ref=${wrap} onClick=${(e: Event) => e.stopPropagation()}
    onKeyDown=${(e: KeyboardEvent) => { if (e.key === 'Tab' && open && panel === null) close(); }}>
    <button type="button" ref=${button} class=${text ? 'btn menu-trigger' : 'more'} aria-haspopup="menu" aria-expanded=${open} aria-label=${label} title=${text ? undefined : label} onClick=${toggle}
      onKeyDown=${(e: KeyboardEvent) => { if (!open && (e.key === 'Enter' || e.key === 'ArrowDown')) { e.preventDefault(); e.stopPropagation(); show(); } }}>
      ${shown && html`<${Icon} name=${shown} size=${16} />`}${text}${chevron && html`<${Icon} name="chevron" size=${14} />`}
    </button>
    ${open && panel === null && html`<div class="menu rowmenu-pop" role="menu" aria-label=${label} style=${at}>${renderItems(items, select)}</div>`}
    ${active && html`<div class="bar-pop move-pop" role="dialog" aria-label=${active.panelLabel} style=${at}>${active.panel(close)}</div>`}
  </div>`;
}

/** The zoom button: the percentage as its text, opening Zoom in, Zoom out, Zoom to 100% and Fit. */
export function ZoomMenu({ zoom, onIn, onOut, onReset, onFit, className }: { zoom: number; onIn: () => void; onOut: () => void; onReset: () => void; onFit: () => void; className?: string }) {
  const pct = `${Math.round(zoom * 100)}%`;
  return html`<${MoreMenu} label=${`Zoom, ${pct}`} text=${pct} chevron className=${className} items=${[
    { label: 'Zoom in', icon: 'plus', onSelect: onIn },
    { label: 'Zoom out', icon: 'minus', onSelect: onOut },
    { label: 'Zoom to 100%', onSelect: onReset },
    { label: 'Fit', icon: 'fit', onSelect: onFit },
  ]} />`;
}
