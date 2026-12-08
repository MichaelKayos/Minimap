# 97: Beenden hängt, wenn die Oberfläche nicht antwortet

**What to build:** Die Rückfrage vor dem Beenden und vor dem Schließen eines Fensters wartet ohne Zeitgrenze auf die Antwort der Oberfläche. Hängt die Oberfläche, ohne abzustürzen, bleibt `asking` wahr, und jedes weitere Beenden wird verschluckt.

**Type:** bug

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.5. Plan: [Fundament](../specs/fundament.md), Welle 0.

## Was passiert

Die Rückfrage vor dem Beenden und vor dem Schließen eines Fensters wartet ohne Zeitgrenze auf die Antwort der Oberfläche. Hängt die Oberfläche, ohne abzustürzen, bleibt `asking` wahr, und jedes weitere Beenden wird verschluckt.

## Was passieren sollte

Antwortet die Oberfläche nicht, fragt die App nach einer Zeitgrenze mit dem Dialog des Systems; ein zweites Beenden wirkt.

## Entwurf

- `src/main/quit.ts:111-126`: `asking` wird erst im `finally` zurückgesetzt; `askQuit` und `askToLeave` warten ohne Grenze (`window-question.ts:25-42`). `unresponsive` wird nur protokolliert (`page-health.ts:41`). Dasselbe gilt für das Schließen eines Fensters (`windows.ts:55-66`).
- Eine Frage endet bei `unresponsive` und nach einer Zeitgrenze (Vorschlag 10 s) mit „abgebrochen“; danach fragt `dialogHost().message`.
- `allowed` (`quit.ts:109`) und `quitting` (`windows.ts:41`) werden zurückgesetzt, wenn das Beenden danach doch nicht stattfindet.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach (die Seite beantwortet die Frage nie) und läuft nach der Behebung durch: Nach der Zeitgrenze fragt der Dialog des Systems.
- [ ] Test: Ein zweites `before-quit` während einer offenen Frage geht nicht verloren, sobald die erste endet.
- [ ] Test: Nach einem abgebrochenen Beenden fragt das nächste Schließen eines Fensters wieder nach ungespeicherten Änderungen.
- [ ] `quit.ts` hat Unit-Tests (heute 0 % Abdeckung).
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.5.
