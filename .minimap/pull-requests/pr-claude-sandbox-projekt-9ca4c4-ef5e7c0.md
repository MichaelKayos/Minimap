---
schema_version: 3
id: "pr-claude-sandbox-projekt-9ca4c4-ef5e7c0"
title: "Sandbox-Projekt: Wegwerf-Projekt anlegen, löschen und behalten"
stage: "in-development"
claim:
  status: "claimed"
  since: "2026-12-22T13:51:45.529Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/sandbox-projekt-9ca4c4"
base: "main"
worktree: ".claude/worktrees/sandbox-projekt-9ca4c4"
created_at: "2026-12-20T07:57:16Z"
updated_at: "2026-12-23T09:18:37.604Z"
github:
  number: 278
  url: "https://github.com/MichaelKayos/Minimap/pull/278"
  node_id: "PR_kwDOWAAyNc8AAAABYalkTQ"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "f7d45758809f4defe3a8ab7d8392f937304afefd"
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
    passing: 23
    failing: 0
    pending: 0
    skipped: 31
    failing_names: []
  additions: 15736
  deletions: 563
  changed_files: 246
  commits: 100
  comments: 0
  closing_issues: []
  created_at: "2026-12-20T07:57:16Z"
  updated_at: "2026-12-23T09:18:33Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-23T09:18:37.604Z"
---

# Sandbox-Projekt: Wegwerf-Projekt anlegen, löschen und behalten

`pr-claude-sandbox-projekt-9ca4c4-ef5e7c0` · [#278](https://github.com/MichaelKayos/Minimap/pull/278) · Stufe: in-development

## Worum es geht

Ein Klick auf „Sandbox-Projekt“ (Startseite oder Ordnerumschalter) legt ein eingerichtetes Wegwerf-Projekt mit Git an und öffnet es. Beim Beenden löscht Minimap es wieder; mit Änderungen oder laufender Arbeit fragt es vorher: „Löschen“ oder „Behalten …“. So lässt sich etwas ausprobieren, ohne ein echtes Projekt anzufassen.

## Tickets

Alle unter `.scratch/sandbox-projekt/issues/`; 01 (Clickdummy) ist geschlossen.

- `02-sandbox-projekt-anlegen.md`: Nachprüfen
- `03-sandbox-anzeigen.md`: Nachprüfen
- `04-baustein-loeschen.md`: Nachprüfen
- `05-behalten.md`: Nachprüfen, Abweichung bei Kriterium 3 angenommen
- `06-aufraeumen-nach-absturz.md`: Nachprüfen
- `08-jederzeit-loeschen.md`: Nachprüfen, Abweichung bei Kriterium 2 angenommen
- `09-rueckfrage-beim-beenden.md`: Nachprüfen
- `07` (Beispielprojekt): offen, `needs-info`, nicht Teil dieses Inkrements

## Änderungen

- `src/main/sandbox/`: Anlegen, Erkennen, Änderungen zählen, Löschen, Behalten, Aufräumen nach einem Absturz, Beenden; zusammengebaut in `src/main/app/sandbox-*.ts`
- `src/main/adapters/app-data/folder-*.ts`: Minimaps eigene Daten zu einem Ordner löschen oder mitnehmen
- Vertrag `src/shared/contract/sandbox.ts`, Kataloge `sandbox` (de, en)
- Oberfläche: Karten der Startseite, Ordnerumschalter, Statusleiste, Rückfrage beim Beenden
- [ADR 0048](docs/adr/0048-sandbox-projekte-im-eigenen-ordner.md) (bisher 0045, beim Abgleich mit `main` neu nummeriert): eigener Sandbox-Ordner, gelöscht wird nur mit Markierung, ohne Verknüpfungen zu folgen, nie bei fremdem Schreiber; Daten der Anbieter bleiben unberührt (ADR 0028)
- `docs/sandbox-loeschen.md`, `docs/sandbox-behalten.md`: Ablauf und Grenzen
- Nach einer Durchsicht des Aufbaus:
  - Behoben: Daten der Erweiterungen zu einer Sandbox zählten nicht als Änderung und gingen bei „Behalten …“ verloren. Jetzt zählen sie und ziehen mit.
  - Eine Zeile je App-Datei sagt, wo ein Ordner steht und was mit seinen Einträgen geschieht (`folder-rules.ts`), statt zwei Tabellen
  - Ein Weg zum Löschen (`sandbox.remove`) für offene und verwaiste; `remove` und `removeUnchanged` statt eines Schalters
  - Wer gleichzeitig nach laufenden Sessions fragt, teilt sich eine Abfrage der Anbieter
  - `absolutePathSchema` ersetzt dreizehn gleiche Schemas, auch außerhalb der Sandbox
- Neuer Skill `final-check` (`.claude/skills/final-check/`): prüft vor dem Merge den Aufbau einer Änderung und setzt gewählte Befunde um
- Einstiegsbudget 874600 → 888300 Bytes

## Prüfung

- [x] Typen, Lint, Format und betroffene Unit-Tests
- [x] `npm run quality:change`: kein Befund
- [x] E2E der Sandbox-Projekte und des Beendens auf `914a74f72`: 5 von 5 bestanden
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet

In der laufenden Dev-App unter Windows gesehen: Anlegen, Löschen aus Umschalter und Karte, Absturz mit „Verwaist“, Rückfrage beim Beenden.

## Von Hand prüfen

- „Behalten …“ mit dem Ordnerdialog des Systems, auch auf ein zweites Laufwerk
- Löschen und Behalten, während Explorer oder ein Editor den Ordner offen hat
- Löschen mit echter laufender Session und mit direktem Terminal
- `claude` im eigenen Terminal, dann beenden: Die Sandbox bleibt und heißt danach „Nicht gelöscht“
- Von Windows abmelden mit geänderter Sandbox: beim nächsten Start „Verwaist“
- Beenden aus dem Tray ohne Fenster; „Abbrechen“ bei langem Verschieben
- macOS und Linux

## Offen

- **05, Kriterium 3 (Abweichung angenommen):** „Behalten …“ nimmt ungespeicherten Text und Entwürfe mit. Das Ticket sagt „nicht mitgenommen“; der Text ginge sonst verloren.
- **08, Kriterium 2 (Abweichung angenommen):** Hält ein Programm den Ordner, schließt das Fenster und geht mit dem Grund wieder auf, statt offen zu bleiben.
- Verwaiste aus einem früheren Lauf stehen nicht in der Rückfrage beim Beenden.
- Codex und Ollama, außerhalb von Minimap gestartet, erkennt das Löschen nicht; Editoren und Dev-Server nur unter Windows, wenn sie den Ordner halten.
- Nach „Behalten …“ laufen geplante Aufträge der Sandbox nicht mehr.
- Absolute Verknüpfungen (etwa von pnpm) zeigen nach „Behalten …“ ins Leere.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Kommentare
