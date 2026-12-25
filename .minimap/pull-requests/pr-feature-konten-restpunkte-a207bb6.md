---
schema_version: 3
id: "pr-feature-konten-restpunkte-a207bb6"
title: "Konten: Restpunkte (Worktrees, laufende Sessions, geplante Prüfungen)"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-24T15:17:57.647Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/konten-restpunkte"
base: "main"
worktree: ".claude/worktrees/feature-konten-restpunkte"
created_at: "2026-12-24T15:17:57.647Z"
updated_at: "2026-12-24T16:49:24.214Z"
github:
  number: 368
  url: "https://github.com/MichaelKayos/Minimap/pull/368"
  node_id: "PR_kwDOWAAyNc8AAAABZ3HJNg"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "73906712692e37e08a9416d9e74a9a12dc9d9669"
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
    passing: 18
    failing: 0
    pending: 0
    skipped: 15
    failing_names: []
  additions: 1498
  deletions: 240
  changed_files: 116
  commits: 9
  comments: 0
  closing_issues: []
  created_at: "2026-12-24T15:41:55Z"
  updated_at: "2026-12-24T16:49:23Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-24T16:49:24.214Z"
---

# Konten: Restpunkte (Worktrees, laufende Sessions, geplante Prüfungen)

`pr-feature-konten-restpunkte-a207bb6` · [#368](https://github.com/MichaelKayos/Minimap/pull/368) · Stufe: in-review

## Worum es geht

Schließt die Grenzen, die „Konten je Projekt“ (#356) offen ließ. Kontoauswahl und Standardkonto gelten jetzt in jedem Worktree eines Projekts, wo immer er liegt. Ein ausgeschaltetes Konto weckt keine Session mehr, und Nachrichten, Team und geplante Prüfungen nennen es als Grund. Dazu die Entscheidungen D23 bis D30 aus dem Grilling zu den Restpunkten.

## Tickets

- `.scratch/mehrere-konten/issues/21-worktrees-folgen-ihrem-projekt.md`: gebaut
- `.scratch/mehrere-konten/issues/22-laufende-sessions-ausgeschalteter-konten.md`: gebaut
- `.scratch/mehrere-konten/issues/23-nachrichten-und-pruefungen-ausgeschalteter-konten.md`: gebaut, ein Kriterium offen (Grenze im Ticket)
- 12, 13, 16, 17 neu zugeschnitten, 24 (Abnahme Windows und macOS) angelegt

## Änderungen

- Port `src/main/ports/project-places.ts` und Adapter `src/main/adapters/node-files/project-places.ts`: Worktree → Hauptprojekt, aus Dateien gelesen, ohne `git`. Regel in `src/shared/accounts/project-choice.ts`.
- `accountStop` (Grund oder nichts) ersetzt `accountOn` (ja oder nein) in der Ordnerregel und an allen Aufrufern. Neuer Grund `project-unknown`, wenn das Projekt eines Worktrees nicht feststellbar ist.
- `src/main/ipc/routes/terminal.ts`: Anhängen weckt keine Session ohne Prozess, deren Konto aus ist.
- Nachrichten warten mit dem Grund auf „Erneut“; geplante Prüfungen bleiben an und laufen einmal nach.
- `.scratch/mehrere-konten/research/konten/limit-zeile.mjs`: Der Nutzer sammelt damit den Aufbau einer echten Limit-Zeile für Ticket 17.
- Unabhängiges Review: neun von zehn Befunden behoben, darunter Workflows, die noch in eine offene Session eines ausgeschalteten Kontos schrieben. Der zehnte (Worktrees aus WSL) steht als Prüfpunkt in Ticket 24.
- Einstiegsbudget knapp angehoben (Texte des neuen Grundes in zwei Sprachen).
- `docs/breaking-changes.md`, `docs/architecture.md`.

## Prüfung

- [x] `CI grün` auf `739067126`, danach `main` ohne Konflikt geholt; gemergt wird nur nach `CI grün` auf dem Merge-Stand
- Lokal: Typen des Hauptprozesses, alle betroffenen Tests der Projekte `node` und `node-io`, oxlint über die geänderten Dateien. Der volle oxlint-Lauf scheitert auf diesem Rechner am Speicher.

## Von Hand prüfen

- Abnahme mit echten Konten unter Linux (Ticket 13), auch in einem Worktree an einem eigenen Ort.

## Offen

- Submodule und Worktrees eines bloßen Repositorys gelten als eigene Projekte (D23).
- Schmale Zeitfenster beim Anhängen und bei wartenden Nachrichten, beschrieben in den Tickets 22 und 23.
- Dass `claude attach` eine Session ohne Prozess weckt, ist aus dem Code gelesen, nicht beobachtet.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-konten-restpunkte-a207bb6 -->

## Kommentare
