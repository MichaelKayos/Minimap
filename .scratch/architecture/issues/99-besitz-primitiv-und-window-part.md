---
stage: verify
---
# 99: Ein Besitz-Primitiv `createScope`; `WindowPart` entsteht im Zusammenbau

**Früher:** `technik/177`

**What to build:** Ein Besitz-Primitiv createScope; WindowPart entsteht im Zusammenbau.

**Type:** task

**Status:** ready-for-agent

Plan: [Politur](../specs/politur.md), Paket 3.2, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Entscheidung vom 10. Dezember 2026; 94; Effect-Bewertung, Vorschlag B. **Was:** `createScope(log, operation)` in `src/main/lifecycle/` trägt die Regeln von `own`/`dispose` einmal: rückwärts freigeben, `own` nach dem Ende gibt sofort frei, Fehler je Eintrag über `disposeAll`. `createLifecycle` (`src/main/app/lifecycle.ts`) und der Fensterbereich (`src/main/page/window-scope.ts`) nutzen es; der Fensterbereich ist ein Kind-Scope des App-Scopes, statt `own(scopes)` von Hand in `compose.ts`. `quitSteps` bleibt eine Sicht auf den App-Scope. Die fünf `new WindowPart()` auf Modulebene (`explorer/canvas-watch.ts`, `explorer/file-search.ts`, `explorer/watch.ts`, `explorer/preview-watch.ts`, `git/branch-watch.ts`) entstehen in der Funktion `create…`, die der Zusammenbau aufruft. Die Regel `allowedCalls.moduleState` fasst `new WindowPart()` auf Modulebene mit.

## Abnahmekriterien

- [x] Eine Implementierung von `own`/`dispose`; die vorhandenen Tests von Lebenszyklus und Fensterbereich laufen unverändert, und eine gemeinsame Suite prüft „`own` nach dem Ende gibt sofort frei“ an beiden.
- [x] `lifecycle.ts`, `window-scope.ts` und `lifecycle/index.ts` haben zusammen nicht mehr Zeilen als heute (234).
- [x] Kein `new WindowPart` auf Modulebene; eine Probe mit einem neuen scheitert an der Regel (`tests/lint/kein-zustand-auf-modulebene.test.ts`).
- [x] `tests/unit/main/app/compose.test.ts`: Zwei Aufrufe von `compose` teilen keinen `WindowPart`.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
- 2026-12-10, umgesetzt (Branch `pol/technik-174`), Kriterien nicht abgehakt, Spalte unverändert.
  - **Änderung:** `src/main/lifecycle/index.ts` hat jetzt neben `disposeAll` das eine Besitz-Primitiv `Scope` (`own`, `disown`, `dispose`, `alive`; rückwärts, nur einmal, nach dem Ende sofort, Fehler je Eintrag über `disposeAll`; mit `parent` ein Kind, das mit dem Elternbereich endet oder vorher für sich und sich dann dort abmeldet). `createLifecycle` (`src/main/app/lifecycle.ts`) ist eine Unterklasse mit `disposed` und `quitSteps` als Sicht auf die Liste; `WindowScope` ist eine Unterklasse mit der Operation „Fenster-Bereich beenden“. `createWindowScopes(log, parent?)`: Mit `parent` ist jeder Bereich einer Seite ein Kind der Liste der App; `compose.ts` gibt `lifecycle` mit, statt `own(scopes)`. Die fünf `WindowPart` entstehen in `createExplorerWatch`, `createPreviewWatch`, `createCanvasWatch`, `createFileSearch` (`src/main/explorer/`) und `createBranchWatch` (`src/main/git/`); `compose.ts` ruft sie im Aufruf von `routeAll` auf, die Routen bekommen sie als Parameter. `allowedCalls.moduleState` trifft `new WindowPart` auf Modulebene (Liste `collections` in `eslint.config.js`). `docs/architecture.md` nachgezogen.
  - **Zahlen:** `new WindowPart` auf Modulebene 5 → 0. Implementierungen von `own`/`dispose` 2 → 1. Zeilen `lifecycle.ts` + `window-scope.ts` + `lifecycle/index.ts`: 73 + 141 + 20 = 234 → 49 + 114 + 67 = 230.
  - **Kriterium 1:** erfüllt. `tests/unit/main/app/lifecycle.test.ts` und `tests/unit/main/page/window-scope.test.ts` ohne Änderung grün; neue Suite `tests/unit/main/app/scope.test.ts` prüft „`own` nach dem Ende gibt sofort frei“ (und „protokolliert statt zu werfen“) mit `describe.each` an Lebenszyklus und Fensterbereich, dazu den Fensterbereich als Kind der Liste (endet vor dem PTY-Port, nach dem Ende der Liste ist ein neuer Bereich sofort zu Ende).
  - **Kriterium 2:** erfüllt, 230 ≤ 234 (`wc -l`, nach `npm run format`).
  - **Kriterium 3:** erfüllt. `grep -rn "new WindowPart" src` zeigt nur Treffer in Funktionen. `tests/lint/kein-zustand-auf-modulebene.test.ts` hat zwei neue Proben (`const parts = new WindowPart<Thing>()`, `export const shared = …`) und eine innerhalb einer Funktion, die durchgeht; ohne die Regeländerung scheitern die zwei Proben (nachgestellt).
  - **Kriterium 4:** erfüllt. Neuer Fall in `tests/unit/main/app/compose.test.ts`: zwei Zusammenbauten, je fünf Nachrichten (Explorer, Vorschau, Canvas, Suche, Branch), die `WindowPart`-Objekte hinter `of`/`find` (über `mock.contexts`) sind je fünf und disjunkt. Mit einem `WindowPart` auf Modulebene in `file-search.ts` scheitert der Fall (nachgestellt). Dafür kennt das Fake-Fenster `environmentOf`.
  - **Abweichungen vom Plan:** (1) Das Primitiv ist eine Klasse `Scope` mit `new Scope(log, operation, parent?)`, keine Funktion `createScope(log, operation)`: Die unveränderten Tests bauen `new WindowScope(…)`, und eine Funktion plus Hülle in `WindowScope` und `createLifecycle` kam auf 274 Zeilen statt höchstens 234. Die Methoden sind gebundene Pfeilfunktionen, `const { own } = lifecycle` und `run: lifecycle.dispose` gehen weiter. (2) `own` nach dem Ende eines Fensterbereichs fängt und protokolliert jetzt einen Fehler beim Freigeben, wie der Lebenszyklus schon vorher; vorher flog er bis zum Aufrufer. (3) Die Liste der App ist jetzt eine Menge: Dieselbe Ressource zweimal mit `own` endet einmal (kommt im Code nicht vor). (4) Die Tests von `canvas-watch`, `file-search`, `preview-watch`, `watch` holen die Funktionen aus der Fabrik (je eine Zeile Import, eine Zeile Aufruf); die Signaturen der Funktionen sind gleich geblieben.
  - **Geprüft:** `npm run typecheck`, `npm run check:fast` (31 Dateien, 363 Tests grün), `npx vitest run --project node tests/unit/main/app tests/unit/main/page tests/unit/main/lifecycle`, `npx vitest run --project lint tests/lint/kein-zustand-auf-modulebene.test.ts`, `oxlint`, `eslint` auf allen geänderten Dateien (ohne Befund), `npm run quality:change -- --base feature/fundament` (kein Befund, beide Läufe), `npm run format`.
  - **Nicht geprüft:** `npm run check`, `npm run lint` über alles (der Lauf wurde vom System beendet, Exit 137, zu wenig Speicher neben den anderen Agenten; ersetzt durch `eslint` auf den geänderten Dateien), E2E, `build`/`budget`, Abdeckung.
- 2026-12-10, Nach Review Welle 3: `Scope<O extends object = Disposable>` in `src/main/lifecycle/index.ts`; `Lifecycle extends Scope<Disposable | Shutdown>`, `WindowScope` bleibt bei `Disposable`, ein Objekt ohne `dispose` geht dort nicht mehr durch (`@ts-expect-error` in der Suite). Der Elternbereich ist `ParentScope` (`own`/`disown` eines `Scope`), damit die Liste der App Eltern der Fensterbereiche bleibt. Getter `disposed` gestrichen, `compose.ts` und `lifecycle.test.ts` lesen `!lifecycle.alive`. Die gemeinsame Suite liegt jetzt unter `tests/unit/main/lifecycle/scope.test.ts` (Spiegel von `src/main/lifecycle/`). Abweichung: Von dort darf ein Test `src/main/app` nicht importieren (fallow, Zone `test-main`). Die Suite prüft darum `Scope` selbst und `WindowScope`, auch als Kind eines `Scope`; die Fälle mit der Liste der App (Elternbereich der Fenster, `Shutdown` nur dort) stehen in `tests/unit/main/app/lifecycle.test.ts`. Neu: „Was ein Bereich hält“ (`@ts-expect-error` für ein Objekt ohne `dispose` am Fensterbereich). `npx vitest run --project node tests/unit/main/lifecycle tests/unit/main/app tests/unit/main/page`: 12 Dateien, 90 Tests grün; `npm run typecheck` grün.
- 2026-12-10, Ende Welle 3: `npm run check` grün (522 Testdateien), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün. Alle Kriterien erfüllt, in die Prüfspalte.
