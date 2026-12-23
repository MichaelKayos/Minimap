---
schema_version: 3
id: "pr-feature-studio-methoden-aa71455"
title: "Studio-Methoden: Grilling zu Deliverables, Methoden und Artefakten"
stage: "design"
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/studio-methoden"
base: "main"
worktree: null
created_at: "2026-12-19T10:27:31Z"
updated_at: "2026-12-21T08:05:14.985Z"
github:
  number: 163
  url: "https://github.com/MichaelKayos/Minimap/pull/163"
  node_id: "PR_kwDOWAAyNc8AAAABYP0auQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:design"
  milestone: null
  head_sha: "d6d6048dba744ff71c8d223c9885dd5eb8c38ab7"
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
  additions: 2904
  deletions: 0
  changed_files: 17
  commits: 3
  comments: 0
  closing_issues: []
  created_at: "2026-12-19T10:27:31Z"
  updated_at: "2026-12-21T08:05:12Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T08:05:14.985Z"
---

# Studio-Methoden: Grilling zu Deliverables, Methoden und Artefakten

`pr-feature-studio-methoden-aa71455` · [#163](https://github.com/MichaelKayos/Minimap/pull/163) · Stufe: design

## Worum es geht

Neuer Bereich `.scratch/studio-methoden/`: Das Studio soll Produkt-, UX-, UI-, Architektur- und Software-Design bündeln. Neu sind die Entitäten **Deliverable** (zugesagtes Ergebnis mit eigenem Studio-Backlog), **Methode** (Vorlage mit Schritten) und **Artefakt** (Oberbegriff für Prototyp, Designsystem, User Flow, Architektur, Entscheidung, Brief).

## Inhalt

- `spec.md`: Landkarte des Bestands je Disziplin, Hypothesen H1–H5, Entscheidungen M1–M23 (mit M6a) aus dem Grilling vom 2026-12-19.
- `issues/01`: Grilling-Ticket, Kriterien erfüllt.
- `issues/02`: Clickdummy „Deliverable-Durchstich mit einer Architekturmethode“ (`needs-triage`).
- `GLOSSARY.md`: Artefakt, Methode, Deliverable, Grundlage geändert.

Nur Dokumentation, kein Code.

## Folgen für andere Bereiche (eigene Tickets nötig)

- workflow-board: Ticketart `deliverable`, Trackerzeilen `Art`, `Methode`, `Abgenommen`, `Grundlage`, Filter nach Art.
- agents-actors-and-personas: Verweisauftrag (M19), Methoden an Agenten anbieten (M9).
- Studio: Spike zum Rendern von Markdown/Mermaid mit stabilen Ankern (M3, M4).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Übergaben
