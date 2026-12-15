// The sample-data app at /try/: fixes from the interface audit. The page is plain modules with no build,
// so these read its source; the behaviour is checked in a browser as well (see the pull request).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { manyProtos, protos } from '../../public/try/spatial-data.js';

const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, 'public/try', p), 'utf8');
const html = read('index.html'), main = read('app4-main.js'), proto = read('app4-proto.js'), palette = read('app4-palette.js'), ui = read('app4-ui.js'), store = read('app4-store.js');

describe('the stress test behind ?many', () => {
  // Mutation: return fewer items, reuse ids, or point at a capture that does not exist.
  it('makes that many prototypes in Web app, each with its own id and a real capture', () => {
    const list = manyProtos(35);
    expect(list).toHaveLength(35);
    expect(new Set(list.map((p: { id: string }) => p.id)).size).toBe(35);
    expect(new Set(list.map((p: { title: string }) => p.title)).size).toBe(35);
    for (const p of list) {
      expect(p.project).toBe('fw-web');
      expect(existsSync(join(root, 'public/try', p.cap))).toBe(true);
    }
  });
  // Mutation: drop the clamp, or let a bad value through as NaN.
  it('keeps to 0 to 200 and ignores junk', () => {
    expect(manyProtos(5000)).toHaveLength(200);
    expect(manyProtos('nope')).toHaveLength(0);
    expect(manyProtos(-3)).toHaveLength(0);
  });
  // Mutation: seed the extra prototypes without the flag.
  it('leaves the default sample as it is', () => {
    expect(protos).toHaveLength(7);
    expect(store).toMatch(/get\('many'\); if \(many\) protos\.push\(\.\.\.manyProtos\(many\)\)/);
  });
});

describe('the find bar and the zoom group', () => {
  // Mutation: go back to the fixed 420px reserve, which let the bar run under Zoom out.
  it('reserves the zoom group on both sides, and sits to its left when narrow', () => {
    expect(html).toContain('width: min(640px, calc(100vw - 2 * (max(var(--edge-l), var(--edge-r)) + var(--zoom-room))))');
    expect(html).toMatch(/@media \(min-width: 700px\) and \(max-width: 939px\) \{ \.ask \{ left: var\(--edge-l\); right: calc\(var\(--edge-r\) \+ var\(--zoom-room\)\)/);
    expect(html).not.toContain('calc(100vw - 420px)');
  });
});

describe('safe-area insets', () => {
  // Mutation: put the mark, Settings or the zoom group back on the plain edge.
  it('keeps the side chrome clear of a side inset', () => {
    expect(html).toContain('--edge-l: max(var(--edge), env(safe-area-inset-left)); --edge-r: max(var(--edge), env(safe-area-inset-right));');
    expect(html).toContain('.mark { position: fixed; z-index: 40; left: var(--edge-l);');
    expect(html).toContain('.settings { position: fixed; z-index: 40; right: var(--edge-r);');
    expect(html).toContain('.zoom { right: var(--edge-r);');
  });
});

describe('the trail and the title', () => {
  // Mutation: drop a fold step, or stop measuring before drawing.
  it('folds the middle levels, then the parent, then all, before the title is cut', () => {
    expect(main).toContain('const folds = [[], parts.slice(1, -1), parts.slice(1), parts]');
    expect(main).toContain('if (!titleCut()) break;');
  });
  // Mutation: take white-space off the heading, so a long title wraps out of sight with no ellipsis.
  it('keeps the heading on one line', () => {
    expect(html).toMatch(/\.crumbs h1 \{[^}]*white-space: nowrap; overflow: hidden; text-overflow: ellipsis;/);
  });
  // Mutation: stop offering the whole title when it is cut.
  it('shows a cut title whole in its options menu and its tooltip', () => {
    expect(main).toContain("if (titleCut()) h.title = title; else h.removeAttribute('title');");
    expect(main.match(/\.\.\.\(onItem \? \[\] : fullTitle\(\)\)/g)).toHaveLength(2);
  });
  // Mutation: cut the branch to an ellipsis again.
  it('shows the branch whole or not at all, and always in the version menu', () => {
    expect(html).toContain('.wbar .branch.cut { visibility: hidden; }');
    expect(proto).toContain("{ note: `Branch <code>${esc(S.p.branch)}</code>` }");
  });
});

describe('a big project', () => {
  // Mutation: raise or drop the threshold, or forget a chosen view.
  it('opens as a list past 12 items unless the person chose the canvas', () => {
    expect(main).toContain('const LIST_AT = 12');
    expect(main).toContain("listNow = (viewOf.get(current) || (itemCount(current) > LIST_AT ? 'list' : 'canvas')) === 'list'");
  });
  // Mutation: let Fit zoom out past half size.
  it('never fits below half size', () => {
    expect(main).toContain('const FIT_MIN = 0.5;');
    expect(main).toContain('z = Math.max(FIT_MIN, all)');
  });
  // Mutation: cap the palette's groups again.
  it('lists every match in the palette', () => {
    expect(palette).not.toMatch(/\.slice\(0, [56]\)\]/);
    expect(palette).toContain("['Prototypes', found]");
    expect(palette).toContain("k === 'PageDown'");
  });
  // Mutation: let a long menu run off the window.
  it('caps a long menu and scrolls it', () => {
    expect(html).toMatch(/\.menu \{ position: fixed;[^}]*max-height: calc\(100svh - 24px\); overflow: auto;/);
    expect(ui).toContain("menuEl.style.maxHeight = below + 'px'");
  });
  // Mutation: remove the skip link, or let it change the address.
  it('lets a keyboard skip to the find bar', () => {
    expect(html).toMatch(/<a class="skip" href="#ask" id="skip">Skip to the find bar<\/a>\s*<header/);
    expect(main).toContain("$('#skip').addEventListener('click', (e) => { e.preventDefault(); askInput.focus(); });");
  });
});

describe('medium findings', () => {
  // Mutation: keep the notes column fixed open at tablet widths.
  it('puts the notes away below 1100px until the person opens them', () => {
    expect(proto).toContain('const notesOpen = () => (notesChoice ?? innerWidth >= 1100);');
    expect(html).toContain('#pLive.nonotes .notes { display: none; }');
  });
  // Mutation: size the device buttons in fixed 32 by 28 pixels again.
  it('sizes the device buttons from the control height', () => {
    expect(html).toContain('.dseg button { position: relative; z-index: 1; width: var(--control); height: calc(var(--control) - 4px);');
    expect(proto).not.toContain('i * 32');
  });
  // Mutation: bring back the 1.5px outline on New project.
  it('fills the New project tile instead of outlining it', () => {
    expect(html).not.toContain('inset 0 0 0 1.5px var(--input)');
    expect(html).toContain('border-radius: 14px; background: var(--tile);');
  });
  // Mutation: show the error without tying it to the field.
  it('ties the empty-note error to its field', () => {
    expect(proto).toContain("noteIn.setAttribute('aria-invalid', 'true'); noteIn.setAttribute('aria-describedby', 'cErr');");
    expect(proto).toContain("noteIn.removeAttribute('aria-invalid'); noteIn.removeAttribute('aria-describedby');");
  });
});

describe('words', () => {
  // Mutation: type an em or en dash, or an exclamation mark, into the page.
  it('has no dashes or exclamation marks in what people read', () => {
    for (const src of [html, main, proto, palette, ui]) {
      expect(src).not.toMatch(/[–—]/);
    }
    const strings = [main, proto, palette].join('\n').match(/`[^`]*`|'[^']*'/g) || [];
    expect(strings.filter((s) => /[a-z]! |[a-z]!['`]$/.test(s))).toEqual([]);
  });
});
