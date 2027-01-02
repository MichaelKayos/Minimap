---
schema_version: 3
id: "pr-feature-dateien-96-a155402"
title: "Dateisuche und Markdown-Index je Umgebung nutzen (dateien/96)"
stage: "in-review"
claim:
  status: "claimed"
  since: "2027-01-01T20:11:57.169Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/dateien-96"
base: "feature/session-dienst"
worktree: ".claude/worktrees/feature-dateien-96"
created_at: "2027-01-01T20:11:57.169Z"
updated_at: "2027-01-01T22:11:54.913Z"
github:
  number: 47
  url: "https://github.com/Luis85/Minimap-Fork/pull/47"
  node_id: "PR_kwDOWhOD9c8AAAABcKUwwg"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "stage:in-review"
    - "claimed"
  milestone: null
  head_sha: "9482c3999acaa74db6181f06b133bc896bfa9dd1"
  head_repository: "Luis85/Minimap-Fork"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "clean"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 11
    failing: 0
    pending: 0
    skipped: 11
    failing_names: []
  additions: 1923
  deletions: 655
  changed_files: 50
  commits: 27
  comments: 0
  closing_issues: []
  created_at: "2027-01-01T20:18:00Z"
  updated_at: "2027-01-01T22:11:52Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-01T22:11:54.913Z"
---

# Dateisuche und Markdown-Index je Umgebung nutzen (dateien/96)

`pr-feature-dateien-96-a155402` · [#47](https://github.com/Luis85/Minimap-Fork/pull/47) · Stufe: in-review

## Worum es geht

**Was** – Die Dateiliste, Textsuche und der Markdown-Index hängen an der Umgebung. Aufbau auf #30 mit Ordnerüberwachung und Vorschau aus #44.

**Nutzen** – Fenster und Aufrufer ohne Fenster teilen denselben Index. Eine neue Suche beendet nur den eigenen Lauf.

**Outcome** – Annahme ist, dass die Dienste auch ohne Fenster nutzbar sind und eine geschlossene Umgebung keine Suche zurücklässt. Geschützte Dateien bleiben dem Besitzer vorbehalten.

**Vorhaben** – Minimap rund machen

## Tickets

- [dateien/95](https://github.com/Luis85/Minimap-Fork/blob/9482c3999acaa74db6181f06b133bc896bfa9dd1/.scratch/dateien/issues/95-dateien-ohne-fenster-ordnerwaechter-und-vorschau-haengen-an.md)
- [dateien/96](https://github.com/Luis85/Minimap-Fork/blob/9482c3999acaa74db6181f06b133bc896bfa9dd1/.scratch/dateien/issues/96-dateien-ohne-fenster-dateiliste-textsuche-und-markdown-index.md)

## Von Hand prüfen

Zwei Fenster öffnen und parallel suchen. In einem Fenster die Suche wechseln und im anderen Treffer öffnen. Linkvorschläge und Rückverweise prüfen.

## Änderungen

Der Auflöser bündelt vier Dienste der Umgebung. Die Fensterroute hält je Suchart nur ein Abonnement. Der Datenordner-Port prüft Treffer aus ripgrep nach. Die ungenutzte Route `search.markdownPaths` entfällt gemäß E126.

## Prüfung

[Entwurf und Linux-E2E](https://github.com/Luis85/Minimap-Fork/actions/runs/53204013607) sind grün. Alle 335 Electron-Fälle bestanden. Beide Reviews sind eingearbeitet. Die lokale Qualitätsprüfung fand keine neuen gesicherten Probleme.

## Offen

Lokal überschritt der Test mit 20 Kacheln die Zeitgrenze. Der Shell-Test bestand im Einzellauf. Die plattformübergreifenden Prüfungen folgen im Verbund auf #30.

<!-- minimap-pr: pr-feature-dateien-96-a155402 -->

## Kommentare
