# Checks

Run `python3 <skill dir>/scripts/check.py <file>` before handing the file over
(add `--previous <old file>` when revising) and paste its report. The rest of
this page is the specification the script implements. The script cannot judge
whether an invented price or name has a note saying it was assumed, beyond
catching a price with no note that says "assumed", so read the copy for that
part of check 10 yourself.

Report the failures with the offending value rather than as an impression. A
check you could not run is reported as such, never as a pass.

## 1. Three colour values, no more

Collect every hex in the file. The set must be a subset of:

```
#FFFFFF  #000000  #FF4F00
```

`transparent` and `currentColor` are permitted keywords. Any other colour
fails, including `rgba(0,0,0,.4)`, any named colour, any shorthand hex such as
`#111` or `#fff`, and the older pin `#B83A00`.

```
FAIL 1: #c33 on a delete button, and #666 #999 #ccc on five text rules
```

`#FF4F00` may appear only as `--pin`, used by `.pin` and `.leader`, and every
`.pin` on a screen has a matching `.note` beside it.

## 2. Heights on the raster, spacing on the half step

Every `height` and `min-height` in px is a multiple of 8. Every `padding`,
`margin`, `gap`, `top`, `left`, `right`, and `bottom` in px is a multiple of
4.

Exempt, and only these: the stroke `1.5px` (and the 1.5px height of a tick or
leader line); the frame sizes 390 by 844, 768 by 1024, and 1280 by 800;
`font-size`; `line-height`; `border-radius`; `100%`, `auto`, and `0`; and the
values in the kit's closing `@media (max-width:899px)` rule.

```
FAIL 2: .stepper height 44px, a pin at top:166px, a note padding 10px
```

Two or more breaking values means the file has no raster, whatever the
stylesheet says at the top.

## 3. One stroke weight

Every border is `1.5px`. Style is `solid` everywhere except `.btn-off`, which
is `dashed` at the same weight. No `outline`, no `box-shadow`, no
`text-shadow`, and no `border-width` other than the sheet's `1.5px 0 0`.

```
FAIL 3: the recommended plan card has border-width:3px
```

## 4. One primary per view

Per `.page` or `.phone`, count `.btn-primary`. At most one. A sheet counts as
part of its screen, so a screen whose sheet has a primary must not also have
one behind it.

Solid fills appear only on `.btn-primary`, `.chip.on`, `.tab.on .tab-mark`,
`.mark`, and `.caret`, plus the 1.5px ticks and leader lines. A filled
sidebar item, a filled card, or a filled
message bubble fails.

## 5. Radius only where the theme puts it

`border-radius` appears only on `.btn`, `.mark`, `.empty-mark`, `.pin`, and,
when chat.md is pasted, `.you`, `.composer`, `.attach`, `.suggestion`, and
`.phone`. Cards, fields, chips, rows, tables, sheets, and pages are square.

## 6. No imagery, no motion, no interaction styling

None of the following appears anywhere in the file: `<img`,
`background-image`, `gradient`, `:hover`, `:focus`, `transition`,
`animation`, `@keyframes`, `filter`, `opacity`, an emoji, or an icon font.
Typographic symbols such as ★ ✓ ☰ ✕ are not emoji and pass.

Also no `transform:` property. Match it with a leading space or brace so that
`text-transform` does not read as a failure.

A wireframe states behaviour in the states list. It does not perform it.

## 7. Self-contained, no network

Zero occurrences of `<link`, `<script`, `@import`, `src=`, `http://`,
`https://`, and `//fonts.`. One `<style>` block. One file. Opening it with the
network off must produce the same page.

## 8. States listed beside every screen

Every `.page` and `.phone` has a sibling `.side` with at least one `.state`.
Each state has a name in `<b>` and a clause saying what the person sees.

`<b>Empty</b>` alone fails. `<b>Empty</b><span>No orders yet, so the empty
state replaces the list.</span>` passes.

A screen whose only state is the default says so explicitly. Silence fails.

## 9. Only kit classes

Every `class` attribute value in the document is drawn from this closed list:

```
brief brief-from brief-text mono wf screen page page-tablet body heading
small strong inline stack grid grow side side-title state note
titlebar titlebar-name split sidebar nav on
btn btn-primary btn-quiet btn-off why
field field-label field-input field-help mark chips chip
card crossed list row row-mark row-detail stat stat-label stat-value
stat-change table sheet sheet-bottom sheet-title actions empty empty-mark
pin leader
```

And, when chat.md is pasted:

```
thread you agent agent-mark caret tool tool-head tool-item composer attach
suggestions suggestion threads thread-row thread-when error error-body ref
sources source phone phone-title phone-body tabbar tab tab-mark
```

Any other class name is a fail, and so is any `style` attribute that is not a
`.pin` or `.leader` position, or a `.leader` width.

```
FAIL 9: .segmented, .stepper, .day-picker invented; use chips and a field
```

## 10. The copy passes the voice lint

- Zero en dashes (U+2013) and zero em dashes (U+2014). Restructure the
  sentence.
- Zero occurrences of `!` outside a `.mark`.
- Zero occurrences of `lorem`, `ipsum`, `Label`, `Button here`, `Item 1`,
  `TBD`, `xxx`, `Placeholder`.
- No uppercase labels. Sentence case everywhere.
- Every price, name, and date the brief did not give has a note saying it was
  assumed.

```
FAIL 10: "$12 per member" invents a price and no note says so
```

## 11. A revision changes only what it names

In revise mode only. Diff the new file against the previous one.

- Line 1 is a changelog comment naming the change in one line.
- Every other changed hunk is attributable to that named change.
- The count of changed lines is smaller than the count of unchanged lines, and
  usually much smaller.

```
FAIL 11: 427 lines changed to move one action and add one state
```

Renaming a section, reordering a list, or reformatting whitespace during a
revision is a fail even when the result is better. It hides the change the
reviewer was asked to look at.

## Reporting

```
PASS: 10 of 11
FAIL 2: .empty padding 10px, three occurrences
```

Check 11 does not apply in sketch mode and is reported as such.
