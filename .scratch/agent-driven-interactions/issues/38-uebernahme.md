---
stage: verify
---

# 38: Geprüfte Dokumentänderungen übernehmen

**What to build:** Erweitere den Diff-Weg aus 16 auf Tickets, ADR, Konfiguration und Entscheidungsprotokoll. Prüfe nur temporäre Testprojekte.

**Type:** task

**Blocked by:** 19

**Status:** needs-triage

Plan: [Q45, E3, Q81](../specs/entscheidungen.md) · [Auftrag 38](../specs/uebergabe.md#auftrag-38) · [Fachregeln](../specs/fuehrung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Die Änderungsvorschau nennt Ziel und Fassung für jeden Dokumenttyp. Ohne Bestätigung bleibt das Original unverändert.
- [x] Bei konkurrierendem Stand wird die Änderung abgelehnt und der Entwurf bleibt erhalten.
- [x] Erneute Zustellung legt keinen doppelten Eintrag an. Unterbrochene Schreibvorgänge sind getestet.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `tests/unit/main/interaction-frame/document-adoption-kinds.test.ts` prüft für Ticket, ADR, Konfiguration und Entscheidungsprotokoll Art, Pfad und Fassung der Vorschau und das unveränderte Original, `GrillingAdoption.test.ts` (Stelle des Konfigurationsmitglieds, Lücke „38/1 Zeiger“ aus dem Review geschlossen); 2 konkurrierender Stand ergibt conflict, nichts geschrieben, Entwurf bleibt (gleiche Datei, alle vier Arten); 3 erneute Zustellung ohne doppelten Eintrag (`document-adoption-kinds.test.ts`), unterbrochenes Ersetzen, halb angelegte Konfiguration und liegengebliebene Temp-Datei in `document-adoption-io.test.ts`. Entscheidung aus dem Review (I7): `document-target.ts` sperrt Anweisungsdateien der Agenten auch in Windows-Schreibweise und unter `.minimap/` nur `extensions` und `extension-settings` wie `CORE_FOLDERS`; `.minimap/workflow.json` bleibt ausdrücklich erlaubt, die Anbieterliste ist selbst gewählt. Eine Sperre ganz `.minimap/` wäre eine Produktentscheidung. Keine Kriterien offen. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
