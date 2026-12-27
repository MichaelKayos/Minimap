---
schema_version: 3
id: "pr-fix-nachtlauf-tests-e26c9d7"
title: "Nachtlauf: veraltete und wackelnde Tests korrigieren"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-23T16:02:37.939Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "fix/nachtlauf-tests"
base: "main"
worktree: ".claude/worktrees/feature-teststufen"
created_at: "2026-12-23T16:02:37.939Z"
updated_at: "2026-12-23T16:05:02.489Z"
github:
  number: 341
  url: "https://github.com/MichaelKayos/Minimap/pull/341"
  node_id: "PR_kwDOWAAyNc8AAAABZgOv_g"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "8f5a3cd5080bafd6cd30c756bfcdc13d547427b6"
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
    pending: 2
    skipped: 10
    failing_names: []
  additions: 111
  deletions: 36
  changed_files: 7
  commits: 1
  comments: 0
  closing_issues: []
  created_at: "2026-12-23T16:04:54Z"
  updated_at: "2026-12-23T16:04:57Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-23T16:05:02.489Z"
---

# Nachtlauf: veraltete und wackelnde Tests korrigieren

`pr-fix-nachtlauf-tests-e26c9d7` · [#341](https://github.com/MichaelKayos/Minimap/pull/341) · Stufe: in-review

## Worum es geht

Korrigiert Tests, die den Nachtlauf rot machen oder in der CI wackeln. Nur Tests und Beispieldaten, kein Code der App. Die Korrekturen kommen vorab aus #340, weil sie erst auf `main` im Nachtlauf wirken.

## Tickets

Die Tickets liegen auf dem Zweig von #340.

- `testarchitektur/97`: gebaut
- `testarchitektur/98`: Korrekturen gebaut, drei Nachtläufe zum Nachweis offen
- `testarchitektur/93`: Test angepasst, Ursache vermutet

## Änderungen

- `ReviewHandoff.test.ts`: wartet auf die Übergabe. Die Prüfsumme des Dokuments rechnet außerhalb der Microtasks, `flushPromises` wartet darauf nicht.
- `shell-uebersteht-das-neuladen.e2e.mjs`: wartet am Ende auf die neue Shell. Sonst traf das `^C` des Aufräumens unter Windows eine Shell, die noch startete.
- `native-overview.web.mjs`, `smoke.web.mjs`: suchten Bedienelemente, die mit cli-aufrufe/10, app-rahmen/92 und app-rahmen/93 entfallen sind.
- `native-chat.web.mjs`: wartet, bis der Verlauf am Ende und nach Pos1 am Anfang steht.

## Prüfung

- [x] `ReviewHandoff.test.ts`: 200 von 200 Durchgängen, auf dem aktuellen `main` 14 von 14 Tests
- [x] Shell-Journey unter Windows: vorher 4 von 6 Durchgängen rot, danach 10 von 10 grün (Stand vor dem letzten `main`)
- [x] Geänderte Browserfälle auf dem aktuellen `main` in Chromium: 5 von 5
- [ ] `CI grün` auf dem letzten Commit

## Von Hand prüfen

nichts

## Offen

- Windows, macOS und der Rauchtest im Browser laufen erst im Nachtlauf.
- Browserfälle in Chromium und WebKit je fünfmal wiederholt: 47 von 50 grün. Drei Durchgänge von `native-chat` scheiterten auf dem ausgelasteten Rechner beim Laden der Seite.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-fix-nachtlauf-tests-e26c9d7 -->

## Kommentare
