---
stage: verify
---
# 48: `SessionAccess`: die Regel „wer darf anhängen“ als reine Funktion

**What to build:** `SessionAccess`: die Regel „wer darf anhängen“ als reine Funktion.

**Type:** task

**Blocked by:** [sessions/46](46-offener-start-blockiert-anhaengen.md), [terminal/28](../../terminal/issues/28-nach-clear-bleibt-altes-anhaengen.md), [terminal/29](../../terminal/issues/29-start-terminal-haengt.md)

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 2.6, Größe L, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.5. **Was:** Eine reine Funktion in `src/shared` für den Zugang zu einer Session: reserviert, wird fortgesetzt, wird gestoppt, angehängt, endet. Sie ersetzt die Kette `mayAttach → resumeClaimFor → undisturbedByStop → terminalsEnded → attachTerminal` und die 13 Halter auf Modulebene in `terminals`, `start-terminal`, `resume`, `new-session`, `stop`, `rename`. Erzeugt im Zusammenbau. Mit Fixture-Tabelle; die Invariante „je Session höchstens ein Prozess, der schreibt“ wird nach jedem Schritt geprüft.

## Abnahmekriterien

- [x] Die Tabelle deckt: zwei Fenster wollen dieselbe Session; Anhängen während Stoppen, Fortsetzen und Umbenennen; Neuladen mitten im Anhängen; `/clear`; Start in einem anderen Fenster.
- [x] Die Tests der Route kommen ohne Mock der Geschwister aus.
- [x] Das Verhalten in E2E (`07-terminal-anhaengen`, `06-rueckfragen`) ist unverändert.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
- 2026-12-10, umgesetzt (Branch `pol/sessions-48`), Kriterien nicht abgehakt: `npm run check` lief nicht (Regel der Welle, andere Agenten auf der Maschine).
  - **Änderung:** `nextAccess` in `src/shared/sessions/session-access.ts` entscheidet Start, Reservierung, Fortsetzen, Beenden, Umbenennen und die Stufen des Anhängens (`starts → resumes → stop → lookup → check → ending → ready`); der Lebenszyklus der Terminals liegt in ihrem Zustand (Ereignis `terminal`). Ausgeführt von `createTerminals` in `src/main/terminal/terminals.ts`, einmal in `src/main/app/compose.ts` gebaut und über `terminals` in die Abhängigkeiten von Route, Start, Fortsetzen, Beenden und Umbenennen gereicht. Die Route `attach` liefert nur `lookUp` und `check`. `mayAttach`, `resumeClaimFor`, `releaseResume`, `undisturbedByStop`, `releaseNewSessionsOf` und die Modulfunktionen in `terminals.ts` sind weg.
  - **Halter auf Modulebene** in `terminals`, `start-terminal`, `resume`, `new-session`, `stop`, `rename`: vorher 14 (11 `let`/`Map`/`Set`, 3 `WindowPart`; das Review zählte 13), nachher 0. `MODULE_STATE_LIMIT` in `tests/lint/zustand-auf-modulebene.test.ts` von 24 auf 12.
  - **Tabelle** `fixtures/session-access/cases.json`, 18 Fälle, Invariante nach jedem Schritt (angehängt + endend, auch unter alter ID + laufendes Fortsetzen ≤ 1 je Session): zwei Fenster; Anhängen während Beenden (auch Beenden während des Nachschlagens, zwei Varianten), während Fortsetzen (anderes Fenster, andere Session, Fortsetzen beginnt während des Prüfens), während Umbenennen; Fortsetzen (Doppelklick, anderes Fenster, offene Session, wartet auf endendes `attach`); Neuladen beim Anhängen und beim Fortsetzen; `/clear` (Ende abwarten, Aufgeben nach `force`); Start in einem anderen Fenster (gleiche Umgebung, Unterordner, fremde Umgebung, eigener Start, ohne Umgebung, schon angehängt). Dazu die Lücke terminal/32 als Fall mit `knownGap`: Der Test erwartet die Verletzung, bis das Ticket sie schließt.
  - **Beleg:** Der Routentest `tests/unit/main/ipc/routes/terminal.test.ts` kommt ohne Mock der Geschwister aus (echte Bausteine, Attrappen nur für Ports); seine 25 Fälle liefen zuerst gegen die alte Kette (Commit `e4f88c0b`), danach unverändert gegen die neue, nur der Zusammenbau im Test änderte sich.
  - **Geprüft:** `npm run typecheck`, `npm run lint`, `npx vitest run --project node tests/unit/main tests/unit/shared/sessions tests/unit/shared/terminal` (148 Dateien grün), `tests/lint/zustand-auf-modulebene.test.ts`, `npm run quality:change -- --base c929f423` (keine neuen Befunde). E2E `--stage=fake` unter xvfb: `07-terminal-anhaengen` 6 bestanden, 1 übersprungen (nur Windows); `06-rueckfragen` 3 bestanden, 1 übersprungen (nur Windows).
  - **Abweichungen im Verhalten** (nur in Wettläufen, zugunsten der Regel): Ein Fortsetzen läuft erst, wenn kein `attach` der Session mehr endet. Beginnt ein Fortsetzen der Session, während ein Anhängen schon prüft, wartet das Anhängen kurz vor dem Start darauf; gehört es einem anderen Fenster, hängt es nicht an (vorher hängte es an). Zwei Anhängen derselben Session entscheidet weiter der Lebenszyklus (`refused elsewhere`).
  - **Nicht geprüft:** `npm run check` (Coverage, Budget, ESLint-Regeltests als Ganzes), Windows (Rückfrage mit Terminal, Absturz des Helfers), echte App von Hand (Neuladen, `/clear`), die ganze E2E-Suite.
- 2026-12-10, Abschluss Welle 2: `npm run check` grün (501 Testdateien, 5553 Tests), `npm run test:e2e` grün (alle vier Stufen), Standards- und Spec-Review durch. Kriterium 3: volle E2E-Suite grün (07 und 06 eingeschlossen). Bekannte Lücke als `knownGap` in der Tabelle: terminal/32.
