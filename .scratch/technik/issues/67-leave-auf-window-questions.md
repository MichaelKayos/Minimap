# 67: `leave.ts` auf `windowQuestions`

**What to build:** `leave.ts` baut den Mechanismus von `windowQuestions` nach (eigene Liste offener Fragen, eigene Listener für `destroyed` und `render-process-gone`) und bricht eine Frage beim Neuladen der Seite nicht ab. Es nutzt künftig `windowQuestions<boolean>`.

**Type:** task

**Blocked by:** 66

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt B1. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Die eigene `pending`-Liste und die eigenen Listener in `leave.ts` entfallen.
- Die frühe Antwort „erlaubt“ für abgestürzte oder ladende Seiten (`leave.ts:55`) bleibt.
- **Verhaltensänderung:** Ein Neuladen während der Frage zählt als „erlaubt“, wie bei den anderen Rückfragen.

## Dateien

- `src/main/leave.ts`, `leave.test.ts`

## Risiken

- E2E: Schließen und Beenden mit ungespeicherten Änderungen.

## Abnahmekriterien

- [ ] Test: Neuladen während der Frage beantwortet sie mit „erlaubt“ und hinterlässt keinen Listener.
- [ ] `leave.ts` importiert `electron` nicht mehr.
- [ ] `npm run check` grün.

## Comments
