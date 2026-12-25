---
schema_version: 3
id: "pr-codex-whiteboards-0b0217f"
title: "Whiteboards: Bibliothek, Editor und Vorlagen"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-25T00:15:51.263Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "codex/whiteboards"
base: "main"
worktree: ".claude/worktrees/whiteboards"
created_at: "2026-12-15T11:14:48Z"
updated_at: "2026-12-25T12:03:48.002Z"
github:
  number: 79
  url: "https://github.com/MichaelKayos/Minimap/pull/79"
  node_id: "PR_kwDOWAAyNc8AAAABXDXv5Q"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "82c2cbaa8f441998e7da0c8cbf2b26eb4fe857a3"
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
  additions: 40885
  deletions: 788
  changed_files: 422
  commits: 100
  comments: 0
  closing_issues: []
  created_at: "2026-12-15T11:14:48Z"
  updated_at: "2026-12-25T12:03:47Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T12:03:48.002Z"
---

# Whiteboards: Bibliothek, Editor und Vorlagen

`pr-codex-whiteboards-0b0217f` · [#79](https://github.com/MichaelKayos/Minimap/pull/79) · Stufe: in-review

## Worum es geht

**Was:** Eine Bibliothek für Whiteboards mit Vorschau, Gruppen, Anheften und Vorlagen, dazu ein Editor mit Karten, Verbindungen und Zeichenwerkzeugen. Sie arbeitet mit denselben Dateien wie das schnelle Zeichnen über der App.

**Nutzen:** Was in einer Präsentation schnell hingezeichnet wurde, ist danach wiederzufinden und lässt sich ausarbeiten. Bisher öffnete man Whiteboards einzeln über eine Liste, ohne Vorschau und ohne Ordnung.

**Outcome:** Annahme: Skizzen werden weiterverwendet, statt nach dem Termin liegen zu bleiben. Zu erkennen daran, dass Boards über „Im Editor öffnen“ weitergehen und in Gruppen oder als Vorlage auftauchen.

![Whiteboard-Editor mit Karten, Strichen und der Leiste zur ausgewählten Karte](https://raw.githubusercontent.com/MichaelKayos/Minimap/6e4f1881c2ef592203f6e8b40b50924f80228a6c/pr-bild.png)

**Vorhaben:** neben der Roadmap

## Tickets

Alle 14 stehen in der Prüfspalte, 78 Kriterien mit Belegen.

- `.scratch/whiteboards/issues/02-ribbon.md` bis `08-seitenleiste.md` · Prüfspalte
- `.scratch/whiteboard-canvas/issues/01-bestand.md` bis `04-verknuepfungen.md` und `07-zeichenflaeche.md` · Prüfspalte
- `.scratch/whiteboard-vorlagen/issues/01-verwalten.md` und `02-verwenden.md` · Prüfspalte

## Von Hand prüfen

- Schnell zeichnen, währenddessen dieselbe Datei im Editor ändern, dann speichern: Beides bleibt erhalten.
- Whiteboard zwischen Projekt und Persönlich kopieren und verschieben, mit Bezügen auf Tickets, Dateien und Bilder.
- Striche im Editor mit der Tastatur wählen, bewegen und löschen (Werkzeug „Verschieben“).
- Bibliothek und Editor auf Englisch.
- Im Editor nur mit der Tastatur: Tab und Enter wählen eine Karte, `+` und `-` zoomen, `0` passt ein, Pfeile verschieben den Ausschnitt.
- Dateivorschau einer `.canvas` und der Workflow-Editor.

## Offen

- Das Archiv kommt mit `whiteboards/10`, Abläufe in Vorlagen mit `whiteboard-vorlagen/03` und `04`, alle weiteren Tickets des Epics in eigenen Pull Requests.
- „Aufträge“ am Board kommen mit `whiteboard-canvas/06`.
- Zeichnet man schnell ein Board mit dem Pfad eines gelöschten, übernimmt es dessen Gruppe und Anheftung.
- Jede Änderung an Gruppen oder Anheftungen liest die Bibliothek ganz neu ein.
- Persönliche Boards merken sich ihr Projekt am Ordner. In einem anderen Worktree oder nach dem Verschieben des Ordners werden Verweise beim Übertragen zu Platzhaltern.
- „Zurück“ führt aus einem offenen Board nicht in die Übersicht; dorthin geht es über „Alle Whiteboards“.
- Verbindungen lassen sich nicht mit der Tastatur wählen.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Plan mit Entscheidungen, Regeln und Grenzen: `.scratch/whiteboards/specs/gemeinsames-system.md`.
- Bibliothek, Vorlagen und Editor gehören zur abschaltbaren Kern-Erweiterung `canvas`, das schnelle Zeichnen bleibt im Kern.
- Ein Format und ein Dateimodul für beide: `src/shared/whiteboard/`, `src/main/whiteboards/`.
- Neuer Vertrag `whiteboardLibrary` in der Erweiterung; `whiteboards.save` nimmt die Grundlage mit und führt fremde Änderungen zusammen.
- Neue Boards liegen am Speicherort aus `ENVIRONMENT.md`; unter `.minimap/whiteboards/` stehen nur Index und Vorlagen. Verschoben wird nichts.
- Kopien, Übertragungen und Vorlagen nehmen die Bindung an eine Seite nie mit.
- Der Beitrag `boardEditor` einer Erweiterung öffnet Boards aus dem schnellen Zeichnen, ohne dass der Kern die Erweiterung importiert.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] Unit-Tests zu Whiteboards und Canvas, Typprüfung, `npm run check:push` und Build lokal, nach dem Merge von `main`
- [x] E2E: lokal nur die drei Whiteboard- und Canvas-Specs (5 von 5); `--affected` nennt die ganze Stufe, die läuft in der CI
- [x] `npm run quality:change`
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-codex-whiteboards-0b0217f -->

## Übergaben
