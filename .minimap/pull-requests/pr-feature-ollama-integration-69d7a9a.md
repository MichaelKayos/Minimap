---
schema_version: 3
id: "pr-feature-ollama-integration-69d7a9a"
title: "Ollama als eigener Anbieter (ollama-integration)"
stage: null
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/ollama-integration"
base: "main"
worktree: null
created_at: "2026-12-19T06:43:18Z"
updated_at: "2026-12-21T08:00:58.443Z"
github:
  number: 126
  url: "https://github.com/MichaelKayos/Minimap/pull/126"
  node_id: "PR_kwDOWAAyNc8AAAABYOIJOg"
  state: "merged"
  draft: false
  author: "Luis85"
  assignees: []
  labels: []
  milestone: null
  head_sha: "7995f87e069c2f1ae4c171dfd135e518761fb28a"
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
    passing: 19
    failing: 0
    pending: 0
    skipped: 8
    failing_names: []
  additions: 13923
  deletions: 461
  changed_files: 275
  commits: 100
  comments: 0
  closing_issues: []
  created_at: "2026-12-19T06:43:18Z"
  updated_at: "2026-12-20T14:33:38Z"
  closed_at: "2026-12-20T14:33:36Z"
  merged_at: "2026-12-20T14:33:36Z"
  merged_by: "Luis85"
  synced_at: "2026-12-21T08:00:58.443Z"
---

# Ollama als eigener Anbieter (ollama-integration)

`pr-feature-ollama-integration-69d7a9a` · [#126](https://github.com/MichaelKayos/Minimap/pull/126) · Stufe: keine

Ollama wird ein eigener Agentenanbieter; Minimap führt die Agentenschleife selbst ([ADR 0029](docs/adr/0029-ollama-als-eigener-anbieter.md)).

- Bereich `.scratch/ollama-integration/`: Spec mit Entscheidungen G1–G26, Recherche zur Ollama-API, abgenommener Clickdummy
- Tickets 04–11 werden in diesem Zweig in Wellen gebaut; 12 (Abnahme auf drei Systemen) bleibt Handarbeit

Entwurf, bis alle Tickets in der Prüfspalte stehen.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Übergaben
