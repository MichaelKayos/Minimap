---
name: update-pr
description: Brings a GitHub pull request's description in line with `PULL_REQUEST_TEMPLATE.md`: leads with what is built, its benefit and the outcome plus a picture, adds missing sections, fills each section from the PR's current state (commits, tickets, check results, CI), keeps what people wrote by hand, syncs its labels with `.minimap/pr-labels.json` and the PR's state, and updates the PR after showing the diff. Use when a PR's description is out of date or doesn't follow the template, after new commits land on a PR, or when asked to update or refresh a PR ("PR aktualisieren", "Beschreibung nachziehen", "PR-Text an die Vorlage anpassen").
---

# Update a pull request's description

The description follows `PULL_REQUEST_TEMPLATE.md` in the repository root: its `##` headings are the sections, in that order, and its HTML comments say what each section holds and how long it may get. The reader is the product owner: the top of the page tells them what is built, what it brings and which outcome it aims at, without scrolling or opening a ticket. This skill changes the description and the PR's labels; code and tickets stay as they are. Run the steps in order; each ends on its criterion.

## 1. Read template and PR

```bash
gh pr view <pr> --json number,title,url,state,isDraft,body,headRefName,baseRefName,headRefOid,commits,statusCheckRollup,assignees,labels
```

Read `PULL_REQUEST_TEMPLATE.md` from the PR's head branch (`git show origin/<headRefName>:PULL_REQUEST_TEMPLATE.md`), falling back to the default branch. Without a template, end here and say so.

Done when: you have the template's sections with their comments, and the PR's body split at its `##` headings.

## 2. Match the sections

Map each heading of the body to a template section by name. Same name: that section. A body section with no match (for example an older `## Prüfung` under another name) is mapped by content when it plainly holds the same thing, otherwise kept as is below the template sections. A template section the body lacks is new. A `<details>` block opens and closes inside its own section: the app replaces everything between `## Tickets` and the next heading.

Done when: every template section has its body text or is marked new, and every unmatched body section is placed.

## 3. Fill each section

Gather the current state once: commits since the base (`git log origin/<base>..origin/<head> --oneline`), changed files (`gh pr diff <pr> --name-only`), tickets the PR names (`.scratch/<area>/issues/NN-*.md` in body, branch and commits) with `**Status:**` and `stage`, the CI run of the head commit (`gh pr checks <pr>`), and check results recorded in the tickets' `## Comments`.

Then per section, following the template's comment:

- **Worum es geht:** the lines **Was**, **Nutzen** and **Outcome**, from the plan (`spec.md`, `specs/<plan>.md`: problem, goal, hypothesis), the tickets' `**What to build:**` and the user's words. A body without them gets them now, with the old introduction as source. An outcome no source names is written as an assumption and pointed out to the user in step 5.
- **Picture:** right below, following `docs/howto/bild-im-pull-request.md`. Replace one that shows an older state of the screen; leave the place empty when nothing is worth showing.
- Text a person wrote stays, moved to where the template wants it. Correct only what the state contradicts (a ticket now in review, a check now green), and say what you changed.
- Lists the state determines (tickets with their stand, changed parts, checks) are rewritten from the state, not extended: `Änderungen` and `Prüfung` describe the head commit within the template's limits. Before you drop an older result, make sure it stands under `## Comments` of its ticket.
- Check boxes are ticked only with evidence on the head commit: a green CI job, or a result recorded for that commit. A check you cannot see stays unticked.
- `**Vorhaben:**` holds a title from `docs/ueberblick/roadmap.md` or `neben der Roadmap`; an empty one is proposed from the content and confirmed with the diff.
- `Von Hand prüfen` or `Offen` with nothing to say gets `nichts`. Keep the template's HTML comments out of the result.

Done when: every section has its new text, each change has a reason, and someone who reads only the text above `## Tickets` can say what is built, for whom it is better and how success shows.

## 4. Sync the labels

Make sure the labels of `.minimap/pr-labels.json` exist on GitHub as the list says (`sync-prs` step 4, retired labels first). Then check the PR's own labels against its state and the rules in `AGENTS.md` (### Pull requests):

- A retired label still on the PR: swap it for its stage (`in-development` for `stage:in-development`, `ready-for-review` for `stage:in-review`, as `replaces` in the list says).
- No `stage:` label, or more than one: propose the stage the PR's state shows (tickets, draft, checks) and set it with `stage-pr` on the user's word.
- `stage:in-review` on a draft, or `done` without `stage:in-review`: name it, and propose `prepare-pr-review` or `stage-pr`.
- `ready-for-dev` together with `claimed`: remove `ready-for-dev`.
- Inconsistent `claimed` and GitHub assignees or legacy assignment labels require separate triage with `triage-prs`. Preserve all assignees.

Done when: the label list exists on GitHub, and you have the PR's labels to add and remove, each with its rule.

## 5. Show and update

Show the user the diff of old and new description, section by section, and the label changes of step 4. Write the new text to a file and update on their yes:

```bash
gh pr edit <pr> --body-file <file> --add-label <labels> --remove-label <labels>
```

If the PR has a record (`.minimap/pull-requests/`), refresh it with `pr-record.mjs --sync` (see `sync-prs`) and offer to commit it.

Done when: the description on GitHub matches the template's sections in order and the labels follow step 4, or the user declined.
