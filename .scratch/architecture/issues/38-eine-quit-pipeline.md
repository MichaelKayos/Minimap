---
stage: verify
---
# 38: Eine Quit-Pipeline

**Früher:** `technik/72`

**What to build:** Beim Beenden laufen die Schritte in einer festen Reihenfolge durch einen einzigen `will-quit`-Handler. Heute halten `compose.ts:172` (Terminals) und `diagnostics.ts:98` (Aufzeichnung) das Beenden unabhängig voneinander an und rufen jeweils selbst `app.quit()`.

**Type:** task

**Blocked by:** 35

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt B, neu. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `src/main/app/quit-pipeline.ts`: `quitPipeline(steps: Array<() => Promise<void> | void>)`. Ein Handler, der einmal anhält, die Schritte der Reihe nach ausführt (erst Diagnose beenden, dann Terminals leeren, dann PTY-Port schließen) und genau einmal beendet.
- Ein Schritt, der wirft oder hängt, hält das Beenden nicht auf: Fehler ins Protokoll, Zeitgrenze je Schritt.
- Die Rückfrage vor dem Beenden (`before-quit`, `quit.ts:111`) bleibt davor.

## Dateien

- `src/main/app/quit-pipeline.ts` (neu, + Test)
- `src/main/app/compose.ts`, `src/main/app/quit-drain.ts`
- `src/main/diagnostics.ts` (`finishDiagnosticsOnQuit`)

## Risiken

- E2E: Beenden während einer Diagnoseaufzeichnung; Beenden mit offenen Terminals. Unter Windows wartet das Beenden auf die Terminals, unter macOS und Linux nicht: so lassen.

## Abnahmekriterien

- [x] Unit-Test: Mit zwei wartenden Schritten wird `quit` genau einmal gerufen und die Reihenfolge eingehalten.
- [x] Unit-Test: Ein Schritt, der wirft oder die Zeitgrenze reißt, hält das Beenden nicht auf.
- [x] Der PTY-Port wird genau einmal geschlossen.
- [x] `npm run check` grün.

## Comments

- Umsetzung (8. Dezember 2026): `src/main/app/quit-pipeline.ts` mit `quitPipeline(app, steps, { log, stepLimitMs })`: ein `will-quit`-Handler, Schritte `{ name, run }` der Reihe nach, genau ein `app.quit()` am Schluss; ein weiteres `will-quit`, während die Schritte laufen, wird nur angehalten. Zeitgrenze je Schritt 10 s (`QUIT_STEP_LIMIT_MS` in `compose.ts`), Fehler und gerissene Grenze stehen mit dem Namen des Schritts im Protokoll. `compose.ts` registriert nur noch die Pipeline; `finishDiagnosticsOnQuit` ist jetzt `finishDiagnostics()` (ein Versprechen nur bei laufender Aufzeichnung), `quit-drain.ts` ist jetzt `terminalDrain` mit `detach` und `settled`. Die Rückfrage (`before-quit`, `quit.ts`) ist unverändert davor; `quit-question.ts` ist nicht berührt. `npm run check` grün (382 Testdateien).
- Tests: `quit-pipeline.test.ts` mit einem falschen `app` (EventEmitter; `quit()` löst wie Electron erneut `will-quit` aus): Reihenfolge und genau ein `quit` mit zwei wartenden Schritten, dabei zwei weitere Beenden-Anfragen, während die Schritte laufen; Wurf und Ablehnung; gerissene Zeitgrenze (falsche Zeitgeber); ohne wartenden Schritt kein Anhalten. Dazu zwei Fälle mit den Schritten wie in `compose.ts` gegen `fakePtyPort`: `shutdown` genau einmal, unter Windows erst nach den Terminals. `quit-drain.test.ts` und der Fall in `diagnostics.test.ts` folgen den neuen Funktionen.
- Abweichung vom Entwurf (Reihenfolge): Der Entwurf nennt „erst Diagnose beenden, dann Terminals leeren, dann PTY-Port schließen“. Umgesetzt ist die Reihenfolge von heute, wie vom Koordinator verlangt (gleiche beobachtbare Reihenfolge): 1. Terminals trennen (`terminals.detach`; die 5-s-Wartezeit unter Windows läuft ab hier), 2. Aufzeichnung speichern (`diagnostics.stop`), 3. auf die Terminals warten (`terminals.settle`), 4. PTY-Port schließen (`pty.shutdown`). Heute trennte der erste `will-quit`-Handler die Terminals, bevor der zweite die Aufzeichnung stoppte, und beide warteten nebeneinander; so wartet das Beenden weiter höchstens so lange wie der längere von beiden, statt die Zeiten zu addieren.
- Verhalten:
  - Gibt kein Schritt ein Versprechen zurück (macOS und Linux ohne Aufzeichnung, Windows ohne laufende Terminals), hält die Pipeline `will-quit` nicht an; die App endet wie bisher beim ersten `will-quit`.
  - Neu: `pty.shutdown()` läuft auch unter macOS und Linux, einmal (dort ohne Wirkung). Unter Windows lief `stopPtyHelper` bisher bei jedem weiteren `will-quit` nach dem Warten noch einmal; jetzt genau einmal.
  - Neu: Die Aufzeichnung hat beim Speichern eine Zeitgrenze von 10 s (vorher keine). Reißt sie, endet die App trotzdem, die Aufzeichnung kann dann unvollständig sein.
  - Unter Windows wartet das Beenden auf die Terminals, unter macOS und Linux nicht: unverändert (`waitsForExitsOnQuit`).
- E2E nicht ausgeführt (Koordinator): Beenden mit offenen Terminals (normale Stufe), Beenden mit laufender Session in `tests/e2e/real/start.e2e.mjs`, und, falls vorhanden, Beenden während einer Diagnoseaufzeichnung. Windows (Warten auf die Terminals beim Beenden) nur gegen den falschen Port geprüft; Abnahme in Ticket 91.
