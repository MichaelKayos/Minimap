---
stage: verify
---

# 56: Ausfallstrategien lokal durchspielen

**What to build:** Berechne eine Zeitachse aus Versuchsdauer, Wiederholungsanzahl und Pause. Erlaube Abbruch oder lokale Kopie als Alternative.

**Type:** task

**Blocked by:** 11, 42

**Status:** needs-triage

Plan: [E11, Q85](../specs/entscheidungen.md) · [Fachregeln](../specs/komponenten.md) · [Auftrag 56](../specs/uebergabe.md#auftrag-56) · [Prüfwege](../prototype/auswahlseiten/index.html#failure) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs failure` aus dem Projektordner. Die Produktprüfung nutzt lokale Fixtures und Test-Provider. Keine Importe aus .scratch im Produktcode. Registriere den Typ mit Eingabeschema, Antwortvertrag und Fehlerfällen für get_docs.

## Abnahmekriterien

- [x] Bei 800 ms Versuchsdauer, 250 ms Pause und Wiederherstellung ab 2.100 ms startet Versuch drei nach exakt 2.100 ms und endet nach 2.900 ms erfolgreich.
- [x] Tests prüfen den Grenzwert unmittelbar vor Erholung, leere Versuchsfolgen und ungültige Wartewerte mit synthetischen Daten.
- [x] Wechsel auf Abbruch oder lokale Kopie entfernt retries und pauseMs aus der Antwort. Keine echte Wartezeit, Netzverbindung oder Störung eines Dienstes.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `tests/unit/shared/interactions/quick/failure-timeline.test.ts:9` (Versuch drei 2.100 → 2.900 ms), `FailureBlock.test.ts:88`. 2 `failure-timeline.test.ts:32`, `:63`, `:69`, `:84`. 3 retries und pauseMs entfallen (`failure-view.node.test.ts:82`, `FailureBlock.test.ts:119`, `tests/unit/main/interaction-mcp/quick-failure.test.ts:62`), keine Zeitgeber und kein Netz (`FailureBlock.test.ts:115-116`). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
