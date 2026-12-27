---
name: stage-pr
description: Moves a pull request to a stage (`ideation`, `design`, `refinement`, `in-development`, `in-review`): exactly one `stage:` label on GitHub and the same `stage` in its record in `.minimap/pull-requests/`, also for a PR that is not on GitHub yet. Use when asked to move or set a PR's stage ("PR in Stufe …", "Stufe setzen", "PR zurück in Entwicklung"), and from every skill that moves a stage.
---

# Move a pull request to a stage

A PR is in exactly one **stage** at a time (**Stufe** in `GLOSSARY.md`), as the label `stage:<stage>` on GitHub and as `stage` in its record. The skills move it:

| Stage | The increment | Set by |
| --- | --- | --- |
| `ideation` | is being outlined | `start-pr` |
| `design` | is being designed: grilling, clickdummy | `ui-clickdummy`, the grilling hand-off (`AGENTS.md`) |
| `refinement` | is cut into buildable tickets | `ready-for-orchestrator` |
| `in-development` | is being built | `implement-feature`, `implement-ticket`; back from review by `prove-pr-done` or `ready-for-dev-pr` |
| `in-review` | is done and checked, waits for review | `prepare-pr-review` |

The order is a recommendation that shows the product-development lifecycle, not a gate: a PR moves to any stage, forward or back, whenever the work changes (back to `design` after a finding in review, `refinement` again for a next increment, `in-development` early for a spike). A skill sets the stage of the work it does; when that moves the PR back, it says so in one line, and the user may keep the current stage instead. `done` is no stage: `prove-pr-done` sets it beside `stage:in-review`. `continue-pr` recommends the next stage from this table after bringing in `main`. Run the steps in order; each ends on its criterion.

## 1. Find the PR

The arguments are the PR (record id, GitHub number or branch; without one, the record whose `branch` is the current branch) and the target stage. Read the record in the PR's worktree (`.minimap/pull-requests/<id>.md`; `npm run worktree:list` finds the worktree).

- No record, but a GitHub PR: write it first (`gh pr view <pr> --json "$(node .claude/skills/claim-pr/pr-record.mjs --fields)" | node .claude/skills/claim-pr/pr-record.mjs --sync --dir <worktree>`).
- No PR at all: offer `start-pr` with the stage as its argument.

Done when: you have the record, its current stage, and a target that is one of the five stages.

## 2. Set the label

Only for a record with `github` set. Missing labels come from `.minimap/pr-labels.json` (the loop of `sync-prs` step 4). Remove every other stage label the PR carries:

```bash
gh pr view <number> --json labels --jq '.labels[].name | select(startswith("stage:"))'
gh pr edit <number> --add-label "stage:<stage>" --remove-label "stage:<old>"   # one --remove-label per other stage label
```

Done when: `gh pr view <number> --json labels` shows exactly one stage label, the target.

## 3. Write the record

```bash
S=.claude/skills/claim-pr/pr-record.mjs
gh pr view <number> --json "$(node $S --fields)" | node $S --stage <stage> --dir <worktree>   # on GitHub
node $S --set --id <id> --stage <stage> --dir <worktree>                                   # local only
git -C <worktree> add .minimap/pull-requests && git -C <worktree> commit -m "PR <id>: Stufe <stage>"
```

The commit goes out with the branch's next push; push now only when the calling skill pushes or the user asks.

Done when: the record says `stage: "<stage>"` and is committed.
