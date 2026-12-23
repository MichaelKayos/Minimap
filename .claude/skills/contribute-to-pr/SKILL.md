---
name: contribute-to-pr
description: Sets up work on a GitHub pull request that is already claimed (GitHub assignment), without touching the claim: labels the PR `contributor:<login>`, opens a worktree for its branch or reuses one, and writes its record in `.minimap/pull-requests/` with the user as contributor. Use when asked to contribute to, help on or work on a PR someone has claimed ("an PR mitarbeiten", "beim PR helfen", "Worktree für PR"). An unclaimed PR goes to `claim-pr`.
---

# Contribute to a claimed pull request

A claimed PR has an assignee (`claimed` plus a GitHub assignment, see `claim-pr`). Contributing leaves that claim as it is and adds the user by name: the label `contributor:<login>` shows on GitHub who else works on the PR. No comment is posted, nothing is pushed. Besides the label this skill prepares the place to work: the **worktree** of the PR branch and the **record** `.minimap/pull-requests/<id>.md` in it, with the user among its `collaborators` and listed under `## Mitarbeit`. Run the steps in order; each ends on its criterion.

## 1. Find the PR and its claim

The argument is a number, URL or branch; without one, take the PR of the current branch (`gh pr view`) or ask.

```bash
gh pr view <pr> --json number,title,url,state,headRefName,headRefOid,isCrossRepository,maintainerCanModify,assignees,labels
gh api user --jq .login
```

- No assignees and no pending or legacy claim: the PR is unclaimed. End here and offer `claim-pr`.
- Someone else assigned: name the assignee, then go on. Commits the user pushes land on the assignee's branch, so they agree it with the assignee first.
- User assigned: already theirs; go on.

Done when: the PR is open, you know its head branch and head commit, its assignee, and the user's login. A closed or merged PR ends the skill with that answer.

## 2. Add the user's label

Create the label if the repository lacks it (`gh label list --search "contributor:<login>"`), then set it:

```bash
gh label create "contributor:<login>" --color BFD4F2 --description "Contributes: <login>"
gh pr edit <pr> --add-label "contributor:<login>"
```

An assignee needs no contributor label; skip this step for them.

Done when: `gh pr view <pr> --json assignees,labels` shows `contributor:<login>` (or the user is the assignee).

## 3. Open the workspace

Look for a checkout of the head branch first: `git worktree list --porcelain`. Reuse it when found; otherwise create one from the main checkout:

```bash
git fetch origin "pull/<number>/head:<headRefName>"   # also works for forks
npm run worktree:add -- <headRefName>                 # .claude/worktrees/<headRefName with / as ->, node_modules linked
git -C <worktree> branch --set-upstream-to=origin/<headRefName>   # same-repo PRs only
```

Remove such a worktree only with `npm run worktree:remove -- <headRefName>`: it unlinks `node_modules` first, so git never deletes the main checkout's install. An agent that works in it enters it with `EnterWorktree` (`path`).

Done when: the worktree's HEAD equals the PR's head commit, and its uncommitted changes, if any, are named. A reused worktree that is behind gets `git pull --ff-only`; one that diverged is reported, not reset.

## 4. Write the record

Use the script of `claim-pr` with `--contributor`: it refreshes the GitHub metadata, reads all GitHub assignees, adds the user to `collaborators`, keeps `## Kommentare` and `## Übergaben`, and adds one line `- <date> · <login> · <worktree>` under `## Mitarbeit`.

```bash
S=.claude/skills/claim-pr/pr-record.mjs
gh pr view <pr> --json "$(node $S --fields)" | node $S --contributor <login> --worktree <worktree, relative to the repo root> --dir <worktree>
```

Leave the file uncommitted. Whether it goes onto the assignee's branch is the user's call; offer the commit in step 5.

Done when: the record exists in the worktree, `github.assignees` is unchanged, and `collaborators` and `## Mitarbeit` name the user.

## 5. Report

Say in a short block: the label, the worktree path, the branch and head commit, the assignee, the record path (uncommitted), and for a fork without `maintainerCanModify` that the user cannot push to the branch. Then ask with `AskUserQuestion` how to go on: start the work in the worktree (recommended), or commit the record onto the PR branch first.

Done when: the user has the worktree and record paths and has chosen the next step.
