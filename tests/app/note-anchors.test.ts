// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { anchorAt, elementAtPage, labelFor, pageRect, placeAnchor, readableDoc, selectorFor } from '../../src/app/lib/anchor';

const page = (body: string) => {
  const doc = document.implementation.createHTMLDocument('page');
  doc.body.innerHTML = body;
  return doc;
};
const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;

describe('the selector a note keeps', () => {
  it('uses the id when the element has a unique one', () => {
    const doc = page('<main><button id="signup" class="btn">Sign up</button></main>');
    expect(selectorFor(doc.getElementById('signup')!)).toBe('#signup');
  });

  it('uses a class when only that element has it', () => {
    const doc = page('<section class="pricing"><h2 class="title">Plans</h2></section>');
    expect(selectorFor(doc.querySelector('.title')!)).toBe('.title');
  });

  it('builds the shortest class path that finds only that element', () => {
    const doc = page('<div class="a"><p class="card">1</p></div><div class="b"><p class="card">2</p><p class="card">3</p></div>');
    const el = doc.querySelectorAll('.card')[2];
    const s = selectorFor(el)!;
    expect(doc.querySelectorAll(s)).toHaveLength(1);
    expect(doc.querySelector(s)).toBe(el);
  });

  it('starts from the nearest ancestor with an id', () => {
    const doc = page('<div id="hero"><span>a</span><span>b</span></div><div><span>a</span><span>b</span></div>');
    const el = doc.querySelectorAll('#hero span')[1];
    const s = selectorFor(el)!;
    expect(s).toBe('#hero span:nth-of-type(2)');
    expect(doc.querySelector(s)).toBe(el);
  });

  it('skips an id used twice on the page', () => {
    const doc = page('<p id="x" class="one">1</p><p id="x" class="two">2</p>');
    const el = doc.querySelector('.two')!;
    expect(selectorFor(el)).not.toBe('#x');
    expect(doc.querySelector(selectorFor(el)!)).toBe(el);
  });

  it('escapes ids that are not plain words', () => {
    const doc = page('<p id="1:step">1</p>');
    const el = doc.querySelector('p')!;
    expect(doc.querySelector(selectorFor(el)!)).toBe(el);
  });
});

describe('placing a note on an element', () => {
  afterEach(() => vi.restoreAllMocks());

  it('records the element under the click and where in it', () => {
    const doc = page('<button id="go">Go</button>');
    const btn = doc.getElementById('go')!;
    doc.elementFromPoint = () => btn;
    btn.getBoundingClientRect = () => rect(100, 50, 200, 40);
    expect(anchorAt(doc, 150, 60)).toEqual({ selector: '#go', label: 'Go', ox: 0.25, oy: 0.25 });
  });

  it('keeps only the page position when the click lands on the page itself', () => {
    const doc = page('<p>hi</p>');
    doc.elementFromPoint = () => doc.body;
    expect(anchorAt(doc, 10, 10)).toBeNull();
  });

  it('follows the element when it moves', () => {
    const doc = page('<button id="go">Go</button>');
    const btn = doc.getElementById('go')!;
    btn.getBoundingClientRect = () => rect(400, 300, 100, 20);
    expect(placeAnchor(doc, { selector: '#go', ox: 0.5, oy: 0.5 })).toEqual({ x: 450, y: 310 });
  });

  it('reports a missing element so the note falls back to where it was left', () => {
    const doc = page('<p>gone</p>');
    expect(placeAnchor(doc, { selector: '#go', ox: 0, oy: 0 })).toBeNull();
    expect(placeAnchor(doc, { selector: '###', ox: 0, oy: 0 })).toBeNull();
  });

  it('cannot read a page from another site', () => {
    const frame = { get contentDocument(): Document { throw new DOMException('Blocked', 'SecurityError'); } } as unknown as HTMLIFrameElement;
    expect(readableDoc(frame)).toBeNull();
    expect(readableDoc(null)).toBeNull();
  });
});

describe('naming an element in words', () => {
  const one = (html: string) => page(html).body.firstElementChild!;
  it('prefers aria-label, then visible text, then alt, then a role word', () => {
    expect(labelFor(one('<button aria-label="Close menu">x</button>'))).toBe('Close menu');
    expect(labelFor(one('<button>  Sign\n up </button>'))).toBe('Sign up');
    expect(labelFor(one('<img alt="Team photo">'))).toBe('Team photo');
    expect(labelFor(one('<img>'))).toBe('Image');
    expect(labelFor(one('<a href="#"></a>'))).toBe('Link');
    expect(labelFor(one('<button></button>'))).toBe('Button');
    expect(labelFor(one('<h2></h2>'))).toBe('Heading');
    expect(labelFor(one('<input>'))).toBe('Field');
    expect(labelFor(one('<div></div>'))).toBe('Element');
  });

  it('cuts long text to 40 characters with an ellipsis', () => {
    const label = labelFor(one(`<p>${'word '.repeat(30)}</p>`));
    expect(label).toHaveLength(41);
    expect(label.endsWith('\u2026')).toBe(true);
  });

  it('is stored on the anchor', () => {
    const doc = page('<button id="go">Sign up</button>');
    const el = doc.getElementById('go')!;
    el.getBoundingClientRect = () => rect(0, 0, 100, 40);
    doc.elementFromPoint = () => el;
    expect(anchorAt(doc, 10, 10)?.label).toBe('Sign up');
  });
});

describe('the outline and the click agree', () => {
  it('pick the same element and draw it in page pixels when the document is scrolled', () => {
    const doc = page('<button id="a">A</button><button id="b">B</button>');
    const [a, b] = [doc.getElementById('a')!, doc.getElementById('b')!];
    Object.defineProperty(doc, 'defaultView', { value: { scrollX: 0, scrollY: 300 } });
    a.getBoundingClientRect = () => rect(10, -250, 100, 40);
    b.getBoundingClientRect = () => rect(10, 20, 100, 40);
    // Page point (20, 330) is viewport point (20, 30): the second button.
    doc.elementFromPoint = (x, y) => (x === 20 && y === 30 ? b : a);
    expect(elementAtPage(doc, 20, 330)).toBe(b);
    expect(anchorAt(doc, 20, 330)?.selector).toBe('#b');
    expect(pageRect(doc, b)).toEqual({ left: 10, top: 320, width: 100, height: 40 });
  });
});
