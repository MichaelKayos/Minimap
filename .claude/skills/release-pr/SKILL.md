---
name: release-pr
description: Releases the user's claim on a GitHub pull request: pushes the work in progress, posts a hand-over comment, removes the user from GitHub assignees, and marks the record in `.minimap/pull-requests/` as released. Use when the user stops working on a PR they claimed, hands it on, or asks to release or give back a PR ("PR freigeben", "PR abgeben", "Anspruch lösen").
---

# Release a pull request

Releasing ends the user's claim (see `claim-pr`) so someone else can take the PR. The work and the notes stay with the PR: the branch is pushed, the hand-over is a PR comment and a section in the record. Run the steps in order; each ends on its criterion.

## 1. Check the claim

```bash
gh pr view <pr> --json number,title,url,state,headRefName,assignees,labels
gh api user --jq .login
```

The user must be in GitHub assignees. Someone else's claim is not theirs to release: end with the assignee's name. No claim at all: nothing to release, say so.

Done when: the claim is the user's.

## 2. Push the work

Find the PR's worktree (`git worktree list --porcelain`, the head branch). Name its uncommitted changes and ask whether to commit them (`WIP: <what>`), then push. A worktree the user may not push from (a fork without `maintainerCanModify`) stays as it is; say so.

Done when: `git status` in the worktree is clean or the user chose to leave changes, and the branch on GitHub has the local commits.

## 3. Write the hand-over

Draft the comment and show it to the user before posting: what is done, what is open, the next concrete step, and anything the next person must know (failing checks, open review threads, decisions not yet in a ticket). Post it on their yes:

```bash
gh pr comment <pr> --body-file -
```

Done when: the comment is on the PR, or the user chose to release without one.

## 4. Release

```bash
gh pr edit <pr> --remove-assignee <login>
gh pr view <pr> --json assignees,labels
# Only if no assignees remain and no legacy assignment is pending, remove the marker.
# gh pr edit <pr> --remove-label claimed
S=.claude/skills/claim-pr/pr-record.mjs
gh pr view <pr> --json "$(node $S --fields)" | node $S --event released --dir <worktree>
```

Add the hand-over under `## Übergaben` of the record as `### <date> · <login>`, then commit and push the record (`PR #<number> freigegeben von <login>`). If the PR should go to the next developer, offer `ready-for-dev-pr`.

Keep the worktree unless the user asks to remove it (`npm run worktree:remove -- <branch>`, which unlinks `node_modules` first).

Done when: the user is unassigned and the record says `status: "released"` if free or stays claimed for the remaining assignees, and its commit is on the PR (or the reason it is not is named).
