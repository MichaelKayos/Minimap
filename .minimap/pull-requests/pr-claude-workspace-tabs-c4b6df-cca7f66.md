---
schema_version: 3
id: "pr-claude-workspace-tabs-c4b6df-cca7f66"
title: "app-rahmen: Tabs im Hauptbereich (Plan, ADR 0040, Tickets 91–100, Clickdummy)"
stage: "refinement"
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/workspace-tabs-c4b6df"
base: "main"
worktree: null
created_at: "2026-12-20T07:45:42Z"
updated_at: "2026-12-21T08:06:42.897Z"
github:
  number: 277
  url: "https://github.com/MichaelKayos/Minimap/pull/277"
  node_id: "PR_kwDOWAAyNc8AAAABYagVRA"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:refinement"
  milestone: null
  head_sha: "af0e20f454836d4b630a6f0d3f6a97c72642befa"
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
    passing: 11
    failing: 0
    pending: 0
    skipped: 12
    failing_names: []
  additions: 2131
  deletions: 2
  changed_files: 25
  commits: 6
  comments: 0
  closing_issues: []
  created_at: "2026-12-20T07:45:42Z"
  updated_at: "2026-12-21T08:06:41Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T08:06:42.897Z"
---

# app-rahmen: Tabs im Hauptbereich (Plan, ADR 0040, Tickets 91–100, Clickdummy)

`pr-claude-workspace-tabs-c4b6df-cca7f66` · [#277](https://github.com/MichaelKayos/Minimap/pull/277) · Stufe: refinement

Plan, ADR und Clickdummy für **Tabs im Hauptbereich**; Tickets app-rahmen 91 bis 100 sind an den Autopilot übergeben. Kein Produktcode.

## Was drin ist

- **Plan:** `.scratch/app-rahmen/specs/tabs.md` mit Entscheidungen 1 bis 28 aus zwei Fragerunden.
- **ADR 0040:** Tabs im Hauptbereich. Löst „Keine Tabs“ aus app-rahmen/01 und 36 sowie `felder.md` ab. Die Nummern 0033 bis 0039 sind auf anderen Zweigen vergeben.
- **Tickets 91 bis 100:** alle `ready-for-agent`, Reihenfolge des Baus nach Nummer.
- **Glossar:** neue Begriffe Tab, Workspace-Tab und Loser Tab; Anordnung und Ribbon-Bereich angepasst.
- **Recherche:** `.scratch/app-rahmen/research/tabs/` mit einem Vergleich anderer Programme und der Stelle im Code, an der es heute steht.
- **Clickdummy:** `.scratch/app-rahmen/prototype/tabs/`, vom Nutzer angenommen. Starten mit `npm run clickdummy -- app-rahmen/tabs`.

## Kern

- Über dem Hauptbereich steht eine Leiste mit Workspace-Tabs und einem losen Tab in Kursivschrift. Der lose Tab ersetzt die Detailansicht und die behaltene Anordnung (`parked`).
- Jede Session, Datei und Seite hat ein Zuhause über alle Tabs.
- Hinter einer Seite bleibt der zuletzt gezeigte Workspace montiert.
- Ein Wechsel des Tabs fragt nie; Entwürfe bleiben je Pfad erhalten.
- Tabs werden je Ordner gemerkt; nach dem Neustart startet nichts von selbst.
- Am Tab steht nur „braucht dich“, als Punkt und Wort.

## Prüfung

Nur `.scratch/`, `docs/adr/` und `GLOSSARY.md`. Der Clickdummy ist mit `vue-tsc -p tsconfig.web.json` geprüft (Exit 0) und im Browser durchgeklickt.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Übergaben
