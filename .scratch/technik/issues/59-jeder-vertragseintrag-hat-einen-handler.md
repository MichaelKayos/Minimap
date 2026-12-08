# 59: Jeder Vertragseintrag hat einen Handler

**What to build:** Ein Test registriert alle Routen gegen einen aufzeichnenden Router und vergleicht sie mit dem Vertrag: Jede Anfrage und jede Nachricht hat genau einen Handler.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt A9. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Neu `src/main/ipc/routes/coverage.test.ts`: ruft alle 13 `route*`-Funktionen (`compose.ts:123-140`) mit falschen Abhängigkeiten auf.
- Falls nötig eine kleine Funktion `routeAll(router, deps)` aus `compose.ts` herausziehen, damit die Liste nicht doppelt steht.
- Dazu `leaveRequested` und `answerLeave`, die außerhalb von `contract` liegen.

## Dateien

- neuer Test
- `src/main/app/compose.ts` (nur für `routeAll`)

## Risiken

- Nebenwirkungen beim Import der Routenmodule; Abhängigkeiten als Fakes übergeben.

## Abnahmekriterien

- [ ] Der Test scheitert, wenn eine Route entfernt wird oder ein Eintrag zweimal registriert ist.
- [ ] Die Liste der Routen steht an einer Stelle.
- [ ] `npm run check` grün.

## Comments
