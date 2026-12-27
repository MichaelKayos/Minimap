---
stage: verify
---
# 05: Beenden hängt, wenn die Oberfläche nicht antwortet

**Früher:** `technik/97`

**What to build:** Die Rückfrage vor dem Beenden und vor dem Schließen eines Fensters wartet ohne Zeitgrenze auf die Antwort der Oberfläche. Hängt die Oberfläche, ohne abzustürzen, bleibt `asking` wahr, und jedes weitere Beenden wird verschluckt.

**Type:** bug

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.5. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 0.

## Was passiert

Die Rückfrage vor dem Beenden und vor dem Schließen eines Fensters wartet ohne Zeitgrenze auf die Antwort der Oberfläche. Hängt die Oberfläche, ohne abzustürzen, bleibt `asking` wahr, und jedes weitere Beenden wird verschluckt.

## Was passieren sollte

Antwortet die Oberfläche nicht, fragt die App nach einer Zeitgrenze mit dem Dialog des Systems; ein zweites Beenden wirkt.

## Entwurf

- `src/main/quit.ts:111-126`: `asking` wird erst im `finally` zurückgesetzt; `askQuit` und `askToLeave` warten ohne Grenze (`window-question.ts:25-42`). `unresponsive` wird nur protokolliert (`page-health.ts:41`). Dasselbe gilt für das Schließen eines Fensters (`windows.ts:55-66`).
- Eine Frage endet bei `unresponsive` und nach einer Zeitgrenze (Vorschlag 10 s) mit „abgebrochen“; danach fragt `dialogHost().message`.
- `allowed` (`quit.ts:109`) und `quitting` (`windows.ts:41`) werden zurückgesetzt, wenn das Beenden danach doch nicht stattfindet.

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach (die Seite beantwortet die Frage nie) und läuft nach der Behebung durch: Nach der Zeitgrenze fragt der Dialog des Systems.
- [x] Test: Ein zweites `before-quit` während einer offenen Frage geht nicht verloren, sobald die erste endet.
- [x] Test: Nach einem abgebrochenen Beenden fragt das nächste Schließen eines Fensters wieder nach ungespeicherten Änderungen.
- [x] `quit.ts` hat Unit-Tests (heute 0 % Abdeckung).
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.5.
- 2026-12-08, umgesetzt (Linux): `window-question.ts` bekommt eine Zeitgrenze (`QUESTION_TIMEOUT_MS`, 10 s) mit einer Ersatzfrage `unanswered`; `quit-question.ts` fragt danach über `askNatively`, `leave.ts` über einen neuen Dialog des Systems (`dialogs.leaveUnanswered`, de/en: „Trotzdem schließen“ / „Offen lassen“, vorgewählt: offen lassen). `stop-question.ts` bleibt ohne Grenze (nicht Teil des Tickets). `quit.ts` merkt sich ein `before-quit` während der offenen Frage und fragt nach deren Ende erneut, wenn die App nicht endet. Tests: neu `tests/unit/main/quit.test.ts`, erweitert `leave.test.ts` und `quit-question.test.ts`.
- Abweichungen vom Entwurf: (1) `unresponsive` beendet die Frage nicht vorzeitig, nur die Zeitgrenze; der `Page`-Port kennt keine Ereignisse, und das Protokollieren in `page-health.ts` blieb unverändert. (2) `allowed` und `quitting` werden nicht zurückgesetzt: Beide werden erst gesetzt, wenn das Beenden beschlossen ist; ein abgebrochenes oder abgelaufenes Beenden setzt sie nie, der Test dazu prüft, dass `allowClosing` dann nicht gerufen wird. (3) `windows.ts`: ein `.catch` mit Protokoll am `askToLeave` ergänzt, damit ein Fehler nicht als unbehandelte Ablehnung endet.
- Nach einer abgelaufenen Frage nach dem Beenden fragt ein weiteres `before-quit` neu; dasselbe nach „Abbrechen“ im zweiten Fall (ein wiederholtes Cmd+Q fragt also nach, wenn es während der Frage kam).
- `npm run check` lief nach dem Rebase auf `feature/fundament` grün, mit `--maxWorkers=2` im Testschritt, weil das Standardlauf auf dieser Maschine vom Speicher beendet wurde („Killed“) oder bei Last Zeitüberschreitungen in unbeteiligten Renderer-Tests hatte. Nicht auf Windows oder macOS geprüft, kein E2E; die Zeitgrenze mit echter hängender Oberfläche ist nur gegen Fakes getestet.
