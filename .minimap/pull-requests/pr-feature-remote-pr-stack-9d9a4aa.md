---
schema_version: 3
id: "pr-feature-remote-pr-stack-9d9a4aa"
title: "PRs im Chatbaum anlegen und von PRs abzweigen"
stage: "ideation"
claim:
  status: "claimed"
  since: "2026-12-26T11:44:20.105Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/remote-pr-stack"
base: "feature/remote-backlog"
worktree: ".claude/worktrees/feature-remote-pr-stack"
created_at: "2026-12-26T11:44:20.105Z"
updated_at: "2026-12-26T11:46:31.026Z"
github:
  number: 385
  url: "https://github.com/MichaelKayos/Minimap/pull/385"
  node_id: "PR_kwDOWAAyNc8AAAABaWH4Rg"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:ideation"
  milestone: null
  head_sha: "262b5a62283204d80d74939187673bd539d46d12"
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
  additions: 123
  deletions: 0
  changed_files: 2
  commits: 1
  comments: 0
  closing_issues: []
  created_at: "2026-12-26T11:46:18Z"
  updated_at: "2026-12-26T11:46:21Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-26T11:46:31.026Z"
---

# PRs im Chatbaum anlegen und von PRs abzweigen

`pr-feature-remote-pr-stack-9d9a4aa` · [#385](https://github.com/MichaelKayos/Minimap/pull/385) · Stufe: ideation

## Worum es geht

**Was:** Im Chat legt „PR erstellen“ einen Draft-PR direkt im Gesprächsbaum an. Von jedem offenen PR lässt sich erneut abzweigen. Der nächste PR baut auf dem ausgewählten Branch auf.

**Nutzen:** Zusammengehörige Änderungen lassen sich einzeln prüfen. Vom Handy aus bleibt sichtbar, aus welchem Gespräch und welchem PR eine Änderung entstanden ist.

**Outcome:** Annahme – ein Stack mit drei Ebenen und einem Geschwister-PR lässt sich vollständig am Handy aufbauen. Jeder Diff zeigt nur den jeweiligen Schritt.

~~~mermaid
flowchart TD
  A[Chat] --> B[PR 41 · Suchindex]
  A --> C[Chat · Alternativen]
  B --> D[PR 42 · Filter]
  B --> E[PR 43 · Tastaturbedienung]
  D --> F[PR 44 · Zeitraum]
~~~

**Vorhaben:** Von unterwegs weiterarbeiten

**Basis im Umsetzungsstack:** #387 (feature/remote-backlog).

## Tickets

Noch keine Umsetzungstickets. [Entwurf mit mobilem Ablauf, Vertrag und Abnahme A1–A8](https://github.com/MichaelKayos/Minimap/blob/feature/remote-pr-stack/.scratch/remote-control/specs/pr-stack.md)

## Von Hand prüfen

Vom Chat zum Suchindex, weiter zu Filter und Zeitraum. Zurück am Suchindex einen zweiten Zweig für Tastaturbedienung anlegen.

## Offen

Vor der Umsetzung den Einstieg für bestehende PRs ohne Minimap-Eintrag klären. Automatisches Umschreiben des Stacks bleibt außerhalb des Entwurfs.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Der Baum merkt sich die Herkunft. GitHub liefert die aktuelle Basis.
- Ein Kind nutzt den Head des gewählten Eltern-PRs für Branch, Diff und Ziel.
- Ein Revert entfernt nur Entwurf und PR-Eintrag.

</details>

## Prüfung

Die bisherige Veröffentlichung verwendet den Standardbranch. Der Entwurf beschreibt die Auswahl der Basis und die Wiederaufnahme bei Verbindungsabbruch. Funktionstests folgen mit der Umsetzung.

<!-- minimap-pr: pr-feature-remote-pr-stack-9d9a4aa -->

## Kommentare
