# 06: SP-04: Prüftab über `--mcp-config` je Start

**What to build:** Prüfen, ob eine vom Studio gestartete oder fortgesetzte Session über `--mcp-config` einen lokalen MCP-Server für den Prüftab bekommt, ohne globale oder Projekt-Konfiguration zu ändern (Q19).

**Type:** research

**Status:** resolved

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md); Konzept §8, §12 SP-04, ADR-B04.

## Abnahmekriterien

- [x] Start und Fortsetzen mit `--mcp-config` an einer echten `claude`-Session demonstriert.
- [x] Bindung an Session und Umgebung, Widerruf und Ablauf nachgewiesen; eine Session-ID aus der Tool-Eingabe genügt nicht.
- [x] Keine Datei unter `~/.claude` oder `.claude/` geändert.
- [ ] Dasselbe je Anbieter für Agenten-Sessions geprüft: Codex App Server und Antigravity ACP (N4, N15).
- [x] Entscheidung: Stufe 3 bauen oder entfallen lassen, je Anbieter.

## Comments

- 2026-12-12: Spike auf Branch `spike/design-studio-06`, Bericht [06-mcp-config.md](../research/spikes/06-mcp-config.md). Claude Code 2.1.346 (`-p` und `--bg`) und Codex CLI 0.175.0 (App Server) gelaufen; Bindung 21/21 Prüfungen ohne Modell; `settings.json`, `.claude/` und `~/.codex/config.toml` byte-gleich. Entscheidung (Spec S4, S10): Claude und Codex bauen, Antigravity entfällt bis zur Live-Prüfung. Eine `--bg`-Session behält ihre Start-Optionen; Fortsetzen mit Flags erzeugt eine Kopie.
- Kriterium 4 nur für Codex erfüllt; Antigravity ist hier nicht installiert, nur die Doku gelesen. Vor dem Bau von Ticket 20 offen: Wecken über `claude attach`, Verhalten bei fehlender Konfigurationsdatei, die vorgeschlagene Flag-Kombination des nativen Claude-Wegs. Zwei Codex-Threads des Spikes stehen im Codex-Verlauf. Der Spike-Code bleibt auf dem Branch.
