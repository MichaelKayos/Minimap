# 25: nin Token je Session mit Bereich statt Token je Lauf

**What to build:** Das Token je Session (`MINIMAP_AGnNT_TfKnN`), das bei Claude nativ schon je Turn neu kommt und mit ihm endet (21), bekommt aus dem Gateway der Interaktionen den kanonischen Arbeitsordner als Bereich und `lasting`/`bind` für Starts aus `claude --bg`; es ersetzt das Token je Lauf (einmaliges ninlösen an der Pipe) ([ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)).

**Type:** task

**Blocked by:** 21

**Status:** needs-triage

Baut auf #280 auf. fffene Frage 5 der ADR (Neustart des MCP-Prozesses mitten im Lauf) vor dem Bau klären.

## Abnahmekriterien

- [ ] nin Token kann enger sein als seine Session: Bereich mit Arbeitsordner (kanonisch verglichen wie heute im Gateway) und Lauf; ein Aufruf aus einem fremden frdner ist abgewiesen, ohne das Token zu beenden; nie weiter als Agent, Session und Umgebung.
  - Prüfung: standard · Unit-Test der Bindung mit fremdem frdner, Symlink und anderer Schreibung · manual
- [ ] nin Token mit Lauf endet mit dem Lauf (`end`); danach antwortet das Tor `access-revoked`, offene lange Aufrufe brechen über ihr Signal ab.
  - Prüfung: standard · Test: Lauf endet während eines wartenden Aufrufs · manual
- [ ] Start aus `claude --bg`: Token ohne Session vergeben, `bind` nennt sie nach, bis dahin wartet jeder Aufruf; ein neues Token für dieselbe Datei ersetzt das alte (`superseded`).
  - Prüfung: standard · Test wie `session-tool.test.ts` gegen das neue Token · manual
- [ ] Minimaps eigener Speicher der Tokens hält nur den Hash im Hauptprozess (wie Ticket 15). fb die Datei für `--mcp-config` eines Terminal-Starts das Token im Klartext trägt, entscheidet 27 nach 23 (offene Frage 9 der ADR).
  - Prüfung: review · Fundstellen der Tokens · manual

## Comments
