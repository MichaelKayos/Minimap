---
schema_version: 3
id: "pr-claude-releases-22f8fff"
title: "Releases: planen, einplanen und veröffentlichen im Feature Backlog"
stage: "in-review"
claim:
  status: "claimed"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/releases"
base: "main"
worktree: null
created_at: "2026-12-20T12:25:54Z"
updated_at: "2026-12-25T15:46:16.757Z"
github:
  number: 284
  url: "https://github.com/MichaelKayos/Minimap/pull/284"
  node_id: "PR_kwDOWAAyNc8AAAABYcuNmQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "stage:in-development"
  milestone: null
  head_sha: "77966729a3dd971e49e868418c6a9ab6a3fcb28d"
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
    passing: 10
    failing: 0
    pending: 0
    skipped: 20
    failing_names: []
  additions: 19081
  deletions: 191
  changed_files: 263
  commits: 98
  comments: 0
  closing_issues: []
  created_at: "2026-12-20T12:25:54Z"
  updated_at: "2026-12-25T15:46:15Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T15:46:16.757Z"
---

# Releases: planen, einplanen und veröffentlichen im Feature Backlog

`pr-claude-releases-22f8fff` · [#284](https://github.com/MichaelKayos/Minimap/pull/284) · Stufe: in-review

## Worum es geht

**Was:** Im Feature Backlog gibt es die Ansicht „Releases“. Dort plant man Releases wie auf einem Whiteboard: links das Backlog, rechts eine Bahn je offenem Release, und Epics, Features oder einzelne Tickets zieht man hinein. Jedes Release hat eine eigene Seite mit Umfang, Freigabekriterien, Release Notes und, nach dem Veröffentlichen, den dazu gemeldeten Fehlern.

**Nutzen:** Bisher stand nirgends, was in welche Version soll und wie weit sie ist. Jetzt sieht man je Release, Epic und Feature jederzeit den Fortschritt als Wort, erkennt Risiken (Datum überschritten, blockierte Tickets, ein Ticket in zwei Releases) und hält beim Veröffentlichen fest, was wirklich ausgeliefert wurde.

**Outcome:** Annahme: Wer ein Release vorbereitet, braucht dafür keine Liste außerhalb von Minimap mehr. Wir erkennen es daran, dass das erste Release 0.1.0 in Minimap geplant und veröffentlicht wird; seine Datei liegt mit Umfang und Freigabekriterien bei.

![Feature Backlog, Ansicht Releases: links das Backlog, rechts eine Bahn je offenem Release mit Fortschritt; ein Feature ist ungespeichert in 0.4.0 eingeplant](https://raw.githubusercontent.com/MichaelKayos/Minimap/5773caeb7a7f5de05a03c69c35b4956d66ab7778/07-einplanen-auf-der-planungsflaeche-3.png)

**Vorhaben:** Erster öffentlicher Release

## Tickets

- `.scratch/releases/issues/01-clickdummy-releases-ansicht.md` · Nachprüfen
- `.scratch/releases/issues/02-modell-und-lesen-der-release-dateien.md` · Nachprüfen
- `.scratch/releases/issues/03-hauptprozess-liest-beobachtet-und-schreibt-releases.md` · Nachprüfen
- `.scratch/releases/issues/04-releases-ansicht-im-feature-backlog.md` · Nachprüfen
- `.scratch/releases/issues/05-veroeffentlichen-mit-shipped.md` · Nachprüfen
- `.scratch/releases/issues/06-erstes-release-0-1-0.md` · Nachprüfen
- `.scratch/releases/issues/07-einplanen-auf-der-planungsflaeche.md` · Nachprüfen
- `.scratch/releases/issues/08-seite-eines-releases-bearbeiten.md` · Nachprüfen
- `.scratch/releases/issues/09-neues-ticket-im-release.md` · Nachprüfen
- `.scratch/releases/issues/10-freigabe-mit-kriterien.md` · Nachprüfen
- `.scratch/releases/issues/11-release-notes.md` · Nachprüfen
- `.scratch/releases/issues/12-nachbeobachtung.md` · Nachprüfen
- `.scratch/releases/issues/13-pipeline.md` · offen, nicht in diesem PR: wartet auf `release-workflow/04` (D28)

## Von Hand prüfen

- Auf einem Touch-Gerät eine Karte über das Menü „⋯“ einplanen. Nachgestellt geht es; Ziehen mit dem Finger ließ sich nicht nachstellen.
- Ein Release anlegen, ein Feature hineinziehen, „Speichern …“: Der Diff zeigt genau die Dateien, die geschrieben werden.
- Eine Release-Datei von Hand ungültig machen: Die Ansicht nennt Datei und Grund, ungespeicherte Züge bleiben erhalten.
- „Veröffentlichen …“ mit offenen Tickets und offenen Freigabekriterien: Der Dialog nennt beides, verschobene Tickets stehen danach im Ziel.
- Fenster auf etwa 1030 px mit offener Seitenleiste: Die Bahnen stehen untereinander, nichts rollt seitwärts.

## Offen

- Der Reiter „Pipeline“ (Ticket 13) fehlt, bis die Paket-Pipeline einen Release-Entwurf kennt (D28).
- „Veröffentlichen …“ nennt Einträge, die es nicht mehr gibt („nicht gefunden“), nicht eigens; als Ziel für offene Tickets ist das erste andere offene Release vorgewählt.
- Die Reiter „Freigabe“ und „Meldungen“ eines veröffentlichten Releases zeigen weiter den heutigen Stand ihrer Tickets; fest ist nur der Fortschritt (D30).
- Abweichungen vom Clickdummy stehen je Ticket unter `## Comments` (unter anderem: „Meldungen“ als Reiter, Zahl der offenen am Reiter „Freigabe“, keine Zeile „Entwurf · aus n Tickets“).
- Der dauerhafte Test `tests/unit/shared/releases/plan-files.test.ts` wird rot, wenn ein in `0.1.0.md` eingeplantes Ticket umbenannt oder gelöscht wird; das ist gewollt.
- `npm run check:fast -- <ref>` startet keine Tests, wenn die Kurzform des Commits nur aus Ziffern besteht; aufgefallen, hier nicht behoben.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Plan `.scratch/releases/spec.md` (D1 bis D32, Festlegungen 1 bis 16) und ADR 0042: Releases sind Markdown-Dateien unter `.scratch/releases/plan/<version>.md`.
- `src/shared/releases/`: Modell, Lesen mit Valibot, Umfang auflösen, Fortschritt (gezählt oder nach dem Veröffentlichen fest), Änderungen als ein Typ mit `writable(file)`, Kriterien, Release Notes, Meldungen.
- Hauptprozess `src/main/releases/` mit Vertrag `src/shared/contract/releases.ts`: liest und beobachtet den Ordner, schreibt nur nach Prüfung des gelesenen Stands, nimmt nach einem Abbruch Geschriebenes zurück.
- Oberfläche `src/renderer/src/components/workflow/releases/`: Planungsfläche mit Bahnen, Liste „Abgeschlossen“, Seite eines Releases mit Reitern; jeder Schreibweg zeigt vorher den Diff (`ReleaseStepsDialog`, `ReleaseDiffDialog`).
- Lose Tickets liegen im Feature „Ohne Feature“ (D26), dem Ordner, den auch der Import anlegt.
- Kein Release-Modul liegt im Einstieg; `eagerBytes` 365222 von erlaubten 412500.
- Journey `tests/e2e/jobs/07-backlog-steuern/release-anlegen.e2e.mjs` (12 Schritte); erstes Release `.scratch/releases/plan/0.1.0.md`.
- Glossar: Release, Meldung, Freigabekriterium, Planungsfläche.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

Der letzte Code-Commit ist `77966729a`; danach kamen nur Tickets, Plan und der PR-Stand.

- [x] `npm run check:fast` · 25078 bestanden, 90 übersprungen (auf `77966729a`)
- [x] `node tests/e2e/run.mjs --affected` · lokal die Journey `release-anlegen` 1 von 1; die betroffenen E2E liefen in der CI des Entwurfs grün (`77966729a`)
- [x] `npm run quality:change` · kein neuer Befund (auf `77966729a`)
- [ ] `CI grün` auf dem letzten Commit
- [x] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet · Ticket 13 ist nicht Teil dieses PRs

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Übergaben

## Kommentare

- 2026-12-24 · Luis85 · Fortgesetzt: design, Use Cases, User-Flow und Clickdummy der Release-Planung (D14 bis D21)
- 2026-12-24 · Luis85 · Schneller Lauf nach dem Merge von `origin/main` (`npm run check:fast -- d18146085`): Typen und oxlint bestanden; Vitest 1 fehlgeschlagen, 714 bestanden, 6 übersprungen. Fehlgeschlagen: `tests/unit/main/adapters/claude-data/sdk-listing.test.ts › Agent SDK gegen das Fixture-Home › listet die Sessions wie in expected/sessions.json` mit `HookTimeoutError: Hook timed out in 10000ms` (Rechner unter Last, der Zweig ändert dort nichts). Zweiter Lauf über die Entwürfe des Clickdummys: bestanden.
- 2026-12-24 · Luis85 · Schneller Lauf über den Clickdummy (Runde 1): Typen und oxlint bestanden; Vitest 1 fehlgeschlagen, 574 bestanden, 2 übersprungen. Fehlgeschlagen: `tests/unit/main/workflows/monitor/wertstrom.test.ts › geht nach einem Neustart der App von selbst weiter, sobald die Phase beantwortet ist` mit `TestTimeoutError: Test timed out in 30000ms` (parallel liefen Bau und Bildschirmfotos); allein wiederholt: 4 von 4 bestanden.
- 2026-12-24 · Luis85 · Runde 1 des Clickdummys abgenommen: D15 bestätigt, D22 (lose Tickets in einem eigenen Ordner), D23 (Freigabekriterien als Liste mit Ticket-Bezug), D24 und D25 mit abgenommen. Schneller Lauf danach: Typen und oxlint bestanden; Vitest 3 fehlgeschlagen, 572 bestanden, 2 übersprungen, alle drei in `tests/unit/main/ipc/plugins/design-studio/studio-design-systems-delete.test.ts` mit `TestTimeoutError: Test timed out in 5000ms` (Rechner unter Last); allein wiederholt: 12 von 12 bestanden.
- 2026-12-24 · Luis85 · Verfeinert: D26 (Sammel-Feature für lose Tickets), D27 (Meldungen als `follow_ups`), D28 (Pipeline wartet auf `release-workflow/04`); Dateiformat um `criteria`, `follow_ups` und Release Notes ergänzt; Tickets 02 bis 06 angepasst, 07 bis 13 neu. Bau aller baubaren Tickets freigegeben („Alles Baubare“), 13 wartet.
- 2026-12-24 · Luis85 · Bau gestartet (`implement-feature` auf diesem PR): Wellen 02 → 03, 06 → 04 → 07 → 08 → 05 → 09 → 10 → 11 → 12, Schreiber nacheinander (Rechner unter Last, 28 GB frei, 22 Kerne); 13 geparkt (wartet auf `release-workflow/04`). Neu genutzte Fähigkeiten: keine.
