---
schema_version: 3
id: "pr-feature-entwicklungsmetriken-im-274b883"
title: "Entwicklungsmetriken im Produkt zeigen"
stage: "refinement"
claim:
  status: "released"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/entwicklungsmetriken-im-produkt"
base: "main"
worktree: null
created_at: "2026-12-22T20:03:55.964Z"
updated_at: "2026-12-25T18:01:06.442Z"
github:
  number: 329
  url: "https://github.com/MichaelKayos/Minimap/pull/329"
  node_id: "PR_kwDOWAAyNc8AAAABZMdEFg"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:refinement"
  milestone: null
  head_sha: "4d44afc782b5f4dbb4cb4a69e8598ea5e004120f"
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
    passing: 21
    failing: 0
    pending: 0
    skipped: 12
    failing_names: []
  additions: 1330
  deletions: 4
  changed_files: 17
  commits: 3
  comments: 0
  closing_issues: []
  created_at: "2026-12-22T20:25:26Z"
  updated_at: "2026-12-25T18:01:04Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T18:01:06.442Z"
---

# Entwicklungsmetriken im Produkt zeigen

`pr-feature-entwicklungsmetriken-im-274b883` · [#329](https://github.com/MichaelKayos/Minimap/pull/329) · Stufe: refinement

## Worum es geht

Nutzer sehen die Entwicklungsmetriken ihres Projekts in Minimap, als eigene Kern-Erweiterung mit derselben Berechnung wie `npm run metriken`. Bisher enthält der Branch Spezifikation, abgenommenen Clickdummy und Tickets, keinen Code der App. Erster Schritt: 02 und 03 nebeneinander.

## Tickets

- `.scratch/entwicklungsmetriken/issues/01-clickdummy-der-seite.md`: abgenommen
- `.scratch/entwicklungsmetriken/issues/02-gemeinsame-berechnung.md`: offen
- `.scratch/entwicklungsmetriken/issues/03-zuordnung-in-environment-md.md`: offen
- `.scratch/entwicklungsmetriken/issues/04-quellen-lesen.md`: offen, wartet auf 02
- `.scratch/entwicklungsmetriken/issues/05-kern-erweiterung.md`: offen, wartet auf 03 und 04
- `.scratch/entwicklungsmetriken/issues/06-seite.md`: offen, wartet auf 05
- `.scratch/entwicklungsmetriken/issues/07-journey-und-doku.md`: offen, wartet auf 06

## Änderungen

- `.scratch/entwicklungsmetriken/`: Spezifikation, Clickdummy, Tickets
- `.scratch/infrastructure/issues/29-entwicklungsmetriken-im-produkt.md`: entschieden

## Prüfung

- [x] Clickdummy gebaut, Typprüfung ohne Fehler, Zustände in Bildern angesehen

## Von Hand prüfen

- nichts, der Clickdummy ist abgenommen

## Offen

- der Bau (02 bis 07)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-entwicklungsmetriken-im-274b883 -->

## Kommentare

## Übergaben

### 2026-12-25 · Luis85

Freigegeben. Der Arbeitsstand ist gepusht (`4d44afc78`), Stufe `refinement`; lokal liegt nichts mehr. Wer weitermacht, beginnt mit `claim-pr` und arbeitet zuerst `main` ein.
