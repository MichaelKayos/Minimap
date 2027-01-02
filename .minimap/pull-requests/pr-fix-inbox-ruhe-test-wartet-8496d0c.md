---
schema_version: 3
id: "pr-fix-inbox-ruhe-test-wartet-8496d0c"
title: "Test der Inbox in Ruhe wartet auf den Start statt auf die Uhr"
stage: "in-development"
claim:
  status: "claimed"
  since: "2027-01-02T01:45:12.386Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "fix/inbox-ruhe-test-wartet"
base: "main"
worktree: ".claude/worktrees/fix-inbox-ruhe-test-wartet"
created_at: "2027-01-02T01:45:12.386Z"
updated_at: "2027-01-02T01:47:33.871Z"
github:
  number: 481
  url: "https://github.com/MichaelKayos/Minimap/pull/481"
  node_id: "PR_kwDOWAAyNc8AAAABcN1uVQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "2d5a95947cf31e09aa3886ad7f6fd63b179d406e"
  head_repository: "MichaelKayos/Minimap"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "clean"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 0
    failing: 0
    pending: 0
    skipped: 0
    failing_names: []
  additions: 75
  deletions: 4
  changed_files: 2
  commits: 2
  comments: 0
  closing_issues: []
  created_at: "2027-01-02T01:47:31Z"
  updated_at: "2027-01-02T01:47:33Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-02T01:47:33.871Z"
---

# Test der Inbox in Ruhe wartet auf den Start statt auf die Uhr

`pr-fix-inbox-ruhe-test-wartet-8496d0c` · [#481](https://github.com/MichaelKayos/Minimap/pull/481) · Stufe: in-development

## Worum es geht

**Was:** Ein Test der Inbox wartet jetzt, bis ein Agent wirklich beginnt. Bisher zählte er nach einer festen Zeit.

**Nutzen:** Pull Requests werden nicht mehr rot, nur weil der Rechner der CI gerade langsam ist.

**Outcome:** Dieser Test fällt nur noch aus, wenn die Inbox etwas falsch macht. Das ist eine Annahme; die nächsten Läufe zeigen es.

**Vorhaben:** Erster öffentlicher Release

## Tickets

- `.scratch/remote-control/issues/504-hauptchat-am-server-startet-keinen-agenten.md` · gebaut, zum Nachprüfen

## Von Hand prüfen

nichts

## Offen

- Eine Obergrenze ist etwas weiter geworden: 100 Aufrufe je Takt statt 200 je Minute. Bei acht Takten in vier Minuten ist das gleich viel; auf einem langsamen Rechner können es neun Takte sein.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Nur `tests/unit/main/app/serve-inbox-idle.real-git.test.ts`, kein Code der App.
- Gesendetes, das der Wächter verpasst: `started(3)` statt `pass(10)`, danach weiter `pass(260)` und genau drei Runden.
- Nach dem Wechsel des Branchs: `started(2)` vor `pass(40)`.
- Nach der Freigabe: `started(1)`, danach noch einmal `pass(35)` und genau eine Runde.
- Der Takt ist mitgeprüft: sieben bis neun Takte in vier Minuten.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] `npx vitest run tests/unit/main/app/serve-inbox-idle.real-git.test.ts`: 8 von 8
- [x] `npm run check:push`
- [ ] `CI grün` auf dem letzten Commit

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-fix-inbox-ruhe-test-wartet-8496d0c -->

## Kommentare
