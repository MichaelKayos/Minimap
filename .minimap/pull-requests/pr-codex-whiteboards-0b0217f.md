---
schema_version: 3
id: "pr-codex-whiteboards-0b0217f"
title: "Whiteboards: Clickdummy, Epic und Übergabe an den Autopilot"
stage: "refinement"
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "codex/whiteboards"
base: "main"
worktree: null
created_at: "2026-12-15T11:14:48Z"
updated_at: "2026-12-21T08:07:55.140Z"
github:
  number: 79
  url: "https://github.com/MichaelKayos/Minimap/pull/79"
  node_id: "PR_kwDOWAAyNc8AAAABXDXv5Q"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:refinement"
  milestone: null
  head_sha: "77c279746158e9b2df6d683ed35b3616d7d9c933"
  head_repository: "MichaelKayos/Minimap"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "conflicting"
  merge_state: "dirty"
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
  additions: 113543
  deletions: 44831
  changed_files: 2950
  commits: 100
  comments: 0
  closing_issues: []
  created_at: "2026-12-15T11:14:48Z"
  updated_at: "2026-12-21T08:07:53Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T08:07:55.140Z"
---

# Whiteboards: Clickdummy, Epic und Übergabe an den Autopilot

`pr-codex-whiteboards-0b0217f` · [#79](https://github.com/MichaelKayos/Minimap/pull/79) · Stufe: refinement

## Umfang

Der Entwurf baut auf PR #65 auf und bündelt Bibliothek, Canvas und Vorlagen im Epic Whiteboards. Der PR enthält die Board-Konfiguration, den abgenommenen lokalen Clickdummy und die Umsetzungstickets. Die Desktop-Anwendung bleibt unverändert.

- [Übergabe mit Abhängigkeiten und Reihenfolge](.scratch/whiteboards/specs/uebergabe.md)
- [Rundgang durch den Clickdummy](.scratch/whiteboards/prototype/bibliothek/README.md)
- [Abgrenzung zum Produktstudio](.scratch/whiteboard-canvas/specs/produktstudio.md)

## Freigabe

45 Tasks stehen auf Ready. Die Simulation mit Minimaps Warteschlange meldet zuerst Whiteboards 02 (Ribbon) und 06 (Speicherbereiche). 43 weitere Tasks warten auf Vorgänger. Bibliothek 11 und Canvas 27–30 bleiben bis zur gemeinsamen Freigabe mit dem Produktstudio auf Clarify. Der eigenständige Board-Chat ist in Canvas 31 enthalten.

Ein Merge aktiviert den Autopiloten nicht. Die Abholung setzt die Übernahme in die geöffnete Umgebung und eine lokale Freigabe des Autopiloten voraus.

## Prüfung

- Alle 51 Tickets mit dem Tracker eingelesen. Planverweise, Links und Blocker geprüft. Alle 45 freigegebenen Tasks sind bei schrittweiser Auflösung erreichbar.
- Eingebetteten Epic-Stand in Chromium mit 45 freigegebenen, fünf zurückgestellten und einem abgenommenen Ticket geprüft.
- `npm run quality:change -- --base origin/main` ohne Befund. Zum Zeitpunkt des Audits lag keine Coverage vor.

## Übergaben
