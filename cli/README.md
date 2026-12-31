# Canon for coding agents

Canon is a place to keep the prototypes you make with a coding agent, so you can find them, compare them and come back to them. This package, `usecanon`, is a small local server that lets your agent put prototypes into Canon, which you keep open in your browser.

Site: https://jamesmadson.github.io/canon/
App: https://jamesmadson.github.io/canon/app/

## Set up

You need Node 20 or newer.

Claude Code:

```
claude mcp add canon --scope user -- npx -y usecanon mcp
```

Codex, in `~/.codex/config.toml`:

```toml
[mcp_servers.canon]
command = "npx"
args = ["-y", "usecanon", "mcp"]
```

Cursor, in `.cursor/mcp.json`:

```json
{ "mcpServers": { "canon": { "command": "npx", "args": ["-y", "usecanon", "mcp"] } } }
```

## Notes your agent can act on

1. Pin a note to any element of a prototype in Canon.
2. Ask your agent to read the notes and fix them, for example “Read the notes on the pricing page and fix them.” It calls `canon_notes`, which names each element with a CSS selector.
3. The fix comes back as the next version. Your note stays on the element it was about, marked as from the earlier version.

## Add from a git repository

If you prototype on branches, ask your agent: “Add my prototype at localhost:5173 to Canon from its git repository.” Canon’s Add menu gives you this line, under From a git repository.

The agent calls `canon_repo` with the address (or a folder `path`), asks which branch you want, builds it and adds it with its repository, branch and commit. A later round of the same branch comes in as a new version, and the version list shows the branch and short commit.

`canon_repo` reads the repository and never changes it. A branch that isn’t checked out is copied with `git archive` to `~/.canon/exports/<repo>/<branch>/<commit>/` and built there, so your checkout is never switched. Installing that copy’s dependencies runs the project’s own install scripts, the same as in your checkout. You can delete `~/.canon/exports/` at any time.

Looking up an address uses `lsof`, so it works on macOS and Linux. Elsewhere, give your agent the folder instead. Only local branches are listed, so check out or fetch a teammate’s branch first.

## Flow maps

A prototype can carry a map of its journeys. Write `canon-flows.json` at the top of the build (beside `index.html`, or at the build root for one page of a site) before passing the folder to `canon_add` or `canon_update`. Canon keeps the file with the copy and draws the prototype’s Map from it: each step a live preview of its screen, with its title and caption, and arrows with their labels.

```json
{
  "flows": [
    {
      "id": "today",
      "name": "Today",
      "summary": "A morning check, from the ring to a walk.",
      "steps": [
        { "id": "ring", "title": "Today ring", "caption": "Minutes outside so far.", "page": "index.html" },
        { "id": "walk", "title": "Start a walk", "caption": "One tap from the ring.", "page": "index.html", "state": "#walk" },
        { "id": "setup", "title": "Set a goal", "flow": "onboarding" }
      ],
      "links": [{ "from": "ring", "to": "walk", "label": "Start a walk" }]
    },
    {
      "id": "onboarding",
      "name": "Goal setup",
      "steps": [{ "id": "minutes", "title": "Pick minutes", "caption": "A daily goal, in minutes.", "page": "goal.html" }]
    }
  ]
}
```

- `page` is a path inside the build. Every page named must be in the copy.
- `state` is a query or hash added to the page, such as `?persona=sam` or `#walk`. The prototype has to read it and show that state on load. Canon only adds it to the address.
- A step with `flow` instead of `page` opens that flow in place, as a sub-flow. A flow no step opens is a journey, at the top of the list. The first flow is the one shown first.
- `links` draw the arrows, left to right from the first step. A link’s `label` is what the person does.
- Keep ids short and stable, write titles and captions in sentence case, and update the file when screens or states change.

A file that doesn’t parse, or that names a page the copy doesn’t have, shows the page map and one line saying what is wrong and where.

## Pairing

The first time an agent uses a tool, it gets a link. Open it in the browser where Canon lives. Canon asks "Connect <agent name> to Canon?" and you choose Connect or Cancel. Each agent pairs on its own. You can disconnect one from the Agents list in Canon's sidebar. The pairings are kept in `~/.canon/mcp.json`.

Canon has to be open in a tab. If it isn't, the tool says so and gives you the link to open it. After upgrading this package, reload any open Canon tabs.

## What it reads and what it never does

When the agent names a build folder, the server reads that folder: static files with an `index.html` at its top, up to 2000 files and 50 MB. It skips `node_modules`, folders that start with a dot, and links that leave the folder. With `page`, it keeps one page of a built site and only the files that page uses. It hands the files to the Canon tab in your own browser, over a port on your machine (47800 to 47809, on 127.0.0.1). Canon keeps the copy in your browser.

When the agent gives a link, the server fetches that page once, without cookies, to read its title and headings and to see whether it allows itself to be shown inside other pages. It also reads the agent's working directory for the repo and branch.

For `canon_repo`, the server asks `lsof` which folder the dev server on your port runs from, reads that repository’s files and `package.json`, and runs `git` commands that only read.

It never deletes anything, never changes a note, never sends anything to a server of ours, and has no telemetry. It listens only on 127.0.0.1 and only answers requests that come from Canon's own address, signed with the key from your pairing.

## The tools

- `canon_status`: says whether Canon is connected and which project and board are open.
- `canon_pair`: makes a new pairing link for this agent.
- `canon_repo`: describes the git repository behind a localhost address or a folder: its branches, commits and how to build each one.
- `canon_add`: puts a prototype in a project. Give it a `url`, a `folder` (a build), or a `folder` with a `page` (one page of a built site). It also takes a name, a summary, tags, a star and a note, and the commit it was built from. It tags the prototype from its page, the agent, the repo and the branch, and warns when the name reads like a web address, a file name or a placeholder. With a folder and a `url`, the address becomes the live address while that server runs.
- `canon_update`: changes a prototype's name, summary, tags, star, note, archive flag, board or project. `moveToProject` moves the whole prototype, every version, to another project, and the person can undo it for a few seconds. A new `url`, or a new `folder` (with `page` for a site), adds the next version and keeps the older ones. `newVersion: true` with a `url` adds a version even when the address is the same.
- `canon_find`: lists projects, boards and prototypes, or searches them by name, summary and tag.
- `canon_notes`: reads the open notes on a prototype, in people's own words. A note on an element names it with a CSS selector, so the agent can find it in the code. Notes left on earlier versions carry onto later ones. Read only: the agent can't reply to, change or resolve a note.
- `canon_open`: shows a project, board or prototype in your Canon tab, which may be behind other tabs.
- `canon_link`: gives you a link to a project, board, prototype, full-screen view or version. Links open the prototype view.

## Browser support

Verified in Chrome. Chrome asks to allow Canon to reach your local network the first time; allow it, or the agent can't connect. Safari and Firefox are untested.

## Problems

Report them at https://github.com/jamesmadson/canon/issues.

## Licence

MIT.

## Working on Canon

From a checkout of the repository, run `node /path/to/cli/bin/canon.js mcp` instead of `npx -y usecanon mcp`. Add `--dev` to talk to a Canon app on `http://localhost:4321`, or `--dev --dev-port <n>` for another port. `scripts/mcp-e2e.mjs` in the repository plays an agent against a running dev Canon. It is not part of this package.
