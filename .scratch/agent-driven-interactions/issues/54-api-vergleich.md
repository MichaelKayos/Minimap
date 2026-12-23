---
stage: verify
---

# 54: API-Verträge und Verbraucher vergleichen

**What to build:** Stelle vorgegebene API-Änderungen samt betroffenen Verbrauchern gegenüber und frage den Migrationsweg ab.

**Type:** task

**Blocked by:** 37, 42

**Status:** needs-triage

Plan: [E11, Q85](../specs/entscheidungen.md) · [Fachregeln](../specs/komponenten.md) · [Auftrag 54](../specs/uebergabe.md#auftrag-54) · [Prüfwege](../prototype/auswahlseiten/index.html#api) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs api` aus dem Projektordner. Die Produktprüfung nutzt lokale Fixtures und Test-Provider. Keine Importe aus .scratch im Produktcode. Registriere den Typ mit Eingabeschema, Antwortvertrag und Fehlerfällen für get_docs.

## Abnahmekriterien

- [x] Entferntes Feld, geänderter Typ und neues optionales Feld sind im Fixture getrennt erkennbar. Unbekannte Verbraucher gelten nicht als Kompatibilitätsnachweis.
- [x] Der Nutzer kann bestehenden Vertrag, neue Version oder Vertagung wählen. Vorschau und Antwort enthalten dieselben changeIds, policy und note.
- [x] Der Vertrag bleibt unverändert. Kein Aufruf eines realen Endpunkts. Tests prüfen doppelte IDs und fehlende Auswahl.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 Fixture `fixtures/agent-driven-interactions/quick/api-kinds.json` (6106c160c), `tests/unit/renderer/src/interactions/api-view.node.test.ts:47`, `:66`, `tests/unit/shared/interactions/quick/api.test.ts:60`; die Arten stehen als Daten getrennt, der Code klassifiziert sie nicht selbst. 2 eine Funktion für Vorschau und Host (`src/shared/interactions/quick/api.ts:56-67`), `api.test.ts:91`, `:99`, `ApiBlock.test.ts:93`. 3 Vertrag unverändert, kein Endpunkt, doppelte IDs, fehlende Auswahl (`api.test.ts:123-146`, `tests/unit/main/interaction-mcp/quick-api.test.ts:40`, `ApiBlock.test.ts:90`, `:111`). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
