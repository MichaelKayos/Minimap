# 20: Claude nativ: Server `minimap` über `--mcp-config` mit Token je Session

**What to build:** Claude nativ bekommt den Server `minimap` über `--mcp-config` mit dem Token je Session; abgespalten aus Ticket 11 (Kriterium 2), das auf die Entscheidung zu `--safe-mode` wartete.

**Type:** task

**Blocked by:** cli-aufrufe/03

**Status:** wontfix — aufgegangen in 23 und 27, 2026-12-22

## Abnahmekriterien

- [ ] Nach E9: Claude nativ bekommt `minimap` über `--mcp-config` mit Token je Session (wie „studio“); `--strict-mcp-config` bleibt, sonst nichts in der Konfiguration.
  - Prüfung: review · Test der Argumente in `request.ts` · manual

## Comments

- 2026-12-22 (Aufteilung, Orchestrator): Abgespalten aus [11](11-native-sessions-blick-und-werkzeuge.md), Kriterium 2. Gebaut: nur `minimap` in `--mcp-config` neben `--strict-mcp-config`, Werte als `${MINIMAP_AGENT_TOKEN:-}` und `${MINIMAP_AGENT_DOOR:-}`, `permissions.allow` `mcp__minimap__*`; der Test der Argumente in `tests/unit/main/adapters/claude-native/request.test.ts` besteht, belegt aber nicht, dass der Server ankommt.
- 2026-12-22 (Aufteilung, Orchestrator): Abhängigkeit `--safe-mode`: agentenwerkzeuge/01 (Spike in #115) zeigte, dass `--safe-mode` Server aus `--mcp-config` weglässt. Entscheidung des Nutzers (2026-12-21, Ticket 11): `--safe-mode` ist nur noch eine Einstellung `claudeSafeMode`, Vorgabe aus, mit Hinweis auf die Folgen; ist sie an, bekommt der Turn weder `minimap` noch ein Token. Das Ziel von agentenwerkzeuge/04 ist damit auf diesem Branch entschieden, aber die Aufrufe wandern jetzt in das Aufrufmodul auf `feature/cli-aufrufe` (PR #315, ADR 0045, Entwurf): `--safe-mode` ist dort der Richtlinien-Eintrag `safe-mode` (cli-aufrufe/02 für Chat und versiegelte Prüfung, 03 für die übrigen Wege, 08 für Probe und Kontingent). Bis #315 gemergt ist, ändert sich, wo `request.ts` die Argumente baut; darum erst danach den Test der Argumente an die neue Stelle legen und die Prüfung zu Ende bringen.
- 2026-12-22 (Aufteilung, Orchestrator): Offen, live zu prüfen (manual): ob Claude Code `${VAR:-}` in `--mcp-config` erweitert und ob `--tools` die MCP-Werkzeuge stehen lässt (nur für Codex gemessen, siehe [19](19-view-capture-bild-in-claude-code-messen.md) für die gemeinsame Messung mit Claude Code). Von Hand: Claude nativ mit `minimap` starten und `view_show` aufrufen.
- 2026-12-22 (Aufteilung, Orchestrator): Aufgegangen in [27](27-ein-zustellweg-je-anbieter.md) (Kriterium und Handprüfung) und [23](23-spike-zustellung-des-einen-servers.md) (offene Live-Prüfungen). Entscheidung des Nutzers vom 2026-12-22: `minimap-interactions` und `minimap` werden ein Server `minimap` ([ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md), Vorgeschlagen); Claude nativ bekommt ihn über stdin `mcp_set_servers` statt über `--mcp-config`, das wirkt auch unter `--safe-mode` und hält das Token aus der Befehlszeile. Der gebaute Stand (`minimap` in `--mcp-config`, Test in `request.test.ts`) bleibt, bis 27 ihn ersetzt.
