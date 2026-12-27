#!/usr/bin/env python3
"""Run Lath's mechanical checks on a wireframe file and print the report that
references/checks.md specifies.

    check.py <file.html> [--previous <old.html>]
    check.py --help

Checks 1 to 10 run on the file. Check 11 (a revision changes only what it
names) runs when --previous is given and is reported as not applicable
otherwise. The report is "PASS: n of 11", then one "FAIL n: ..." line per
failing check with the offending values. Exit 0 when every check that ran
passes, 1 when one failed, 2 when the call could not be run.

Python standard library only. checks.md is the specification; this file is
its implementation, so change them together.
"""

import difflib
import re
import sys
from html.parser import HTMLParser

HEX_OK = {"#ffffff", "#000000", "#ff4f00"}
COLOUR_PROPS = re.compile(r"^(color|background(-color)?|border(-[a-z]+)*-color|border(-[a-z]+)?|fill|stroke|outline(-color)?)$")
NAMED = set("""aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue
blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson
cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta
darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray
darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick
floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey
honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon
lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink
lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow
lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple
mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue
mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid
palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum
powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen
seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal
thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen""".split())

SPACING_PROP = re.compile(r"^(padding|margin)(-(top|right|bottom|left))?$|^(row-|column-)?gap$|^(top|left|right|bottom)$")
HEIGHT_PROP = re.compile(r"^(min-)?height$")
FRAME_HEIGHTS = {844, 800, 1024}

FILL_OK = {".btn-primary", ".chip.on", ".tab.on .tab-mark", ".mark", ".caret", ".leader", ".pin"}
RADIUS_OK = {".btn", ".mark", ".empty-mark", ".pin", ".you", ".composer", ".attach", ".suggestion", ".phone"}

KIT_CLASSES = set("""brief brief-from brief-text mono wf screen page page-tablet body heading
small strong inline stack grid grow side side-title state note
titlebar titlebar-name split sidebar nav on
btn btn-primary btn-quiet btn-off why
field field-label field-input field-help mark chips chip
card crossed list row row-mark row-detail stat stat-label stat-value
stat-change table sheet sheet-bottom sheet-title actions empty empty-mark
pin leader""".split())
CHAT_CLASSES = set("""thread you agent agent-mark caret tool tool-head tool-item composer attach
suggestions suggestion threads thread-row thread-when error error-body ref
sources source phone phone-title phone-body tabbar tab tab-mark""".split())

VOID = {"br", "hr", "img", "input", "meta", "link", "area", "base", "col", "embed", "source", "track", "wbr"}
FRAMES = {"page", "page-tablet", "phone"}


class Node:
    def __init__(self, tag, attrs, parent):
        self.tag = tag
        self.attrs = dict(attrs)
        self.classes = (self.attrs.get("class") or "").split()
        self.parent = parent
        self.children = []
        self.chunks = []  # text directly inside this element

    def walk(self):
        yield self
        for c in self.children:
            yield from c.walk()

    def text(self):
        return "".join(n_chunk for n in self.walk() for n_chunk in n.chunks).strip()

    def label(self):
        return self.tag + ("." + self.classes[0] if self.classes else "")


class Page(HTMLParser):
    """The document as a tree, plus the pieces the checks read separately."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("#root", [], None)
        self.cur = self.root
        self.style = []       # text of every <style>
        self.start_tags = []  # raw text of every start tag
        self.texts = []       # (text, node) for every text node outside <style>
        self.in_style = False

    def handle_starttag(self, tag, attrs):
        self.start_tags.append(self.get_starttag_text())
        node = Node(tag, attrs, self.cur)
        self.cur.children.append(node)
        if tag not in VOID:
            self.cur = node
        if tag == "style":
            self.in_style = True

    def handle_startendtag(self, tag, attrs):
        self.start_tags.append(self.get_starttag_text())
        self.cur.children.append(Node(tag, attrs, self.cur))

    def handle_endtag(self, tag):
        if tag == "style":
            self.in_style = False
        n = self.cur
        while n is not None and n.tag != tag:
            n = n.parent
        if n is not None and n.parent is not None:
            self.cur = n.parent

    def handle_data(self, data):
        if self.in_style:
            self.style.append(data)
            return
        if self.cur.tag in ("script",):
            return
        self.cur.chunks.append(data)
        if data.strip():
            self.texts.append((data.strip(), self.cur))


def declarations(body):
    for part in body.split(";"):
        if ":" in part:
            k, v = part.split(":", 1)
            k, v = k.strip().lower(), v.strip()
            if k:
                yield k, v


def css_rules(css):
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    for m in re.finditer(r"([^{}]+)\{([^{}]*)\}", css):
        sel = " ".join(m.group(1).split())
        yield sel, list(declarations(m.group(2)))


def px_numbers(value):
    return [float(x) for x in re.findall(r"(-?\d*\.?\d+)px", value)]


def short(items, limit=8):
    seen = []
    for i in items:
        if i not in seen:
            seen.append(i)
    if len(seen) > limit:
        return ", ".join(seen[:limit]) + ", and %d more" % (len(seen) - limit)
    return ", ".join(seen)


def declared(page):
    """Every (selector, property, value): the stylesheet's rules, then each
    inline style attribute under the element's own name."""
    out = []
    for sel, decls in css_rules("\n".join(page.style)):
        for k, v in decls:
            out.append((sel, k, v))
    for n in page.root.walk():
        if "style" in n.attrs:
            for k, v in declarations(n.attrs["style"]):
                out.append((n.label() + "[style]", k, v))
    return out


def check_colours(page, decls, raw_css):
    bad = []
    scan = raw_css + "\n" + "\n".join(v for n in page.root.walk() for v in n.attrs.values() if v)
    for m in re.finditer(r"(?<![&\w])#([0-9a-fA-F]{3,8})\b", scan):
        h = "#" + m.group(1)
        if h.lower() not in HEX_OK or (len(m.group(1)) == 3):
            bad.append(h)
    for m in re.finditer(r"\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(", scan):
        bad.append(m.group(1) + "()")
    for sel, k, v in decls:
        if COLOUR_PROPS.match(k):
            for w in re.findall(r"[a-z]+", re.sub(r"var\([^)]*\)", "", v.lower())):
                if w in NAMED and w != "black" and w != "white":
                    bad.append("%s on %s" % (w, sel))
                elif w in ("black", "white"):
                    bad.append("%s on %s" % (w, sel))
    out = []
    if bad:
        out.append(short(bad))
    # The pin colour belongs to --pin, and --pin belongs to .pin and .leader.
    for m in re.finditer(r"#ff4f00", raw_css, flags=re.I):
        line = raw_css[: m.start()].split("\n")[-1]
        if not line.strip().startswith("--pin"):
            out.append("#FF4F00 written outside --pin")
            break
    users = [sel for sel, k, v in decls if "var(--pin)" in v and k != "--pin"]
    stray = [s for s in users if not set(re.split(r"\s*,\s*", s)) <= {".pin", ".leader"}]
    if stray:
        out.append("--pin used by " + short(stray))
    for frame in frames(page):
        side = side_of(frame)
        pins = [p.text() for p in frame.walk() if "pin" in p.classes]
        notes = [p.text() for p in side.walk() if "pin" in p.classes] if side else []
        missing = [p for p in pins if p not in notes]
        if missing:
            out.append("pin %s has no note beside it" % short(missing))
    return "; ".join(out)


def check_raster(decls):
    bad = []
    for sel, k, v in decls:
        if k.startswith("--"):
            continue
        if HEIGHT_PROP.match(k):
            for n in px_numbers(v):
                if n == 1.5 or n in FRAME_HEIGHTS:
                    continue
                if n % 8:
                    bad.append("%s %s %s" % (sel, k, v))
        elif SPACING_PROP.match(k):
            for n in px_numbers(v):
                if n != 1.5 and abs(n) % 4:
                    bad.append("%s %s %s" % (sel, k, v))
    return short(bad)


def check_stroke(decls, css_text):
    bad = []
    for sel, k, v in decls:
        if k in ("outline", "box-shadow", "text-shadow") or k.startswith("outline-"):
            bad.append("%s has %s" % (sel, k))
        elif k.startswith("border") and not k.startswith("border-radius") and k not in ("border-collapse", "border-spacing"):
            if k.startswith("--"):
                continue
            for n in px_numbers(v):
                if n not in (1.5, 0):
                    bad.append("%s has %s:%s" % (sel, k, v))
                    break
            else:
                style = re.search(r"\b(dashed|dotted|double|groove|ridge|inset|outset)\b", v)
                if style and not (style.group(1) == "dashed" and sel == ".btn-off"):
                    bad.append("%s has %s:%s" % (sel, k, v))
    for sel, k, v in decls:
        if k == "--dash" or k == "--line":
            n = px_numbers(v)
            if n and n != [1.5]:
                bad.append(":root has %s:%s" % (k, v))
    return short(bad)


def frames(page):
    return [n for n in page.root.walk() if FRAMES & set(n.classes)]


def side_of(frame):
    for sib in frame.parent.children:
        if "side" in sib.classes:
            return sib
    return None


def check_primary(page, decls):
    bad = []
    for i, f in enumerate(frames(page), 1):
        n = sum(1 for d in f.walk() if "btn-primary" in d.classes)
        if n > 1:
            bad.append("%s %d has %d .btn-primary" % (f.classes[0], i, n))
    for sel, k, v in decls:
        if k in ("background", "background-color") and re.search(r"var\(--(ink|pin)\)|#000|#ff4f00|\bblack\b", v, re.I):
            names = re.split(r"\s*,\s*", sel)
            if not all(s in FILL_OK or s.endswith("::before") for s in names):
                bad.append("%s is a solid fill" % sel)
    return short(bad)


def check_radius(decls):
    bad = []
    for sel, k, v in decls:
        if k.startswith("border") and k.endswith("radius") and not re.fullmatch(r"0(px)?", v):
            names = re.split(r"\s*,\s*", sel)
            if not all(s in RADIUS_OK for s in names):
                bad.append("%s border-radius %s" % (sel, v))
    return short(bad)


# Characters that show as emoji by default (Emoji_Presentation), as code
# points, plus the emoji variation selector. Typographic symbols such as
# 0x2605, 0x2713, 0x2630 and 0x2715 are not here: a wireframe may use them.
_EMOJI_RANGES = [
    (0x231A, 0x231B), (0x23E9, 0x23EC), (0x23F0, 0x23F0), (0x23F3, 0x23F3),
    (0x25FD, 0x25FE), (0x2614, 0x2615), (0x2648, 0x2653), (0x267F, 0x267F),
    (0x2693, 0x2693), (0x26A1, 0x26A1), (0x26AA, 0x26AB), (0x26BD, 0x26BE),
    (0x26C4, 0x26C5), (0x26CE, 0x26CE), (0x26D4, 0x26D4), (0x26EA, 0x26EA),
    (0x26F2, 0x26F3), (0x26F5, 0x26F5), (0x26FA, 0x26FA), (0x26FD, 0x26FD),
    (0x2705, 0x2705), (0x270A, 0x270B), (0x2728, 0x2728), (0x274C, 0x274C),
    (0x274E, 0x274E), (0x2753, 0x2755), (0x2757, 0x2757), (0x2795, 0x2797),
    (0x27B0, 0x27B0), (0x27BF, 0x27BF), (0x2B1B, 0x2B1C), (0x2B50, 0x2B50),
    (0x2B55, 0x2B55), (0xFE0F, 0xFE0F), (0x1F004, 0x1F004), (0x1F0CF, 0x1F0CF),
    (0x1F300, 0x1FAFF),
]
EMOJI = re.compile("[" + "".join(chr(a) + "-" + chr(b) for a, b in _EMOJI_RANGES) + "]")


def check_forbidden(page, decls, raw_css):
    # The markup and the stylesheet, not the copy: a Filter chip is not a filter.
    markup = raw_css + "\n" + "\n".join(page.start_tags)
    low = markup.lower()
    bad = []
    for token in ["<img", "background-image", "gradient", ":hover", ":focus", "transition",
                  "animation", "@keyframes", "filter", "opacity", "@font-face"]:
        if token in low:
            bad.append(token)
    if re.search(r"(?<![\w-])transform\s*:", low):
        bad.append("transform:")
    for sel, k, v in decls:
        if k == "font-family" and re.search(r"icon|awesome|material symbols|glyphicon", v, re.I):
            bad.append("icon font on " + sel)
    emoji = EMOJI.findall("\n".join(t for t, _ in page.texts))
    if emoji:
        bad.append("emoji " + "".join(sorted(set(emoji))))
    return short(bad)


def check_network(raw, page):
    low = raw.lower()
    bad = []
    for label, pat in [("<link", r"<link\b"), ("<script", r"<script\b"), ("@import", r"@import"),
                       ("src=", r"\bsrc\s*="), ("http://", r"http://"), ("https://", r"https://"),
                       ("//fonts.", r"//fonts\.")]:
        n = len(re.findall(pat, low))
        if n:
            bad.append("%s x%d" % (label, n))
    styles = len(re.findall(r"<style\b", low))
    if styles != 1:
        bad.append("%d <style> blocks" % styles)
    return short(bad)


def check_states(page):
    bad = []
    for i, f in enumerate(frames(page), 1):
        name = "%s %d" % (f.classes[0], i)
        side = side_of(f)
        states = [n for n in side.walk() if "state" in n.classes] if side else []
        if side is None:
            bad.append("%s has no .side beside it" % name)
        elif not states:
            bad.append("%s has no .state" % name)
        for s in states:
            b = [c for c in s.children if c.tag == "b" and c.text()]
            span = [c for c in s.children if c.tag == "span" and c.text()]
            if not b or not span:
                bad.append("%s state %r lacks a name or a clause" % (name, s.text()[:24]))
    return short(bad)


def check_classes(page, raw_css):
    allowed = set(KIT_CLASSES) | CHAT_CLASSES
    bad = []
    for n in page.root.walk():
        for c in n.classes:
            if c not in allowed:
                bad.append("." + c)
        if "style" in n.attrs:
            props = {k for k, _ in declarations(n.attrs["style"])}
            if "pin" in n.classes:
                ok = props <= {"top", "left", "right", "bottom"}
            elif "leader" in n.classes:
                ok = props <= {"top", "left", "right", "bottom", "width"}
            else:
                ok = False
            if not ok:
                bad.append("style on " + n.label())
    return short(bad)


def check_voice(page, decls, raw):
    bad = []
    # Written as code points so this file carries no dash itself.
    dashes = (chr(0x2013), chr(0x2014))
    # The decoded text catches &mdash;, &ndash; and &#8212; as well as the characters.
    decoded = "\n".join(t for t, _ in page.texts)
    n = max(sum(raw.count(d) for d in dashes), sum(decoded.count(d) for d in dashes))
    if n:
        bad.append("%d en or em dashes" % n)
    for text, node in page.texts:
        owner = node
        in_mark = False
        while owner is not None:
            if "mark" in owner.classes:
                in_mark = True
            owner = owner.parent
        if "!" in text and not in_mark:
            bad.append("'!' in %r" % text[:30])
        for pat in [r"lorem", r"ipsum", r"\bxxx\b"]:
            if re.search(pat, text, re.I):
                bad.append("%r in %r" % (pat.strip("\\b"), text[:30]))
        for word in ["Label", "Button here", "Item 1", "TBD", "Placeholder"]:
            if re.search(r"\b%s\b" % re.escape(word), text):
                bad.append("%r in %r" % (word, text[:30]))
        if re.fullmatch(r"[A-Z][A-Z ]*[A-Z]", text) and len(text.replace(" ", "")) >= 4:
            bad.append("uppercase label %r" % text)
    for sel, k, v in decls:
        if k == "text-transform" and v.lower() == "uppercase":
            bad.append("%s is text-transform:uppercase" % sel)
    # A price the brief did not give needs a note that says it was assumed.
    brief = " ".join(t for t, nd in page.texts if "brief-text" in nd.classes)
    notes = " ".join(t for t, nd in page.texts if any("note" in a.classes for a in _ancestors(nd))).lower()
    if "assum" not in notes:
        for t, nd in page.texts:
            if any("brief" in a.classes or "brief-text" in a.classes for a in _ancestors(nd)):
                continue
            for price in re.findall(r"[$£€]\d[\d,]*(?:\.\d+)?", t):
                if price not in brief:
                    bad.append("%s invents a price and no note says so" % price)
    return short(bad)


def _ancestors(node):
    while node is not None:
        yield node
        node = node.parent


def check_revision(new, old):
    first = new.split("\n", 1)[0]
    bad = []
    if not re.match(r"\s*<!--\s*revised:.+-->", first):
        bad.append("line 1 is not a '<!-- revised: ... -->' comment")
    a, b = old.split("\n"), new.split("\n")
    changed = same = 0
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == "equal":
            same += i2 - i1
        else:
            changed += max(i2 - i1, j2 - j1)
    if changed >= same:
        bad.append("%d lines changed against %d unchanged" % (changed, same))
    return "; ".join(bad)


def read(path):
    try:
        with open(path, encoding="utf-8") as f:
            return f.read()
    except OSError as e:
        print("check.py: cannot read %s (%s)" % (path, e.strerror or e), file=sys.stderr)
        sys.exit(2)


def main(argv):
    if len(argv) == 2 and argv[1] in ("-h", "--help"):
        print(__doc__.strip())
        return 0
    args = argv[1:]
    previous = None
    if "--previous" in args:
        i = args.index("--previous")
        if i + 1 >= len(args):
            print("check.py: --previous needs a file. Usage: check.py <file.html> [--previous <old.html>]", file=sys.stderr)
            return 2
        previous = args[i + 1]
        del args[i:i + 2]
    if len(args) != 1:
        print("check.py: give one file. Usage: check.py <file.html> [--previous <old.html>]", file=sys.stderr)
        return 2

    raw = read(args[0])
    page = Page()
    page.feed(raw)
    page.close()
    raw_css = "\n".join(page.style)
    decls = declared(page)

    results = [
        check_colours(page, decls, raw_css),
        check_raster(decls),
        check_stroke(decls, raw_css),
        check_primary(page, decls),
        check_radius(decls),
        check_forbidden(page, decls, raw_css),
        check_network(raw, page),
        check_states(page),
        check_classes(page, raw_css),
        check_voice(page, decls, raw),
    ]
    if previous is not None:
        results.append(check_revision(raw, read(previous)))

    failed = [(i + 1, r) for i, r in enumerate(results) if r]
    print("PASS: %d of 11" % (len(results) - len(failed)))
    for n, detail in failed:
        print("FAIL %d: %s" % (n, detail))
    if previous is None:
        print("Check 11 does not apply in sketch mode.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
