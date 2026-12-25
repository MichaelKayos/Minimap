---
schema_version: 3
id: "pr-feature-konten-je-projekt-0517c36"
title: "Konten je Projekt wählen"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-24T09:53:49.386Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/konten-je-projekt"
base: "main"
worktree: ".claude/worktrees/feature-konten-je-projekt"
created_at: "2026-12-24T09:53:49.386Z"
updated_at: "2026-12-24T11:00:54.296Z"
github:
  number: 356
  url: "https://github.com/MichaelKayos/Minimap/pull/356"
  node_id: "PR_kwDOWAAyNc8AAAABZxauRw"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "b69e7efc839a740110afbf825c70d341ae55a889"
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
    passing: 14
    failing: 2
    pending: 0
    skipped: 16
    failing_names:
      - "Coverage und fallow (Linux)"
      - "CI grün"
  additions: 1677
  deletions: 202
  changed_files: 120
  commits: 12
  comments: 0
  closing_issues: []
  created_at: "2026-12-24T09:53:53Z"
  updated_at: "2026-12-24T11:00:53Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-24T11:00:54.296Z"
---

# Konten je Projekt wählen

`pr-feature-konten-je-projekt-0517c36` · [#356](https://github.com/MichaelKayos/Minimap/pull/356) · Stufe: in-review

## Worum es geht

Je Projekt lässt sich wählen, welche Konten darin gelten, etwa alle im einen und nur zwei im anderen. Dazu kommen zwei Folgearbeiten aus #267: Ordnerregeln kennen weitere Konten, und ein Chat lässt sich nach einem Wechsel der Anmeldung auf Klick fortsetzen.

## Tickets

- `.scratch/mehrere-konten/issues/18-konten-je-projekt.md`: gebaut, Nachprüfen
- `.scratch/mehrere-konten/issues/19-sessions-ausgeschalteter-konten.md`: gebaut, Nachprüfen
- `.scratch/mehrere-konten/issues/20-chat-nach-geaenderter-anmeldung.md`: gebaut, Nachprüfen

## Änderungen

- Einstellungen › Anbieter › Konten: „Nur ausgewählte Konten“ je Projekt (`AccountProjectChoice.vue`), gespeichert nur in den App-Daten. Ein später eingetragenes Konto ist dort aus.
- Regel in `src/shared/accounts/project-choice.ts` und `src/main/providers/policy.ts`, neuer Grund `account-off`; sie gilt in Unterordnern und Worktrees.
- Sessions eines ausgeschalteten Kontos bleiben lesbar und nennen den Grund; Fortsetzen und neue Nachrichten sind gesperrt (`native-access.ts`, `start-gate.ts`, `resume.ts`).
- Geänderte Anmeldung: `native.accept-login`, nur auf Klick.
- `instances: ["claude"]` in einer Ordnerregel gilt für jedes Konto von Claude.
- Entscheidungen D19 bis D22 in `.scratch/mehrere-konten/specs/konten.md`, Begriff „Kontoauswahl“ in `GLOSSARY.md`, Umstellungen in `docs/breaking-changes.md`

## Prüfung

- [x] Betroffene Unit-Tests, ESLint, oxlint und Format der geänderten Dateien
- [x] E2E `konten-je-projekt` und `konto-hinzufuegen`
- [x] `npm run quality:change`: kein neuer Befund
- [x] Unabhängige Review; ihre vier wichtigen Befunde sind behoben
- [x] `CI grün` als Bedingung für den Merge

## Von Hand prüfen

- Auswahl mit echten Konten

## Offen

- Ein Worktree an einem selbst gewählten Ort außerhalb des Projekts, als eigene Umgebung geöffnet, kennt die Auswahl nicht.
- Eine noch laufende Session eines ausgeschalteten Kontos lässt sich weiter anhängen.
- Tickets 12, 13, 16 und 17 gehören nicht dazu.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-konten-je-projekt-0517c36 -->

## Kommentare
