# 29: Gemerkte Bereiche bleiben erhalten: `sidebarTabs`, `ribbonOrder` und `ribbonHidden`

**What to build:** Ein gemerkter Bereich, den keine Erweiterung mehr anmeldet, bleibt im gespeicherten Wert, zeigt keinen Knopf und kommt mit seiner Erweiterung wieder.

**Type:** task

**Blocked by:** 21, 39

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 2 · Entscheidungen 18, 50, 95, 104

**Anforderungen:** A10, A21

**Geteilte Dateien:** `src/shared/settings.ts`.
**Wartet auf:** app-rahmen/134 aus Pull Request #369 und den Abgleich danach: Das Ticket zieht `sidebarTabs` aus `settings.json` um; dieses Ticket öffnet das Schema am neuen Ort. `ribbonOrder` ist eine Einstellung; hat app-rahmen/120 sie beim Bau schon zur Definition gemacht, öffnet dieses Ticket das Schema dort (Entscheidung 76).


## Abnahmekriterien

- [ ] Das Schema für `sidebarTabs`, `ribbonOrder` und `ribbonHidden` in `src/shared/settings.ts` nimmt unbekannte Bereiche mit gültiger Form an (ein Name oder `<id>.<bereich>`) und gibt sie unverändert zurück; andere Formen fallen weiter weg. Das abgelöste `sessions` fällt aus `ribbonOrder` und `ribbonHidden` weg, in `sidebarTabs` liest es sich weiter wie heute; der Hauptprozess speichert weiter nur.
  - Prüfung: critical · Unit-Test: Lesen und Schreiben mit einem unbekannten Bereich verliert nichts · test
- [ ] Ein unbekannter Bereich zeigt keinen Knopf im Ribbon und keinen Reiter; nach dem Einschalten seiner Erweiterung steht er an seinem alten Platz.
  - Prüfung: standard · Unit-Test der Reihenfolge vor und nach dem Anmelden · test
- [ ] Ein gespeicherter Stand von vor der Änderung liest sich unverändert.
  - Prüfung: critical · Unit-Test mit einem Stand aus `fixtures/` · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen, dazu die Ausnahmen unten (Entscheidung 95).
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile außer den genannten · manual

Ausnahmen von der Testregel:

- `tests/unit/shared/settings.test.ts`, Zeilen 248, 263 bis 268, 280 und 290 bis 294, und `tests/unit/main/settings/settings.test.ts`, Zeile 151: Sie prüfen, dass ein unbekannter Bereich ohne Punkt (`fremd`, `probe`, `board`, `unbekannt`) wegfällt; A10 verlangt, dass er bleibt. Bereiche mit Punkt bleiben schon heute. Zeilen nach dem Stand `76be9f239`, beim Bau neu abgleichen.

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, nachgezogen mit den Entscheidungen 95 bis 110 (dritte Prüfung, Ticket 15).
- 2026-12-25, nachgezogen mit den Entscheidungen 112 bis 118 (Nachprüfung, Ticket 15).
