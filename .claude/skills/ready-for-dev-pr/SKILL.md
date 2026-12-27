---
name: ready-for-dev-pr
description: Labels a GitHub pull request `ready-for-dev`, so developers can pick it up (`claim-pr`) or join it (`contribute-to-pr`), and names the next step in a short comment. Use when a PR's design or plan is done and implementation can start, or when a PR is handed on for more development ("PR bereit für Entwicklung", "ready for dev", "zur Umsetzung freigeben").
---

# Mark a pull request ready for development

`ready-for-dev` says: the PR is open to developers, the work to do is described, nobody needs to ask first. It does not claim the PR. Run the steps in order; each ends on its criterion.

## 1. Read the PR

```bash
gh pr view <pr> --json number,title,url,state,isDraft,assignees,labels,body,headRefName
```

- Closed or merged: end with that answer.
- `stage:in-review`: development is done. Ask whether it really goes back to development; on yes, step 3 moves it to `in-development`.
- GitHub assignees other than the user: name them and ask whether they agreed.

Done when: the PR is open, and any of the cases above is settled with the user.

## 2. Check the Definition of Ready

Read `DEFINITION_OF_READY.md` in the repository root (the user maintains it; its rules are the bullets under `## Regeln`). Without the file, use the rule that a developer must find what to build without asking: tickets with status `ready-for-agent` or `ready-for-human`, or a plan with numbered decisions. Check each rule against the PR and the tickets it names (`.scratch/<area>/issues/NN-*.md` in the body or on the branch), one by one, with file or ticket as evidence. Ask whether the label goes on when a rule is not met.

Done when: the user has one line per rule, met or not met with what is missing.

## 3. Label it

Create the label if the repository lacks it (`gh label list --search ready-for-dev`), then set it:

```bash
gh label create ready-for-dev --color 0E8A16 --description "Open for development: claim it or contribute"
gh pr edit <pr> --add-label ready-for-dev
```

A PR in `stage:in-review` goes back with `stage-pr in-development`; any other stage stays.

Draft a short comment with the tickets to build and the first step, show it to the user, and post it on their yes (`gh pr comment <pr> --body-file -`). Refresh the record if the PR has one: `gh pr view <pr> --json "$(node .claude/skills/claim-pr/pr-record.mjs --fields)" | node .claude/skills/claim-pr/pr-record.mjs --sync --dir <checkout>`.

Done when: `gh pr view <pr> --json assignees,labels` shows `ready-for-dev` and a stage other than `stage:in-review`, and the comment is posted or declined.
