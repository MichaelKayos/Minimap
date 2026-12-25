---
schema_version: 3
id: "pr-feature-praesentations-f1a5fe2"
title: "Präsentations-Whiteboard: über der App zeichnen und leere Whiteboards speichern"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-23T11:27:10.446Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/praesentations-whiteboard"
base: "main"
worktree: ".claude/worktrees/feature-praesentations-whiteboard"
created_at: "2026-12-23T11:27:10.446Z"
updated_at: "2026-12-24T07:56:23.296Z"
github:
  number: 338
  url: "https://github.com/MichaelKayos/Minimap/pull/338"
  node_id: "PR_kwDOWAAyNc8AAAABZa2zXw"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "930baf33b365a3c688a2043a96322b68683d1ba4"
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
    passing: 28
    failing: 0
    pending: 0
    skipped: 12
    failing_names: []
  additions: 8778
  deletions: 109
  changed_files: 148
  commits: 45
  comments: 0
  closing_issues: []
  created_at: "2026-12-23T11:31:35Z"
  updated_at: "2026-12-24T07:56:22Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-24T07:56:23.296Z"
---

# Präsentations-Whiteboard: über der App zeichnen und leere Whiteboards speichern

`pr-feature-praesentations-f1a5fe2` · [#338](https://github.com/MichaelKayos/Minimap/pull/338) · Stufe: in-review

## Worum es geht

Wer mit Minimap präsentiert, soll schnell etwas aufmalen und festhalten können. Ein Umschalter in der Titelzeile legt ein Whiteboard über die App in ihrer aktuellen Ansicht. Ein zweiter Knopf öffnet ein leeres Whiteboard über die ganze App. Werkzeuge: Laserpointer, Stift, Pfeile und Notizen. Jede Seite hat ihr eigenes Whiteboard; alle lassen sich als `.canvas` speichern und wieder öffnen.

## Tickets

Bereich `.scratch/app-whiteboards/issues/`:

- `01-clickdummy.md`: abgenommen
- `02-auf-der-app-zeichnen.md`
- `03-notizen.md`
- `04-laserpointer.md`
- `05-leeres-whiteboard.md`
- `06-seiten-speichern-und-laden.md`
- `07-speicherort.md`

## Änderungen

- Oberfläche: `src/renderer/src/components/whiteboard/`, `src/renderer/src/whiteboard/`, zwei Knöpfe in der Titelzeile, Kürzel in der Übersicht
- Dateien: `src/main/whiteboards/`, `src/shared/whiteboard/`, Vertrag `src/shared/contract/whiteboards.ts`; Format wie in PR #79
- Speicherort: Feld `whiteboards` in `ENVIRONMENT.md` (ADR 0038), Standard `Whiteboards/`
- Eingebauter Browser: steht unter dem Whiteboard als Bild; Seiten von Agenten sind solange ausgeblendet

## Prüfung

- [x] `npm run check:fast` (auf `dea804714`; danach die betroffenen Unit-Tests, alle in der CI)
- [x] Betroffene E2E: lokal die drei Whiteboard-Journeys, die übrigen in der CI (Linux)
- [x] `npm run quality:change`
- [x] [`CI grün`](https://github.com/MichaelKayos/Minimap/actions/runs/51439384136) auf `78d65901f`, nach dem Merge von `main` erneut auf `930baf33b`
- [x] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet

## Von Hand prüfen

- Über einer Session, einem Terminal und einer Studio-Seite zeichnen und mit dem Laserpointer weiterarbeiten
- Leeres Whiteboard speichern, App neu starten, wieder öffnen
- Entscheidungsseite eines Agenten bei eingeschaltetem Whiteboard
- macOS

## Offen

- Terminals, leere Workspaces, startende Sessions und Worktrees außerhalb des Ordners erkennt die App nach einem Neustart nicht wieder; ihr Whiteboard öffnet sich auf leerer Fläche.
- Gespeicherte Whiteboards enthalten Seitentitel und Session-IDs, aber keinen absoluten Pfad.
- Bibliothek, Vorlagen und großer Editor bleiben in PR #79.

<!-- minimap-pr: pr-feature-praesentations-f1a5fe2 -->

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Kommentare
