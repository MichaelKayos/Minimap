# 38: CRAP: Komponententests für Session-Dialog, Einrichtung und Dateisuche

**Früher:** `testing/82`, davor `codebase-quality/31`

**What to build:** Die 8 Funktionen in `NewSessionDialog.vue`, `setup/SetupDialog.vue` und `FileSearch.vue` mit CRAP ab 30 sind von Tests abgedeckt, sodass fallow sie nicht mehr meldet.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `src/renderer/src/components/FileSearch.vue` `received` (Zeile 100; zyklomatisch 9, kognitiv 7, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/FileSearch.vue` `keydown` (Zeile 118; zyklomatisch 9, kognitiv 10, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/NewSessionDialog.vue` `load` (Zeile 84; zyklomatisch 6, kognitiv 4, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/NewSessionDialog.vue` `submit` (Zeile 140; zyklomatisch 11, kognitiv 8, Abdeckung 0 %, CRAP 132): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 47 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/NewSessionDialog.vue` `keydown` (Zeile 155; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/setup/SetupDialog.vue` `load` (Zeile 45; zyklomatisch 9, kognitiv 10, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/setup/SetupDialog.vue` `chooseLanguage` (Zeile 78; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/setup/SetupDialog.vue` `submit` (Zeile 121; zyklomatisch 11, kognitiv 10, Abdeckung 0 %, CRAP 132): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 47 % Abdeckung). Erledigt durch Ticket testing/83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [ ] `src/renderer/src/components/FolderSearch.vue` `<template>` (Zeile 130; zyklomatisch 8, kognitiv 17, gemessen 2026-12-08): Komplexität unter die Schwellen (zyklomatisch 20, kognitiv 15) bringen, indem Logik in eine `.ts`-Datei gezogen und dort getestet wird; Tests allein senken sie nicht.
- [ ] Die Komponententests nutzen Vue Test Utils mit `mountWithApp()` aus Ticket testing/83; ein SSR-Render über `render.testutil.ts` reicht nicht, weil er Handler und alles nach `onMounted` nicht erreicht.
- [ ] Verhalten unverändert: vorhandene Tests grün. Wo eine Funktion zum Testen zerlegt wird (Logik in eine `.ts`-Datei ziehen), bleibt ihr Verhalten gleich.
- [ ] Keine `fallow-ignore`-Kommentare und keine Ausnahmen in `.fallowrc.jsonc`.
- [ ] `npm run check` grün.

## Comments

Aus der Sichtung in Ticket quality/23 (`../research/fallow/crap-sichtung-2026-12-08.md`), Stand 1142c4c, Bereich übriger Code. Einordnung nach der Regel in 17: keine dieser Funktionen liegt über zyklomatisch 20 oder kognitiv 15, darum „Test ergänzen“.

Messen: `npm test` (schreibt `coverage/coverage-final.json`), dann `npm run quality -- health`. fallow meldet ab CRAP 30,0 (einschließlich); CRAP = CC² · (1 − Abdeckung)³ + CC. Bei 0 % ergibt zyklomatisch 5 genau 30, darum heißt das Ziel „unter 30“ statt „≤ 30“. Zeilen gelten für den Stand oben und können wandern.

Ticket testing/83 (Vue Test Utils, DOM-Umgebung, Fake-API) ist erledigt, die Blockade entfällt. Seit Ticket quality/19 (Nachtrag) misst die Coverage auch `.vue`-Dateien.

Überschneidet sich mit Ticket 42, 47 und testing/97: Tests, die dort entstehen, zählen hier mit, und umgekehrt.

2026-12-08, neu gemessen: `npm test` mit echter v8-Abdeckung, dann `npm run quality -- health`. Von den 8 aufgelisteten Funktionen werden 8 nicht mehr gemeldet (abgehakt), 0 weiter; 1 neue Befunde aus dem Bereich ergänzt. Grund für die Verbesserung: Komponententests aus Ticket testing/83 und die Tickets 39–49, testing/85, testing/89, testing/96 und testing/97 sowie herausgezogene Logik; vor diesem Zweig meldete dieselbe Messung auf PR 20 noch 164 CRAP-Befunde, jetzt 65. Zeilennummern stammen aus der neuen Messung.
