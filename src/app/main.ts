import { render, h } from 'preact';
import './app.css';
import { startAppearance } from './lib/appearance';
startAppearance();
import { App, BASE } from './ui';
import { load, watchOtherTabs, setInstallPrompt, toast, createSampleProject, getState, type InstallPromptEvent } from './store';
import { parseTry, tryDestination, TRY_TARGETS, type TryLink } from './lib/tryout';
import { askPersistence, initVault } from './vault';
import { record } from './lib/tester';
import { moveOwnerKeys } from './lib/reviewkeys';
import { countPrototypes } from './lib/home';
import { type PairLink, parsePairLink, startBridgeClient } from './bridge/client';

/**
 * Read a pairing link out of the address and clear it at once, before anything
 * awaits, so the secret never sits in history while the app boots.
 */
function takePairLink(): PairLink | 'bad' | null {
  const p = parsePairLink(location.hash);
  if (p !== null) history.replaceState(null, '', location.pathname + location.search);
  return p;
}
const pairAtLoad = takePairLink();
addEventListener('error', () => record('error', { code: 'script' }));
addEventListener('unhandledrejection', () => record('error', { code: 'unhandled' }));

/** A "Try it now" link from the site, cleared from the address at once like a pairing link. */
function takeTryLink(): TryLink | null {
  const t = parseTry(location.hash);
  if (t) history.replaceState(null, '', location.pathname + location.search);
  return t;
}
const tryAtLoad = takeTryLink();

/**
 * Load the Fernwell sample and land on the prototype the link names, but only
 * into an empty library. A returning person's own work is never replaced or
 * mixed with it: they just land where the app opens.
 */
async function openTry(link: TryLink) {
  if (getState().projects.length > 0) return;
  const { project, board, ring, note } = await createSampleProject();
  const name = link.target ? TRY_TARGETS[link.target].frame : null;
  const frame = link.target ? (name ? getState().frames.find((f) => f.projectId === project.id && f.name === name) : undefined) : ring;
  history.replaceState(null, '', location.pathname + location.search + tryDestination(project.id, board.id, link, frame?.id ?? null, link.target ? null : note.id));
}

// Chromium offers installing as an app through this event; keep it for the Install button.
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  setInstallPrompt(e as InstallPromptEvent);
});
addEventListener('appinstalled', () => setInstallPrompt(null));

/** Resolves once the worker is active. Never rejects: without it the app still opens, it just cannot show dropped files. */
async function startWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register(`${BASE}app-sw.js`, { scope: `${BASE}app/` });
    await navigator.serviceWorker.ready;
  } catch (err) {
    console.warn('Canon: the prototype server did not start, so dropped files will not render.', err);
  }
}

async function boot() {
  // The worker serves dropped prototypes out of IndexedDB. Frames need it
  // active before they load, so nothing draws until it is. It starts first and
  // the library loads meanwhile: on a first visit, installing it takes as long
  // as loading the library and the sample together.
  const worker = startWorker();
  // Before the library is read, so no record in memory still holds a key.
  await moveOwnerKeys();
  await load();
  record('app_open', { first: getState().frames.length === 0, projects: getState().projects.length, prototypes: countPrototypes(getState().frames) });
  // Ask the browser not to evict the library, then pick up the Canon folder if there is one.
  void askPersistence();
  await initVault();
  if (tryAtLoad) {
    // A failed sample load must never stop the app drawing: fall back to the normal library.
    try {
      await openTry(tryAtLoad);
    } catch (err) {
      console.warn('Canon: the sample project could not be loaded.', err);
      toast('The sample project could not be loaded. Use Try the sample project on Home to try again.');
    }
  }
  await worker;
  // A preview tab files comments straight into IndexedDB and says so here.
  watchOtherTabs();
  // Before render, so the first paint already shows it.
  if (pairAtLoad === 'bad') toast('That pairing link is incomplete, so nothing was connected. Ask the agent for a new one.');
  render(h(App, { pairAtLoad: pairAtLoad === 'bad' ? null : pairAtLoad }), document.getElementById('app')!);
  // Links handed to agents point at this page, wherever it is served from.
  startBridgeClient({ appBase: location.origin + location.pathname });
}

boot();
