---
schema_version: 3
id: "pr-feature-diagramme-ein-layout-bafbc68"
title: "Diagramme: ein Layout überall, veraltete Belege erkennen"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-24T07:55:54.564Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/diagramme-ein-layout-und-veraltete-belege"
base: "main"
worktree: ".claude/worktrees/feature-diagramme-ein-layout-und-veraltete-belege"
created_at: "2026-12-24T07:55:54.564Z"
updated_at: "2026-12-24T16:13:54.568Z"
github:
  number: 353
  url: "https://github.com/MichaelKayos/Minimap/pull/353"
  node_id: "PR_kwDOWAAyNc8AAAABZviBTQ"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "692b123592db2ffebd0c14bd7052781387636207"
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
    passing: 16
    failing: 0
    pending: 0
    skipped: 39
    failing_names: []
  additions: 2046
  deletions: 565
  changed_files: 82
  commits: 22
  comments: 0
  closing_issues: []
  created_at: "2026-12-24T07:56:06Z"
  updated_at: "2026-12-24T16:13:52Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-24T16:13:54.568Z"
---

# Diagramme: ein Layout überall, veraltete Belege erkennen

`pr-feature-diagramme-ein-layout-bafbc68` · [#353](https://github.com/MichaelKayos/Minimap/pull/353) · Stufe: in-review

## Worum es geht

Minimap zeichnet C4-Sichten überall gleich: in der App, im Export und über die Kommandos. `check` sagt, wenn sich der Code hinter einem Beleg geändert hat, zeigt jede belegte Zeile und meldet Mängel im Bild. Der neue Skill `eli5` erklärt jemandem ohne Vorwissen eine Sache mit einem einfachen Bild und einem Vergleich; die häufigen Fragen zu Software und Produktentwicklung bringen die Diagramme fertig mit.

**Vorhaben:** Agenten und Mensch arbeiten über Minimap zusammen

## Tickets

- `.scratch/agent-driven-interactions/issues/73-app-nutzt-neue-layouts.md`: Nachprüfen
- `.scratch/agent-driven-interactions/issues/75-veraltete-belege-erkennen.md`: Nachprüfen
- `.scratch/agent-driven-interactions/issues/76-check-meldet-bildmaengel.md`: Nachprüfen
- `.scratch/agent-driven-interactions/issues/77-belege-pruefbar.md`: Nachprüfen
- `.scratch/agent-driven-interactions/issues/78-fokus-blendet-ab.md`: Nachprüfen
- `.scratch/agent-driven-interactions/issues/79-fehler-und-anleitung.md`: Nachprüfen
- `.scratch/agent-driven-interactions/issues/81-skill-eli5.md`: Nachprüfen

## Änderungen

- `src/shared/interactions/c4/`: ein Layout für App, Export und Kommandos, Regeln für Belege
- `scripts/diagrams/`: `check` prüft Belege gegen den Code und meldet Mängel im Bild; gebündelt in `.claude/skills/explain-system/diagrams.mjs`
- `.claude/skills/eli5/`: neuer Skill

## Prüfung

- [x] `CI grün` auf `692b12359`: alle Unit-Tests, E2E unter Linux, Coverage und Typen (danach nur Tickets und Beschreibung)
- [x] `npm run quality:change`: kein neuer Befund (auf `d71048570`)
- [x] Regeln aus `DEFINITION_OF_DONE.md` erfüllt

Lokal scheiterten in `check:fast` 12 von 2720 Testdateien auf dem ausgelasteten Rechner; in der CI sind alle grün.

## Von Hand prüfen

- Den Baustein `architecture` in einer laufenden Session: Sicht wechseln, zoomen, Beleg öffnen
- `/eli5` mit einer eigenen Frage

## Offen

- Ticket 80 braucht eine Entscheidung zum Modell und ist nicht enthalten.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-diagramme-ein-layout-bafbc68 -->

## Kommentare
