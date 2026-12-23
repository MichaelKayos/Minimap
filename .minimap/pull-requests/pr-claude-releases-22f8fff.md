---
schema_version: 3
id: "pr-claude-releases-22f8fff"
title: "Releases: Spec, ADR 0042 und Tickets"
stage: "refinement"
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/releases"
base: "main"
worktree: null
created_at: "2026-12-20T12:25:54Z"
updated_at: "2026-12-21T08:06:14.530Z"
github:
  number: 284
  url: "https://github.com/MichaelKayos/Minimap/pull/284"
  node_id: "PR_kwDOWAAyNc8AAAABYcuNmQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:refinement"
  milestone: null
  head_sha: "d18146085923bd911c73dc641e539811e5fca34c"
  head_repository: "MichaelKayos/Minimap"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "clean"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 3
    failing: 0
    pending: 0
    skipped: 20
    failing_names: []
  additions: 387
  deletions: 0
  changed_files: 9
  commits: 2
  comments: 0
  closing_issues: []
  created_at: "2026-12-20T12:25:54Z"
  updated_at: "2026-12-21T08:06:12Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T08:06:14.530Z"
---

# Releases: Spec, ADR 0042 und Tickets

`pr-claude-releases-22f8fff` · [#284](https://github.com/MichaelKayos/Minimap/pull/284) · Stufe: refinement

Entwurf des Features **Releases** aus dem Grilling: Releases planen und festhalten (Version, Name, geplantes und tatsächliches Datum, Status) und ihren Umfang aus Epics, Features und Tickets bilden.

- Spec `.scratch/releases/spec.md` mit den Entscheidungen D1–D11 und den Festlegungen beim Aufschreiben
- ADR 0042: Releases als Markdown-Dateien im Backlog (`.scratch/releases/plan/<version>.md`)
- Glossar: **Release**, abgegrenzt von der Workflow-Fassung
- Tickets 01–06: 01 Clickdummy (`ready-for-human`), 02–06 `task`

Nur Dokumente, kein App-Code. Bauen, Tags und GitHub-Releases bleiben in der Paket-Pipeline (D2).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Übergaben
