---
schema_version: 3
id: "pr-codex-profil-persistenz-0f72640"
title: "Profilspeicher hinter fachlichen Ports isolieren"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-21T12:53:10.631Z"
  pending_assignees:
    - "Luis85"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "codex/profil-persistenz"
base: "main"
worktree: null
created_at: "2026-12-21T12:53:10.631Z"
updated_at: "2026-12-21T13:47:18.202Z"
github:
  number: 300
  url: "https://github.com/MichaelKayos/Minimap/pull/300"
  node_id: "PR_kwDOWAAyNc8AAAABYskZYg"
  state: "open"
  draft: false
  author: "Luis85"
  assignees: []
  labels:
    - "claimed"
    - "owner:Luis85"
    - "stage:in-review"
  milestone: null
  head_sha: "fb8905a6d8b25b814e74287d1e8fa4f79b132b69"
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
    pending: 1
    skipped: 14
    failing_names:
      - "E2E (Linux) / Electron (3/3)"
      - "CI grün"
  additions: 5963
  deletions: 3056
  changed_files: 467
  commits: 4
  comments: 0
  closing_issues: []
  created_at: "2026-12-21T12:57:15Z"
  updated_at: "2026-12-21T13:47:15Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T13:47:18.202Z"
---

# Profilspeicher hinter fachlichen Ports isolieren

`pr-codex-profil-persistenz-0f72640` · [#300](https://github.com/MichaelKayos/Minimap/pull/300) · Stufe: in-review

## Worum es geht

Die Fachmodule für Einstellungen, Sitzungen, Fenster und weitere Profildaten erhalten eigene Speicherports. Dateinamen, Formate und Versionsprüfungen liegen im JSON-Adapter. Der produktive Verlauf bleibt in JSON. SQLite dient für native Sessions weiter ausschließlich der isolierten Migrationsprobe.

## Tickets

- `.scratch/architecture/issues/145-schutz.md` – Nachprüfen
- `.scratch/architecture/issues/146-grenze.md` – Nachprüfen
- `.scratch/architecture/issues/147-einstellungen.md` – Nachprüfen
- `.scratch/architecture/issues/148-verlauf.md` – Nachprüfen
- `.scratch/architecture/issues/149-fenster.md` – Nachprüfen
- `.scratch/architecture/issues/150-sitzungsvorgaben.md` – Nachprüfen
- `.scratch/architecture/issues/151-anbieter.md` – Nachprüfen
- `.scratch/architecture/issues/152-herkunft.md` – Nachprüfen
- `.scratch/architecture/issues/153-nativ.md` – Nachprüfen
- `.scratch/architecture/issues/154-migration.md` – Nachprüfen
- `.scratch/architecture/issues/155-register.md` – Nachprüfen
- `.scratch/architecture/issues/156-worktrees.md` – Nachprüfen
- `.scratch/architecture/issues/157-board.md` – Nachprüfen
- `.scratch/architecture/issues/158-ablaeufe.md` – Nachprüfen
- `.scratch/architecture/issues/159-autopilot.md` – Nachprüfen
- `.scratch/architecture/issues/160-editor.md` – Nachprüfen
- `.scratch/architecture/issues/161-inbox.md` – Nachprüfen
- `.scratch/architecture/issues/162-inbox-rechte.md` – Nachprüfen
- `.scratch/architecture/issues/163-studio.md` – Nachprüfen
- `.scratch/architecture/issues/164-forschung.md` – Nachprüfen
- `.scratch/architecture/issues/165-abschluss.md` – Nachprüfen
- `.scratch/architecture/issues/166-review.md` – unabhängige Prüfung offen

## Änderungen

```text
AppParts.profile
├── Profile → fachliche Ports → JSON-Adapter
└── SessionMigration → isolierter Prüfbestand → SQLite oder Speicherersatz
```

- [Plan](.scratch/architecture/specs/persistenz.md) und [Inventar](.scratch/architecture/specs/persistenz-inventar.md) ordnen alle 55 festen und neun dynamischen Bestände den Adaptern zu.
- Eigene Ports für Review, Kosten und Erweiterungen. Die rechte Seitenleiste gehört zum Fensterprofil. Die gemeinsam genutzten Dateien des fensterlosen Autopiloten bleiben gesperrt, während eine Änderung läuft.
- [Rezept](docs/howto/profilspeicher.md) und Grenztest sichern den Austausch einzelner Adapter.

## Prüfung

Auf dem integrierten Stand bestanden lokal 140 gezielte Tests, darunter die Profilprüfung mit Datei- und Speicherersatz. Vorher steuerten Aufrufer selbst das Lesen und Ändern der Profildateien. Jetzt prüfen gemeinsame Tests unter anderem Konflikte, verweigerte Änderungen, den letzten Schreibvorgang beim Beenden und dieselben Verläufe in JSON und im Prüfregister.

- [ ] `npm run check:fast`
- [ ] `node tests/e2e/run.mjs --affected`
- [x] `npm run quality:change` (2ba175369)
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet

## Von Hand prüfen

Zwei Fenster öffnen, getrennte Einstellungen ändern, schließen und erneut öffnen. Die Auswahl und Anordnung müssen erhalten bleiben. Eine neue Sitzung allein darf keine Migration auslösen.

## Offen

Der Umbau ist durch Rücknahme des Codes reversibel. Betroffen ist die profilweite Speicherung. Auf dem ursprünglichen Arbeitsstand bestanden lokal 15.663 Tests. Fünf E2E-Fälle lasen leere Zwischenablagen. Das Aufräumen erreichte teils die Zeitgrenze. Beide Beobachtungen stehen in testing/104 und testing/105. Die unabhängige Abnahme bleibt bei architecture/166.

## Kommentare

21.12.2026 · fb8905a6d bestand alle drei Linux-Unit-Testgruppen, die Windows-Testgruppen, ESLint, Build und PTY sowie die Coverage-Prüfung. Ein paralleler Leser traf in einer E2E-Testdatei auf unvollständiges JSON. Die isolierte Wiederholung bestand. Die Testattrappe veröffentlicht jetzt nur vollständige Stände über den atomaren Dateiersatz.
