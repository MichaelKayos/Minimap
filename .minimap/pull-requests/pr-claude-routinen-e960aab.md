---
schema_version: 3
id: "pr-claude-routinen-e960aab"
title: "Routinen: Spec, ADR 0043 und Tickets"
stage: "refinement"
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/routinen"
base: "main"
worktree: null
created_at: "2026-12-20T12:29:53Z"
updated_at: "2026-12-21T08:06:03.219Z"
github:
  number: 285
  url: "https://github.com/MichaelKayos/Minimap/pull/285"
  node_id: "PR_kwDOWAAyNc8AAAABYcwi8Q"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:refinement"
  milestone: null
  head_sha: "3cb2d654ed4c8b86f75cb5e474796310936305d7"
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
    skipped: 19
    failing_names: []
  additions: 367
  deletions: 0
  changed_files: 10
  commits: 2
  comments: 0
  closing_issues: []
  created_at: "2026-12-20T12:29:53Z"
  updated_at: "2026-12-21T08:06:01Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T08:06:03.219Z"
---

# Routinen: Spec, ADR 0043 und Tickets

`pr-claude-routinen-e960aab` · [#285](https://github.com/MichaelKayos/Minimap/pull/285) · Stufe: refinement

Entwurf des Features **Routinen** aus dem Grilling: wiederkehrende Projektaufgaben mit einer zuständigen Person (oder einem Agenten), als Markdown mit Frontmatter in `.minimap/routines/`, mit dem Repository geteilt.

- Spec `.scratch/routinen/spec.md` mit den Entscheidungen D1–D11 und den Vorschlägen V1–V9
- ADR 0043: Routinen als Markdown-Dateien in Minimap
- Glossar: **Routine**, abgegrenzt von Workflow mit Zeitplan und Autopilot
- Tickets 01–06: 01 Clickdummy (`ready-for-human`), 02–05 `task`, 06 `needs-info` (wartet auf die Agenten-API)
- Kommentar an `agents-actors-and-personas/60`: Agent als Zuständiger liegt jetzt in `routinen/06`

Nur Dokumente, kein App-Code.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Übergaben
