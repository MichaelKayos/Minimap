---
stage: verify
---

# 10: Rechte und Einstellungen je Umgebung verwalten

**What to build:** Ergänze die Aktivierung aus 02 um globale und lokale Einstellungen, widerrufbare Freigaben und geprüfte Dateikopien. Netz bleibt bis 35 gesperrt.

**Type:** task

**Blocked by:** 05

**Status:** needs-triage

Plan: [Q17, Q31–32, Q67, Q75, Q81](../specs/entscheidungen.md) · [Auftrag 10](../specs/uebergabe.md#auftrag-10) · [Rechte und Isolation](../specs/sicherheit.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Projekt überschreibt globale Präferenzen. Ein-/Ausschalten verändert keine Agentenkonfiguration dauerhaft.
- [x] Geprüfte Dateikopien respektieren Ablehnung, Einmalrecht und Widerruf. Direkte Netzzugriffe bleiben gesperrt.
- [x] Tests prüfen Zielwechsel, fremde Pfade und Wiederherstellung ohne alte Freigabe.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: (1) Umgebung überschreibt globale Vorgabe in beide Richtungen, `tests/unit/main/interaction-mcp/settings.test.ts`; Server nur je Lauf mit eigenem Token, ohne Datei und nach dem Lauf entzogen, `tests/unit/main/interaction-mcp/launch.test.ts` („Vorbereitung eines Laufs“). Ausschalten wirkt auf laufende Läufe, das Gateway prüft `enabled` (B27, 16ab71640). (2) Ablehnung, Einmalrecht und Widerruf in `tests/unit/main/interaction-frame/file-grants.test.ts`, Kopie je Instanz in `tests/unit/main/adapters/node-files/interaction-file-copies.test.ts`; keine `connect-src` im Gast in `tests/unit/shared/interactions/guest-package-files.test.ts`. (3) Zielwechsel, fremde Pfade (Verweis, harter Link) und Neustart ohne alte Freigabe in `file-grants.test.ts` und `interaction-file-copies.test.ts`. Entscheidungen: Terminal-Sessions (`--bg`) bekommen `minimap-interactions` nur zusätzlich per `--mcp-config` (Q96), die MCP-`instructions` bleiben auch dort (Q98); Interaktionen sind eine Kern-Erweiterung `interactions`, ohne Neustart schaltbar, Ausschalten fragt wie der Eingang. Netz über Freigaben folgt in 35; der Netz-Transport der App fehlt noch (66). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
