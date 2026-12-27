---
schema_version: 3
id: "pr-feature-core-plugin-isolation-e209b52"
title: "Core Plugin Isolation – Kern-Erweiterungen unabhängig entfernbar machen"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-22T04:00:17.793Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/core-plugin-isolation"
base: "main"
worktree: ".claude/worktrees/feature-core-plugin-isolation"
created_at: "2026-12-22T04:00:17.793Z"
updated_at: "2026-12-22T11:08:58.353Z"
github:
  number: 305
  url: "https://github.com/MichaelKayos/Minimap/pull/305"
  node_id: "PR_kwDOWAAyNc8AAAABY6lcng"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "820654167f310b0e595fcbfe19e282ab2d164695"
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
    skipped: 15
    failing_names: []
  additions: 117
  deletions: 0
  changed_files: 1
  commits: 2
  comments: 0
  closing_issues: []
  created_at: "2026-12-22T04:00:58Z"
  updated_at: "2026-12-22T11:08:57Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-22T11:08:58.353Z"
---

# Core Plugin Isolation – Kern-Erweiterungen unabhängig entfernbar machen

`pr-feature-core-plugin-isolation-e209b52` · [#305](https://github.com/MichaelKayos/Minimap/pull/305) · Stufe: in-review

## Worum es geht

Die fünf ursprünglich roten Entfernungsproben bestehen auf main seit der Integration von #292. Dieser PR dokumentiert den Abgleich und die noch bestehenden Grenzen. Gegenüber main ändert sich nur der lokale PR-Datensatz.

## Tickets

- `.scratch/erweiterungen/issues/36-design-studio-in-die-erweiterung-umziehen.md` · offen
- `.scratch/erweiterungen/issues/39-kern-tests-ohne-inbox-fakes.md` · Backlog
- `.scratch/erweiterungen/issues/41-texte-der-inbox-im-hauptprozess.md` · beansprucht
- `.scratch/erweiterungen/issues/42-probe-entfernen-pull-requests.md` · Probenziel auf main erreicht, eigene Abnahme ausstehend. Die Nummer 42 ist im Bereich doppelt vergeben.

## Änderungen

[Ausgangslauf](https://github.com/MichaelKayos/Minimap/actions/runs/50964785551) und [Gegenprobe auf main a389db1d1](https://github.com/MichaelKayos/Minimap/actions/runs/51031320249) im Vergleich. Die Produktänderungen stammen aus #292. Die Dateizuordnung steht in `scripts/quality/plugin-removal.json`.

| Ursprünglicher Befund | Heutiger Stand auf main |
| --- | --- |
| Ribbon-Test setzt Monitor voraus | [Systemmonitor bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/51031320249/job/157557926273). Eigene Texte und Tests sind zugeordnet. |
| WorktreeGroup importiert entfernte WorktreeList | [Worktrees bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/51031320249/job/157557926408). Die Gruppe gehört zum entfernbaren Umfang. |
| Einstellungen und Tests benötigen Inbox | [Inbox bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/51031320249/job/157557926134). Eigene Einstellungsansichten werden mit entfernt. |
| Gemeinsame Komponenten erwarten den PR-Katalog | [Pull Requests bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/51031320249/job/157557926172). Die Oberfläche nutzt den eigenen Textzugriff über `use-pr-messages.ts`. |
| Studio im Menü und in Tests vorausgesetzt | [Design-Studio bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/51031320249/job/157557926201). Studio-spezifische Tests und Beiträge sind zugeordnet. |

## Prüfung

- [x] Alle neun Jobs auf main bestanden, einschließlich Canvas, Studio-Assistenten, Erweiterungsentwicklung und der neu hinzugekommenen Interaktionsseiten.
- [x] `git diff --name-only origin/main` zeigt ausschließlich den PR-Datensatz. Keine Änderung an Produkt, Probe oder Ausnahmeliste in #305.
- Die Entfernungsprobe verwendet eine Wegwerfkopie des Commits und prüft Hauptprozess, E2E-Typen und Oberfläche. Auf dem Dokumentationscommit gelten die [PR-Checks](https://github.com/MichaelKayos/Minimap/pull/305/checks). Der reine Dokumentationsumfang löst keine neue Entfernungsserie aus.

## Von Hand prüfen

Keine geänderte Bedienung. Deaktivieren und Wiederaktivieren zur Laufzeit sowie der Erhalt der Anordnung sind durch die Typprüfung nicht belegt.

## Offen

Die Probe lässt die bereits erfassten Ausnahmen zu, darunter Zuordnungen zu 36, 39 und 41. Diese Tickets bleiben offen. Ob die Probe verpflichtend wird, bleibt eine separate Entscheidung.

<!-- minimap-pr: pr-feature-core-plugin-isolation-e209b52 -->

## Kommentare
