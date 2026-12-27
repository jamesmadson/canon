# Canon decision log

Every product decision James has made building Canon, with the reasoning
that made it. Two jobs: the working record, and the raw material for a
future skill that encodes *how James decides* so new decisions start
warm. (Candidate name: Cairn — stones stacked to mark the route taken.)

Format: the call, why, what was rejected. Superseded decisions stay —
the change of mind is data, not embarrassment.

---

## How James decides — the observed pattern

Extracted from the decisions below; this section is what the skill will
actually encode.

1. **Field evidence before features.** Ideas arrive as links — threads,
   essays, tools — get filed as entries, and graduate to scope only when
   the evidence bar clears. The annotation layer went signal → entry →
   committed scope in one day *because* the field showed four people
   hand-rolling it.
2. **Honesty outranks polish.** Disabled states over fake submits, "None
   stated" over silence, scripted-preview labels on every mock, counts
   said out loud. When a mechanism could mislead, it is removed rather
   than softened.
3. **Names carry the ethos.** One-word field terms (Graft, Strata,
   Deter), puns that work twice, collisions checked (Survey vs the
   survey source-type), attributions rendered exactly (less, but better —
   not "less is more").
4. **Constrain before critique; remove before add.** The default
   question is "what should go," and additions must survive being the
   single Missing item.
5. **Riskiest assumption first, lean cuts weekly.** Build the layer only
   after last week's layer validated. Ship posture over roadmap posture.
6. **Hold the irreversible.** Public announcements, merges that publish,
   anything employer-adjacent — gated until explicitly cleared, even
   mid-momentum.
7. **References, not copies.** Index and annotate other people's work;
   never store, redistribute, or overwrite it. Applies to repos, skills,
   and feedback alike.
8. **Kill collecting-features.** Anything that serves hoarding over
   working (download-all zips, configurators) dies in review.
9. **Change your mind in the open.** Supersede, don't rewrite. D-22 is
   the standing example.

---

## Decisions

### D-01 · Monochrome, no accent — 2026-08
Only ink/paper tokens; hover and focus are value shifts, never hue.
Orange considered, tried, removed entirely. Why: the gallery's subjects
provide the color; the frame must not compete. Any color is a defect, so
the rule is testable.

### D-02 · Curate, never scrape — 2026-08
Every gallery entry read in full, license-checked, hand-written. Rejected:
auto-imported registries. Why: judgment is the product; a scraped list is
the competitor category, not the aspiration.

### D-03 · DESIGN.md-style entries excluded — 2026-08
awesome-design-md owns that lane. Canon lists skills, not extracted
design docs. Standing scope fence.

### D-04 · Licenses are derived, never hand-typed — 2026-08-24
The `license` field comes from the GitHub API via the fetch script, with
per-folder LICENSE files outranking repo-level. Why: a hand-typed claim
shipped wrong once; a derived one cannot drift.

### D-05 · Unlicensed work is hidden everywhere, not just unlisted — 2026-08-25
`pending-license` removes the page, the listings, and every generated
install command — because a hidden card with a live clone script would be
compliance theater. Reversal is one status field once a license lands.

### D-06 · Notify authors; don't ask permission for criticism — 2026-08-25
Listing and reviewing is protected commentary. Permission is requested
only where genuinely required (CC-NC content, redistributing files).
Rejected: blanket permission emails, which invite vetoes nobody holds.

### D-07 · Launch the argument, not the gallery — 2026-08-25
The waste benchmark is the launchable asset; the gallery is the
credential behind it. Rejected: a "check out my gallery" launch with no
capture and no retention loop.

### D-08 · Canon authors skills under its own name — 2026-08-25
Positioning moved from aggregator to practice-that-publishes. Own skills
are labeled as Canon's, never slipped in as peers.

### D-09 · Skills are static; records grow beside them — 2026-08-27
The Strata architecture, generalized: SKILL.md never mutates; dated
entries accumulate in the project. Rejected: self-editing skills, which
degrade as they accrete.

### D-10 · Said / Meant / Decided stay separate — 2026-08-27
Verbatim, interpretation, and action are different epistemic states.
Collapsing them is how one mention becomes "users are demanding this."
An empty Decided is information — it powers the open report.

### D-11 · Pseudonymize at intake, key stays local — 2026-08-27
P-numbers in everything written; the mapping gitignored before the first
entry exists. Rejected: verbatim-with-warnings (one careless commit is
unrecoverable) and full stripping (loses longitudinal signal).

### D-12 · The evidence bar: three independent, or say the count — 2026-08-27
One is a quote, two is a possible pattern said aloud, three is a
pattern. Same person twice = persistence, not pattern. Stakeholders never
pool with users. Thread replies get an independence caveat.

### D-13 · Reviews remove; additions must be the one Missing item — 2026-08-27
Deter's shape: job, removals priced against it, kept, ≤1 missing,
smallest next step. Rejected: severity emoji, framework tours, and the
unrequested rewrite (the baseline's signature failure).

### D-14 · Tribute names, rendered exactly — 2026-08-27
Deter (né dieter) tips the hat without claiming endorsement; "less, but
better" quoted correctly. Renames get redirects even for URLs live only
hours.

### D-15 · v2 is a workbench of references — 2026-08-27
Canon indexes and annotates prototypes; the work stays in GitHub and
Figma. No code storage. This *is* the security story and the lean story.

### D-16 · Judgment, not plumbing, is the moat — 2026-08-27
Hosting/annotation are commodities (Chromatic, Pastel, Vercel). The moat
is annotations landing in an evidence record with decided-states, and
reviews citing the team's own history.

### D-17 · Personal accounts first; teams are an addition — 2026-08-27
OAuth only (GitHub + Google), first sign-in creates the account, invite
links bridge until team objects exist. Rejected: launching with roles.

### D-18 · Dark mode day one in the app; the site stays light — 2026-08-27
The app is a daily surface and gets both themes; the marketing site is
one committed look.

### D-19 · PWA-first shell; native out of scope — 2026-08-27
Justified now that there's state and a return loop — the same test that
rejected PWA for the static site earlier.

### D-20 · A person triggers every skill run — 2026-08-27
No runs on push, no surprise billing. Stated on the onboarding screen as
a contract, not buried in docs.

### D-21 · Annotation layer: committed scope with the source's caveat — 2026-08-27
One script tag, anchored comments filing as Strata drafts, limits kept
honest (web builds you control; not native, not third-party, not Figma).
First real Decided in the record.

### D-22 · Branch indexing: select what's visible; prefix only on create — 2026-08-28
**Supersedes the `prototype-*` requirement (and softens assumption 1).**
Connecting a repo lists its branches; the person chooses which appear as
prototypes. A prototype *created in Canon* gets the `prototype-` prefix.
Why: teams arrive with conventions; requiring a rename to be indexed is
adoption friction dressed as tidiness. The convention earns its place on
new work, where it costs nothing.

### D-23 · Prototypes read as products: screen previews, device frames — 2026-08-28
Cards carry screen thumbnails; the detail page previews at
user-selected device sizes and orientations. Why: a list of branch names
is legible to engineers only; the product's buyer thinks in screens.
The preview fiction must look like a real product,
not abstract slugs.

### D-24 · The handoff is a link plus context — 2026-08-27
Prototype page as the artifact, copy-the-context prompt, PR as
graduation, a visible buddy field. Rejected: workflow engines pretending
to replace the engineering-buddy relationship the field says matters.

### D-25 · Research intake grows in rings — 2026-08-27
Paste/upload → links → API import, each ring gated on the previous
proving people confirm drafts instead of rubber-stamping. Imports that
can't be pseudonymized cleanly quarantine.

### D-26 · Don't build: configurator, bundle hosting, download-all — 2026-08
Each inverts the curation moat, adds legal exposure, or serves
collecting over working. Standing.

### D-27 · Clean room from employer work — 2026-08-27
No internal names, imagery, copy, or layouts; fiction invented fresh;
nothing irreversible ships before the independent-release confirmation.
Enforced once against Canon's own skill docs when scenario names leaked
into examples.

### D-28 · App shell: platform-tool class, structure over styling — 2026-08-28
The v2 app reads like GitHub / Supabase / Vercel / Linear: top bar with
wordmark, project breadcrumb, account; left sidebar (Overview,
Prototypes, Research, Members); stat strip; card grids with screen
thumbnails. James's prior screens are the structural reference — generic
SaaS patterns are fair game; names, copy, imagery, and distinctive
compositions stay clean-room (refines D-27). Canon's monochrome system
does the styling.

### D-29 · Decisions live in a log; the log becomes a skill — 2026-08-28
This file. Superseded decisions stay visible; the meta-pattern section up
top is the future skill's source material. Candidate name: Cairn.

### D-30 · Survey answers the zoomed-out gap; captured, never mirrored — 2026-08-28
The field named the unsolved problem — "a canvas of your running app" —
and James took it. Survey is the space map beside Graft's time maps:
screens captured from the running prototype by an agent walk, arranged by
route, zoomable to project level, with annotations and evidence pinned in
place. Core property: generated from the running app so it cannot drift —
the one thing every workaround (Figma mirrors, snapshot walls, storyboard
canvases) lacks. Sequenced post-alpha behind the dashboard and annotation
layer. Also upgrades critique-in-PRs to a confirmed pattern (third
independent voice).

### D-31 · Held: component promotion into the team's system — 2026-08-28
Status: held, not committed — the log's first explicitly-held idea.
Connect Storybook or the design-system repo; a component proven in a
prototype promotes with a click. The click scaffolds a PR against the
team's own repo (component + story + a system-record entry carrying the
why) — never a copy into Canon, per D-15. Gives the contextual-skills
architecture its write path: prototypes graduate as PRs, components
graduate into the system. Sequenced behind the system skill, which sits
behind assumption 3. Note: Storybook's commercial arm is Chromatic —
already mapped as a near-competitor — so this is both a bridge and a
border.

### D-32 · Survey keeps the canvas, kills the entropy — 2026-08-28
The Figma-artboard screenshot is the reference for both halves: spatial
pan/zoom/drag is the beloved interaction and stays; hundreds of unnamed
"Frame 4…" rectangles are the disease and cannot occur. Arrangement has
three modes — by IA (route hierarchy), by journey (flow order), freeform
(hand placement, persisted) — and computed modes are views, never edits:
switching arrangements never destroys a hand layout. Names come from
routes at capture, so auto-layout is free where Figma's is manual labor.

Refined 2026-09-02, James: a flow canvas per prototype, screens as
windows joined by connectors that show how they lead to each other, the
windows resizable by their edges, "so they can see the whole thing", with
code diffs between variants beside it. Held with two rulings. Windows
show dated captures by default and go live only for the one window a
person focuses, since a canvas of live iframes is the shimmering grid
already refused. Connectors are derived from routes and links found at
capture, never drawn by hand, so the canvas cannot drift from the app.
Diffs are `git diff --stat` between family branches, read only, on the
family page. The pins-on-captures grammar (numbered marks, leader lines)
is the annotation layer for this surface. This is the item the field
record ranks highest after capture itself.

### D-33 · Held: the Linear integration runs both ways — 2026-08-28
Refines the standing Linear adjacency, still post-alpha. Linear → Canon:
issues, comments, and Customer Requests as a Strata intake source, under
full ring discipline — pseudonymized (customers P-, teammates T-),
drafts confirmed by a person, quarantine for anything uncleanable.
Canon → Linear: commands run where the team works — mention or assign
Canon on an issue linked to a prototype and a review runs, filing back
as a comment plus a record entry. A mention is a person triggering, so
D-20 holds naturally. Sequencing unchanged: this enriches what the
integration is, not when it comes.

### D-34 · Every stage commits an artifact the next stage can read — 2026-08-28
Adopted from Anthropic's AI-native SDLC playbook (entry
2026-08-28-ai-native-sdlc-playbook) as an articulated principle — it was
already true implicitly. Canon is the design lane of that cycle: Strata
and this log feed Plan; prototypes are Build artifacts; review runs are
Test; PR graduation is Deploy; staleness is Maintain feeding back to
Plan. Doubles as the alpha-conversation frame, citable to Anthropic's
own literature, and as a description of how Canon itself is built.

### D-35 · The alpha aperture: manage prototypes, facilitate feedback — 2026-08-28
James, asking the right question at the right moment: is the scope too
wide? The answer: the horizon can be wide; the build aperture cannot.
Alpha is two jobs — a prototype manager (index, select, staleness,
device previews) and a feedback facilitator (annotation layer, Strata
record, reports) — plus the single deter run that tests assumption 3.
Survey, promotion, Linear, the contextual skills, and the CLI remain
sequenced or held, unbuilt until the ladder clears them. The positioning
sentence tightens to match: prototypes in one place, feedback that
becomes evidence.

### D-36 · The interface language: grey housing, thin type, surfaces — 2026-08-31
The app takes a Rams / Teenage Engineering direction: warm-grey monochrome
ground (the faint warmth is the palette's one opinion), Public Sans with
weight-200 display, IBM Plex Mono for silkscreen-style labels, radii up to
9/11/14, fills instead of borders, and a four-value button ladder where at
most one solid-ink primary appears per view. D-01 stands unchanged:
emphasis is value, never hue. Akzidenz-Grotesk was the reference; Public
Sans chosen over paying for Berthold or Aktiv. Orange as a CTA accent was
proposed and rejected: Canon's primary action color is ink. Open: whether
the gallery site adopts the same language or keeps its own.

### D-37 · Color lives in illustrations only — 2026-08-31
Orange and yellow enter the system exclusively inside flat, Rams-inspired
geometric marks: each mark mostly ink with a single colored element, no
texture or grain, optionally set on a warm mesh-gradient panel. This is
D-01's own reasoning extended, not an exception to it: subjects supply the
color, and illustrations are subjects; interface chrome is frame and stays
monochrome, so a colored control remains a defect. Copy-machine texture
was tried in the direction page and cut the same day: clean and sterile.

### D-38 · The voice: considered, and no dashes — 2026-08-31
Product copy is clear, concise, and professional, the way Rams wrote:
authoritative but helpful. No en or em dashes anywhere in product copy;
restructure the sentence instead. The voice gets encoded three ways so it
survives contact with generated text: a guidelines section with rewrite
pairs, a copy skill in the contextual-skills lineup, and a lint test that
makes the dash rule testable the way D-01 is.

### D-39 · The mark: the name, and a lined circle behind it — 2026-08-31
No logo icon in the lockup; the wordmark alone. The brand mark, where one
is needed, is a circle whose default form is the lined speaker-grille
circle from the Braun vocabulary, swapping to sibling geometric forms
(dots, rings, disc) in hover states and motion. Animation throughout the
product is subtle and deferred: dialed in later, never scattered.

### D-40 · The decision log becomes a page: numbered, horizontal — 2026-08-31
The design rules and guidelines publish as a horizontally scrolling grid
in the manner of the Vitsœ ten-principles poster: oversized thin numerals,
D-01 through D-NN, each with its call in a sentence. The log's numbering
is already the content; the page is a view of this file, derived, never
retyped.

### D-41 · The alpha ships as a package — 2026-09-01
"We need the npm or npx package ability to install," with the install
script on the landing page. This resolves the held architecture fork *for
the alpha only*: local-first, `npx` into the team's repo, no account, no
server, nothing leaves the machine. It tests the riskiest assumptions at
near-zero infrastructure cost and makes the security line true by
construction. The hosted layer (capture, aggregation, the guest surface)
remains the monetization thesis and is deliberately not foreclosed —
Storybook first, Chromatic when the field demands what a laptop cannot do.
Names: `canon` and `canon-design` are taken on npm; `usecanon` and
`canon-cli` are free; a scoped `@canon-design/cli` needs the org claimed.
Open until James picks one.

### D-42 · Motion: the reference, and the one adopted pattern — 2026-09-01
Aim, not yet built; extends D-39's "subtle and deferred." The reference
is Rauno Freiberg's devouringdetails.com and rauno.me/craft, captured in
eight recordings. Credited as reference, never copied (D-07).

What the references share is a ruler motif, and the pattern worth taking
is this: **hover and selection are changes in length and position, not
color.** On the contents nav, a short tick beside each item extends into
a full rule as the pointer nears it. In a monochrome system that is the
answer to a real problem, because motion and dimension do the work hue
is forbidden from doing. It is D-01 solved in the time axis.

Also noted for later: corner brackets with a numeric readout on a
pressed control, which is the honest home for the measurement idea
(measurement as annotation attached to one element, never a floating
tool).

Held, 2026-09-01, James: in the device preview, holding Option while
hovering an element shows its measurements, and hovering the readout
copies the dimensions. The gesture is Figma's own, so the target person
already knows it, which is what makes it a preview affordance rather than
a feature. Sequenced behind the alpha; it needs the live preview, not the
scripted one.

Addendum, 2026-09-04. James sent two sources for the values behind the
feel: devouringdetails.com/resources/behind-scenes, and the skills listed
at detail.design/resource. The first publishes no recipes; it names
Next.js, "rebound physics" on the home page labels, and a philosophy
("Swiss minimalism flourished with motion"). The values come from two of
the listed skills, both MIT: Emil Kowalski's `emil-design-eng` and
detail.design's `interface-details`, read in full, cloned to scratch, not
vendored. Taken, as rules for the `interface` skill and the site:

- **Frequency decides whether it animates.** Keyboard actions and
  anything run a hundred times a day get no animation. This settles
  D-44: the palette opens and closes instantly. Hover and list navigation
  get the least motion; modals and sheets the standard amount; first-run
  moments may carry more.
- **One curve stays.** Ours, `cubic-bezier(0.2,0,0,1)`, is a strong
  ease-out, which is the decision order's default for entering, exiting,
  and hover. Constant motion (a progress fill) uses `linear`. Nothing
  uses `ease-in`.
- **Duration bands** inside our 120 to 400: press 100 to 160, tooltips
  125 to 200, menus 150 to 250, sheets 200 to 400. Interface motion stays
  under 300 unless it is a sheet.
- **Press feedback** is `scale(0.97)` at 160ms on anything pressable.
  Nothing enters from `scale(0)`; entries start at 0.95 with opacity 0.
  Popovers scale from their trigger; sheets and dialogs from centre.
- **Transitions, not keyframes**, for anything that can be interrupted,
  so a close fired mid-open retargets from where it is. Entry via
  `@starting-style`. Only `transform` and `opacity` animate; never `all`.
- **Reserve the heavier width.** A label that changes weight on hover or
  open carries a hidden copy at the heavier weight so neighbours never
  reflow. This is the fix for the FAQ, where 300 to 400 moved the text.
- **Slide the highlight** between sidebar items and tabs rather than
  swapping it, which is the tick-rail pattern above stated generally.
- **Stagger** entrances 30 to 80ms apart, first paint only, never
  blocking input.
- **Hover motion is gated** by `(hover: hover) and (pointer: fine)`.
  Reduced motion keeps opacity changes and drops every transform, which
  refines "reduced-motion static" from D-44.
- **The pointer cursor means navigation.** Everything that acts in place
  keeps the arrow. The orange dot is the marketing site's alone.
- **A palette list anchors in three phases**: the highlight moves, then
  locks near 70 percent and the list scrolls under it, then releases at
  the ends. Adopted for D-44 when it is built.

Refused: blur as a crossfade mask (D-44 gives blur to the palette and to
nothing else); a shake on a disabled control (a disabled control in
Canon says in words why it is disabled, D-38); springs by library (our
springs, where any, are CSS `linear()` curves, no framer-motion). Held
for the live preview: closing a capture back to its origin rect, and
choreographed layout shifts on the canvas.

### D-43 · Canon the product is the site; the skills become its gallery — 2026-09-02
Closes the two calls left open on the direction page. One: the site and
the app share one visual language (D-36's), so the gallery pages are
restyled to it rather than kept as a separate look. Two: now, before the
alpha, as a token-level pass. The reason both resolve the same way is a
change of centre: "the skills live within Canon instead of being the main
site." The homepage becomes the product landing (the book-cover hero, the
install block, a UI preview, sign-up), and the skills gallery, kits, and
router move to a section of that site. D-01's original argument (the
gallery's subjects supply the colour) still holds inside the gallery
section; the frame around it is now Canon's. Supersedes the "site stays
its own look" half of D-18 and the open question in D-36.

### D-44 · Held: the command palette is how a person runs things — 2026-09-02
James: a Cmd+K menu to search prototypes and skills, frosted glass in
the Apple manner, motion that feels finished. Held and sequenced behind
`canon serve`, because a palette over a static file has nothing to run.
Once the dashboard is a local app, the palette is the single surface for
"go to a prototype", "open the record on a topic", and "run deter on
today-ring", which makes it the concrete form of D-20: a person triggers
every skill run, by typing it. Design notes for when it is built: the
blur is the one permitted elevation, borrowed from Apple's frosted
sub-nav, and nothing else in the product blurs; results are grouped
Prototypes / Record / Skills / Commands, arrow keys and Enter, escape
closes; motion under D-42's discipline (one curve, 120 to 400ms, transform
and opacity, reduced-motion static). Evidence: zero field voices; this is
a navigation affordance, not a feature, and it earns its place by making
skill runs fast rather than by being asked for.

### D-45 · Held: bring your system in, and check the prototype against it — 2026-09-02
James: could a person bring their design system and see how a prototype
differs from its tokens and components, and could Storybook be the way
in. Held, and it turns D-31's one-way bridge into a two-way one. In:
read the team's tokens (CSS custom properties, a Style Dictionary or
Tokens Studio JSON, a Figma variables export) and its component
inventory (a Storybook build's `index.json` or the stories on disk, read
only, no server) into the project record. Check: a review run, deter's
shape, that reports where the prototype uses values not in the token set
and where it hand-rolls a component the system already has. Raster's
method generalised from the grid to the whole system: derive the unit,
name the values that break it. Out, later: D-31's promotion, a component
proven in a prototype graduating into the system as a PR. Sequenced with
the `system` contextual skill, behind assumption 3, since the check is
only worth running if review findings get acted on. Evidence: two
adjacent voices, a possible pattern said aloud. P-15, an agency hearing
"the final output in code" alongside design-system work; and a published
design leader (entry 2026-09-02-agent-ready-design-system) describing
the drift check and promotion-by-PR from the buyer's seat, with the
correction that tokens alone miss composition and behaviour, so the
check must read patterns and templates too.

Refused: physics piles and the radial-timeline unroll. Both are
beautiful and both are marketing-page spectacle; a tool people open
daily cannot spend attention that way.

Timing discipline when it is built: one shared easing curve, durations
between 120ms and 400ms, transform and opacity only, every effect inside
a `prefers-reduced-motion` guard. Dialed in one pass, never per feature.

### D-46 · Proposed: Canon is an MCP server, never a model client — 2026-09-03
James: should this connect to an MCP server, or let people use their LLM
of choice inside it, keeping things private and self-hosted. The split:
Canon exposes what it knows as a local MCP server over stdio (prototypes,
families, the record, entries, comments, captures, and a skill's
assembled context), so any client the person already uses connects to
it with their own model and their own credentials. Canon never holds a
model key and never calls an inference API; "your LLM of choice" is
answered by the client, not by a settings page. Stdio means no port and
no network, so D-41 holds by construction, and a run still starts with a
person (D-20). Built from the same modules as the CLI behind a JSON-RPC
loop on Node built-ins, so the zero-dependency rule survives. Sits beside
`serve` in the ranking as the second door; the palette's "run deter on
today-ring" and a Claude Code request with Canon attached are the same
call. Evidence: two adjacent voices use MCP in their workflow already
(P-05, P-09, Figma's). Awaiting James's yes.

### D-47 · Proposed: lath, a wireframe skill fed by the system's own kit — 2026-09-03
James: a Canon wireframe skill for low-fi prototypes, Canon's theme as
the default, with default components drawn from the design system to
cut tokens and speed concepting, not covering everything. Name proposed:
`lath`, the thin strips under plaster, structure before finish, one word
in the craft register. It writes a single self-contained HTML wireframe
in the wireframe theme (D-37: pure black on white, one stroke weight,
solid black for anything actionable, red only on numbered annotation
pins), on the 8px unit raster established, composed from a small kit
rather than invented each time: title bar, sidebar, button ladder,
field, chip, card, list row, stat, table, sheet, empty state, pin. Real
copy in the voice, never lorem; states listed beside each screen. Three
modes: sketch from a brief, revise one thing, annotate with pins. The
output is a file, so it can be a branch, a capture, and a commented
thing like any other prototype. Sequencing: it is the first consumer of
the split-files system (registries plus one file per component), so its
kit is those component files in their lowest-fidelity form, and it
earns the garden its first reader. Evidence: none in the field for a
wireframe tool as such; it serves the practice's own speed and the
system's adoption, and it is cheap.

### D-48 · Values are settings; structure is not — 2026-09-03
James: staleness should be a user setting, two weeks is too short, and
teams decide how they organise their own things; Canon recommends. The
principle, which keeps D-26 intact: any number or name a team could
reasonably hold differently is a setting with a recommended default;
anything that makes the record trustworthy is structure and has no
switch. Settings, in `.canon/config.json` and therefore shared by the
team: staleness thresholds (new defaults: quiet at 30 days, stale at
60), the audit cadence (default 90 days: `canon audit` lists what has
gone stale and asks keep or archive, person-triggered, with a due line
on the dashboard rather than a timer), the record directory, the prefix
for prototypes Canon creates, the patterns listed last as likely tooling
(`worktree-agent-*`, `dependabot/`, `renovate/`), the default branch
override, family roots, per-prototype thumbnail paths, capture viewports
and browser path, what a guest export includes, and the project lexicon
the copy skill reads. Personal, not shared, in a gitignored local file:
theme, last view, collapsed panels. Not settings, ever: Said, Meant,
Decided kept apart; the evidence bar at one, two, three; pseudonymised
intake; one file per comment; read-only git; nothing leaving the
machine. Rejected: a preferences screen that reaches into structure,
which is D-26's configurator wearing a settings icon.

### D-49 · Authorship travels with the skills; tool attribution never does — 2026-09-03
James: "My skills, if used elsewhere, should hold attribution, no?" Yes,
and it is the mirror of the no-watermark rule. That rule bans crediting
the tools; this one requires crediting the author, because MIT says the
copyright notice goes with every copy and an installed plugin is a copy.
So: every SKILL.md carries `author`, `source`, and `license` in its
frontmatter, every plugin directory carries its own LICENSE with the
notice (the root file does not travel on install), and a test fails the
build if either is missing. Found in the same check: three skills had a
license line and no author, one had neither, and no plugin shipped a
LICENSE, which for a project that hides other people's unlicensed work
(D-05) was the wrong place to be lax. The raster and lath branches take
the same fields at merge.

### D-50 · Typography: no widows, no orphans, one thought per line — 2026-09-03
James, reading the deck: no widows or orphans, and when a headline
carries two thoughts ("Less, but better. Then checked by a machine.") the
second starts on its own line. Two rules, both checkable, added to the
copy system beside the voice rules. One: a sentence boundary inside
display type is a line break. Headlines are authored with the break in
place, never left to the measure, so a thought is never split by the
viewport and two thoughts never share a line. The lint flags any
heading or display string that contains a sentence end followed by more
text and no break. Two: no widows and no orphans. Headings and display
strings take `text-wrap: balance`; body, list, quote, and table text
take `text-wrap: pretty`, which keeps a last line from being one word;
where a browser lacks it, the last two words of a display line are
joined with a non-breaking space by the same lint. Applied today to the
two decks and the direction page; queued for the site, the CLI
template, and the lath kit, so every surface Canon writes text onto
carries the same two rules.

### D-51 · Proposed: analytics about the work, never telemetry about Canon — 2026-09-03
James: analytics would be cool, pointing at Carbon Charts' analytics
instrumentation (charts that emit events consumers can wire up). Two
things wear the word, and D-41 decides between them. Analytics about
the team's own work is in: prototypes opened and retired over time,
entries per week and by topic, the open ratio, staleness trends, review
runs and whether their findings changed a decision, all computed from
files already in the repo and drawn in the monochrome chart language.
It is a view on data Canon already holds, so it ships with the
dashboard's Overview once there is enough history to draw, rank 7
tier. Telemetry about Canon's own usage, sent to us, is out for the
alpha and the beta: nothing leaves the machine, and the record replaces
it, since testers tell us what happened in their own words. If usage
data is ever wanted, it is opt-in, person-triggered (`canon report
--share`), aggregated, and shown in full as the JSON it is before
anything is sent; never a background beacon. Carbon's pattern is kept as
the instrumentation shape: the dashboard's own charts emit named events
locally, so a team can wire them to whatever they run, and Canon wires
them to nothing. Evidence: none in the field for either; the local kind
serves the PRD's alpha metrics, which were always going to need a chart.

Read from Carbon's text, 2026-09-03: an events service on the chart
(`chart.services.events`), named events with a `detail` payload
(`legend-item-onclick` with the toggled series, `bar-click` with the
datum, `show-tooltip` with the data, `render-finished` with the time
it took), consumers subscribing with `addEventListener` and removing
their listeners on teardown, and high-frequency events debounced before
they reach any platform. Canon takes the shape and inverts the example.
Carbon's sample initialises Amplitude with an API key inside the app;
Canon ships the events service and no SDK, no key, no destination. The
wiring, if a team wants one, is their own file that Canon never reads,
pointed at whatever they run. `render-finished` is kept for Canon's own
use, locally, because a chart that takes too long to draw is a defect
we can measure without telling anyone.

### D-52 · Proposed: the brand line — 2026-09-03
James: "Canon. Good design is needed more than ever." Two sentences,
the second a belief rather than a feature, which is what a brand line
is for. It sits beside the product line, not instead of it: the product
line ("prototypes in one place, feedback that becomes evidence") does
the work in the install block and the pitch; the brand line takes the
closing strip, the site footer, and the top of the principles page. It
passes the voice: no dash, no exclamation point, the period after the
name doing the pause. The echo of Rams's "good design is" is
deliberate and unattributed because the words are James's; before it
ships publicly, check whether Rams said something close in an
interview, and if he did, render and credit it exactly (D-14).

### D-53 · The type scale: nine named steps in rems, leading on the raster — 2026-09-03
James, reading the site: is a 13px size odd, and are we using rems.
The audit: twelve pixel sizes in the restyled site (10, 11, 12, 13, 14,
15, 16, 26, 28, 30, 34, 46), `text-[13px]` alone 137 times, no scale,
and the CLI template inheriting the same habit. Three sizes one pixel
apart were doing one job. The scale, named, in rems, with line height
a multiple of 4px so text sits on the raster:

| Step | Size | Leading | Job |
| --- | --- | --- | --- |
| label | 0.6875rem (11) | 1rem (16) | mono, uppercase, tracked 0.16em |
| small | 0.875rem (14) | 1.25rem (20) | metadata, captions, table cells |
| body | 1rem (16) | 1.5rem (24) | running text |
| lead | 1.125rem (18) | 1.75rem (28) | intros, card summaries |
| title | 1.375rem (22) | 1.75rem (28) | section titles, weight 500 |
| display-sm | 1.75rem (28) | 2rem (32) | page titles, weight 200 |
| display | 2.125rem (34) | 2.5rem (40) | weight 200 |
| display-lg | 2.875rem (46) | 3rem (48) | weight 200 |
| hero | clamp, fluid | 1.0 | the cover treatment only |

Units: rem for size so the scale follows the reader's root setting; rem
multiples of 4px for leading; em for letter spacing so it scales with
the step. Pixels appear nowhere in type. 13 and 15 collapse into small;
10 and 12 collapse into label or small; 26 and 30 collapse into
display-sm and display. Defined once as Tailwind theme tokens
(`--text-small`, `--text-small--line-height`, and so on) so the
utilities are `text-small`, never `text-[13px]`, and a test fails the
build on any bracketed pixel size. Applied to the site, the CLI
template, and lath's kit; raster's read treats the scale as the type
scale it reports.

### D-54 · Orange belongs to the reader: selection and the cursor — 2026-09-04
James, on the default blue selection over warm grey: use the orange, and
break the illustration-only rule on purpose, because orange is already
the annotation hue. That is the argument, and it holds: D-37 kept hue
out of the chrome; a selection and a cursor are not chrome. They are the
reader's marks on the page, which is the same thing a comment pin is.
So the rule is now: **the interface stays monochrome; orange is read by
illustrations and by the reader's own marks, and by nothing else.**
Two readers today. Selection: orange ground, near-black text on both
themes, because ink on orange holds 6:1 and paper on orange would not.
The dot cursor on the marketing pages: 9px, growing to 24px over
anything pressable in 220ms on the shared curve; hidden on touch and
coarse pointers; the native caret kept over fields; the native cursor
restored under forced colours, where the dot's fill would be replaced
and the reader left with nothing. The product preview keeps the pointer
it already has, because a screen a person operates is not a page they
read. Built on `site-pass` (555d4ea).

Same day, James, on the audit's cursor finding: the dot stays, and
disregard the stylesheet's argument. So the pointer hand now means one
thing, this click leaves the page. Links get it; buttons, toggles, and
disclosures keep the arrow (cc93498).

### D-55 · Proposed: the site carries our own skills, the gallery is held — 2026-09-04
James: unsure the gallery or the kits are needed any more; would rather
highlight the skills we have developed. Taken as far as the homepage:
its skills section now lists only the skills whose author is Canon's
(deter, graft, strata today; raster and lath at merge), with the MIT
line and D-49's attribution note, and stops sending people to the
gallery or the kits. The gallery routes, the kit routes, the nav's
Skills link, and the footer's Submit link still exist, unchanged, so
the call is reversible until it is made. Also from this pass: no email
address on the site; "Talk to us" goes to the alpha page and the
sign-up's fallback is a GitHub issue. Held decision: remove the gallery
and kits from the IA entirely, which retires two hundred-odd tests and
the marketplace plugin, or keep them as an unlinked archive. James to
call it.

Also filed today: a review of the site against detail.design's
interface-details skill, in docs/AUDIT-DETAIL-2026-09-04.md. Two of its
findings are decisions rather than fixes: the pointer cursor on buttons
(the file argues for it, the skill and D-42 against), and one noun for
the record, which the site currently calls Record, Feedback, and
Research in three places.

### D-56 · Index asks which branches belong together, once per branch — 2026-09-09
Canon indexed its own repository for the first time (config committed on
this branch, 78ba0b0): 27 branches, and every family had to be typed
into a file, because the grouping question only fired on the run where a
person picked branches by number. `--all`, the single-branch shortcut,
and every later run skipped it. James: fix that, index should ask.

The rule now: every selected branch that path structure leaves alone is
offered once, whichever way the selection was made. A person who answers
Enter has answered, so the branch is recorded in config as `leftFlat` and
not asked about again; a branch that arrives later is offered on its
first run; a branch other branches were grouped under is a root and is
never offered as a stray. `canon index --group` reopens the question for
all of them. Without a terminal the run says how many have no family
and how to name them, and does not fail; `--group` without a terminal
refuses and points at `--family`. Built test first on `cli-families`
(e617ec3, 430ef58), 287 CLI tests, installed from the tarball and run
against this repository: five strays offered, four roots left alone.
Follows D-48: leaving a branch flat is a choice, so it is kept.

### D-57 · Serve, comments, and capture, built; two things the first run taught — 2026-09-09
James, on a finding from a client website prototype: comments are
still not how we want them; scope a quick fix. Two slices on Sonnet the
same afternoon, each about an hour, then the flow canvas dispatched from
their merge. `canon serve` draws the dashboard on localhost only and
takes a comment by POST; each comment is one file in `.canon/comments/`,
committed, in the shape the PRD proposed on 2026-09-03; the dashboard
gained a Comments section with the disc-and-corner marker and a
composer that only appears when served. `canon capture <branch> [url]`
remembers the URL in config under `previews` and asks the Chrome on the
machine for a 1280-wide picture into `.canon/captures/<branch>/<date>.png`,
which the dashboard shows with its date. Both installed from the tarball
and run against this repository.

The first real run taught two things, both fixed test first the same
hour. One: a comment is filed against a branch, and most branches are
variants, so the family page said "no comments" over a row that said
"1 comment". A family's Comments section now reads across all its
branches, names the branch on each row, and lets the composer choose the
branch. Two: the same logic held for captures, which were looked up by
family root only; each branch now carries its own capture and the family
lifts its root's, else the newest. And a page that fades in on load was
captured mid-fade, so the browser is given a virtual time budget before
the picture. The lesson under both: a family is a view, a branch is the
thing, and anything filed is filed against the thing.

### D-58 · The CLI is the engine, the served dashboard is the surface — 2026-09-10
James, after a day of `canon capture <branch> <url>`: is there a way to
automate this from the dashboard; "I don't want the user to have to do
a bunch within their CLI, even though we've made it simple for them."
The rule: every command stays, because a script and a person at a
terminal both need it, and `canon`, `canon --help`, and `canon -h` all
print the commands. But anything a person does more than once has a
control on the served dashboard that runs the same code path through a
local POST route: the preview URL, the capture, the comment, the
connector, the layout, and in time the selection and the grouping. The
static file from `canon open` shows the same page with the controls
replaced by one line saying to run serve. This is D-44's argument made
general before the palette exists: a person triggers everything, and
the place they trigger it is the page they are looking at. First
applied in the live comments slice (`POST /previews`, `POST
/captures`, the URL field and Capture button on every branch row).

### D-59 · Deter becomes Prune — 2026-09-10
James asked whether Deter had been renamed; it had, once, from dieter
(D-14). Reading the DOC essay on perspective, which names exclusion as
the core act of design, the name came up again. Deter is a verb in a
family of nouns, and the wrong verb: to deter is to discourage, and the
skill removes. The shortlist held plane, adze, rasp, pare, tare, pith,
kerf, prune, pumice, winnow. James chose **Prune**: cutting for the
health of the plant, and the natural partner of graft, so the two skills
read as one orchard. The skill's line stays "less, but better," quoted
correctly; the Rams hat tip moves from the name to the epigraph. D-14's
rule holds: the old URL redirects, the old plugin name lands somewhere,
and nothing that installed as deter breaks without a message saying
where it went. The rename is one pass across the plugin, the gallery
entry and its preview, the kits, the router, the demo data, the site
copy, the tests, the colophon, and this file's own references, which
stay as written since they are history.

### D-60 · Color earns one flat block, never two — 2026-09-16
James, looking at three references (a District 9 product screen in
solid orange, the Paris Olympics ticket in solid blue, Principal
studio's site in solid orange): liked the blue, liked the orange, and
set the rule before picking either. A single saturated color, per
piece, may fill one full block: a section, a card, a printed page,
never a texture or a tint. Reversed type sits on top at full contrast.
Everything outside that one block stays monochrome, and a composition
never carries two blocks in two hues at once. This extends D-01's
frame-and-subject split rather than loosening it: the block is now
allowed to carry structure (a stat, a section) as well as illustration,
but the boundary is exactly as strict, one block, one color, drawn
once. Which color, orange or blue, stays open per piece; the rule does
not choose for either.

### D-61 · Held: a machine-installed app, prototypes from anywhere on disk — 2026-09-16
James, pointed at Pica (pica.joshpuckett.me, Josh Puckett's macOS font
manager): could Canon work the same way, installed on the machine
rather than scoped to one repository, managing prototypes from whatever
directories they actually live in. Pica's shape is exact: a sidebar of
collections sourced from watch folders anywhere on disk, not one
folder picked at setup, with a live specimen preview as the main pane.
Read onto Canon, that is prototypes as the sidebar's items instead of
fonts, a family/collection structure that can span repositories instead
of stopping at one, and the dashboard's own rendering standing in for
the specimen. This is a real architecture fork from what exists today:
`canon init` scopes one `.canon/` to one repository, and everything
downstream, prototypes, the record, comments, assumes that one root.
A watch-folders model has no single root at all.

James named the cost himself before I could: commenting would not
survive the move as it stands. A comment today is a write into one
repository's own `.canon/comments/`, and the share flow (`canon serve
--share`) proxies one repository's one preview URL. An app spanning
many repositories has no single answer to which repository a comment
belongs to, or what `--share` even points at, until that is designed,
not assumed away.

Worth naming: Josh Puckett is not a new voice here. DialKit, his other
tool, is already in the record (entry 2026-09-10-iteration-and-dialkit)
as the making-side adjacency to Canon, one step earlier in the process
than Canon's own review. A second of his tools landing as a genuine
architecture question, not just a style reference, is worth noticing
as its own small signal, not a pattern (one voice), but not nothing.

Held, not scoped, at James's own request: revisit before deciding
anything, specifically the commenting and sharing question, which is
the part that does not survive a naive port.

### D-62 · Two shapes: the full-rounded pill is the action, the rect is utility — 2026-09-16
James, confirming out loud what the Canon Visual Direction canvas
already drew: full-rounded buttons hold up fine against the monochrome
system, yes. Promoted from that canvas to a numbered decision since it
was being asked as a live confirmation, not a hypothetical. The pill is
the action grammar, borrowed from Apple's system where the full radius
is itself the click signal, primary in solid ink rather than any
accent color per D-01. The less-rounded rect stays utilitarian, filter
chips and selection controls, never the thing a screen wants a person
to press. Two shapes, not one default and not a spread of radii: which
shape a control uses says what kind of control it is before its label
does.

### D-63 · Held: adopt Denis Stritar's own skill set into Canon's workflow — 2026-09-17
James, after reviewing the "Who's Using What" skill-census artifact: whether to
actually start using Denis Stritar's own 8 skills (ia-evaluation,
token-naming, instrumentation-plan, agentic-ui-review, dark-pattern-review,
pre-handoff-review, product-design-review, ux-research-workflow — the
"Original to this repository" entries in his catalog, ironically the
least-starred source in the whole set at 0 stars) as part of Canon's own
process: ia-evaluation for testing dashboard/site naming, token-naming to
formalize the confirmed 6-token palette, instrumentation-plan before any
telemetry work, agentic-ui-review as a possible seed for the AI-interaction
review-kit gap (see the 2026-09-17 "39 principles" finding), dark-pattern-review
and product-design-review as standing self-audits of Canon's own marketing
site and dashboard, ux-research-workflow to formalize the ad hoc Strata
research passes.

Held, not scoped, at James's own request ("let's hold, roadmap it"): no
skill in this list is adopted yet. Revisit once the immediate client
audit and the Canon self design-debt-audit (run the same day) are done and
there's real evidence about whether this workflow is worth adding.

### D-64 · No mark reconfirmed; white-label logo held for later — 2026-09-18
James, on seeing the current lined-circle mark rendered at scale: too
literally Dieter Rams, the Braun dial read directly rather than a
sibling of it. Three replacement concepts were explored (a branch-fork
mark, a measuring-rule mark, a clipped-diamond seal) and a favorite
emerged — the fork, refined toward a dual reading as an open book, since
its trunk-and-two-arms shape already reads as a book's spine and pages.
Then James cut it outright: "no logo mark. just the name."

This is not a new call so much as D-39 reasserting itself after a real
attempt to overturn it: D-39 (2026-08-31) already put the wordmark alone
in the lockup and kept the lined circle only as a mark "where one is
needed" — a conditional that today's exploration tested and closed. The
existing vertical `canon`/`design` wordmark stack on the homepage already
satisfies "just the name"; no new construction is required.

Same conversation, James floated a later idea: once Canon itself carries
no mark, a company or user running their own instance could put their own
logo in its place — white-label. Held, not scoped, explicitly deferred
("later"). Worth noting only that going wordmark-only for Canon's own
identity is what leaves that slot genuinely empty rather than occupied,
which is the precondition that makes a future white-label swap clean
rather than a retrofit.

### D-65 · D-44 un-held: the command palette ships with the app pass — 2026-09-24
James: "yes un-hold D-44." D-44 (2026-09-02) held the Cmd+K palette
behind `canon serve`, because a palette over a static file has nothing
to run. Serve shipped on 2026-09-09 (D-57) and every repeated action now
runs through a local POST route (D-58), so the precondition is met and
the palette becomes the single surface for "go to a prototype", "open
the record on a topic", "capture this branch", which is D-20 in its
purest form: a person triggers everything, by typing it.

Sequenced into Phase 2 of the plan formed 2026-09-24 (the dashboard as
an app), after the token block is derived from `global.css` rather than
copied, so the palette is built on tokens that cannot drift. Design
notes in D-44 stand unchanged: the blur is the one permitted elevation
and nothing else blurs; results grouped Prototypes / Record / Skills /
Commands; arrow keys and Enter; Escape closes; motion under D-42 and
the frequency gate (the palette opens and closes instantly, since it is
a keyboard action run many times a day).

Evidence at un-hold: still zero field voices asking for a palette by
name, as D-44 said. What changed is the surface underneath it, not the
demand. The adjacent evidence is P-48's "some visual library in Claude
Code that lets you see all your projects" (entry
2026-09-24-claude-code-visual-library) and the six-account pattern that
the handoff is a branch (entry 2026-09-24-handing-off-claude-design-to-
developers): both are jobs a palette makes one keystroke.

### D-66 · Third-party skills are installed by reference, never committed — 2026-09-24
Canon needed Jakub Krehel's `better-*` suite available in this project: the
plan written the same day ends with a `better-interface` review of the
generated Graft page, and `variant` and `break` are named in the Phase 2
plan for the prototype card. The obvious move, copying his SKILL.md files
into `.claude/skills/` and committing them, is the one thing the seventh
standing principle forbids, in the exact words that name this case:
index and annotate other people's work, never store, redistribute, or
overwrite it, and it applies to skills as well as repos. D-15 says the same
thing as architecture (no code storage) and D-26 refuses the bundle-hosting
shape of it.

The resolution was already in the repository, because it is how Canon
distributes itself. `jakubkrehel/skills` ships a marketplace manifest,
`.claude-plugin/marketplace.json`, publishing eleven skills as the
`interfaces` plugin under MIT, copyright 2026 Jakub Krehel. So:

    claude plugin marketplace add jakubkrehel/skills
    claude plugin install interfaces@interfaces

Installed at user scope, nothing entering this repository, the author's own
LICENSE and frontmatter travelling with every file, which is D-49's
attribution rule satisfied by construction rather than by care. The same
two commands are what Canon's own site tells people to run for Canon, so
this is not a special case invented for a dependency, it is the mechanism
working in the direction Canon already pointed it.

The standing rule, then: a third-party skill Canon wants to *use* is
installed by marketplace reference or sits in `~/.claude/skills/`, outside
any Canon repository. A third-party skill Canon wants to *talk about* gets
a gallery entry, which is already read in full, license-checked and
hand-written (D-02, D-05). Neither path ever puts someone else's SKILL.md
under Canon's version control. Where a skill publishes no marketplace and
no license, it is neither installable nor indexable, which is the same
answer the devouringdetails sandbox got the same day.

### D-67 · Two licences: the skills stay MIT, the product goes source-available · 2026-09-28
The worry was concrete: someone clones Canon and builds their own version for
their company as a head start. MIT permits exactly that, with nothing owed back
but a copyright line, so the licence in place invited the thing it was supposed
to guard against.

Checked before deciding, because the cost of changing a licence rises with
every user. The repository was public under MIT, two months old, with zero
forks, zero stars, and the CLI never published to npm. Sole copyright holder,
403 commits, one author. Nothing third-party is vendored: the gallery is
metadata and links, the CLI has no dependencies. So every option was still
open, and this was the cheapest moment it would ever be.

Storybook was the reference case and it argues the other way. It is MIT with
91,167 stars and 10,469 forks, and even Chromatic's client, the paid product's
own CLI, is public and MIT. None of those forks is a competitor, because what
you pay for is a server, which a fork cannot copy. That model does not transfer
here. D-26 already refuses hosting as a shape, on the grounds that it inverts
the curation moat and adds legal exposure, and Canon runs no server for anyone.
With no service to hide the value in, the licence has to do the work a moat
would otherwise do. HashiCorp is the counter-example in the other direction. It was
permissive for years, switched to BUSL in 2023, forked into OpenTofu within
months. Loosening a licence later is easy; tightening is what gets you forked.

Decided: `plugin/` stays MIT, everything else takes FSL-1.1-ALv2. The split
follows what each part is for. Skills exist to be installed, copied and
adapted, and they are most of the marketing; restricting them works against
their only purpose. The CLI and the site are the product. FSL permits reading,
running, modifying and internal company use, and forbids a Competing Use, which means
shipping something that substitutes for Canon. Every version converts to
Apache 2.0 after two years, so this is a delay rather than an enclosure.

Two things this does not settle. FSL is not OSI-approved open source, which
some people and some registries treat differently, and that sits a little
oddly against a gallery that curates MIT work. And the licence text, especially
if commercial exemptions are ever sold, wants a lawyer rather than a careful
reading.


### D-68 · D-45 un-held: the drift check joins the alpha aperture · 2026-09-25

James, after a review of the record against D-12: go with un-holding D-45.
D-45 was held behind assumption 3, "the check is only worth running if
review findings get acted on." For this kind of review, the record already
answers that assumption, and it answers it more strongly than it answers
the annotation layer the alpha currently leads with.

Counted under D-12, one voice per thread:

- P-15, an agency on design-system work and output in code
  (2026-08-26-agency-design-in-code).
- A published design leader describing the drift check and promotion by
  PR from the buyer's seat (2026-09-02-agent-ready-design-system).
- The 2026-09-18-figma-ds-dont-touch-figma thread, counted once, with ten
  accounts inside it and P-29's "evals are must".
- The 2026-09-18-actual-ai-design-workflows thread, counted once: P-41
  built the check in-house and kept it.
- The 2026-09-24-handing-off-claude-design-to-developers thread, counted
  once: P-85 asks for the check's output as a spec.
- P-48, asking cold how to keep Claude consistent with the system
  (2026-09-24-claude-code-visual-library).

Six independent sources, a pattern. Spektral and Astryx
(2026-09-16-spektral-design-system-agent,
2026-09-16-astryx-agent-ready-design-system) are shipped products, not
voices, and are not in the count. On assumption 3 specifically: P-41 built
and kept the check, which is findings being acted on; the skeptics in the
2026-09-18 thread (P-21, P-31, P-37, P-39) argue against generation, not
against checking.

This revises D-35. The alpha is now three jobs, not two: a prototype
manager, a feedback facilitator, and a drift check. Survey, promotion
(D-31), Linear (D-33), and the other contextual skills stay sequenced or
held. D-31 stays held: the check reads the system; nothing is written back
to it yet. Scope for the check is in `docs/SPEC-CHECK.md`.

What would reverse this: alpha teams leaving check findings untouched,
neither fixed nor recorded as exceptions, over the first two weeks.


### D-69 · Counts name their threads · 2026-09-25

The same review found places where the record counted accounts inside one
thread as independent voices, against D-12's own caveat rule. None of them
changes a decision on its own, but three change how a decision should be
described, and one would have put an overstated claim on the homepage.

Restated:

- **2026-09-18-actual-ai-design-workflows.** P-41, P-43, and P-47 are one
  thread: one independent source, not "a pattern". The line "worth putting
  on the homepage" is withdrawn until a second thread says it.
- **2026-09-09-pinned-comments-via-serve.** Capture kept rank 1 "because
  five voices in the record built capture themselves." Those five are
  mostly the 2026-08-27 thread. Read across threads, captures landing on a
  shared surface has three threads behind it (2026-08-27,
  2026-09-18-figma-ds-dont-touch-figma, 2026-09-24-no-figma-where-do-decisions-live),
  which is a pattern at the thread level and borderline. The ranking stands
  as the maker's judgment, and says so.
- **D-21, the annotation layer.** Its evidence is one voice, P-12, inside
  the 2026-08-27 thread (2026-08-27-annotation-layer), plus the
  cross-thread capture reading above. It stays committed scope; its record
  now states its evidence at that size.
- **2026-09-24-handing-off-claude-design-to-developers.** "The handoff is a
  branch": six accounts, one thread. With 2026-05-21-when-designers-start-building,
  two independent sources, a possible pattern. D-24 is unchanged.

The rule going forward, as structure under D-48 (no switch): every count in
a Meant section gives two numbers, accounts and threads, in that order, as
in "six accounts, one thread". The evidence bar applies to the second
number.

Housekeeping found in the same pass: D-45's text carries two paragraphs
about motion ("Refused: physics piles…" and "Timing discipline when it is
built…") that belong to a motion decision, not to the system check. They
move to sit under D-42, unchanged.


### D-70 · The mark is the orange dot · 2026-09-28

James, after using it across the CLI, the app, and the site: the mark is an
orange dot. The logo is "canon" in ink with the o drawn as the dot. The dot
alone stands for Canon where the word doesn't fit: the first CLI hello
(a 10 by 10 dot grid in braille), later CLI lines, the favicon.

Supersedes D-64 ("no logo mark, just the name"). Amends D-54: orange stays
the reader's color for selection, pins, and the cursor, with one exception,
the mark. No field voices; this is the maker's call.

What stays true: the mark is never recolored by users (the white-label idea
D-64 held stays held), and it never grows beyond one dot.

### D-71 · Lath decided, with Canon's pin · 2026-09-28

James: Lath moves from proposed to decided. The kit is D-47's twelve parts,
pure black on white, one 1.5px stroke, solid black only for what can be
acted on, heights on the 8px raster.

One change to D-47: annotation pins use Canon's pin, #B83A00 with a white
number, instead of red, so a pin in a wireframe and a comment pin in Canon
read as one language. White on Canon orange (#FF4F00, D-78) measures about
3.3:1, too low for a small number; #B83A00 holds about 5.8:1.

Proposed, not decided: nine more parts (tabs, dialog, banner, mobile tab
bar, avatar, search field, loading skeleton, pagination, stepper), read one
file at a time from a registry so the count doesn't cost tokens. Evidence
for Lath itself: a possible pattern for a cheap place to sketch, two
threads (2026-09-18-figma-ds-dont-touch-figma,
2026-09-24-no-figma-where-do-decisions-live); one source for wireframes
first (P-42, 2026-09-18-actual-ai-design-workflows).

### D-72 · Help is a result group in the palette · 2026-09-28

James: documentation lives in ⌘K. Typing a question returns Help results
beside commands and prototypes; the answer shows in the preview pane with
the command that does it. Help entries are short Markdown files shipped in
the package, in the voice (D-38, D-50), so they work offline.

Revises D-44's result groups: Prototypes, Record, Skills, Commands, and
now Help. No docs site for the alpha.

### D-73 · Families are asked on the dashboard · 2026-09-28

The families question moves from the terminal prompt (D-56) to the served
dashboard's setup, per D-58. It appears only when branch names suggest
variants; branches already grouped by path are never asked about. Each
suggestion shows as one family with every member listed.

`canon index` stops asking. `canon index --families` keeps the question
for scripts and for anyone who prefers the terminal.

### D-74 · Serve watches branches; people start captures · 2026-09-28

While `canon serve` runs, it watches the repository's refs. A new branch
starting with `prototype-` appears in the list without re-running index,
and a static prototype is served from the branch's own files through git,
with no preview URL and no checkout.

What the watcher never does is run anything. Captures, checks, and dev
servers start when a person opens the prototype or presses the control,
per D-20. The empty-repo wireframe that shows a capture taken "on its own"
is corrected to capture on first open.

Reading branch files through git keeps D-15: nothing is copied out of the
repository.

### D-75 · Read only toward existing work; drop-in adds a branch · 2026-09-28

James: Canon never changes existing branches, commits, or history. It may
make one additive write, a new `prototype-` branch holding the files a
person brought in, and only after showing the exact git commands and
getting a confirmation. D-48's "read-only git" becomes "read only toward
existing work." This settles the conflict with D-22.

How drop-in works, so it needs no git knowledge:

1. The person drags a zip or a folder onto the dashboard. The page sends it
   to `canon serve` on localhost; nothing leaves the machine.
2. Canon unpacks it and reads what it is: an `index.html` at the top, or one
   folder down (exports often wrap everything in one folder); a
   `package.json` with a dev server; or neither, and it asks for the entry
   file.
3. It proposes a name from the zip or folder (`pricing-v3.zip` becomes
   `prototype-pricing-v3`), editable, and says what it will leave out:
   `node_modules`, build output, and OS files like `.DS_Store`.
4. It shows the commit it will make and asks once.
5. It writes the branch with git's plumbing commands, so the person's
   checkout, working tree, and uncommitted work are never touched. Nothing
   is switched and nothing is stashed.
6. The prototype appears in the list, and opens (and captures) when the
   person opens it (D-74).

Difficulty: moderate, not hard, because serve already runs beside the
repository. The one real cost is reading zip files with Node built-ins
only, since zero dependencies rules out a zip library: about 150 lines to
read the archive's directory and inflate each entry with `zlib`. Folders
dropped in a browser arrive file by file, which needs no unpacking.
Unknown until tested: the exact export shapes of v0, Claude Design, and
Figma Make.

### D-76 · The logo is a drawn lockup in Public Sans · 2026-09-28

James deferred the letterforms. The logo is drawn once as a fixed SVG, in
Public Sans at a heavier weight with the o as the orange dot (D-70), so no
surface depends on a loaded font. This keeps one family everywhere, per
D-36.

Check before drawing: if the code sets Instrument Sans anywhere, either
the code drifted from D-36 or a decision is missing from the log. Resolve
that first.

### D-77 · The alpha is invite only · 2026-09-28

James: the alpha is invite only, with a waitlist. This revises how D-41
ships the alpha, not what it is: still local, still no account.

- A public npm package can't be gated, so the alpha installs from the
  private GitHub repository. Invited testers are added as collaborators and
  run `npx github:<owner>/<repo> init`, which uses their own GitHub login.
  Free, and a real gate.
- The site replaces the install block with a waitlist form: email only,
  with the optional questions on the confirmation screen. The label reads
  Private alpha.
- The install command goes in the invite email, not on the site.
- npm publishing, and the public install block, wait for the open beta.
- Licensing is D-67's: Canon under FSL-1.1-ALv2, the skills under MIT.
  Invite only is about who gets support and a voice in the record.

Amended on filing, 2026-09-28: the draft said the code stays MIT. D-67,
decided the same day, set FSL for the tool and the site.

### D-78 · Canon orange is international orange · 2026-09-28

James, after comparing four strengths side by side: Canon orange moves from
#ED683B to #FF4F00, international orange. The old value read coral and went
soft on the warm paper ground.

| Role | Value | Contrast |
| --- | --- | --- |
| Canon orange: the mark, the one flat block, selection, the cursor | #FF4F00 | Ink type on it 5.3:1 |
| Pin: numbered comment and annotation pins, white number | #B83A00 | White on it 5.8:1 |
| Tint: selected rows | #FFE5D9 | |
| Orange text on the tint | #9A3200 | 6.2:1 |

White type never sits on #FF4F00 (3.3:1). The CLI's true-color dot becomes
`38;2;255;79;0`; the 256-color fallback becomes 202. Supersedes the
#ED683B sampled from James's screenshot on 2026-09-25.


### D-79 · Skills ship with Canon, and alone · 2026-09-28

James: Strata, Lath, Prune, and Graft install with Canon by default, and each
can also be installed without Canon. One source, three ways in: bundled with
Canon (`canon init` puts them in `.claude/skills/`, `--no-skills` opts out),
through Canon's Claude Code marketplace (D-66), and as a zip download.

The skills are public and MIT during the alpha while Canon stays invite only
(D-77), through a public mirror generated on each release. Each skill has its
own version and changelog; a Canon release bundles the versions it was tested
with. An update never overwrites a skill someone has edited.

### D-80 · Branch lanes are ink; yours is orange · 2026-09-28

James: every branch lane is ink, main heavier, and the branch the person is
on is Canon orange. Hovering a lane keeps it at full strength and dims the
rest to 20%. Lanes are told apart by position and label, never by color
alone.

Supersedes the four lane identity colors (slate, teal, plum, olive). Two of
them measured under 3:1 in dark mode, and a set of brighter replacements put
teal and magenta nearly on top of each other for red-green color blindness.
Extends D-54: the lane you're on is a reader's mark.

### D-81 · The first reveal may blur · 2026-09-28

James, after Devouring Details: on the website, and only for the one-time
load of a page, content may enter from a small blur (6px) and a short rise
(10px), over up to 640ms on a softer ease-out curve. Amends D-42, which
allows only transform and opacity and caps durations at 400ms. Everything
else in D-42 stands, in the site and the app. Reduced motion replaces it with
a plain fade.

### D-82 · Lath draws chat and apps · 2026-09-28

James: Lath has to work for any kind of app, not only websites. The kit gains
twelve parts for chat and apps: your message, agent reply, streaming, tool
call (closed and open), composer (idle and writing), suggestions, threads,
error, sources, and a phone frame with tab bar. Same rules as D-71. Amends
D-71's kit.

Lath is written with a capital L as a name, like Prune, Graft, and Strata.
Commands and paths stay lowercase (`lath@canon`).

### D-83 · The type scale gains 13 and 15 (proposed) · 2026-09-28

Proposed for James. The drift check run on the alpha boards found 13px and
15px used over 170 times, because dense app screens need a small meta size
and a UI body size that D-53 doesn't have. Proposal: add meta 13/20 and UI
15/22 to D-53. The alternative is moving all of it to 14 and 16.

### D-84 · The alpha first, then the hosted app · 2026-09-28

James: the local alpha is built and tested first, with its own website
(homepage with the waitlist, confirmation, skills overview, a page per
skill). The hosted app and its website come after, and whether that site
adds pages such as pricing is open. The hosted boards on the canvas are
parked and are not part of the alpha build.


### D-85 · The gallery retires; the site shows Canon's own skills · 2026-09-28

James: the curated gallery of other people's skills retires. The alpha site
shows Canon's own skills, Strata, Lath, Prune, and Graft, with the waitlist at
the root where the gallery was.

This completes a direction two earlier entries set. D-07 called the gallery
the credential behind the argument rather than the thing launched, and D-08
moved Canon from an aggregator to a practice that publishes its own skills.
The curation rules lose their subject and retire with it: D-02, D-03, D-04,
D-05, and D-06. D-66 still stands, because it governs how third-party skills
reach this repository for the work itself, which is unrelated to what the
site lists.

The gallery's entries, pages, and fetch script stay in git history. The live
site keeps serving until the alpha site replaces it in increment 3, so nothing
links to a blank page in between, and retired pages redirect to the skills
overview.

Hosting is not settled by this. The waitlist site has to stay public while
the repository goes private (D-77); see "Still open" in `docs/BUILD.md`.


### D-86 · The alpha builds in the existing layout, on vitest · 2026-09-28

The handoff for the alpha proposed `packages/canon/`, `skills/`, and `site/`,
and tests on `node:test`. Both change on filing.

The layout stays. `cli/` is the package and the dashboard, `plugin/` holds the
skills, and the site lives at the repository root. The plugin marketplace
points at `./plugin/*`, so moving the skills would break every install made
from it. `docs/PACKAGING.md` maps its layout onto these paths.

Tests stay on vitest, the runner for the repository's existing 949 tests
across 50 files. `CLAUDE.md` allows dev dependencies for tests, and moving the
suite onto `node:test` would change nothing a person using Canon can see.


### D-87 · The type scale gains 13 and 15 · 2026-09-28

James accepts D-83. Meta 13/20 and UI 15/22 join the scale in D-53. The alpha
boards already use both sizes over 170 times, so the build follows the
pictures instead of moving each one to a neighbouring step.


### D-88 · The dashboard gets a foundations slice before any new screen · 2026-09-28

Increment 1 gains a slice 0, ahead of the nine in `docs/BUILD.md`. It moves the
dashboard to the D-78 colours and splits `cli/src/template.html`, 4,422 lines
holding every style, screen, and script, into a stylesheet and one module per
screen. `CLAUDE.md` already describes the dashboard as plain HTML, CSS, and
JavaScript modules; this makes the code match the description.

Why now: every interface slice in increment 1 edits that file, so each would
read all of it and none could run beside another. Screens built on the old
colours would be built twice.

Done when every existing dashboard test passes unchanged, the dashboard looks
the same apart from the new colours in light and dark, and no module runs past
600 lines.


### D-89 · Slice 8 bundles three skills; Lath follows on its own · 2026-09-28

Lath is decided (D-71, D-82) and not yet written: nothing named lath exists in
the repository. Slice 8 bundles Strata, Prune, and Graft, and its installer is
built to take a fourth. Lath is its own piece of work on its own schedule, so
it does not hold back the tarball the testers get. Amends D-79's list for
increment 1 only.


### D-90 · The repository goes private before the first push · 2026-09-28

D-77 makes the alpha invite only, installed from a private repository. James:
make it private before any slice branch is pushed. Unless the account is on a
paid GitHub plan, this takes the curated gallery offline ahead of increment 3,
because GitHub Pages serves only public repositories on the free plan. D-85
already retires the gallery. Until the alpha site ships, Canon has no public
site.


### D-91 · Labels are sentence case · 2026-09-28

James: labels are sentence case, everywhere, in the product and on the site.
Supersedes the case in D-53's label step, which read "mono, uppercase, tracked
0.16em". The step keeps its size and leading, 11 on 16, and stays mono. Its
tracking comes down from 0.16em, a value that suits capitals only, and the new
value is set in the dashboard's tokens in slice 0 (D-88).

`CLAUDE.md`, filed the same day, stated the rule first ("Sentence case
everywhere. No uppercase labels, no decorative eyebrows") without a decision
behind it, while D-53 said the opposite. By `CLAUDE.md`'s own order of
authority the log wins, so the rule needed an entry. This is that entry.


### D-92 · Canon ships two fonts under their own licence · 2026-09-28

Slice 0 embedded Public Sans and IBM Plex Mono in the dashboard (D-88), so
Canon now ships third-party files: Latin subsets in woff2, under
`cli/src/dashboard/fonts/`. D-67 said "Nothing third-party is vendored",
which was true when written; this amends it.

Both fonts are under the SIL Open Font License 1.1, which allows bundling
fonts with software, commercial software included, as long as the licence
travels with them and the fonts are not sold on their own. The licence texts
ship beside the files. Neither shipped licence declares a Reserved Font Name.
Copyright stays with the Public Sans Project Authors and with IBM.

The fonts keep their own licence inside a directory otherwise under FSL
(D-67), which the OFL permits; `README.md`'s licensing table names them.


### D-93 · The dashboard's values live in one file · 2026-09-29

James asked whether the dashboard is a system or a set of custom pages. It is
a system: one page, one tokens file, shared parts. Colours and type were
already tokens after slice 0. Corners, spacing and motion were not, and
nothing stopped a raw value from creeping in. This entry closes both.

- **Corners.** 9, 11 and 14 stay the scale for surfaces. 7 and 5 join it as
  nested corners, from the concentric rule already in the tokens file: inner
  equals outer minus the padding. A pill is `--radius-pill`.
- **Spacing.** A scale named by pixel value: 2 to 16 in steps of 2, then 20,
  24 and 32, plus 3 for the chip's optical inset. Zero and a 1px hairline stay
  literal.
- **Motion.** The one curve from D-42 as `--ease`, and each duration in use as
  a token.
- **A test holds it** (`cli/tests/design-system.test.js`). A raw colour, pixel
  font size, pixel radius, raw spacing value, raw curve or duration outside
  `tokens.css` fails, and so does a `var()` naming a token that does not
  exist.

`docs/DASHBOARD-SYSTEM.md` lists the tokens and shared parts, and which to
reach for, so each new screen is assembled from them.


### D-94 · Prototypes are picked on the dashboard · 2026-09-29

James, choosing slice 3's scope: on first run, the question of which
branches are prototypes moves from the terminal to the dashboard's setup,
as boards A1 and A2 show. `init` says what it found and points at `serve`;
setup step 1 does the picking. `canon index` run by hand keeps its terminal
prompt, and `--choose` reopens it, for scripts and for anyone who prefers
the terminal. The same move D-73 made for families, one question earlier.

In the same answer: setup steps that depend on later slices (previews,
slice 5; design system, slice 6) join as those slices land, the empty
repository path starts with the agent prompt alone, and ⌘K ships with
commands and prototypes, its help articles following in increment 2.


### D-95 · New branches join; any prototype can be removed · 2026-09-30

James, choosing slice 4's scope: while `canon serve` runs, every new branch
joins the dashboard on its own, and a person can take any prototype off it
again. The watcher that notices them is D-74's: it reads refs and tells the
open page, and never runs anything.

Two readings recorded with it. Branches that look like tooling
(`dependabot/`, `worktree-agent-*`, the D-48 patterns) stay out, as setup
already leaves them unticked; they remain in Choose branches. And "remove or
archive" is one control for now, Remove from dashboard, undone by ticking the
branch in Choose branches; an archive view with its own history can come
with the record in increment 2.

Config keeps the branches a person left off as `leftOut`, so a branch is new
only until someone decides about it. A repository set up before this entry
gets `leftOut` once, when serve starts, from the branches it had left
unticked, so they do not arrive as new. The open dashboard updates in place.

Amended the same day, from the slice's review. New branches join wherever
Canon reads the selection, not only on the served page: `canon open`,
`capture` and `connect` use the same rule, so the dashboard and the
terminal never disagree about what is on it. A config from before this
entry, with no `leftOut` yet, is read as the stored choice alone until
serve records `leftOut`. Removing a prototype before anyone has chosen
saves what Choose branches would tick by default, minus that family, which
counts as making the first choice.


### D-96 · Static prototypes first; the entry is the page the branch changed · 2026-10-01

James, choosing slice 5's scope. Slice 5 serves a plain HTML prototype
from its branch through git (D-74) and takes its first capture when a person
opens it. The Previews setup step (board A4), Vercel previews read through
`gh`, and starting a dev server in its own worktree come as slice 5b, since
the dev server raises its own questions: installing dependencies, and
whether a worktree counts as writing to the repository under D-75.

A branch can hold more than one `index.html`. The prototype is the one the
branch changed since it left the default branch, the shallowest if it
changed several, falling back to a root `index.html`. This fits the agent
prompt's `prototypes/<name>/` folder and a repository whose own site sits at
the root.


### D-97 · Prototypes live at their own address · 2026-10-01

James, from slice 5's review. A prototype's own scripts must never act as
the dashboard. Served from the dashboard's address, they could call every
route Canon has: a capture page, with nobody watching, opened its own
review page and from there captured other branches and could have removed
prototypes or finished setup.

So the dashboard and the prototypes answer at different addresses, which
browsers treat as different sites. On one machine the dashboard is
`http://localhost:<port>` and prototypes are `http://127.0.0.1:<port>`.
With `--share`, prototypes get a port of their own beside the dashboard's.
Every route that changes anything answers only the dashboard's address,
except posting and resolving a comment, which the comment layer inside a
prototype needs. The capture browser is marked, and anything it sends
other than reading the prototype is refused, so an unattended capture can
never write even a comment.

### D-98 · A branch with no shared history counts every file as changed · 2026-10-01

James, from slice 5's review, answering the question filed in
`docs/PROPOSED.md`. A branch with no common history with the default branch
(an orphan branch, or any branch in a repository whose default branch has
no commits yet, which is what Canon's own first-prototype prompt creates)
has no point to measure changes from. Every file on it counts as changed,
so its prototype is the shallowest `index.html` anywhere on the branch.


### D-99 · Dev servers run in an exported copy; starting one consents to installing · 2026-10-01

James, choosing slice 5b's scope (board A4). A prototype that needs its dev
server runs in an exported copy of its branch: Canon reads the branch's
files through git and writes them to a cache folder outside the
repository, so nothing in the repository or `.git` changes (D-75). The
board's "separate worktree" would have written under `.git/worktrees`.

Choosing "Start it when I open it" is consent to install that prototype's
dependencies in the copy, with the package manager its lockfile names. The
install is a network read, and `CLAUDE.md`'s list of allowed reads now names
it. Canon says when it is installing, turns off npm's audit and funding
requests, and skips the install when the package has no dependencies. The
prototype's own install scripts run, as they would on the person's machine.

Preview deployments are found through `gh`, with the person's own login, so
nobody pastes a preview URL a deployment already knows.


### D-100 · The check reads token files and reports near misses · 2026-10-06

James, choosing slice 6's scope (SPEC-CHECK, check slice 1). Slice 6 builds
the engine: `canon check <branch>`, reading the team's tokens, checking the
rendered page and the branch's changed source, writing the report and
honouring the exceptions file, proven against Canon's own site. The
dashboard side (board A5's design system setup step, a Check button, board
A9's report screen) follows as slice 6b, once the findings are proven.

Tokens come from files only, and Canon never runs project code to read
them: CSS custom properties (which covers Tailwind v4's `@theme`), W3C
design token JSON, Style Dictionary, Tokens Studio, and a Figma variables
export. A Tailwind v3 theme lives in a JavaScript config, so it waits.

A near miss, by default, is a size within 2px of a token of the same kind,
or a colour within a CIEDE2000 difference of 3 of a token colour, roughly
indistinguishable side by side. Further off is a value outside the system.
Both thresholds are settings a team can change (D-48).


### D-101 · The check also reads a prototype's own variables, gradients and template CSS · 2026-10-07

James, answering three questions from slice 6's review. The check reads
three more places a value can hide:

- **A prototype's own custom properties.** A `var()` that points at the
  team's tokens is a use of the system. A custom property the branch itself
  defines in its changed files is checked like any other literal, and the
  finding names the definition's file and line, since a value renamed into
  a variable is still a value outside the system.
- **Gradient colours.** Each colour stop in `linear-gradient()`,
  `radial-gradient()` and `conic-gradient()` is checked as a colour of
  `background-image`, in both passes.
- **CSS in template strings.** The text of a template tagged `styled.*`,
  `styled(...)`, `css` or `createGlobalStyle` is read as a stylesheet, with
  each `${}` hole skipped.


### D-102 · Canon leads with browsing and organizing prototypes · 2026-10-07

James: Canon's first job is making a team's prototypes easy to find and
browse: every branch as its screens, states, versions, and the comments on
them. Better than GitHub, which shows the same branches only as code and
commits. The drift check stays in the product as a feature, not the headline.

Revises D-68, which made the drift check one of the alpha's three jobs and,
in practice, the lead of the pitch. Why: browsing works on the first run for
every team, while the check needs tokens to exist and be found, is the
hardest part to get right, and is the part most likely to be built by design
system vendors. The record's strongest evidence is for the drift problem, but
none of it asks for Canon to be the checker. Atlassian's design system team
names discovery as the unsolved part at scale.

The check moves from increment 1 to increment 2. The engine built so far
(D-100, D-101: tokens, matching, the source pass, exceptions and the report)
is parked on `alpha/slice-6-check` after its current fix round, as
increment 2's starting point; the rendered pass and the proof on Canon's own
site wait for it.

James wrote this as D-86 in another copy of the log; it is renumbered here,
with D-103 and D-104, because D-86 to D-101 were already taken.


### D-103 · Every prototype lists its screens and states · 2026-10-07

James: a prototype opens to a contact sheet of every screen, and every state
of each screen (default, empty, loading, error, and any others it declares),
each as a capture.

- Screens are found from the framework's routes, by following links from the
  entry page, or from Storybook stories.
- States are declared, not guessed: a short list per screen in the
  prototype's `canon.yaml`, usually written by the person's agent. Prototypes
  sketched with Lath get it for free, since Lath lists states beside each
  screen.
- A state is reached by a URL, a query parameter, or a Storybook story, as
  the list says. Captures are still taken only when someone asks (D-20, D-74).

This is slice 6 of increment 1 (board A8c).


### D-104 · Edits happen through the person's own agent · 2026-10-07

James: people should be able to use the AI of their choice to act on
feedback. Canon hands the work to their agent; it never calls a model itself,
which keeps D-46 and keeps code from leaving the machine through Canon.

- Every comment has "Send to your agent," which copies a prompt with the
  comment, the screen, the state, and the capture's path.
- The read-only MCP server (D-46) joins the alpha, so an agent can ask Canon
  for a prototype's open comments, screens, and states, and fix them. This
  accepts D-46, which was proposed.
- The agent edits the branch. Canon notices the new commit, offers a new
  capture, and the comment's author marks it addressed.

Canon stays read only toward existing work (D-75).


### D-105 · Every prototype has an ID, an owner, a status and a linked issue · 2026-10-07

James, in `docs/BUILD.md` of 2026-10-07 (slice 10), citing it as D-84 from
another copy of the log; recorded here from that wording. Every prototype
has a stable ID that survives a branch rename, an owner, a status
(exploring, in review, decided, retired), and an optional linked issue (a
Jira or Linear link), stored in `.canon/` and editable on the prototype
page.


### D-106 · Slice 8 bundles all four skills and gets a Skills screen · 2026-10-07

James, in `docs/BUILD.md` of 2026-10-07 (slice 8, board A10). `canon init`
installs Strata, Lath, Prune, and Graft, so Lath ships with the others.
This revises D-89, which had Lath follow on its own. The Skills screen
mirrors `canon skills` and `canon skills update` (D-58): each skill's
version and status, how to use it, update, compare an edited skill with the
new version, and install one that was skipped.


### D-107 · canon.yaml lists screens and their states by URL; slices get an appetite · 2026-10-07

James, choosing slice 6's scope (board A8c). A prototype's `canon.yaml`
sits at its branch root and lists screens, each with a name, a path and its
states:

```yaml
screens:
  - name: Cart
    path: /cart
    states:
      empty: "?state=empty"
      error: /cart/error
```

Default is the screen's path itself. A state is a query string added to
that path, or a path of its own. Canon only loads the URL; making the URL
show the state is the prototype's job, usually done by the person's agent.
Canon reads this one shape itself, with no YAML dependency. Where the file
and discovery disagree, the file wins.

Screens are also found without running anything: links followed from a
static prototype's entry page and its other HTML files, and file-based
routes for Next.js, Astro, SvelteKit and Nuxt. Storybook waits for
increment 2.

The screens and states grid lives on a minimal prototype page: a header
and the Capture, Live and Screens switcher. The rest of board A8 waits for
increment 2.

Slice 6 gets an appetite of two weeks of agent work. What does not fit is
cut back to the "done when" and written into the plan's parked list, not
extended. Whether every slice gets one stays open in `docs/PROPOSED.md`.


### D-108 · Drop-in writes a folder on a branch from the default branch · 2026-10-07

James, choosing slice 7's scope (boards A11, A11b, A2b). A dropped zip or
folder becomes one commit on a new `prototype-` branch: the default
branch's tree plus the dropped files under `prototypes/<name>/`, parented
on the default branch, so the branch's diff is only the new folder and the
static entry rule (D-96) finds its page. A wrapper folder (exports often
put everything in one) is stripped. An empty repository gets a first
commit holding just that folder.

The commit is written with git's plumbing and a temporary index outside
the repository, so the person's checkout, index and working tree are never
touched (D-75). The dialog shows the exact commands, in order, with the
real names; the ref is only ever created, never moved. The author is the
person's own git identity; Canon has none of its own (D-49).

Drop-in starts by dragging onto the dashboard, or from an Add a prototype
button on the empty repository's first step, in the Prototypes header and
in the command palette, so it works from the keyboard. There is no
`canon add` command yet; the engine is written so one can call it later.

Left out of every drop: `node_modules`, build output, `.git`, OS files,
symlinks, and any file over 25 MB, each named before anything is written.
What would be added is limited to 200 MB. The unpacked copy lives in the
system's temporary folder, never in the repository.

Slice 7 gets the same appetite as slice 6: two weeks of agent work.


### D-109 · A bundler's index.html needs its dev server · 2026-10-09

James, from slice 7's review. Vite and Figma Make projects, among others,
keep an `index.html` at the top that only works through their dev server;
served as plain files the page is blank. When a `package.json` beside that
`index.html` has a dev script naming a bundler (Vite, Next, Astro,
SvelteKit, Nuxt, Remix, webpack or Parcel), the prototype needs its dev
server: in the drop dialog's Kind row, and in how the dashboard opens the
branch, so slice 5b's plan order follows. A plain HTML export, with no
`package.json` or a dev script that names no bundler, stays static (D-96).


### D-110 · The dashboard takes the canvas's frame · 2026-10-09

James: the dashboard gets the frame the design canvas draws, now, beside
drop-in: a top bar with the drawn lockup (D-70, D-76), a breadcrumb, the
search field that opens the command palette, and the serve address; and
the board's left nav. Slice 0 kept the old sidebar on purpose; this
replaces it.

The nav shows only what works: Overview, Prototypes and Record (today's
Research view, under the board's name). Checks, Skills and Settings appear
when their slices ship. Canvas becomes a view inside Prototypes, and
Members moves to the person menu.


### D-111 · Canon's design system site is local only · 2026-10-09

James: Canon gets a design system site modelled on IBM's Carbon site,
documenting the product UI first, with voice and tone. It lives in the
repository but nobody else should see it: a local-only site in `system/`,
built from the dashboard's own `tokens.css` and parts so it cannot drift,
viewed with a local command, never part of the public site's build or
deploy and never in the npm package. It stays as private as the repository
(D-90). Its sections follow Carbon's: get started, foundations (colour,
type, spacing and radius, motion, the mark), components with usage, style
and code tabs, and content (voice and tone from the Words rules). It is
built after the dashboard frame (D-110) lands.


### D-112 · The frame's details, as the boards draw them · 2026-10-09

James and the controller, after the frame's first pass (D-110). The sheet,
the rounded surface panel every page sat on, is removed: content sits on
the ground under a surface top bar with a hairline, as A6 and A8c draw it,
and the sidebar stays in place under the bar so the person menu (and
Members in it) is always in view. The canvas view keeps `#canvas` as its
own address, reached from a toggle in the Prototypes header, so no family
name can clash with it. The shortcut reads `⌘K` on macOS and `Ctrl K`
elsewhere, everywhere it appears. The breadcrumb starts with the
repository's name as Overview's heading shows it.


### D-113 · Under --share, only this machine writes · 2026-10-10

James, from the whole-branch review of slice 7. `canon serve --share`
lets teammates on the network open prototypes. Every route that changes
anything (comments, captures, the Previews step, drop-in's uploads and
branch writes) answers only requests from this machine's own loopback
address; a request from another machine gets `Only the person running
canon serve can change things here.` and a 403. Other machines can look,
not write. Without --share nothing changes, since serve answers only this
machine anyway.


### D-114 · Six moves, and the motion rules bend a little · 2026-10-10

James, after five reference recordings (a filtering combobox, a ruler nav,
a toolbar menu that opens out of its pill, tabs with a sliding pill, a
product page whose features play short demos). The dashboard gets one
small motion system of six moves, each built once and shared: glide (one
highlight slides to the hovered or chosen item), ruler (ticks grow by
pointer proximity, D-42), pop (a floating surface opens out of what was
pressed and closes back into it), resize (a list that filters glides to
its new height), land (a capture settles into its place), and morph (a
card becomes its page, increment 2).

The motion rules in CLAUDE.md bend in three places only: a floating
surface may blur by at most 4px as it opens or closes (beyond D-81's
one-time reveal); a list's height change is animated by transform alone,
measured then played, so transform and opacity remain the only animated
properties; and glides may use one spring curve written with CSS
`linear()`, still within 400ms. Everything else stays: one curve for the
rest, 120 to 400ms, press at 0.97, hover only with a fine pointer, reduced
motion keeps fades and drops movement. Each move is shown live on the
design system site's Motion page before it reaches the dashboard. It is
built after slice 7 finishes, beside slice 8.


### D-115 · The homepage shows recorded loops of the real dashboard · 2026-10-10

James. The homepage shows the product through short silent loops recorded
from the real dashboard, never mockups or recreated UI: a script (the
stage) builds a seeded demo repository for a made-up team, Fieldwork, with
realistic prototypes (checkout, pricing, onboarding) carrying screens,
states, captures and comments, drives the dashboard with a visible cursor
at fixed timing, 2x resolution, light and dark, and exports each take as a
loop with a poster frame. Re-running the stage refreshes every loop. The
page follows a feature list with one loop per feature, as BUILD's
increment 3 asks (no JavaScript by default, lazy-loaded video). Built when
increment 3 starts, so the loops show the finished product.


### D-116 · One control height, and toggles in a track · 2026-10-10

James, looking at the Prototypes header: List and Canvas, Add a prototype,
By family, By date and Free, Connect and Comment were four different
sizes. Every button, toggle and field on a page shares one height, 36px
(`--control-height`), so a toolbar or header lines up by itself; under a
coarse pointer each grows to the 44px hit target. A group of options
that toggle sits in a segmented control: a recessed track around them and
one thumb that glides to the hovered option and settles on the chosen one
(D-114's glide). Actions sit beside toggles as plain buttons at the same
height on the same row, never floating apart. Shapes stay as D-62 says:
toggles and utility buttons are rectangles, the one primary action in a
view is a pill. A test fails when a control sets its own height. Built
with the motion system, and shown on the design system site.


### D-117 · Bundled skills: installed once, never overwritten when edited · 2026-11-02

James, approving slice 8's design. `canon init` installs Strata, Lath,
Prune and Graft into `.claude/skills/<name>/` and records each in
`.canon/config.json` as `skills.<name>: { version, hash }`, the hash taken
over the whole folder so an edit is seen. `--no-skills` records them as
skipped. A skill folder Canon didn't install is never touched and shows as
not Canon's. A repeat `canon init` doesn't reinstall; `canon skills` does
everything after the first run: list, `update` (every skill not edited),
`install <name>`, and `use <name>`.

When a skill has been edited and a newer version arrives, the new version
waits in `.canon/skills/<name>/<version>/`, where Claude Code doesn't look,
instead of beside the edited copy (the board's `.claude/skills/prune.new`
would load as a second skill). Compare shows the two side by side, and
`use` replaces the edited copy only after a confirmation, keeping it in
`.canon/skills/<name>/yours/` first.

Versions live in each skill's `plugin.json`, starting at 1.0.0; a short
`CHANGELOG.md` per skill gives the "New in" note. Before `npm pack`, the
skills are copied into the CLI package (a `skills/` folder git ignores), so
a tarball install carries them.

The Skills screen (board A10) joins the nav and the palette. Under
`--share`, only this machine can install or update (D-113).


### D-118 · Lath ships in slice 8, brought to its decided spec · 2026-11-02

James. Lath exists only as an early draft on its own branch. Slice 8
brings it to D-71 and D-82 (twelve parts, the #B83A00 pin, the chat and app
parts, an author line, the MIT licence) and adds it to `plugin/` and the
marketplace list beside Strata, Prune and Graft, as D-106 asks.


### D-119 · Graft’s map takes Canon’s look · 2026-11-02

James, after seeing a real Graft map framed on his portfolio: it was dark
on a light page, set in system fonts, cramped, labelled in uppercase mono,
and its selection snapped. He chose to fix the skill rather than restyle
one copy, so every map it makes looks right and the portfolio can keep
showing real output.

The map now wears the dashboard’s look. Its palette is mirrored from
`cli/src/dashboard/styles/tokens.css` (ground, surface, fill, ink, muted,
input border, orange) instead of the site’s, and a test holds the two
together. It follows the system setting, and also answers to `?theme=`,
`data-theme` on `<html>` and a `{ graftTheme }` message from the page that
embeds it, so a framing page can keep it in step with its own picker.
Public Sans and IBM Plex Mono come from the dashboard’s own subset files,
copied into the skill with their OFL texts and embedded as data URIs, so
there is no request and no shift as they load. The heading is display
weight 200, every label is sentence case Public Sans, and Plex Mono is
kept to the project path and the map’s fork names, which are branch names.
Toggles are segmented tracks at the control height (D-116), the other
controls utility rectangles. Orange marks what is selected and nothing
else, as a ring that fades and scales in, with an ink ring just inside it
because orange alone is 2.67:1 on the light ground and ink holds 3:1; the
focus ring is ink. A fan’s lanes hang below its count badge, so no badge
covers a fork’s name. Full detail adds a muted two-line excerpt under
each row’s title, the prose that follows the title in that turn’s own
text, with code, tool calls and output, and harness text left out.
Selection, popups, a fan opening and a view arriving all ease in and out
by D-114’s rules, with reduced motion keeping only the fades, and a layout
or detail switch keeps the reader’s place.

This supersedes the 2026-09-24 renderer spec’s “no shell grammar” line
for the controls and the type. Graft’s own vocabulary stays: trunk, sweep
curves, open circles, diamonds and squares, in both views, with the trunk
heavier than its forks so lanes never differ by colour alone.


### D-120 · A Lath sketch may fill in facts the brief leaves out · 2026-11-02

James, from `docs/PROPOSED.md`. When a brief gives no price, plan name or
similar fact, a Lath sketch may use a plausible value, as board L2 does,
and its notes say which values were assumed. Writing “None stated” in the
sketch itself made it read as a form, and a sketch is judged by how it
reads. The note keeps it honest.


### D-121 · Graft reads by chapter · 2026-11-03

James, approving a wireframe after reading a real long session as about
400 identical circles, a subagent sweep with a “−1” badge on every one, a
decisions rail with no way back to the map, and a heading taken from a
prompt months old. Graft now opens on a reading view of chapters.

A session splits into chapters at each compaction and at a gap of three
hours or more before a person’s message. A chapter is titled from its
compaction summary’s first line, or else from its first message,
shortened, and the page is headed with the newest one. The header holds
Read and Map as a segmented track, Read first, and a “Decisions only”
toggle. Under it, an overview strip draws one thin tick per turn, grouped
by chapter, with decisions taller, the current chapter in ink and an
orange marker at your position; it always fits the width, sampling when it
must, and a tick jumps to its turn. A chapter list sits on the left (a
picker on a phone), with the newest chapter selected on load.

In Read, the rows are the person’s messages only. Claude’s work folds
under each one as chips, its replies and its agents, and decisions sit
inline with the answer chosen. Map keeps the horizontal map, one chapter at
a time. The vertical column, the Layout and Detail toggles and the
decisions rail are gone. Past the turn cap the newest turns are kept, and
the header says how many earlier ones are not included.

**Fork from here** shows on the selected row and copies a command that
resumes the session from the last assistant message in that turn, as a new
session: `claude --resume <id> --resume-session-at <uuid>
--fork-session`, run in the project’s folder. It runs nothing itself. The
flag is undocumented in Claude Code, and the skill says so. This replaces
the renderer spec’s line that nothing on the page forks or resumes a
session.

**`--public`** leaves out the session id, the message uuids, the project’s
absolute path and Fork from here, for the portfolio embed. Without it,
everything stays on the person’s machine as before.


### D-122 · Graft finds a turn on a timeline · 2026-11-03

James, after trying a prototype of one page in place of the chapters view:
“go ahead, write the spec and rebuild graft.” A person opens Graft to find
the moment they made a choice, see what they had then, and go back to it,
and the chapters page still read as several tools at once.

The page is now a header with search, a timeline of every turn ending at
Now, a list of key turns (decisions and commits, or all turns), and a panel
for the selected turn. Read, Map, the overview strip, the chapter list and
the Decisions only switches are gone. Chapters are titled from their first
prompt, since compaction summaries open alike. Graft reads commits from the
transcript, so the panel can show the files as they were when a turn began
and copy a command that branches from them. Forking brings back the
session, and the branch command brings back the files.

The button D-121 called Fork from here is Copy fork command, since it copies
a command and forks nothing. The names, keys and motion are in
`docs/superpowers/specs/2026-11-03-graft-timeline-design.md`. Keys and
scrubbing move at once and clicks animate, so frequent actions stay quick.

The chapter split, the 200-turn cap, `--public`, the fork command itself and
Canon’s look (D-119) stand.

### D-123 · Graft’s page title is the session’s own name · 2026-11-06

James, asked whether the heading should be a date or a prompt: “use first
chapter title for graft.” The heading is the transcript’s custom title when
it has one, otherwise the first chapter’s title on one line, shortened at a
clause or a word. The date stays in the meta line beneath it.

### D-124 · A prototype card carries the prototype’s own colour · 2026-11-06

James: “band along the top edge, build it.” Before a capture, a card fills
with the prototype’s primary colour and shows its logo on a plate, or its
first letter when it has none. Once a capture exists, the screenshot fills
the card and the colour runs as a band along its top edge. The colour is
read from the branch’s files as text, the way the check reads tokens
(D-100): never by running the prototype, never from the network. A card
with no colour found looks as it does today.

The colour is the prototype’s content, like its screenshot, so it does not
break Canon’s one-orange rule. The branch name stays on every card (D-80),
and a selected card shows more than colour, since a prototype may itself be
orange. On the site, the page Prune reviewed carries its colour in its label
row.

### D-125 · Each skill has its own small dot · 2026-11-06

James: “dots look good.” Canon is the large orange dot, and each bundled
skill is a smaller dot of its own colour beside it. These are the first
colours in Canon besides orange, and they mean one thing: which skill.
They never mark state, selection or the branch you’re on, which stay
Canon’s.

| Skill | Light | Dark |
| --- | --- | --- |
| Strata, sandstone | #AD723F | #C08552 |
| Lath, blueprint | #5E83A6 | #7F9CB8 |
| Prune, leaf | #658952 | #7FA66A |
| Graft, violet | #8371CD | #9A8BD6 |

The light values are the dark ones deepened, same hue, to 3:1 or more on
Ground and Surface. A dot always sits beside its skill’s name, so colour is
never the only way to tell skills apart (D-80). No type is set on a dot.

### D-126 · Canon’s mark is three rings · 2026-11-06

James: “yes”, to rings for the mark and the favicon, flat orange for
everything else. The mark is three concentric rings: amber #FF9A2E outside,
Canon orange #FF4F00 in the middle, pin #B83A00 at the centre, at radii 50,
36 and 22 of 50. The favicon draws the rings edge to edge in its square.

Amber belongs to the mark alone. Selection, the cursor dot, the branch
you’re on, pins and the logo’s hover box stay flat #FF4F00 or pin, so the
rings mean Canon and flat orange means you or here. This amends D-70 and
D-76 for the dot only; the lockup’s letterforms stand.

### D-127 · A design system an agent can ask where things go · 2026-11-07

James: “yes to the proposal.” A team’s design system can say where each
component goes, and an agent can ask before it builds. Three parts, all
read only (D-46, D-75), and Canon never changes the design system:

- **A placement file** in the team’s repository, in their words, its path a
  setting (D-48). One entry per component: what it is, the jobs it does and
  the near jobs it doesn’t, the regions it may sit in, a limit per view,
  what comes with it, what is never allowed, its tokens, its accessibility
  notes and its sources. Rules that hold across every view are entries of
  their own. Where the file has no line for a question, there is no rule.
- **Two MCP calls**, `find` (an intent in, the component and its near
  alternatives out) and `place` (a component and a region in, the limits,
  what comes with it, tokens and accessibility notes out). Every answer
  names the file and entry it came from, and says “no rule” rather than
  guessing.
- **Placement findings in the check**, such as “one per view, found two”,
  beside values not in the system, with the same exceptions file
  (SPEC-CHECK).

It comes in the increment after the check’s own, since it reuses the
check’s readers. Canon’s own file, `docs/PLACEMENT.md`, is the format’s
test, held to the code by `cli/tests/placement.test.js`. Drafting entries
from a team’s usage comes only after that file has proved useful to an
agent working on the dashboard, and nothing drafted counts until a person
confirms it. Once the site and the dashboard share a branch, a test keeps
the site’s copy of the colours in step with `tokens.css`.

### D-128 · One solid orange circle, and no skill colours · 2026-11-08

James: “i liked our old logo more. don’t add the extra dots up there, or
give those colors to the skills, they’re too light/dim/greyish compared to
the orange. revert to solid orange circle on home and in app.”

This retires D-126 and D-125. The mark is one solid Canon orange circle
again, on the site, its icons and the dashboard’s lockup, as D-70 and D-76
set it. Amber is gone. The skills have no dots and no colours of their
own: a skill is told apart by its name, and orange stays the only hue in
the chrome. The hover preview on the skills list stays.

### D-129 · An orange dot beside each skill, Lath in orange, the app in Canon’s greys · 2026-11-09

James, reviewing the live site: “Skills section can have a large Skills
word above it, and each skill title/name can have an orange dot next to
it. lath should use our signature orange.” And: “canon the app can use
more of the website’s grey bg color. i like it.”

This adds two uses to orange’s short list. Each skill name on the site
carries the one Canon dot, the same orange for all four, so it reads as
the mark and never as a colour per skill (D-128 still holds). Lath’s
annotation pins are Canon orange with near-black numbers, since white type
never sits on the orange. The browser app at `/canon/app/` drops its own
olive greys and blue accent for Canon’s dark tokens, with orange for
selection, focus and the cursor.

### D-130 · Canon is open source under MIT · 2026-11-10

James: keep Canon as a repository and open source it. This replaces D-67.
Everything in the repository is MIT: the browser app, the site, the
command-line tool and the skills. The third-party fonts keep the SIL Open
Font License (D-92).

The cost was weighed. D-67 chose a source-available licence so nobody could
clone Canon and build their own version for free. MIT allows that. James
would rather have people try it, read it and build on it.

The MCP ships on npm as `usecanon`, because `canon` is taken there. The
command and the server are still called `canon`. The package does one thing,
`canon mcp`. The older commands for the local dashboard stay in the
repository and are not shipped while that dashboard is parked.

James’s email address comes off the homepage. Feedback goes to GitHub
issues.

### D-131 · A paid hosted version, dropped files included, and Canon in its own window · 2026-11-13

James: the open source version stays local and free for anyone. A hosted
version comes later as the paid one, and starts as a waitlist so the
interest can be counted before anything is built.

The hosted version stores dropped files as well as links. This replaces
James’s earlier call, made in chat on 2026-09-21 and never logged, that
Canon would not host customers’ prototypes. A share link to a dropped zip
needs its files.

Canon gets its own window without a native Mac app. It installs from the
browser as a web app, which is quick and keeps it from getting lost among
tabs. James first asked for a Mac app and changed it the same day: a
wrapper is enough.

The order of work is in
`docs/superpowers/plans/2026-11-13-canon-next-six-projects.md`.

### D-132 · Geist replaces Public Sans · 2026-11-13

James: Public Sans is awkward for app interface text. After comparing five
fonts on the homepage mockup he first chose Hanken Grotesk, then Geist in
the same message, so Geist it is.

Geist is the font for everything in the app and on the site. IBM Plex Mono
stays for code, branch names and paths. Geist is free under the SIL Open
Font License, like the fonts before it (D-92), and is self-hosted and
subset the same way.

The switch has not been made in the code yet. Display headings were set at
weight 200 in Public Sans; the weight for Geist is still to be settled on
the mockup.

### D-133 · The site goes white and quiet, and the app takes after Linear · 2026-11-13

James, after several rounds on the homepage mockup: the content is fine,
the look does not need more work, and what matters now is getting the app
working and tested.

The homepage mockup at version 24 of the design artifact is the reference
for the site. What it settles:

- Ground is white, #FFFFFF. Surfaces are warm grey: #F6F3F0, with #EAE6E2
  and #F0ECE9 as fills. The cream ground read as yellow or green to James.
  Dark mode keeps #151413 and #1F1E1C.
- One ink panel, #1A1918, for the agent section. No tinted panels.
- Rounded panels carry no border. Floating pieces use a shadow ring.
- Headings are Geist at weight 400: 48 over 52 for the page heading, 32
  over 38 for sections. This settles the weight D-132 left open.
- The hero is left aligned, with small pill buttons 38px high.
- The main action is the command `npx usecanon` with a copy button. There
  is nothing to download. The hosted waitlist is the second action.
- The wordmark on the site is plain, without the orange dot of D-129.
  Orange stays for the cursor and pins.

The app takes Linear as its reference, in a light mode by default: a
dense sidebar, list rows, small type and quiet greys. The site borrows a
little of that and stays lighter. Motion stays within the existing rules.

The app’s own tokens are not changed by this entry. They are settled when
the home shelf is mocked in project 2.

### D-134 · A prototype from code is kept as a built copy, with localhost as a live switch · 2026-11-16

James: a prototype added from code showed only while its dev server was
running, because Canon framed the localhost address. A person should not
have to start a server to look at their own prototype.

When an agent adds a prototype from code, it builds the project and gives
Canon the build folder. Canon stores those files the way it stores a
dropped zip. The stored copy is what the card and the canvas show by
default.

If the prototype also has a localhost address and that address answers,
Canon offers a switch to show the running version. Adding again makes a
new version, so the copy moves forward and the older ones stay for
comparing.

A prototype that cannot be built to static files keeps its link. When its
server is off, Canon says so and says how to fix it.

This also serves D-131: a share link needs files, since nobody else can
reach a person’s localhost.

### D-135 · The website counts visits, and the app and the command line never do · 2026-11-18

**Status:** decided by James on 2026-11-17, in conversation.

The marketing pages use Google Analytics 4 so James can see visits and
sign-ups. They ask before setting cookies, never grant advertising
consent, and treat a Global Privacy Control signal as a no. The footer
says the site counts visits.

The app under `/app/` and the `usecanon` package carry no analytics, no
telemetry and no third-party scripts. The hard rule “nothing leaves the
machine” keeps its meaning: it describes local Canon.

“Nothing leaves your machine” is a claim about local Canon only. The
hosted version in D-131 stores what a person shares so others can open
it, and its page says so in plain words when it is built.

The hosted waitlist form sends one thing, an email address, to Formspree.

### D-136 · Testers can send feedback and a session list, and only when they press send · 2026-11-18

**Status:** decided by James on 2026-11-18, in conversation.

Canon needs to learn where people get stuck, and D-135 keeps analytics
out of the app. Four things stand in for it.

The app has a feedback form. It sends what the person typed and Canon’s
version, when they press send.

The app has a tester mode that is off unless a person turns it on. While
it is on, Canon keeps a list in the browser of what they did: which view,
how long, how many results, whether something failed. It never holds a
prototype’s name, address, tags, notes or contents. The person can read
the list, download it, delete it, or send it. It is never sent by itself.

The website records a few steps on the marketing pages, under the consent
rules in D-135: opening the app, opening the setup panel, copying the
setup line, joining the waitlist.

Five moderated sessions follow the script in
`docs/testing/usability-test-script.md`.

### D-137 · Every button is a pill · 2026-11-19

**Status:** decided by James on 2026-11-19, in conversation.

The interface rule was “pills for actions, rectangles for utility
controls”. In practice it set a pill “Open the app” beside a squared
“Copy”, and the two read as different systems.

Every button is now a pill, on the site and in the app. Squared corners at
radii 9, 11 and 14 stay on things that are not buttons: fields, segmented
switches, tabs, tags, cards, panels, dialogs and menus.

### D-138 · The app gets larger type and labelled actions · 2026-11-19

**Status:** decided by James on 2026-11-19, in conversation.

D-133 named Linear as the app’s reference, which gave it 13px text and
dense rows. Canon is a tool people browse, and an audit found people
could not find notes behind an icon. The app now leans toward the
details.so item page.

Base text is 15px and names are 16px, with slightly tighter letter
spacing. Dates and counts stay at 13px. The prototype view’s bottom bar
shows the name and tags on the left and labelled pills on the right for
note, star, versions and archive. Home gets a row of tag filters across
the top.

Geist stays the only typeface (D-132). Fewer prototypes fit on a screen,
and that is accepted.

### D-139 · The website is light only, and the app lets a person choose · 2026-11-19

**Status:** decided by James on 2026-11-19, in conversation.

The website renders in its light theme for every visitor, whatever their
system setting. Canon is for designers, and the prototypes the site shows
read best on a light ground. This replaces “dark mode from day one” for
the website only.

The app keeps following the system setting by default, and gains an
Appearance setting with three choices: match system, light and dark.
There are no accounts in local Canon, so the choice is kept in the
browser.

### D-140 · Local Canon and the skills stay free; hosted Canon is the paid tier · 2026-11-19

**Status:** decided by James on 2026-11-19, in conversation.

Everything that runs on a person’s machine stays free and MIT (D-130):
the app, the `usecanon` package and its MCP tools, and every skill,
including skills used through the MCP. Paying only buys what Canon has
to host and run: share links, comments from people who don’t have
Canon, and sync between machines.

The skills are already published under MIT, so a paywall would not
hold, and charging for part of the local tool would undercut the site’s
promise that Canon is free and open source.

A future change to this needs a new entry, and could only cover skills
not yet published.

### D-141 · Changes reach main through pull requests that pass checks · 2026-11-21

**Status:** decided by James on 2026-11-21, in conversation.

Nothing is pushed straight to `main` on `jamesmadson/canon` any more.
Every change goes on its own branch and arrives as a pull request. A
GitHub Action runs the full vitest suite and `astro check` on each pull
request, and `main` is protected so a pull request can merge only when
both pass. The site still deploys to GitHub Pages from `main`, so what
is live has always passed.

`astro check` has 13 known errors today. Clearing them is the first
task, so the check can require zero rather than a moving baseline.

Until protection is switched on, the rule still holds: no direct pushes
to `main`.

### D-142 · npm releases are published by GitHub Actions from a tag · 2026-11-21

**Status:** decided by James on 2026-11-21, in conversation.

`usecanon` is never published from anyone’s laptop. A release is a git
tag on `main` that matches the version in `cli/package.json`, such as
`v0.1.1`. Pushing the tag starts a GitHub Action that runs the checks
from D-141 and then publishes the package with npm’s trusted publishing,
which proves the release came from this repository’s workflow. No npm
token or one-time code lives on a machine or in a secret, and each
release carries npm provenance.

Setting up the trusted publisher is done once on npmjs.com by James,
since it is his account. Each release also gets a short entry in
`CHANGELOG.md` and a GitHub Release with the same notes.

Whether the app and the CLI share one version number is not decided
here.

### D-143 · The app uses Geist Mono · 2026-11-21

**Status:** decided by James on 2026-11-21, in conversation.

The app sets shortcut keys, version numbers, the zoom level and setup
commands in Geist Mono instead of IBM Plex Mono. It is drawn to sit with
Geist, which D-132 made the face for everything else, so the two read as
one family. One regular file covers weights 400 and 500, so no weight is
synthesised.

This came from previewing the app in Vercel’s Geist design system. The
rest of that system was not taken: Canon keeps its warm tokens, the
orange, pill buttons (D-137) and its type sizes (D-138).

The same change sets the main panel flush against the right and bottom
edges of the window with no outline, and lifts the dark panel colour to
#1C1B19 so its edge against the sidebar stays visible.

### D-144 · Blue replaces orange, and light mode is cream · 2026-11-21

**Status:** decided by James on 2026-11-21, in conversation. Replaces
the orange in the colour tokens and the “orange is the mark” rule.

Canon’s accent is blue, chosen because it is calmer than the orange.
It takes over everything orange did: the mark, selection, the cursor,
pins and the branch you’re on. Nothing else uses it, and white type
never sits on it.

| Token | Light | Dark |
| --- | --- | --- |
| Canon blue | #007FFF | #3D9BFF |
| Pin | #0062CC | #0062CC |

Dark mode uses the lighter blue because the full blue is too strong on
near-black. Pins carry white initials, so they use the deeper blue,
which holds 4.5:1 with white.

In the app, light mode becomes cream around a white working panel: the
sidebar and the frame are #F2EDDB, the panel stays #FFFFFF, and cards
and controls inside it use neutral warm greys so the cream stays in the
frame. Dark mode keeps its tokens apart from the accent. The website
takes the blue as well and keeps its white ground (D-133).

The app icon and favicon stay as they are until the new mark is chosen.

### D-145 · Site headings move to weight 500 · 2026-11-22

**Status:** decided by James on 2026-11-22, after comparing faces and
weights in the clean homepage study. Replaces the heading weight in
D-133.

Geist stays the typeface (D-132). Headings on the website are Geist at
weight 500, which reads firmer and closer to the reference he liked.
Sizes and line heights from D-133 stay. Body text keeps its weight.
The app is unchanged by this entry.

### D-146 · `npx usecanon` starts the app · 2026-11-30

**Status:** decided by James on 2026-11-30, from the five-role audit of
the onboarding prototype. Settles the start command the alpha spec, the
site (D-133) and the 2026-11-10 plan disagreed on.

`npx usecanon` starts the local app and opens it in the browser. The
agent connection runs as `usecanon mcp`, a subcommand of the same
package. The alpha spec’s separate `init` then `serve` steps fold into
the one command.

### D-147 · No blocking branch question when `prototype-` branches exist · 2026-11-30

**Status:** decided by James on 2026-11-30. Amends D-22 and A1.

When a repository already has `prototype-` branches, the first run goes
straight to the canvas with those branches shown and nothing to answer
first. Choosing other branches stays available from the canvas. The
question in D-22 is asked only when no `prototype-` branch exists. Every
screen shows the same count of prototypes.

### D-148 · Agents only read notes during the alpha · 2026-11-30

**Status:** decided by James on 2026-11-30. Narrows D-104. Reworded the
same day at his request: the first wording made the whole MCP server read
only, which would have removed filing prototypes, and he meant notes only.

During the alpha an agent can read notes and can’t add or change them.
Notes stay in people’s own words. An agent can still find, add and update
prototypes and their versions with `canon_add` and `canon_update`, as it
does today. Pairing copy says exactly this: the agent can file prototypes
and read notes.

### D-149 · No hosted preview lookup on start · 2026-11-30

**Status:** decided by James on 2026-11-30. Follows D-20.

Starting the app reads only the local repository. Looking up hosted
previews through `gh` is a step the person presses.

### D-150 · Grey replaces cream in the app’s light mode · 2026-11-30

**Status:** decided by James on 2026-11-30. Replaces the cream in D-144.

The app’s light mode frame is a neutral light grey in place of #F2EDDB.
The working panel stays white, and light and dark use one neutral
family. The blue rules in D-144 are unchanged.

### D-151 · The blue ring is for keyboard focus only · 2026-11-30

**Status:** decided by James on 2026-11-30. Narrows D-144.

A blue ring marks keyboard focus and nothing else. Drop targets and new
branches use other treatments, so a ring always means focus.

### D-152 · The app works on phones, first-run setup stays on the desktop · 2026-11-30

**Status:** decided by James on 2026-11-30.

Browsing projects, opening prototypes, and reading and writing notes
work at phone width. First-run setup happens in a terminal on a
computer, so the onboarding screens are designed for the desktop only.

### D-153 · Vision Pro leaves the roadmap · 2026-11-30

**Status:** decided by James on 2026-11-30, from the five-role audit.

The visionOS spatial spike stays a concept study and a recording. It is
not built. Testing the normal app in visionOS Safari is the only Vision
Pro work.

### D-154 · Repositories one folder down, and note authors from git · 2026-11-30

**Status:** decided by James on 2026-11-30.

Run outside a repository, the app lists the git repositories one folder
down and lets the person pick one. A note’s author name comes from
`git config user.name`; when git has none, the app asks once and keeps
the answer in `.canon/`.

### D-155 · Projects hold projects, one level deep · 2026-11-30

**Status:** decided by James on 2026-11-26, in conversation; logged
2026-11-30.

A project can name a parent project in `.canon/`. A parent can’t itself
have a parent, and trying to nest deeper is refused with an error that
names the parent. The canvas zooms one level further into a parent
folder.

### D-156 · The hosted test copy uses only sample data · 2026-11-30

**Status:** decided by James on 2026-11-26 and 2026-11-30.

A hosted copy of the app spike, running in the browser on sample data,
is the first thing tested before real accounts. It has no sign-in, no
database and sends nothing. Its only data is the made-up “fieldwork”
repository; no real project or capture goes into it. It is a test
build, separate from the local alpha and from hosted Canon (D-140).

### D-157 · Working material goes private, and the code stays MIT · 2026-11-30

**Status:** decided by James on 2026-11-30, in conversation. Narrows
D-130.

The repository people can read holds only what ships: the command-line
tool, the agent connection, the skills and their licence. Decisions,
proposals, audits, specs, plans and scratch history move to a private
repository where development happens. The shipped code stays MIT, as
D-130 says. Feedback no longer goes to GitHub issues on the working
repository; where it goes is decided with the rollout.

How the public repository is kept in step with the private one, and
whether releases still carry npm provenance (D-142), are settled in the
rollout plan before any repository setting changes.

### D-158 · The site drops its warm tint for neutral greys · 2026-12-16

**Status:** decided by James on 2026-12-16, in conversation. Replaces
the warm bias in D-133.

The website’s greys lose their beige cast and use the same cool neutrals
as the app’s light mode (D-150): ground #F3F4F5, surface #F7F8F9, muted
text #5C6066 and input border #85888D. The website keeps its white ground.

### D-159 · The site gets dark mode and the dot switch · 2026-12-16

**Status:** decided by James on 2026-12-16, in conversation. Replaces
D-139.

The website follows the system setting, like the app. The blue dot beside
the name in the header switches between light and dark, and the choice
is kept in the same setting the app reads, so both open in the same mode.
Dark mode uses the app’s dark tokens. Prototype pictures and their tints
stay light in both modes.

### D-164 · The plugin in this repository is renamed to Prune · 2026-12-27

**Status:** decided by James on 2026-12-27, in conversation. Carries out
D-59 in this repository.

The site already calls the skill Prune, but the plugin here still installed
as deter, so the skill’s page told people to install a plugin the
marketplace did not list, and its entry named a source folder that was not
here. The plugin folder, its manifest, the skill’s own name, the marketplace
entry, the README and the tests now say prune. As D-14 and D-59 ask, the old
name still lands somewhere: the marketplace maps deter to prune, so an
existing install is carried over with a notice, and /skills/deter/ redirects
to the Prune page beside the older dieter address.

### D-165 · Lath is in this repository and its marketplace · 2026-12-27

**Status:** decided by James on 2026-12-27, in conversation. Carries out
D-118 in this repository.

Lath’s page on the site says it installs from the Canon marketplace, and
its entry names a folder here as its source. Neither was true: the skill
had only been built where development happens. Lath 1.2.0 is now in
`plugin/lath` as it stands there, with its four references, its check
script and its licence, and the marketplace lists it beside Graft, Strata
and Prune. The README names four plugins. Graft, Strata and Prune stay at
the versions already here.
