# 23: Spike: Zustellung des einen Servers `minimap` je Anbieter messen

**What to build:** Mit den echten CLIs messen, was [ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md) voraussetzt: `minimap` über `mcp_set_servers` bei Claude nativ (mit und ohne `--safe-mode`), über `--mcp-config` im Terminal, über `config.mcp_servers` bei Codex, dazu `tools/list_changed` und lange Aufrufe mit Abbruch an der lokalen Tür.

**Type:** research

**Status:** needs-triage

Plan: [ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md) · übernimmt die offenen Live-Prüfungen aus [20](20-claude-nativ-bekommt-minimap-per-mcp-config.md). Ergebnis unter `research/ein-server/`. Baut auf #280 (`feature/agenten-zugriff`) auf.

## Abnahmekriterien

- [ ] Claude nativ: Ein Turn mit `--strict-mcp-config`, leerer `--mcp-config` und `mcp_set_servers` mit genau `minimap` nennt `minimap` im `init` und ruft `view_show`, einmal ohne und einmal mit `--safe-mode`; das Token steht in keiner Befehlszeile. Geklärt, ob der MCP-Prozess `MINIMAP_AGENT_TOKEN` und `MINIMAP_AGENT_DOOR` aus der Umgebung des Turns erbt (dann trägt der Eintrag keinen Wert) oder der Eintrag sie in `env` braucht.
  - Prüfung: review · Aufzeichnung von `init` und Werkzeugaufruf je Fall im Ergebnis · manual
- [ ] Claude nativ: `permissions.allow` mit `mcp__minimap__*` (in `--settings`) lässt die Werkzeuge ohne Rückfrage laufen; `--tools` lässt die MCP-Werkzeuge stehen. *(aus 20, aufgegangen 2026-12-22)*
  - Prüfung: review · Aufzeichnung ohne Rückfrage im Ergebnis · manual
- [ ] Terminal: `claude --bg` mit eigener Datei für `--mcp-config` je Session bekommt `minimap`; geklärt, ob Claude Code `${VAR:-}` in `--mcp-config` erweitert oder die Datei das Token selbst tragen muss (wie heute `minimap-interactions`). *(aus 20, aufgegangen 2026-12-22)*
  - Prüfung: review · Messung je Variante im Ergebnis · manual
- [ ] Codex: `minimap` über `config.mcp_servers` in `thread/start` und `thread/resume` (Befehl, Argumente, `env` mit Token, `cwd`) kommt an, `mcpServerStatus/list` mit `serverName: "minimap"` nennt ihn verbunden; verglichen mit dem heutigen Weg über `-c … env_vars`.
  - Prüfung: review · Aufzeichnung mit isoliertem `CODEX_HOME` im Ergebnis · manual
- [ ] Geklärt, ob Claude Code und Codex `notifications/tools/list_changed` beachten (eine Operation verschwindet mitten in der Session) oder erst der nächste Turn die neue Liste sieht.
  - Prüfung: review · Messung je CLI im Ergebnis · manual
- [ ] Geklärt, ob die lokale Tür heute mehrere Aufrufe einer Verbindung nebeneinander und einen Abbruch trägt (Warten bis 30 s wie `wait_for_response`, MCP `notifications/cancelled`), und was am Rahmen (`door-frames.ts`) fehlt.
  - Prüfung: review · Fundstellen und Vorschlag im Ergebnis · manual

## Comments
