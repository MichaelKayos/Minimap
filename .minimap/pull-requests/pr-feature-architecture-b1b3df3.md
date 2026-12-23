---
schema_version: 3
id: "pr-feature-architecture-b1b3df3"
title: "architecture: Ereignisse je Erweiterung, Workflows und Git (123–138)"
stage: "in-development"
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/architecture"
base: "main"
worktree: null
created_at: "2026-12-20T15:52:55Z"
updated_at: "2026-12-21T08:03:59.929Z"
github:
  number: 288
  url: "https://github.com/MichaelKayos/Minimap/pull/288"
  node_id: "PR_kwDOWAAyNc8AAAABYenkfQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:in-development"
  milestone: null
  head_sha: "4c55041f8be008df8cc1231b037bf2ecc81cf83d"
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
  additions: 15400
  deletions: 1739
  changed_files: 428
  commits: 87
  comments: 0
  closing_issues: []
  created_at: "2026-12-20T15:52:55Z"
  updated_at: "2026-12-21T08:03:57Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T08:03:59.929Z"
---

# architecture: Ereignisse je Erweiterung, Workflows und Git (123–138)

`pr-feature-architecture-b1b3df3` · [#288](https://github.com/MichaelKayos/Minimap/pull/288) · Stufe: in-development

Ereignisse je Erweiterung, Workflows und Git (Plan `.scratch/architecture/specs/ereignisse-workflows-git.md`, ADR 0033).

Gebaut und zusammengeführt: architecture/123–132, 134, 135, 136. In Arbeit: 137 (ein Dateiwächter je Umgebung), 138 (Rest von 135). Danach 133 (Journey). Entwurf, bis das Inkrement vollständig ist.

- Erweiterungen bringen ihre Ereignisse in `definePlugin` mit, typisierte API, Testkit, generierte Doku, MCP `list_events`/`events_since`
- Workflows melden Lauf und Aufgabe (`workflow.*`), starten und warten auf Ereignisse statt Polling, Eingriffe vor Lauf und Aufgabe
- Git ist die feste Kern-Erweiterung `git` mit `git.*`-Ereignissen und einem Port für alle Verbraucher
- Jeder Kanal hat eine Klasse (state/stream/command), Signale laufen über den Katalog

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Kommentare
