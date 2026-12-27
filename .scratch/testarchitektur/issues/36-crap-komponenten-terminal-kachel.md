# 36: CRAP: Komponententests für Terminal-Kachel und Teiler

**Früher:** `testing/80`, davor `codebase-quality/29`

**What to build:** Die 11 Funktionen in `TerminalPane.vue`, `SessionTile.vue` und `SplitDivider.vue` mit CRAP ab 30 sind von Tests abgedeckt, sodass fallow sie nicht mehr meldet.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `src/renderer/src/components/SessionTile.vue` Pfeilfunktion `watch([slot, …], …)` (Zeile 49; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/SplitDivider.vue` `onKeydown` (Zeile 41; zyklomatisch 6, kognitiv 6, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/TerminalPane.vue` `perform` (Zeile 181; zyklomatisch 8, kognitiv 9, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 188; zyklomatisch 8, kognitiv 9, CRAP 72). Zeile verschoben.
- [x] `src/renderer/src/components/TerminalPane.vue` `keepRightButton` (Zeile 218; zyklomatisch 5, kognitiv 2, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/TerminalPane.vue` `fit` (Zeile 233; zyklomatisch 6, kognitiv 4, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 242; zyklomatisch 6, kognitiv 4, CRAP 42). Zeile verschoben.
- [ ] `src/renderer/src/components/TerminalPane.vue` `calm` (Zeile 303; zyklomatisch 5, kognitiv 3, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 312; zyklomatisch 5, kognitiv 3, CRAP 30). Zeile verschoben.
- [ ] `src/renderer/src/components/TerminalPane.vue` `attach` (Zeile 316; zyklomatisch 10, kognitiv 11, Abdeckung 0 %, CRAP 110): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 42 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 325; zyklomatisch 10, kognitiv 11, CRAP 110). Zeile verschoben.
- [ ] `src/renderer/src/components/TerminalPane.vue` `activate` (Zeile 392; zyklomatisch 9, kognitiv 7, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 401; zyklomatisch 9, kognitiv 7, CRAP 90). Zeile verschoben.
- [x] `src/renderer/src/components/TerminalPane.vue` `takes` (Zeile 412; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/TerminalPane.vue` `drop` (Zeile 437; zyklomatisch 6, kognitiv 5, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 448; zyklomatisch 6, kognitiv 5, CRAP 42). Zeile verschoben.
- [ ] `src/renderer/src/components/TerminalPane.vue` Pfeilfunktion `onMounted(…)` (Zeile 448; zyklomatisch 5, kognitiv 5, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 459; zyklomatisch 5, kognitiv 5, CRAP 30). Zeile verschoben.
- [ ] Die Komponententests nutzen Vue Test Utils mit `mountWithApp()` aus Ticket testing/83; ein SSR-Render über `render.testutil.ts` reicht nicht, weil er Handler und alles nach `onMounted` nicht erreicht.
- [ ] Verhalten unverändert: vorhandene Tests grün. Wo eine Funktion zum Testen zerlegt wird (Logik in eine `.ts`-Datei ziehen), bleibt ihr Verhalten gleich.
- [ ] Keine `fallow-ignore`-Kommentare und keine Ausnahmen in `.fallowrc.jsonc`.
- [ ] `npm run check` grün.

## Comments

Aus der Sichtung in Ticket quality/23 (`../research/fallow/crap-sichtung-2026-12-08.md`), Stand 1142c4c, Bereich übriger Code. Einordnung nach der Regel in 17: keine dieser Funktionen liegt über zyklomatisch 20 oder kognitiv 15, darum „Test ergänzen“.

Messen: `npm test` (schreibt `coverage/coverage-final.json`), dann `npm run quality -- health`. fallow meldet ab CRAP 30,0 (einschließlich); CRAP = CC² · (1 − Abdeckung)³ + CC. Bei 0 % ergibt zyklomatisch 5 genau 30, darum heißt das Ziel „unter 30“ statt „≤ 30“. Zeilen gelten für den Stand oben und können wandern.

Ticket testing/83 (Vue Test Utils, DOM-Umgebung, Fake-API) ist erledigt, die Blockade entfällt. Seit Ticket quality/19 (Nachtrag) misst die Coverage auch `.vue`-Dateien.

Überschneidet sich mit Ticket 46, 47 und 49: Tests, die dort entstehen, zählen hier mit, und umgekehrt.

2026-12-08, neu gemessen: `npm test` mit echter v8-Abdeckung, dann `npm run quality -- health`. Von den 11 aufgelisteten Funktionen werden 4 nicht mehr gemeldet (abgehakt), 7 weiter. Grund für die Verbesserung: Komponententests aus Ticket testing/83 und die Tickets 39–49, testing/85, testing/89, testing/96 und testing/97 sowie herausgezogene Logik; vor diesem Zweig meldete dieselbe Messung auf PR 20 noch 164 CRAP-Befunde, jetzt 65. Zeilennummern stammen aus der neuen Messung.
