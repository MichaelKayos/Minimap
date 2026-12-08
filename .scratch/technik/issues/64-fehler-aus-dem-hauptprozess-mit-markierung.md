# 64: Jeder Fehler aus dem Hauptprozess trägt die Markierung

**What to build:** Auch abgelehnte Eingaben und Absender kommen mit der Markierung `minimap-failure:` in der Oberfläche an. Eine reine Funktion `remoteFailure(error)` in `src/shared/failure.ts` liest sie; `readableError` fragt zuerst sie.

**Type:** task

**Blocked by:** 63

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt A3. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `router.ts:80-83` wirft Fehler der Eingabeprüfung und der Absenderprüfung heute ohne `ipcError` weiter; sie kommen als Text mit dem Präfix von Electron an. Künftig als `Failed` der Art `unexpected` oder einer neuen Art `invalidInput`.
- `remoteFailure(error: unknown): Failure | undefined` in `src/shared/failure.ts`. Keine Fehlerklasse: `contextBridge` kopiert Fehler und verwirft Klasse und eigene Felder, `instanceof` könnte in der Oberfläche nie zutreffen.
- Der Ausdruck für das Präfix „Error invoking remote method“ bleibt für fremde Fehler.

## Dateien

- `src/main/ipc/router.ts` (+ Test)
- `src/shared/failure.ts` (+ Test)
- `src/renderer/src/readable-error.ts` (+ Test)

## Risiken

- Protokolltexte für abgelehnte Anfragen und der sichtbare Text bei ungültiger Eingabe. E2E-Fälle zur Fehlerzeile beobachten.

## Abnahmekriterien

- [ ] Routertest: Eine abgelehnte Eingabe kommt mit Markierung an.
- [ ] Tests für `remoteFailure`: markierter Fehler, fremder Fehler, kein Fehler.
- [ ] Die vorhandenen Tests zu `readableError` laufen unverändert.
- [ ] `npm run check` grün.

## Comments
