---
name: claim-pr
description: Claims a GitHub pull request for the user (GitHub assignment and `claimed`), opens a worktree for it or reuses one, records it in `.minimap/pull-requests/`, summarizes its state and offers the next steps toward merge. Use when asked to claim, take over, pick up or continue a PR ("PR übernehmen", "PR beanspruchen"), or to hand a claimed PR on to someone else.
---

# Claim a pull request

A **claim** says on GitHub who works on a PR right now: GitHub assignees and the label `claimed`. One writer at a time, so two people never push to the same branch. The claim travels with the PR, and so does its **record**: `.minimap/pull-requests/<id>.md` on the PR branch (the PR itself, see `start-pr`), with assignees, stage, branch, worktree and GitHub metadata as frontmatter, the description, comments and hand-over notes as body. The worktree is local to this machine. Run the steps in order; each ends on its criterion.

## 1. Find the PR

The argument is a number, URL or branch; without one, take the PR of the current branch (`gh pr view`) or ask. Read it once:

```bash
gh pr view <pr> --json number,title,url,state,isDraft,author,headRefName,headRepositoryOwner,baseRefName,assignees,labels,mergeable,mergeStateStatus,reviewDecision,statusCheckRollup,body
gh api user --jq .login
```

Done when: the PR is open and you know its head branch, base, labels and the user's login. A closed or merged PR ends the skill with that answer.

## 2. Claim it

Read all GitHub assignees. If a legacy assignment label or pending assignment remains, resolve it with `triage-prs` first. If another person is assigned, offer `contribute-to-pr`. Never remove other assignees automatically. A takeover needs explicit agreement on the people to replace. Recheck the assignment immediately before editing. If already assigned, skip the assignment step.

```bash
gh pr edit <pr> --add-assignee <login>
gh pr view <pr> --json assignees,labels
```

Once verified, add the workflow marker `claimed` if missing and remove `ready-for-dev` if present. Leave any unrelated labels alone. If GitHub rejects the assignment, stop before claiming or pushing.

Done when the user is assigned, the marker is present and the team has agreed on a single writer.

## 3. Open the workspace

Look for a checkout of the head branch first: `git worktree list --porcelain`. Reuse it when found; otherwise create one from the main checkout:

```bash
git fetch origin "pull/<number>/head:<headRefName>"   # also works for forks
npm run worktree:add -- <headRefName>                 # .claude/worktrees/<headRefName with / as ->, node_modules linked
git -C <worktree> branch --set-upstream-to=origin/<headRefName>   # same-repo PRs only
```

Remove such a worktree only with `npm run worktree:remove -- <headRefName>`: it unlinks `node_modules` first, so git never deletes the main checkout's install. An agent that works in it enters it with `EnterWorktree` (`path`).

Done when: the worktree's HEAD equals the PR's head commit (`gh pr view <pr> --json headRefOid`), and its uncommitted changes, if any, are named. A reused worktree that is behind gets `git pull --ff-only`; one that diverged is reported, not reset.

## 4. Record the claim

Write the record in the worktree with the script next to this file, then commit and push it on the PR branch:

```bash
S=<this skill folder>/pr-record.mjs
gh pr view <pr> --json "$(node $S --fields)" | node $S --assignee <login> --worktree <worktree, relative to the repo root> --dir <worktree>
git -C <worktree> add .minimap/pull-requests && git -C <worktree> commit -m "PR #<number> beansprucht von <login>" && git -C <worktree> push
```

The script finds the record by GitHub number or branch (or writes a new one), refreshes frontmatter, description and the mirror of GitHub comments, and keeps `## Kommentare`, `## Übergaben` and `## Mitarbeit`. A PR whose branch the user may not push to (`maintainer_can_modify: false` on a fork) keeps the record uncommitted; say so.

Done when: the record exists, its `github.assignees` includes the user, and the commit is on the PR (or the reason it is not is named).

## 5. Summarize

Read the record for the state, then report in a short block:

- **State:** stage (`stage:` label), draft or ready, mergeable or conflicting, behind base by how many commits (`git rev-list --count <head>..origin/<base>`).
- **CI:** passing, failing (names of failing checks), pending.
- **Review:** decision, unresolved threads (`gh api graphql` with `repository(owner,name){pullRequest(number){reviewThreads(first:100){nodes{isResolved}}}}`), latest hand-over comment if there is one.
- **Tickets:** tickets the PR names (`.scratch/<area>/issues/NN-*.md` in body or branch), with `**Status:**`, `stage` and unticked criteria.
- **Work:** commits since base, local uncommitted changes.

Done when: every bullet has a value or "none".

## 6. Offer the next step

Pick the options that fit the state, recommended first, and ask with `AskUserQuestion`:

| State | Option |
| --- | --- |
| conflicts or far behind base | Merge `origin/<base>` into the branch and resolve |
| failing CI | Diagnose the failing check |
| unresolved review threads | Address the comments |
| draft, ticket criteria still open | Continue the ticket (`implement-ticket`) |
| draft, criteria met, CI green | Mark ready (`gh pr ready`) and move the ticket to the review column (`docs/agents/issue-tracker.md`) |
| ready, approved, green | Tell the user it is ready to merge; the merge is theirs |
| work stops here | Hand over (below) |

Done when: the user chose, and you started that step or ended the skill on their word.

## Hand over

The skill `release-pr` does these steps on its own.

When the user stops on the PR without finishing it:

1. Commit and push the work in progress.
2. Comment on the PR: what is done, what is open, the next concrete step, and anything the next person must know (`gh pr comment <pr> --body-file -`).
3. Follow the assignment removal rules in `release-pr`.
4. Update the record with `--event released` (step 4), add the same note under `## Übergaben` as `### <date> · <login>`, commit and push.
5. Keep the worktree unless the user asks to remove it (`npm run worktree:remove`, see step 3).

Done when: the branch is pushed, the comment is on the PR, the user is no longer assigned and the record says `status: "released"`.
