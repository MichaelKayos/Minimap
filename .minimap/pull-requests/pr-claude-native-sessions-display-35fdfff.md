---
schema_version: 3
id: "pr-claude-native-sessions-display-35fdfff"
title: "native-agent-sessions: Reiter Umgebung in der Begleitfläche (Ticket 57)"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-22T13:18:26.178Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/native-sessions-display-aaa928"
base: "main"
worktree: ".claude/worktrees/claude-native-sessions-display-aaa928"
created_at: "2026-12-19T11:34:25Z"
updated_at: "2026-12-23T06:25:11.804Z"
github:
  number: 165
  url: "https://github.com/MichaelKayos/Minimap/pull/165"
  node_id: "PR_kwDOWAAyNc8AAAABYQWnSA"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "f159884364eab927db6cbe796e3b553b34c73b9d"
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
    passing: 0
    failing: 0
    pending: 2
    skipped: 6
    failing_names: []
  additions: 2902
  deletions: 84
  changed_files: 61
  commits: 40
  comments: 0
  closing_issues: []
  created_at: "2026-12-19T11:34:25Z"
  updated_at: "2026-12-23T06:25:10Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-23T06:25:11.804Z"
---

# native-agent-sessions: Reiter Umgebung in der Begleitfläche (Ticket 57)

`pr-claude-native-sessions-display-35fdfff` · [#165](https://github.com/MichaelKayos/Minimap/pull/165) · Stufe: in-review

## Worum es geht

Agenten-Sessions bekommen in der Begleitfläche einen Reiter **Umgebung**, nach der Seitenleiste der Claude-Desktop-App. Er zeigt, wo die Session arbeitet: Lokal, Ordner, Branch, Repository, die übrigen Worktrees, Anweisungen und Gedächtnis. Darunter stehen die Dateien, die die Session angelegt, geändert oder gelöscht hat. Jede Zeile öffnet ihr Ziel. **Hinzufügen** legt eine neue `AGENTS.md` im Editor an, die erst beim Speichern geschrieben wird.

## Tickets

- `.scratch/native-agent-sessions/issues/57-umgebung-im-begleitbereich.md`: gebaut, in der Prüfspalte (`verify`), alle 7 Kriterien abgehakt; die Breiten (Kriterium 6) live geprüft.
- `.scratch/native-agent-sessions/issues/58-hintergrundaufgaben-im-begleitbereich.md`: offen (`needs-info`), wartet auf 59.
- `.scratch/native-agent-sessions/issues/59-hintergrundaufgaben-erkunden.md`: offen, Erkundung bei einer Person (`ready-for-human`).
- `.scratch/native-agent-sessions/issues/94-neue-datei-in-zwei-feldern.md`: neu, Restpunkt aus 57 (`needs-triage`).
- `.scratch/native-agent-sessions/issues/95-branch-zeile-hebt-branch-hervor.md`: neu, Restpunkt aus 57 (`needs-triage`).
- `.scratch/native-agent-sessions/issues/96-gedaechtnis-lange-pfade.md`: neu, Restpunkt aus 57 (`needs-info`).

## Änderungen

- Planung: Clickdummy `.scratch/native-agent-sessions/prototype/umgebung/` (`npm run clickdummy -- native-agent-sessions/umgebung`); Entscheidungen 6 und 7 in `.scratch/native-agent-sessions/spec.md`; die Entscheidungen im Lauf stehen im Ticket 57.
- Oberfläche: Reiter `NativeEnvironment.vue` mit `NativeEnvironmentFolder.vue`, `NativeEnvironmentFiles.vue`, `NativeEnvironmentMore.vue`, `NativeEnvironmentPlace.vue` und `native-environment.css` unter `src/renderer/src/components/sessions/`. Die Begleitfläche kennt den Reiter `environment` (`use-native-desk.ts`, `NativeCompanions.vue`, Einstellung `nativeCompanions` in `src/shared/settings.ts`).
- Logik: `src/renderer/src/sessions/native-environment.ts` (Kürzung, Ordnerteile, übrige Worktrees, erzeugte Dateien) und `use-native-environment.ts`. Lädt nur, solange der Reiter sichtbar ist.
- Neue Datei ohne Schreiben: `startNewFile` im Editing-Store, `newFile` im Edit-Modell (`use-edit-model.ts`, `use-preview-feed.ts`). Das Speichern schreibt mit `expectedHash: null` und überschreibt keine inzwischen entstandene Datei.
- Hauptprozess: Vertrag `native.folder-facts` und `native.open-memory` (`src/shared/contract/native.ts`), Port `src/main/ports/native-folder-facts.ts`, Adapter `src/main/adapters/node-files/native-folder-facts.ts` (ein `git rev-parse`, Gedächtnis nur für Claude Code, Repository nur als https), Schema `src/shared/sessions/native-folder-facts.ts`. Die nativen Host-Teile stehen jetzt in `src/main/app/native-host-parts.ts`.
- Kataloge: `src/shared/i18n/{de,en}/native-environment.ts`, `nativeDesk.environment`.
- Doku: `GLOSSARY.md` nennt die Ausnahme „Umgebung“ für den Reiter und den Begriff **Begleitfläche**.

## Prüfung

- [ ] `npm run check:fast`: lokal nicht gelaufen, der Speicher reicht nicht (Typprüfung bricht mit Heap-Überlauf ab). Gelaufen: berührte Unit-Tests, oxlint, eslint, Lint-Tests; nach dem Merge von main die Routen- und App-Tests (491 grün).
- [ ] `node tests/e2e/run.mjs --affected`: lokal nicht gelaufen (Speicher); die Linux-E2E der betroffenen Specs laufen in der CI.
- [x] `npm run quality:change`: kein neuer Befund (auf b9a47bbfd).
- [ ] `CI grün` auf dem letzten Commit: grün als Draft auf a068289c2 (Lauf 51262039049); der volle Lauf als bereiter PR läuft.
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet

## Von Hand prüfen

Mit `npm run live` geprüft (in Minimap gestartete Claude-Code-Session in einem Probeordner): Reiter Umgebung mit Ordner, Branch, Worktree, Anweisungen und Dateien; Begleitfläche bei 520, 419 und 320 px (ohne Zeilenzahlen unter 420 px, lange Namen gekürzt); Arbeitsbereich bei 1100, 819 und 700 px (unter 820 px über dem Chat).

Noch von Hand:

- Hinzufügen, AGENTS.md tippen und speichern; die Zeile zeigt danach die Datei.
- Gedächtnis bei Claude Code öffnet `MEMORY.md` im Standardprogramm, bei Codex fehlt die Zeile.
- Repository öffnet die https-Adresse (der Probeordner hatte kein Remote).

## Offen

- Restpunkte aus der Prüfung als Tickets 94 bis 96.
- 58 und 59 bleiben für ein späteres Inkrement.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Kommentare
