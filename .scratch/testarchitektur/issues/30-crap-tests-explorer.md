# 30: CRAP: Tests für Explorer im Hauptprozess und Stores

**Früher:** `testing/73`, davor `codebase-quality/22`

**What to build:** Die 8 Funktionen des Explorers im Hauptprozess und in den Stores `explorer` und `editing` mit CRAP ab 30 sind von Tests abgedeckt, sodass fallow sie nicht mehr meldet.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `src/main/explorer/canvas-watch.ts` `check` (Zeile 102; zyklomatisch 10, kognitiv 11, Abdeckung geschätzt (partial), CRAP 31,6): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 42 % Abdeckung). Hinweis: Die Coverage kennt die Funktion als `check_2` (in Tests 18-mal aufgerufen), fallow ordnet sie wegen des zweiten `check` in derselben Datei nicht zu und schätzt. Ein neuer Test allein ändert den Wert nicht; einen der beiden Namen eindeutig machen und dann prüfen. Stand 2026-12-08: weiter gemeldet (Zeile 102; zyklomatisch 10, kognitiv 11, CRAP 31,6).
- [x] `src/main/explorer/open-entry.ts` `openEntry` (Zeile 70; zyklomatisch 10, kognitiv 11, Abdeckung 0 %, CRAP 110): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 42 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [ ] `src/main/explorer/save.ts` `describe` (Zeile 70; zyklomatisch 8, kognitiv 3, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 70; zyklomatisch 8, kognitiv 3, CRAP 72).
- [x] `src/main/explorer/watch.ts` `follow` (Zeile 63; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [x] `src/main/explorer/watch.ts` `read` (Zeile 102; zyklomatisch 8, kognitiv 8, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [x] `src/main/explorer/watch.ts` `showExplorerFolders` (Zeile 163; zyklomatisch 5, kognitiv 6, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [x] `src/renderer/src/stores/editing.ts` `confirmLeave` (Zeile 176; zyklomatisch 9, kognitiv 11, Abdeckung 35,7 %, CRAP 30,5): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [x] `src/renderer/src/stores/explorer.ts` `addFolder` (Zeile 36; zyklomatisch 9, kognitiv 9, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [ ] Verhalten unverändert: vorhandene Tests grün. Wo eine Funktion zum Testen zerlegt wird (Logik in eine `.ts`-Datei ziehen), bleibt ihr Verhalten gleich.
- [ ] Keine `fallow-ignore`-Kommentare und keine Ausnahmen in `.fallowrc.jsonc`.
- [ ] `npm run check` grün.

## Comments

Aus der Sichtung in Ticket quality/23 (`../research/fallow/crap-sichtung-2026-12-08.md`), Stand 1142c4c, Bereich Explorer und Canvas. Einordnung nach der Regel in 17: keine dieser Funktionen liegt über zyklomatisch 20 oder kognitiv 15, darum „Test ergänzen“.

Messen: `npm test` (schreibt `coverage/coverage-final.json`), dann `npm run quality -- health`. fallow meldet ab CRAP 30,0 (einschließlich); CRAP = CC² · (1 − Abdeckung)³ + CC. Bei 0 % ergibt zyklomatisch 5 genau 30, darum heißt das Ziel „unter 30“ statt „≤ 30“. Zeilen gelten für den Stand oben und können wandern.

Überschneidet sich mit Ticket testing/85 und 41: Tests, die dort entstehen, zählen hier mit, und umgekehrt.

2026-12-08, neu gemessen: `npm test` mit echter v8-Abdeckung, dann `npm run quality -- health`. Von den 8 aufgelisteten Funktionen werden 6 nicht mehr gemeldet (abgehakt), 2 weiter. Grund für die Verbesserung: Komponententests aus Ticket testing/83 und die Tickets 39–49, testing/85, testing/89, testing/96 und testing/97 sowie herausgezogene Logik; vor diesem Zweig meldete dieselbe Messung auf PR 20 noch 164 CRAP-Befunde, jetzt 65. Zeilennummern stammen aus der neuen Messung.
