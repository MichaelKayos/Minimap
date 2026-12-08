# 18: CRAP: Tests für den Workflow-Store

**What to build:** Die 14 Funktionen im Workflow-Store und den Hilfsmodulen des Boards im Renderer mit CRAP ab 30 sind von Tests abgedeckt, sodass fallow sie nicht mehr meldet.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `src/renderer/src/components/workflow/ticket-next-step.ts` `primary` (Zeile 55; zyklomatisch 6, kognitiv 4, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung).
- [ ] `src/renderer/src/stores/workflow.ts` `describeChange` (Zeile 154; zyklomatisch 13, kognitiv 1, Abdeckung 0 %, CRAP 182): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 54 % Abdeckung).
- [ ] `src/renderer/src/stores/workflow.ts` `clearSuccess` (Zeile 334; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung).
- [ ] `src/renderer/src/stores/workflow.ts` `useSnapshot` (Zeile 434; zyklomatisch 8, kognitiv 6, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung).
- [ ] `src/renderer/src/stores/workflow.ts` `saveConfig` (Zeile 477; zyklomatisch 6, kognitiv 5, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung).
- [ ] `src/renderer/src/stores/workflow.ts` `storeConfigInRepo` (Zeile 495; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung).
- [ ] `src/renderer/src/stores/workflow.ts` `update` (Zeile 728; zyklomatisch 10, kognitiv 12, Abdeckung 0 %, CRAP 110): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 42 % Abdeckung).
- [ ] `src/renderer/src/stores/workflow.ts` `moveTicket` (Zeile 794; zyklomatisch 7, kognitiv 6, Abdeckung 0 %, CRAP 56): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 23 % Abdeckung).
- [ ] `src/renderer/src/stores/workflow.ts` `undoMove` (Zeile 813; zyklomatisch 8, kognitiv 6, Abdeckung 0 %, CRAP 72): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 30 % Abdeckung).
- [ ] `src/renderer/src/stores/workflow.ts` `startTicketSession` (Zeile 907; zyklomatisch 19, kognitiv 15, Abdeckung 63,6 %, CRAP 36,4): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 69 % Abdeckung). Liegt kognitiv genau bei 15 (Schwelle, nicht darüber).
- [ ] `src/renderer/src/stores/workflow.ts` `reportStartFailure` (Zeile 948; zyklomatisch 5, kognitiv 5, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung).
- [ ] `src/renderer/src/stores/workflow.ts` `writeLink` (Zeile 1052; zyklomatisch 12, kognitiv 15, Abdeckung 0 %, CRAP 156): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 50 % Abdeckung). Liegt kognitiv genau bei 15 (Schwelle, nicht darüber).
- [ ] `src/renderer/src/stores/workflow.ts` `setSunset` (Zeile 1147; zyklomatisch 11, kognitiv 15, Abdeckung 0 %, CRAP 132): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 47 % Abdeckung). Liegt kognitiv genau bei 15 (Schwelle, nicht darüber).
- [ ] `src/renderer/src/workflow-images.ts` `ticketImageOf` (Zeile 43; zyklomatisch 5, kognitiv 7, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung).
- [ ] Verhalten unverändert: vorhandene Tests grün. Wo eine Funktion zum Testen zerlegt wird (Logik in eine `.ts`-Datei ziehen), bleibt ihr Verhalten gleich.
- [ ] Keine `fallow-ignore`-Kommentare und keine Ausnahmen in `.fallowrc.jsonc`.
- [ ] `npm run check` grün.

## Comments

Aus der Sichtung in Ticket 17 (`../research/fallow/crap-sichtung-2026-12-08.md`), Stand 1142c4c, Bereich Workflow-Board. Einordnung nach der Regel in 17: keine dieser Funktionen liegt über zyklomatisch 20 oder kognitiv 15, darum „Test ergänzen“.

Messen: `npm test` (schreibt `coverage/coverage-final.json`), dann `npm run quality -- health`. fallow meldet ab CRAP 30,0 (einschließlich); CRAP = CC² · (1 − Abdeckung)³ + CC. Bei 0 % ergibt zyklomatisch 5 genau 30, darum heißt das Ziel „unter 30“ statt „≤ 30“. Zeilen gelten für den Stand oben und können wandern.

Überschneidet sich mit Ticket 46 und 47 (Erkundung E2E → Unit): Tests, die dort entstehen, zählen hier mit, und umgekehrt.
