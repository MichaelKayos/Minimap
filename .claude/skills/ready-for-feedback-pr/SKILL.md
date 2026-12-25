---
name: ready-for-feedback-pr
description: Labels a GitHub pull request `ready-for-feedback` and posts a short comment with the increment to look at, how to try it and the questions to answer, so others review progress and give input whatever state the PR is in (draft, claimed, in development). Use when an increment of a PR should get feedback before it is finished ("Feedback einholen", "ready for feedback", "Zwischenstand zeigen", "um Rückmeldung bitten").
---

# Ask for feedback on a pull request increment

`ready-for-feedback` says: there is a progress increment to look at, and input is welcome now. It is not a review request for finished work (that is the stage `in-review`). It sits beside every other label and does not change the PR's state, claim or draft. Run the steps in order; each ends on its criterion.

## 1. Read the PR

```bash
gh pr view <pr> --json number,title,url,state,isDraft,labels,headRefName,headRefOid,comments
```

- Closed or merged: end with that answer.
- Already `ready-for-feedback`: the last feedback comment (step 2) marks the previous increment; this run asks about what came after it.

Done when: the PR is open and you know the increment's start: the head commit named in the last feedback comment, or the branch start (`git merge-base origin/main origin/<headRefName>`).

## 2. Describe the increment

From `git log --oneline <start>..origin/<headRefName>`, the tickets the commits name (`.scratch/<area>/issues/NN-*.md`) and the PR's CI state (`gh pr checks <pr>`), draft a comment in the PR's language. When the increment is visible, open with its picture (`docs/howto/bild-im-pull-request.md`); if the description still shows an older one, or its **Was**, **Nutzen** or **Outcome** no longer fits, bring it up to date with `update-pr`.

- **Stand:** the head commit (short hash) and what is new since the start, in a few lines, by ticket.
- **Ausprobieren:** how to get it: `npm run worktree:add -- --pr <n> <name>` or the branch, then `npm run dev`, a clickdummy (`npm run clickdummy -- <area>/<topic>`) or the screen to open.
- **Fragen:** what feedback is wanted, as concrete questions; ask the user for them if the commits do not show.
- **Noch offen:** what is known to be unfinished or red, so nobody reports it.

Done when: the user has seen the draft and agreed to it or changed it.

## 3. Label and post

Create the label if the repository lacks it (`gh label list --search ready-for-feedback`), set it and post the comment:

```bash
gh label create ready-for-feedback --color C5DEF5 --description "Zwischenstand: Rückmeldung erwünscht"
gh pr edit <pr> --add-label ready-for-feedback
gh pr comment <pr> --body-file -
```

Request reviewers only if the user names them (`gh pr edit <pr> --add-reviewer <login>`). Refresh the record if the PR has one: `gh pr view <pr> --json "$(node .claude/skills/claim-pr/pr-record.mjs --fields)" | node .claude/skills/claim-pr/pr-record.mjs --sync --dir <checkout>`.

Done when: `gh pr view <pr> --json labels` shows `ready-for-feedback` and the comment is posted.

The label stays until the user says the feedback is in; then `gh pr edit <pr> --remove-label ready-for-feedback`.
