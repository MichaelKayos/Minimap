---
schema_version: 3
id: "pr-worktree-overview-ohne-b67ac7b"
title: "Workspace-Knopf über der Übersicht entfernt; ungespeicherte Ansicht löschbar"
stage: "in-development"
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "worktree-overview-ohne-workspace-knopf"
base: "main"
worktree: null
created_at: "2026-12-21T07:54:49Z"
updated_at: "2026-12-21T08:03:36.128Z"
github:
  number: 295
  url: "https://github.com/MichaelKayos/Minimap/pull/295"
  node_id: "PR_kwDOWAAyNc8AAAABYoFkWQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:in-development"
  milestone: null
  head_sha: "09ba8bb70ff1657deb4720c0d497377e5605e9e9"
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
    passing: 13
    failing: 0
    pending: 0
    skipped: 14
    failing_names: []
  additions: 197
  deletions: 204
  changed_files: 37
  commits: 3
  comments: 0
  closing_issues: []
  created_at: "2026-12-21T07:54:49Z"
  updated_at: "2026-12-21T08:03:33Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T08:03:36.128Z"
---

# Workspace-Knopf über der Übersicht entfernt; ungespeicherte Ansicht löschbar

`pr-worktree-overview-ohne-b67ac7b` · [#295](https://github.com/MichaelKayos/Minimap/pull/295) · Stufe: in-development

## Was

- **Knopf „Workspace" über der Session-Übersicht entfernt.** Der Split-Knopf in `OverviewTop.vue` und die Kette `openLayout` (RasterTop, SessionOverview, EnvironmentView), `openArrangement` in `frame/workspace-focus.ts`, der Anker `[data-workspace-quick]` im Umschalter und die i18n-Schlüssel `environment.view.openLayout`/`openLayoutTitle` und `workspace.menu` sind weg. Die Anordnung öffnet weiter über den Ribbon-Bereich Workspace und „Gehe zu › Workspace".
- **Ungespeicherte Ansicht lässt sich löschen.** Neue `WorkspaceChange` `'discard-draft'`; der Store wechselt vorher zur Arbeitsanordnung, wenn der Entwurf offen ist. Das Menü zeigt für `draft` nur „Löschen …", im Umschalter und in der Seitenleiste.
- `storeName` aufgeteilt (`changeEntry`), damit fallow keinen neuen CRAP-Befund meldet.

E2E Job 06 (`anordnung-behalten`, `ansichten-speichern`, `datei-neben-ein-terminal`) nutzt jetzt `goTo('workspace')`. GLOSSARY.md, PRODUCT.md und docs/architecture.md nachgezogen.

## Geprüft

- oxlint auf den geänderten Dateien: sauber
- `vitest run --changed main` (node, node-io, dom, renderer-node, ssr, clickdummy): 1626 Dateien, 14452 Tests grün
- `npm run quality:change`: keine neuen Befunde

Nicht lokal (zu wenig Speicher): Typecheck und `run.mjs --affected`, das übernimmt die CI.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Kommentare
