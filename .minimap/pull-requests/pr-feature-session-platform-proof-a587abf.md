---
schema_version: 3
id: "pr-feature-session-platform-proof-a587abf"
title: "Alte Terminalprozesse auf macOS und Windows anhand ihrer Startzeit prüfen"
stage: "in-review"
claim:
  status: "claimed"
  since: "2027-01-01T20:10:43.253Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/session-platform-proof"
base: "feature/session-dienst"
worktree: "."
created_at: "2027-01-01T20:10:43.253Z"
updated_at: "2027-01-01T20:21:30.217Z"
github:
  number: 48
  url: "https://github.com/Luis85/Minimap-Fork/pull/48"
  node_id: "PR_kwDOWhOD9c8AAAABcKWeHA"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "stage:in-review"
    - "claimed"
  milestone: null
  head_sha: "11076d501429bd03ad777b10366570c2dde9abb3"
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
    pending: 2
    skipped: 0
    failing_names: []
  additions: 1120
  deletions: 16
  changed_files: 27
  commits: 1
  comments: 0
  closing_issues: []
  created_at: "2027-01-01T20:20:25Z"
  updated_at: "2027-01-01T20:20:29Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-01T20:21:30.217Z"
---

# Alte Terminalprozesse auf macOS und Windows anhand ihrer Startzeit prüfen

`pr-feature-session-platform-proof-a587abf` · [#48](https://github.com/Luis85/Minimap-Fork/pull/48) · Stufe: in-review

## Worum es geht

**Was** – Der Prozessadapter vergleicht PID und Startzeit auch auf macOS und Windows. Der Windows-Helfer meldet spät verfügbare Prozessnummern nach.

**Nutzen** – Ein laufendes Terminal lässt sich gezielt beenden. Ein neuer Prozess unter derselben Nummer bleibt unangetastet.

**Outcome** – Eine zweite Nutzerentscheidung ist für das harte Ende erforderlich. Ohne Startbeleg bleibt die Rückfrage im zuständigen Fenster.

**Vorhaben** – neben der Roadmap

## Tickets

[sessions/108](.scratch/sessions/issues/108-fortsetzen-anhalten-und-klaeren-im-session-dienst.md) als Nachtrag zu #30. Registerformat 1 bleibt erhalten. #46 zuerst oder zusammen mit diesem PR integrieren.

## Von Hand prüfen

Auf macOS und Windows den Plattformtest mit echtem Kindprozess ausführen. Beim alten Terminal die sanfte Anfrage zuerst ablehnen und danach den harten Stopp getrennt prüfen.

## Prüfung

Regressionstest, gezielte Tests, unabhängige Gegenprüfung und `check:push`. Der Unix-Test beendet den PTY-Halter abrupt und prüft Signale an die alte Gruppe. Unter Windows prüft die CI den echten Kindprozess und den ConPTY-Helfer. Fehlt das Job-Objekt, bleibt der direkte Zugriff auf die eigene PTY möglich.

<!-- minimap-pr: pr-feature-session-platform-proof-a587abf -->

## Kommentare
