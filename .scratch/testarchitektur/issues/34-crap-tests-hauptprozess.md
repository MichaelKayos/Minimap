# 34: CRAP: Tests für den übrigen Hauptprozess

**Früher:** `testing/78`, davor `codebase-quality/27`

**What to build:** Die 16 Funktionen im übrigen Hauptprozess (Fenster, Menü, Beenden, Sessions, Plattform) mit CRAP ab 30 sind von Tests abgedeckt, sodass fallow sie nicht mehr meldet.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `src/main/adapters/claude-data/host-app.ts` `readHostApp` (Zeile 22; zyklomatisch 5, kognitiv 3, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 22; zyklomatisch 5, kognitiv 3, CRAP 30).
- [ ] `src/main/adapters/platform/unix.ts` Pfeilfunktion Rückruf in `runInLoginShell` (Zeile 278; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 278; zyklomatisch 5, kognitiv 4, CRAP 30).
- [x] `src/main/attention-window.ts` `updateDock` (Zeile 26; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [x] `src/main/attention-window.ts` `showAttention` (Zeile 47; zyklomatisch 7, kognitiv 8, Abdeckung 0 %, CRAP 56): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 23 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [ ] `src/main/claude-check.ts` `checkClaude` (Zeile 46; zyklomatisch 7, kognitiv 10, Abdeckung 0 %, CRAP 56): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 23 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 46; zyklomatisch 7, kognitiv 10, CRAP 56).
- [ ] `src/main/ipc/routes/sessions.ts` `resumeFrom` (Zeile 30; zyklomatisch 5, kognitiv 5, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 32; zyklomatisch 5, kognitiv 5, CRAP 30). Zeile verschoben.
- [ ] `src/main/menu.ts` `changeDiagnostics` (Zeile 51; zyklomatisch 9, kognitiv 11, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 51; zyklomatisch 9, kognitiv 11, CRAP 90).
- [x] `src/main/open-environment.ts` `openEnvironment` (Zeile 78; zyklomatisch 9, kognitiv 9, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [x] `src/main/open-environment.ts` `chooseEnvironment` (Zeile 115; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [ ] `src/main/quit.ts` `mayQuit` (Zeile 104; zyklomatisch 5, kognitiv 4, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 104; zyklomatisch 5, kognitiv 4, CRAP 30).
- [ ] `src/main/sessions/index.ts` `transcriptChanged` (Zeile 74; zyklomatisch 6, kognitiv 4, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 96; zyklomatisch 6, kognitiv 4, CRAP 42). Zeile verschoben.
- [ ] `src/main/sessions/index.ts` `push` (Zeile 239; zyklomatisch 9, kognitiv 11, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 261; zyklomatisch 9, kognitiv 11, CRAP 90). Zeile verschoben.
- [ ] `src/main/sessions/session-list.ts` `beganSince` (Zeile 70; zyklomatisch 6, kognitiv 3, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 72; zyklomatisch 6, kognitiv 3, CRAP 42). Zeile verschoben.
- [ ] `src/main/sessions/session-list.ts` Pfeilfunktion `activity.inBackground().flatMap(…)` (Zeile 83; zyklomatisch 5, kognitiv 3, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 85; zyklomatisch 5, kognitiv 3, CRAP 30). Zeile verschoben.
- [ ] `src/main/window-notice.ts` `showNotice` (Zeile 11; zyklomatisch 6, kognitiv 6, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 11; zyklomatisch 6, kognitiv 6, CRAP 42).
- [x] `src/main/windows.ts` `createWindow` (Zeile 56; zyklomatisch 5, kognitiv 5, Abdeckung 0 %, CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung). Erledigt (gemessen 2026-12-08): kein fallow-Befund mehr, durch Tests und herausgezogene Logik aus den Folgetickets.
- [ ] `src/main/sessions/started-from.ts` `matchStarts` (Zeile 50; zyklomatisch 10, kognitiv 17, gemessen 2026-12-08): Komplexität unter die Schwellen (zyklomatisch 20, kognitiv 15) bringen, indem Logik in eine `.ts`-Datei gezogen und dort getestet wird; Tests allein senken sie nicht.
- [ ] Verhalten unverändert: vorhandene Tests grün. Wo eine Funktion zum Testen zerlegt wird (Logik in eine `.ts`-Datei ziehen), bleibt ihr Verhalten gleich.
- [ ] Keine `fallow-ignore`-Kommentare und keine Ausnahmen in `.fallowrc.jsonc`.
- [ ] `npm run check` grün.

## Comments

Aus der Sichtung in Ticket quality/23 (`../research/fallow/crap-sichtung-2026-12-08.md`), Stand 1142c4c, Bereich übriger Code. Einordnung nach der Regel in 17: keine dieser Funktionen liegt über zyklomatisch 20 oder kognitiv 15, darum „Test ergänzen“.

Messen: `npm test` (schreibt `coverage/coverage-final.json`), dann `npm run quality -- health`. fallow meldet ab CRAP 30,0 (einschließlich); CRAP = CC² · (1 − Abdeckung)³ + CC. Bei 0 % ergibt zyklomatisch 5 genau 30, darum heißt das Ziel „unter 30“ statt „≤ 30“. Zeilen gelten für den Stand oben und können wandern.

Für Module, die `BrowserWindow` brauchen (`windows.ts`, `window-notice.ts`, `attention-window.ts`), hilft `tests/unit/fake-window.ts` aus Ticket testing/83; nötig ist es nicht, `vi.mock('electron')` geht auch.

Überschneidet sich mit Ticket 45 und 48: Tests, die dort entstehen, zählen hier mit, und umgekehrt.

2026-12-08, neu gemessen: `npm test` mit echter v8-Abdeckung, dann `npm run quality -- health`. Von den 16 aufgelisteten Funktionen werden 5 nicht mehr gemeldet (abgehakt), 11 weiter; 1 neue Befunde aus dem Bereich ergänzt. Grund für die Verbesserung: Komponententests aus Ticket testing/83 und die Tickets 39–49, testing/85, testing/89, testing/96 und testing/97 sowie herausgezogene Logik; vor diesem Zweig meldete dieselbe Messung auf PR 20 noch 164 CRAP-Befunde, jetzt 65. Zeilennummern stammen aus der neuen Messung.
