# 33: CRAP: Tests für den Terminals-Store (Menü, Dialoge, Start)

**Früher:** `testing/77`, davor `codebase-quality/26`

**What to build:** Die 8 Funktionen im Terminals-Store ab `showMenu` (Menü, Dialoge, Start im Hintergrund, Fortschritt, Ende) mit CRAP ab 30 sind von Tests abgedeckt, sodass fallow sie nicht mehr meldet.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `src/renderer/src/stores/terminals.ts` `showMenu` (Zeile 917; zyklomatisch 8, kognitiv 7, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [x] `src/renderer/src/stores/terminals.ts` `choose` (Zeile 934; zyklomatisch 5, kognitiv 5, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [ ] `src/renderer/src/stores/terminals.ts` `startInBackground` (Zeile 1017; zyklomatisch 8, kognitiv 7, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 1017; zyklomatisch 8, kognitiv 7, CRAP 72).
- [ ] `src/renderer/src/stores/terminals.ts` `confirmNewSession` (Zeile 1043; zyklomatisch 6, kognitiv 2, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 1043; zyklomatisch 6, kognitiv 2, CRAP 42).
- [ ] `src/renderer/src/stores/terminals.ts` `changeTyped` (Zeile 1064; zyklomatisch 8, kognitiv 9, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 1064; zyklomatisch 8, kognitiv 9, CRAP 72).
- [x] `src/renderer/src/stores/terminals.ts` `openDialogNow` (Zeile 1170; zyklomatisch 5, kognitiv 3, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [ ] `src/renderer/src/stores/terminals.ts` `showProgress` (Zeile 1207; zyklomatisch 7, kognitiv 7, Abdeckung 0 %, CRAP 56): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 23 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 1207; zyklomatisch 7, kognitiv 7, CRAP 56).
- [x] `src/renderer/src/stores/terminals.ts` Pfeilfunktion `api.terminal.onExit(…)` (Zeile 1243; zyklomatisch 7, kognitiv 9, Abdeckung 13,3 %, CRAP 38,9): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 23 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [ ] Verhalten unverändert: vorhandene Tests grün. Wo eine Funktion zum Testen zerlegt wird (Logik in eine `.ts`-Datei ziehen), bleibt ihr Verhalten gleich.
- [ ] Keine `fallow-ignore`-Kommentare und keine Ausnahmen in `.fallowrc.jsonc`.
- [ ] `npm run check` grün.

## Comments

Aus der Sichtung in Ticket quality/23 (`../research/fallow/crap-sichtung-2026-12-08.md`), Stand 1142c4c, Bereich übriger Code. Einordnung nach der Regel in 17: keine dieser Funktionen liegt über zyklomatisch 20 oder kognitiv 15, darum „Test ergänzen“.

Messen: `npm test` (schreibt `coverage/coverage-final.json`), dann `npm run quality -- health`. fallow meldet ab CRAP 30,0 (einschließlich); CRAP = CC² · (1 − Abdeckung)³ + CC. Bei 0 % ergibt zyklomatisch 5 genau 30, darum heißt das Ziel „unter 30“ statt „≤ 30“. Zeilen gelten für den Stand oben und können wandern.

Überschneidet sich mit Ticket 45: Tests, die dort entstehen, zählen hier mit, und umgekehrt.

2026-12-08, neu gemessen: `npm test` mit echter v8-Abdeckung, dann `npm run quality -- health`. Von den 8 aufgelisteten Funktionen werden 4 nicht mehr gemeldet (abgehakt), 4 weiter. Grund für die Verbesserung: Komponententests aus Ticket testing/83 und die Tickets 39–49, testing/85, testing/89, testing/96 und testing/97 sowie herausgezogene Logik; vor diesem Zweig meldete dieselbe Messung auf PR 20 noch 164 CRAP-Befunde, jetzt 65. Zeilennummern stammen aus der neuen Messung.
