---
schema_version: 3
id: "pr-feature-workflows-skill-agenten-a6b0d39"
title: "workflows: Skill meldet sich über die Agenten-API, wenn Minimap läuft"
stage: "ideation"
claim:
  status: "claimed"
  since: "2026-12-21T10:04:24.740Z"
collaborators: []
blocked_by:
  - ref: ".scratch/agenten-zugriff/issues/24-operationen-aus-kern-erweiterungen.md"
    kind: "ticket"
    reason: "Katalog nimmt Operationen aus Kern-Erweiterungen auf"
    since: "2026-12-23T09:17:00.732Z"
  - ref: ".scratch/agenten-zugriff/issues/26-interaktionen-als-operationen.md"
    kind: "ticket"
    reason: "Fortschritt und Rückfragen als Operationen des Katalogs"
    since: "2026-12-23T09:17:00.826Z"
arbeitsstand: null
branch: "feature/workflows-skill-agenten-api"
base: "main"
worktree: ".claude/worktrees/feature-workflows-skill-agenten-api"
created_at: "2026-12-21T10:04:24.740Z"
updated_at: "2026-12-23T09:17:00.826Z"
github:
  number: 297
  url: "https://github.com/MichaelKayos/Minimap/pull/297"
  node_id: "PR_kwDOWAAyNc8AAAABYp8vcw"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:ideation"
  milestone: null
  head_sha: "decb6b2f1aa0a95a43ba8179dfc6ca90c724751a"
  head_repository: "MichaelKayos/Minimap"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "unknown"
  merge_state: "unknown"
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
  additions: 86
  deletions: 0
  changed_files: 1
  commits: 5
  comments: 2
  closing_issues: []
  created_at: "2026-12-21T10:04:49Z"
  updated_at: "2026-12-23T09:14:46Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-23T09:14:46.430Z"
---

# workflows: Skill meldet sich über die Agenten-API, wenn Minimap läuft

`pr-feature-workflows-skill-agenten-a6b0d39` · [#297](https://github.com/MichaelKayos/Minimap/pull/297) · Stufe: ideation

## Was und warum

Ein Workflow-Skill bekommt einen freiwilligen Abschnitt „Wenn Minimap läuft“: Er meldet Fortschritt und Rückfragen über die Agenten-API. Ohne Minimap bleibt der Skill unverändert ausführbar.

## Tickets

- workflows/33 „Später: Abschnitt ‚Wenn Minimap läuft‘“ (Plan `workflows-als-skills`, S6, S18, ADR 0034). Das Ticket liegt bis zum Merge von #276 auf dessen Branch.

## Blocker

- #280 (Agenten-Zugriff, Ticket agenten-zugriff/14): die Agenten-API, über die der Skill berichtet.
- #276 (Workflows als Skills): der Workflow-Skill selbst.

## Prüfung

Noch nichts gebaut (Stufe ideation).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-workflows-skill-agenten-a6b0d39 -->

## Kommentare
