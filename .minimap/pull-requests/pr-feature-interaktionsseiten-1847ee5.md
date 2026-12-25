---
schema_version: 3
id: "pr-feature-interaktionsseiten-1847ee5"
title: "Interaktionsseiten: Antworten erreichen die Session auch ohne offenes Warten"
stage: "ideation"
claim:
  status: "released"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/interaktionsseiten-antworten-zustellen"
base: "main"
worktree: null
created_at: "2026-12-23T17:36:49.396Z"
updated_at: "2026-12-25T18:00:53.124Z"
github:
  number: 343
  url: "https://github.com/MichaelKayos/Minimap/pull/343"
  node_id: "PR_kwDOWAAyNc8AAAABZh_6tA"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:ideation"
  milestone: null
  head_sha: "c980a36433a313f092e17bbef031955fe5489a02"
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
    skipped: 14
    failing_names: []
  additions: 107
  deletions: 0
  changed_files: 1
  commits: 2
  comments: 1
  closing_issues: []
  created_at: "2026-12-23T17:37:23Z"
  updated_at: "2026-12-25T18:00:52Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T18:00:53.124Z"
---

# Interaktionsseiten: Antworten erreichen die Session auch ohne offenes Warten

`pr-feature-interaktionsseiten-1847ee5` · [#343](https://github.com/MichaelKayos/Minimap/pull/343) · Stufe: ideation

## Worum es geht

Wer auf einer Interaktionsseite antwortet, erreicht den Agenten heute nur, solange dieser mit `wait_for_response` wartet oder die Antwort später selbst abholt. Sonst bleibt die Zustellung ausstehend. Der Port `InteractionReach` für aktive Zustellung und erlaubte neue Läufe ist vorgesehen, die App verdrahtet ihn aber mit `NO_REACH`.

Dieses Inkrement soll den Port anschließen: Eine Antwort startet einen neuen Lauf der Session, wenn die Erlaubnis dafür vorliegt und kein anderer Lauf schreibt. Ohne Erlaubnis bleibt sie wie bisher sichtbar ausstehend (Q28).

## Tickets

Noch keine eigenen Tickets, sie entstehen nach dem Entwurf. Grundlage:

- `.scratch/agent-driven-interactions/issues/08-zustellung.md` (Nachprüfen)
- `.scratch/agent-driven-interactions/issues/10-rechte.md` (Nachprüfen)

## Änderungen

Noch kein Code. Voraussichtlich betroffen:

- `src/main/ports/interaction-reach.ts`: der Port und `NO_REACH`
- `src/main/ipc/plugins/interactions/parts.ts`: die Verdrahtung
- `src/main/interaction-mcp/delivery-resume.ts`: nimmt ausstehende Zustellungen wieder auf

## Prüfung

- [ ] `npm run check:fast`
- [ ] `node tests/e2e/run.mjs --affected`
- [ ] `npm run quality:change`
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet

## Von Hand prüfen

-

## Offen

- Wie wird die Erlaubnis für einen neuen Lauf erteilt, wie lange gilt sie, und wie wird sie widerrufen?
- Gilt das nur für native Sessions oder auch für Sessions im Terminal?
- Kann ein Anbieter eine Antwort in einen laufenden Auftrag geben (`push`)?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-interaktionsseiten-1847ee5 -->

## Kommentare

## Kommentare auf GitHub

- 2026-12-24 · Luis85 · **Zielarchitektur, Entwurf (G5 offen).** Plan: [zielarchitektur.md](https://github.com/MichaelKayos/Minimap/blob/be69ac9 ([Link](https://github.com/MichaelKayos/Minimap/pull/343#issuecomment-8028427052))

## Übergaben

### 2026-12-25 · Luis85

Freigegeben. Der Arbeitsstand ist gepusht (`c980a3643`), Stufe `ideation`; lokal liegt nichts mehr. Wer weitermacht, beginnt mit `claim-pr` und arbeitet zuerst `main` ein.
