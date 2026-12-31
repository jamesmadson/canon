# Changelog

Notes for each release of the usecanon package, newest first.

## Unreleased

- New `canon_repo` tool: the agent looks up the git repository behind a localhost address or a folder, then builds the branch you pick without switching your checkout.
- `canon_add` and `canon_update` take a `commit`. The version list shows the branch and short commit.
- Canon’s Add menu has From a git repository, with the line to hand your agent.

## 0.2.0 · 2026-12-17

- New `canon_notes` tool: the agent reads the open notes on a prototype, in people's own words. A note on an element names it with a CSS selector, so the agent can find it in the code, change it, and add the build as the next version.
- Notes on an element carry onto later versions, so the agent sees what is still open.
- Notes stay read only for agents. They can't reply to, change or resolve a note.
- Also includes the changes listed under 0.1.1, which was never published to npm.

## 0.1.1 · 2026-11-21

- `npx usecanon` shows a help screen with the CANON banner and a list of what the agent can do.
- When Canon isn’t connected, the agent is told to open the approval link in a new browser tab.
- The canon_pair tool gives the same instruction: open the link in a new browser tab.
- The Claude Code setup line is now `claude mcp add canon --scope user -- npx -y usecanon mcp`, so Canon works in every project.

## 0.1.0 · 2026-11-19

First public release.
