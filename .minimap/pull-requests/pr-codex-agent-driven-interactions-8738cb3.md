---
schema_version: 3
id: "pr-codex-agent-driven-interactions-8738cb3"
title: "Agent Driven Interactions – Spezifikation und interaktiver Clickdummy"
stage: "design"
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "codex/agent-driven-interactions"
base: "main"
worktree: null
created_at: "2026-12-15T07:08:25Z"
updated_at: "2026-12-21T08:05:36.006Z"
github:
  number: 75
  url: "https://github.com/MichaelKayos/Minimap/pull/75"
  node_id: "PR_kwDOWAAyNc8AAAABW_wMZg"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:design"
  milestone: null
  head_sha: "3b5325da95b579d3463ea916515e9d06b4cf5dc3"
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
    passing: 13
    failing: 0
    pending: 0
    skipped: 12
    failing_names: []
  additions: 32417
  deletions: 186
  changed_files: 345
  commits: 100
  comments: 0
  closing_issues: []
  created_at: "2026-12-15T07:08:25Z"
  updated_at: "2026-12-21T08:05:34Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T08:05:36.006Z"
---

# Agent Driven Interactions – Spezifikation und interaktiver Clickdummy

`pr-codex-agent-driven-interactions-8738cb3` · [#75](https://github.com/MichaelKayos/Minimap/pull/75) · Stufe: design

## Summary

Der Entwurf zeigt, wie Agenten Fragen in Minimap stellen und Nutzer ihre Auswahl an die fragende Session zurückgeben. Die [Spezifikation](https://github.com/MichaelKayos/Minimap/blob/02f639cd154d87c2cb69e8d94dd43c4d21cb27a5/.scratch/agent-driven-interactions/spec.md) umfasst 80 Entscheidungen und 25 Tickets in sieben Phasen.

```text
Native Agenten-Session
├── Einfache Frage → vorhandene Antwortkarte
├── Interaktion → HTML-Seite → Vorschau → Antwort über MCP
└── Datei oder Befehl → separate native Freigabe
```

Der [Prüfrundgang](https://github.com/MichaelKayos/Minimap/blob/02f639cd154d87c2cb69e8d94dd43c4d21cb27a5/.scratch/agent-driven-interactions/prototype/auswahlseiten/README.md) startet lokal in `.scratch/agent-driven-interactions/prototype/auswahlseiten/index.html`. Bitte besonders die Trennung von Auswahl, Versand und Übernahme in die Spezifikation prüfen.

## Evidence

- **Before:** Der erste Clickdummy zeigte eine einzelne Diff-Frage. Im ersten Grilling-Entwurf ging beim Wechsel der Zielgruppe der Folgekommentar verloren. Nach einer Ablehnung war eine leere Übernahme möglich.
- **After:** Die Simulation verbindet Session, Grilling, Variantenvergleich und Verlauf. Edge-Tests über sieben Breiten von 320 bis 1366 px prüfen unter anderem Entwurfserhalt, Fokus und den Ausschluss leerer Übernahmen.
- 156 lokale Dokumentverweise und die Abhängigkeiten aller 25 Tickets geprüft. `npm run format` und `git diff --cached --check` erfolgreich.
- Die native Integration wurde am Quellcode untersucht. Der Clickdummy simuliert den Agenten. Kein echter MCP-Lauf und kein vollständiges `npm run check`.

## Merge Danger

**Door:** two-way

Der Commit lässt sich ohne Datenmigration zurücknehmen.

**Blast Radius:** Planung

Alle Änderungen liegen unter `.scratch/agent-driven-interactions/`. Das Board erhält ein Feature mit 25 Tickets zur Triage. Produktcode und Provider-Konfiguration bleiben unverändert.

## Übergaben
