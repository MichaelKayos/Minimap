---
schema_version: 3
id: "pr-feature-inkrement-planen-9d7df4e"
title: "Inkremente im Backlog planen und den Autopiloten nach PR-Rang steuern"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-21T15:33:58.333Z"
  pending_assignees:
    - "Luis85"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/inkrement-planen"
base: "main"
worktree: ".claude/worktrees/feature-inkrement-planen"
created_at: "2026-12-21T15:33:58.333Z"
updated_at: "2026-12-21T16:53:30.128Z"
github:
  number: 303
  url: "https://github.com/MichaelKayos/Minimap/pull/303"
  node_id: "PR_kwDOWAAyNc8AAAABYvVJOA"
  state: "open"
  draft: false
  author: "Luis85"
  assignees: []
  labels:
    - "claimed"
    - "owner:Luis85"
    - "stage:in-review"
  milestone: null
  head_sha: "49da3a7d12a551e21d539b172b546ca1a52b7f6d"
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
    passing: 13
    failing: 0
    pending: 2
    skipped: 16
    failing_names: []
  additions: 3606
  deletions: 573
  changed_files: 113
  commits: 58
  comments: 0
  closing_issues: []
  created_at: "2026-12-21T15:34:19Z"
  updated_at: "2026-12-21T16:53:29Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T16:53:30.128Z"
---

# Inkremente im Backlog planen und den Autopiloten nach PR-Rang steuern

`pr-feature-inkrement-planen-9d7df4e` · [#303](https://github.com/MichaelKayos/Minimap/pull/303) · Stufe: in-review

## Worum es geht

Ein Arbeitspaket im Feature Backlog erhält einen Arbeitsstand mit Worktree, Branch und unveröffentlichtem Draft. Der Autopilot arbeitet freigegebene Tickets nach der lokalen PR-Reihenfolge ab. Ohne aktive Auswahl beginnt neue Arbeit im persönlichen Arbeitsstand. Für GitHub nutzt die App einen gemeinsamen Client mit GitHub CLI als erstem Adapter.

## Tickets

- [`.scratch/native-pull-requests/issues/19-arbeitspaket.md`](https://github.com/MichaelKayos/Minimap/blob/feature/inkrement-planen/.scratch/native-pull-requests/issues/19-arbeitspaket.md) · Nachprüfen
- [`.scratch/native-pull-requests/issues/20-persoenlicher-stand.md`](https://github.com/MichaelKayos/Minimap/blob/feature/inkrement-planen/.scratch/native-pull-requests/issues/20-persoenlicher-stand.md) · Nachprüfen
- [`.scratch/native-pull-requests/issues/21-vormerkung.md`](https://github.com/MichaelKayos/Minimap/blob/feature/inkrement-planen/.scratch/native-pull-requests/issues/21-vormerkung.md) · Nachprüfen
- [`.scratch/native-pull-requests/issues/22-pr-warteschlange.md`](https://github.com/MichaelKayos/Minimap/blob/feature/inkrement-planen/.scratch/native-pull-requests/issues/22-pr-warteschlange.md) · Nachprüfen
- [`.scratch/native-pull-requests/issues/23-standardziel.md`](https://github.com/MichaelKayos/Minimap/blob/feature/inkrement-planen/.scratch/native-pull-requests/issues/23-standardziel.md) · Nachprüfen
- [`.scratch/native-pull-requests/issues/24-github-client.md`](https://github.com/MichaelKayos/Minimap/blob/feature/inkrement-planen/.scratch/native-pull-requests/issues/24-github-client.md) · Nachprüfen

## Änderungen

- [Entscheidungen und Prüfweg](https://github.com/MichaelKayos/Minimap/blob/feature/inkrement-planen/.scratch/native-pull-requests/specs/inkrement-planen.md) und [Paketanlage](https://github.com/MichaelKayos/Minimap/blob/feature/inkrement-planen/src/renderer/src/stores/work-packages.ts). Beim Erweitern bleibt der Draft erhalten. Neu hinzugefügte Tickets brauchen eine eigene Freigabe.
- [Lokale Auswahl](https://github.com/MichaelKayos/Minimap/blob/feature/inkrement-planen/src/main/pull-requests/state.ts) und [Startreihenfolge](https://github.com/MichaelKayos/Minimap/blob/feature/inkrement-planen/src/main/autopilot/rank-queue.ts). Bei ausgeschaltetem Autopiloten bleibt die Auswahl vorgemerkt. Bei aktiver Automatik bestimmen PR-Rang, Blocker und freie Plätze den nächsten Start. Laufende Arbeit bleibt unberührt.
- [Persönlicher Arbeitsstand](https://github.com/MichaelKayos/Minimap/blob/feature/inkrement-planen/src/main/pull-requests/personal.ts) auf `workspaces/<username>` mit unveröffentlichtem Draft. Bei der ersten Einrichtung gilt der GitHub-Login, ersatzweise der lokale Benutzername. Der [Git-Adapter](https://github.com/MichaelKayos/Minimap/blob/feature/inkrement-planen/src/main/adapters/git-cli/personal.ts) aktualisiert die freie, saubere Kopie ausschließlich per Fast-Forward gegen das lokale `main`.
- [GitHubClient](https://github.com/MichaelKayos/Minimap/blob/feature/inkrement-planen/src/main/ports/github-client.ts) und [CLI-Adapter](https://github.com/MichaelKayos/Minimap/blob/feature/inkrement-planen/src/main/adapters/github-cli). Der Hauptprozess teilt eine Instanz für Anmeldung, PR-Abfrage, Veröffentlichung, Zusammenarbeit und Merge. Der Testhost verwendet simulierte GitHub-Antworten.

## Prüfung

- [x] `npm run check:fast` auf dem Implementierungsstand `c319e8376`. Typen und oxlint bestanden. Nach dem Commit wählte Vitest lokal keine weiteren Tests aus.
- [x] `npm run quality:change -- --base 0eba83b35` ohne neue Befunde auf `c319e8376`.
- [x] [CI für den Implementierungsstand](https://github.com/MichaelKayos/Minimap/actions/runs/50844927730) mit Unit-Tests, Coverage, fallow, Build und den betroffenen Linux-Electron-Tests.
- [x] Windows-Electron mit beiden Journeys zur Paketanlage und zum PR-Rang. Live-Prüfung in einem separaten Git-Projekt ergab einen persönlichen Worktree, genau einen unveröffentlichten Draft und ein sauberes `main`.
- [x] [CI für den abschließenden Ticket-Commit](https://github.com/MichaelKayos/Minimap/actions/runs/50846968028).
- [x] Nach dem Abgleich mit `main` auf `49da3a7d1` bestanden `npm run check:fast`, `npm run quality:change -- --base origin/main` und die [CI einschließlich der betroffenen Linux-Electron-Tests](https://github.com/MichaelKayos/Minimap/actions/runs/50849276119). Die sechs Tickets stehen auf `verify`.

Der erste lokale Lauf von `npm run check` meldete TS2345 in den Testdaten. Die Pfade sind jetzt typisiert. Die anschließende Typprüfung und die CI bestanden.

## Von Hand prüfen

1. Zwei Pakete anlegen, eines vormerken, ein Ticket abwählen und ein weiteres hinzufügen. Nur die bestätigte Auswahl darf starten.
2. Den zweiten PR vorziehen und bei laufendem Autopiloten die nächste freie Position und das Parallelitätslimit prüfen.
3. Ohne GitHub-Anmeldung ein neues Projekt öffnen. Den lokalen Benutzernamen und den persönlichen Entwurf prüfen. Bei eigenen Commits die Rückfrage abbrechen.
4. An einem freigegebenen GitHub-Test-PR den Abgleich und die Anzeige der Checks prüfen.

## Offen

Der persönliche Abgleich nutzt das lokale `main`. Abweichende Ticketfassungen werden nicht überschrieben. Reale schreibende GitHub-Aktionen und die vollständige plattformübergreifende Paketprüfung bleiben der Abnahme vorbehalten.

<!-- minimap-pr: pr-feature-inkrement-planen-9d7df4e -->

## Kommentare
