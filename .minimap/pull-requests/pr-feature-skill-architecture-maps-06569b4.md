---
schema_version: 3
id: "pr-feature-skill-architecture-maps-06569b4"
title: "Skills für Zielarchitektur und Architekturkarten"
stage: "in-development"
claim:
  status: "claimed"
  since: "2026-12-23T20:44:42.449Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/skill-architecture-maps"
base: "main"
worktree: ".claude/worktrees/feature-skill-architecture-maps"
created_at: "2026-12-23T20:44:42.449Z"
updated_at: "2026-12-23T20:44:52.849Z"
github:
  number: 347
  url: "https://github.com/MichaelKayos/Minimap/pull/347"
  node_id: "PR_kwDOWAAyNc8AAAABZlc_aw"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "91be3f91f12ac3c182accad512e8cd25f533ba3f"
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
    passing: 0
    failing: 0
    pending: 0
    skipped: 0
    failing_names: []
  additions: 784
  deletions: 1
  changed_files: 16
  commits: 2
  comments: 0
  closing_issues: []
  created_at: "2026-12-23T20:44:49Z"
  updated_at: "2026-12-23T20:44:52Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-23T20:44:52.849Z"
---

# Skills für Zielarchitektur und Architekturkarten

`pr-feature-skill-architecture-maps-06569b4` · [#347](https://github.com/MichaelKayos/Minimap/pull/347) · Stufe: in-development

## Worum es geht

Die Zielarchitektur war über `docs/review/spec.md`, ADRs und Pläne verteilt und teils überholt. Sie steht jetzt an einer Stelle, im Abschnitt „Zielarchitektur“ von `docs/architecture.md`, auf vier Ebenen mit Stand, Weg dorthin und offenen Fragen. Zwei Skills halten sie aktuell und zeichnen Architekturkarten.

## Tickets

- `.scratch/kern-und-ports/issues/08-schnitt-des-ordners-git.md`: offen, Entscheidung „teilen“ als Kommentar
- `.scratch/architecture/issues/116-grilling-live-zugriff.md`: offen, Entscheidung „nur die Agenten-API“ als Kommentar

## Änderungen

- `docs/architecture.md`: neuer Abschnitt „Zielarchitektur“ (Umfeld, Prozesse, Schichten, Querschnitte)
- `docs/adr/0020-agent-provider.md`: Nachtrag, Sessions bleiben in JSON, nach architecture/166 wechseln nur die Verläufe zu SQLite
- `.claude/skills/target-architecture/`: ermittelt das Ziel mit dem Nutzer, entwickelt es weiter und zeichnet es; `drift.mjs` nennt, was sich seit dem geprüften Stand geändert hat
- `.claude/skills/architecture-maps/`: Karten für Systemkontext, Wege und Soll/Ist mit Hotzones
- `AGENTS.md`: Verweis auf den Abschnitt und den Skill

## Prüfung

- [x] `npm run check:fast`: bestanden, vor der letzten Korrektur an `shot.mjs`
- [ ] `node tests/e2e/run.mjs --affected`: nicht gelaufen, kein Code der App geändert
- [x] `npm run quality:change`: kein neuer Befund
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet

`npm run check:push` scheiterte einmal an ESLint (`no-undef` in `shot.mjs`). Das ist behoben, ESLint über beide Skill-Ordner ist danach grün; die übrigen Prüfungen des Laufs waren bestanden.

## Von Hand prüfen

- Stimmen die Aussagen im Abschnitt „Zielarchitektur“, besonders die Spalte „Heute“?
- Einen der Skills in einer frischen Session aufrufen

## Offen

- Das Interview von `target-architecture` ist noch nicht erprobt.
- Richtung zwischen Vertrag und Domäne (geteilte-domaene/04) und Richtungen der drei Git-Funktionen (kern-und-ports/08)
- Für die Umstellung der Verläufe auf SQLite gibt es kein Ticket.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-skill-architecture-maps-06569b4 -->

## Kommentare
