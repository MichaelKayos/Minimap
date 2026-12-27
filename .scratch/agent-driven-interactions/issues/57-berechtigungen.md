---
stage: verify
---

# 57: Rechtevorschläge pro Rolle prüfen

**What to build:** Biete eine zugängliche Matrix mit Rolle, Ressource und vorgeschlagener Aktion an. Die Matrix dient ausschließlich der Planung.

**Type:** task

**Blocked by:** 10, 37, 42

**Status:** needs-triage

Plan: [E11, Q85](../specs/entscheidungen.md) · [Fachregeln](../specs/komponenten.md) · [Auftrag 57](../specs/uebergabe.md#auftrag-57) · [Prüfwege](../prototype/auswahlseiten/index.html#access) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs access` aus dem Projektordner. Die Produktprüfung nutzt lokale Fixtures und Test-Provider. Keine Importe aus .scratch im Produktcode. Registriere den Typ mit Eingabeschema, Antwortvertrag und Fehlerfällen für get_docs.

## Abnahmekriterien

- [x] Jedes Feld hat eine eindeutige Beschriftung mit Rolle und Ressource. Vorgabe ist kein Zugriff. Sortieren erhält alle IDs.
- [x] Im Beispieldatensatz verlangt der Zugriff von Gästen auf Rohdaten eine Begründung. Fehlende, doppelte und fremde Zellen werden abgelehnt.
- [x] Das Ereignis enthält nur bestätigte Vorschläge. Ein Test belegt unveränderte tatsächliche Rechte und unveränderte Provider-Konfiguration.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `tests/unit/renderer/src/interactions/access-matrix-view.node.test.ts:43-90`, `AccessBlock.test.ts:68`, `:121`. 2 jeder Zugriff über „kein“ verlangt eine Begründung (strenger als das Beispiel, Befund 57/2), Gast→Rohdaten `tests/unit/shared/interactions/quick/access.test.ts:115`, fehlende, doppelte und fremde Zellen `:160`. 3 Ereignis nur mit bestätigten Vorschlägen, Rechte und Provider-Konfiguration bytegleich (`tests/unit/main/ipc/plugins/interactions/parts.access.test.ts:47`). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
