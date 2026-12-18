# Issue tracker: Local Markdown

Issues and specs for this repo live as markdown files in `.scratch/`.

## Conventions

- `.scratch/` is grouped into product **areas** (_Bereich_ in `GLOSSARY.md`), one directory each. The folders under `.scratch/` are the list of areas, and each area's `spec.md` says what it covers; don't repeat the list or count elsewhere. To the board, each area is a feature. New tickets go into the area of the product they change, not into a folder per plan or phase.
- The area's spec is `.scratch/<area>/spec.md`: title, description and a list of the plans in it.
- A plan for a larger piece of work is a file under `.scratch/<area>/specs/<plan>.md`; its map, implementation plan or review sit next to it as `specs/<plan>-map.md`, `specs/<plan>-plan.md` and so on. Research, prototypes and images go under `research/<plan>/`, `prototype/<plan>/` and `assets/<plan>/`.
- Before the areas, each plan had its own feature folder. Every ticket from that time carries a ``**Früher:** `<old-feature>/<NN>` `` line with its old number; the full table is in `docs/agents/scratch-migration/`. Keep the line.
- Implementation issues are one file per ticket at `.scratch/<area>/issues/<NN>-<slug>.md`, numbered from `01`, never a single combined tickets file
- Triage state is recorded as a `**Status:**` line near the top of each issue file (see `triage-labels.md` for the role strings)
- Comments and conversation history append to the bottom of the file under a `## Comments` heading

The workflow board in Minimap reads and writes these files (`.scratch/workflow-board/specs/ai-workflow.md`). Keep to the formats below so that the board shows every feature and ticket correctly.

## File formats

### Feature: `spec.md`

Every feature folder has a `spec.md` that starts with frontmatter:

```markdown
---
title: "Workflow-Board für Markdown-Tickets"
description: "One sentence: what the feature is or does for the user."
epic: "launch"
---

# Workflow-Board für Markdown-Tickets

…the spec…
```

- `title` is the feature's name. Keep it equal to the first `# ` heading: the board changes the heading together with the name only while the two match.
- `description` is one sentence, without Markdown, at most about 160 characters. It is read **only** from the frontmatter; the board does not fall back to the first paragraph, so a spec without it shows no description. Do not repeat it as a paragraph in the body.
- Write both as double-quoted strings.
- `epic: "<id>"` is optional and puts the feature into an epic of `.minimap/workflow.json` (see `epics` there). It is the only place of the assignment: `workflow.json` holds no list of features per epic. The line moves with the `spec.md`, so renaming or moving the folder keeps the epic. A feature belongs to at most one epic, and tickets never hang on an epic, only features do. An epic is a view on the board, not a folder.
- `sessions: ["<id>", …]` lists Claude Code sessions linked to the feature itself rather than to one of its tickets (sessions/54). The board writes it when a session starts from "New session" on the feature's board or with the feature picked under "Link to" in the "New session" dialog (sessions/60), from the "Link …" dialog or by dragging in the session tree; leave it as it is.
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

- `# NN: Title`: the number matches the file name. Every ticket has this heading, wayfinding tickets too.
- Tracker lines are written in bold, in every ticket including wayfinding tickets: `**Type:**`, `**Status:**`, `**Blocked by:**`.
- `**What to build:**` is the description on the board's card. A ticket that asks a question instead (wayfinding: research, grilling, prototype) may put its one-sentence description in frontmatter as `description: "…"` instead.
- `**Type:**` is one of `task`, `bug`, `research`, `prototype`, `grilling`, `review`. Without it a ticket counts as `task`.
- A `bug` ticket has up to three sections between the tracker lines and the criteria: `## Was passiert` (required; the same text, on one line, is the `**What to build:**` line), then the optional `## Was passieren sollte` and `## Schritte zum Nachstellen` (English: `What happens`, `What should happen`, `Steps to reproduce`). Its criteria say that a test reproduces the bug and passes after the fix and, when there are steps, that the steps no longer show it. Fixing it starts with reproducing it and a failing test.
- `**Blocked by:**` lists ticket numbers of the same feature (`03, 05`), or is left out. A ticket in another feature is named with its folder: `sessions/28`. The board shows it on the card as `sessions #28`, counts it as a blocker and opens it from the ticket details.
- `**Status:**` is one of the strings in `triage-labels.md`, plus `claimed`, `resolved` and `archived`. Only the first word counts; a comment after it (`ready-for-human — waits for a Mac`) is allowed.
- Criteria are `- [ ]` / `- [x]` items before `## Comments`, under `## Abnahmekriterien` (the tickets in this repo are German; the board writes the heading in the app's language). Checklists under `## Comments` or inside code blocks are not criteria, and a `Status:` there is not the ticket's status.
- Do not write the same field twice: never add `status`, `type`, `title` or `blocked_by` to the frontmatter of a ticket that has the line, because the frontmatter wins and the line goes stale.

### Fields the board manages

The board adds these to a ticket's frontmatter. Leave them as they are, and keep them when you edit the file:

- `stage`: the board column, when it differs from the column of the status. Two statuses take precedence over `stage` (`columnOf` in `src/shared/workflow/board.ts`): `resolved` always stands in the closed column, so a `stage` left over from review does no harm and stays; `needs-triage` or `needs-info` stands in the column its status is mapped to, whatever `stage` says, and the board neither moves it by `stage` nor writes one for it. Every other status follows `stage` when the column exists. Setting the status by hand in the board's ticket details (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`) changes only the status word, keeps a comment after it and removes `stage`, so the card follows the new status.
- `references`: linked files, as paths relative to the repo root
- `sessions`: IDs of Claude Code sessions started from the ticket
- `archived_from`: the status line before archiving; restoring brings it back
- `resolved_from`: the status line before the board closed the ticket; "Wieder öffnen" (Reopen) brings it back and removes the field. A ticket reopened without it becomes `needs-triage`. Closing a ticket by hand (editing `Status:`) does not write it.
- `sunset_from`: the status line before the feature was sunset and the ticket became `wontfix`; reviving the feature with "restore tickets" brings it back for every ticket that is still `wontfix` and removes the field. Reviving without that option leaves the tickets and the field as they are.

Because of that precedence, the board does not move a ticket that is `needs-triage` or `needs-info` to another column: a triage (or setting the status by hand) moves it by changing the status. New tickets start as `needs-triage` without `stage`.

### Check plan per criterion

When grilling or drafting tickets, propose a check and expected outcome for each criterion. Agree on depth with me based on risk. Use standard for the planned check, review to add independent review and critical to require human confirmation as well. Add one line directly below the criterion in the form `  - Prüfung: <Art> · <Erwartung> · <Referenz>`. The reference is manual, studio or workflow:ID@Version. Never include a command. A plan grants no permission and counts as no evidence. Keep the two leading spaces. Compare the content for documentation, test interactions for interfaces and verify recovery for migrations. Adjust the depth at the user’s request.

```md
- [ ] Dialog opens
  - Prüfung: standard · Focus is in the first field · studio
```

### Evidence for acceptance criteria

Under each ticked criterion, add one or more lines in the form `  - Beleg: <art> · <text> · <commit>`. Keep the two leading spaces and the German keywords in every language. Use `test`, `befehl` (command), `screenshot`, `commit` or `manuell` (manual). Give the command and its result briefly. Keep long logs out of the ticket. Include the full or abbreviated hash of the commit you checked. Only `manuell` may omit the last separator and hash. Screenshots follow the image rules below. Each line records a report from the implementing session and carries no independent confirmation.

```md
- [x] Dialog opens
  - Beleg: test · npm test passed · 123abcd
  - Beleg: screenshot · ![Dialog](assets/03-dialog-1.png) · 123abcd
```

### Images: `issues/assets/`

Screenshots and other images of a ticket live in the feature's `issues/assets/` folder, named `<NN>-<slug>-<i>.<ext>` after the ticket (`03-button-missing-1.png`), and are linked with a path relative to the ticket: `![Screenshot 1](assets/03-button-missing-1.png)`. The board writes them this way when a bug is created with pasted or dropped images (PNG, JPEG, WebP or GIF, at most 10 MB each, at most 5), under `## Was passiert` after the text, and shows them in the ticket details. Never reuse a number that already has images in `assets/`.

### Workflow configuration: `.minimap/workflow.json`

The board's columns, status mapping, base folder and session templates are stored per computer by default. A repository can share them with the team in `.minimap/workflow.json` (always this path, relative to the folder opened in Minimap, even when `root` names another base folder). When the file exists, the board reads its configuration from it, follows changes made outside the app, and "Workflow konfigurieren" saves into it, but only onto the state it read; "Im Repository speichern" creates it from the local configuration and never overwrites an existing file. Without the file, the local configuration applies. A file that cannot be read, or that has a newer `version`, is ignored and the local configuration applies.

```json
{
  "version": 1,
  "root": ".scratch",
  "columns": [
    { "id": "inbox", "title": "Eingang", "color": "slate" },
    { "id": "clarify", "title": "Klären", "color": "violet" },
    { "id": "ready", "title": "Bereit", "color": "teal" },
    { "id": "build", "title": "Bauen", "color": "orchid" },
    { "id": "verify", "title": "Nachprüfen", "color": "moss" },
    { "id": "closed", "title": "Geschlossen", "color": "stone" }
  ],
  "mapping": {
    "needs-triage": "inbox",
    "needs-info": "clarify",
    "ready-for-agent": "ready",
    "ready-for-human": "verify",
    "wontfix": "inbox",
    "claimed": "build",
    "resolved": "closed"
  },
  "fallback": "inbox",
  "sessionTarget": "build",
  "ticketSession": true,
  "featureSession": true,
  "epics": [
    { "id": "launch", "title": "Launch 1.0", "description": "Everything needed for the first release." }
  ],
  "prompt": "…",
  "featurePrompt": "…",
  "boardPrompt": "…",
  "worktreeDefault": false,
  "worktreeLocation": ""
}
```

- `version`: the format, currently `1`. Without it the file counts as version 1.
- `root`: the base folder of the features, relative to the folder, without `/` at the end.
- `columns`: 2 to 12 columns in board order. `id` is lowercase letters, digits, `-` and `_` (at most 40) and is what `stage` holds; `title` is at most 40 characters; `color` is one of `slate`, `violet`, `teal`, `orchid`, `moss`, `stone` (the former `blue`, `amber`, `green` are converted).
- `mapping`: the column of each status; `resolved` names the closed column. `fallback`: the column for a missing or unknown status. `sessionTarget`: the column a ticket moves to when a build session starts (`""` keeps it); the columns right of it, before the closed one, are the review columns ("Nachprüfen"; _Prüfspalte_, see **Spalte** in `GLOSSARY.md`). A column's `id` stays when its title changes.
- `epics`: the epics, a group of features shown as a card on the feature overview (_Epic_, see `GLOSSARY.md`). Each entry has `id`, `title` and an optional `description` (one sentence, without Markdown). The order of the list is the order on the board. `id` is lowercase letters, digits, `-` and `_` (at most 40) and is what `epic:` in a feature's `spec.md` holds; it stays fixed after creation, only `title` and `description` change. `title` is at most 80 characters and `description` at most 1000; a longer description is cut. Invalid entries are ignored when reading and dropped when Minimap next writes the file. The file holds no assignment of features; that is `epic:` in the `spec.md`.
- `ticketSession`, `featureSession`: whether "Neues Ticket" and "Neues Feature" start a session by default. `prompt`, `featurePrompt`, `boardPrompt`: the former single session prompts. As long as no template file (in `.minimap/templates/` or locally) offers any of the entries `ticket`, `new-ticket`, `new-feature` or `feature-session`, they fill the built-in templates "Ticket bearbeiten", "Feature klären" and "Feature testen"; "Workflow konfigurieren" no longer edits them, its "Vorlagen" tab edits the template files instead. This is decided for all three together, not per prompt: once a template file offers one of these four entries, none of the three is the source of the built-in set any more and the board no longer writes them to this file. Template files for other entries only (`epic-session`, `session`, `worktree`, `auto-ticket`, `auto-bug-ticket`) change nothing here. The offer in the "Vorlagen" tab to store the built-in templates as files, and the question on saving the first template, still only appear while no template file exists at all.
- `worktreeDefault`, `worktreeLocation` (worktree-management/05): whether new sessions start in a new worktree by default when neither ticket nor feature has one (default `false`), and where worktrees live, absolute or relative to the folder (empty: next to the folder under `<folder name>.worktrees`).
- Missing or invalid values fall back to the defaults, the same way as for the local configuration. The board writes the known keys in this order, indented by two spaces, with a newline at the end. Keys it does not know, at the top level and inside `epics` entries, are kept after the known ones when it writes the file.

### Session templates: `.minimap/templates/`

A session template is the first message for a session started from the board, with the places where it is offered. Each template is one file `<id>.md`: the id is the file name: lowercase letters and digits in groups joined by single `-` (`bug-diagnose`, not `-a`, `a--b` or `a-`), at most 60 characters. Shared templates live in `.minimap/templates/` (relative to the folder opened in Minimap, like `workflow.json`); personal ones in `templates/` in Minimap's user data folder, next to the local workflow configuration, in the same format. A local template with the same id as one in the repository replaces it for that user. Minimap follows changes made outside the app; a file that does not fit (no frontmatter, invalid name, not UTF-8, larger than 1 MB, prompt longer than 10,000 characters) is skipped and the other templates stay.

```markdown
---
name: "Bug-Diagnose"
description: "Bug nachstellen und mit /diagnosing-bugs eingrenzen."
entries:
  - bug-ticket
  - new-bug
default:
  - bug-ticket
  - new-bug
target: "build"
---

/diagnosing-bugs {{file}}

…
```

- `name`, `description`: shown in the picker; without `name` the id is used.
- `entries`: where the template is offered: `ticket` (a ticket card of any type except `bug`), `bug-ticket` (a card of type `bug`), `new-ticket`, `new-bug`, `new-feature`, `feature-session` ("Neue Session" on a feature's board), `epic-session` ("Neue Session in diesem Epic" in an epic card's menu; placeholders `{{name}}`, `{{epic}}`, `{{beschreibung}}`, `{{features}}`), `session` ("Session ohne Feature": the arrow next to "Mit Optionen" in the sessions grid, and "Neue Session mit Datei…" in the explorer), `worktree` ("Zusammenführen …" on a worktree; placeholders `{{worktree}}`, `{{branch}}`, `{{base}}`) and `prototype` ("Prototyp erstellen" in the Studio; only the template with id `clickdummy` is used there). Then `auto-ticket` and `auto-bug-ticket`: the templates the Autopilot starts without a click at a ticket of type `task` (`auto-ticket`) or `bug` (`auto-bug-ticket`); they take the same placeholders as `ticket`. A click on a card never uses them. Unknown values are ignored.
- `default`: the entries for which it is the default; only entries listed in `entries` count. If several templates are the default for an entry, the local one wins, then the first by id; if none is, the first offered by id. Exception: `session` has no implicit default. Its main button starts without a template; a template marked as default for `session` is only preselected in the picker.
- `target`: the column a ticket moves to when the session starts. Without it, `sessionTarget` of the workflow configuration applies; `target: ""` keeps the ticket where it is; an unknown column counts as missing.
- `provider` (optional): default provider for this template (`claude` or `gemini`). Unknown or invalid values are silently ignored. Can still be overridden in the "Neue Session" dialog.
- `model` (optional): default model for this template (a Claude alias such as `opus`/`sonnet`/`haiku` or a dashed model ID such as `gemini-4-neon-high`). Invalid values are silently ignored. Can still be overridden in the "Neue Session" dialog.
- Below the frontmatter: the prompt, with the same placeholders as the prompts in the workflow configuration (`{{file}}`, `{{spec}}`, `{{task}}` …). Skills are written into the text (`/grilling …`).
- For `session` there is no ticket and no feature, so the only placeholder is `{{datei}}`/`{{file}}`: the mention of the file (`@path`, as when dragging it onto a terminal) when the session starts from "Neue Session mit Datei…", otherwise empty. When the clicked file belongs to a multi-selection in the explorer, it holds the mentions of all selected files in tree order, separated by spaces (`@a @b`); selected folders are left out. A template that does not use it gets the mention at the start of the prompt, so put `{{file}}` after a skill (`/grilling {{file}}`) to keep the skill first. Since one template has one text for all its entries, a template offered at `session` should not also be offered at entries whose placeholders it would need.
- In every template and at every entry, `{{worktree}}`, `{{branch}}` and `{{base}}` hold the worktree the session starts in: its name (the last part of its folder), its branch and the branch it was created from (for a worktree Minimap did not create, the branch of the main folder). Minimap fills them when the session starts, after the worktree exists; in the picker and the "Neue Session" dialog they still show as written. Without a worktree they are empty, and spaces they leave at the end of a line are removed. They have no German alias.
- A session started in a worktree also gets a fixed paragraph at the end of its first message, shown and editable in the "Neue Session" dialog: worktree, branch, base, "commit on this branch, do not merge it yourself" and, with a ticket, the ticket's path in the worktree. Its process gets `MINIMAP_WORKTREE`, `MINIMAP_WORKTREE_BRANCH`, `MINIMAP_WORKTREE_BASE` and `MINIMAP_PORT_BASE`, the first of 10 ports (`MINIMAP_PORT_BASE` to `+9`) that no other worktree on the machine has; the block stays with the worktree until Git no longer lists it.
- The picker for `session` does not start a session: its button is "Weiter" ("Continue") and opens the "Neue Session" dialog with the prompt filled in, where folder, worktree and model are chosen.
- Minimap writes the keys in this order, strings in double quotes, lists as `- ` lines (`[]` when empty), with LF (`
`) line endings and a newline at the end. Saving rewrites the whole file: other frontmatter keys are not kept.

### Worktree preparation: `.worktreeinclude` and `.minimap/worktree.json`

When Minimap creates a worktree for a session, it prepares it before `claude` starts, as steps of the build: "Worktree wird angelegt", "Dateien werden kopiert", "Worktree wird vorbereitet" (the last one only when there are commands). Both files are optional and checked in for the team; "Projekt einrichten …" creates neither, the setup session may suggest `.minimap/worktree.json`.

- `.worktreeinclude` in the root folder, the same format Claude Code, Codex, Conductor and worktrunk read: `.gitignore` syntax; Minimap copies the files that are ignored by Git **and** match a pattern from the root folder into the new worktree (tracked files never). Into a wholly ignored folder (such as `node_modules/`) a pattern only reaches if it matches the folder itself, starts with the folder (`vendor/**/config.json`), or, for `**/…` and patterns without `/`, if the first name after `**/` is one of the folder's names. Symbolic links and files that already exist in the worktree are skipped.
- `.minimap/worktree.json`, read from the new worktree, holds the commands per operating system:

```json
{
  "setup": {
    "windows": ["npm ci", "copy .env.example .env"],
    "posix": ["npm ci", "cp .env.example .env"]
  }
}
```

- `setup.windows` runs in `cmd.exe`, `setup.posix` in `/bin/sh` on macOS and Linux, each in the worktree, one after the other; a single command may be a string. An empty list means no preparation. Invalid entries count as missing.
- Without commands for the system, Minimap installs by lockfile in the worktree root, one per ecosystem: `bun.lock`/`bun.lockb` `bun install`, `pnpm-lock.yaml` `pnpm install`, `yarn.lock` `yarn`, `package-lock.json`/`npm-shrinkwrap.json` `npm ci`, `uv.lock` `uv sync`, `poetry.lock` `poetry install`, `Pipfile.lock` `pipenv sync`, `Gemfile.lock` `bundle install`, `composer.lock` `composer install`. Without a lockfile there is no preparation step. `node_modules` is never linked to the main folder.
- The commands get `MINIMAP_WORKTREE` (name), `MINIMAP_WORKTREE_BRANCH`, `MINIMAP_WORKTREE_BASE` and `MINIMAP_PORT_BASE`, like the session started there. Their output can be expanded under the step. If a step fails, it stays as failed with "Trotzdem starten" (start in the worktree without the rest of the preparation) and "Abbrechen"; the worktree remains either way.

### Setup record: `.minimap/setup.json`

"Projekt einrichten …" (File menu, or the hint in the header of a folder that is not set up) creates what agents need in a folder: the agent file, `GLOSSARY.md`, `docs/agents/issue-tracker.md`, `triage-labels.md` and `domain.md`, `docs/adr/README.md`, the ticket folder (with a first feature "Erste Schritte" / "Getting started" and its ticket `01` "check the setup", only if the folder has no feature yet), `.minimap/workflow.json` and the starting session templates. It writes only after confirmation in its dialog and only what is missing; an existing `AGENTS.md` (or, without it, `CLAUDE.md`) gets a section between `<!-- minimap:start -->` and `<!-- minimap:end -->` that points to `docs/agents/`, unless it already has one or already mentions `docs/agents/` (its own section for agents, with or without the markers). Its last step writes `.minimap/setup.json`; while the file exists, the folder counts as set up. A run that fails writes no `setup.json`, and the next run continues without overwriting anything.

The built-in contents are a generic copy of this repository's own `docs/agents/` and of the "Agent skills" section of `CLAUDE.md`, without Minimap's own areas and rules, in `src/shared/setup/content/<language>/<template>.md`. The first time a folder that is not set up is opened, the dialog opens by itself once (remembered in `setupOffered` in `settings.json` in the user data folder; `"setupAutoOffer": false` there turns this off). With "Danach eine Einrichtungs-Session starten" (checked by default), a Claude session starts after the setup with the prompt from the template `init-session`: it interviews the user and checks that everything fits the app and its workflow. Like every template, `setup-templates/init-session.md` in the user data folder replaces it.

```json
{
  "version": 1,
  "minimap": "0.1.0",
  "language": "de",
  "agentFile": "AGENTS.md",
  "files": {
    "AGENTS.md": { "template": "agents", "templateVersion": 1, "source": "builtin", "mode": "file", "hash": "sha256:…" },
    "CLAUDE.md": { "template": "claude-import", "templateVersion": 1, "source": "builtin", "mode": "file", "hash": "sha256:…" },
    "GLOSSARY.md": { "template": "glossary", "templateVersion": 1, "source": "user", "mode": "file", "hash": "sha256:…" },
    "docs/agents/issue-tracker.md": { "template": "issue-tracker", "templateVersion": 1, "source": "builtin", "mode": "skipped" }
  }
}
```

- `version`: the format, currently `1`. A file with a newer `version` is left unchanged; the folder still counts as set up.
- `minimap`: the app version of the last setup. `language`: the language of the written files (`de`, `en`), chosen in the dialog under "Sprache der Dateien" ("Language of the files") and preset to the app's language; it applies to everything the setup writes, including `workflow.json`, the first feature, the session templates and the prompt of the setup session, while the template ids stay the same in both languages. `agentFile`: the file with the Minimap section.
- `files`: one entry per file the setup looked at. `template` and `templateVersion`: the built-in template and its number, which grows when its content changes. A `section` entry names `agents-section`, the template of the section alone; a created `AGENTS.md` names `agents`, which contains the same section. `source`: `builtin`, or `user` for a template from `setup-templates/<template>.md` (or `<template>.<language>.md`) in Minimap's user data folder. `mode`: `file` (created), `section` (section added) or `skipped` (existed, left untouched). `hash`: SHA-256 of what was written; for `section` only of the section.
- The ticket folder is only in `workflow.json`; session templates and `workflow.json` are not listed. No dates: they would only be noise in git.

## Closing implementation tickets

Implementing a ticket, including via `/implement`, ends in review, not in closing it. A review session gives a verdict. Only the user closes the ticket. Update the ticket file in the same commit as the work, or in a follow-up commit.

When implementing:

- Run `npm run check` and `npm run quality:change` (`fallow audit` against the merge base with `main`; pass `-- --base <ref>` if the work builds on another branch) before ticking any criterion, and tick only after both passed: a change adds no new finding. A failed run goes under `## Comments` with its output (the failing step and its error lines), and the criteria it affects stay unticked. This is a rule, not a hook (decision in `.scratch/quality/spec.md`, "Nutzer").
- Tick each acceptance criterion (`- [x]`) that is implemented and was checked. Leave every other one unticked.
- All criteria ticked: move the ticket to the review column by setting `stage` in its frontmatter to that column's ID (`verify`, "Nachprüfen", in the board's default configuration; see `.minimap/workflow.json` or the board's configuration). Keep the status; do not set `resolved`.
- Otherwise keep the current status and column, and add a note under `## Comments` saying what is missing and why.
- Record deviations, known limits and anything not verified (for example only tested against a fake `claude`) under `## Comments`. Ticking a criterion does not hide them.

When reviewing a ticket, verify the commit and each ticked criterion against its evidence yourself. Leave the ticket in review. Do not edit the code, ticket, checkboxes, status or `stage`. Return one line for `## Comments` with today's date (YYYY-MM-DD) and a reason. Keep the verdict words as shown.

- `- <Datum>, Review: abnehmen — <Begründung>`
- `- <Datum>, Review: zurückgeben — <Begründung>`

An independent review is read-only. The user can copy the line into `## Comments` without granting write access. The last valid line wins. Only the user decides whether to accept or send back the work. On boards without a review column, leave the ticket open for that decision.

`resolved` is the only "finished" status; do not use `done`. Wayfinding tickets (`research`, `prototype`, `grilling`) still resolve themselves, see "Wayfinding operations".

## When a skill says "publish to the issue tracker"

Create a new ticket in the `issues/` folder of the matching area, with the next free number, in the format from "File formats". A new plan goes to `.scratch/<area>/specs/<plan>.md` and gets a line in the area's `spec.md`. Create a new area folder (with a `spec.md` with `title` and `description` in its frontmatter) only when no area fits.

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the issue number directly.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `.scratch/<effort>/map.md` (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: `.scratch/<effort>/issues/NN-<slug>.md`, numbered from `01`, with the question in the body and a one-sentence `description` in frontmatter (see "File formats"). Like every ticket it has a `# NN: Title` heading. A `**Type:**` line records the ticket type (`research`/`prototype`/`grilling`/`task`); a `**Status:**` line records `claimed`/`resolved`.
- **Blocking**: a `**Blocked by:** NN, NN` line near the top (`<feature>/NN` for a ticket in another feature). A ticket is unblocked when every file it lists is `resolved`.
- **Frontier**: scan `.scratch/<effort>/issues/` for files that are open, unblocked, and unclaimed; first by number wins.
- **Claim**: set `**Status:** claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `**Status:** resolved`, then append a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.
