---
schema_version: 3
id: "pr-feature-outside-file-sync-235319d"
title: "Import & Sync 1.0 – Externe Dateien und Ordner ins Projekt kopieren"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-22T03:13:43.666Z"
  pending_assignees:
    - "Luis85"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/outside-file-sync"
base: "main"
worktree: ".claude/worktrees/outside-file-sync"
created_at: "2026-12-22T03:13:43.666Z"
updated_at: "2026-12-22T03:21:55.244Z"
github:
  number: 304
  url: "https://github.com/MichaelKayos/Minimap/pull/304"
  node_id: "PR_kwDOWAAyNc8AAAABY5-uSQ"
  state: "open"
  draft: false
  author: "Luis85"
  assignees: []
  labels:
    - "claimed"
    - "owner:Luis85"
    - "stage:in-review"
  milestone: null
  head_sha: "cc57c689b18c10f9f86f821c7caa0aee19c4edf3"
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
    skipped: 24
    failing_names: []
  additions: 4712
  deletions: 22
  changed_files: 100
  commits: 68
  comments: 0
  closing_issues: []
  created_at: "2026-12-22T03:14:21Z"
  updated_at: "2026-12-22T03:19:38Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-22T03:21:55.244Z"
---

# Import & Sync 1.0 – Externe Dateien und Ordner ins Projekt kopieren

`pr-feature-outside-file-sync-235319d` · [#304](https://github.com/MichaelKayos/Minimap/pull/304) · Stufe: in-review

## Worum es geht

Import & Sync kopiert externe Dateien und Ordner in einen gewählten Projektpfad. Die Vorschau zeigt Konflikte und sensible Dateien vor dem Schreiben. Der Verlauf erlaubt Fortsetzen und Rücknahme und schützt lokale Änderungen.

## Tickets

- `.scratch/outside-file-sync/issues/01-zugriff.md` · Nachprüfen
- `.scratch/outside-file-sync/issues/02-speicher.md` · Nachprüfen
- `.scratch/outside-file-sync/issues/03-auswahl.md` · Nachprüfen
- `.scratch/outside-file-sync/issues/04-inventar.md` · Nachprüfen
- `.scratch/outside-file-sync/issues/05-vorschau.md` · Nachprüfen
- `.scratch/outside-file-sync/issues/06-konflikte.md` · Nachprüfen
- `.scratch/outside-file-sync/issues/07-sicherung.md` · Nachprüfen
- `.scratch/outside-file-sync/issues/08-kopieren.md` · Nachprüfen
- `.scratch/outside-file-sync/issues/09-verlauf.md` · Nachprüfen
- `.scratch/outside-file-sync/issues/10-wiederherstellen.md` · Nachprüfen
- `.scratch/outside-file-sync/issues/11-profile.md` · Nachprüfen
- `.scratch/outside-file-sync/issues/12-importreise.md` · Nachprüfen



## Änderungen

```text
Explorer oder Import & Sync
  → Auswahl freigeben → Ziel und Filter prüfen → Konflikte lösen
  → sichern und kopieren → Verlauf → fortsetzen oder rückgängig machen
```

- `src/main/outside-file-sync/` bindet die Freigabe an Fenster und Projekt. Der SQLite-Verlauf und die Sicherungen bleiben im lokalen Profil.
- `src/renderer/src/components/outside-import/` enthält Vorschau, Profile und Verlauf. Plan unter `.scratch/outside-file-sync/specs/import.md`.

## Prüfung

- Vor Integration von main bestanden unter Windows 15.708 Tests, 44 plattformbedingte Auslassungen und alle 163 Electron-Fälle mit Testdaten. Die fünf Fälle für Import, Löschen und Navigation bestanden auch im abschließenden Build.
- Auf Basis von `3b7d25b25` bestanden 120 gezielte Tests, die Electron-Journeys für Import und Navigation sowie `npm run quality:change -- --base origin/main`. Die CI prüft die vollständige Linux-Suite am PR.

## Von Hand prüfen

Externe Dateilisten aus dem Dateimanager und native Dialoge unter macOS und Linux prüfen.

## Offen

Die Quelle bleibt unverändert. Ein Rollback der App lässt bereits kopierte Projektdateien bestehen. Die Rücknahme überschreibt keine nachträglichen Bearbeitungen. Ein harter Abbruch kann temporäre Dateien hinterlassen. Manueller Abgleich und automatische Synchronisierung folgen separat.

<!-- minimap-pr: pr-feature-outside-file-sync-235319d -->

## Kommentare
