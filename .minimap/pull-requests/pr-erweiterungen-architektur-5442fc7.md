---
schema_version: 3
id: "pr-erweiterungen-architektur-5442fc7"
title: "Erweiterungs-Architektur nachschärfen (Zwischenstand)"
stage: "in-development"
claim:
  status: "claimed"
  since: "2026-12-21T16:57:48.334Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "erweiterungen/architektur-nachschaerfen"
base: "main"
worktree: ".claude/worktrees/pr289"
created_at: "2026-12-20T15:53:36Z"
updated_at: "2026-12-21T16:57:48.334Z"
github:
  number: 289
  url: "https://github.com/MichaelKayos/Minimap/pull/289"
  node_id: "PR_kwDOWAAyNc8AAAABYen_Gg"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "owner:Luis85"
    - "stage:in-development"
  milestone: null
  head_sha: "47e54ee8287e53b375a7f649a1a8aeb60d6f5a2c"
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
    pending: 2
    skipped: 4
    failing_names: []
  additions: 27872
  deletions: 6500
  changed_files: 802
  commits: 100
  comments: 0
  closing_issues: []
  created_at: "2026-12-20T15:53:36Z"
  updated_at: "2026-12-21T16:57:44Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T16:57:48.334Z"
---

# Erweiterungs-Architektur nachschärfen (Zwischenstand)

`pr-erweiterungen-architektur-5442fc7` · [#289](https://github.com/MichaelKayos/Minimap/pull/289) · Stufe: in-development

Zwischenstand der Erweiterungs-Architektur (Review vom 2026-12-18, Tickets unter `.scratch/erweiterungen/issues/`). **Entwurf, nicht zum Mergen:** Es fehlen noch Tickets, und die Schlussprüfung ist nicht gelaufen.

## Enthalten
- **22** Probe „Entfernen“ automatisiert (`npm run probe:remove -- <id>`, CI-Job nicht blockierend)
- **23** eine Prüfung für Kern und Nutzer, `provides` im Manifest entfällt
- **34** Aufräumen (Typenpaket auf 12 Dateien, `startMainPlugins` weg, schmales `TicketChange`)
- **25** ein Beschreiber und ein Register für Kern- und Nutzer-Erweiterungen
- **37** `pluginSwitches` mit Vorgabe (ersetzt `disabledPlugins`, alte Einstellungen werden übernommen)
- **19** Kern-Erweiterungen auf API v1, Start beim ersten Gebrauch, `activation.events`
- **26** Fähigkeiten statt Einzel-Haken (`message-delivery`, `agent-directory`, `worktree-view`)
- **27** Prüf-Domäne des Workflows über die Fähigkeit `review-threads` von der Inbox gelöst
- **35** Haupt-Fähigkeiten über den Erweiterungs-Host (Nutzer dürfen `message-delivery` anbieten)
- **33** Klärung Autopilot (bleibt vorerst Kern), Tickets 38–41 als Folgen
- Merge von `main` bis `b81bb1bce`

Jedes Ticket wurde von einem unabhängigen Review geprüft; Befunde und Entscheidungen stehen im Ticket unter `## Comments`. Brüche stehen in `docs/breaking-changes.md`.

## Noch offen
- Umsetzung: 41, 28, 29, 24, 32, 30, 36, 31
- `main` ist seit dem letzten Merge weitergelaufen und muss nachgezogen werden
- Schlussprüfung auf dem Gesamtstand: `npm run check`, `quality:change`, E2E, Startzeit (Kriterium 5 in 19), Prüfung in der App
- Probe „Entfernen“ für `inbox` noch rot, das löst 41

## Geprüft je Ticket
Drei Typprüfungen, betroffene Unit- und Lint-Tests, `quality:change`, Probe „Entfernen“ für `worktrees` und `system-monitor`. Bekannt rot unter Windows: `extension-trust.test.ts` (EPERM beim Symlink). `npm run check` und die ganze E2E-Suite liefen noch nicht.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Kommentare
