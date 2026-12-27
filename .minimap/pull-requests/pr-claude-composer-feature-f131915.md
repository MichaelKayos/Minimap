---
schema_version: 3
id: "pr-claude-composer-feature-f131915"
title: "Composer als Feature im neuen Epic „User Interface“, mit Clickdummy des aktuellen Stands"
stage: "design"
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/composer-feature-clickdummy-aaafe1"
base: "main"
worktree: null
created_at: "2026-12-18T05:25:46Z"
updated_at: "2026-12-21T08:05:26.948Z"
github:
  number: 110
  url: "https://github.com/MichaelKayos/Minimap/pull/110"
  node_id: "PR_kwDOWAAyNc8AAAABX79iHw"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:design"
  milestone: null
  head_sha: "f4bc6dc6c9f214a0937f189d83bc737dc5e51041"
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
    passing: 12
    failing: 0
    pending: 0
    skipped: 8
    failing_names: []
  additions: 806
  deletions: 30
  changed_files: 26
  commits: 5
  comments: 0
  closing_issues: []
  created_at: "2026-12-18T05:25:46Z"
  updated_at: "2026-12-21T08:05:25Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T08:05:26.948Z"
---

# Composer als Feature im neuen Epic „User Interface“, mit Clickdummy des aktuellen Stands

`pr-claude-composer-feature-f131915` · [#110](https://github.com/MichaelKayos/Minimap/pull/110) · Stufe: design

## Was

- **Neues Epic „User Interface“** (`user-interface`) in `.minimap/workflow.json`. Der Bereich `user-interface` wechselt aus „Cross Cutting Concerns“ hinein.
- **Neuer Bereich `composer`** ([spec](.scratch/composer/spec.md)): Eingabe und Antwortverlauf im Gespräch mit einem Agenten, in der Agenten-Session und in der Inbox. Entscheidung 1: Die Antwort gehört zum Composer.
- **Umgezogene Tickets** (mit Zeile **Früher:**, Blocker und Links nachgezogen, Nachtrag in `docs/agents/scratch-migration/`):
  - `native-agent-sessions/06` → `composer/01` (nativer Chat im Session-Feld)
  - `native-agent-sessions/11` → `composer/02` (Dateien, Zeilen, Skills als Auftragskontext)
  - `agents-actors-and-personas/57` → `composer/03` (Profil-Composer)
- **Clickdummy** `composer/aktueller-stand` ([README](.scratch/composer/prototype/aktueller-stand/README.md), Ticket `composer/04`, abgenommen und geschlossen): echte `NativeChat` und `InboxView` mit Beispieldaten. Neun Zustände, Randfälle für 380 px, lange Dateinamen und fehlende Skills, dazu Lastdaten. Senden, Rückfrage, Freigabe und Unterbrechen spielen gestreamte Ereignisse ab. Kein Code unter `src/` geändert.

## Prüfung

- `vue-tsc -p tsconfig.web.json`: keine Fehler.
- Im Browser durchgeklickt: alle Abläufe des README. Bilder des statischen Builds bei 1280, 1030 und 700 px.
- `npm run check` lief lokal nicht: Im Worktree fehlte `oxlint`. `npx vitest run --project clickdummy`: 1 Zeitüberschreitung in `tests/unit/scripts/clickdummy/kit.test.ts` (Beispiel der Werkbank, von dieser Änderung nicht berührt).
- Board nicht geöffnet: `user-interface` ist jetzt Epic-ID und Ordnername eines Features. `epics.ts` sucht Epics nur unter den Epic-IDs.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Übergaben
