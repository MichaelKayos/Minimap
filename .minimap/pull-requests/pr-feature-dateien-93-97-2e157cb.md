---
schema_version: 3
id: "pr-feature-dateien-93-97-2e157cb"
title: "Dateien lesen, beobachten und durchsuchen (dateien/93 und 97)"
stage: "in-review"
claim:
  status: "claimed"
  since: "2027-01-02T00:28:47.216Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/dateien-93-97"
base: "feature/session-dienst"
worktree: ".claude/worktrees/feature-dateien-93-97"
created_at: "2027-01-02T00:28:47.216Z"
updated_at: "2027-01-02T04:33:28.315Z"
github:
  number: 55
  url: "https://github.com/Luis85/Minimap-Fork/pull/55"
  node_id: "PR_kwDOWhOD9c8AAAABcNGDtw"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "stage:in-review"
    - "claimed"
  milestone: null
  head_sha: "6d2754e9a9e878a45bfc8b95d0e185f25babd9e3"
  head_repository: "Luis85/Minimap-Fork"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "clean"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 21
    failing: 0
    pending: 0
    skipped: 5
    failing_names: []
  additions: 2377
  deletions: 462
  changed_files: 87
  commits: 22
  comments: 0
  closing_issues: []
  created_at: "2027-01-02T00:31:04Z"
  updated_at: "2027-01-02T04:33:26Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-02T04:33:28.315Z"
---

# Dateien lesen, beobachten und durchsuchen (dateien/93 und 97)

`pr-feature-dateien-93-97-2e157cb` · [#55](https://github.com/Luis85/Minimap-Fork/pull/55) · Stufe: in-review

## Worum es geht

**Was:** Leseoperationen und Ströme für Dateien über das gemeinsame Tor anbinden.

**Nutzen:** Fenster, CLI und Agenten nutzen dieselben Dienste und Zugriffsregeln.

**Outcome:** Dateien lassen sich auch ohne Fenster lesen, beobachten und durchsuchen. Nur das Anzeigen im Feld braucht ein Fenster.

**Vorhaben:** Minimap rund machen

## Tickets

- [dateien/93](https://github.com/Luis85/Minimap-Fork/blob/6d2754e9a9e878a45bfc8b95d0e185f25babd9e3/.scratch/dateien/issues/93-dateien-lesen-dokumente-bilder-pruefnotizen-und-links.md)
- [dateien/97](https://github.com/Luis85/Minimap-Fork/blob/6d2754e9a9e878a45bfc8b95d0e185f25babd9e3/.scratch/dateien/issues/97-dateien-beobachten-und-suchen-ordner-dateiinhalt-suche-und-v.md)

## Von Hand prüfen

Zwei Projekte öffnen. Dateien und Text suchen, einen Ordner aufklappen und eine Datei in der Vorschau ändern. Änderungen im Stream kontrollieren.

## Änderungen

- 17 Operationen in der Agenten-API 1.28 führen Fenster, CLI und Agenten über dasselbe Tor. Die Umgebung liefert Wächter, Index und Suche.
- Mit `see` liefert `files.read` den Stand und `files.watch` die Änderungen. `files.watch-folder` beobachtet je Strom einen Ordner. Das Abmelden beendet nur den eigenen Lauf.
- `files.show-preview` braucht `view` und ein Fenster. Nur der Besitzer belegt ein Feld neu oder erlaubt einmalig eine externe Bildquelle.
- Die Dateisicht schützt Minimaps Datenordner, Zugangsdaten und `.git`. Die Tests prüfen auch einen Verweis, der erst während des Abonnements entsteht.
- [Einordnung der Operationen](https://github.com/Luis85/Minimap-Fork/blob/6d2754e9a9e878a45bfc8b95d0e185f25babd9e3/.scratch/architecture/research/einordnung/a-dateien.md) und [CLI-Beispiele](https://github.com/Luis85/Minimap-Fork/blob/6d2754e9a9e878a45bfc8b95d0e185f25babd9e3/docs/howto/neue-operation-der-agenten-api.md#ohne-fenster)

## Prüfung

- [x] Gezielte Tests zu Zugriffsrechten, Fenster, CLI und Streams
- [x] `npm run quality:change`
- [x] `npm run check:push`
- [x] Alle fünf Unit-Testgruppen, Typprüfung und Coverage in der CI
- [x] Linux-E2E und Plattformprüfungen für Windows und macOS in der CI
- [x] [CI grün](https://github.com/Luis85/Minimap-Fork/actions/runs/53246114154)

Der [Lauf auf 26397041bd](https://github.com/Luis85/Minimap-Fork/actions/runs/53228812135) meldete drei Fehler in Katalog und Architektur sowie einen Zeitfehler bei 20 Kacheln. Die Dateischemas liegen jetzt in der Domäne, der Besitzervergleich nutzt `isOwner` und der Katalogtest erwartet die neuen Operationen. Die Architekturtests bestanden lokal mit mehr Zeit. Das Typenpaket bleibt unverändert.

Nach dem Abgleich mit #30 gilt Version 1.28. `files.watch-folder` verwendet `--path`, damit `--folder` weiterhin die Umgebung wählt. Die aktualisierte Entwurfsprüfung kommt aus #30. Zwei zusätzliche Session-Tests prüfen die Reservierung bis zum Prozessende und bei Zeitablauf. Die 280 gezielten Tests für Dateiregeln und Vorschau bestanden.

## Offen

Ziel ist #30. Beim lokalen `check:fast` auf dem Zwischenstand scheiterten eine Typprüfung und 31 Tests. Der parallele lokale E2E-Lauf meldete 26 von 335 Fällen, bei der Wiederholung auf dem neu gebauten Stand noch fünf von 59. Die vollständige CI für 6d2754e9a9 bestand einschließlich der betroffenen Gruppen. Die Schreiboperationen bleiben beim separaten Ticket dateien/94.

<!-- minimap-pr: pr-feature-dateien-93-97-2e157cb -->

## Kommentare
