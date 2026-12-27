---
schema_version: 3
id: "pr-feature-generierte-dateien-f86eddc"
title: "Generierte Dateien: feste Orte, Aufräumen und eine Übersicht"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-25T20:54:47.352Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/generierte-dateien"
base: "main"
worktree: ".claude/worktrees/feature-generierte-dateien"
created_at: "2026-12-25T20:54:47.352Z"
updated_at: "2026-12-25T21:30:28.921Z"
github:
  number: 381
  url: "https://github.com/MichaelKayos/Minimap/pull/381"
  node_id: "PR_kwDOWAAyNc8AAAABaNVsrA"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "04596e5dff2e23b84d366ea061e9a9428b65469a"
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
    passing: 2
    failing: 0
    pending: 1
    skipped: 9
    failing_names: []
  additions: 486
  deletions: 33
  changed_files: 31
  commits: 3
  comments: 0
  closing_issues: []
  created_at: "2026-12-25T21:03:45Z"
  updated_at: "2026-12-25T21:30:28Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T21:30:28.921Z"
---

# Generierte Dateien: feste Orte, Aufräumen und eine Übersicht

`pr-feature-generierte-dateien-f86eddc` · [#381](https://github.com/MichaelKayos/Minimap/pull/381) · Stufe: in-review

## Worum es geht

**Was:** Alles, was unsere Werkzeuge erzeugen, hat einen festen Ort und eine Übersicht. Ein neuer Befehl zeigt, wie viel davon herumliegt, und löscht auf Wunsch das Alte.

**Nutzen:** Bisher landeten Protokolle und Zwischenergebnisse dort, wo die jeweilige Session sie ablegte, und blieben unbemerkt liegen. Künftig weiß jede Session, wohin sie schreibt, und verirrte Protokolle fallen sofort auf.

**Outcome:** Annahme: In der Wurzel und neben den Worktrees sammeln sich keine Protokolle mehr. Erkennbar daran, dass `git status` dort nach einigen Wochen nichts Fremdes zeigt.

| Ort | Inhalt |
| --- | --- |
| `dist/` | nur noch Pakete der App |
| `artifacts/` | Läufe, Berichte, Code-Dokumentation, Metriken |
| `artifacts/logs/`, `artifacts/tmp/` | Protokolle und Zwischenergebnisse von Hand und von Agenten |

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/infrastructure/issues/40-erzeugte-dateien.md` · im Nachprüfen

## Von Hand prüfen

nichts

## Offen

- `out*`, `coverage/`, `reports/` und die Zwischenspeicher bleiben in der Wurzel: CI, Paketbau und Tests hängen daran.
- `*.log` ist nicht mehr überall ignoriert. Vorhandene Protokolle in einem Checkout erscheinen danach in `git status`.
- Der Workflow der Metriken lief mit dem neuen Pfad noch nicht; der Befehl selbst schreibt dorthin.
- Der erste E2E-Lauf nach dem Merge löscht alte `run-*`-Ordner über die letzten 10 hinaus.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- `scripts/lib/generated-files.mjs`: Liste der Ordner, Regel für Altes, Ordner je E2E-Lauf. `run.mjs`, `parallel.mjs` und `e2e-impact.mjs` nutzen sie.
- `npm run clean` zeigt nur an; `-- --apply` löscht Altes unter `artifacts/e2e`, `logs`, `tmp` und `ci`, nie Pakete, Bauten oder Zwischenspeicher.
- Code-Dokumentation und Metriken ziehen von `dist/` nach `artifacts/`, samt der beiden Workflows.
- `tests/lint/erzeugte-dateien.test.ts` hält Git, oxlint, oxfmt, ESLint, Stryker und `ENVIRONMENT.md` gleich und verbietet Protokolle im Repository; er läuft in `check:push` mit.
- `release/` ist aus den Ausschlusslisten entfernt, dorthin schreibt nichts.
- `AGENTS.md` und die Aufträge für schreibende Unteragenten nennen die Orte.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] `npm run check:push`
- [x] `npm run check:fast -- origin/main` (zwei Zeitüberschreitungen unter Last, einzeln wiederholt bestanden)
- [x] `node tests/e2e/run.mjs --affected` (betrifft die ganze erste Stufe, in der CI bestanden)
- [x] `npm run quality:change`
- [ ] `CI grün` auf dem letzten Commit
- [x] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet (`CI grün` steht noch aus)

</details>

<!-- minimap-pr: pr-feature-generierte-dateien-f86eddc -->

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Kommentare
