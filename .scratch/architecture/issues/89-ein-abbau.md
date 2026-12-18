---
stage: verify
---

# 89: Ein Abbau: Beenden und `dispose` aus einer Liste

**Früher:** `technik/163`

**What to build:** Ein Abbau: Beenden und `dispose` aus einer Liste.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../specs/politur.md), Paket 1.2. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 3.2. **Was:** Eine Liste von Ressourcen im Zusammenbau; eine Ressource darf ein asynchrones `shutdown()` nennen. Die Schritte des Beendens entstehen aus der Liste und enden mit `dispose()`. `disposeAll` fängt je Eintrag und protokolliert. Die Reihenfolge stimmt: erst die Bereiche der Fenster, dann der PTY-Port. `Disposable` hat eine Definition statt drei; `disposeAll` zieht aus `ipc/routes/`.

## Abnahmekriterien

- [x] Ein Test: Wirft ein `dispose`, laufen die übrigen und der Fehler steht im Protokoll.
- [x] Ein Test mit falscher Hülle: Nach dem Beenden ist jede Ressource freigegeben, die `own()` bekommen hat, in der genannten Reihenfolge.
- [x] `quit-flow.ts` nennt keine einzelnen Schritte der App mehr; ein neuer Dienst braucht nur `own()`.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
- 2026-12-09, umgesetzt (Branch `pol/technik-163`), Kriterien zur Prüfung offen:
  - Eine Liste: `src/main/app/lifecycle.ts` (`createLifecycle(log)` mit `own`, `dispose`, `disposed`, `quitSteps`). Eine Ressource ist ein `Disposable` oder ein `Shutdown` (`name`, `shutdown(): Promise<void> | void`, `dispose` optional). `quitSteps()` liefert jedes `shutdown` (das Jüngste zuerst) und zuletzt `dispose`; `quitFlow` bekommt `steps: lifecycle.quitSteps` und fragt sie erst bei `will-quit`. `appQuitSteps` ist weg; `quit-flow.ts` kennt weder Terminals noch Aufzeichnung noch PTY-Port.
  - Reihenfolge: `compose.ts` meldet den PTY-Port jetzt vor den Bereichen der Fenster an; der Abbau läuft rückwärts, also erst Bereiche, dann Port. Die Schritte beim Beenden bleiben wie vorher: `terminals.detach`, `diagnostics.stop`, `terminals.settle` (über `ownTerminalDrain` in `quit-drain.ts`, damit die Wartezeit weiter ab dem Trennen läuft), danach `dispose` statt `pty.shutdown` (der Port endet darin als letzter Eintrag vor `logUncaught`). Neu: Beim Beenden läuft jetzt auch der Abbau (Routen, Menü, Zeitgeber der Sessions, Zuhörer der Hülle).
  - `Disposable` einmal in `src/main/ports/disposable.ts`; die Kopien in `ports/app-shell.ts`, `ports/pty.ts`, `page/window-scope.ts` und der Alias in `adapters/node-pty/handle.ts` sind weg. `disposeAll` zog nach `src/main/lifecycle/dispose-all.ts` (Zone `main`, erreichbar aus `ipc`, `app` und `page`), fängt je Eintrag und schreibt `log.error(operation, error)`; `WindowScope.dispose` nutzt es auch. Dafür bekommen `routeEnvironments` und `routeGit` das Protokoll, `routeApp` `error` im `log`.
  - Tests: `tests/unit/main/lifecycle/dispose-all.test.ts` (wirft ein `dispose`, laufen die übrigen, Fehler im Protokoll), `tests/unit/main/app/lifecycle.test.ts` (Schritte aus `own()`, ein neuer Dienst nur mit `own()`, werfendes `dispose`), `tests/unit/main/app/compose.test.ts` „gibt nach dem Beenden jede Ressource frei …“ (falsche Hülle unter `win32`: `before-quit`, Rückfrage, `will-quit`; danach nichts mehr angemeldet, Reihenfolge `bereich.terminal` vor `pty.helfer.ende`; scheitert, wenn der Port nach den Bereichen angemeldet wird, geprüft). Die Fälle von `appQuitSteps` in `quit-flow.test.ts` laufen jetzt über die Liste.
  - Läufe: `npm run typecheck`, `npm run lint`, `npm run check:fast` (33 Dateien, 387 Tests grün), `npx vitest run --project lint` (16 Dateien grün), `npm run quality:change -- --base feature/fundament`: „No introduced issues in 41 changed files“. E2E gezielt: `MINIMAP_E2E_GREP="Beenden" … --stage=fake` 4 bestanden, 1 übersprungen; `MINIMAP_E2E_GREP="Zweite Stufe: echte Plattform" … --stage=real` 3 bestanden, 1 übersprungen (der Fall „fragt beim Beenden …“ braucht die Session aus dem Fall davor). Nur Linux.
- 2026-12-10, Abschluss Welle 1: `npm run check` grün (488 Testdateien, 5431 Tests), `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen Befund, `npm run test:e2e` grün (alle vier Stufen), CI auf PR 20 (Stand `82069c59`) grün unter Windows und macOS ([Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48430841464), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48430841478); unter macOS im zweiten Lauf, der erste scheiterte am Wackelfall aus terminal/31). Alle Kriterien abgehakt, in die Prüfspalte.
