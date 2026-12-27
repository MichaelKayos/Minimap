---
name: start-pr
description: Starts a pull request at the very beginning of a piece of work: its own branch and worktree, a record in `.minimap/pull-requests/` with a unique id, the user as assignee and a stage (default `ideation`), an initial commit, and a GitHub draft from `PULL_REQUEST_TEMPLATE.md` with its labels. Without GitHub it makes record and worktree only and links GitHub later. Use when work starts that has no PR yet ("PR starten", "neuen PR anlegen", "neues Vorhaben"), or when another skill needs a PR first.
---

# Start a pull request

A **pull request** describes one increment the team wants to add to the product, and is the entry point to how it got built (**Pull Request** in `GLOSSARY.md`). It starts locally: the record `.minimap/pull-requests/<id>.md` is the PR, with its own id, assignee, stage, branch, base and worktree; GitHub is a link that comes once it is pushed. One worktree per PR, so several increments run side by side without collisions. Open it as early as possible: before the first clickdummy, grilling or line of code. Arguments: `start-pr <title> [stage]`. Run the steps in order; each ends on its criterion.

## 1. Name it

- **Title:** the increment in one line, in the repository's language (German here), from the argument or the user's request.
- **Branch:** `feature/<slug of the title>`; a name the user gives goes first.
- **Base:** `main`, or the branch the user names.
- **Stage:** the argument, else `ideation`; one of `ideation`, `design`, `refinement`, `in-development`, `in-review`.

Look for a PR that already holds this increment: the records under `.minimap/pull-requests/` (`title`, `branch`), `git worktree list`, and `gh pr list --search "<words of the title>"` when GitHub answers.

Done when: title, branch, base and stage are fixed, and no existing PR holds the increment. One that does ends the skill with an offer of `claim-pr` or `contribute-to-pr` for it.

## 2. Open the worktree

From the main checkout:

```bash
git fetch origin
npm run worktree:add -- <branch> --from origin/<base>    # .claude/worktrees/<branch with / as ->, node_modules linked
```

An agent that works in it enters it with `EnterWorktree` (`path`); remove it only with `npm run worktree:remove`, which unlinks `node_modules` first.

Work that began before its PR keeps its branch: reuse that branch and its worktree (`git worktree list`) instead.

Done when: the worktree exists on the PR's branch, new at the base's head or the one the work already has.

## 3. Write the record

The assignee is the user's GitHub login (`gh api user --jq .login`); without GitHub, the login the user names.

```bash
S=.claude/skills/claim-pr/pr-record.mjs
node $S --new --title "<title>" --branch <branch> --base <base> --assignee <login> --stage <stage> \
  --worktree <worktree, relative to the repo root> --dir <worktree>
git -C <worktree> add .minimap/pull-requests && git -C <worktree> commit -m "PR <id>: angelegt"
```

The script prints the record's path; its file name is the id (`pr-<slug>-<hash>`), and its description starts as the sections of `PULL_REQUEST_TEMPLATE.md`. Before the commit, fill **Was**, **Nutzen** and **Outcome** under `## Worum es geht` from the user's request, as the template's comments say; an outcome the user has not named is written as an assumption. A picture that already exists (clickdummy, sketch of the flow) goes below them (`docs/howto/bild-im-pull-request.md`). `**Vorhaben:**` takes the title of the undertaking in `docs/ueberblick/roadmap.md` this increment serves, else `neben der Roadmap`; ask when it is unclear.

Done when: the four lines are filled, the record is committed on the branch and you have its id.

## 4. Open the draft on GitHub

Skip this step when `gh auth status` fails or the user wants to stay local; then the PR lives as record and worktree, and a rerun of this step (or `sync-prs`, which finds the record by its branch) links it later.

1. Make sure the labels of `.minimap/pr-labels.json` exist (the loop of `sync-prs` step 4).
2. Write the body: the record's description, then the id marker `<!-- minimap-pr: <id> -->` as its last line, so every checkout finds the same record.
3. Push and open:

```bash
git -C <worktree> push -u origin <branch>
gh pr create --draft --base <base> --head <branch> --title "<title>" --body-file <body> \
  --label "stage:<stage>" --label claimed --assignee <login>
gh pr view <branch> --json "$(node $S --fields)" | node $S --id <id> --assignee <login> --dir <worktree>
git -C <worktree> commit -am "PR <id>: mit #<number> verknüpft" && git -C <worktree> push
```

Done when: the draft exists with exactly one `stage:` label, `claimed` and the user in `assignees`, and the pushed record has `github.number` and `github.url`; or the user knows the PR is local only.

## 5. Report

Name the id, title, stage, branch, worktree path and the GitHub link (or "lokal"), then the next step for the stage: `ideation` or `design` goes on with a grilling or `ui-clickdummy` in the worktree, `refinement` with `ready-for-orchestrator`, `in-development` with `implement-feature` or `implement-ticket`. Later sessions pick the PR up with `continue-pr`.

Done when: the user has the worktree path and the next step.
