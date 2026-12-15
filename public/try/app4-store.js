// Data and state for the test copy: versions on notes, pin positions, and an archive
// kept in this browser. All of the data is made up.
import { projects, protos, manyProtos } from './spatial-data.js';
import { createIndex } from './spatial-rag.js';

export { projects, protos };

// ?many=35 seeds that many extra prototypes for a stress test (see manyProtos). Read before anything is indexed.
try { const many = new URLSearchParams(location.search).get('many'); if (many) protos.push(...manyProtos(many)); } catch (e) { /* no address to read */ }

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const projectOf = (id) => projects.find((p) => p.id === id);
export const protoOf = (id) => protos.find((p) => p.id === id);
export const pname = (id) => (projectOf(id) || {}).name || id;

// ---------- Projects inside projects, one level deep ----------
// A project can name a parent in the data. Fieldwork holds two child projects.
// A parent can't have a parent of its own. Anything deeper, or pointing at a project that
// doesn't exist, is flagged and shown at the top level instead.
export function normalizeParents(list = projects) {
  const flagged = [];
  for (const p of list) {
    if (!p.parent) continue;
    const up = list.find((x) => x.id === p.parent);
    let why = '';
    if (!up || up === p) why = `names a parent project that doesn’t exist (${p.parent})`;
    else if (up.parent) why = `sits two levels deep, under ${up.name}, and projects nest one level only`;
    if (why) { console.warn(`Canon: ${p.name} ${why}. It is shown at the top level.`); delete p.parent; flagged.push(p.id); }
  }
  return flagged;
}
normalizeParents();
export const parentOf = (id) => { const p = projectOf(id); return p && p.parent ? projectOf(p.parent) || null : null; };
export const childrenOf = (id) => projects.filter((p) => p.parent === id && !p.archived);
export const topProjects = () => projects.filter((p) => !p.parent && !p.archived);
// "Fieldwork / Web app" for a child project, the plain name otherwise.
export const pathName = (id) => { const up = parentOf(id); return up ? `${up.name} / ${pname(id)}` : pname(id); };
// Every live project in reading order: each parent followed by its children.
export const projectTree = () => topProjects().flatMap((p) => [{ p, depth: 0 }, ...childrenOf(p.id).map((c) => ({ p: c, depth: 1 }))]);

// Prototypes that went through real rounds keep one capture per version.
const C = (n) => `caps/${n}.jpg`;
const HISTORY = {
  checkout: [
    { cap: C('checkout-a'), date: '2 October', who: 'Maya', from: 'localhost:5173', change: 'Form on the left, order summary on the right.' },
    { cap: C('checkout-b'), date: '19 October', who: 'Sam', from: 'v0', change: 'Tried the summary first, form second.' },
    { cap: C('checkout-c'), date: '12 November', who: 'Priya', from: 'localhost:5173', change: 'Back to the form first, with a violet accent and a total on the button.' },
  ],
  search: [
    { cap: C('search-v1'), date: '20 October', who: 'Sam', from: 'lovable.app', change: 'Plain list of results under the filters.' },
    { cap: C('search-v2'), date: '24 November', who: 'Maya', from: 'localhost:5173', change: 'Added a result count under the filters.' },
  ],
};
const DATES = ['2 October', '19 October', '1 November', '12 November', '20 November', '24 November'];

export function versionsOf(p) {
  if (!p._versions) {
    p._versions = HISTORY[p.id] ? HISTORY[p.id].map((v, i) => ({ n: i + 1, ...v })) : Array.from({ length: p.versions }, (_, i) => ({
      n: i + 1, cap: p.cap, date: DATES[Math.max(0, 6 - p.versions + i - (p.age || 0))], who: ['Maya', 'Sam', 'Priya'][i % 3], from: p.source,
      change: i === p.versions - 1 ? 'The latest round.' : 'An earlier round.',
    }));
  }
  return p._versions;
}

// There is no server in the test copy, so every screen shows its capture.
// A capture comes in three sizes: the plain name for desktop, then -tablet and -phone.
export const livePath = () => null;
export const capFor = (cap, device) => (cap && device && device !== 'desktop' ? cap.replace(/\.jpg$/, `-${device}.jpg`) : cap);
export const realScreens = (p) => (p.screens || []).filter((s) => !s.kind);
export const screenOf = (p, id) => (p.screens || []).find((s) => s.id === id);

// Notes: each one sits on a screen, at a spot, on a version.
const SPOTS = [[22, 30], [64, 24], [40, 62], [76, 58], [18, 74], [56, 44], [86, 30], [30, 46]];
export function nextSpot(p, screen, version) {
  const used = (p.notes || []).filter((n) => n.screen === screen && n.version === version);
  for (const [x, y] of SPOTS) if (!used.some((n) => Math.abs(n.x - x) < 6 && Math.abs(n.y - y) < 6)) return { x, y };
  return { x: 50, y: 50 };
}
let noteSeq = 0;
for (const p of protos) {
  const newest = versionsOf(p).length;
  (p.notes || []).forEach((n) => {
    n.id = 'n' + (++noteSeq);
    n.version = newest;
    if (n.at) { n.x = n.at[0]; n.y = n.at[1]; delete n.at; } else Object.assign(n, nextSpot(p, n.screen, n.version));
  });
}
export const newNoteId = () => 'n' + (++noteSeq);

// The archive survives a reload: archived ids are kept in this browser.
const KEY = 'canon-sample-archived';
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
  (saved.projects || []).forEach((id) => { const x = projectOf(id); if (x) x.archived = true; });
  (saved.protos || []).forEach((id) => { const x = protoOf(id); if (x) x.archived = true; });
  Object.entries(saved.with || {}).forEach(([id, up]) => { const x = projectOf(id); if (x) x.archivedWith = up; });
} catch (e) { /* storage blocked: the archive lives for this visit only */ }
export function saveArchive() {
  try { localStorage.setItem(KEY, JSON.stringify({ projects: projects.filter((p) => p.archived).map((p) => p.id), protos: protos.filter((p) => p.archived).map((p) => p.id),
    with: Object.fromEntries(projects.filter((p) => p.archived && p.archivedWith).map((p) => [p.id, p.archivedWith])) })); } catch (e) { /* see above */ }
}
export const liveProjects = () => projects.filter((p) => !p.archived);
export const protosIn = (id) => protos.filter((p) => p.project === id && !p.archived);
// A parent's prototypes and its children's.
export const protosUnder = (id) => [...protosIn(id), ...childrenOf(id).flatMap((c) => protosIn(c.id))];

// The index knows each project by its full path, so answers and matches read "Fieldwork / Web app".
const pathed = () => projects.map((p) => ({ ...p, name: pathName(p.id) }));
let index = createIndex(protos.filter((p) => !p.archived), pathed());
export const getIndex = () => index;
export const reindex = () => { index = createIndex(protos.filter((p) => !p.archived && !(projectOf(p.project) || {}).archived), pathed()); };
reindex();
