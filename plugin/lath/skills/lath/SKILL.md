---
name: lath
author: James Madson
source: https://jamesmadson.github.io/canon/
license: MIT
description: Use when asked to wireframe or sketch a screen, flow, chat, or app at low fidelity, to produce a lo-fi mockup, greybox, or blockout before visual design starts, to revise an existing wireframe, or to annotate a screen with numbered notes for review. Also use when someone wants to see the structure of a screen before anyone argues about how it looks.
---

# Lath

Thin strips under plaster: structure before finish. A brief goes in, one
self-contained HTML file comes out, drawn from a closed kit instead of
invented again each time.

Four references carry the weight. The theme, stated as rules a reviewer can
answer yes or no: [references/theme.md](references/theme.md). The kit, twelve
parts as minimal HTML plus one stylesheet you paste once:
[references/kit.md](references/kit.md). The twelve chat and app parts, read
only when the screen has a conversation, an agent, or a tab bar, or is drawn
on a phone:
[references/chat.md](references/chat.md). The checks you run on your own file
before handing it over: [references/checks.md](references/checks.md).

Read the kit before writing anything. You should be writing HTML and almost no
CSS.

## The kit at a glance

The twelve parts: title bar, sidebar, button ladder, field, chip, card, list
row, stat, table, sheet, empty state, pin.

The twelve chat and app parts: your message, agent reply, streaming, tool
call, tool call open, composer, composer writing, suggestions, threads, error,
sources, phone and tab bar.

## Sketch

From a brief to one file. Paste the stylesheet once, then compose from the kit
classes.

Decide three things before drawing.

- **The format.** Phone 390 by 844, tablet 768 by 1024, or desktop 1280 by
  800.
- **The copy.** Real, in the product's voice, written as the product would
  write it. When the brief leaves out a fact the screen needs, such as a
  price, a plan name, or a date, write a plausible one and add a note saying
  it was assumed.
- **The states.** Listed beside every screen: loading, empty, error, success,
  and whichever others genuinely apply. A screen with one state still gets the
  list, saying so.

One primary action per view. Everything else is secondary or quiet.

When the file is drawn, run `python3 <skill dir>/scripts/check.py <file>` and
paste its report. If the shell is unavailable, say the checks did not run;
never report a pass you did not see.

Open the file with the brief it was drawn from, in one line, and the path it
was saved to, so a reader knows what was asked.

## Revise

One named change. Open the file, make that change, leave every other byte
alone. Put a single changelog comment on the first line and replace it on each
later pass:

```html
<!-- revised: sign-out moved into a confirmation sheet -->
```

A revision whose diff is longer than the change it names has answered a
question nobody asked. If the change cannot be made without touching the rest,
name the kit part that is missing and stop.

After the change, run `python3 <skill dir>/scripts/check.py <file> --previous <old file>`
and paste its report. If the shell is unavailable, say the checks did not run;
never report a pass you did not see.

## Annotate

Numbered pins on the screen, a numbered list of notes beside it, the numbers
matching. The pin is Canon orange: #FF4F00 with a black number, the same mark a
comment carries in Canon, so a wireframe note and a review comment read as one
language. It is the only colour in the file and appears nowhere else, except
the leader line that ties a pin to its note.

A pin marks a decision, an assumption, or an open question. It never labels
what the reader can already see.

## Red flags, stop

- Writing a CSS rule that is not in the kit
- A colour other than `#FFFFFF`, `#000000`, `#FF4F00`
- A fixed height that is not a multiple of 8, or a spacing value that is not
  a multiple of 4
- A second stroke weight, including a thicker border for emphasis
- Lorem, a placeholder name, or an assumed fact with no note saying so
- A second primary button in one view
- Reaching for grey to build hierarchy

## Rationalizations

| Excuse | Reality |
| --- | --- |
| "Grey makes the hierarchy readable" | Weight, size, and position make the hierarchy. Grey is fidelity arriving early, and by the second screen it has become eight greys. |
| "A thicker border shows the plan we recommend" | One stroke weight is the rule. Emphasis is the one solid button and the position on the page. |
| "A real image shows the intent" | The crossed box is the intent: an image goes here. A photograph starts an argument about that photograph. |
| "The revision was cleaner rebuilt" | Then the review is of a new screen and the change you were asked for is unfindable in the diff. |
| "The brief did not say what the copy is" | Write what the product would write and note what you assumed. Lorem tests nothing and reads as finished. |
| "The destructive action should be red" | The one colour belongs to the pins. A wireframe that spends it on a button has nothing left to point with. |

The theme and the pin are Canon's own. Nothing here is reproduced from
outside.
