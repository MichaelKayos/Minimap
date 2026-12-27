# 54: Agenten-API: Bereich `workflows`

**What to build:** Der Katalog der Agenten-API (ADR 0034) bekommt `workflows.list`, `show`, `validate`, `render`, `draft.create`, `draft.change`, `draft.discard`, alle mit `needsApp: false`. Ohne App arbeiten sie auf dem Projektordner des Aufrufers; sie haben die Zugriffsklasse `files` mit Pfadbereich `.minimap/workflows/`, sodass das Tor Aufrufer und Bereich prüft, aber keine Freigabe verlangt, mit und ohne App gleich.

**Type:** task

**Blocked by:** 51, 52, 53, agenten-zugriff/06, agenten-zugriff/14, agenten-zugriff/16

**Status:** ready-for-agent

Plan: [Workflows mit Agenten entwerfen](../specs/workflows-mit-agenten-entwerfen.md) · W5, W7, W8, W11 · Einstieg `src/shared/agent-api/` (Katalog), `src/main/agent-api/` (Handler), CLI und stdio-Server aus agenten-zugriff/14 und /16

## Abnahmekriterien

- [ ] Jede Operation steht einmal im Katalog mit Schemas, Gründen, Stufe, Wirkung und `needsApp: false`; MCP-Werkzeug und CLI-Befehl werden daraus abgeleitet.
  - Prüfung: standard · Registertest des Katalogs · manual
- [ ] `workflows.show` liefert Gliederung (Schritte in Flussreihenfolge mit Typ, Rolle, Skill oder Befehl, Wegen, Bedingungen), Definition, Befunde und Revision.
  - Prüfung: standard · Unit-Test · manual
- [ ] `workflows.render` liefert am MCP-Gesicht `type: "image"`, an der CLI eine Datei oder stdout.
  - Prüfung: standard · Test beider Gesichter · manual
- [ ] `draft.change` mit veralteter Revision liefert `revision-changed`; `draft.discard` lehnt veröffentlichte Fassungen ab.
  - Prüfung: standard · Unit-Test · manual
- [ ] Ohne laufende App funktionieren alle Operationen über die CLI; mit und ohne App ist die Antwort gleich, ein Aufruf außerhalb des Projektordners liefert `outside-scope`.
  - Prüfung: review · E2E-Journey mit und ohne App · manual
- [ ] Schreibende Operationen erreichen nur Dateien unter `.minimap/workflows/` des Projekts; ein Pfad außerhalb ist ein Grund.
  - Prüfung: review · Unit-Test mit Pfadversuchen · manual

## Comments

20.12.2026 · Aus dem Wunsch „Workflows mit Agenten entwerfen“; abgestimmt mit agenten-zugriff (Session „Agent access to Minimap“). Offen vor dem Bau: O1 (Zugriff ohne App, mit agenten-zugriff abzustimmen). Prüftiefen sind Vorschläge.

20.12.2026 · Antwort von agenten-zugriff: Zugriffsklasse `files` statt Stufe „Entwerfen“; Bild als `McpImage` aus `src/shared/mcp/tool-content.ts`; `revision-changed` in den `reasons` der Operation, Fehlercode der CLI „Konflikt“ (O1); `minimap mcp` in der SEA-CLI ist abgespalten nach [58](58-minimap-mcp-stdio-programm.md). Zu lesen nach dem Merge: `define-operation.ts`, `catalog.ts`, `mcp-face.ts`, `docs/howto/neue-operation-der-agenten-api.md`. Use case 8 dort im Rückstand (`da2472c0c`).

20.12.2026 · Grilling: Empfehlungen O1–O5 angenommen. O1 entschieden: Zugriffsklasse `files` ohne Freigabe; die CLI meldet `revision-changed` mit eigener Fehlerklasse „Konflikt“ (an agenten-zugriff/16 weitergeben).

20.12.2026 · Übergabe an den Autopilot.
