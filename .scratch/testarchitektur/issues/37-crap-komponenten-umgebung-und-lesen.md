# 37: CRAP: Komponententests für Umgebung, Wechsel-Panel und Leseansicht

**Früher:** `testing/81`, davor `codebase-quality/30`

**What to build:** Die 13 Funktionen in `EnvironmentView.vue`, `SessionSwitcher.vue` und `ReadingView.vue` mit CRAP ab 30 sind von Tests abgedeckt, sodass fallow sie nicht mehr meldet.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `src/renderer/src/components/EnvironmentView.vue` `moveInRaster` (Zeile 189; zyklomatisch 9, kognitiv 5, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/EnvironmentView.vue` `startsInTerminal` (Zeile 208; zyklomatisch 5, kognitiv 1, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/EnvironmentView.vue` `goTo` (Zeile 278; zyklomatisch 8, kognitiv 7, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 316; zyklomatisch 8, kognitiv 1, CRAP 33,2). Zeile verschoben.
- [x] `src/renderer/src/components/EnvironmentView.vue` `toggleSidebar` (Zeile 312; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/EnvironmentView.vue` `onKeydown` (Zeile 334; zyklomatisch 7, kognitiv 4, Abdeckung 0 %, CRAP 56): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 23 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/EnvironmentView.vue` `backToGrid` (Zeile 370; zyklomatisch 10, kognitiv 6, Abdeckung 0 %, CRAP 110): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 42 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 446; zyklomatisch 10, kognitiv 6, CRAP 110). Zeile verschoben.
- [x] `src/renderer/src/components/ReadingView.vue` `keepingPlace` (Zeile 60; zyklomatisch 8, kognitiv 7, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/ReadingView.vue` Pfeilfunktion `job.texts.forEach(…)` (Zeile 115; zyklomatisch 7, kognitiv 4, Abdeckung 0 %, CRAP 56): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 23 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/ReadingView.vue` `onKeydown` (Zeile 156; zyklomatisch 11, kognitiv 7, Abdeckung 0 %, CRAP 132): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 47 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/SessionSwitcher.vue` `startsFresh` (Zeile 37; zyklomatisch 5, kognitiv 3, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/SessionSwitcher.vue` `focusRow` (Zeile 80; zyklomatisch 6, kognitiv 3, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/SessionSwitcher.vue` `navigate` (Zeile 113; zyklomatisch 8, kognitiv 5, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/SessionSwitcher.vue` Pfeilfunktion `watch(groups, …)` (Zeile 165; zyklomatisch 6, kognitiv 4, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/SessionTree.vue` `<template>` (Zeile 573; zyklomatisch 35, kognitiv 78, gemessen 2026-12-08): Komplexität unter die Schwellen (zyklomatisch 20, kognitiv 15) bringen, indem Logik in eine `.ts`-Datei gezogen und dort getestet wird; Tests allein senken sie nicht.
- [ ] `src/renderer/src/components/SessionTree.vue` Pfeilfunktion (anonym) (Zeile 365; zyklomatisch 16, kognitiv 20, CRAP 272, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/SessionTree.vue` `navigate` (Zeile 287; zyklomatisch 14, kognitiv 11, CRAP 210, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/SessionTree.vue` `searchKeydown` (Zeile 335; zyklomatisch 8, kognitiv 7, CRAP 72, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/SessionTree.vue` `horizontal` (Zeile 279; zyklomatisch 6, kognitiv 7, CRAP 42, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/SessionTree.vue` `scheduleTip` (Zeile 408; zyklomatisch 6, kognitiv 3, CRAP 42, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/SessionTree.vue` `sessionItems` (Zeile 479; zyklomatisch 6, kognitiv 3, CRAP 42, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/SessionTree.vue` `startsOf` (Zeile 254; zyklomatisch 5, kognitiv 4, CRAP 30, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/SessionTree.vue` `keepTipOnScreen` (Zeile 424; zyklomatisch 5, kognitiv 3, CRAP 30, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/SessionTree.vue` `menuView` (Zeile 463; zyklomatisch 5, kognitiv 3, CRAP 30, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/SessionTree.vue` `openMenuFromKeyboard` (Zeile 531; zyklomatisch 5, kognitiv 2, CRAP 30, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/TreeMenu.vue` `onKeydown` (Zeile 65; zyklomatisch 8, kognitiv 5, CRAP 72, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/SidePanel.vue` `onTabKey` (Zeile 79; zyklomatisch 6, kognitiv 3, CRAP 42, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/SidePanel.vue` `onKeydown` (Zeile 102; zyklomatisch 6, kognitiv 3, CRAP 42, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/SidebarResizer.vue` `end` (Zeile 46; zyklomatisch 5, kognitiv 3, CRAP 30, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/SessionSwitcher.vue` Pfeilfunktion (anonym) (Zeile 152; zyklomatisch 6, kognitiv 4, CRAP 42, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] Die Komponententests nutzen Vue Test Utils mit `mountWithApp()` aus Ticket testing/83; ein SSR-Render über `render.testutil.ts` reicht nicht, weil er Handler und alles nach `onMounted` nicht erreicht.
- [ ] Verhalten unverändert: vorhandene Tests grün. Wo eine Funktion zum Testen zerlegt wird (Logik in eine `.ts`-Datei ziehen), bleibt ihr Verhalten gleich.
- [ ] Keine `fallow-ignore`-Kommentare und keine Ausnahmen in `.fallowrc.jsonc`.
- [ ] `npm run check` grün.

## Comments

Aus der Sichtung in Ticket quality/23 (`../research/fallow/crap-sichtung-2026-12-08.md`), Stand 1142c4c, Bereich übriger Code. Einordnung nach der Regel in 17: keine dieser Funktionen liegt über zyklomatisch 20 oder kognitiv 15, darum „Test ergänzen“.

Messen: `npm test` (schreibt `coverage/coverage-final.json`), dann `npm run quality -- health`. fallow meldet ab CRAP 30,0 (einschließlich); CRAP = CC² · (1 − Abdeckung)³ + CC. Bei 0 % ergibt zyklomatisch 5 genau 30, darum heißt das Ziel „unter 30“ statt „≤ 30“. Zeilen gelten für den Stand oben und können wandern.

Ticket testing/83 (Vue Test Utils, DOM-Umgebung, Fake-API) ist erledigt, die Blockade entfällt. Seit Ticket quality/19 (Nachtrag) misst die Coverage auch `.vue`-Dateien.

Überschneidet sich mit Ticket 46: Tests, die dort entstehen, zählen hier mit, und umgekehrt.

2026-12-08, neu gemessen: `npm test` mit echter v8-Abdeckung, dann `npm run quality -- health`. Von den 13 aufgelisteten Funktionen werden 11 nicht mehr gemeldet (abgehakt), 2 weiter; 16 neue Befunde aus dem Bereich ergänzt. Grund für die Verbesserung: Komponententests aus Ticket testing/83 und die Tickets 39–49, testing/85, testing/89, testing/96 und testing/97 sowie herausgezogene Logik; vor diesem Zweig meldete dieselbe Messung auf PR 20 noch 164 CRAP-Befunde, jetzt 65. Zeilennummern stammen aus der neuen Messung.
