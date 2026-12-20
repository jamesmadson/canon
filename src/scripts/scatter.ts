/**
 * The homepage hero. The cards are laid out in their final grid places; this
 * script gives each one the position of the browser tab it came from, as a
 * transform (custom properties the styles read). The cycle: the tabs crowd in,
 * the terminal types its request, the reply lines appear, the cards glide out
 * of their tabs into the grid, hold, everything fades, resets while invisible,
 * and fades back in. Only transform and opacity change. It pauses when the
 * stage is off screen or the tab is hidden.
 * `?state=start`, `?state=squeeze` or `?state=filed` freezes the hero in one state.
 */

import { CROWD_AT, CROWD_STEP, FADE, TICK, TYPE_TICKS, beats } from '../lib/heroTimeline';

/**
 * The hero opens on a few readable tabs and a page, then more tabs
 * open until they are slivers, then the prompt types and the tabs file into
 * Canon. How many tabs show at each step of the squeeze, on a laptop and on a
 * phone (which keeps twelve tabs at most). The last step is every tab.
 */
const CROWD_WIDE = [8, 11, 15, 20, 26, 34];
const CROWD_PHONE = [4, 5, 7, 9, 12];

function init(stage: HTMLElement) {
  const cards = [...stage.querySelectorAll<HTMLElement>('[data-card]')];
  const box = document.querySelector<HTMLElement>('[data-prompt]');
  const chars = box ? [...box.querySelectorAll<HTMLElement>('.pc')] : [];
  const caret = box?.querySelector<HTMLElement>('.pcaret') ?? null;
  const reply = box?.querySelector<HTMLElement>('.preply') ?? null;
  const line = box?.querySelector<HTMLElement>('.ptext') ?? null;
  const forced = new URLSearchParams(location.search).get('state');
  const frozen = forced === 'filed' ? 'filed' : forced === 'squeeze' ? 'squeeze' : forced === 'scattered' || forced === 'start' ? 'start' : null;
  const parts = box ? [stage, box] : [stage];
  const tabs = [...stage.querySelectorAll<HTMLElement>('.btab:not(.canon-tab)')];
  const crowd = () => (matchMedia('(max-width: 960px)').matches ? CROWD_PHONE : CROWD_WIDE);

  /** Shows the first n tabs. A tab that has just opened fades in. */
  const openTabs = (n: number) => {
    const fresh: HTMLElement[] = [];
    tabs.forEach((tab, i) => {
      const gone = i >= n;
      if (!gone && tab.classList.contains('gone')) fresh.push(tab);
      tab.classList.toggle('gone', gone);
    });
    if (!fresh.length) return;
    fresh.forEach((tab) => tab.classList.add('pre'));
    void stage.offsetWidth;
    fresh.forEach((tab) => tab.classList.remove('pre'));
  };
  const squeezed = () => crowd()[crowd().length - 1];
  const opening = () => crowd()[0];

  /** Reveals the first n characters and moves the cursor after them. */
  const type = (n: number) => {
    chars.forEach((c, i) => c.classList.toggle('on', i < n));
    if (!caret || !line) return;
    const next = chars[n];
    if (next) next.parentElement!.insertBefore(caret, next);
    else line.appendChild(caret);
  };

  const place = () => {
    cards.forEach((card, i) => {
      const thumb = card.querySelector<HTMLElement>('.thumb');
      // The cards start from where their tabs are once every tab is open.
      const was = tabs.map((t) => t.classList.contains('gone'));
      tabs.forEach((t) => t.classList.remove('gone'));
      placeOnTab(card, thumb, i);
      tabs.forEach((t, k) => t.classList.toggle('gone', was[k]));
    });
  };

  /** A card starts as the tab it came from, then grows into its place. */
  const placeOnTab = (card: HTMLElement, thumb: HTMLElement | null, i: number) => {
    const tab = stage.querySelector<HTMLElement>(`[data-tab-of="${i}"]`);
    if (!thumb || !tab || card.offsetParent === null || tab.offsetParent === null) return;
    const s = stage.getBoundingClientRect();
    const t = tab.getBoundingClientRect();
    let x = 0;
    let y = 0;
    for (let el: HTMLElement | null = card; el && el !== stage; el = el.offsetParent as HTMLElement | null) {
      x += el.offsetLeft;
      y += el.offsetTop;
    }
    const goalX = t.left - s.left + t.width / 2;
    const goalY = t.top - s.top + t.height / 2;
    card.style.setProperty('--tx', `${(goalX - (x + thumb.offsetWidth / 2)).toFixed(1)}px`);
    card.style.setProperty('--ty', `${(goalY - (y + thumb.offsetHeight / 2)).toFixed(1)}px`);
    card.style.setProperty('--rot', '0deg');
    card.style.setProperty('--sc', String(Math.max(0.08, (t.width / thumb.offsetWidth) * 0.9).toFixed(3)));
    card.style.setProperty('--oy', `${thumb.offsetHeight / 2}px`);
  };

  /** Runs a change with transitions off, so it lands in one frame. */
  const snap = (change: () => void) => {
    parts.forEach((p) => p.classList.add('snap'));
    change();
    void stage.offsetWidth;
    parts.forEach((p) => p.classList.remove('snap'));
  };
  const mark = (name: string, on: boolean) => parts.forEach((p) => p.classList.toggle(name, on));

  parts.forEach((p) => p.classList.add('live'));
  snap(() => {
    place();
    stage.classList.toggle('is-filed', frozen === 'filed');
    openTabs(frozen === 'start' || !frozen ? opening() : squeezed());
    type(0);
    reply?.classList.toggle('on', frozen === 'filed');
  });
  requestAnimationFrame(() => parts.forEach((p) => p.classList.add('ready')));
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => snap(place)).observe(stage);
    // The hero text opening or closing its panel resizes the backdrop; the cards follow it smoothly.
    const backdrop = document.querySelector<HTMLElement>('.hpanel');
    if (backdrop) new ResizeObserver(() => place()).observe(backdrop);
  }
  if (frozen) return;

  let t = 0;
  let timer = 0;
  let visible = true;
  const tick = () => {
    t += 1;
    const { typeAt, replyAt, filedAt, outAt } = beats(CROWD_WIDE.length, !!box);
    const steps = crowd();
    if (t >= CROWD_AT && (t - CROWD_AT) % CROWD_STEP === 0 && (t - CROWD_AT) / CROWD_STEP < steps.length) openTabs(steps[(t - CROWD_AT) / CROWD_STEP]);
    if (box && t >= typeAt && t <= typeAt + TYPE_TICKS) type(Math.ceil(((t - typeAt) / TYPE_TICKS) * chars.length));
    else if (box && t === replyAt) {
      // Sent: the input box empties and its text moves up into the transcript.
      type(0);
      reply?.classList.add('on');
    }
    else if (t === filedAt) stage.classList.add('is-filed');
    else if (t === outAt) mark('out', true);
    else if (t === outAt + FADE) {
      snap(() => {
        stage.classList.remove('is-filed');
        openTabs(opening());
        type(0);
        reply?.classList.remove('on');
      });
    } else if (t === outAt + FADE + 1) {
      mark('out', false);
      t = 0;
    }
  };
  const sync = () => {
    const go = visible && !document.hidden;
    if (go && !timer) timer = window.setInterval(tick, TICK);
    if (!go && timer) {
      clearInterval(timer);
      timer = 0;
    }
  };
  document.addEventListener('visibilitychange', sync);
  if (typeof IntersectionObserver !== 'undefined') {
    new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      sync();
    }).observe(stage);
  }
  sync();
}

const stage = document.querySelector<HTMLElement>('[data-scatter]');
if (stage && !matchMedia('(prefers-reduced-motion: reduce)').matches) init(stage);
