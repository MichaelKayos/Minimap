---
name: block-pr
description: Marks a pull request as blocked and records what blocks it (another PR, a ticket, a GitHub issue or anything else) in its record and, on GitHub, as the label `blocked` plus a comment with the blockers; also lifts a block when a blocker is resolved. Use when work on a PR has to wait for something ("PR blockiert", "wartet auf", "blocked by", "Blocker eintragen", "Blocker aufheben", "nicht mehr blockiert").
---

# Mark a pull request as blocked

`blocked` says: this increment cannot go on until its blockers are resolved. It sits beside every other label and changes neither the stage, the claim nor the draft. What blocks it lives in the record (`blocked_by` in `.minimap/pull-requests/<id>.md`), each blocker as a reference with a short reason. Run the steps in order; each ends on its criterion.

## 1. Find the PR

The argument is the PR (record id, GitHub number or branch; without one, the record whose `branch` is the current branch). Read the record in the PR's worktree (`npm run worktree:list` finds it).

- No record, but a GitHub PR: write it first (`gh pr view <pr> --json "$(node .claude/skills/claim-pr/pr-record.mjs --fields)" | node .claude/skills/claim-pr/pr-record.mjs --sync --dir <worktree>`).
- No PR at all: offer `start-pr`.

Done when: you have the record and its current `blocked_by`.

## 2. Name the blockers

Turn each blocker the user names into one reference, so anyone can follow it:

| Blocker | Reference | Kind |
| --- | --- | --- |
| another PR | its record id (`pr-…`), or `#<number>` / its URL when it has no record here | `pr` |
| a ticket | its path, `.scratch/<area>/issues/NN-*.md` | `ticket` |
| a GitHub issue | its URL | `issue` |
| anything else (a decision, a release, a person) | a short noun phrase | `other` |

The kind follows from the reference. Check that a PR or ticket reference exists (`ls .minimap/pull-requests/<id>.md`, `gh pr view <n>`, the ticket file); a reference that does not resolve goes back to the user. Each blocker gets a reason of a few words: what the PR waits for.

To lift a block, name the blocker (or `all`) the user says is resolved. On every run, also look at the blockers already listed: a blocking PR that is merged, or a ticket that is `resolved`, is offered for lifting.

Done when: every blocker to add or lift is a resolving reference, and the user agreed to the list.

## 3. Write the record

```bash
S=.claude/skills/claim-pr/pr-record.mjs
node $S --set --id <id> --block <reference> --reason "<grund>" --dir <worktree>   # once per blocker to add
node $S --set --id <id> --unblock <reference|all> --dir <worktree>                # once per blocker to lift
git -C <worktree> add .minimap/pull-requests && git -C <worktree> commit -m "PR <id>: Blocker <gesetzt|gelöst>"
```

The commit goes out with the branch's next push; push now only when the user asks.

Done when: the record's `blocked_by` lists exactly the open blockers and is committed.

## 4. Label and comment on GitHub

Only for a record with `github` set. Create the label if the repository lacks it (from `.minimap/pr-labels.json`), then:

- **Blockers left:** `gh pr edit <number> --add-label blocked` and post a comment in the PR's language: **Blockiert durch**, one line per blocker with a link (PR, ticket on the branch, issue) and its reason.
- **None left:** `gh pr edit <number> --remove-label blocked` and post one line naming what was resolved.

Refresh the record afterwards: `gh pr view <number> --json "$(node $S --fields)" | node $S --dir <worktree>`.

Done when: `gh pr view <number> --json labels` shows `blocked` exactly when `blocked_by` is not empty, and the comment is posted.
