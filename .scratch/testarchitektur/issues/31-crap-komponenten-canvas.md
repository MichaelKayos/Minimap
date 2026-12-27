# 31: CRAP: Komponententests für CanvasView

**Früher:** `testing/74`, davor `codebase-quality/23`

**What to build:** Die 15 Funktionen in `CanvasView.vue` mit CRAP ab 30 sind von Tests abgedeckt, sodass fallow sie nicht mehr meldet.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `src/renderer/src/components/canvas/CanvasView.vue` Pfeilfunktion `watch(files, (current) => …)` (Zeile 183; zyklomatisch 10, kognitiv 9, Abdeckung 0 %, CRAP 110): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 42 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/canvas/CanvasView.vue` `sources` (Zeile 239; zyklomatisch 13, kognitiv 12, Abdeckung 0 %, CRAP 182): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 54 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/canvas/CanvasView.vue` `centerOfSurface` (Zeile 346; zyklomatisch 9, kognitiv 4, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/canvas/CanvasView.vue` `knownVault` (Zeile 373; zyklomatisch 10, kognitiv 10, Abdeckung 0 %, CRAP 110): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 42 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/canvas/CanvasView.vue` Pfeilfunktion `watch(files, () => …)` (Zeile 392; zyklomatisch 8, kognitiv 8, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/canvas/CanvasView.vue` `onConnect` (Zeile 449; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/canvas/CanvasView.vue` `onReconnect` (Zeile 461; zyklomatisch 8, kognitiv 6, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/canvas/CanvasView.vue` `dropTarget` (Zeile 473; zyklomatisch 8, kognitiv 7, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 425; zyklomatisch 8, kognitiv 7, CRAP 72). Zeile verschoben.
- [x] `src/renderer/src/components/canvas/CanvasView.vue` `onConnectEnd` (Zeile 486; zyklomatisch 9, kognitiv 6, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/canvas/CanvasView.vue` `onDoubleClick` (Zeile 499; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/canvas/CanvasView.vue` `dragStart` (Zeile 522; zyklomatisch 6, kognitiv 3, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/canvas/CanvasView.vue` `dragMove` (Zeile 533; zyklomatisch 8, kognitiv 7, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/canvas/CanvasView.vue` `dragStop` (Zeile 543; zyklomatisch 7, kognitiv 7, Abdeckung 0 %, CRAP 56): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 23 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/canvas/CanvasView.vue` `ownsKey` (Zeile 562; zyklomatisch 13, kognitiv 9, Abdeckung 0 %, CRAP 182): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 54 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/canvas/CanvasView.vue` `notice` (Zeile 607; zyklomatisch 6, kognitiv 6, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [ ] Die Komponententests nutzen Vue Test Utils mit `mountWithApp()` aus Ticket testing/83; ein SSR-Render über `render.testutil.ts` reicht nicht, weil er Handler und alles nach `onMounted` nicht erreicht.
- [ ] Verhalten unverändert: vorhandene Tests grün. Wo eine Funktion zum Testen zerlegt wird (Logik in eine `.ts`-Datei ziehen), bleibt ihr Verhalten gleich.
- [ ] Keine `fallow-ignore`-Kommentare und keine Ausnahmen in `.fallowrc.jsonc`.
- [ ] `npm run check` grün.

## Comments

Aus der Sichtung in Ticket quality/23 (`../research/fallow/crap-sichtung-2026-12-08.md`), Stand 1142c4c, Bereich Explorer und Canvas. Einordnung nach der Regel in 17: keine dieser Funktionen liegt über zyklomatisch 20 oder kognitiv 15, darum „Test ergänzen“.

Messen: `npm test` (schreibt `coverage/coverage-final.json`), dann `npm run quality -- health`. fallow meldet ab CRAP 30,0 (einschließlich); CRAP = CC² · (1 − Abdeckung)³ + CC. Bei 0 % ergibt zyklomatisch 5 genau 30, darum heißt das Ziel „unter 30“ statt „≤ 30“. Zeilen gelten für den Stand oben und können wandern.

Ticket testing/83 (Vue Test Utils, DOM-Umgebung, Fake-API) ist erledigt, die Blockade entfällt. Seit Ticket quality/19 (Nachtrag) misst die Coverage auch `.vue`-Dateien.

Überschneidet sich mit Ticket 40 (gestubbte `CanvasView` in der Vorschau): Tests, die dort entstehen, zählen hier mit, und umgekehrt.

2026-12-08, neu gemessen: `npm test` mit echter v8-Abdeckung, dann `npm run quality -- health`. Von den 15 aufgelisteten Funktionen werden 14 nicht mehr gemeldet (abgehakt), 1 weiter. Grund für die Verbesserung: Komponententests aus Ticket testing/83 und die Tickets 39–49, testing/85, testing/89, testing/96 und testing/97 sowie herausgezogene Logik; vor diesem Zweig meldete dieselbe Messung auf PR 20 noch 164 CRAP-Befunde, jetzt 65. Zeilennummern stammen aus der neuen Messung.
