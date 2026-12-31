// @vitest-environment jsdom
/**
 * The review page's bridge (relay/public/review/bridge.js) finds elements by
 * the same rules as Canon's notes, so a reviewer's comment lands on the same
 * element when it comes back to Canon as a note.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { anchorAt, labelFor, placeAnchor, selectorFor } from '../../src/app/lib/anchor';
import { SAMPLES, SAMPLE_SITE } from '../../src/app/samples';

const src = readFileSync(join(process.cwd(), 'relay/public/review/bridge.js'), 'utf8');
type Bridge = { selectorFor(el: Element): string | null; labelFor(el: Element): string; anchorAt(x: number, y: number): unknown; placeAnchor(a: unknown): unknown };
const canonBridge = new Function(`${src}\nreturn canonBridge;`)() as (win: Window) => Bridge;

const bodyOf = (html: string) => new DOMParser().parseFromString(html, 'text/html').body.innerHTML;
const deep = (n: number): string => (n ? `<div><section>${deep(n - 1)}</section><section>${deep(n - 1)}</section></div>` : '<span class="x">a</span><span class="x">b</span>');
const pages = [...SAMPLES.map((s) => [s.name, s.html]), ...Object.entries(SAMPLE_SITE.files), ['a deep page', deep(3)], ['ids and odd classes', '<div id="hero"><b class="a:b">x</b><b class="1z ok">y</b></div><div id="hero"><i>z</i></div>']];

afterEach(() => { document.body.innerHTML = ''; });

describe('the review bridge and Canon’s notes agree', () => {
  // Mutation: change a step of the selector rule in either file.
  it.each(pages)('on every element of %s', (_name, html) => {
    document.body.innerHTML = bodyOf(html);
    const bridge = canonBridge(window);
    const all = [...document.body.querySelectorAll('*')];
    expect(all.length).toBeGreaterThan(3);
    for (const el of all) {
      expect(bridge.selectorFor(el)).toBe(selectorFor(el));
      expect(bridge.labelFor(el)).toBe(labelFor(el));
    }
  });

  it('on where a click lands and where an anchor sits now', () => {
    document.body.innerHTML = '<main><p>Intro</p><button class="cta">Start now</button></main>';
    const btn = document.querySelector('.cta')!;
    btn.getBoundingClientRect = () => ({ left: 40, top: 100, width: 200, height: 40, right: 240, bottom: 140, x: 40, y: 100, toJSON: () => ({}) }) as DOMRect;
    document.elementFromPoint = () => btn;
    const bridge = canonBridge(window);
    const a = anchorAt(document, 90, 110);
    expect(bridge.anchorAt(90, 110)).toEqual(a);
    expect(bridge.placeAnchor(a)).toEqual(placeAnchor(document, a!));
    expect(bridge.placeAnchor({ selector: '#gone', ox: 0, oy: 0 })).toBeNull();
  });
});
