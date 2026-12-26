---
schema_version: 3
id: "pr-feature-watcher-90fad53"
title: "Watcher am Handy einrichten und bei Ereignissen Sessions starten"
stage: "ideation"
claim:
  status: "claimed"
  since: "2026-12-26T11:35:08.823Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/watcher"
base: "feature/remote-control-cli"
worktree: "../../Users/LuisMendez/.codex/worktrees/784c/Minimap"
created_at: "2026-12-26T11:35:08.823Z"
updated_at: "2026-12-26T11:39:35.269Z"
github:
  number: 383
  url: "https://github.com/MichaelKayos/Minimap/pull/383"
  node_id: "PR_kwDOWAAyNc8AAAABaWDFdg"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:ideation"
  milestone: null
  head_sha: "787e49ba70301efb9ab8472aea5a0598fa7748c7"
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
    pending: 1
    skipped: 0
    failing_names: []
  additions: 153
  deletions: 0
  changed_files: 2
  commits: 1
  comments: 0
  closing_issues: []
  created_at: "2026-12-26T11:39:25Z"
  updated_at: "2026-12-26T11:39:27Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-26T11:39:35.269Z"
---

# Watcher am Handy einrichten und bei Ereignissen Sessions starten

`pr-feature-watcher-90fad53` · [#383](https://github.com/MichaelKayos/Minimap/pull/383) · Stufe: ideation

## Worum es geht

**Was:** Am Handy ein Ereignis aus dem Katalog wählen, Agent und Prompt festlegen und den Watcher aktivieren. Bei jedem Treffer beginnt eine eigene Session. Watcher lassen sich bearbeiten, pausieren, fortsetzen und löschen. Die gesamte Watcher-Verwaltung einschließlich Katalog, Aktivierung und Kontrolle der gestarteten Session ist auch über die Minimap-CLI möglich.

**Nutzen:** Wer neue Tickets prüfen lassen möchte, muss das Board nicht ständig beobachten oder denselben Auftrag immer wieder eingeben.

**Outcome:** Annahme – auch wenn das Handy offline ist, findet die Person beim nächsten Öffnen für jedes neue Ticket genau eine gestartete Session oder einen verständlichen Grund, warum sie ausblieb.

~~~mermaid
flowchart TD
  A[Ereigniskatalog am Handy] --> B[Agent und Prompt wählen]
  B --> C[Watcher aktivieren]
  C --> D{Neues Ticket im Projekt}
  D --> E[Startrechte prüfen]
  E --> F[Neue Session öffnen]
  E --> G[Sperrgrund anzeigen]
~~~

**Vorhaben:** Von unterwegs weiterarbeiten

**Basis im Umsetzungsstack:** #384 (feature/remote-control-cli).

## Tickets

Noch keine Umsetzungstickets. Der [Entwurf](https://github.com/MichaelKayos/Minimap/blob/feature/watcher/.scratch/remote-control/specs/watcher.md) enthält Anforderungen A1–A7 und Abnahmeszenarien.

## Von Hand prüfen

- Den Weg von „Ticket erstellt“ über „Triage“ bis zur neuen Session am Handy und vollständig per Minimap-CLI prüfen.
- Einen Watcher zwischen Handy und CLI abwechselnd bearbeiten. Identität, Status und letzter Treffer müssen übereinstimmen.

## Offen

Vor der Umsetzung müssen Ereignisherkunft, Schutz vor Schleifen und Dauer der Freigabe geklärt werden.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Der Entwurf beginnt mit der Bedienung am Handy und leitet daraus die API ab.
- A7 verlangt dieselben Funktionen über die Minimap-CLI, einschließlich skriptfähiger Bestätigungen und JSON-Ausgabe. Beide Zugänge verwenden denselben Vertrag.
- Reiner Entwurf ohne Änderung an der laufenden App. Ein Revert entfernt nur die Dokumentation und den PR-Eintrag.

</details>

## Prüfung

Bisher beschreibt Remote Control den manuellen Start. Der Entwurf ergänzt den automatischen Start und seine Fehlerfälle. Verhaltenstests folgen mit der Implementierung. `npm run check:push` meldete zunächst einen ESLint-Fehler im Basisbranch. Die Korrektur aus #372 (c9fa9d4a73) ist übernommen. `git diff --check` ist sauber.

<!-- minimap-pr: pr-feature-watcher-90fad53 -->

## Kommentare
