---
schema_version: 3
id: "pr-codex-verbrauch-pilot-dbcef7a"
title: "Codex-Verbrauch in der PR-Retro und vier Projektskills (P0/P1)"
stage: "in-development"
claim:
  status: "claimed"
  since: "2026-12-24T16:48:49.404Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "codex/verbrauch-pilot"
base: "main"
worktree: null
created_at: "2026-12-24T16:48:49.404Z"
updated_at: "2026-12-24T17:49:09.684Z"
github:
  number: 370
  url: "https://github.com/MichaelKayos/Minimap/pull/370"
  node_id: "PR_kwDOWAAyNc8AAAABZ5EATw"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "c4027b136a6772f7b4fb8a79f8430cf96cd0d4b1"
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
    passing: 6
    failing: 0
    pending: 6
    skipped: 33
    failing_names: []
  additions: 570
  deletions: 27
  changed_files: 18
  commits: 5
  comments: 0
  closing_issues: []
  created_at: "2026-12-24T17:44:22Z"
  updated_at: "2026-12-24T17:44:25Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-24T17:49:09.684Z"
---

# Codex-Verbrauch in der PR-Retro und vier Projektskills (P0/P1)

`pr-codex-verbrauch-pilot-dbcef7a` · [#370](https://github.com/MichaelKayos/Minimap/pull/370) · Stufe: in-development

## Worum es geht

Die lokale PR-Retro kann Codex-Verbrauch getrennt ausweisen. Claude Code behält seine bisherigen Regeln und seine Standardausgabe. Vier Codex-Skills helfen bei Auftrag, Umsetzung, Review und Retro.

**Vorhaben:** neben der Roadmap

## Tickets

Direkter Auftrag zu P0 und P1, keine separaten Tickets.

## Änderungen

```text
pr:sitzungen
├── Standard → bestehender Claude-Bericht
└── --codex → zusätzlich lokale Zähler aus aktiven und archivierten Sitzungen
```

- P0 · `scripts/lib/pr-codex.ts` ordnet Familien über Branch und Eltern zu, zählt Archivkopien einmal und weist unsichere Anteile separat aus.
- P1 · `.agents/skills/minimap-*` und `docs/agents/codex.md` beschreiben die Arbeitsabläufe. Bei erlaubter Delegation wählt Codex Modell und Denkaufwand pro Teilauftrag. `CLAUDE.md` importiert die ausgelagerten Referenzen weiterhin.

## Prüfung

- Die bestehende Claude-Ausgabe blieb im Vergleich mit der Ausgangsversion für Text und JSON bytegleich.
- Der lokale Codex-Server erkannte alle vier Skills in einem isolierten Profil.
- [x] `npm run check:fast -- origin/main` (32 + 637 Tests bestanden, 6 plattformbedingt übersprungen)
- [ ] `node tests/e2e/run.mjs --affected`
- [ ] `npm run quality:change`
- [x] `npm run check:push` (alle 28 Regeltests bestanden)
- [ ] CI grün auf dem letzten Commit

## Von Hand prüfen

Optional denselben Branch mit und ohne `--codex` vergleichen. Nur mit der Option erscheint der zusätzliche Bericht.

## Offen

Der Startbranch ist ein Hinweis auf die Zuordnung. Spätere Branchwechsel bleiben unsicher. Keine Umrechnung in Credits. Der Codex-Abschnitt enthält nur Summen, der bisherige Claude-Bericht kann Pfade und IDs enthalten. Rücknahme per Revert ohne Datenmigration.

<!-- minimap-pr: pr-codex-verbrauch-pilot-dbcef7a -->

## Kommentare
