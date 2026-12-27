---
name: continue-pr
description: Picks a pull request back up: goes to its worktree, merges the current `origin/main` into its branch, summarises where it stands (stage, blockers, tickets, CI, what main brought) and interviews the user on how to go on, ending in the matching skill or a recorded decision. Use when work on an existing PR resumes ("PR fortsetzen", "weiter am PR", "wo stehen wir", "Stand von main holen"), and as the step before each stage choice of the PR workflow.
---

# Continue a pull request

A PR is picked up again on a fresh base: first the current `main` comes in, then the user decides the next step on an up-to-date picture. The stages are free in both directions (`stage-pr`); this skill recommends one and offers all. Arguments: `continue-pr [pr]`. Run the steps in order; each ends on its criterion.

## 1. Find the PR and its worktree

The PR is a record id, a GitHub number or a branch. Without one, take the current branch: the record whose `branch` it is, or for a part branch `pr-<n>/<name>` the record of PR `<n>` (a part merges into its head branch; continue the head branch).

```bash
npm run worktree:list -- --pr <n>    # the head branch's worktree ("Kopf"); for a local PR: git worktree list
npm run worktree:add -- --pr <n>     # only when the head branch has no worktree
npm run worktree:add -- <branch>     # the same for a local PR, with the record's branch
```

Read the record `.minimap/pull-requests/<id>.md` in that worktree. No record, but a GitHub PR: write it first (`gh pr view <pr> --json "$(node .claude/skills/claim-pr/pr-record.mjs --fields)" | node .claude/skills/claim-pr/pr-record.mjs --sync --dir <worktree>`). No PR at all: offer `start-pr`. An agent that works in it enters it with `EnterWorktree` (`path`).

Done when: you are in the worktree of the PR's branch and have its record.

## 2. Merge the current main

`git -C <worktree> status --short` must be empty. A dirty tree may be another session's running work: show the changed files and ask with `AskUserQuestion` whether the user commits them, or leaves the PR as it is (this ends the skill). Set changes aside only by a commit the user agrees to.

```bash
BEFORE=$(git -C <worktree> rev-parse HEAD)
git -C <worktree> fetch origin main
git -C <worktree> merge --no-edit origin/main
```

Bring main in by merge, so the branch history stays as pushed. A conflict is resolved file by file with the user: show both sides and what each wants, write the resolution they agree to, then `git commit --no-edit`. A conflict the user does not want to resolve now: `git merge --abort` and report the conflicting files.

When `git rev-parse HEAD` differs from `$BEFORE`, run the fast loop against the old head: `npm run check:fast -- $BEFORE`. A red run goes under `## Kommentare` of the record and into the summary.

Done when: the branch contains `origin/main` (`git merge-base --is-ancestor origin/main HEAD`), or the user knows why not; and a merge that changed something has a fast-loop result.

## 3. Summarise the state

One short block, every bullet with a value or "keine":

- **Stufe:** `stage` of the record.
- **Blocker:** each entry of `blocked_by` with its reason; a blocking PR that is merged or a ticket that is `resolved` is marked as liftable.
- **Tickets:** the tickets under `## Tickets` of the record (or named in the PR's commits) that are not done, each with its column (`stage` in its frontmatter, see `docs/agents/issue-tracker.md`) and unticked criteria.
- **CI:** the last push's run (`gh pr checks <n>`, names of failing checks); for a record without `github`: "lokal".
- **Von main:** `git log --oneline --no-merges $BEFORE..HEAD` and `git diff --stat $BEFORE HEAD`, in a few lines; "nichts Neues" when HEAD did not move.
- **Überblick:** the PR's undertaking (`**Vorhaben:**` in its description, or "neben der Roadmap") and the line of `npm run ueberblick -- kurz`.
- **Fast loop:** green, red with the failing part, or not run.

Done when: the user has the block.

## 4. Interview

Without the summary of step 3 in context (a new session, or the workflow's interview step), rebuild it as in step 3 without merging again; "Von main" then comes from the last merge of `origin/main` (`git log -1 --merges`).

Ask with `AskUserQuestion`, up to four questions in one call, recommendation first in each:

1. **Nächste Stufe:** recommend from the summary with the table of `stage-pr` (open design questions: `design`; tickets not yet buildable: `refinement`; buildable tickets open: `in-development`; all tickets in the review column and CI green: `in-review`; proven ready: `done`). Name all five stages and `done` in the question; the options are the recommended one, staying in the current stage, and the next two in the table's order, and the free answer takes any other.
2. **Nächstes Inkrement:** what gets built or decided next, with two or three concrete candidates from the open tickets and questions.
3. **Blocker:** add one, lift the liftable ones, or none.
4. **Rückmeldung:** ask for feedback on the current state (`ready-for-feedback-pr`) or not now.

Done when: every question has an answer.

## 5. Act on it

- Write the decision under `## Kommentare` of the record, one line in the existing format with all four answers: `- <YYYY-MM-DD> · <login> · Fortgesetzt: <Stufe>, <Inkrement>[, Blocker: <dazu/gelöst>][, Rückmeldung]`, and commit it on its own (`PR <id>: fortgesetzt`).
- As a step of the PR workflow (`.minimap/workflows/pr-lebenszyklus.bpmn`), end here: the workflow's stage choice and its stage step follow; give the chosen stage as the value `ziel` for it.
- Standalone, call in this order: `block-pr` for blocker changes, `stage-pr <stage>` when the stage changes, then the stage's skill (the "Set by" column of `stage-pr`; `done` is `prove-pr-done`), and `ready-for-feedback-pr` when asked for.
- Push the merge and the record only when the user agrees (`git -C <worktree> push`); a local-only PR has nothing to push.

Done when: the decision is recorded and committed, and the next skill runs or the user ended there.
