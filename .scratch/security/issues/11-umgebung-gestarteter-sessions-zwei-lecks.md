# 11: Umgebung gestarteter Sessions: zwei Lecks

**What to build:** Zwei Lecks in der Umgebung, die Minimap gestarteten Sessions mitgibt, schließen: `MINIMAP_MCP_TOKEN` fehlt als Geheimnis im Katalog, und `claudeEnvironment` lässt Kennungen fremder Claude-Sessions durch.

**Type:** task

**Status:** needs-triage

[laufgrenzen/02](../../laufgrenzen/issues/02-umgebung-und-isolation.md) · [Ergebnis der Recherche](../../laufgrenzen/research/umgebung/ergebnis.md) (Abschnitt 2, Stand `main` @ b81bb1bce) · `src/shared/env-catalog.ts` (architecture/119)

## Befund

1. **`MINIMAP_MCP_TOKEN` fehlt als Geheimnis.** `ENV_HANDOFFS` (`src/shared/env-catalog.ts:62-83`) führt die Variablen, die Minimap Kindprozessen setzt, mit `secret`: `MINIMAP_INBOX_CLIENT`, `MINIMAP_INBOX_TURN`, `MINIMAP_STUDIO_TOKEN`. `MINIMAP_MCP_TOKEN` und `MINIMAP_MCP_PORT` fehlen, obwohl jede Session sie bekommt (`src/main/mcp-endpoint/environment.ts:18-36`, `src/main/app/compose.ts:114`). `claudeEnvironment` und `shellEnvironment` entfernen keine `MINIMAP_*`-Namen, ein im Terminal einer Session gestartetes Werkzeug erbt den Token.
2. **`claudeEnvironment` lässt Kennungen durch.** Es entfernt nur `CLAUDECODE` und `CLAUDE_CODE_ENTRYPOINT` (`win32-launch.ts:184-185`). `CLAUDE_CODE_SESSION_ID`, `CLAUDE_CODE_MESSAGING_SOCKET` und `CLAUDE_CODE_MESSAGING_TOKEN` gehen weiter, wenn Minimap aus einer Claude-Code-Session gestartet wurde; Terminal-Sessions, `claude --bg` und der Autopilot erben Kennung, Socket und Token der Nachrichtenverbindung. Die nativen Filter (`printEnvironment`, `planEnvironment`) lassen sie schon weg. Ob Claude Code die Variablen im Kind auswertet, ist nicht geprüft.

## Abnahmekriterien

- [ ] `MINIMAP_MCP_TOKEN` steht in `ENV_HANDOFFS` als Geheimnis (`secret`), und alles, was den Katalog für Maskierung oder Filter nutzt, behandelt ihn so. Ob `MINIMAP_MCP_PORT` dazugehört, ist im Ticket vermerkt.
  - Prüfung: standard · Unit-Test des Katalogs und des Filters · manual
- [ ] `claudeEnvironment` entfernt `CLAUDE_CODE_SESSION_ID`, `CLAUDE_CODE_MESSAGING_SOCKET` und `CLAUDE_CODE_MESSAGING_TOKEN`, auf jeder Plattform. Anmeldung beim Anbieter und Minimaps eigener MCP-Endpunkt (Zusätze nach dem Filter) funktionieren weiter.
  - Prüfung: review · Unit-Test je Plattform-Zweig, Gegenprobe an Terminal und `claude --bg` · manual
- [ ] Ein Test belegt für beide Lecks, dass sie vorher bestanden und nachher geschlossen sind.
  - Prüfung: standard · Unit-Test zuerst rot, dann grün · manual

## Comments
