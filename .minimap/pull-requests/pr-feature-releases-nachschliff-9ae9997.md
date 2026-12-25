---
schema_version: 3
id: "pr-feature-releases-nachschliff-9ae9997"
title: "Releases: Nachschliff und Release am Ticket"
stage: "refinement"
claim:
  status: "released"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/releases-nachschliff"
base: "main"
worktree: null
created_at: "2026-12-25T16:48:08.832Z"
updated_at: "2026-12-25T18:00:40.798Z"
github:
  number: 380
  url: "https://github.com/MichaelKayos/Minimap/pull/380"
  node_id: "PR_kwDOWAAyNc8AAAABaKlLaQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:refinement"
  milestone: null
  head_sha: "8c82dd75b139950c231d28b765675b353fd92045"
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
    skipped: 21
    failing_names: []
  additions: 542
  deletions: 2
  changed_files: 15
  commits: 3
  comments: 0
  closing_issues: []
  created_at: "2026-12-25T16:53:51Z"
  updated_at: "2026-12-25T18:00:39Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T18:00:40.798Z"
---

# Releases: Nachschliff und Release am Ticket

`pr-feature-releases-nachschliff-9ae9997` · [#380](https://github.com/MichaelKayos/Minimap/pull/380) · Stufe: refinement

## Worum es geht

**Was:** Der Nachschliff der Release-Planung nach ihrem ersten Stand und der nächste Schritt: Karte und Ticketdetails nennen, in welchem Release ein Ticket steht, und von dort lässt es sich einplanen. Bisher sind es Tickets und der Plan, noch kein Code.

**Nutzen:** Wer am Board arbeitet, sieht heute nicht, ob ein Ticket in ein Release gehört; dafür muss er in die Ansicht „Releases“ wechseln. Dazu kommen kleine Grenzen des ersten Stands, etwa das vorgewählte Ziel beim Veröffentlichen und ein Eintrag von Hand mit unbekannter Art, der beim Speichern des Umfangs verloren geht (am Kern nachgestellt).

**Outcome:** Annahme: Wer ein Ticket öffnet, weiß ohne Umweg, zu welcher Version es gehört. Wir erkennen es daran, dass die Planung von 0.1.0 ohne Wechsel zwischen Board und „Releases“ auskommt. Der Vorschlag D33 dazu wartet auf die Entscheidung des Nutzers.

**Vorhaben:** Erster öffentlicher Release

## Tickets

- `.scratch/releases/issues/14-veroeffentlichen-ziel-und-fehlende-eintraege.md` · offen
- `.scratch/releases/issues/15-neues-ticket-mit-beschreibung.md` · offen
- `.scratch/releases/issues/16-summen-im-backlog-der-planungsflaeche.md` · offen
- `.scratch/releases/issues/17-ungueltige-eintraege-bleiben-beim-schreiben.md` · offen
- `.scratch/releases/issues/18-bahnen-im-schmalen-feld.md` · offen
- `.scratch/releases/issues/19-freigabe-eines-veroeffentlichten-releases.md` · offen
- `.scratch/releases/issues/20-planungsflaeche-auf-touch-pruefen.md` · offen
- `.scratch/releases/issues/21-stile-der-release-ansichten-aufraeumen.md` · offen
- `.scratch/releases/issues/22-abweichungen-vom-clickdummy-durchsehen.md` · offen
- `.scratch/releases/issues/23-release-an-karte-und-ticketdetails.md` · offen
- `.scratch/releases/issues/24-aus-den-ticketdetails-einplanen.md` · offen
- `.scratch/releases/issues/25-board-nach-release-filtern.md` · offen
- `.scratch/testarchitektur/issues/108-check-fast-ref-nur-aus-ziffern.md` · offen

## Von Hand prüfen

nichts

## Offen

- D33 (Release am Ticket) ist ein Vorschlag; die Tickets 23 bis 25 bauen erst, wenn der Nutzer ihn bestätigt und die Stelle im Clickdummy gesehen hat.
- Die Tickets 18, 19 und 22 warten auf Entscheidungen des Nutzers, Ticket 20 auf ein Gerät mit Touch.
- Ticket 13 (Reiter „Pipeline“) wartet weiter auf `release-workflow/04` (D28) und gehört nicht zu diesem PR.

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

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-releases-nachschliff-9ae9997 -->

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-releases-nachschliff-9ae9997 -->

## Kommentare

## Übergaben

### 2026-12-25 · Luis85

Freigegeben. Der Arbeitsstand ist gepusht (`8c82dd75b`), Stufe `refinement`; lokal liegt nichts mehr. Wer weitermacht, beginnt mit `claim-pr` und arbeitet zuerst `main` ein.
