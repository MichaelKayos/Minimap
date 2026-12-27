# 28: CRAP: Komponententests für Board und Ticket-Details

**Früher:** `testing/71`, davor `codebase-quality/20`

**What to build:** Die 9 Funktionen in Board, Feature-Liste, Ticket-Details und Statusmenü mit CRAP ab 30 sind von Tests abgedeckt, sodass fallow sie nicht mehr meldet.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `src/renderer/src/components/workflow/BoardSunset.vue` `revive` (Zeile 23; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/workflow/FeatureList.vue` `onKey` (Zeile 83; zyklomatisch 7, kognitiv 4, Abdeckung 0 %, CRAP 56): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 23 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/workflow/LinkTicketDialog.vue` `tickets` (Zeile 33; zyklomatisch 5, kognitiv 2, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/workflow/TicketCriteria.vue` Pfeilfunktion `.then()` nach `addCriterion` (Zeile 47; zyklomatisch 5, kognitiv 3, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 46; zyklomatisch 5, kognitiv 3, CRAP 30). Zeile verschoben.
- [x] `src/renderer/src/components/workflow/TicketDetails.vue` `keydown` (Zeile 108; zyklomatisch 15, kognitiv 12, Abdeckung 0 %, CRAP 240): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 60 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/workflow/TicketStatusMenu.vue` `choose` (Zeile 45; zyklomatisch 6, kognitiv 4, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/workflow/TicketStatusMenu.vue` `onToggleKey` (Zeile 55; zyklomatisch 5, kognitiv 3, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/workflow/WorkflowBoard.vue` `keyMove` (Zeile 94; zyklomatisch 13, kognitiv 13, Abdeckung 0 %, CRAP 182): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 54 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/workflow/WorkflowDialog.vue` `keydown` (Zeile 46; zyklomatisch 6, kognitiv 5, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [ ] Die Komponententests nutzen Vue Test Utils mit `mountWithApp()` aus Ticket testing/83; ein SSR-Render über `render.testutil.ts` reicht nicht, weil er Handler und alles nach `onMounted` nicht erreicht.
- [ ] Verhalten unverändert: vorhandene Tests grün. Wo eine Funktion zum Testen zerlegt wird (Logik in eine `.ts`-Datei ziehen), bleibt ihr Verhalten gleich.
- [ ] Keine `fallow-ignore`-Kommentare und keine Ausnahmen in `.fallowrc.jsonc`.
- [ ] `npm run check` grün.

## Comments

Aus der Sichtung in Ticket quality/23 (`../research/fallow/crap-sichtung-2026-12-08.md`), Stand 1142c4c, Bereich Workflow-Board. Einordnung nach der Regel in 17: keine dieser Funktionen liegt über zyklomatisch 20 oder kognitiv 15, darum „Test ergänzen“.

Messen: `npm test` (schreibt `coverage/coverage-final.json`), dann `npm run quality -- health`. fallow meldet ab CRAP 30,0 (einschließlich); CRAP = CC² · (1 − Abdeckung)³ + CC. Bei 0 % ergibt zyklomatisch 5 genau 30, darum heißt das Ziel „unter 30“ statt „≤ 30“. Zeilen gelten für den Stand oben und können wandern.

Ticket testing/83 (Vue Test Utils, DOM-Umgebung, Fake-API) ist erledigt, die Blockade entfällt. Seit Ticket quality/19 (Nachtrag) misst die Coverage auch `.vue`-Dateien.

Überschneidet sich mit Ticket 43: Tests, die dort entstehen, zählen hier mit, und umgekehrt.

2026-12-08, neu gemessen: `npm test` mit echter v8-Abdeckung, dann `npm run quality -- health`. Von den 9 aufgelisteten Funktionen werden 8 nicht mehr gemeldet (abgehakt), 1 weiter. Grund für die Verbesserung: Komponententests aus Ticket testing/83 und die Tickets 39–49, testing/85, testing/89, testing/96 und testing/97 sowie herausgezogene Logik; vor diesem Zweig meldete dieselbe Messung auf PR 20 noch 164 CRAP-Befunde, jetzt 65. Zeilennummern stammen aus der neuen Messung.
