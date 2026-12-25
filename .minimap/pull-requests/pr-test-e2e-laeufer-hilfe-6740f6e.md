---
schema_version: 3
id: "pr-test-e2e-laeufer-hilfe-6740f6e"
title: "E2E-Läufer: Hilfe zeigen und unbekannte Schalter ablehnen"
stage: "in-development"
claim:
  status: "claimed"
  since: "2026-12-25T06:56:42.165Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "test/e2e-laeufer-hilfe"
base: "test/autopiloten-basis"
worktree: null
created_at: "2026-12-25T06:56:42.165Z"
updated_at: "2026-12-25T06:56:51.032Z"
github:
  number: 376
  url: "https://github.com/MichaelKayos/Minimap/pull/376"
  node_id: "PR_kwDOWAAyNc8AAAABaDTeig"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "4401d6e4d762b7dbf5400fc755132c3d5c0aebba"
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
  additions: 58
  deletions: 0
  changed_files: 1
  commits: 1
  comments: 0
  closing_issues: []
  created_at: "2026-12-25T06:56:47Z"
  updated_at: "2026-12-25T06:56:50Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T06:56:51.032Z"
---

# E2E-Läufer: Hilfe zeigen und unbekannte Schalter ablehnen

`pr-test-e2e-laeufer-hilfe-6740f6e` · [#376](https://github.com/MichaelKayos/Minimap/pull/376) · Stufe: in-development

## Worum es geht

`node tests/e2e/run.mjs --help` kennt der E2E-Läufer nicht: Er übergeht den Schalter und startet die ganze Suite, rund 20 Minuten. Dasselbe geschieht bei jedem Tippfehler, etwa `--afected`. Der Läufer soll Hilfe zeigen und unbekannte Schalter ablehnen, bevor er irgendetwas startet. Zugleich dient dieser Pull Request als Probelauf der Autopiloten aus [Pull Request 333](https://github.com/MichaelKayos/Minimap/pull/333); sein Zielbranch ist deshalb ein Testbranch.

Zu tun:

- `--help` und `-h` geben die Schalter mit je einer Zeile aus und enden mit Exit-Code 0, ohne Build, Warteschlange oder Playwright zu starten.
- Ein unbekannter Schalter nennt sich und den nächsten Schritt (`--help`) und endet mit Exit-Code 1, ebenfalls ohne etwas zu starten. Schalter, die heute gelten, gelten weiter, auch die, die `parallel.mjs` und die CI übergeben.
- Die Prüfung der Argumente steht als reine Funktion unter `scripts/lib/` und hat Unit-Tests unter `tests/unit/scripts/`.

## Tickets

- keine

## Änderungen

- `tests/e2e/run.mjs`, `scripts/lib/`, `tests/unit/scripts/`

## Prüfung

- [ ] `npm run check:fast`
- [ ] `npm run quality:change`
- [ ] `CI grün` auf dem letzten Commit

## Von Hand prüfen

- nichts

## Offen

- nichts

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-test-e2e-laeufer-hilfe-6740f6e -->

## Kommentare
