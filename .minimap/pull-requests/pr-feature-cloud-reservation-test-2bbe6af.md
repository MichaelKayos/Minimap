---
schema_version: 3
id: "pr-feature-cloud-reservation-test-2bbe6af"
title: "Cloud-Reservierung und Session-Steuerung im gemeinsamen Stand absichern"
stage: "in-review"
claim:
  status: "claimed"
  since: "2027-01-01T17:14:55.483Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/cloud-reservation-test"
base: "feature/session-dienst"
worktree: "."
created_at: "2027-01-01T17:14:55.483Z"
updated_at: "2027-01-01T17:45:45.717Z"
github:
  number: 39
  url: "https://github.com/Luis85/Minimap-Fork/pull/39"
  node_id: "PR_kwDOWhOD9c8AAAABcIOoGA"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "stage:in-review"
    - "claimed"
  milestone: null
  head_sha: "3ca0da32a823e2c31011141a93b1a6cd878e6ada"
  head_repository: "Luis85/Minimap-Fork"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "unstable"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 15
    failing: 2
    pending: 0
    skipped: 7
    failing_names:
      - "Coverage und fallow (Linux)"
      - "CI grün"
  additions: 85
  deletions: 2
  changed_files: 2
  commits: 1
  comments: 0
  closing_issues: []
  created_at: "2027-01-01T17:18:10Z"
  updated_at: "2027-01-01T17:45:44Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-01T17:45:45.717Z"
---

# Cloud-Reservierung und Session-Steuerung im gemeinsamen Stand absichern

`pr-feature-cloud-reservation-test-2bbe6af` · [#39](https://github.com/Luis85/Minimap-Fork/pull/39) · Stufe: in-review

## Worum es geht

**Was** – Der PR ergänzt die gemeinsame Startreservierung um Tests für alle fünf Cloud-Aktionen und für die Session-Steuerung. Die Korrekturen am Session-Dienst und der geprüfte Windows-Build sind mit #38 bereits in #30 enthalten.

**Nutzen** – Die Tests auf #30 prüfen die CLI-Argumente auch nach der Zusammenführung von #31, #32, #35 und #37. Die Tests für den Session-Dienst decken Wiederanbindung, Freigabe und Prozessende ab.

**Outcome** – Bei einer abgelehnten Reservierung öffnet sich für keine der fünf Cloud-Aktionen eine Shell. Ein verspäteter Prozessnachweis oder eine Antwort aus einem alten Fenster darf keinen zweiten Schreiber freigeben.

**Vorhaben** – neben der Roadmap

## Tickets

Integrationsnachtrag zum [fehlgeschlagenen Lauf auf #30](https://github.com/Luis85/Minimap-Fork/actions/runs/53168947109/job/164648982589).

## Von Hand prüfen

Die fünf Fälle in `cloud-terminal.test.ts` vergleichen. Die Tests verwenden keine echten Abo-Aufträge.

## Offen

Die Unix-Tests ersetzen die Prozessumgebung durch Testobjekte. Windows-spezifische Fälle bleiben dem Windows-Lauf vorbehalten.

## Änderungen

- Die Cloud-Testumgebung nutzt `testPreparation()` wie die benachbarten Terminaltests.
- Ablehnungen der Startreservierung für Codex-Aufträge, Status, Diff, Claude-Übergabe und Attach prüfen.
- Zusätzliche Tests für den Session-Dienst und die Prozessadapter. Keine Änderung der Qualitätsgrenzen.

## Prüfung

112 Tests in acht Dateien auf der gemeinsamen Basis mit #38 und `check:push`. Die vollständige CI läuft auf dem PR.

<!-- minimap-pr: pr-feature-cloud-reservation-test-2bbe6af -->

## Kommentare
