---
schema_version: 3
id: "pr-feature-inbox-haengende-38eb653"
title: "Inbox: gescheiterte, abgelaufene und belegte Aufträge auflösen"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-22T17:35:24.660Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/inbox-haengende-auftraege"
base: "main"
worktree: ".claude/worktrees/feature-inbox-haengende-auftraege"
created_at: "2026-12-22T17:35:24.660Z"
updated_at: "2026-12-22T19:03:41.214Z"
github:
  number: 327
  url: "https://github.com/MichaelKayos/Minimap/pull/327"
  node_id: "PR_kwDOWAAyNc8AAAABZJQTLw"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "934c13d62538cca0c1f2a88e7eeb70c0b9816cf7"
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
    passing: 23
    failing: 0
    pending: 0
    skipped: 12
    failing_names: []
  additions: 993
  deletions: 220
  changed_files: 42
  commits: 6
  comments: 0
  closing_issues: []
  created_at: "2026-12-22T17:35:50Z"
  updated_at: "2026-12-22T19:03:39Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-22T19:03:41.214Z"
---

# Inbox: gescheiterte, abgelaufene und belegte Aufträge auflösen

`pr-feature-inbox-haengende-38eb653` · [#327](https://github.com/MichaelKayos/Minimap/pull/327) · Stufe: in-review

## Worum es geht

Koordinierte Inbox-Aufträge konnten hängen bleiben: Gescheiterte standen ohne Aktion dauerhaft in „Braucht dich“, der Anspruch externer Agenten lief nach 60 Sekunden mitten in der Arbeit ab, und ein unklarer Auftrag sperrte seinen Empfänger überall, ohne den Grund zu nennen. Jetzt lassen sie sich auflösen, verlängern und zuordnen.

## Tickets

- `.scratch/agent-inbox/issues/50-gescheiterte-auftraege-ohne-aktion.md` (Nachprüfen)
- `.scratch/agent-inbox/issues/51-anspruch-laeuft-waehrend-der-arbeit-ab.md` (Nachprüfen)
- `.scratch/agent-inbox/issues/52-belegter-empfaenger-ohne-grund.md` (Nachprüfen)
- Neu angelegt, nicht Teil dieses PRs: 53 bis 57 (needs-triage)

## Änderungen

- Gescheiterte Aufträge: erneut beauftragen, erledigen oder neu zuweisen, erreichbar über „Klären“ an der Zustellung (`jobs.ts`, `claim-ledger.ts`, `InboxJobDialog.vue`, `InboxMessageDeliveries.vue`). Der alte Anspruch startet nie erneut.
- `acknowledge` kennt die Phase `working` und `lease_ms`; `started` und `working` verlängern den Anspruch, ohne Angabe auf 15 Minuten (`claims.ts`, `mcp-tools.ts`, Skill und Anleitung).
- Aufgehaltene Aufträge zeigen den Grund `recipient-busy` mit Sprung zum belegenden Auftrag (`dispatch.ts`, `dispatch-plan.ts`).

## Prüfung

- [x] `npm run check:fast`: 17812 Tests bestanden, 5 Zeitüberschreitungen unter Last, die fünf Dateien bestehen einzeln
- [x] `node tests/e2e/run.mjs --affected`: 220 von 221 bestanden; `ticket-pruefen` scheiterte am Board, bevor die Inbox beteiligt ist, und bestand danach zweimal einzeln
- [x] `npm run quality:change`: kein neuer Befund
- [x] `CI grün` als Draft auf 934c13d62 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51132832452))
- [ ] `CI grün` auf dem letzten Commit: der volle Lauf startet mit „Ready for review“
- [x] Übrige Regeln aus `DEFINITION_OF_DONE.md` erfüllt

Neu: Journey „Ein gescheiterter Auftrag geht noch einmal an denselben Agenten, und er antwortet“. Ohne den Knopf „Klären“ scheitert sie.

## Von Hand prüfen

- „Klären“ an einer gescheiterten Zustellung, Darstellung in schmaler Breite
- Ein externer Agent mit echter Arbeitszeit über einer Minute

## Offen

- Nach „Als gescheitert abschließen“ aktualisiert sich die Zustellung erst beim nächsten Abgleich, spätestens nach 30 Sekunden.
- „Erneut beauftragen“ bleibt in derselben Kette; ist deren Limit abgelaufen, wartet auch der neue Auftrag.
- Ältere App-Versionen können Journale mit den neuen Zuständen vermutlich nicht lesen (nicht getestet).
- Geprüft nur mit der Ersatz-CLI, nicht mit echtem Claude Code.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-inbox-haengende-38eb653 -->

## Kommentare
