---
schema_version: 3
id: "pr-claude-agent-harness-freehand-a74e172"
title: "Epic Agent Harness mit Bereichen und Tickets"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-23T09:54:59.291Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/agent-harness-freehand-b64312"
base: "main"
worktree: ".claude/worktrees/claude-agent-harness-freehand-b64312"
created_at: "2026-12-18T08:45:21Z"
updated_at: "2026-12-23T13:19:39.181Z"
github:
  number: 115
  url: "https://github.com/MichaelKayos/Minimap/pull/115"
  node_id: "PR_kwDOWAAyNc8AAAABX-TRSQ"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "799c95c269729bc89bc68dd93cccce6407b655bb"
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
    passing: 19
    failing: 0
    pending: 6
    skipped: 19
    failing_names: []
  additions: 9820
  deletions: 478
  changed_files: 242
  commits: 100
  comments: 1
  closing_issues: []
  created_at: "2026-12-18T08:45:21Z"
  updated_at: "2026-12-23T13:19:35Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-23T13:19:39.181Z"
---

# Epic Agent Harness mit Bereichen und Tickets

`pr-claude-agent-harness-freehand-a74e172` · [#115](https://github.com/MichaelKayos/Minimap/pull/115) · Stufe: in-review

## Worum es geht

Sieben Verbesserungen an Autopilot, Workflows und Sicherheit, dazu die Grundsätze für den Umgang mit dem Harness der Agenten. Autopilot-Läufe haben jetzt eine Zeitgrenze, Autopilot und Workflows starten dasselbe Ticket nicht mehr doppelt, und Geheimnisse stehen nicht mehr im Klartext in Fehlerausgaben.

Der Plan ist mit allen Entscheidungen seit dem 18. Dezember abgeglichen: Das Epic „Agent Harness“ ist aufgelöst, der Bereich `agent-harness` bleibt als Ort der Grundsätze H1 bis H7.

## Tickets

- `.scratch/workflows/issues/28-ein-ticket-anspruch-fuer-autopilot-und-workflow-ausloeser.md`: Nachprüfen
- `.scratch/always-on-agents/issues/29-geheimnisse-in-der-fehlerausgabe-des-autopiloten.md`: Nachprüfen
- `.scratch/security/issues/12-umgebung-gestarteter-sessions-zwei-lecks.md`: Nachprüfen
- `.scratch/agent-inbox/issues/59-gemeinsame-funktion-fuer-zustellung-genau-einmal.md`: Nachprüfen
- `.scratch/laufgrenzen/issues/05-zeitgrenze-fuer-autopilot-laeufe.md`: Nachprüfen
- `.scratch/laufgrenzen/issues/04-zaehlprotokoll.md`: Nachprüfen
- `.scratch/workflows/issues/27-gemeinsames-schema-fuer-bestaetigung.md`: Nachprüfen
- `.scratch/session-templates/issues/13-knappe-vorlage-fuer-eigene-setups.md`: gebaut; Kriterium 3 wartet auf harness-evaluation/02

Neu für später: `native-agent-sessions/102` (Seite „Harness-Details“ umbenennen), `workflows/83` (Anspruch bei `ticket.*`-Ereignissen), `laufgrenzen/06` (Zählprotokoll auswerten). Zurückgestellt: `workflows/24`, `native-agent-sessions/101`. Überholt: `agentenwerkzeuge/03` und `04`.

## Änderungen

- **Zeitgrenze je Lauf** (`src/shared/autopilot/run-clock.ts`, `run-limit.ts`, `src/main/autopilot/time-limit.ts`): ab Werk 120 Minuten Arbeitszeit, Wartezeit zählt nicht. Sie gilt auch bei ausgeschaltetem Autopilot, solange ein Lauf arbeitet und ein Fenster offen ist. Ein Lauf auf *braucht dich* wird nicht gestoppt. Nach drei Grenzstopps in Folge hält der Autopilot an. CLI: `--time-limit`.
- **„Erneut starten“** funktioniert auch mit ungespeicherten Änderungen im Worktree; bei auseinandergelaufenem Branch lehnt es mit diesem Wort ab.
- **Ein Anspruch je Ticket** (`src/main/ports/ticket-claims.ts`): Autopilot und Ticket-Auslöser der Workflows fragen dieselbe Stelle, auch nach anderen Rechnern (ADR 0029) und einem Autopiloten ohne Fenster (ADR 0030).
- **Geheimnisse** (`src/shared/util/credentials.ts`): maskiert vor dem Schreiben und beim Lesen, ein Satz Muster für beide Masken.
- **Kennungen fremder Claude-Sessions** (`src/shared/cli-calls/foreign-session.ts`) erben gestartete Agenten nicht mehr; Anmeldungen bleiben.
- **Zählprotokoll** `autopilot-run-counts.json`: Wochensummen ohne Inhalte, noch ohne Anzeige.
- Gemeinsame Zustellfunktion der Inbox (`src/shared/util/delivery-receipt.ts`), Bestätigung der Workflows (`src/shared/workflows/confirmation.ts`), Vorlage „Knapp“.
- Doku: `docs/workflows.md`, `docs/user-flows.md`, `docs/architecture.md`, `GLOSSARY.md`, Specs. Budget des Einstiegs auf 896000 Bytes angehoben (`main`: 893600).

## Prüfung

- [ ] `npm run check:fast` (lokal nicht durchgelaufen: Arbeitsspeicher reicht nicht; die betroffenen Tests liefen einzeln, der Rest in der CI)
- [x] `node tests/e2e/run.mjs --affected` (in der CI unter Linux)
- [x] `npm run quality:change`: Exit 0, kein neuer Befund
- [ ] `CI grün` auf dem letzten Commit (Stand siehe Pull Request auf GitHub)
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet

Fünf unabhängige Reviews (Kriterien, Zusammenspiel, Projektregeln, Abgleich mit `main`, Korrekturen); alle schweren Befunde sind behoben.

## Von Hand prüfen

- Autopilot-Dialog: „an Grenze gestoppt · Zeit“ in Rot unter „Hängengeblieben“, mit „Erneut starten“
- Minimap aus einer Claude-Session starten, dort ein Terminal und eine Session mit `claude --bg` öffnen: `CLAUDE_CODE_SESSION_ID`, `CLAUDE_CODE_MESSAGING_SOCKET` und `CLAUDE_CODE_MESSAGING_TOKEN` fehlen in deren Umgebung
- Vorlage „Knapp“ im Vorlagendialog eines Tickets: wählbar und nicht vorgewählt

## Offen

- Schläft der Rechner während eines Laufs, zählt diese Zeit gegen die Grenze.
- Beginnen zwei Rechner gleichzeitig, können beide dasselbe Ticket starten (ADR 0029 nimmt das in Kauf). Auslöser auf allgemeine Ereignisse beanspruchen kein Ticket (`workflows/83`).
- #333 und #335 ändern teils dieselben Dateien; wer zuletzt gemergt wird, löst Konflikte.
- Nicht erkannt werden beim Maskieren unter anderem `--password x` und rein alphabetische Werte hinter `name:`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Übergaben

## Kommentare

- 2026-12-23 · Luis85 · Fortgesetzt: in-review, main gemergt und gepusht, danach Prüfung von Hand (laufgrenzen/05, security/12), Blocker: keine, Rückmeldung: noch nicht
- 2026-12-24 · Luis85 · main erneut gemergt (19 Konflikte, dazu #342 und #347), Gegenprobe zu security/12 wiederholt; Auftrag: bei grüner CI mergen
- 2026-12-24 · Luis85 · main nach #267 (mehrere-konten) gemergt, 14 Konflikte: Zeitgrenze und Kontolimit nebeneinander

## Kommentare auf GitHub

- 2026-12-19 · Luis85 · Hinweis aus dem Bereich `ollama-integration` (Draft-PR #126) für das Grilling agent-harness/01: ([Link](https://github.com/MichaelKayos/Minimap/pull/115#issuecomment-7862609261))
