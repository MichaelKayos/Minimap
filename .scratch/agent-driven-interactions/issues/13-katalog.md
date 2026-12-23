---
stage: verify
---

# 13: Standardvorlagen und Suchwerkzeuge liefern

**What to build:** Implementiere Suche, Abruf und Instanziierung aus dem lokalen Katalog. Die elf Beispiele sind validierte Vorlagendaten. Ausführliche Quiz- und Berichtsfunktionen folgen in 28 und 30.

**Type:** task

**Blocked by:** 11, 12, 36, 37

**Status:** needs-triage

Plan: [Q2, Q42–43, Q68, E2, Q81](../specs/entscheidungen.md) · [Auftrag 13](../specs/uebergabe.md#auftrag-13) · [Fachregeln](../specs/fuehrung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Die zehn ursprünglichen Anwendungsfälle und das ergänzte Quiz sind mit lokalen Beispieldaten verfügbar und offline überprüft.
- [x] Suche, Lesen und Erstellen per MCP prüfen Version und Eingabedaten.
- [x] Empfehlungen nennen einen passenden Einsatzfall ohne Modellaufruf.
- [x] Suche nach Nutzerziel unterscheidet Entscheidungen, Quiz und Berichte. Das Agentenbeispiel nennt für jede Darstellung auch den Rückgabewert.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Elf Vorlagen offline geprüft (`tests/unit/shared/interactions/templates/templates.test.ts:17`, `:79`); `list_templates`, `get_template`, `create_from_template` prüfen Fassung und Daten (`tests/unit/main/interaction-mcp/catalog.test.ts:99`, `:129`, `:184`); Empfehlung nach Ziel mit Einsatzfall und Rückgabewert ohne Modellaufruf über `searchTemplates` (`src/shared/interactions/templates/search.ts:46`, `catalog.test.ts:46`, `:63`, `search.test.ts:29`). Offen aus der Gesamtreview, nicht bestätigt: B25, eine eigene Vorlage mit der ID einer App-Vorlage (`catalog.ts:84-90`). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
