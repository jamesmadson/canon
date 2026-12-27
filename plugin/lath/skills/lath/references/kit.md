# The kit

Twelve parts and the apparatus around them. Nothing else. Paste the stylesheet
once, then write HTML.

If a screen seems to need a part that is not here, it is made of these: a
segmented control is a row of chips with one selected, a select is a field
whose value ends in `▾`, a toggle is a chip pair, an avatar is a crossed box,
a dialog is a sheet. For a chat, an agent, or a phone tab bar, read
[chat.md](chat.md). If a part genuinely is not here, say so in the handover
and draw the nearest thing. Do not invent a class.

## The stylesheet

Paste verbatim into one `<style>` block. Do not edit the values.

```css
:root{
  --paper:#FFFFFF;
  --ink:#000000;
  --pin:#FF4F00;
  --line:1.5px solid #000000;
  --dash:1.5px dashed #000000;
  --sans:"Public Sans",system-ui,-apple-system,sans-serif;
  --mono:"IBM Plex Mono",ui-monospace,SFMono-Regular,monospace;
}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--paper);color:var(--ink);
  font:14px/20px var(--sans);padding:56px 80px}
ul,ol{list-style:none}

/* apparatus: the brief, the screens, and the notes beside them */
.brief{display:flex;flex-direction:column;gap:8px;margin-bottom:28px}
.brief-from{font-size:15px;line-height:22px}
.brief-text{font-size:22px;line-height:28px;font-weight:500}
.mono{font-family:var(--mono);font-size:13px}
.wf{display:flex;flex-direction:column;gap:56px}
.screen{display:flex;gap:40px;align-items:flex-start}
.page{position:relative;flex:none;width:1280px;min-height:800px;border:var(--line)}
.page-tablet{flex:none;width:768px;min-height:1024px}
.body{padding:48px;display:flex;flex-direction:column;gap:24px}
.heading{font-size:40px;line-height:48px;font-weight:200}
.small{font-size:13px;line-height:20px}
.strong{font-weight:600}
.inline{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
.stack{display:flex;flex-direction:column;gap:16px}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.grow{flex-grow:1}
.side{flex:0 0 360px;width:360px;display:flex;flex-direction:column}
.side-title{font-size:15px;font-weight:600;padding:20px 0 8px}
.side-title:first-child{padding-top:0}
.state{display:flex;flex-direction:column;gap:4px;padding:12px 0;
  border-top:var(--line)}
.state b{font-size:14px;font-weight:600}
.state span{font-size:13px;line-height:20px}
.note{display:flex;gap:12px;align-items:flex-start;padding:8px 0;
  font-size:13px;line-height:20px}

/* 1 title bar */
.titlebar{height:56px;padding:0 24px;border-bottom:var(--line);
  display:flex;align-items:center;gap:24px}
.titlebar-name{font-size:16px;font-weight:600}

/* 2 sidebar */
.split{display:flex;align-items:stretch}
.sidebar{flex:0 0 240px;width:240px;padding:8px;border-right:var(--line);
  display:flex;flex-direction:column}
.nav{height:40px;padding:0 8px;display:flex;align-items:center;gap:12px}
.nav::before{content:"";width:8px;height:1.5px;background:var(--ink)}
.nav.on{font-weight:600}
.nav.on::before{width:16px}

/* 3 button ladder */
.btn{height:40px;padding:0 20px;border:var(--line);border-radius:20px;
  background:var(--paper);color:var(--ink);font:14px/20px var(--sans);
  white-space:nowrap;display:inline-flex;align-items:center;
  justify-content:center;gap:8px}
.btn-primary{background:var(--ink);color:var(--paper);font-weight:500}
.btn-quiet{border-color:transparent;padding:0 4px;
  text-decoration:underline;text-underline-offset:4px}
.btn-off{border:var(--dash)}
.why{font-size:12px;line-height:16px}

/* 4 field */
.field{display:flex;flex-direction:column;gap:8px}
.field-label{font-size:13px;font-weight:600}
.field-input{height:40px;padding:0 12px;border:var(--line);
  display:flex;align-items:center;justify-content:space-between;gap:8px}
.field-help{font-size:13px;line-height:20px;display:flex;align-items:center;
  gap:8px}
.mark{flex:0 0 16px;width:16px;height:16px;border-radius:8px;
  background:var(--ink);color:var(--paper);font:700 11px/16px var(--sans);
  text-align:center}

/* 5 chip */
.chips{display:flex;gap:8px;flex-wrap:wrap}
.chip{height:32px;padding:0 16px;border:var(--line);font-size:13px;
  display:inline-flex;align-items:center}
.chip.on{background:var(--ink);color:var(--paper)}

/* 6 card */
.card{padding:12px;border:var(--line);display:flex;flex-direction:column;
  gap:8px}
.crossed{display:block;width:100%;height:auto;border:var(--line)}
.crossed line{stroke:var(--ink);stroke-width:1.5;
  vector-effect:non-scaling-stroke}

/* 7 list row */
.list{border:var(--line)}
.row{height:48px;padding:0 12px;display:flex;align-items:center;gap:12px}
.row + .row{border-top:var(--line)}
.row-mark{flex:0 0 24px;width:24px;height:24px;border:var(--line)}
.row-detail{margin-left:auto;font-size:13px}

/* 8 stat */
.stat{padding:16px;border:var(--line);display:flex;flex-direction:column;
  gap:4px}
.stat-label,.stat-change{font-size:13px;line-height:20px}
.stat-value{font-size:40px;line-height:48px;font-weight:200}

/* 9 table */
.table{width:100%;border:var(--line);border-collapse:collapse;font-size:13px}
.table th,.table td{height:40px;padding:0 12px;text-align:left}
.table th{font-weight:600;border-bottom:var(--line)}

/* 10 sheet */
.sheet{padding:24px;border:var(--line);background:var(--paper);
  display:flex;flex-direction:column;gap:12px}
.sheet-bottom{position:absolute;left:0;right:0;bottom:0;border-width:1.5px 0 0}
.sheet-title{font-size:16px;font-weight:600}
.actions{display:flex;justify-content:flex-end;align-items:center;gap:8px}

/* 11 empty state */
.empty{padding:12px;display:flex;flex-direction:column;align-items:center;
  gap:12px;text-align:center}
.empty-mark{width:40px;height:40px;border:var(--line);border-radius:20px}

/* 12 pin */
.pin{position:absolute;width:24px;height:24px;border-radius:12px;
  background:var(--pin);color:var(--ink);font:600 12px/24px var(--sans);
  text-align:center}
.note .pin{position:static;flex:0 0 24px}
.leader{position:absolute;height:1.5px;background:var(--pin)}

/* narrow viewports: the notes drop under the screen */
@media (max-width:899px){.screen{flex-direction:column;align-items:stretch}
  .screen .page,.screen .page-tablet,.screen .phone{width:100%}
  .screen .page{max-width:1280px}.screen .page-tablet{max-width:768px}
  .screen .phone{max-width:390px}
  .side{flex:none;width:auto;padding:0 16px}body{padding:24px 0}}
```

A sketch is read on phones and in frames, so when there is no room beside the
screen the notes drop under it and the frame shrinks to fit the width. The
frame rules there start with `.screen` so they win over the phone frame's own
width, which chat.md pastes after this sheet.

## The parts

### 1 title bar

The screen name, its context, and one primary action. Rows on the right hold
at most that one solid button.

```html
<div class="titlebar">
  <span class="titlebar-name">Orders</span><span class="small">Fieldwork</span>
  <span class="grow"></span>
  <button class="btn btn-primary">New order</button>
</div>
```

No status bar, no clock, no battery. Device chrome belongs to the operating
system.

### 2 sidebar

The current item is bold, with a longer tick. It is never filled.

```html
<div class="split">
  <nav class="sidebar">
    <a class="nav on">Orders</a>
    <a class="nav">Customers</a>
    <a class="nav">Products</a>
  </nav>
  <div class="body grow">...</div>
</div>
```

### 3 button ladder

Four rungs: primary, secondary, quiet, and disabled. Solid black marks the
one main action. A disabled button is dashed and says why beside it.

```html
<button class="btn btn-primary">Place order</button>
<button class="btn">Save draft</button>
<button class="btn btn-quiet">Cancel</button>
<span class="inline"><button class="btn btn-off">Refund</button>
  <span class="why">Paid orders only</span></span>
```

### 4 field

The label above, a hint or an error below. An error says how to fix it.

```html
<label class="field">
  <span class="field-label">Email</span>
  <span class="field-input">maya@</span>
  <span class="field-help"><span class="mark">!</span>Enter a full email address.</span>
</label>
```

A select is a field whose value ends in `▾`.

### 5 chip

The selected chip is solid. Chips filter or switch; they are never the main
action.

```html
<div class="chips">
  <span class="chip on">Monthly</span>
  <span class="chip">Annual</span>
  <span class="chip">Custom</span>
</div>
```

### 6 card

Images are crossed boxes. Names and prices are real, or noted as assumed.

```html
<div class="card">
  <svg class="crossed" viewBox="0 0 194 88" preserveAspectRatio="none">
    <line x1="0" y1="0" x2="194" y2="88"/><line x1="194" y1="0" x2="0" y2="88"/>
  </svg>
  <span class="strong">Walnut desk</span>
  <span class="small">$840, in stock</span>
</div>
```

Change the `viewBox` where the crop matters. An avatar is a square one at a
fixed width.

### 7 list row

A leading square, a title, and one detail on the right. Rows are 48px.

```html
<div class="list">
  <div class="row"><span class="row-mark"></span>Order 1042<span class="row-detail">Today</span></div>
  <div class="row"><span class="row-mark"></span>Order 1041<span class="row-detail">Yesterday</span></div>
</div>
```

### 8 stat

One number, what it counts, and how it changed.

```html
<div class="stat">
  <span class="stat-label">Orders this week</span>
  <span class="stat-value">128</span>
  <span class="stat-change">Up 12 from last week</span>
</div>
```

### 9 table

The header row is bold, with one rule under it. Rows are 40px.

```html
<table class="table">
  <tr><th>Customer</th><th>Plan</th><th>Seats</th></tr>
  <tr><td>Northwind</td><td>Team</td><td>12</td></tr>
</table>
```

### 10 sheet

The title asks the question, the body says what happens, and then the choice.
No scrim; the states list says the screen behind is inert. On a phone, add
`sheet-bottom` and put it inside the frame, after the content.

```html
<div class="sheet">
  <span class="sheet-title">Cancel order 1042?</span>
  <span class="small">The customer is refunded in full. This can’t be undone.</span>
  <div class="actions">
    <button class="btn btn-quiet">Keep order</button>
    <button class="btn btn-primary">Cancel order</button>
  </div>
</div>
```

### 11 empty state

It says what will appear here and the one step that makes it appear.

```html
<div class="empty">
  <span class="empty-mark"></span>
  <span>No orders yet. They appear here when a customer checks out.</span>
  <button class="btn">Share your store</button>
</div>
```

### 12 pin

Canon’s pin, a leader line, and a note. The pin is the kit’s only colour.
Place it inline on the `.page` or `.phone`, at multiples of 4, and give it a
matching entry in the notes list beside the screen. A leader line is
optional; draw one where the pin sits away from what it points at.

```html
<span class="pin" style="top:164px;left:196px">1</span>
<span class="leader" style="top:176px;left:220px;width:40px"></span>
```

## The screen block

Every screen ships in this wrapper, so the states list is not something you
can forget. The brief opens the file.

```html
<header class="brief">
  <span class="brief-from">Sketched with Lath from a one-line brief</span>
  <span class="brief-text">Brief: a pricing page for Fieldwork, three plans, monthly or annual.</span>
  <span class="mono">prototypes/pricing/index.html</span>
</header>
<div class="wf">
  <div class="screen">
    <div class="page">
      <div class="titlebar">...</div>
      <div class="body">...</div>
      <span class="pin" style="top:164px;left:196px">1</span>
    </div>
    <aside class="side">
      <span class="side-title">States</span>
      <div class="state"><b>Default</b><span>Annual selected, Team emphasized.</span></div>
      <div class="state"><b>Loading</b><span>Plan cards hold their size; prices show as empty boxes.</span></div>
      <div class="state"><b>Could not load</b><span>One line saying so, and Try again.</span></div>
      <span class="side-title">Notes</span>
      <div class="note"><span class="pin">1</span><span>Annual is the default, and the saving is written out.</span></div>
    </aside>
  </div>
</div>
```

Several screens stack in one `.wf`. A phone screen uses the `.phone` frame from
[chat.md](chat.md) in place of `.page`.
