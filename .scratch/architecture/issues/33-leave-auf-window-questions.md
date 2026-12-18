---
stage: verify
---
# 33: `leave.ts` auf `windowQuestions`

**Früher:** `technik/67`

**What to build:** `leave.ts` baut den Mechanismus von `windowQuestions` nach (eigene Liste offener Fragen, eigene Listener für `destroyed` und `render-process-gone`) und bricht eine Frage beim Neuladen der Seite nicht ab. Es nutzt künftig `windowQuestions<boolean>`.

**Type:** task

**Blocked by:** 32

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

- [x] Test: Neuladen während der Frage beantwortet sie mit „erlaubt“ und hinterlässt keinen Listener.
- [x] `leave.ts` importiert `electron` nicht mehr.
- [x] `npm run check` grün.

## Comments

- `leave.ts` nutzt `windowQuestions(true)`: „abgebrochen“ heißt hier „erlaubt“. Die eigene Liste und die Listener auf `destroyed`/`render-process-gone` entfallen; Schließen, Absturz und Neuladen beenden die Frage über den Fenster-Bereich (`trackWindowScopes`).
- `askToLeave` nimmt `Page` (Port aus 32). `answerLeave` ist jetzt `questions.answer`, gleiche Signatur.
- `leave.test.ts` meldet seine Attrappen wie der Zusammenbau bei `trackWindowScopes` an; sonst endete ihr Bereich bei `destroyed` nicht. Der frühere Test auf entfernte Listener steckt im neuen Test zum Neuladen (vor und nach der Frage dieselben Listener).
- Nicht geprüft: E2E „Schließen und Beenden mit ungespeicherten Änderungen“ und Neuladen während der Frage (nur Unit-Tests gelaufen).
