---
schema_version: 3
id: "pr-codex-arbeitspakete-09f01da"
title: "Arbeitspakete im Feature Backlog anlegen und um Tickets erweitern"
stage: "in-review"
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "codex/arbeitspakete"
base: "main"
worktree: null
created_at: "2026-12-21T07:12:14Z"
updated_at: "2026-12-21T08:04:46.428Z"
github:
  number: 291
  url: "https://github.com/MichaelKayos/Minimap/pull/291"
  node_id: "PR_kwDOWAAyNc8AAAABYnjKjw"
  state: "open"
  draft: false
  author: "Luis85"
  assignees: []
  labels:
    - "stage:in-review"
  milestone: null
  head_sha: "761560eb1f53c402b6ab7fb8c715933a2e34e5ee"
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
    skipped: 11
    failing_names: []
  additions: 858
  deletions: 84
  changed_files: 35
  commits: 4
  comments: 0
  closing_issues: []
  created_at: "2026-12-21T07:12:14Z"
  updated_at: "2026-12-21T08:04:44Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T08:04:46.428Z"
---

# Arbeitspakete im Feature Backlog anlegen und um Tickets erweitern

`pr-codex-arbeitspakete-09f01da` · [#291](https://github.com/MichaelKayos/Minimap/pull/291) · Stufe: in-review

Im Feature Backlog lassen sich Epics, Features und einzelne Tickets gemeinsam auswählen. Das Paket übernimmt die offenen Tickets der Auswahl einmalig und ohne Duplikate. Weitere Tickets lassen sich später gezielt ergänzen.

Minimap legt pro Paket einen eigenen Git-Worktree und einen Arbeitsstand an. Die Verknüpfungen bleiben auch nach dem Umbenennen erhalten. Es gilt die bestehende Grenze von 100 Verknüpfungen je Arbeitsstand.

Lokal geprüft mit 99 Tests in fünf Dateien, den Typprüfungen für Hauptprozess und Oberfläche, Oxlint und der Formatierung.

## Kommentare
