// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { usePageScroll } from '../../src/app/comments';

// A frame starts on its own blank page, which Canon can read. When a linked prototype from another
// site loads into it, that same window turns cross-origin, and touching its listeners throws.
function goCrossOrigin(frame: HTMLIFrameElement) {
  const win = frame.contentWindow!;
  const refuse = () => { throw new DOMException('Blocked a frame from accessing a cross-origin frame.', 'SecurityError'); };
  Object.defineProperty(win, 'removeEventListener', { get: refuse, configurable: true });
  Object.defineProperty(win, 'addEventListener', { get: refuse, configurable: true });
  Object.defineProperty(frame, 'contentDocument', { get: () => null, configurable: true });
}

function Probe() {
  usePageScroll(() => document.getElementById('box'), []);
  return null;
}

function setup() {
  const box = document.createElement('div');
  box.id = 'box';
  const frame = document.createElement('iframe');
  box.appendChild(frame);
  document.body.appendChild(box);
  const root = document.createElement('div');
  document.body.appendChild(root);
  act(() => { render(h(Probe, {}), root); });
  return { box, frame, root };
}

describe('page scroll on a frame that turns cross-origin', () => {
  it('leaving the prototype does not throw, so Back can draw the next view', () => {
    const { box, frame, root } = setup();
    goCrossOrigin(frame);
    expect(() => act(() => { render(null, root); })).not.toThrow();
    box.remove(); root.remove();
  });
});
