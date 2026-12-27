---
description: "How tickets work in this project: Markdown files under {{tickets}}/, status, the review column and acceptance. Use when reading, creating, implementing or reviewing a ticket."
---

# Tickets in {{project}}

Tickets and specs are Markdown files under `{{tickets}}/`. The project's rules are in [{{agentFile}}](../../../{{agentFile}}), the formats in [docs/agents/issue-tracker.md](../../../docs/agents/issue-tracker.md) and the status words in [docs/agents/triage-labels.md](../../../docs/agents/triage-labels.md). Read them before you change a ticket; this skill only sums up the flow, and where they disagree, they win.

## Layout

- One folder per feature under `{{tickets}}/`, with a `spec.md` that has `title` and `description` in its frontmatter.
- One ticket per file: `{{tickets}}/<feature>/issues/<NN>-<slug>.md`, numbered from `01`, headed `# NN: Title`.
- Plans under `{{tickets}}/<feature>/specs/<plan>.md`.

## Status

- The `**Status:**` line at the top of a ticket holds its state; only its first word counts.
- The words: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`, plus `claimed`, `resolved` and `archived`.
- `resolved` is the only status for "done", and only the user sets it for an implemented ticket.
- Fields the board manages in the frontmatter (`stage`, `references`, `sessions` and those ending in `_from`) stay as they are.

## Implementing

1. Read the ticket with its acceptance criteria (`- [ ]` under `## Acceptance criteria`) and the tickets in `**Blocked by:**`.
2. Implement, and check each criterion the way its `Prüfung:` line says.
3. Tick every criterion that is met and checked (`- [x]`) and add a line `  - Beleg: <art> · <text> · <commit>` below it, keywords exactly as shown. Leave every other one open.
4. Once all are ticked, move the ticket to the review column: set `stage` in the frontmatter to the id of the review column from `.minimap/workflow.json`. The status stays.
5. Otherwise status and column stay, and `## Comments` says what is missing and why.

## Acceptance

- A review checks each ticked criterion against its evidence and changes neither code nor ticket.
- Its verdict is one line for `## Comments`: `- <YYYY-MM-DD>, Review: abnehmen — <reason>` (accept) or `- <YYYY-MM-DD>, Review: zurückgeben — <reason>` (send back), verdict words as shown.
- Only the user accepts and closes the ticket. Until then it stays in the review column.

## New ticket

Create it in the `issues/` folder of the matching feature, with the next free number and in the format from `docs/agents/issue-tracker.md`. It starts as `needs-triage`.
