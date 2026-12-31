/*
 * Runs inside each page of a shared prototype. The page sits on an opaque
 * origin, so the review page around it can't read it; this tells the review
 * page where the page is scrolled, which page it is, which element a click
 * lands on, and where the elements that comments are anchored to are now.
 * It sends only those positions and selectors, and changes nothing.
 *
 * The selector and label rules are the ones Canon's notes use
 * (src/app/lib/anchor.ts in Canon); a test in Canon keeps them equal.
 */
function canonBridge(win) {
  var doc = win.document;

  function escape(s) {
    return win.CSS && win.CSS.escape ? win.CSS.escape(s) : s.replace(/[^\w-]/g, function (c) { return '\\' + c; });
  }
  function matchesOnly(selector, el) {
    try {
      var found = doc.querySelectorAll(selector);
      return found.length === 1 && found[0] === el;
    } catch (e) {
      return false;
    }
  }
  function step(el, withIndex) {
    var classes = Array.prototype.slice.call(el.classList)
      .filter(function (c) { return /^[A-Za-z_-][\w-]*$/.test(c); }).slice(0, 3)
      .map(function (c) { return '.' + escape(c); }).join('');
    var tag = el.tagName.toLowerCase();
    if (withIndex && el.parentElement) {
      var same = Array.prototype.filter.call(el.parentElement.children, function (c) { return c.tagName === el.tagName; });
      if (same.length > 1) return tag + classes + ':nth-of-type(' + (same.indexOf(el) + 1) + ')';
    }
    return classes || tag;
  }
  function selectorFor(el) {
    if (el.id && matchesOnly('#' + escape(el.id), el)) return '#' + escape(el.id);
    var path = [];
    var at = el;
    for (var depth = 0; at && at !== doc.documentElement && at !== doc.body && depth < 6; depth++) {
      if (depth > 0 && at.id && matchesOnly('#' + escape(at.id), at)) {
        var withId = ['#' + escape(at.id)].concat(path).join(' ');
        if (matchesOnly(withId, el)) return withId;
      }
      for (var i = 0; i < 2; i++) {
        var candidate = [step(at, i === 1)].concat(path).join(' ');
        if (matchesOnly(candidate, el)) return candidate;
      }
      path.unshift(step(at, true));
      at = at.parentElement;
    }
    var full = path.join(' ');
    return full && matchesOnly(full, el) ? full : null;
  }

  var ROLE_WORDS = { button: 'Button', a: 'Link', img: 'Image', h1: 'Heading', h2: 'Heading', h3: 'Heading', h4: 'Heading', h5: 'Heading', h6: 'Heading', input: 'Field', textarea: 'Field', select: 'Field' };
  var ARIA_ROLES = { button: 'Button', link: 'Link', img: 'Image', heading: 'Heading', textbox: 'Field', combobox: 'Field' };
  function labelFor(el) {
    var aria = (el.getAttribute('aria-label') || '').trim();
    if (aria) return aria;
    var text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (text) return text.length > 40 ? text.slice(0, 40) + '\u2026' : text;
    var alt = (el.getAttribute('alt') || '').trim();
    if (alt) return alt;
    return ROLE_WORDS[el.tagName.toLowerCase()] || ARIA_ROLES[el.getAttribute('role') || ''] || 'Element';
  }

  function scroll() { return { x: win.scrollX || 0, y: win.scrollY || 0 }; }
  function clamp(v) { return Math.min(1, Math.max(0, isFinite(v) ? v : 0)); }

  /** The anchor for a click at x, y in the page's own pixels, or null when only the page is there. */
  function anchorAt(x, y) {
    var s = scroll();
    var el = doc.elementFromPoint ? doc.elementFromPoint(x - s.x, y - s.y) : null;
    if (!el || el === doc.documentElement || el === doc.body) return null;
    var selector = selectorFor(el);
    if (!selector) return null;
    var r = el.getBoundingClientRect();
    return { selector: selector, label: labelFor(el), ox: clamp((x - s.x - r.left) / r.width), oy: clamp((y - s.y - r.top) / r.height) };
  }

  /** Where an anchor sits now, in the page's own pixels, or null when its element is gone. */
  function placeAnchor(a) {
    var el = null;
    try { el = doc.querySelector(a.selector); } catch (e) { return null; }
    if (!el) return null;
    var r = el.getBoundingClientRect();
    var s = scroll();
    return { x: r.left + s.x + a.ox * r.width, y: r.top + s.y + a.oy * r.height };
  }

  function state() {
    var root = doc.documentElement;
    var s = scroll();
    return {
      type: 'state', path: win.location.pathname, sx: s.x, sy: s.y,
      w: root.clientWidth || win.innerWidth, h: Math.max(root.scrollHeight, doc.body ? doc.body.scrollHeight : 0, win.innerHeight),
    };
  }

  function listen() {
    var script = doc.currentScript;
    var parentOrigin = script && script.src ? new URL(script.src).origin : '*';
    function send(msg) { msg.canon = 'review'; win.parent.postMessage(msg, parentOrigin); }
    var queued = false;
    function report() {
      if (queued) return;
      queued = true;
      win.requestAnimationFrame(function () { queued = false; send(state()); });
    }
    win.addEventListener('scroll', report, { passive: true });
    win.addEventListener('resize', report);
    win.addEventListener('load', report);
    if (win.ResizeObserver && doc.body) new win.ResizeObserver(report).observe(doc.body);
    win.addEventListener('message', function (e) {
      if (e.source !== win.parent || (parentOrigin !== '*' && e.origin !== parentOrigin)) return;
      var m = e.data;
      if (!m || m.canon !== 'review') return;
      if (m.type === 'anchor') send({ type: 'anchor', req: m.req, anchor: anchorAt(Number(m.x), Number(m.y)) });
      else if (m.type === 'place') {
        var spots = {};
        (m.items || []).forEach(function (it) { spots[it.id] = it.anchor ? placeAnchor(it.anchor) : null; });
        send({ type: 'spots', req: m.req, spots: spots });
      } else if (m.type === 'hello') send(state());
    });
    send(state());
  }

  return { selectorFor: selectorFor, labelFor: labelFor, anchorAt: anchorAt, placeAnchor: placeAnchor, state: state, listen: listen };
}

if (typeof window !== 'undefined' && window.parent && window.parent !== window) canonBridge(window).listen();
