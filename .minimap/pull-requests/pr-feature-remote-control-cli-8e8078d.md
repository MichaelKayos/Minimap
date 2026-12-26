---
schema_version: 3
id: "pr-feature-remote-control-cli-8e8078d"
title: "Remote Control als sparsamen lokalen Server per CLI starten"
stage: "ideation"
claim:
  status: "claimed"
  since: "2026-12-26T11:40:42.214Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/remote-control-cli"
base: "feature/idee-bis-backlog"
worktree: ".claude/worktrees/feature-remote-control-cli"
created_at: "2026-12-26T11:40:42.214Z"
updated_at: "2026-12-26T11:43:25.880Z"
github:
  number: 384
  url: "https://github.com/MichaelKayos/Minimap/pull/384"
  node_id: "PR_kwDOWAAyNc8AAAABaWFulA"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:ideation"
  milestone: null
  head_sha: "00e7d578308761907c7431b4cf4a3b9dbead9128"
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
  additions: 115
  deletions: 0
  changed_files: 2
  commits: 1
  comments: 0
  closing_issues: []
  created_at: "2026-12-26T11:43:15Z"
  updated_at: "2026-12-26T11:43:18Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-26T11:43:25.880Z"
---

# Remote Control als sparsamen lokalen Server per CLI starten

`pr-feature-remote-control-cli-8e8078d` · [#384](https://github.com/MichaelKayos/Minimap/pull/384) · Stufe: ideation

## Worum es geht

**Was:** Ein Terminalbefehl startet Remote Control auf dem lokalen Rechner. Gekoppelte Geräte können in den ausgewählten Projekten arbeiten, während der Rechner ohne Minimap-Fenster läuft. Nach einem Live-Update erscheint nur der Hinweis, die App neu zu starten. Den Zeitpunkt bestimmt die Person am Gerät.

**Nutzen:** Ein Rechner kann Projekte für Handy und weitere Clients bereitstellen, ohne dass jemand dort die Desktop-Oberfläche öffnen und bedienen muss.

**Outcome:** Annahme – die erste Session gelingt vollständig vom Handy aus. Der Server benötigt im Leerlauf weniger Speicher als die offene Desktop-App bei höchstens gleicher CPU-Zeit.

~~~mermaid
flowchart LR
  T[Terminal] --> S[Lokaler Remote-Control-Server]
  H[Handy] <--> S
  C[Weiterer Client] <--> S
  S <--> P[Ausgewählte Projekte und Sessions]
~~~

**Vorhaben:** Von unterwegs weiterarbeiten

**Basis im Umsetzungsstack:** #372 (feature/idee-bis-backlog).

## Tickets

Noch keine Umsetzungstickets. [CLI-Entwurf mit A1–A7 und Messplan](https://github.com/MichaelKayos/Minimap/blob/feature/remote-control-cli/.scratch/remote-control/specs/cli-server.md)

## Von Hand prüfen

Den Weg vom Terminal über Kopplung und Projektwahl zur ersten Session und zurück zum geordneten Stopp nachvollziehen.

## Offen

Geräteverwaltung im Terminal, Stopp laufender Sessions und Ressourcenbudget vor der Umsetzung klären.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Der Entwurf ergänzt den bisherigen Start über die Desktop-App um einen vorgeschlagenen CLI-Aufruf.
- Die Projektauswahl begrenzt im CLI-Modus auch lesende Zugriffe.
- A7 ergänzt Live-Updates, den einmaligen Hinweis nach erfolgreicher Aktualisierung und den Wiedereinstieg ohne Unterbrechung laufender Sessions.
- Ein Revert entfernt nur Entwurf und PR-Eintrag.

</details>

## Prüfung

Bisher hängt der Einstieg an der App. Der Entwurf beschreibt den fensterlosen Start und den Vergleich mit der Desktop-App. Laufzeitmessungen stehen noch aus.

<!-- minimap-pr: pr-feature-remote-control-cli-8e8078d -->

## Kommentare
