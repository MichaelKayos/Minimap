---
schema_version: 3
id: "pr-feature-cli-aufrufe-offene-379492a"
title: "cli-aufrufe: Offene Fragen, Entscheidungen und Fehler nach #334"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-23T21:04:58.275Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/cli-aufrufe-offene-punkte"
base: "main"
worktree: ".claude/worktrees/feature-cli-aufrufe-offene-punkte"
created_at: "2026-12-23T21:04:58.275Z"
updated_at: "2026-12-24T02:10:14.926Z"
github:
  number: 348
  url: "https://github.com/MichaelKayos/Minimap/pull/348"
  node_id: "PR_kwDOWAAyNc8AAAABZl0B8Q"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "eb92cfe404ee3ed94247d81d812ab82949e90b89"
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
    passing: 33
    failing: 0
    pending: 0
    skipped: 8
    failing_names: []
  additions: 5630
  deletions: 1025
  changed_files: 168
  commits: 39
  comments: 0
  closing_issues: []
  created_at: "2026-12-23T21:05:04Z"
  updated_at: "2026-12-24T02:10:13Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-24T02:10:14.926Z"
---

# cli-aufrufe: Offene Fragen, Entscheidungen und Fehler nach #334

`pr-feature-cli-aufrufe-offene-379492a` · [#348](https://github.com/MichaelKayos/Minimap/pull/348) · Stufe: in-review

## Worum es geht

Nacharbeit zu #334: offene Fragen entschieden, vermutete Fehler nachgestellt und behoben, Reste aufgeräumt. Neu ist, dass ein Agent des Autopiloten den Nutzer über die Inbox fragen kann.

## Tickets

- `.scratch/agent-inbox/issues/13-orchestrator-fragen.md`: Rückfragen des Autopiloten; schließt `.scratch/erweiterungen/issues/40-port-autopilot-questions-der-inbox-pruefen-oder-entfernen.md` ein
- `.scratch/cli-aufrufe/issues/57`, `58`, `59`, `61`, `62`, `63`
- `.scratch/design-systems/issues/14-bug-alte-tokens-nach-ungueltigen.md`
- `.scratch/cli-aufrufe/issues/60`: wird nicht gebaut (Nutzerentscheidung)

## Änderungen

- **Rückfragen des Autopiloten:** Schreibt der Agent `**Frage:**` ins Ticket, erscheint die Frage in der Inbox, und der Lauf wartet. Die Antwort setzt dieselbe Session fort. „Zur Frage“ im Dialog „Autopilot“ führt hin. Ging eine Antwort sicher nicht hinaus, steht der Grund an der Frage.
- **Entscheidungsseiten:** Eine Freigabe kommt auch an, wenn ein Terminal die Session zeigt.
- **Codex:** Ein leerer Chat nimmt nach dem Wiederöffnen seine erste Nachricht an.
- **Variablen des Nutzers:** Sie gelten auch neben einem Alias der Login-Shell. Werte stehen nicht in der Prozessliste.
- **Aufrufe:** Eigene Server in der Quota-Abfrage zeigen ihre Folge. Die Namen der Modi richten sich nach dem Anbieter.
- **Design-System:** Ein überholter Versuch schreibt keine alten Tokens mehr.
- **Inbox:** Eine beendete Inbox behält keine Schreibsperre mehr.
- **Intern:** Die Bestätigung von `full` steht an einer Stelle statt an vier.

## Prüfung

- [x] `npm run check:push`
- [x] E2E der betroffenen Specs (CI)
- [x] `npm run quality:change`: kein Befund
- [x] `CI grün` auf `08114607d`, danach nur Tickets und PR-Akte
- [x] Echter Codex App Server 0.175.0: 7 von 7
- [x] Unabhängige Prüfung der Rückfrage: 12 Befunde, alle behoben
- [x] Voller Lauf mit macOS und Windows auf `eb92cfe40`; Ticket 61 dort mit echter zsh geprüft

## Von Hand prüfen

- Eine Rückfrage mit dem echten Claude, einmal ohne und einmal mit offenem Terminal der Session; bisher nur mit Ersatz-`claude` geprüft

## Offen

- Eine Antwort schließt ein offenes Terminal der Session, außer der Nutzer tippt oder hat dort einen Entwurf stehen
- Nach einer verlorenen Verbindung klickt der Nutzer im Codex-Chat weiterhin „Fortsetzen“
- cli-aufrufe 43, 44 und 64 sowie agenten-zugriff 23 bis 30 sind nicht Teil dieses PRs

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-cli-aufrufe-offene-379492a -->

## Kommentare
