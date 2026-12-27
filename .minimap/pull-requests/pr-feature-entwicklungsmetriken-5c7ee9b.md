---
schema_version: 3
id: "pr-feature-entwicklungsmetriken-5c7ee9b"
title: "Entwicklungsmetriken: Nachweis auf main festhalten"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-22T19:03:18.117Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/entwicklungsmetriken-nachweis"
base: "main"
worktree: ".claude/worktrees/feature-entwicklungsmetriken"
created_at: "2026-12-22T19:03:18.117Z"
updated_at: "2026-12-22T19:25:26.884Z"
github:
  number: 328
  url: "https://github.com/MichaelKayos/Minimap/pull/328"
  node_id: "PR_kwDOWAAyNc8AAAABZK70-Q"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "749c9c4c1f76142adf714694d13a732daa0e46fc"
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
    passing: 5
    failing: 0
    pending: 4
    skipped: 11
    failing_names: []
  additions: 126
  deletions: 17
  changed_files: 3
  commits: 2
  comments: 0
  closing_issues: []
  created_at: "2026-12-22T19:03:26Z"
  updated_at: "2026-12-22T19:25:23Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-22T19:25:26.884Z"
---

# Entwicklungsmetriken: Nachweis auf main festhalten

`pr-feature-entwicklungsmetriken-5c7ee9b` · [#328](https://github.com/MichaelKayos/Minimap/pull/328) · Stufe: in-review

## Worum es geht

Hält fest, dass die Erfassung der Entwicklungsmetriken (#326) auf `main` funktioniert: Der Workflow lief von Hand grün, und die Coverage erscheint im Bericht. Nur Ticket und PR-Datensätze, kein Code.

## Tickets

- `.scratch/infrastructure/issues/30-entwicklungsmetriken-nach-dem-merge-pruefen.md`: Nachprüfen

## Änderungen

- Ticket 30: Kriterien abgehakt, Läufe verlinkt
- Datensatz von #326: Stand nach dem Merge

## Prüfung

- [ ] `npm run check:fast`: entfällt, nur Markdown
- [ ] `node tests/e2e/run.mjs --affected`: entfällt, nur Markdown
- [ ] `npm run quality:change`: entfällt, nur Markdown
- [ ] `CI grün` auf dem letzten Commit: Bedingung für den Merge
- [x] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet

## Von Hand prüfen

- nichts

## Offen

- Der erste Start nach Zeitplan am Montag, 28.12.2026, ist noch nicht gelaufen.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-entwicklungsmetriken-5c7ee9b -->

## Kommentare
