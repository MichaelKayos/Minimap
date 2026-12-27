---
name: architecture-maps
description: Draws Minimap's architecture from the code as private artifact pages - the system context, a path followed module by module (such as prompt to answer and back), or a target/actual comparison with hotzones - and records the findings in a draft PR on request. Use when asked for an architecture diagram ("Systemkontext", "Weg von X nach Y zeichnen", "Soll/Ist-Vergleich", "Hotzones"). The target itself is `target-architecture`; a full review with a work plan is `foundation-review`.
---

# Architecture maps

Each run draws one **map**: a page with one or two pictures and the few sentences they need. Every box, arrow and number on it has **evidence**: a file read or a command run at the named commit. Tickets, ADRs and docs say what was intended; only code says what is.

Pages, chat and labels are German. Files for the run go to the scratchpad; the repo stays unchanged until step 5.

## 1. Pick the map and pin the commit

| Request | Map | Read first |
| --- | --- | --- |
| what the app talks to | **Context**: users, the app, external systems | `docs/architecture.md`, `src/main/adapters/`, `src/main/app/host-parts.ts` |
| how X gets to Y | **Path**: numbered steps there and back, by process | [paths.md](paths.md) |
| target against actual, weak spots | **Comparison**: layers with Soll and Ist, numbered hotzones | [comparison.md](comparison.md) |

A request for several maps gets one page each, in this order: each one supplies the next with its modules.

Run `git fetch origin main`. Read the code in a checkout whose `src/` equals `origin/main` (`git diff --quiet origin/main HEAD -- src`); with none at hand, read through `git show` and `git grep origin/main`. In Git Bash set `MSYS_NO_PATHCONV=1` for `git show origin/main:<path>`.

Done when: the map is chosen and its commit is written down.

## 2. Gather the evidence

Follow the code from the entry point, and list each module with its path as you go. For a wide search start one read-only `Explore` agent per independent question.

Call the advisor, if there is one, once the evidence is in and before drawing.

Done when: every box and arrow you plan to draw has a file or command behind it, and what you could not confirm is on a list for the page's "Grundlage" section.

## 3. Draw

Call `guide` of the artifact server for the topics `pages`, `design` and `diagrams`; for a chart load the `dataviz` skill too. Then write a generator in the scratchpad on top of [page.mjs](page.mjs), which holds the shapes, the light and dark colours and the page frame; its header comment shows a complete small example. It warns when a text is wider than its box.

- One picture answers one question. Two directions get two colours; a second question gets a second picture.
- Name parts in the reader's words in the box title, and the files in the lines below it.
- Lead the page with the answer in one to three sentences. End it with "Grundlage": commit, date, what was read and what was not measured or is assumed.

Done when: `node <skill>/shot.mjs <page>` reports `ok` for both views, and you have looked at both screenshots: arrows visible and ending on their boxes, no text touching an edge, markers readable. After any fix, look again.

## 4. Hand over

Create the artifact with `publish_files` (private by default) and say "erstellt", since "veröffentlicht" reads as shared. To change a page, update the same artifact by its slug.

Answer with the link, the answer the map gives and the limits that matter. For a comparison, add the order you would work in.

Done when: the user has the link.

## 5. Record the findings, only when asked

A request to open a PR for the findings runs `start-pr` (stage `ideation`), with the findings as `docs/review/<topic>-<YYYY-MM-DD>.md`: the result first, the layers as Mermaid, the findings as a table with links to code, tickets and ADRs. Commit the document together with the record. The artifact is private, so the document stands on its own.

Fill the PR description from the document, in the form of `PULL_REQUEST_TEMPLATE.md`: **Was**, **Nutzen** and **Outcome** first, then the map as picture (`docs/howto/bild-im-pull-request.md`), tickets with their state, checks not run left unticked, open decisions under "Offen". "Bearbeite ich ein andermal" ends the work there: leave worktree and draft in place and name `continue-pr`.

Done when: every relative link in the document resolves, and the draft shows its labels, its assignee and the pushed head.
