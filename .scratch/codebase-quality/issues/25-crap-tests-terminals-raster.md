# 25: CRAP: Tests für den Terminals-Store (Raster und Lesen)

**What to build:** Die 12 Funktionen im Terminals-Store bis `switchSession` sowie in `stores/sessions.ts` und `terminal-screen.ts` mit CRAP ab 30 sind von Tests abgedeckt, sodass fallow sie nicht mehr meldet.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `src/renderer/src/stores/sessions.ts` `follow` (Zeile 37; zyklomatisch 5, kognitiv 5, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung).
- [ ] `src/renderer/src/stores/terminals.ts` `zonesShown` (Zeile 234; zyklomatisch 5, kognitiv 2, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung).
- [ ] `src/renderer/src/stores/terminals.ts` `syncWithSessions` (Zeile 466; zyklomatisch 8, kognitiv 8, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung).
- [ ] `src/renderer/src/stores/terminals.ts` `followReading` (Zeile 485; zyklomatisch 9, kognitiv 8, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung).
- [ ] `src/renderer/src/stores/terminals.ts` `followSecondReading` (Zeile 502; zyklomatisch 12, kognitiv 10, Abdeckung 0 %, CRAP 156): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 50 % Abdeckung).
- [ ] `src/renderer/src/stores/terminals.ts` `showFileBeside` (Zeile 595; zyklomatisch 5, kognitiv 3, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung).
- [ ] `src/renderer/src/stores/terminals.ts` `openPicker` (Zeile 715; zyklomatisch 8, kognitiv 4, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung).
- [ ] `src/renderer/src/stores/terminals.ts` `openSessionAtEdge` (Zeile 740; zyklomatisch 7, kognitiv 5, Abdeckung 0 %, CRAP 56): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 23 % Abdeckung).
- [ ] `src/renderer/src/stores/terminals.ts` `closeHalfNow` (Zeile 779; zyklomatisch 9, kognitiv 10, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung).
- [ ] `src/renderer/src/stores/terminals.ts` `switchSession` (Zeile 804; zyklomatisch 9, kognitiv 8, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung).
- [ ] `src/renderer/src/stores/terminals.ts` Pfeilfunktion Rückruf an `open()` in `switchSession` (Zeile 812; zyklomatisch 5, kognitiv 2, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung).
- [ ] `src/renderer/src/terminal-screen.ts` Pfeilfunktion Zeilen-Rückruf in `Array.from` (Zeile 15; zyklomatisch 7, kognitiv 8, Abdeckung 0 %, CRAP 56): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 23 % Abdeckung).
- [ ] Verhalten unverändert: vorhandene Tests grün. Wo eine Funktion zum Testen zerlegt wird (Logik in eine `.ts`-Datei ziehen), bleibt ihr Verhalten gleich.
- [ ] Keine `fallow-ignore`-Kommentare und keine Ausnahmen in `.fallowrc.jsonc`.
- [ ] `npm run check` grün.

## Comments

Aus der Sichtung in Ticket 17 (`../research/fallow/crap-sichtung-2026-12-08.md`), Stand 1142c4c, Bereich übriger Code. Einordnung nach der Regel in 17: keine dieser Funktionen liegt über zyklomatisch 20 oder kognitiv 15, darum „Test ergänzen“.

Messen: `npm test` (schreibt `coverage/coverage-final.json`), dann `npm run quality -- health`. fallow meldet ab CRAP 30,0 (einschließlich); CRAP = CC² · (1 − Abdeckung)³ + CC. Bei 0 % ergibt zyklomatisch 5 genau 30, darum heißt das Ziel „unter 30“ statt „≤ 30“. Zeilen gelten für den Stand oben und können wandern.

Überschneidet sich mit Ticket 42 und 49: Tests, die dort entstehen, zählen hier mit, und umgekehrt.
