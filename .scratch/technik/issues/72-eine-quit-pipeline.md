# 72: Eine Quit-Pipeline

**What to build:** Beim Beenden laufen die Schritte in einer festen Reihenfolge durch einen einzigen `will-quit`-Handler. Heute halten `compose.ts:172` (Terminals) und `diagnostics.ts:98` (Aufzeichnung) das Beenden unabhängig voneinander an und rufen jeweils selbst `app.quit()`.

**Type:** task

**Blocked by:** 69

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

- [ ] Unit-Test: Mit zwei wartenden Schritten wird `quit` genau einmal gerufen und die Reihenfolge eingehalten.
- [ ] Unit-Test: Ein Schritt, der wirft oder die Zeitgrenze reißt, hält das Beenden nicht auf.
- [ ] Der PTY-Port wird genau einmal geschlossen.
- [ ] `npm run check` grün.

## Comments
