---
schema_version: 3
id: "pr-feature-workflows-skill-agenten-a6b0d39"
title: "workflows: Skill meldet sich über die Agenten-API, wenn Minimap läuft"
stage: "ideation"
claim:
  status: "released"
  since: null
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
worktree: null
created_at: "2026-12-21T10:04:24.740Z"
updated_at: "2026-12-25T18:01:38.758Z"
github:
  number: 297
  url: "https://github.com/MichaelKayos/Minimap/pull/297"
  node_id: "PR_kwDOWAAyNc8AAAABYp8vcw"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:ideation"
    - "blocked"
  milestone: null
  head_sha: "a84fbdae3d3dc64ffe561671aef2e01323df31ce"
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
    passing: 11
    failing: 0
    pending: 0
    skipped: 14
    failing_names: []
  additions: 161
  deletions: 7
  changed_files: 4
  commits: 10
  comments: 3
  closing_issues: []
  created_at: "2026-12-21T10:04:49Z"
  updated_at: "2026-12-25T18:01:37Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T18:01:38.758Z"
---

# workflows: Skill meldet sich über die Agenten-API, wenn Minimap läuft

`pr-feature-workflows-skill-agenten-a6b0d39` · [#297](https://github.com/MichaelKayos/Minimap/pull/297) · Stufe: ideation

## Was und warum

Ein Workflow-Skill bekommt einen freiwilligen Abschnitt „Wenn Minimap läuft“: Er meldet Fortschritt auf einer Seite je Lauf und stellt Rückfragen als Interaktionsseiten, wenn der Agent die Werkzeuge des Servers `minimap` hat. Ohne Minimap bleibt der Skill unverändert ausführbar.

## Tickets

- agent-driven-interactions/69 „Vorlage ‚Fortschritt eines Laufs‘“ (S26, S33), zuerst.
- workflows/33 „Später: Abschnitt ‚Wenn Minimap läuft‘“ (Plan `workflows-als-skills`, S6, S18, S24 bis S33, ADR 0034, ADR 0047), gegrillt am 23.12.2026.

## Blocker

- agenten-zugriff/24 (Operationen aus Kern-Erweiterungen) und agenten-zugriff/26 (Interaktionen als Operationen): Erst sie bringen Fortschritt und Rückfragen in den Katalog der Agenten-API; heute nennt er nur `view.show`, `view.capture` und `view.windows`.
- Gelöst: #280 (Agenten-API) und #276 (Workflows als Skills) sind gemergt.

## Erster Schritt

Nach dem Merge von agenten-zugriff/24 und /26: Ticket agent-driven-interactions/69 bauen, dann workflows/33.

## Prüfung

Noch nichts gebaut (Stufe ideation); Entscheidungen und Kriterien liegen in Plan und Tickets.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-workflows-skill-agenten-a6b0d39 -->

## Kommentare

## Kommentare auf GitHub

- 2026-12-21 · Luis85 · **Blockiert durch** ([Link](https://github.com/MichaelKayos/Minimap/pull/297#issuecomment-7908535742))
- 2026-12-23 · Luis85 · Blocker gelöst: #280 (Agenten-API) und #276 (Workflows als Skills) sind gemergt; `origin/main` ist in den Branch gemergt ([Link](https://github.com/MichaelKayos/Minimap/pull/297#issuecomment-7986844418))
- 2026-12-23 · Luis85 · **Blockiert durch** ([Link](https://github.com/MichaelKayos/Minimap/pull/297#issuecomment-7986922266))

## Übergaben

### 2026-12-25 · Luis85

Freigegeben. Der Arbeitsstand ist gepusht (`a84fbdae3`), Stufe `ideation`; lokal liegt nichts mehr. Wer weitermacht, beginnt mit `claim-pr` und arbeitet zuerst `main` ein.
