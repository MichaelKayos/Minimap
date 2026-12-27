---
name: prove-pr-done
description: Proves that a GitHub pull request in the stage `in-review` is done: checks every ticked acceptance criterion of its tickets against evidence on the PR's head commit (code, tests, CI run, the command results), gives a verdict per ticket, and on success adds the label `done`; on failure the PR goes back to `in-development`. Only for PRs in `stage:in-review`. Use when asked to prove, verify or accept a PR, or to check that its tickets are really done ("beweisen, dass es fertig ist", "PR abnehmen", "Nachweis prüfen").
---

# Prove a pull request is done

A proof is a review with evidence: each ticked criterion is shown met on the head commit, or it is not. The reviewer changes nothing in the code or the tickets (`docs/agents/issue-tracker.md`, "Closing implementation tickets"); the verdict goes to the PR and to the person who owns it. Only the user closes tickets and merges. Run the steps in order; each ends on its criterion.

## 1. Check the gate

```bash
gh pr view <pr> --json number,title,url,state,isDraft,labels,headRefName,headRefOid,body,statusCheckRollup
```

The PR must be open, not a draft, and in `stage:in-review`. Otherwise end here: name what is missing and offer `prepare-pr-review`.

Done when: the gate holds and you know the head commit.

## 2. Get the head commit

Open a read-only checkout of exactly that commit: a detached worktree (`git worktree add --detach .claude/worktrees/proof-<number> <headRefOid>` after `git fetch origin "pull/<number>/head"`, `node_modules` linked as `npm run worktree:add` does), or the existing PR worktree if its HEAD is that commit and it has no changes.

Done when: the checkout is at the head commit and clean.

## 3. Collect the claims

From the tickets the PR names (`.scratch/<area>/issues/NN-*.md` in body, branch and commits): every ticked criterion with its `Prüfung:` line, the ticket's `## Comments` with the commands and results the writer reported, and the CI run of the head commit (`gh pr checks <pr>`).

Add the rules of `DEFINITION_OF_DONE.md` in the repository root (bullets under `## Regeln`; the user maintains them) as claims of the PR as a whole.

Done when: you have a table of ticket or rule, criterion, claimed evidence. A ticket in the PR that is not in the review column (`stage: verify`) is a finding.

## 4. Check each claim

For each criterion, find the evidence yourself, without trusting the comment:

- Code: the file:line that implements it.
- Test: the test that asserts it, and that it runs green on the head commit (`npx vitest run <file>`; for E2E the CI job of the head commit or `node tests/e2e/run.mjs --files=<spec>` after `npm run build:e2e`).
- `manual` or `studio` criteria: what was done by hand and where it is recorded; when nothing is recorded, it is not proven.
- CI: `CI grün` passed on the head commit; a run on an older commit does not count.

Use fresh read-only subagents (`opus`) for large PRs, one per ticket, briefed with the ticket and the head commit, not your conclusion.

Each rule of the Definition of Done gets the same treatment, with evidence on the head commit.

Done when: every criterion and every rule is `belegt` (with file:line, test, run) or `nicht belegt` (with what is missing).

## 5. Give the verdict

Per ticket one line in the form of `docs/agents/issue-tracker.md`:

- `- <date>, Review: abnehmen — <Begründung>`
- `- <date>, Review: zurückgeben — <Begründung>`

Draft one PR comment with the table of step 4 and the verdict lines, show it to the user and post it on their yes (`gh pr comment <pr> --body-file -`). The ticket owner adds the lines to `## Comments`; this skill does not edit the tickets.

- All tickets `abnehmen` and every rule of the Definition of Done `belegt`: create the label `done` if missing (`gh label create done --color 1D76DB --description "Proven done, ready to merge"`), then `gh pr edit <pr> --add-label done`. The stage stays `in-review`, so the PR keeps exactly one; the review is over.
- Any `zurückgeben` or a rule `nicht belegt`: move it back with `stage-pr in-development`, and add `ready-for-dev` (`gh pr edit <pr> --add-label ready-for-dev`) only when nobody claims it; a claimed PR goes back to its assignees.

Remove the proof worktree (`npm run worktree:remove -- .claude/worktrees/proof-<number>`).

Done when: the comment is posted (or the user declined), the labels match the verdict, and the user knows whether the PR is ready to merge. The merge is theirs. Optional last step, once it is merged or proven done: offer `pr-retro` on how the PR got built.
