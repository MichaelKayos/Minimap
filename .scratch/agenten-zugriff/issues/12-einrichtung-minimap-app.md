# 12: Einrichtung von `minimap` in Projektdateien

**What to build:** „Einrichten …“ und „Entfernen …“ der Gruppe „MCP-Server“ kennen `minimap` für `.mcp.json`, `.codex/config.toml` und `.gemini/settings.json`, nach ADR 0028.

**Type:** task

**Blocked by:** 02, 08, 14

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Der Eintrag ist nur HTTP, ohne Pfad und ohne Token: `http://127.0.0.1:${MINIMAP_MCP_PORT:-47615}/mcp/minimap`, `Authorization: Bearer ${MINIMAP_MCP_TOKEN}`, `X-Minimap-Folder: ${PWD}`; Codex mit `bearer_token_env_var`.
  - Prüfung: standard · Format-Tests für alle drei Dateien · manual
- [ ] Zustände *nicht eingerichtet*, *eingerichtet*, *abweichend* und die Gründe `entry-modified`, `file-changed`, `file-invalid` wie bei den anderen Servern.
  - Prüfung: standard · Bestehende Fälle um `minimap` erweitert · manual

## Comments
- 2026-12-24 (Entscheidung, Nutzer): Der Eintrag in den Projektdateien heißt `minimap-app`, nicht `minimap`; sonst startet Codex aus Minimap nicht (Messung in 23, X5).
