# Chat and app parts

Chat is in almost every app now, so Lath draws it from the same rules as the
rest of the kit: black on white, one stroke, solid only for what you can act
on. Twelve parts, plus the phone frame every phone screen sits in.

Read this file when the screen has a conversation, an agent, or a tab bar, or
when it is drawn on a phone. Paste this stylesheet into the same `<style>`
block, after the kit's. It uses the kit's custom properties and its `.btn`.

## The stylesheet

```css
/* 1 your message */
.thread{display:flex;flex-direction:column;gap:16px;padding:16px}
.you{align-self:flex-end;max-width:240px;padding:8px 16px;border:var(--line);
  border-radius:16px}

/* 2 agent reply, 3 streaming */
.agent{display:flex;gap:12px;align-items:flex-start;max-width:320px}
.agent-mark{flex:0 0 24px;width:24px;height:24px;border:var(--line)}
.caret{display:inline-block;width:8px;height:16px;margin-left:4px;
  background:var(--ink);vertical-align:text-bottom}

/* 4 tool call, 5 tool call open */
.tool{padding:8px 12px;border:var(--line);display:flex;flex-direction:column;
  gap:4px;font-size:13px}
.tool-head{display:flex;gap:8px}
.tool-item{padding-left:20px;line-height:20px}

/* 6 composer, 7 composer writing */
.composer{padding:8px 8px 8px 12px;border:var(--line);border-radius:16px;
  display:flex;align-items:center;gap:8px}
.attach{flex:0 0 32px;width:32px;height:32px;border:var(--line);
  border-radius:16px;display:flex;align-items:center;justify-content:center;
  font-size:16px}

/* 8 suggestions */
.suggestions{display:flex;gap:8px;flex-wrap:wrap}
.suggestion{height:32px;padding:0 12px;border:var(--line);border-radius:16px;
  font-size:13px;display:inline-flex;align-items:center}

/* 9 threads */
.threads{border:var(--line)}
.thread-row{height:48px;padding:0 12px;display:flex;align-items:center;gap:12px}
.thread-row + .thread-row{border-top:var(--line)}
.thread-row::before{content:"";width:8px;height:1.5px;background:var(--ink)}
.thread-row.on{font-weight:600}
.thread-row.on::before{width:16px}
.thread-when{margin-left:auto;font-size:12px;font-weight:400}

/* 10 error */
.error{display:flex;gap:12px;align-items:flex-start}
.error-body{display:flex;flex-direction:column;align-items:flex-start;gap:8px}

/* 11 sources */
.ref{font-family:var(--mono);font-size:12px}
.sources{display:flex;flex-direction:column;gap:8px;font-size:13px}
.source{display:flex;gap:8px;padding-top:8px;border-top:var(--line)}

/* 12 phone and tab bar */
.phone{position:relative;flex:none;width:390px;height:844px;border:var(--line);
  border-radius:40px;overflow:hidden;display:flex;flex-direction:column}
.phone-title{height:56px;border-bottom:var(--line);display:flex;
  align-items:center;justify-content:center;font-weight:600}
.phone-body{flex-grow:1;overflow:hidden}
.tabbar{height:64px;border-top:var(--line);display:flex;align-items:center}
.tab{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;
  font-size:12px}
.tab-mark{width:24px;height:24px;border:var(--line)}
.tab.on{font-weight:600}
.tab.on .tab-mark{background:var(--ink)}
```

## The parts

### 1 your message

Outlined, on the right. It is not an action, so it is not solid.

```html
<div class="you">Where is order 1042?</div>
```

### 2 agent reply

Plain text with a small mark on the left. No bubble.

```html
<div class="agent"><span class="agent-mark"></span>
  <span>It left the warehouse this morning and should arrive Thursday.</span></div>
```

### 3 streaming

A solid caret shows the reply is still being written.

```html
<div class="agent"><span class="agent-mark"></span>
  <span>It left the warehouse this<span class="caret"></span></span></div>
```

### 4 tool call

Collapsed by default. It says what the agent did, then Done.

```html
<div class="tool"><span class="tool-head"><span>▸</span>
  <span class="grow">Looked up order 1042</span><span>Done</span></span></div>
```

### 5 tool call, open

Opened, it lists what was read, in order.

```html
<div class="tool">
  <span class="tool-head"><span>▾</span><span class="grow">Searched 3 files</span><span>Done</span></span>
  <span class="tool-item mono">shipping-policy.md</span>
  <span class="tool-item mono">orders/1042.json</span>
</div>
```

### 6 composer

Attach on the left, Send on the right as the one solid action.

```html
<div class="composer"><span class="attach">+</span>
  <span class="grow">Message</span>
  <button class="btn btn-primary">Send</button></div>
```

### 7 composer, writing

While a reply streams, Send becomes Stop.

```html
<div class="composer"><span class="attach">+</span>
  <span class="grow">Writing a reply</span>
  <button class="btn btn-primary">Stop</button></div>
```

### 8 suggestions

Outlined pills. Tapping one sends it as your message.

```html
<div class="suggestions">
  <span class="suggestion">Track my order</span>
  <span class="suggestion">Change address</span>
  <span class="suggestion">Talk to a person</span>
</div>
```

### 9 threads

The current thread is bold with a longer tick, like the sidebar.

```html
<div class="threads">
  <div class="thread-row on">Order 1042 late<span class="thread-when">Now</span></div>
  <div class="thread-row">Refund question<span class="thread-when">Mon</span></div>
</div>
```

### 10 error

Says what failed and whether your message was sent, then the fix.

```html
<div class="error"><span class="mark">!</span>
  <span class="error-body">Couldn’t reach the server. Your message wasn’t sent.
    <button class="btn">Try again</button></span></div>
```

### 11 sources

Numbered references under the reply, each naming where it came from.

```html
<p>Orders ship within two days<span class="ref"> [1]</span>.</p>
<div class="sources">
  <span class="source"><span class="ref">[1]</span>Shipping policy, section 2</span>
  <span class="source"><span class="ref">[2]</span>Order 1042 history</span>
</div>
```

### 12 phone and tab bar

A 390 by 844 frame. The current tab is solid. Leave the tab bar out on a
phone screen that has none.

```html
<div class="phone">
  <div class="phone-title">Chat</div>
  <div class="phone-body thread">...</div>
  <nav class="tabbar">
    <span class="tab"><span class="tab-mark"></span>Home</span>
    <span class="tab"><span class="tab-mark"></span>Orders</span>
    <span class="tab on"><span class="tab-mark"></span>Chat</span>
    <span class="tab"><span class="tab-mark"></span>You</span>
  </nav>
</div>
```
