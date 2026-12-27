---
name: sync-prs
description: Syncs the records in `.minimap/pull-requests/` with GitHub: links and refreshes one record per open pull request (metadata, stage, assignees, collaborators, mirrored comments), refreshes records of PRs that closed or merged since, lifts old records to the current schema, brings the repository's PR labels in line with `.minimap/pr-labels.json` (retired labels renamed to their stages), and reports who holds what and which PRs break the label rules. Use when asked to sync, refresh or list the PRs ("PRs synchronisieren", "offene PRs abgleichen", "wer arbeitet an welchem PR").
---

# Sync the pull requests

Each PR has a **record** `.minimap/pull-requests/<id>.md`: the PR itself, GitHub linked or not yet (see `start-pr`). This skill brings the records of the current checkout up to date with GitHub, and the repository's label definitions up to date with `.minimap/pr-labels.json`. On GitHub it changes label definitions; it changes a PR's labels only by renaming a retired label (step 4), and writes no comment and no push. Run the steps in order; each ends on its criterion.

## 1. Read GitHub

```bash
gh auth status
gh pr list --state open --limit 500 --json number --jq '.[].number'
```

Done when: you have the numbers of all open PRs. A failed `gh auth status` ends the skill with that answer.

## 2. Write the records

Lift records of schemas 1 and 2 first; the script upgrades each to `<id>.md`. Then one `gh pr view` per PR (`gh pr list` with all fields hits GitHub's GraphQL node limit):

```bash
S=.claude/skills/claim-pr/pr-record.mjs
node $S --migrate
for n in <numbers>; do gh pr view $n --json "$(node $S --fields)" | node $S --sync || echo "failed $n"; done
```

The script finds each PR's record by GitHub number, then by branch among records not yet linked (a PR started locally with `start-pr`), then by the id marker in the description; otherwise it writes a new one. Stage and collaborators follow `stage:<stage>` and `contributor:<login>`. Read `github.assignees` directly from GitHub. Unchanged assignees keep `since`, the worktree stays, `## Kommentare`, `## Übergaben` and `## Mitarbeit` stay, `## Kommentare auf GitHub` is mirrored anew.

Done when: every open PR has a record, and any PR that failed is named.

## 3. Refresh what closed

Records with `github.number` not in the list of step 1 belong to PRs that closed or merged since. Refresh each one the same way (`gh pr view <number> … | node $S --sync`), so its `github.state`, `merged_at` and `closed_at` are current. Keep the files: they hold the comments and hand-over notes. Records with `github: null` are PRs not on GitHub yet; list them with their branch.

Done when: no record has `state: "open"` for a PR that GitHub no longer lists as open.

## 4. Sync the labels

`.minimap/pr-labels.json` is the one list of the PR workflow's labels (name, color, description) that the PR skills set; an entry with `replaces` takes the place of a retired label. Compare it with the repository:

```bash
gh label list --limit 200 --json name,color,description
```

1. **Retired labels first.** For each `replaces` whose old label still exists: if the new one does not, rename the old one, which carries it over on every PR (`gh label edit in-development --name stage:in-development`). If both exist, list the PRs with the old one (`gh pr list --label <old> --json number`), ask the user, then per PR add the new and remove the old label, and delete the old one (`gh label delete <old> --yes`).
2. **Then create or update** every label of the list that is missing or differs in color or description; nothing else is touched (the per-person `contributor:<login>` labels stay as they are):

```bash
node -e "for (const l of require('./.minimap/pr-labels.json')) console.log([l.name, l.color, l.description].join('\t'))" |
  while IFS=$'\t' read -r name color description; do gh label create "$name" --color "$color" --description "$description" --force; done
```

3. **Check the open PRs** against the rules in `AGENTS.md` (### Pull requests) and list, without changing them: no `stage:` label or more than one, `stage:in-review` on a draft, `done` without `stage:in-review`, legacy assignment labels (offer `triage-prs`), `claimed` without assignees or the reverse, `ready-for-dev` together with `claimed`. If the labels were refreshed in 1, rerun step 2 for the PRs that changed.

Done when: every label of the list exists on GitHub as the list says, no retired label is left, and every rule conflict on an open PR is named.

## 5. Report

Show one table of the open PRs: id, number, title, stage, draft or ready, assignees (or "frei"), collaborators, checks (passing/failing/pending), review decision. Below it, the PRs not yet on GitHub, the PRs that closed or merged since the last sync, records that changed assignees or stage, the labels renamed, created or updated in step 4, and the rule conflicts; a PR without a stage gets one with `stage-pr`. Then ask with `AskUserQuestion` whether to commit the records on the current branch (`PRs synchronisiert`), or to leave them uncommitted. Don't push.

Done when: the user has the table and has chosen whether to commit.
