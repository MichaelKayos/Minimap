# Issue tracker: Local Markdown

Issues and specs for this repo live as markdown files in `.scratch/`.

## Conventions

- One feature per directory: `.scratch/<feature-slug>/`
- The spec is `.scratch/<feature-slug>/spec.md`
- Implementation issues are one file per ticket at `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`, never a single combined tickets file
- Triage state is recorded as a `Status:` line near the top of each issue file (see `triage-labels.md` for the role strings)
- Comments and conversation history append to the bottom of the file under a `## Comments` heading

The workflow board in Minimap reads and writes these files (`.scratch/ai-workflow/spec.md`). Keep to the formats below so that the board shows every feature and ticket correctly.

## File formats

### Feature: `spec.md`

Every feature folder has a `spec.md` that starts with frontmatter:

```markdown
---
title: "Workflow-Board für Markdown-Tickets"
description: "One sentence: what the feature is or does for the user."
---

# Workflow-Board für Markdown-Tickets

…the spec…
```

- `title` is the feature's name. Keep it equal to the first `# ` heading: the board changes the heading together with the name only while the two match.
- `description` is one sentence, without Markdown, at most about 160 characters. It is read **only** from the frontmatter; the board does not fall back to the first paragraph, so a spec without it shows no description. Do not repeat it as a paragraph in the body.
- Write both as double-quoted strings.
- A feature that is no longer pursued gets `Status: sunset` and an optional `Sunset reason:` line (see `triage-labels.md`). Do not add any other status line to a spec.

### Ticket: `issues/<NN>-<slug>.md`

Tickets use tracker lines in the body, not frontmatter, for their own data. This is also the format the board writes for new tickets:

```markdown
# 07: Short title

**What to build:** One or two sentences: what the ticket delivers.

**Type:** task

**Blocked by:** 03, 05

**Status:** needs-triage

## Abnahmekriterien

- [ ] A checkable criterion.

## Comments
```

- `# NN: Title`: the number matches the file name.
- `**What to build:**` is the description on the board's card. A ticket that asks a question instead (wayfinding: research, grilling, prototype) may put its one-sentence description in frontmatter as `description: "…"` instead.
- `**Type:**` is one of `task`, `bug`, `research`, `prototype`, `grilling`, `review`. Without it a ticket counts as `task`.
- A `bug` ticket has up to three sections between the tracker lines and the criteria: `## Was passiert` (required; the same text, on one line, is the `**What to build:**` line), then the optional `## Was passieren sollte` and `## Schritte zum Nachstellen` (English: `What happens`, `What should happen`, `Steps to reproduce`). Its criteria say that a test reproduces the bug and passes after the fix and, when there are steps, that the steps no longer show it. Fixing it starts with reproducing it and a failing test.
- `**Blocked by:**` lists ticket numbers of the same feature, or is left out.
- `**Status:**` is one of the strings in `triage-labels.md`, plus `claimed`, `resolved` and `archived`. Only the first word counts; a comment after it (`ready-for-human — waits for a Mac`) is allowed.
- Criteria are `- [ ]` / `- [x]` items before `## Comments`, under `## Abnahmekriterien` (the tickets in this repo are German; the board writes the heading in the app's language). Checklists under `## Comments` or inside code blocks are not criteria, and a `Status:` there is not the ticket's status.
- Do not write the same field twice: never add `status`, `type`, `title` or `blocked_by` to the frontmatter of a ticket that has the line, because the frontmatter wins and the line goes stale.

### Fields the board manages

The board adds these to a ticket's frontmatter. Leave them as they are, and keep them when you edit the file:

- `stage`: the board column, when it differs from the column of the status
- `references`: linked files, as paths relative to the repo root
- `sessions`: IDs of Claude Code sessions started from the ticket
- `archived_from`: the status line before archiving; restoring brings it back

## Closing implementation tickets

Closing is part of implementing a ticket, including via `/implement`. Update the ticket file in the same commit as the work, or in a follow-up commit.

- Tick each acceptance criterion (`- [x]`) that is implemented and was checked. Leave every other one unticked.
- All criteria ticked: set `**Status:** resolved`.
- Otherwise keep the current status and add a note under `## Comments` saying what is missing and why.
- Record deviations, known limits and anything not verified (for example only tested against a fake `claude`) under `## Comments`. Ticking a criterion does not hide them.

`resolved` is the only "finished" status; do not use `done`.

## When a skill says "publish to the issue tracker"

Create a new file under `.scratch/<feature-slug>/` (creating the directory if needed), in the format from "File formats". A new feature folder gets a `spec.md` with `title` and `description` in its frontmatter; a new ticket gets the next free number in its `issues/` folder.

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the issue number directly.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `.scratch/<effort>/map.md` (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: `.scratch/<effort>/issues/NN-<slug>.md`, numbered from `01`, with the question in the body and a one-sentence `description` in frontmatter (see "File formats"). A `Type:` line records the ticket type (`research`/`prototype`/`grilling`/`task`); a `Status:` line records `claimed`/`resolved`.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every file it lists is `resolved`.
- **Frontier**: scan `.scratch/<effort>/issues/` for files that are open, unblocked, and unclaimed; first by number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.
