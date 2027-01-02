---
schema_version: 3
id: "pr-feature-cloud-quick-actions-50d52a0"
title: "Cloud-Ziele im Projekt wiederverwenden, kopieren und entfernen"
stage: "in-review"
claim:
  status: "claimed"
  since: "2027-01-01T15:50:07.827Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/cloud-quick-actions"
base: "feature/session-dienst"
worktree: "."
created_at: "2027-01-01T15:50:07.827Z"
updated_at: "2027-01-01T15:51:40.566Z"
github:
  number: 37
  url: "https://github.com/Luis85/Minimap-Fork/pull/37"
  node_id: "PR_kwDOWhOD9c8AAAABcHMk7A"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "stage:in-review"
    - "claimed"
  milestone: null
  head_sha: "148bc3526a6bf298666bcc8f679aa9cbfb36e6d1"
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
  additions: 67
  deletions: 0
  changed_files: 1
  commits: 1
  comments: 0
  closing_issues: []
  created_at: "2027-01-01T15:51:31Z"
  updated_at: "2027-01-01T15:51:34Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-01T15:51:40.566Z"
---

# Cloud-Ziele im Projekt wiederverwenden, kopieren und entfernen

`pr-feature-cloud-quick-actions-50d52a0` · [#37](https://github.com/Luis85/Minimap-Fork/pull/37) · Stufe: in-review

## Worum es geht

**Was** – Der Desktop merkt sich die letzten fünf verwendeten Kennungen von Codex-Aufträgen oder Claude-Sitzungen je Projekt und Anbieter im aktuellen Fenster.

**Nutzen** – Nach einer Statusabfrage kann ich den Diff desselben Auftrags abrufen, ohne die Kennung erneut aus dem Terminal zu holen. Claude-Sitzungen lassen sich über ihre Kennung wieder auswählen.

**Outcome** – Wir erwarten weniger manuelles Übertragen von Kennungen. Die Auswahl allein löst keinen CLI-Aufruf aus.

```mermaid
flowchart LR
  A["Status, Diff oder Verbinden"] --> B["Zuletzt verwendete Kennungen"]
  B --> C["Ins Feld übernehmen"]
  B --> D["Kopieren"]
  B --> E["Aus Liste entfernen"]
  C --> F["Bewusst ausführen"]
```

**Vorhaben** – neben der Roadmap

## Tickets

Folgeauftrag zu #31 auf dem Session-Dienst aus #30. Dauerhafte Cloud-Verweise aus sessions/114 bleiben getrennt.

## Von Hand prüfen

1. Im Cloud-Dialog einen Codex-Status abrufen. Den Dialog erneut öffnen und zu Diff wechseln. Die letzte Kennung steht bereit.
2. Eine Claude-Sitzung über die Adresse verbinden. Die Kennung kopieren, auswählen und aus der Liste entfernen.
3. Das Fenster neu laden. Die Listen sind leer.

## Offen

Die lokale Startbestätigung sagt nichts über das Ergebnis beim Anbieter aus. Für die automatisierten Tests werden keine Abo-Aufträge erzeugt.

## Änderungen

Flüchtige Listen im Renderer. Keine Speicherung von Aufträgen, keine Hintergrundabfragen und keine Änderung am Session-Register.

## Prüfung

Die GitHub-Prüfungen zeigen den jeweiligen Stand. Lokale Tests decken Projektgrenzen, Abbrüche und Bedienung ab.

<!-- minimap-pr: pr-feature-cloud-quick-actions-50d52a0 -->

## Kommentare
