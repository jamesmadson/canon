// Finding things and reading commands typed into the bar. Plain word matching over each
// prototype's title, screens, notes and branch. Nothing is sent anywhere.
const STOP = new Set(['the', 'a', 'an', 'of', 'to', 'in', 'on', 'and', 'for', 'is', 'it', 'at', 'my', 'me', 'find', 'show', 'with']);
const words = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(Boolean);
const terms = (q) => words(q).filter((w) => !STOP.has(w));
const stem = (w) => w.replace(/(ing|es|s)$/, '');

export function createIndex(protos, projects) {
  const docs = [];
  for (const p of protos) {
    docs.push({ proto: p, kind: 'details', screen: '', why: 'in the details', text: `${p.title} ${p.branch} ${p.source || ''}` });
    for (const s of p.screens || []) if (!s.kind) docs.push({ proto: p, kind: 'screen', screen: s.id, why: `on ${s.title}`, text: `${s.title} ${s.text || ''}` });
    for (const n of p.notes || []) docs.push({ proto: p, kind: 'note', screen: n.screen, why: `in a note from ${n.name}`, text: n.text });
  }
  return { docs, projects };
}

// The six best matches by default; the palette asks for all of them.
export function search(index, q, limit = 6) {
  const ts = terms(q); if (!ts.length) return [];
  const best = new Map();
  for (const d of index.docs) {
    const ws = words(d.text).map(stem);
    const hit = ts.filter((t) => ws.includes(stem(t)) || ws.some((w) => w.startsWith(stem(t)) && stem(t).length > 2));
    if (!hit.length) continue;
    const score = hit.length * 10 + (d.kind === 'details' ? 4 : d.kind === 'screen' ? 2 : 1) + (hit.length === ts.length ? 20 : 0);
    const old = best.get(d.proto.id);
    if (!old || score > old.score) best.set(d.proto.id, { ...d, score, terms: ts });
  }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, limit).map((h) => ({ proto: h.proto, screen: h.screen, kind: h.kind, why: h.why, passage: h.text, terms: h.terms }));
}

export function answer(index, q, hits) {
  if (!hits.length) return `Nothing matches “${q}”. Try a word from a screen or a note.`;
  const top = hits[0], proj = index.projects.find((p) => p.id === top.proto.project);
  const where = proj ? ` in ${proj.name}` : '';
  return hits.length === 1 ? `${top.proto.title}${where} is the one match.` : `${hits.length} matches. The closest is ${top.proto.title}${where}.`;
}

export function matchedWords(passage, ts) {
  const set = ts.map(stem);
  return String(passage).split(/\s+/).filter(Boolean).slice(0, 18).map((w) => {
    const bare = stem(w.toLowerCase().replace(/[^a-z0-9-]/g, ''));
    return { w, hit: !!bare && set.some((t) => bare === t || (t.length > 2 && bare.startsWith(t))) };
  });
}

const URLISH = /^(https?:\/\/\S+|[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?|\S+\.zip)$/i;
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Returns { type: 'add' | 'project' | 'move' | 'find', ... }
export function parseCommand(text, projects, protos) {
  const t = text.trim();
  let m = t.match(/^(?:new|start)\s+project\s+(.+)$/i);
  if (m) return { type: 'project', name: m[1].trim() };
  m = t.match(/^move\s+(.+?)\s+to\s+(.+)$/i);
  if (m) {
    const proto = protos.find((p) => norm(p.title) === norm(m[1])), project = projects.find((p) => norm(p.name) === norm(m[2]));
    if (proto && project) return { type: 'move', proto: proto.id, project: project.id };
  }
  m = t.match(/^add\s+(\S+)(?:\s+to\s+(.+))?$/i);
  const raw = m ? m[1] : t;
  if (URLISH.test(raw)) {
    const named = m && m[2] ? projects.find((p) => norm(p.name) === norm(m[2])) : null;
    return { type: 'add', url: raw, project: named ? named.id : null };
  }
  return { type: 'find', query: t };
}
