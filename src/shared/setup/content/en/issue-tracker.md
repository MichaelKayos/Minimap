# Issue tracker: Local Markdown

Issues and specs for this project live as markdown files in `{{tickets}}/`.

## Conventions

- `{{tickets}}/` is grouped into **features** (product areas), one directory each. The folders under `{{tickets}}/` are the list of features, and each feature's `spec.md` says what it covers; don't repeat the list or count elsewhere. New tickets go into the feature of the product they change, not into a folder per plan or phase.
- The feature's spec is `{{tickets}}/<feature>/spec.md`: title, description and a list of the plans in it.
- A plan for a larger piece of work is a file under `{{tickets}}/<feature>/specs/<plan>.md`; its map, implementation plan or review sit next to it as `specs/<plan>-map.md`, `specs/<plan>-plan.md` and so on. Research, prototypes and images go under `research/<plan>/`, `prototype/<plan>/` and `assets/<plan>/`.
- Implementation issues are one file per ticket at `{{tickets}}/<feature>/issues/<NN>-<slug>.md`, numbered from `01`, never a single combined tickets file.
- Triage state is recorded as a `**Status:**` line near the top of each issue file (see `triage-labels.md` for the role strings).
- Comments and conversation history append to the bottom of the file under a `## Comments` heading.

The workflow board in Minimap reads and writes these files. Keep to the formats below so that the board shows every feature and ticket correctly.

## File formats

### Product ideas

Keep one idea per file, for example `{{tickets}}/ideen/03-search.md`. Use a unique number of at least two digits. The `ideen/` folder never counts as a feature.

```markdown
---
title: "Search the project"
description: "Find a ticket by its wording."
---

**Status:** offen
```

In the frontmatter of each feature's `spec.md`, list its ideas once, for example `ideas: ["ideen/03", "ideen/12"]`. Keep the number when renaming the file. Do not list features in the idea. Unknown numbers remain references. Only write `offen` or `verworfen`. The map derives `verfolgt` when a feature refers to the idea and `umgesetzt` when all such features are closed. A manual `verworfen` takes precedence.

### Feature: `spec.md`

Every feature folder has a `spec.md` that starts with frontmatter:

```markdown
---
title: "Name of the feature"
description: "One sentence: what the feature is or does for the user."
---

# Name of the feature

…the spec…
```

- `title` is the feature's name. Keep it equal to the first `# ` heading: the board changes the heading together with the name only while the two match.
- `description` is one sentence, without Markdown, at most about 160 characters. It is read **only** from the frontmatter; the board does not fall back to the first paragraph, so a spec without it shows no description. Do not repeat it as a paragraph in the body.
- Write both as double-quoted strings.
- `epic: "<id>"` is an optional line that puts the feature into an epic listed under `epics` in `.minimap/workflow.json`. Leave it out when the feature has no epic.
- `sessions: ["<id>", …]` lists Claude Code sessions linked to the feature itself rather than to one of its tickets. The board writes it; leave it as it is.
- A feature that is no longer pursued gets `Status: sunset` and an optional `Sunset reason:` line (see `triage-labels.md`). Do not add any other status line to a spec.

### Ticket: `issues/<NN>-<slug>.md`

Tickets use tracker lines in the body, not frontmatter, for their own data. This is also the format the board writes for new tickets:

```markdown
# 07: Short title

**What to build:** One or two sentences: what the ticket delivers.

**Type:** task

**Blocked by:** 03, 05

**Status:** needs-triage

## Acceptance criteria

- [ ] A checkable criterion.

## Comments
```

- `# NN: Title`: the number matches the file name. Every ticket has this heading, wayfinding tickets too.
- Tracker lines are written in bold, in every ticket including wayfinding tickets: `**Type:**`, `**Status:**`, `**Blocked by:**`.
- `**What to build:**` is the description on the board's card. A ticket that asks a question instead (wayfinding: research, grilling, prototype) may put its one-sentence description in frontmatter as `description: "…"` instead.
- `**Type:**` is one of `task`, `bug`, `research`, `prototype`, `grilling`, `review`. Without it a ticket counts as `task`.
- A `bug` ticket has up to three sections between the tracker lines and the criteria: `## What happens` (required; the same text, on one line, is the `**What to build:**` line), then the optional `## What should happen` and `## Steps to reproduce`. Its criteria say that a test reproduces the bug and passes after the fix and, when there are steps, that the steps no longer show it. Fixing it starts with reproducing it and a failing test.
- `**Blocked by:**` lists ticket numbers of the same feature (`03, 05`), or is left out. A ticket in another feature is named with its folder: `other-feature/28`. The board shows it on the card, counts it as a blocker and opens it from the ticket details.
- `**Status:**` is one of the strings in `triage-labels.md`, plus `claimed`, `resolved` and `archived`. Only the first word counts; a comment after it (`ready-for-human — waits for a Mac`) is allowed.
- Criteria are `- [ ]` / `- [x]` items before `## Comments`, under `## Acceptance criteria` (the board writes the heading in the app's language). Checklists under `## Comments` or inside code blocks are not criteria, and a `Status:` there is not the ticket's status.
- Do not write the same field twice: never add `status`, `type`, `title` or `blocked_by` to the frontmatter of a ticket that has the line, because the frontmatter wins and the line goes stale.

### Fields the board manages

The board adds these to a ticket's frontmatter. Leave them as they are, and keep them when you edit the file:

- `stage`: the board column, when it differs from the column of the status. The status `needs-triage` or `needs-info` takes precedence: such a ticket stands in the column its status is mapped to, whatever `stage` says, and the board neither moves it by `stage` nor writes one for it. Every other status follows `stage` when the column exists. Setting the status by hand in the board's ticket details changes only the status word, keeps a comment after it and removes `stage`, so the card follows the new status.
- `references`: linked files, as paths relative to the project root.
- `sessions`: IDs of Claude Code sessions started from the ticket.
- `archived_from`: the status line before archiving; restoring brings it back.
- `resolved_from`: the status line before the board closed the ticket; "Reopen" brings it back and removes the field. A ticket reopened without it becomes `needs-triage`. Closing a ticket by hand (editing `Status:`) does not write it.
- `sunset_from`: the status line before the feature was sunset and the ticket became `wontfix`; reviving the feature under "Edit" with the option to reopen its tickets brings it back for every ticket that is still `wontfix` and removes the field.

Because of that precedence, the board does not move a ticket that is `needs-triage` or `needs-info` to another column: a triage (or setting the status by hand) moves it by changing the status. New tickets start as `needs-triage` without `stage`.

### Check plan per criterion

When grilling or drafting tickets, propose a check and expected outcome for each criterion. Agree on depth with me based on risk. Use standard for the planned check, review to add independent review and critical to require human confirmation as well. Add one line directly below the criterion in the form `  - Prüfung: <Art> · <Erwartung> · <Referenz>`. The reference is manual, studio or workflow:ID@Version. Never include a command. A plan grants no permission and counts as no evidence. Keep the two leading spaces. Compare the content for documentation, test interactions for interfaces and verify recovery for migrations. Adjust the depth at the user’s request.

```md
- [ ] Dialog opens
  - Prüfung: standard · Focus is in the first field · studio
```

### Evidence for acceptance criteria

Under each ticked criterion, add one or more lines in the form `  - Beleg: <art> · <text> · <commit>`. Keep the two leading spaces and the keywords exactly as shown in every language. Use `test`, `befehl` (command), `screenshot`, `commit` or `manuell` (manual). Give the command and its result briefly. Keep long logs out of the ticket. Include the full or abbreviated hash of the commit you checked. Only `manuell` may omit the last separator and hash. Screenshots follow the image rules below. Each line records a report from the implementing session and carries no independent confirmation.

```md
- [x] Dialog opens
  - Beleg: test · npm test passed · 123abcd
  - Beleg: screenshot · ![Dialog](assets/03-dialog-1.png) · 123abcd
```

### Images: `issues/assets/`

Screenshots and other images of a ticket live in the feature's `issues/assets/` folder, named `<NN>-<slug>-<i>.<ext>` after the ticket (`03-button-missing-1.png`), and are linked with a path relative to the ticket: `![Screenshot 1](assets/03-button-missing-1.png)`. The board writes them this way when a bug is created with pasted or dropped images (PNG, JPEG, WebP or GIF, at most 10 MB each, at most 5). Never reuse a number that already has images in `assets/`.

### Workflow configuration: `.minimap/workflow.json`

The board's columns, status mapping and base folder are shared with the team in `.minimap/workflow.json` (always this path, relative to the folder opened in Minimap, even when `root` names another base folder). The board reads its configuration from it and follows changes made outside the app; "Configure workflow" saves into it. A file that cannot be read, or that has a newer `version`, is ignored and the configuration stored on the computer applies.

- `version`: the format, currently `1`.
- `root`: the base folder of the features, relative to the folder, without `/` at the end. Here: `{{tickets}}`.
- `columns`: 2 to 12 columns in board order, each with `id` (what `stage` holds), `title` and `color`.
- `mapping`: the column of each status; `resolved` names the closed column. `fallback`: the column for a missing or unknown status. `sessionTarget`: the column a ticket moves to when a build session starts; the columns right of it, before the closed one, are the review columns (by default the build column is `build` and the review column `verify`).
- `ticketSession`, `featureSession`: whether "New ticket" and "New feature" start a session by default.
- `worktreeDefault`, `worktreeLocation` (optional): whether new sessions start in a new worktree by default when neither ticket nor feature has one, and where worktrees live (absolute or relative to the folder; if absent, next to the folder under `<folder name>.worktrees`).

### Session templates: `.minimap/templates/`

A session template is the first message for a session started from the board, with the places where it is offered. Each template is one file `<id>.md` with frontmatter (`name`, `description`, `entries`, `default`, `target`) and the prompt below it. Shared templates live in `.minimap/templates/`; personal ones in `templates/` in Minimap's user data folder. A personal template with the same id replaces the shared one for that user. The id is the file name: lowercase letters and digits in groups joined by single `-` (`bug-diagnose`). `entries` says where the template is offered: `ticket`, `bug-ticket`, `new-ticket`, `new-bug`, `new-feature`, `feature-session`, `epic-session` (a session in an epic), `session` (a session without a feature), `worktree` ("Merge …" on a worktree), and `auto-ticket` and `auto-bug-ticket` (the Autopilot starts them without a click at a ticket of type `task` or `bug`). Which variables a template can use (such as `{{file}}`, `{{branch}}`, `{{ticket-title}}`), where they apply and what they give in this folder is listed in Minimap under Settings › Workflow › Templates › Variables; a variable that does not apply somewhere stays there as text. Skills are written into the prompt text (`/grilling …`).

### Worktree preparation: `.worktreeinclude` and `.minimap/worktree.json`

When Minimap creates a worktree for a session, it prepares it before `claude` starts. `.worktreeinclude` in the root folder (`.gitignore` syntax, as in Claude Code) names ignored files, such as `.env`, that are copied from the main folder into the worktree. `.minimap/worktree.json` names the commands per operating system, such as `{ "setup": { "windows": ["npm ci"], "posix": ["npm ci"] } }`; without them Minimap installs by lockfile (`npm ci`, `pnpm install`, `yarn`, `bun install`, `uv sync` …). Both files are optional and belong in the repository.

### Setup record: `.minimap/setup.json`

Minimap writes this file at the end of "Set Up Project …". While it exists, the folder counts as set up. It records which files the setup created, extended or left as they were. Do not edit it by hand.

## Closing implementation tickets

Implementing a ticket, including via `/implement`, ends in review, not in closing it. A review session gives a verdict. Only the user closes the ticket. Update the ticket file in the same commit as the work, or in a follow-up commit.

When implementing:

- Tick each acceptance criterion (`- [x]`) that is implemented and was checked. Leave every other one unticked.
- All criteria ticked: move the ticket to the review column by setting `stage` in its frontmatter to that column's ID (see `.minimap/workflow.json`). Keep the status; do not set `resolved`.
- Otherwise keep the current status and column, and add a note under `## Comments` saying what is missing and why.
- Record deviations, known limits and anything not verified under `## Comments`. Ticking a criterion does not hide them.

When reviewing a ticket, verify the commit and each ticked criterion against its evidence yourself. Leave the ticket in review. Do not edit the code, ticket, checkboxes, status or `stage`. Return one line for `## Comments` with today's date (YYYY-MM-DD) and a reason. Keep the verdict words as shown.

- `- <Datum>, Review: abnehmen — <Begründung>`
- `- <Datum>, Review: zurückgeben — <Begründung>`

An independent review is read-only. The user can copy the line into `## Comments` without granting write access. The last valid line wins. Only the user decides whether to accept or send back the work. On boards without a review column, leave the ticket open for that decision.

`resolved` is the only "finished" status; do not use `done`. Wayfinding tickets (`research`, `prototype`, `grilling`) still resolve themselves, see "Wayfinding operations".

## When a skill says "publish to the issue tracker"

Create a new ticket in the `issues/` folder of the matching feature, with the next free number, in the format from "File formats". A new plan goes to `{{tickets}}/<feature>/specs/<plan>.md` and gets a line in the feature's `spec.md`. Create a new feature folder (with a `spec.md` with `title` and `description` in its frontmatter) only when no feature fits.

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the issue number directly.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `{{tickets}}/<effort>/map.md` (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: `{{tickets}}/<effort>/issues/NN-<slug>.md`, numbered from `01`, with the question in the body and a one-sentence `description` in frontmatter (see "File formats"). Like every ticket it has a `# NN: Title` heading. A `**Type:**` line records the ticket type (`research`/`prototype`/`grilling`/`task`); a `**Status:**` line records `claimed`/`resolved`.
- **Blocking**: a `**Blocked by:** NN, NN` line near the top (`<feature>/NN` for a ticket in another feature). A ticket is unblocked when every file it lists is `resolved`.
- **Frontier**: scan `{{tickets}}/<effort>/issues/` for files that are open, unblocked, and unclaimed; first by number wins.
- **Claim**: set `**Status:** claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `**Status:** resolved`, then append a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.
