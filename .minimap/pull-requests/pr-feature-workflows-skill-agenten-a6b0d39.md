---
schema_version: 2
id: "pr-feature-workflows-skill-agenten-a6b0d39"
title: "workflows: Skill meldet sich über die Agenten-API, wenn Minimap läuft"
stage: "ideation"
owner: "Luis85"
claim:
  status: "claimed"
  since: "2026-12-21T10:04:24.740Z"
collaborators: []
blocked_by:
  - ref: "#280"
    kind: "pr"
    reason: "braucht die Agenten-API (agenten-zugriff/14)"
    since: "2026-12-21T10:05:06.848Z"
  - ref: "#276"
    kind: "pr"
    reason: "braucht den Workflow-Skill und das Ticket workflows/33"
    since: "2026-12-21T10:05:08.140Z"
arbeitsstand: null
branch: "feature/workflows-skill-agenten-api"
base: "main"
worktree: ".claude/worktrees/feature-workflows-skill-agenten-api"
created_at: "2026-12-21T10:04:24.740Z"
updated_at: "2026-12-21T10:05:21.947Z"
github:
  number: 297
  url: "https://github.com/MichaelKayos/Minimap/pull/297"
  node_id: "PR_kwDOWAAyNc8AAAABYp8vcw"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "claimed"
    - "owner:Luis85"
    - "stage:ideation"
    - "blocked"
  milestone: null
  head_sha: "960b68e958ff3576e4181d52ec96001ae1508298"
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
    passing: 1
    failing: 0
    pending: 1
    skipped: 30
    failing_names: []
  additions: 27
  deletions: 0
  changed_files: 1
  commits: 1
  comments: 1
  closing_issues: []
  created_at: "2026-12-21T10:04:49Z"
  updated_at: "2026-12-21T10:05:15Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T10:05:21.947Z"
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

## Kommentare auf GitHub

- 2026-12-21 · Luis85 · **Blockiert durch** ([Link](https://github.com/MichaelKayos/Minimap/pull/297#issuecomment-7908535742))
