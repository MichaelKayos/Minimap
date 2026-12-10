# 174: Ein Besitz-Primitiv `createScope`; `WindowPart` entsteht im Zusammenbau

**What to build:** Ein Besitz-Primitiv createScope; WindowPart entsteht im Zusammenbau.

**Type:** task

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 3.2, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Entscheidung vom 10. Dezember 2026; technik/170; Effect-Bewertung, Vorschlag B. **Was:** `createScope(log, operation)` in `src/main/lifecycle/` trägt die Regeln von `own`/`dispose` einmal: rückwärts freigeben, `own` nach dem Ende gibt sofort frei, Fehler je Eintrag über `disposeAll`. `createLifecycle` (`src/main/app/lifecycle.ts`) und der Fensterbereich (`src/main/page/window-scope.ts`) nutzen es; der Fensterbereich ist ein Kind-Scope des App-Scopes, statt `own(scopes)` von Hand in `compose.ts`. `quitSteps` bleibt eine Sicht auf den App-Scope. Die fünf `new WindowPart()` auf Modulebene (`explorer/canvas-watch.ts`, `explorer/file-search.ts`, `explorer/watch.ts`, `explorer/preview-watch.ts`, `git/branch-watch.ts`) entstehen in der Funktion `create…`, die der Zusammenbau aufruft. Die Regel `allowedCalls.moduleState` fasst `new WindowPart()` auf Modulebene mit.

## Abnahmekriterien

- [ ] Eine Implementierung von `own`/`dispose`; die vorhandenen Tests von Lebenszyklus und Fensterbereich laufen unverändert, und eine gemeinsame Suite prüft „`own` nach dem Ende gibt sofort frei“ an beiden.
- [ ] `lifecycle.ts`, `window-scope.ts` und `lifecycle/index.ts` haben zusammen nicht mehr Zeilen als heute (234).
- [ ] Kein `new WindowPart` auf Modulebene; eine Probe mit einem neuen scheitert an der Regel (`tests/lint/kein-zustand-auf-modulebene.test.ts`).
- [ ] `tests/unit/main/app/compose.test.ts`: Zwei Aufrufe von `compose` teilen keinen `WindowPart`.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
