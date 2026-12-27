---
stage: verify
---
# 30: Jeder Fehler aus dem Hauptprozess trägt die Markierung

**Früher:** `technik/64`

**What to build:** Auch abgelehnte Eingaben und Absender kommen mit der Markierung `minimap-failure:` in der Oberfläche an. Eine reine Funktion `remoteFailure(error)` in `src/shared/failure.ts` liest sie; `readableError` fragt zuerst sie.

**Type:** task

**Blocked by:** 29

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

- [x] Routertest: Eine abgelehnte Eingabe kommt mit Markierung an.
- [x] Tests für `remoteFailure`: markierter Fehler, fremder Fehler, kein Fehler.
- [x] Die vorhandenen Tests zu `readableError` laufen unverändert.
- [x] `npm run check` grün.

## Comments

- Umgesetzt (2026-12-08): Der Router schickt abgelehnte Eingaben und unbekannte Absender als `Failed` der Art `unexpected` mit Markierung (`ipcError`). Keine neue Art: Die vorhandene Art `invalid-input` meint Eingaben, die ein Handler fachlich ablehnt (leerer Name, kein Ordner); eine Ablehnung durch den Vertrag soll die Oberfläche nicht anders behandeln als bisher. Das Protokoll bekommt wie bisher den Fehler ohne Markierung, mit demselben Text.
- `remoteFailure(error)` in `src/shared/failure.ts` liest die Markierung am Anfang der Meldung oder nach einem „: “ (dem Vorsatz des Transports, unter Electron „Error invoking remote method '…': Error: “), ohne den Vorsatz selbst zu kennen. `readFailure` ist jetzt nur noch intern. `readableError` fragt zuerst `remoteFailure`; der Ausdruck für den Vorsatz bleibt für fremde Fehler.
- „Jeder Fehler“ gilt für alles, was der Router selbst ablehnt, und für `Failed` aus Handlern. Ein Handler, der einen gewöhnlichen Fehler wirft, schickt ihn wie bisher ohne Markierung (unverändert nach dem Entwurf); `readableError` liest ihn über den Vorsatz.
- Sichtbarer Unterschied: Der Text einer abgelehnten Eingabe ist derselbe, wird aber wie jeder markierte Fehler nicht mehr auf 200 Zeichen und die erste Zeile gekürzt und hat keine „Details“. Die Meldungen des Routers sind einzeilig; lang werden sie nur bei vielen Fehlern in einer Eingabe.
- Nicht geprüft (E2E nicht gelaufen): Fälle mit Fehlerzeile für abgelehnte Anfragen.
- Erster Lauf von `npm run check` scheiterte an oxlint (`src/main/ipc/router.test.ts:118: no-unsafe-optional-chaining` im neuen Routertest); behoben, der zweite Lauf ist grün.
