---
schema_version: 3
id: "pr-workspace-artifacts-cb163aa"
title: "GitHub Artifacts für Pull Requests und Issues lokal abbilden"
stage: "design"
claim:
  status: "claimed"
  since: "2027-01-01T11:53:32.340Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "workspace/artifacts"
base: "workspace/Luis85"
worktree: "../workspace/artifacts"
created_at: "2027-01-01T11:53:32.340Z"
updated_at: "2027-01-01T12:01:34.664Z"
github:
  number: 29
  url: "https://github.com/Luis85/Minimap-Fork/pull/29"
  node_id: "PR_kwDOWhOD9c8AAAABcEnjKA"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "stage:design"
    - "claimed"
  milestone: null
  head_sha: "3270dbbc478a57014f7e92385638cdca9a650760"
  head_repository: "Luis85/Minimap-Fork"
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
  additions: 184
  deletions: 1
  changed_files: 3
  commits: 1
  comments: 0
  closing_issues: []
  created_at: "2027-01-01T11:57:46Z"
  updated_at: "2027-01-01T12:01:20Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-01T12:01:34.664Z"
features:
  - "native-pull-requests"
---

# GitHub Artifacts für Pull Requests und Issues lokal abbilden

`pr-workspace-artifacts-cb163aa` · [#29](https://github.com/Luis85/Minimap-Fork/pull/29) · Stufe: design

## Worum es geht

**Was**

Am Ticket entsteht der Plan, am Pull Request der Testbericht. Der [Produktentwurf für Minimap](https://github.com/Luis85/Minimap-Fork/blob/3270dbbc478a57014f7e92385638cdca9a650760/.scratch/native-pull-requests/specs/artefakte.md) beschreibt, wie beides lokal bleibt und du einzelne Fassungen später mit GitHub Issues und Pull Requests austauschst.

**Nutzen**

Am Handy siehst du vor der Freigabe, ob die Tests noch zu deiner Änderung und dem Zielstand passen. Du kannst einen fehlgeschlagenen Fall öffnen und am Rechner erneut prüfen.

**Outcome**

Wir nehmen an, dass du einen veralteten Bericht erkennst und den zugehörigen Testfall ohne Suche im Chat findest.

![Den lokalen Plan kannst du mit einem Issue teilen und den Testbericht mit einem Pull Request. Ein neuer Zielstand macht den Bericht veraltet, selbst wenn die Quelle gleich bleibt.](https://raw.githubusercontent.com/Luis85/Minimap-Fork/fad51098c2eb45ac654e3f40d1ef217b5a263e38/artefakte.png)

**Vorhaben**

Gebautes abnehmen

## Tickets

Der [Entwurf](https://github.com/Luis85/Minimap-Fork/blob/3270dbbc478a57014f7e92385638cdca9a650760/.scratch/native-pull-requests/specs/artefakte.md#kleine-einzeln-abnehmbare-prs) nennt acht einzeln prüfbare Schritte. Umsetzungstickets sind noch offen.

## Von Hand prüfen

- Den Plan zum CSV-Export am lokalen Ticket und den Testbericht am lokalen PR nachverfolgen.
- Nur die Vergleichsbasis wechseln. Der Bericht muss als veraltet erkennbar bleiben.
- Zwei parallele Änderungen, eine abgebrochene Übertragung und eine zu große Vorschau durchgehen.

## Offen

Dieser PR beschreibt das Produktziel. Minimap hat noch keinen produktiven Austausch von Artefakten mit GitHub. Beide GitHub-Funktionen sind in öffentlicher Vorschau. Die manuelle Sortierung der Issue-Artefakte ist mit den untersuchten REST-Endpunkten nicht abgleichbar.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Lokale Ablage, Originale, Versionsgeschichte und optionaler Import und Export.
- Zuordnung von Markdown, interaktivem HTML, Plänen und Links zu den beiden GitHub-Zielen.
- Berechtigungen, Konflikte, Anhänge, isolierte Vorschau und Review am Handy.
- Verweis in der Bereichsübersicht „Pull Requests im Arbeitsstand“.

</details>

## Prüfung

[Erstes echtes PR-Artefakt an #27 öffnen](https://github.com/Luis85/Minimap-Fork/pull/27/artifacts/1) · GitHub lehnte das vollständige HTML mit HTTP 422 ab. Eine kompakte Vorschau ließ sich gezielt mit dem geprüften Commit verknüpfen, wieder herunterladen und bytegenau vergleichen. Der Versuch erfolgte über die GitHub-API. Das vollständige Original blieb erhalten.

<details>
<summary>Prüfung des Entwurfs</summary>

- Offizielle Anleitungen, CLI-Verhalten und zehn REST-Operationen für PR- und Issue-Artefakte abgeglichen.
- Die acht Abnahmefälle beschreiben die künftige Funktion.

</details>

<!-- minimap-pr: pr-workspace-artifacts-cb163aa -->

## Kommentare
