# 18: Studio-Freigabe im Prozess für Ollama-Sessions

**What to build:** Eine Studio-Freigabe, die ohne `--mcp-config` und Pipe gilt: an die Session gebunden, lebendig, solange die Session lebt, damit `report_result` in der Schleife von Ollama erreichbar wird (G38, ollama-integration/10).

**Type:** task

**Blocked by:** design-studio/23

**Status:** needs-triage

[Spec](../spec.md) · [ADR 0029](../../../docs/adr/0029-ollama-als-eigener-anbieter.md) · [design-studio/24](../../design-studio/issues/24-studio-werkzeug-report-result.md)

## Abnahmekriterien

- [ ] Das Gateway (`src/main/studio/tool-gateway.ts`) stellt eine Freigabe aus, die gleich gebunden ist und ohne Einlösen und ohne offene Pipe als lebendig gilt; dieselben Prüfungen in `call` (`revoked`, `superseded`, `foreign-session`, `outside-environment`) gelten weiter.
- [ ] `StudioTool` (`src/main/studio/tool.ts`) merkt sich die Session wie beim Start im Terminal, braucht aber keinen MCP-Prozess (`host.server`); Schließen oder Archivieren der Session widerruft die Freigabe, eine neue ersetzt die alte.
- [ ] Nach einem Neustart stellt das Fortsetzen der Ollama-Session die Freigabe neu aus (wie `wake` für Claude), sonst bleibt `report_result` aus.
- [ ] `resultWay(session)` liefert für eine solche Session den Werkzeugweg.
- [ ] Unit-Tests für Gateway, Studio-Werkzeug und `minimapTools` mit einer Ollama-Session.

## Comments
- 2026-12-19, Orchestrator: Aus dem Review von ollama-integration/10 und dem Wunsch des Nutzers, den Studio-Werkzeugweg für Ollama nutzbar zu machen. Umfrage: Heute bindet nur `new-session.ts` (Start im Terminal) eine Freigabe, und `gateway.live()` braucht Pipe oder das Einlösefenster von 15 Minuten. Projektgröße, darum als Ticket statt im Polierdurchgang.
