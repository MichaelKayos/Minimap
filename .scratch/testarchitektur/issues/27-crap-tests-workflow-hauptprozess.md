# 27: CRAP: Tests für das Workflow-Board im Hauptprozess

**Früher:** `testing/70`, davor `codebase-quality/19`

**What to build:** Die 5 Funktionen des Workflow-Boards im Hauptprozess (Einstellungen, Wächter, IPC-Routen) mit CRAP ab 30 sind von Tests abgedeckt, sodass fallow sie nicht mehr meldet.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `src/main/ipc/routes/workflow.ts` Pfeilfunktion Handler von `workflow.saveConfig` (Zeile 121; zyklomatisch 12, kognitiv 13, Abdeckung 0 %, CRAP 156): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 50 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 121; zyklomatisch 12, kognitiv 13, CRAP 156).
- [x] `src/main/ipc/routes/workflow.ts` Pfeilfunktion Handler von `workflow.storeConfigInRepo` (Zeile 155; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [x] `src/main/workflow/preferences.ts` `setBoardPreferences` (Zeile 45; zyklomatisch 8, kognitiv 7, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [x] `src/main/workflow/watch.ts` `watchTemplates` (Zeile 96; zyklomatisch 5, kognitiv 3, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [x] `src/main/workflow/watch.ts` `read` (Zeile 139; zyklomatisch 11, kognitiv 12, Abdeckung 0 %, CRAP 132): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 47 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [ ] Verhalten unverändert: vorhandene Tests grün. Wo eine Funktion zum Testen zerlegt wird (Logik in eine `.ts`-Datei ziehen), bleibt ihr Verhalten gleich.
- [ ] Keine `fallow-ignore`-Kommentare und keine Ausnahmen in `.fallowrc.jsonc`.
- [ ] `npm run check` grün.

## Comments

Aus der Sichtung in Ticket quality/23 (`../research/fallow/crap-sichtung-2026-12-08.md`), Stand 1142c4c, Bereich Workflow-Board. Einordnung nach der Regel in 17: keine dieser Funktionen liegt über zyklomatisch 20 oder kognitiv 15, darum „Test ergänzen“.

Messen: `npm test` (schreibt `coverage/coverage-final.json`), dann `npm run quality -- health`. fallow meldet ab CRAP 30,0 (einschließlich); CRAP = CC² · (1 − Abdeckung)³ + CC. Bei 0 % ergibt zyklomatisch 5 genau 30, darum heißt das Ziel „unter 30“ statt „≤ 30“. Zeilen gelten für den Stand oben und können wandern.

Überschneidet sich mit Ticket testing/89: Tests, die dort entstehen, zählen hier mit, und umgekehrt.

2026-12-08, neu gemessen: `npm test` mit echter v8-Abdeckung, dann `npm run quality -- health`. Von den 5 aufgelisteten Funktionen werden 4 nicht mehr gemeldet (abgehakt), 1 weiter. Grund für die Verbesserung: Komponententests aus Ticket testing/83 und die Tickets 39–49, testing/85, testing/89, testing/96 und testing/97 sowie herausgezogene Logik; vor diesem Zweig meldete dieselbe Messung auf PR 20 noch 164 CRAP-Befunde, jetzt 65. Zeilennummern stammen aus der neuen Messung.
