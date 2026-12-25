---
schema_version: 3
id: "pr-feature-wertstrom-luecken-f878f7a"
title: "Wertstrom: Lücken der Workflows geschlossen"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-23T08:01:36.493Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/wertstrom-luecken"
base: "main"
worktree: ".claude/worktrees/feature-wertstrom-luecken"
created_at: "2026-12-23T08:01:36.493Z"
updated_at: "2026-12-23T14:06:02.588Z"
github:
  number: 335
  url: "https://github.com/MichaelKayos/Minimap/pull/335"
  node_id: "PR_kwDOWAAyNc8AAAABZXU92A"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "80c7d9dddb1af8d408077720edb824921c997e6f"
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
    pending: 3
    skipped: 22
    failing_names: []
  additions: 5823
  deletions: 569
  changed_files: 192
  commits: 27
  comments: 0
  closing_issues: []
  created_at: "2026-12-23T08:12:38Z"
  updated_at: "2026-12-23T14:05:55Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-23T14:06:02.588Z"
---

# Wertstrom: Lücken der Workflows geschlossen

`pr-feature-wertstrom-luecken-f878f7a` · [#335](https://github.com/MichaelKayos/Minimap/pull/335) · Stufe: in-review

## Worum es geht

Beim Bau des Wertstroms ([PR 330](https://github.com/MichaelKayos/Minimap/pull/330)) fielen acht Lücken der App auf, zwei davon blockierten den Hauptablauf. Dieser PR schließt sie: Der Startdialog gibt auch die Rechte aufgerufener Workflows frei, ein Aufruf übersteht den Neustart, Werte des Agenten stehen als Vorschlag im Bestätigungsdialog, und Entscheidungen bleiben mit Grund im Bericht. Auftragsschritte starten jetzt mit jedem angemeldeten Anbieter, nicht nur mit Claude Code. Dazu kommt die Retro zu PR 330 mit sieben Tickets, alle hier umgesetzt.

## Tickets

- `.scratch/workflows/issues/63-werte-des-agenten-vorschlagen.md`: gebaut
- `.scratch/workflows/issues/64-rechte-aufgerufener-workflows-freigeben.md`: gebaut
- `.scratch/workflows/issues/65-gruende-im-journal-behalten.md`: gebaut
- `.scratch/workflows/issues/66-aufruf-uebersteht-neustart.md`: gebaut
- `.scratch/workflows/issues/67-modellpruefung-findet-blockaden.md`: gebaut
- `.scratch/workflows/issues/68-flusskennzahlen-aus-laeufen.md`: gebaut
- `.scratch/workflows/issues/69-skills-mit-doppelpunkt-fehlen.md`: gebaut
- `.scratch/projektkarte/issues/09-anforderungen-und-wirkung.md`: gebaut
- `.scratch/infrastructure/issues/36` bis `38`, `.scratch/workflows/issues/79` bis `82`: aus der Retro, gebaut

## Änderungen

- `src/main/workflows/monitor/`: Rechte über mehrere Ebenen, Aufrufe überstehen Neustart, Blockade und lange Dauer
- `src/shared/workflows/proposal.ts`, `WorkflowDecision.vue`: Werte aus der letzten Antwort des Agenten als Vorschlag, ohne Hooks
- `src/main/workflows/services/`: Dienst trägt eine Entscheidung als Tabellenzeile in ein Dokument ein
- `src/shared/workflows/validation.ts`, `joins.ts`: „Prüfen“ findet drei sichere Blockaden, `autopilot.bpmn` ist korrigiert
- `workflow-agents.ts`, `workflow-native-delivery.ts`: Aufträge starten über das Register mit jedem Anbieter, als Terminal oder Chat; Wahl im Inspektor, Anbieter je Recht im Startplan
- `RunRights.vue`: ein Haken für alle Rechte eines Laufs samt Aufrufen
- `npm run workflows`: prüft und veröffentlicht Workflows mit dem Code der App
- `check:fast`, `quality:change`: lassen aus, was die Änderung nicht betrifft, und trennen geschätzte Befunde
- `RunMetrics.vue`: Kennzahlen je Schritt ab fünf Läufen, Export ohne Inhalte
- `src/main/adapters/claude-native/project-skills.ts`: Skills mit Doppelpunkt erscheinen, unlesbare mit Grund
- Projektkarte: Anforderungen, Gates und Wirkung aus dem Plan
- Umbenennung der Rechtestufe `edit` in `workspace` auch in der Oberfläche der Workflows nachgezogen
- `pr:sitzungen` zählt Commits gemergter PRs
- `docs/wertstrom/`, `docs/workflows.md`, `docs/retros/pr-feature-wertstrom-73e0668.md`

**Umgekehrte Entscheidung:** workflows/16 hielt Freitext bewusst aus dem Laufjournal heraus. Mit workflows/65 bleiben Grund und Werte einer Entscheidung dort und im Bericht. Hinterlegte Geheimnisse werden abgewiesen.

## Prüfung

- [x] Typecheck, ESLint der geänderten Dateien, `tests/lint` (1122 Tests), vor dem letzten Merge von `main`
- [x] In der App mit Ollama (gemma3) gelaufen: Wertstrom mit 29 Rechten über einen Haken gestartet, Discovery als Aufruf bis zum Ende trotz hartem Neustart der App, `autopilot.bpmn` bis in den eigenen Worktree, Vorschlagswerte korrigiert und bestätigt, Export der Kennzahlen gelesen
- [x] In der App angesehen: Startdialog des Wertstroms, Entscheidung mit Wert und Grund, Tabellenzeile in fünf Läufen, Kennzahlen, Projektkarte bei rund 300 px
- [x] Komplexität und CRAP mit gemessener Coverage: CI grün auf 5a6771970
- [x] Betroffene E2E-Tests (Linux): grün in der CI auf 5a6771970, lokal nicht gelaufen
- [x] `CI grün` auf 5a6771970, dem letzten Commit mit Code
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet

## Von Hand prüfen

- Auftrag mit Claude Code im eigenen Projekt: Im Demo-Ordner fehlt das Vertrauen, das bestätigt nur ein Mensch
- Auftrag mit dem Chat von Codex: braucht die Anmeldung in Minimap

## Offen

- Keine neue E2E-Journey für die Wahl des Anbieters und den Haken für alle Rechte; belegt durch Komponententests und den Lauf in der App (Regel aus `DEFINITION_OF_DONE.md`).
- Ein neuer Anbieter braucht weiter seinen Adapter und die Anmeldung im Register. An den Workflows ändert sich nichts.
- Das Terminal von Codex steht für Aufträge nicht zur Wahl, weil Minimap seine Sessions nicht wiederfindet; sein Chat schon.
- Ein Skill geht als Name im Auftrag mit. Ein Modell, das Skills nicht selbst lädt, kennt seinen Inhalt nicht.
- Der Dienst heißt an der Oberfläche „Datei neu anlegen“, auch wenn er eine Zeile anfügt.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-wertstrom-luecken-f878f7a -->

## Kommentare
