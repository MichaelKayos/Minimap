---
stage: verify
---

# 53: Startgründe kommen bei jedem Anbieter an

**What to build:** Ein Grund des Startdiensts bleibt bis zur Oberfläche derselbe, auf jedem Weg und bei jedem Anbieter (ADR 0045).

**Type:** task

**Blocked by:** 52

**Status:** ready-for-agent

Aus der Architekturprüfung vom 2026-12-23 (Befund durch Lesen, vor der Änderung ein roter Test).

## Einstiegspunkte (Stand 2c058952d)

- `src/main/app/call-host-parts.ts:16-21`, `src/main/adapters/codex/process.ts:159-162`, `codex/runtime.ts:90-91`, `codex/terminal.ts:56-64`, `gemini-provider/interactive.ts:27-28,174-179`, `gemini-provider/index.ts:100`, `src/main/app/aggregate-sessions.ts:188`, `claude-provider/background-turns.ts:29-33`.
- Auswertung der Turns: `src/main/autopilot/ticket-turn.ts:20-22`, `agent-inbox/delivery-turn.ts:51`, `providers/read-only-reply.ts:25`.

## Abnahmekriterien

- [x] `flag-unknown`, `flag-locked`, `too-large`, `program-missing` und `program-incompatible` erreichen Chat, Terminal und Turn von Codex und Antigravity mit ihrem Wort.
  - Beleg: test · codex/open-refusals.test.ts, codex/terminal.test.ts, gemini-provider/provider.test.ts, gemini-provider/turns.test.ts · 8937986f4
  - Prüfung: standard · Unit-Test je Weg und Grund · manual
- [ ] Workflow-Assistent, Studio und Inbox zeigen den Grund statt „fehlgeschlagen“; `too-large` erreicht auch die Rückfrage des Autopiloten (offen aus 20 #4).
  - Prüfung: standard · Unit-Test · manual
- [x] Keine festen englischen Meldungen in den Adaptern.
  - Beleg: befehl · Suche in den Adaptern: nur die Protokollantwort `Unsupported` (JSON-RPC, codex/rpc.ts) · 8937986f4
  - Prüfung: standard · Suche im Code · manual

## Comments

- 2026-12-23 (Übergabe zur Prüfung): gebaut in f5b07403c, 6b71eae22, 52da9e46f, d1574d77c, 1ace4735a, 79c2d6f00, 95a73af11, 80ee01250, 470c1c31d, 4e6f31d0c, 713907d47. Prüfung auf 8937986f4: CI grün (Lauf 51422134875); lokal `npm run check:push` und `npm run quality:change -- --base 0a9df5e24` grün, Lint-Regeln 1160 bestanden. E2E nur in der CI (Linux, betroffene Specs), nicht lokal. Abgehakt 2 von 3; Spalte und Status unverändert.
  - Kriterium 2 bleibt offen. Erfüllt: Workflow-Assistent, Studio und Inbox nennen den Grund (`read-only-reply.test.ts`, `workflows/assistant.test.ts`), ebenso eine freigegebene Entscheidung des Autopiloten, die nicht hinausging (`AutopilotTickets.test.ts`, neben „braucht dich“ und unter „Hängengeblieben“). Offen: Die Rückfrage des Autopiloten speichert den Grund, aber `AutopilotQuestionRuns` hat im Kern keine Umsetzung, nur die Attrappe der E2E-Tests; es gibt also keine Stelle, die ihn zeigt. Verpasst die App den Zustand „wartet auf Entscheidung“ eines Laufs ganz, steht der Grund nicht dort. Die Inbox sagt jetzt „Programm fehlt“; Codex meldet auch `program-incompatible`.
- 2026-12-23 (Nutzerentscheidung): Der offene Teil von Kriterium 2 ist in Folgeticket 57 verschoben (Rückfrage des Autopiloten, verpasster Zustand). Kriterium 2 bleibt nicht abgehakt; das Ticket steht in der Prüfspalte (`verify`).
