# 21: Token der Claude-Turns trägt die `sessionId`

**What to build:** Das Token der Turns von Claude nativ ist an die Session gebunden (`sessionId`), endet mit der Session und antwortet danach `access-revoked`; abgespalten aus Ticket 15 (Kriterium 1).

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Token je Session für Terminal-Sessions, Claude nativ und Codex, gebunden an `agentId`, `sessionId` und Umgebung; endet oder wechselt die Session, ist es ungültig (`access-revoked`).
  - Prüfung: standard · Test je Anbieter mit Fake-Session · manual

## Comments

- 2026-12-22 (Aufteilung, Orchestrator): Abgespalten aus [15](15-aufrufer-und-token-je-session.md), Kriterium 1. Stand zur Übergabe: Terminal (`agentSession`) und Codex sind an die Session gebunden (`tests/unit/main/agent-api/callers.test.ts`, `tests/unit/main/adapters/codex/process.test.ts`); die Turns von Claude nativ bekamen ihr Token je Turn ohne `sessionId` (`withPrintSessionTokens` in `src/main/mcp-endpoint/environment.ts`).
- 2026-12-22 (Aufteilung, Orchestrator): Laut Kommentar „Umsetzung, Writer“ in Ticket 15 vom 2026-12-21 ist das behoben: Jeder Turn nennt seiner Plattform die Session (`ClaudePrintOptions.agentSession`), `withPrintSessionTokens` bindet das Token daran, es endet mit dem Turn, ein altes antwortet `access-revoked`; die Kennung gibt Minimap selbst mit `--session-id` vor (`printArgs` in `src/main/adapters/claude-native/request.ts`). Tests: `tests/unit/main/mcp-endpoint/session-tokens.test.ts`, `tests/unit/main/adapters/claude-native/session-token.test.ts`. Es fehlen CI auf dem Commit und der Beleg je Anbieter, dann abhaken. Weiter offen aus Ticket 15: Das Token einer PTY überlebt `resume` und `clear` (endet mit der PTY); nach 4096 beendeten Tokens antworten die ältesten `no-caller`.
- 2026-12-22 (Prüfung, Orchestrator): Erfüllt: Das Kriterium ist im Ursprungsticket abgehakt, CI grün auf c25b1897c (https://github.com/MichaelKayos/Minimap/actions/runs/51082065132). Zum Schließen durch den Nutzer.
