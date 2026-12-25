---
schema_version: 3
id: "pr-feature-azure-devops-b6cf556"
title: "Azure DevOps: Backlog lesen, Pull Requests wie bei GitHub"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-23T08:29:36.605Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/azure-devops"
base: "main"
worktree: ".claude/worktrees/feature-azure-devops"
created_at: "2026-12-23T08:29:36.605Z"
updated_at: "2026-12-25T15:03:50.489Z"
github:
  number: 336
  url: "https://github.com/MichaelKayos/Minimap/pull/336"
  node_id: "PR_kwDOWAAyNc8AAAABZXoH6A"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "1f2be1e41752304e645aec620308054b3f6954c4"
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
    passing: 10
    failing: 0
    pending: 0
    skipped: 27
    failing_names: []
  additions: 22839
  deletions: 861
  changed_files: 412
  commits: 100
  comments: 0
  closing_issues: []
  created_at: "2026-12-23T08:30:14Z"
  updated_at: "2026-12-25T15:03:49Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T15:03:50.489Z"
---

# Azure DevOps: Backlog lesen, Pull Requests wie bei GitHub

`pr-feature-azure-devops-b6cf556` · [#336](https://github.com/MichaelKayos/Minimap/pull/336) · Stufe: in-review

## Worum es geht

**Was:** Minimap verbindet sich mit einem Azure-DevOps-Projekt, ähnlich wie mit GitHub. Es holt das Backlog in den Projektordner, mit einem Umschalter zwischen den Teams, und zeigt Pull Requests samt CI in der bestehenden Ansicht. Koppeln, Kommentieren, Veröffentlichen und Mergen gehen dort wie bei GitHub.

**Nutzen:** Wer mit Azure DevOps arbeitet, sieht offene Arbeit, wartende Pull Requests und rote CI neben seinen Agenten, statt dafür in den Browser zu wechseln. Ein Pull Request verhält sich gleich, egal woher er kommt.

**Outcome:** Annahme: Ein Entwickler beantwortet in Minimap ohne Browser, welche Work Items offen sind, welche Pull Requests warten und warum eine CI rot ist. Das prüft eine Sitzung mit einem echten Nutzer nach dem Merge.

![Pull-Request-Liste mit Einträgen aus Azure DevOps und GitHub](https://raw.githubusercontent.com/MichaelKayos/Minimap/bd451285ba6faffabe6bb52843cbf2414a0c0bdb/azure-prs.png)

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/azure-devops/issues/01-clickdummy.md` · fertig, vom Nutzer abgenommen
- `.scratch/azure-devops/issues/02-verbinden.md` · Nachprüfen
- `.scratch/azure-devops/issues/03-backlog-abrufen.md` · Nachprüfen
- `.scratch/azure-devops/issues/04-backlog-aktualisieren.md` · Nachprüfen
- `.scratch/azure-devops/issues/05-backlog-seite.md` · Nachprüfen
- `.scratch/azure-devops/issues/06-pull-requests.md` · Nachprüfen
- `.scratch/azure-devops/issues/07-checks.md` · Nachprüfen
- `.scratch/azure-devops/issues/08-echtes-projekt.md` · Nachprüfen
- `.scratch/azure-devops/issues/09-pr-plattform.md` · Nachprüfen
- `.scratch/azure-devops/issues/10-koppeln-und-kommentieren.md` · Nachprüfen
- `.scratch/azure-devops/issues/11-veroeffentlichen-und-mergen.md` · Nachprüfen
- `.scratch/azure-devops/issues/12-pr-abgleich-ohne-sperre.md` · Nachprüfen
- `.scratch/azure-devops/issues/13-datensatz-nach-abgleich.md` · Nachprüfen
- `.scratch/azure-devops/issues/14-team-backlogs.md` · Nachprüfen
- `.scratch/azure-devops/issues/15-autopilot-an-azure-prs.md` · offen, nach diesem PR
- `.scratch/azure-devops/issues/16-nach-dem-merge-pruefen.md` · offen, nach diesem PR

## Von Hand prüfen

- Koppeln, Kommentieren, Veröffentlichen und Mergen über die Oberfläche; am echten Dienst liefen sie nur über den Dienst im Hauptprozess.
- „Commits holen“ an einem PR, dessen Commits lokal fehlen.

## Offen

- `git push` zu Azure DevOps ist nur mit gefälschtem Git geprüft. az auf macOS, ein Konto ohne Leserecht, Markdown-Felder, eine Build-Policy und die Sitzung mit einem Nutzer sind nicht geprüft; der Nutzer lässt den Merge nicht darauf warten (Ticket 16).
- Regelmäßiges Lesen, Anspruch eines Rechners und Fastlane gibt es nur bei GitHub, und Autopiloten starten an Azure-PRs nicht (Ticket 15).
- Eine schon veröffentlichte Fassung kann einen gekoppelten Azure-PR lokal mergen, wenn in einem anderen Worktree noch eine ältere, ungekoppelte Kopie des Datensatzes liegt; hingenommen (ADR 0058).
- Bewegt sich das Ziel zwischen dem letzten Abruf und dem Merge, lehnt Azure DevOps das nicht ab (ADR 0058).
- Sieht der Abgleich einen Merge zuerst, ist der Eintrag im Datensatz eine nicht committete Änderung. Ohne Worktree des PR-Branchs und mit Kopien in mehreren anderen bleibt er aus.
- Speichert eine ältere Fassung von Minimap das Profil, fehlen die Azure-PRs bis zum nächsten Abgleich.
- „Commits holen“ lässt sich nicht abbrechen und nennt bei jedem Fehler nur „Diff nicht verfügbar“.
- Ein Abruf holt höchstens 2.000 offene Work Items und 50 Teams. Trennt ein Projekt seine Teams über ein eigenes Feld, steht das Team als „nicht lesbar“ da.
- Die Gates G1 bis G5 im Plan sind nicht erfüllt; der Nutzer hat den Bau trotzdem freigegeben (Entscheidung 19).
- Nicht enthalten: Work Items ändern, Pipelines starten, Azure DevOps Server.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Neue, abschaltbare Kern-Erweiterung „Azure DevOps“: `src/*/azure-devops/`, Adapter `src/main/adapters/azure-cli/`, lesender Port `src/main/ports/azure-devops.ts`.
- Geschrieben wird nur an Pull Requests, über einen eigenen Port mit fester Liste (`src/main/ports/azure-pull-request-writes.ts`). Der Merge umgeht keine Policy, löscht keinen Branch und ändert kein Work Item.
- `platform` ersetzt `github` im PR-Vertrag (`src/shared/pr-platform.ts`), dazu Port `PullRequestPlatform` und Fähigkeit `pull-request-source`. Gespeicherte GitHub-Daten bleiben lesbar; gekoppelte Azure-PRs bekommen `schema_version: 4`.
- Abgleich und Details sperren nichts mehr und lassen sich abbrechen, auch bei GitHub.
- Checks beider Plattformen in einer Form (`src/shared/pr-checks.ts`); eine unvollständige Antwort gilt nie als bestanden.
- Team-Backlogs: `src/main/azure-devops/teams.ts` und `src/renderer/src/azure-devops/team-scope.ts`; Teams und Wahl bleiben auf dem Rechner.
- Merge laut Abgleich im Datensatz: `src/main/pull-requests/merged-records.ts`.
- Entscheidungen: `docs/adr/0057-azure-devops-lesen-ueber-die-az-cli.md`, `docs/adr/0058-pull-requests-ueber-eine-plattform.md`, Plan `.scratch/azure-devops/specs/azure-devops-lesen.md`.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] `npm run check:push`, `npm run typecheck`, `npm run quality:change` (ohne neuen Befund)
- [x] `Entwurf grün` vor dem Ende des Entwurfs: betroffene Unit-Tests und E2E unter Linux
- [x] Am Testprojekt mit echtem az unter Windows: Kommentar, Antwort, Beschreibung, Entwurf anlegen und Merge, über az nachgelesen (Ticket 08)
- [x] In der Dev-App unter Windows: Verbinden, Backlog, Umschalter, PR-Liste, Details, Merge im Datensatz
- [ ] `CI grün` auf dem letzten Commit
- [ ] macOS und Windows (Label `alle-systeme`)
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-azure-devops-b6cf556 -->

## Kommentare
