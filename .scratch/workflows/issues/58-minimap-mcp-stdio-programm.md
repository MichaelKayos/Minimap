# 58: `minimap mcp`: stdio-Server der Agenten-API in der CLI

**What to build:** Die SEA-CLI `minimap` bekommt den Befehl `minimap mcp`, der `serveAgentApiOverStdio` (agenten-zugriff/14) als MCP-Server über stdio startet, ohne Electron und ohne laufende App. Codex, die Claude-App und andere Clients binden ihn als lokalen MCP-Server ein und erreichen alle Operationen mit `needsApp: false`.

**Type:** task

**Blocked by:** agenten-zugriff/14, agenten-zugriff/16

**Status:** ready-for-agent

Plan: [Workflows mit Agenten entwerfen](../specs/workflows-mit-agenten-entwerfen.md) · W8, W10 · O1 · Einstieg SEA-CLI aus agenten-zugriff/16, `serveAgentApiOverStdio` aus agenten-zugriff/14

## Abnahmekriterien

- [ ] `minimap mcp` spricht MCP über stdio und listet die Werkzeuge des Katalogs mit `needsApp: false`; Werkzeuge mit `needsApp: true` antworten ohne App mit ihrem Grund.
  - Prüfung: standard · Test mit einem MCP-Client über stdio · manual
- [ ] Der Befehl startet ohne Electron und ohne laufende App in unter einer Sekunde.
  - Prüfung: standard · Test im Projekt `node-io` · manual
- [ ] Läuft die App, nimmt derselbe Aufruf denselben Weg durch das Tor wie über die lokale Tür; die Antwort ist gleich.
  - Prüfung: review · Test mit und ohne App · manual
- [ ] Die Doku nennt die Einträge für Codex und Claude Code; Minimap schreibt sie nicht von selbst (ADR 0028).
  - Prüfung: review · Doku · manual

## Comments

20.12.2026 · Aus 54 abgespalten (Abstimmung mit agenten-zugriff: dort nur die Funktion, kein Programm).

20.12.2026 · Übergabe an den Autopilot.
