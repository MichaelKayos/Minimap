---
stage: build
---

# 02: Verbrauch je Session aus den Transkripten lesen

**What to build:** Ein reines Modul liest aus dem Transkript einer Session und ihrer Subagenten die Tokens je Modell, je Art und je Tag. Es liest stückweise weiter, wenn das Transkript wächst.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Je Session: Summen je Modell für Eingabe, Ausgabe, Cache schreiben (5 min und 1 h getrennt), Cache lesen und Server-Werkzeuge (Websuche, Abruf), dazu die Zahl der Antworten. Alles auch je Kalendertag (lokale Zeit).
- [ ] Je Session außerdem: Beginn und Ende (erster und letzter Zeitstempel), aus der letzten Zeile `cost-state` die gemeldeten Kosten gesamt und je Modell, die Laufzeit (`totalDuration`) und die Modellzeit (`totalAPIDuration`). Fehlt `cost-state`, sind gemeldete Kosten und Modellzeit leer und die Laufzeit kommt aus den Zeitstempeln, gekennzeichnet.
- [ ] Alle Summen zusätzlich je Provider und Anmeldung aus `api-request-route` (je Session), Modell (`message.model`) und Effort der Antwort. Weicht `requestedModel` ab, wird das angefragte Modell mitgeführt. Zeilen ohne Effort oder Provider zählen unter „unbekannt“.
- [ ] Jede `message.id` zählt einmal, auch wenn sie in mehreren Zeilen steht, und über alle Transkripte der Umgebung hinweg. Kopierte Zeilen einer Abzweigung (`requestSessionId` ≠ `sessionId`) werden übersprungen. Das prüfen Tests mit einer Antwort als Denk- und Werkzeugblock und mit einer Abzweigung (`--fork-session`).
- [ ] Subagenten (`subagents/agent-*.jsonl`) werden zur Session addiert und bleiben einzeln abrufbar. `toolUseResult.usage` und `totalTokens` des Agent-Werkzeugs werden nicht gelesen (nur letzte Antwort, sonst doppelt).
- [ ] Gelesen werden `input_tokens`, `output_tokens` (enthält `output_tokens_details.thinking_tokens`, nicht addieren), `cache_read_input_tokens`, `cache_creation.ephemeral_5m_input_tokens`/`ephemeral_1h_input_tokens` und `server_tool_use`; `usage.iterations` zählt nicht zusätzlich. Zeilen mit `message.model: "<synthetic>"` werden übersprungen. Verdichtungen aus `model-calls/calls.jsonl.record` werden nicht gelesen.
- [ ] Die Summe der Antworten und die gemeldeten Kosten aus `cost-state` stehen getrennt. `cost-state` enthält auch Verdichtungen und Hintergrundaufrufe und liegt darum höher; ein Test hält fest, dass der Leser die Differenz nicht ausgleicht. Bei einer Abzweigung (`derived-from` mit `via: "fork"`) wird die letzte `cost-state` des Ursprungs abgezogen, wenn er bekannt ist, sonst ist der Betrag als „enthält Ursprung“ gekennzeichnet.
- [ ] `cost-state` fehlt bei laufenden und abgebrochenen Sessions, weil Claude Code sie erst am Ende eines Laufs schreibt; erscheint sie später, wird sie übernommen. Die Modellzeit darf größer sein als die Laufzeit.
- [ ] Liest ab der letzten Stelle weiter (wie `transcripts.ts`), statt die Datei jedes Mal ganz zu lesen. Ein neu geschriebenes oder gekürztes Transkript liest das Modul ganz neu.
- [ ] Kaputte Zeilen, unbekannte Felder und Nachrichten ohne `usage` überspringt es ohne Fehler.
- [ ] Transkripte aus Git-Worktrees werden gefunden und dem Ordner zugerechnet: Eine Session gehört dazu, wenn ein `cwd` ihrer Zeilen in der Umgebung oder einem ihrer Git-Worktrees liegt, oder wenn `worktree-state.worktreeSession.originalCwd` dort liegt. Gesucht wird in den Projektordnern der Umgebung und ihrer Worktrees; geführt wird nach Session-ID, weil Transkripte beim Betreten oder Verlassen eines Worktrees umziehen.
- [ ] Unit-Tests mit Fixtures, kein echtes `~/.claude`. Das Modul hat keinen Bezug zu Electron.

## Comments

- 2026-12-19: Gebaut in Welle 1 (implement-feature), Commits `818c9648c`, `428eeb3c0`, `f17d9b2e4`, `7cd51cd94` auf `worktree-kosten-felder`. Prüfung am Ende.

- 2026-12-19: Triage für den Bau (implement-feature, PR #118): Kriterien nach Ticket 01 angepasst (Abzweigungen, Subagenten, Felder, `cost-state`, Worktrees). Lesen über `followLines` (`src/main/adapters/claude-data/follow-lines.ts`), reine Summen neben `src/shared/claude-data/transcript-lines.ts`.
