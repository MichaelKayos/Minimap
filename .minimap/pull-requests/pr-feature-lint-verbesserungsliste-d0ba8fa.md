---
schema_version: 3
id: "pr-feature-lint-verbesserungsliste-d0ba8fa"
title: "Linter: strengere Regeln als Arbeitsliste, any-Lücken sichtbar"
stage: "in-review"
claim:
  status: "claimed"
  since: "2027-01-01T20:34:32.739Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/lint-verbesserungsliste"
base: "main"
worktree: ".claude/worktrees/feature-lint-verbesserungsliste"
created_at: "2027-01-01T20:34:32.739Z"
updated_at: "2027-01-01T20:38:26.522Z"
github:
  number: 473
  url: "https://github.com/MichaelKayos/Minimap/pull/473"
  node_id: "PR_kwDOWAAyNc8AAAABcKh73g"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "9b920210d3719f4832fceab9376eedb1082eb406"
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
    passing: 1
    failing: 0
    pending: 2
    skipped: 10
    failing_names: []
  additions: 505
  deletions: 2
  changed_files: 13
  commits: 4
  comments: 0
  closing_issues: []
  created_at: "2027-01-01T20:36:14Z"
  updated_at: "2027-01-01T20:38:25Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-01T20:38:26.522Z"
---

# Linter: strengere Regeln als Arbeitsliste, any-Lücken sichtbar

`pr-feature-lint-verbesserungsliste-d0ba8fa` · [#473](https://github.com/MichaelKayos/Minimap/pull/473) · Stufe: in-review

## Worum es geht

**Was:** Ein neuer Befehl `npm run lint:liste` prüft den App-Code mit 35 strengeren Regeln. Er meldet Warnungen und schreibt daraus eine Liste zum Abhaken. Regeln, gegen die heute nichts verstößt, sind sofort Fehler.

**Nutzen:** Schwachstellen wie unbemerktes `any` werden sichtbar und lassen sich Regel für Regel abarbeiten, ohne dass die CI deswegen rot wird.

**Outcome:** Die Zahl der Warnungen sinkt von Woche zu Woche, und jede erledigte Regel wird zum Fehler.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/quality/issues/41-verbesserungsliste-aus-dem-linter.md` · Nachprüfen
- `.scratch/quality/issues/42-kein-unbemerktes-any-in-src.md` · neu, in Triage
- `.scratch/quality/issues/43-noimplicitreturns-und-noimplicitany.md` · neu, in Triage

## Von Hand prüfen

- `npm run lint:liste -- src/shared` ausführen und `artifacts/lint-liste/liste.md` ansehen.
- Nach dem Merge den Workflow „Entwicklungsmetriken“ von Hand starten und das Artefakt `verbesserungsliste` öffnen.

## Offen

- Auf einem kleinen Rechner fehlen in der Liste die Regeln, die Typen brauchen. Vollständig ist sie nur im Artefakt der CI.
- `.vue`-Dateien prüft oxlint nicht mit Typen. Tests und Skripte sind nicht in der Liste.
- Offene Pull Requests, die gegen eine der neuen Fehler-Regeln verstoßen, werden nach dem Merge rot.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Warnungen stehen getrennt in `.oxlintrc.verbesserung.json`. `npm run lint` und die Tore der CI lesen die Datei nicht.
- Neu als Fehler: `eqeqeq` (`== null` bleibt erlaubt), `no-caller`, `no-eval`, `no-extend-native`, `no-new-wrappers`, `no-self-compare`, `no-array-delete`, `no-for-in-array`, `no-mixed-enums`, dazu nur in `src`: `no-implied-eval`, `only-throw-error`, `no-constructor-return`, `no-new-func`.
- Neue Compiler-Schalter: `noUncheckedSideEffectImports`, `allowUnreachableCode: false`, `allowUnusedLabels: false`.
- Welche Regeln bewusst fehlen und warum, steht in quality/41.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] 43 Tests zu Liste, Workflows und erzeugten Dateien
- [x] `npm run check:push` (oxlint lässt es auf diesem Rechner aus)
- [ ] `Entwurf grün` auf dem letzten Commit, mit oxlint und Typprüfung
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-lint-verbesserungsliste-d0ba8fa -->

## Kommentare
