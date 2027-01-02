---
schema_version: 3
id: "pr-feature-session-native-clarify-8cf724e"
title: "Unklare native Chats nach Kernabsturz nur im Fenster freigeben"
stage: "in-review"
claim:
  status: "claimed"
  since: "2027-01-01T20:07:15.548Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/session-native-clarify"
base: "feature/session-dienst"
worktree: "."
created_at: "2027-01-01T20:07:15.548Z"
updated_at: "2027-01-01T20:21:09.506Z"
github:
  number: 46
  url: "https://github.com/Luis85/Minimap-Fork/pull/46"
  node_id: "PR_kwDOWhOD9c8AAAABcKSYrA"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "stage:in-review"
    - "claimed"
  milestone: null
  head_sha: "8d5c3098f57ab27894cd157f48c9c157c5a46d37"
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
    passing: 1
    failing: 0
    pending: 1
    skipped: 0
    failing_names: []
  additions: 177
  deletions: 23
  changed_files: 8
  commits: 1
  comments: 0
  closing_issues: []
  created_at: "2027-01-01T20:14:46Z"
  updated_at: "2027-01-01T20:14:51Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-01T20:21:09.506Z"
---

# Unklare native Chats nach Kernabsturz nur im Fenster freigeben

`pr-feature-session-native-clarify-8cf724e` · [#46](https://github.com/Luis85/Minimap-Fork/pull/46) · Stufe: in-review

## Worum es geht

**Was** – Eine beendete oder wiedervergebene Kern-PID gibt einen unterbrochenen nativen Lauf nicht mehr frei.

**Nutzen** – Ein überlebender Agent kann noch schreiben. Das zuständige Fenster warnt vor zwei gleichzeitigen Schreibern.

**Outcome** – Ohne Bestätigung bleibt die Session gesperrt. Ein ruhender Chat ohne Schreiber öffnet ohne Nachfrage. Hielt der angebundene Chat beim Absturz noch das Schreibrecht, sperrt ihn das Register zunächst. Bestätigt der Verlauf beim Laden einen abgeschlossenen Lauf und einen freien Chat, entfällt die Rückfrage.

**Vorhaben** – neben der Roadmap

## Tickets

[sessions/108](.scratch/sessions/issues/108-fortsetzen-anhalten-und-klaeren-im-session-dienst.md) als Nachtrag zu #30. Registerformat 1 bleibt erhalten.

## Von Hand prüfen

Einen laufenden nativen Chat nach Kernabsturz öffnen. Erst ablehnen und den gesperrten Zustand prüfen, dann im zuständigen Fenster bestätigen. Einen ruhenden Chat zum Vergleich öffnen.

## Wiederanlauf

Ist der letzte Lauf im Verlauf unbekannt und fehlt ein bestätigtes Ende im Register, bleibt der Chat gesperrt. Die Entscheidung muss sich speichern lassen. Bei einer unlesbaren Registerdatei oder einem ungültigen Format bleibt die Sperre bestehen. Das Fenster nennt Neustart und Kontakt, das Handy meldet ein nicht lesbares Register. Speicherfehler im Verlauf erhalten einen eigenen Hinweis. Der Verlauf belegt auch den Abbruch vor der ersten Startmeldung. Bestätigt der Anbieter später das Schließen, zählt dieses Ende auch ohne neuen Auftrag.

Die Tests prüfen den Gerätezugang, die CLI, MCP über HTTP und stdio sowie die Wiederverwendung durch einen Workflow. Der Autopilot hat keinen eigenen Weg zum Fortsetzen eines nativen Chats. Seine Berechtigungsprüfung verweigert `sessions.send` auch nach der Klärung.

Ein offener Verdichtungsauftrag verlangt ebenfalls die Freigabe. Ein älterer freier Verlauf kann einen aktiven Schreiber im Register nicht überstimmen.

## Prüfung

Regressionstest, gezielte Tests, unabhängige Gegenprüfung und `check:push`. Die CI prüft den gemeinsamen Stand.

<!-- minimap-pr: pr-feature-session-native-clarify-8cf724e -->

## Kommentare
