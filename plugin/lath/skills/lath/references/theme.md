# The wireframe theme

Every rule below is written so it can be answered yes or no by looking at the
file, not by taste. A wireframe that passes all of them looks like every other
Lath wireframe, which is the point: the reviewer spends attention on the
structure instead of on the drawing.

## 1. Two inks and one pin

Exactly three colour values may appear in the file:

| Value | Where |
| --- | --- |
| `#FFFFFF` | paper, and the type on a solid fill |
| `#000000` | every line, every glyph, every solid fill |
| `#FF4F00` | pins, their leader lines, and the numbers in the notes list |

`#FF4F00` is Canon's signature orange, the same mark a comment carries in
Canon. The number on a pin is black: black on the orange holds about 6.4:1,
where white would be about 3.3:1, so white never sits on it.

Grey is not a third ink. `#111`, `#666`, `#ccc`, `rgba(0,0,0,.4)`, and
`opacity` on a text block are all the same failure: fidelity arriving before
the structure is agreed. Hierarchy comes from size, weight, position, and the
solid fill.

## 2. One stroke weight

`1.5px` everywhere, held in `--line`. Not 1px for hairlines and 2px or 3px for
emphasis. Emphasis is the solid fill and the position on the page, never a
thicker line.

`dashed` at that same weight means one thing: a disabled button, which also
says why beside it.

## 3. Solid black means you can act on it

Anything a person can press, and only that, carries `background:#000000` with
`#FFFFFF` type: the primary button, the selected chip, the current tab's mark.
Static content is never filled. Reading the screen for black shapes should
return the list of things that do something.

Two small marks are solid without being actions, because the boards draw them
so: the error mark (a disc beside a message that something failed) and the
streaming caret (the block at the end of a reply still being written). Nothing
else.

One primary button per view. If two things look equally primary, one of them
is not.

## 4. Pills for actions, rectangles for the rest

Buttons are pills. Suggestions are pills. Pins, the error mark, the attach
control, and the empty state's mark are circles. The composer and your message
take a 16px radius. The phone frame has its device corners.

Everything else is a rectangle: cards, fields, chips, list rows, tables,
sheets, the tool call, the page itself. A rounded card is a styling decision,
and styling decisions are what this file exists to defer.

## 5. No imagery

No `<img>`, no `background-image`, no gradient of any kind, no icon font, no
emoji standing in for an icon. An image is the crossed box from the card. An
icon, where a screen genuinely needs one, is an outlined square at 16 or 24px,
or a plain text glyph such as `+`, `▸`, or `▾`.

## 6. Heights on the 8px raster

Every fixed height is a multiple of 8, and the kit names them: title bar 56,
list rows 48, buttons and fields 40, table rows 40, chips and suggestions 32,
pins and marks 24 or 16.

Padding, margins, gaps, and pin positions are multiples of 4. The stroke
`1.5px`, font sizes, line heights, and the frame sizes are exempt.

## 7. Two typefaces, both with a system fallback

```css
--sans: "Public Sans", system-ui, -apple-system, sans-serif;
--mono: "IBM Plex Mono", ui-monospace, SFMono-Regular, monospace;
```

Public Sans for everything a reader reads. Large numbers and the page heading
at weight 200. IBM Plex Mono only for paths, file names, code, and source
numbers like `[1]`.

Sentence case everywhere: labels, buttons, the states list, headings. No
uppercase labels.

Neither font is fetched. The file makes no network request, so the fallback is
what most readers will see, and that is acceptable.

## 8. Real copy, in the product's voice

No lorem, no `Lorem ipsum`, no `Label`, no `Button`, no `Item 1`. Write the
sentence the product would write.

The voice is clear, concise, and professional:

- No en dashes and no em dashes anywhere. Restructure the sentence.
- No exclamation points in the copy.
- An error says what happened and how to fix it.
- A fact the brief did not give, such as a price, a plan name, a person's
  name, or a date, may be written as a plausible value, and a note says it
  was assumed. An unmarked invented fact gets reviewed as a decision somebody
  made.

## 9. A states list beside every screen

Every screen carries a states list to its right, naming what else this screen
can be, one entry each, with what the person sees:

```
Default        Annual selected, Team emphasized.
Loading        Plan cards hold their size; prices show as empty boxes.
Could not load One line saying so, and Try again.
```

Only the states that genuinely apply. A screen with nothing to load and
nothing to fail says `Default: the only state this screen has`, and that is itself a
finding.

## 10. Dimming is written, not drawn

When a sheet opens, do not draw a scrim. The kit has no dim layer, because a
grey wash is grey. The sheet sits over the screen with its own line, and the
states list says the screen behind is inert.

## 11. One file, no network

One `.html` file. All CSS in one `<style>` block. No `<link>`, no `<script>`,
no `@import`, no font fetch, no CDN. The file opens from disk, on a plane, in
five years.
