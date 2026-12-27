---
stage: verify
---

# 06: Minimaps MCP-Server und Inbox-Programm über den Startdienst

**What to build:** Der Weg `minimap.mcp-server` (`<app> --minimap-mcp-server=<art> --user-data-dir=…`) steht im Katalog und wird aus ihm zusammengesetzt; dazu `minimap.inbox` (`inbox --environment <pfad>`), sobald geklärt ist, wo Minimap diesen Aufruf baut.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `shared/mcp/server-switch.ts` nimmt den Aufruf aus dem Katalog; Argumente und Namen `MINIMAP_AGENT_TOKEN`/`_DOOR` sind `protocol`, `--ozone-platform=headless` nach System wie heute.
  - Prüfung: standard · Test gegen den heutigen Eintrag, `mcp-endpoint/agent-environment.test.ts` und `app/session-servers.test.ts` ohne Änderung der Erwartung grün · manual
  - Beleg: test · minimap.test.ts, minimap-recording.test.ts: Argumente je Art, Paket und Entwicklung, System wie aufgezeichnet · 7d8ee0892
- [x] Die Einträge, die Minimap in `--mcp-config` und in Projektdateien schreibt (ADR 0028), bleiben Byte für Byte gleich.
  - Prüfung: standard · Format-Test der Einträge · manual
  - Beleg: test · minimap-recording.test.ts: Einträge für --mcp-config und Codex -c byte-gleich zur Aufzeichnung · 7d8ee0892
- [x] Geklärt und in der Spec ergänzt, wo der Aufruf des Inbox-Programms entsteht: `src/main/adapters/inbox-stdio/launch.ts` liest nur seine Argumente (`inbox|provision --environment <pfad>`), das Inventar nennt keinen Start durch Minimap; startet Minimap es nicht selbst, ist nur der Eintrag für Clients ein Weg im Katalog.
  - Prüfung: review · Fundstelle im Code oder Begründung in der Spec · manual
  - Beleg: commit · spec.md (Wege, Migration, Offene Fragen): Inbox-Programm nur Eintrag für Clients und Inbox-Turns · c3bcd39c8
- [x] Die Vorschau dieser Wege zeigt Tokens nur gekürzt; `MINIMAP_AGENT_TOKEN`/`_DOOR` sind feste `env`-Einträge, eine Zusatzvariable mit diesem Namen ergibt `flag-locked`.
  - Prüfung: standard · Test der Vorschau · manual
  - Beleg: test · minimap.test.ts: Tokens secret, MINIMAP_AGENT_TOKEN/_DOOR als Zusatz flag-locked; preview.test.ts kürzt secret · 7d8ee0892

## Comments

- 2026-12-21 (Umsetzung, Writer): `minimap.mcp-server` und `minimap.inbox` stehen im Katalog (`src/shared/cli-calls/minimap.ts`, alle Einträge `protocol`, Werte je Aufruf `perCall`, kein `--help`); `mcpServerArguments` setzt aus dem Katalog zusammen, der Eintrag für Clients in `ipc/routes/inbox-access.ts` ebenso. Aufzeichnung vorher (`fixtures/cli-aufrufe/minimap-*`, `tests/unit/main/cli-calls/minimap-recording.test.ts`): Argumente je Art, Paket/Entwicklung und System, die Einträge für `--mcp-config` und Codex `-c`, der Eintrag des Inbox-Programms; alle Byte für Byte gleich. Fundstelle Inbox: Minimap startet das Programm nie selbst, baut den Aufruf aber an zwei Stellen für einen Client: `ipc/routes/inbox-access.ts` (Eintrag für Clients) und `claude-provider/turns.ts` `mcpArgs` (`--mcp-config` der Inbox-Turns, mit `MINIMAP_INBOX_TURN`); `provision` ruft Minimap nirgends auf. Die Stelle in `turns.ts` bleibt für `claude.turn` (03): dort `composeCall('minimap.inbox', {}, { values: inboxServerValues(cwd) })`. In der Spec ergänzt (Wege, Migration, Vorschläge). Die Projektdateien nach ADR 0028 nennen nur die URL des Endpunkts, keinen Aufruf: nichts zu ändern. Offen: `preview()` gibt es erst mit 08; geprüft sind `secret` an den Tokens und `flag-locked` für Zusatzvariablen und Zusatzargumente mit festen Namen.
- 2026-12-21 (Umsetzung, Writer): Nach dem Merge von `feature/cli-aufrufe` (8edb87575, mit 03) nimmt auch der Inbox-Server des Agenten-Turns den Weg `minimap.inbox`: `claude-provider/turns.ts` setzt ihn zusammen (`inboxServer`), `claudeTurnCall` (`shared/cli-calls/claude-runs.ts`) bekommt Programm und Argumente statt nur des Programms; ein Ordner, der sich nicht zusammensetzen lässt, ergibt `invalid-input` wie bisher. Die Aufzeichnungen `claude-turn/inbox*.json` und `minimap-*` sind unverändert grün; Spec-Zeile der Migration angepasst.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in 075d1cac9, c3bcd39c8, 713274c64, fb8f7c6c6, a001276bf. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 4 von 4; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Von Hand prüfen: Vorschau von `minimap.mcp-server` und `minimap.inbox` in der App: Tokens gekürzt (Kürzen ist nur auf Claude-Wegen getestet); Eintrag des Inbox-Clients mit einem Release von vorher vergleichen; Name `minimap autopilot` kann mit der SEA-CLI kollidieren (offen).
