---
name: prepare-pr-review
description: Prepares a GitHub pull request the user owns for review: brings it up to date with its base, runs the local fast loop, ticks met ticket criteria and moves the tickets to the review column once CI is green, rewrites the description, marks the PR ready and moves it to the stage `in-review`. Use when the work on a PR is done and it should go to review ("PR für Review vorbereiten", "bereit zum Review", "PR fertig machen").
---

# Prepare a pull request for review

A PR goes to review when its work is done and shown: base merged, checks green, tickets in the review column with evidence, a description a reviewer can follow. Afterwards `prove-pr-done` may run on it. Run the steps in order; each ends on its criterion.

## 1. Check assignment and scope

```bash
gh pr view <pr> --json number,title,url,state,isDraft,assignees,labels,headRefName,baseRefName,body
gh api user --jq .login
```

The GitHub assignees must include the user (otherwise offer `claim-pr`). Find its worktree (`git worktree list --porcelain`) or open one as in `contribute-to-pr` step 2. List the tickets it names (`.scratch/<area>/issues/NN-*.md` in body, branch and commits) with their unticked criteria.

Done when: the claim is the user's, the worktree is at the PR's head, and you have the ticket list. A ticket with work still open ends here with what is missing, unless the user takes it out of the PR's scope.

## 2. Bring it up to date

In the worktree: `git fetch origin` and `git merge origin/<base>`. Resolve conflicts with the user's decisions where the code alone does not settle them; never reset or force-push.

Done when: `git rev-list --count HEAD..origin/<base>` is 0 and the merge is committed.

## 3. Run the fast loop

As `docs/agents/issue-tracker.md` ("Closing implementation tickets") says: `npm run check:fast`, `npm run build:e2e` then `node tests/e2e/run.mjs --affected`, and `npm run quality:change`. Fix what fails; a timeout under load in an unrelated test is re-run alone and both results are noted.

Done when: all three are green, or each failure is fixed or shown to fail on the base too.

## 4. Push and wait for CI

Push, then wait for the run of that commit (`gh pr checks <pr> --watch`). A red run goes under `## Comments` of the tickets it affects, with the link, the failing job and its error lines; fix and push again.

Done when: `CI grün` passed on the PR's head commit.

## 5. Move the tickets

For each ticket: tick the criteria that are implemented and were checked, leave the rest unticked, set `stage: verify` (a ticket without frontmatter gets `---`, `stage: verify`, `---` above its title), keep the status, and add under `## Comments` the commit, the command results, flakes, and what to check by hand. Commit and push (`<area>/<NN>: ins Nachprüfen`).

Done when: every ticket of the PR is in the review column with its evidence, or the reason it is not is in its comments.

## 6. Check the Definition of Done

Read `DEFINITION_OF_DONE.md` in the repository root (the user maintains it; its rules are the bullets under `## Regeln`) and check each rule on the head commit, with evidence. A rule not met is fixed now (back to the step it belongs to) or named to the user, who decides whether the PR still goes to review.

Done when: every rule is met, or the user accepted the ones that are not, and the description of step 7 names them.

## 7. Describe and mark ready

Rewrite the description in the sections of `PULL_REQUEST_TEMPLATE.md` in the repository root (`update-pr` does this; the `mattpocock-skills:pr` skill helps with the wording): what changed and why, the tickets, how it was checked (the results of steps 3, 4 and 6), what to check by hand. Show it to the user, then:

```bash
gh pr edit <pr> --body-file <file>
gh pr ready <pr>
gh pr edit <pr> --remove-label ready-for-dev
```

Then move it to `in-review` with `stage-pr` (label and record), and push the record.

Done when: the PR is no longer a draft, carries `stage:in-review`, and the user has the link. Asking a reviewer is the user's call.
