---
schema_version: 3
id: "pr-docs-befunde-fork-session-dienst-48efe06"
title: "Tickets zu den Befunden aus dem Session-Dienst im Fork und #428"
stage: "in-review"
claim:
  status: "claimed"
  since: "2027-01-01T19:55:54.358Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "docs/befunde-fork-session-dienst"
base: "main"
worktree: ".claude/worktrees/docs-befunde-fork-session-dienst"
created_at: "2027-01-01T19:55:54.358Z"
updated_at: "2027-01-01T20:22:25.756Z"
github:
  number: 470
  url: "https://github.com/MichaelKayos/Minimap/pull/470"
  node_id: "PR_kwDOWAAyNc8AAAABcKFAHw"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "4cc7d00cf1916ed757d13fbf76eb9f9f539acf60"
  head_repository: "MichaelKayos/Minimap"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "clean"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 2
    failing: 0
    pending: 0
    skipped: 22
    failing_names: []
  additions: 218
  deletions: 0
  changed_files: 5
  commits: 3
  comments: 0
  closing_issues: []
  created_at: "2027-01-01T19:56:12Z"
  updated_at: "2027-01-01T20:22:25Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-01T20:22:25.756Z"
---

# Tickets zu den Befunden aus dem Session-Dienst im Fork und #428

`pr-docs-befunde-fork-session-dienst-48efe06` · [#470](https://github.com/MichaelKayos/Minimap/pull/470) · Stufe: in-review

## Worum es geht

**Was:** Vier neue Tickets halten fest, was bei der Architekturprüfung des Session-Dienstes im Fork und von #428 aufgefallen ist.

**Nutzen:** Die Befunde gehen nicht verloren und lassen sich einzeln einplanen. Der wichtigste betrifft zwei Prozesse, die nach einem Absturz in denselben Chat schreiben könnten.

**Outcome:** Jeder Befund hat ein Ticket mit Beleg und prüfbaren Kriterien.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/sessions/issues/138-unklarer-nativer-chat-bleibt-nach-absturz-gesperrt.md` · neu, zum Bau frei
- `.scratch/sessions/issues/139-prozessnachweis-fuer-macos-und-windows.md` · neu, in Triage
- `.scratch/testarchitektur/issues/124-probe-entfernen-inbox-kennt-den-testhelfer.md` · neu, in Triage
- `.scratch/testarchitektur/issues/125-projektkarte-liest-akte-unter-windows-nicht-neu.md` · neu, in Triage

## Von Hand prüfen

- Passen Zuschnitt und Kriterien von sessions/138 und 139 zum Session-Dienst in Luis85/Minimap-Fork#30?

## Offen

- sessions/138 und 139 sind am Code gelesen, nicht mit einem scheiternden Test nachgestellt.
- Bei testarchitektur/125 ist offen, ob der Test oder die App die Ursache ist.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Nur vier Ticketdateien und die PR-Akte; kein Code.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] `npm run check:push`
- [x] `Entwurf grün` auf `4cc7d00cf1`; volle CI folgt mit dem Bereitstellen
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-docs-befunde-fork-session-dienst-48efe06 -->

## Kommentare
