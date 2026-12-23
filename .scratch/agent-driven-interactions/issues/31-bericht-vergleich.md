---
stage: verify
---

# 31: Prüfstände vergleichen und Folgeauftrag vorbereiten

**What to build:** Vergleiche zwei Berichtsstände und erzeuge aus der bewussten Auswahl einen überprüfbaren Ticketentwurf über den Schreibweg aus 38.

**Type:** task

**Blocked by:** 30, 38

**Status:** needs-triage

Plan: [E3, Q45, Q81](../specs/entscheidungen.md) · [Auftrag 31](../specs/uebergabe.md#auftrag-31) · [Fachregeln](../specs/fuehrung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Ein Vergleich trennt neu, unverändert, nachweislich behoben, nicht erneut geprüft und nicht mehr nachweisbar. Unterschiedliche Prüfumfänge werden benannt.
- [x] Filterwechsel verlieren keine Auswahl oder Anmerkung. Die Vorschau zeigt auch gewählte, derzeit ausgeblendete Befunde.
- [x] Abbruch, veralteter Stand und doppelter Versand erzeugen keine ungewollte Datei. Die bestätigte Fassung ist im Verlauf nachvollziehbar.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `src/shared/interactions/report-compare.ts`, `tests/unit/shared/interactions/report-compare.test.ts` (fünf Zustände, unterschiedliche Prüfumfänge) und `ReportFollowUp.test.ts` („Nur im früheren Stand geprüft“); 2 Auswahl und Anmerkung je Befund-ID in `ReportBlock.vue`, Vorschau enthält ausgeblendete gewählte Befunde (`ReportFollowUp.test.ts`, `report-picks.node.test.ts`); 3 `src/main/interaction-frame/report-followup.ts`, `tests/unit/main/interaction-frame/report-followup.test.ts` (Abbruch schreibt nichts, veralteter Datei- oder Berichtsstand ergibt conflict, doppelter Versand auch mit neuer eventId ohne zweite Datei, Ereignis `report_ticket` mit Fassung und Revision). Review-Befunde A13 (Ereignis scheitert nach dem Schreiben) und A14 (`failed` in `ReportCompare.vue`) behoben. Nach Nutzerentscheidung sind die Knöpfe des Folgeauftrags (`ReportTicket.vue`) gesperrt, wenn ein anderes Fenster die Frage zeigt (`ReportFollowUp.test.ts`); Auswahl und Anmerkung bleiben dabei bearbeitbar. Keine Kriterien offen. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
