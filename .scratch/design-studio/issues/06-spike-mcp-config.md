# 06: SP-04: Prüftab über `--mcp-config` je Start

**What to build:** Prüfen, ob eine vom Studio gestartete oder fortgesetzte Session über `--mcp-config` einen lokalen MCP-Server für den Prüftab bekommt, ohne globale oder Projekt-Konfiguration zu ändern (Q19).

**Type:** research

**Status:** needs-triage

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md); Konzept §8, §12 SP-04, ADR-B04.

## Abnahmekriterien

- [ ] Start und Fortsetzen mit `--mcp-config` an einer echten `claude`-Session demonstriert.
- [ ] Bindung an Session und Umgebung, Widerruf und Ablauf nachgewiesen; eine Session-ID aus der Tool-Eingabe genügt nicht.
- [ ] Keine Datei unter `~/.claude` oder `.claude/` geändert.
- [ ] Dasselbe je Anbieter für Agenten-Sessions geprüft: Codex App Server und Antigravity ACP (N4, N15).
- [ ] Entscheidung: Stufe 3 bauen oder entfallen lassen, je Anbieter.

## Comments
