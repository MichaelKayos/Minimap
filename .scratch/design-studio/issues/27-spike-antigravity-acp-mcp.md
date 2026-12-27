# 27: Spike: Antigravity ACP mit Studio-MCP live prüfen

**What to build:** Mit `agy acp` prüfen, ob `mcpServers` aus `session/new` und `session/resume` als Stdio-Server startet und die Studio-Werkzeuge ohne eigene Rückfrage freigibt (S4).

**Type:** research

**Blocked by:** —

**Status:** needs-triage

Bezug: [Spec](../spec.md), [Spike 06](../research/spikes/06-mcp-config.md)

## Abnahmekriterien

- [ ] `session/new` und `session/resume` mit Studio-MCP und Token je Start an einer echten Antigravity-Session gezeigt.
- [ ] Werkzeugfreigabe, Zahl der Serverstarts und zusätzlich geladene globale Server festgehalten.
- [ ] Entscheidung: Fähigkeit „MCP“ für Antigravity an oder aus.

## Comments

- 2026-12-12: angelegt nach den Spikes 03–07 (S4, Antigravity bis zur Live-Prüfung ohne Prüftab).
