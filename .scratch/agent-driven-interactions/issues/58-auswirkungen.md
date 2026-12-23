---
stage: verify
---

# 58: Änderungsfolgen und Testumfang auswählen

**What to build:** Ermittle direkte und indirekte Verbraucher aus einem gerichteten Abhängigkeitsmodell und lasse den Nutzer Prüfbereiche auswählen.

**Type:** task

**Blocked by:** 42, 50

**Status:** needs-triage

Plan: [E11, Q85](../specs/entscheidungen.md) · [Fachregeln](../specs/komponenten.md) · [Auftrag 58](../specs/uebergabe.md#auftrag-58) · [Prüfwege](../prototype/auswahlseiten/index.html#impact) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs impact` aus dem Projektordner. Die Produktprüfung nutzt lokale Fixtures und Test-Provider. Keine Importe aus .scratch im Produktcode. Registriere den Typ mit Eingabeschema, Antwortvertrag und Fehlerfällen für get_docs.

## Abnahmekriterien

- [x] Breitensuche über eingehende uses-Kanten endet bei Zyklen. Mehrere Pfade zeigen die kürzeste Distanz. Fehlende Referenzen werden abgewiesen.
- [x] Wechsel vom Parser zum Dashboard entfernt nicht erreichbare Bereiche aus Ergebnis und Vorschau. Die Übermittlung benötigt mindestens eine gültige Auswahl.
- [x] Die Ausgabe trennt potenzielle Auswirkungen von bestätigten Fehlern. rootId und testIds starten keine Tests.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `tests/unit/shared/interactions/quick/impact.test.ts:32`, `:69`, `:83`. 2 `impact.test.ts:112`, `:118`, `impact-view.node.test.ts:64`, `:76`, `ImpactBlock.test.ts:87`. 3 nur „Möglicherweise betroffen“, Antwort genau rootId und testIds, startet keine Tests (`impact-view.node.test.ts:50`, `impact.test.ts:102`, `:199`). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
