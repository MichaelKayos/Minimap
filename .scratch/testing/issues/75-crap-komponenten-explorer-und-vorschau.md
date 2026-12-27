---
stage: verify
---

# 75: CRAP: Komponententests für Datei-Explorer und Vorschau

**Früher:** `codebase-quality/24`

**What to build:** Die 13 Funktionen in `FileExplorer.vue` und `FilePreview.vue` mit CRAP ab 30 sind von Tests abgedeckt, sodass fallow sie nicht mehr meldet.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `src/renderer/src/components/FileExplorer.vue` Pfeilfunktion `watch(() => deleting.current, …)` (Zeile 98; zyklomatisch 8, kognitiv 6, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung). Erledigt durch Ticket 83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/FileExplorer.vue` Pfeilfunktion `watch(() => [store.revealPath, …], …)` (Zeile 118; zyklomatisch 8, kognitiv 5, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung). Erledigt durch Ticket 83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/FileExplorer.vue` `pointed` (Zeile 203; zyklomatisch 11, kognitiv 11, Abdeckung 0 %, CRAP 132): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 47 % Abdeckung). Erledigt durch Ticket 83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/FileExplorer.vue` `moveCursor` (Zeile 244; zyklomatisch 5, kognitiv 5, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt durch Ticket 83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/FileExplorer.vue` `typeAhead` (Zeile 265; zyklomatisch 7, kognitiv 7, Abdeckung 0 %, CRAP 56): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 23 % Abdeckung). Erledigt durch Ticket 83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/FileExplorer.vue` `isDeleteKey` (Zeile 289; zyklomatisch 9, kognitiv 5, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung). Erledigt durch Ticket 83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/FileExplorer.vue` `navigate` (Zeile 295; zyklomatisch 15, kognitiv 11, Abdeckung 0 %, CRAP 240): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 60 % Abdeckung). Erledigt durch Ticket 83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/FileExplorer.vue` `beforeMove` (Zeile 317; zyklomatisch 5, kognitiv 5, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt durch Ticket 83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/FileExplorer.vue` `keyUsed` (Zeile 335; zyklomatisch 6, kognitiv 3, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Erledigt durch Ticket 83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/FileExplorer.vue` `otherKeyUsed` (Zeile 345; zyklomatisch 13, kognitiv 13, Abdeckung 0 %, CRAP 182): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 54 % Abdeckung). Erledigt durch Ticket 83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/FilePreview.vue` `canvasBanner` (Zeile 119; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt durch Ticket 83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/FilePreview.vue` `received` (Zeile 157; zyklomatisch 6, kognitiv 4, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Erledigt durch Ticket 83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] `src/renderer/src/components/FilePreview.vue` `onKeydown` (Zeile 224; zyklomatisch 7, kognitiv 5, Abdeckung 0 %, CRAP 56): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 23 % Abdeckung). Erledigt durch Ticket 83 und die Komponententests (gemessen 2026-12-08): kein fallow-Befund mehr.
- [x] Die Komponententests nutzen Vue Test Utils mit `mountWithApp()` aus Ticket 83; ein SSR-Render über `render.testutil.ts` reicht nicht, weil er Handler und alles nach `onMounted` nicht erreicht.
- [x] Verhalten unverändert: vorhandene Tests grün. Wo eine Funktion zum Testen zerlegt wird (Logik in eine `.ts`-Datei ziehen), bleibt ihr Verhalten gleich.
- [x] Keine `fallow-ignore`-Kommentare und keine Ausnahmen in `.fallowrc.jsonc`.
- [x] `npm run check` grün.

## Comments

Aus der Sichtung in Ticket quality/23 (`../research/fallow/crap-sichtung-2026-12-08.md`), Stand 1142c4c, Bereich Explorer und Canvas. Einordnung nach der Regel in 17: keine dieser Funktionen liegt über zyklomatisch 20 oder kognitiv 15, darum „Test ergänzen“.

Messen: `npm test` (schreibt `coverage/coverage-final.json`), dann `npm run quality -- health`. fallow meldet ab CRAP 30,0 (einschließlich); CRAP = CC² · (1 − Abdeckung)³ + CC. Bei 0 % ergibt zyklomatisch 5 genau 30, darum heißt das Ziel „unter 30“ statt „≤ 30“. Zeilen gelten für den Stand oben und können wandern.

Ticket 83 (Vue Test Utils, DOM-Umgebung, Fake-API) ist erledigt, die Blockade entfällt. Seit Ticket quality/19 (Nachtrag) misst die Coverage auch `.vue`-Dateien.

Überschneidet sich mit Ticket testarchitektur/40 und testarchitektur/42: Tests, die dort entstehen, zählen hier mit, und umgekehrt.

2026-12-08, neu gemessen: `npm test` mit echter v8-Abdeckung, dann `npm run quality -- health`. Von den 13 aufgelisteten Funktionen werden 13 nicht mehr gemeldet (abgehakt), 0 weiter. Grund für die Verbesserung: Komponententests aus Ticket 83 und die Tickets 84–55 sowie herausgezogene Logik; vor diesem Zweig meldete dieselbe Messung auf PR 20 noch 164 CRAP-Befunde, jetzt 65. Zeilennummern stammen aus der neuen Messung. Alle Funktionen liegen unter der Schwelle.

In die Prüfspalte (`verify`) gesetzt: alle 13 Funktionen sind unter der Schwelle. `npm run check` endet mit 0 (fallow meldet nur berichtend, Ticket quality/10); 3625 Tests grün, also Verhalten unverändert. `FileExplorer.test.ts` und `FilePreview.test.ts` hängen die Komponenten mit `mountWithApp()` ein; die übrige Logik liegt in reinen `.ts`-Modulen mit eigenen Tests (testarchitektur/40, testarchitektur/42).
