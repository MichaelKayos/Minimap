---
schema_version: 3
id: "pr-feature-workflows-skill-agenten-a6b0d39"
title: "workflows: Skill meldet sich über die Agenten-API, wenn Minimap läuft"
stage: "ideation"
claim:
  status: "released"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/workflows-skill-agenten-api"
base: "main"
worktree: null
created_at: "2026-12-21T10:04:24.740Z"
updated_at: "2026-12-25T20:13:14.702Z"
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
  milestone: null
  head_sha: "1443c6154c4d3fc7747dc144b18a10ae1567917c"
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
    passing: 0
    failing: 0
    pending: 0
    skipped: 0
    failing_names: []
  additions: 155
  deletions: 7
  changed_files: 4
  commits: 14
  comments: 4
  closing_issues: []
  created_at: "2026-12-21T10:04:49Z"
  updated_at: "2026-12-25T20:13:14Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T20:13:14.702Z"
---

# workflows: Skill meldet sich über die Agenten-API, wenn Minimap läuft

`pr-feature-workflows-skill-agenten-a6b0d39` · [#297](https://github.com/MichaelKayos/Minimap/pull/297) · Stufe: ideation

## Was und warum

Ein Workflow-Skill bekommt einen freiwilligen Abschnitt „Wenn Minimap läuft“: Er meldet Fortschritt auf einer Seite je Lauf und stellt Rückfragen als Interaktionsseiten, wenn der Agent die Werkzeuge des Servers `minimap` hat. Ohne Minimap bleibt der Skill unverändert ausführbar.

## Tickets

- agent-driven-interactions/82 (vorher 69) „Vorlage ‚Fortschritt eines Laufs‘“ (S26, S33), zuerst.
- workflows/33 „Später: Abschnitt ‚Wenn Minimap läuft‘“ (Plan `workflows-als-skills`, S6, S18, S24 bis S33, ADR 0034, ADR 0047), gegrillt am 23.12.2026.

## Blocker

Keine. agenten-zugriff/24 und agenten-zugriff/26 sind in `main`: Fortschritt und Rückfragen stehen als Operationen `interactions.*` im Katalog der Agenten-API, etwa `interactions.create-from-template`, `interactions.update`, `interactions.wait` und `interactions.close`.

## Erster Schritt

Ticket agent-driven-interactions/82 bauen, dann workflows/33.

## Prüfung

Noch nichts gebaut (Stufe ideation); Entscheidungen und Kriterien liegen in Plan und Tickets.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-workflows-skill-agenten-a6b0d39 -->

## Kommentare

## Übergaben

### 2026-12-25 · Luis85

Freigegeben. Der Arbeitsstand ist gepusht (`a84fbdae3`), Stufe `ideation`; lokal liegt nichts mehr. Wer weitermacht, beginnt mit `claim-pr` und arbeitet zuerst `main` ein.

## Kommentare auf GitHub

- 2026-12-21 · Luis85 · **Blockiert durch** ([Link](https://github.com/MichaelKayos/Minimap/pull/297#issuecomment-7908535742))
- 2026-12-23 · Luis85 · Blocker gelöst: #280 (Agenten-API) und #276 (Workflows als Skills) sind gemergt; `origin/main` ist in den Branch gemergt ([Link](https://github.com/MichaelKayos/Minimap/pull/297#issuecomment-7986844418))
- 2026-12-23 · Luis85 · **Blockiert durch** ([Link](https://github.com/MichaelKayos/Minimap/pull/297#issuecomment-7986922266))
- 2026-12-25 · Luis85 · Blocker gelöst: agenten-zugriff/24 und agenten-zugriff/26 sind in `main`; `origin/main` ist in den Branch gemergt. Die V ([Link](https://github.com/MichaelKayos/Minimap/pull/297#issuecomment-8075434616))
