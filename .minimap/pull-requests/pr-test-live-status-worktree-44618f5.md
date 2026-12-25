---
schema_version: 3
id: "pr-test-live-status-worktree-44618f5"
title: "Live-App: status nennt den Worktree"
stage: "in-development"
claim:
  status: "claimed"
  since: "2026-12-25T06:56:56.260Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "test/live-status-worktree"
base: "test/autopiloten-basis"
worktree: null
created_at: "2026-12-25T06:56:56.260Z"
updated_at: "2026-12-25T06:57:08.775Z"
github:
  number: 377
  url: "https://github.com/MichaelKayos/Minimap/pull/377"
  node_id: "PR_kwDOWAAyNc8AAAABaDTtxw"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "43a74bd8aa774a014197af2cca54338a0555ebe9"
  head_repository: "MichaelKayos/Minimap"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "unstable"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 0
    failing: 0
    pending: 1
    skipped: 0
    failing_names: []
  additions: 59
  deletions: 0
  changed_files: 1
  commits: 1
  comments: 0
  closing_issues: []
  created_at: "2026-12-25T06:57:05Z"
  updated_at: "2026-12-25T06:57:08Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T06:57:08.775Z"
---

# Live-App: status nennt den Worktree

`pr-test-live-status-worktree-44618f5` · [#377](https://github.com/MichaelKayos/Minimap/pull/377) · Stufe: in-development

## Worum es geht

`npm run live -- status` nennt Port und Profil der laufenden Live-App, aber nicht, aus welchem Worktree sie stammt. Arbeiten mehrere Sessions an einem Rechner, hält eine die App der anderen für ihre eigene. Der Stand soll den Worktree nennen. Zugleich dient dieser Pull Request als Probelauf der Fastlane aus [Pull Request 333](https://github.com/MichaelKayos/Minimap/pull/333); sein Zielbranch ist deshalb ein Testbranch.

Zu tun:

- `start` schreibt den Worktree (`repo`) in die Zustandsdatei, `status` zeigt ihn. Eine ältere Zustandsdatei ohne das Feld bleibt lesbar.
- Läuft schon eine App, nennt die Meldung von `start` deren Worktree.
- Ein Satz dazu in `docs/howto/live-pruefung.md`.
- Neue Logik ohne Electron liegt in `scripts/lib/live-app.mjs` und hat Unit-Tests.

## Tickets

- keine

## Änderungen

- `scripts/dev/live.mjs`, `scripts/lib/live-app.mjs`, `docs/howto/live-pruefung.md`, Unit-Test

## Prüfung

- [ ] `npm run check:fast`
- [ ] `npm run quality:change`
- [ ] `CI grün` auf dem letzten Commit

## Von Hand prüfen

- nichts

## Offen

- nichts

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-test-live-status-worktree-44618f5 -->

## Kommentare
