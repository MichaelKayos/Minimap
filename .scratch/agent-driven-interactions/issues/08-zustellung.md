---
stage: verify
---

# 08: Warteweisen und Zustellung wiederaufnehmen

**What to build:** Setze Zustellwiederholung, Ablauf und Korrekturen am Controller mit Fake-Uhr und Provider-Doubles um. Nutze dieselbe Ereignis-ID bis zur Bestätigung.

**Type:** task

**Blocked by:** 05

**Status:** needs-triage

Plan: [Q10, Q27–28, Q36–37, Q81](../specs/entscheidungen.md) · [Auftrag 08](../specs/uebergabe.md#auftrag-08) · [MCP und SDK](../specs/vertrag.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Alle drei Modi durchlaufen Neustart, Verbindungsabbruch und optionales Ablaufdatum. Fehlender Push zeigt ausstehende Zustellung.
- [x] Korrekturen verweisen auf das Original. Ein neuer Lauf startet ausschließlich mit gültiger Erlaubnis.
- [x] Nach Sessionende bleibt die Seite erhalten. Eine explizite Neuzuordnung überträgt keinen alten Auftrag stillschweigend.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: (1) `tests/unit/main/interaction-mcp/delivery-modes.test.ts` läuft für alle `WAIT_MODES` mit Fake-Uhr durch Neustart, Verbindungsabbruch und Ablauf (genau einmal, auch bei ausgeschalteter App); ausstehende Zustellung ohne Push in `delivery-resume.test.ts` und als Wort „Zustellung ausstehend“ in `DecisionsList.test.ts`. (2) Korrektur mit Verweis auf das Original in `delivery-modes.test.ts` („Korrekturen“); neuer Lauf nur mit Erlaubnis in `delivery-resume.test.ts` (`src/main/interaction-mcp/delivery-resume.ts`). (3) `tests/unit/main/interaction-mcp/handover-controller.test.ts`: Seite nach dem Sessionende, Neuzuordnung ohne Mitnahme ändert nichts, Mitnahme nur ausdrücklich mit derselben eventId. Entscheidungen: Ohne Reichweite meldet die Wiederaufnahme keinen Abonnenten an und liest keine Aufträge bei jeder Änderung (I11, B17). Bekannte Lücke: Bei Mitnahme bleibt der gespeicherte Empfänger des Auftrags der alte; die Zustellung an die neue Session ist im Test über einen Neustart belegt. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
