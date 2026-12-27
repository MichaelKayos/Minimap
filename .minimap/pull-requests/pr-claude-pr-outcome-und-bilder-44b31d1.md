---
schema_version: 3
id: "pr-claude-pr-outcome-und-bilder-44b31d1"
title: "PR-Beschreibungen: Outcome und Bild zuerst"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-24T13:10:43.887Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/pr-outcome-und-bilder-ba6f13"
base: "main"
worktree: ".claude/worktrees/pr-outcome-und-bilder-ba6f13"
created_at: "2026-12-24T13:10:43.887Z"
updated_at: "2026-12-24T18:21:17.707Z"
github:
  number: 371
  url: "https://github.com/MichaelKayos/Minimap/pull/371"
  node_id: "PR_kwDOWAAyNc8AAAABZ5FUJA"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "a1378f3037b41e72d7db282a1545e12f215d4070"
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
    passing: 25
    failing: 0
    pending: 0
    skipped: 37
    failing_names: []
  additions: 554
  deletions: 51
  changed_files: 28
  commits: 4
  comments: 0
  closing_issues: []
  created_at: "2026-12-24T17:45:45Z"
  updated_at: "2026-12-24T18:21:16Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-24T18:21:17.707Z"
---

# PR-Beschreibungen: Outcome und Bild zuerst

`pr-claude-pr-outcome-und-bilder-44b31d1` · [#371](https://github.com/MichaelKayos/Minimap/pull/371) · Stufe: in-review

## Worum es geht

**Was:** Jede PR-Beschreibung beginnt künftig mit drei kurzen Sätzen in Alltagssprache und einem Bild. Technische Details stehen darunter, teils eingeklappt.

**Nutzen:** Wer einen PR öffnet, versteht ohne Scrollen und ohne Tickets, was gebaut wird und wozu. Die Skills schreiben diese Form selbst und halten sie aktuell.

**Outcome:** Über PRs lässt sich schneller entscheiden, weil niemand mehr nachfragen oder die Tickets lesen muss, um den Zweck zu verstehen (Annahme). Erkennbar daran, dass die nächsten PRs ohne Nacharbeit so aussehen wie rechts im Bild.

![Dieselbe Beschreibung (PR 338) vorher als Liste technischer Punkte und nachher mit Was, Nutzen, Outcome und Bild](https://raw.githubusercontent.com/MichaelKayos/Minimap/0ed357ff8da65c3b50ef7ec662ed429f5b51f5b3/vorher-nachher.png)

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/native-pull-requests/issues/25-beschreibung-mit-outcome-und-bild.md` · gebaut, Nachprüfen

## Von Hand prüfen

- Liest sich dieser PR so, wie du es dir wünschst?

## Offen

- Beschreibungen bestehender PRs bleiben, wie sie sind; `update-pr` stellt sie einzeln um.
- Minimap selbst zeigt Beschreibungen als reinen Text, dort erscheinen Bild und eingeklappte Teile noch als Quelltext.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- `PULL_REQUEST_TEMPLATE.md`: neue Reihenfolge; die Überschriften bleiben, damit App und Skripte sie weiter finden
- Skills `start-pr`, `update-pr`, `prepare-pr-review`, `ready-for-feedback-pr`, `idea`, `ui-clickdummy`, `architecture-maps` schreiben die neue Form
- `npm run pr:bild` (`scripts/lib/pr-image.mjs`): legt Bilder unter `refs/pr-bilder/<id>` ab, außerhalb von Branches und Klonen; die Adresse nennt den Commit und überlebt das Löschen des Branches
- `docs/howto/bild-im-pull-request.md`: vom Clickdummy zum Bild im PR
- `npm run ueberblick` liest den Satz hinter „Was“ (`scripts/ueberblick/lesen.ts`)
- `/idea` nimmt die Vorlage statt einer eigenen Gliederung
- `emptyDescription` in `scripts/lib/pr-record.mjs`: leere Vorlage für neue Datensätze

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] `npm run check:fast`: bestanden
- [ ] `npm run quality:change`
- [ ] `CI grün` auf dem letzten Commit ([grün](https://github.com/MichaelKayos/Minimap/actions/runs/51639913992) auf `a1378f303`, danach nur `main` und das Ticket)
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>


<!-- minimap-pr: pr-claude-pr-outcome-und-bilder-44b31d1 -->

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Kommentare
