---
schema_version: 3
id: "pr-feature-plugin-service-843cf23"
title: "PluginService je Profil für Kern und Nutzer-Erweiterungen"
stage: "in-development"
claim:
  status: "claimed"
  since: "2027-01-01T13:38:50.722Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/plugin-service"
base: "feature/session-dienst"
worktree: "."
created_at: "2027-01-01T13:38:50.722Z"
updated_at: "2027-01-01T13:40:07.594Z"
github:
  number: 33
  url: "https://github.com/Luis85/Minimap-Fork/pull/33"
  node_id: "PR_kwDOWhOD9c8AAAABcFr3lQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "stage:in-development"
    - "claimed"
  milestone: null
  head_sha: "e468b972b8dccc87005618a11afdf518590ac993"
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
  created_at: "2027-01-01T13:39:19Z"
  updated_at: "2027-01-01T13:40:06Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-01T13:40:07.594Z"
---

# PluginService je Profil für Kern und Nutzer-Erweiterungen

`pr-feature-plugin-service-843cf23` · [#33](https://github.com/Luis85/Minimap-Fork/pull/33) · Stufe: in-development

## Worum es geht

**Was:** Ein PluginService je Profil koordiniert die Erweiterungen nach Geltungsbereich.

**Nutzen:** Fenster, CLI und MCP sehen, welche Instanz verfügbar ist.

**Outcome:** Alte Hostmeldungen bleiben wirkungslos. Schaltaufträge schützen laufende Arbeit.

**Vorhaben:** Auf PR #30 aufbauen und die Entscheidung E414 mit erweiterungen/48 und 49 umsetzen.

## Tickets

- erweiterungen/48
- erweiterungen/49

## Von Hand prüfen

Zwei Projektfenster mit gleichnamigen Erweiterungen öffnen und den Fokus nach Wiederanmeldung prüfen.

## Offen

## Änderungen

<details>
<summary>Für Reviewer</summary>

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [ ] `npm run check:fast`
- [ ] `node tests/e2e/run.mjs --affected`
- [ ] `npm run quality:change`
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

## Kommentare

<!-- minimap-pr: pr-feature-plugin-service-843cf23 -->

## Kommentare
