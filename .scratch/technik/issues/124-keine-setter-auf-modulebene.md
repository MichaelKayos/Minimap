# 124: Keine `provide…`- und `init…`-Setter mehr

**What to build:** Acht Setter müssen beim Start in fester Reihenfolge laufen, und 41 Deklarationen von `let`, `Map` und `Set` auf Modulebene in 27 Dateien halten Zustand des Hauptprozesses. Der Zusammenbau reicht stattdessen Objekte weiter.

**Type:** task

**Blocked by:** 123, 110

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- Die Setter: `setWindowHost`, `initAppFiles`, `provideAppData`, `logToFolder`, `providePages`, `provideSystemHost`, `initSessions`, `setClaudeReady` (`compose.ts:78,87-99,104`).
- Jeder wird zu einem Objekt, das `compose` anlegt und übergibt: `appFiles`, `appData`, `logger`, `pages` (für `broadcast`), `systemHost`, `sessions`, `claudeReady`.
- Zustand auf Modulebene zieht in diese Objekte, zuerst dort, wo er Tests zum Zurücksetzen zwingt: `sessions/index.ts` (5), `windows.ts` (3), `terminals.ts` (3), `attention-window.ts` (3), `stop.ts` (2), `open-environment.ts` (2).
- Vorbild und Warnung: Obsidian brauchte von 1.3.5 bis 1.6.0, um das globale `app` loszuwerden (Review 5.2, O5).
- Ein Lint-Test hält die Zahl der `let`/`Map`/`Set` auf Modulebene in `src/main` (ohne Adapter) fest; sie darf nur fallen.

## Abnahmekriterien

- [x] Keine exportierte Funktion `provide…` oder `init…` mehr in `src/main` (Lint-Test).
- [x] Die Zahl der Zustands-Deklarationen auf Modulebene ist mindestens halbiert und gepinnt; vorher und nachher stehen unter `## Comments`.
- [x] Kein Unit-Test setzt Modulzustand über einen Setter zurück.
- [x] E2E-Stufe `fake` ist grün.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.3.
- 2026-12-09, umgesetzt (Agent, Linux). Was entfiel und was es ersetzt:
  - Weg sind alle Setter auf Modulebene: `provideAppData` (Datei `app-data.ts` gelöscht), `initAppFiles` → `createAppFiles`, `provideSystemHost` (nur noch der Typ `SystemHost`), `provideWindowRegistry` (Datei `window-registry.ts` gelöscht, das Register kommt aus `createWindows(…).registry`), `provideEnvironmentFiles` und `provideGitFiles` (beide Dateien gelöscht, technik/110), `providePages` → `broadcaster(pages)`, `provideEnvironmentWindows` → `createEnvironmentOpener`, `initSessions` → `createSessions`, `initLanguage` → `createLanguage(…).useChosenLanguage`, `setWindowHost` und `closeWithoutAskingWhen` → Teile von `createWindows`, `setClaudeReady` → `createClaudeReady`.
  - Ebenfalls zu Objekten, die `compose` anlegt: Diagnose (`createDiagnostics`), „Automatisch speichern“, Breite, Einklappen und Reiter der Seitenleiste, eingeklappte Backlog-Abschnitte und Board-Einstellungen (`create…`), das Menü (`installMenu(parts)`).
  - Die Ports gehen als Parameter bis zu ihren Nutzern: `EnvironmentFiles` (Explorer, Workflow, Einrichtung, Ordner, Neue Session), `GitFiles` (Branch-Wächter), `SystemHost` (Dialoge, Shell, Zwischenablage; `showNotice(dialog, page, notice)`, `askToLeave(page, dialog)`, `askQuit(count, { dialog, windows })`, `openEntry(parts, …)`), das Fenster-Register (alle Routen; `environmentPathIn(registry)` statt `environmentPathOf`). `routeAll` bekommt alles in `RouteDependencies`, jede Route nimmt sich ihren Teil. `fromAppWindow(isAppPage)` nimmt die Prüfung der Seite aus `createWindows`.
- Zahl der Deklarationen von `let`, `Map`, `Set` (auch `WeakMap`, `WeakSet`) auf Modulebene in `src/main` ohne Adapter, gezählt wie im Lint-Test `tests/lint/zustand-auf-modulebene.test.ts`: **vorher 71 in 35 Dateien, nachher 30 in 16 Dateien**; gepinnt als Grenze 30. Die 41 aus dem Review zählten anders (ohne die Sammlungen für Vorschau und Dateiliste usw.); dieselbe Zählung ergab vor dem Umbau 71.
- Abweichungen vom Entwurf:
  - `logToFolder` bleibt als einzige Senke auf Modulebene: Gut 30 Module protokollieren über `logError`/`logInfo`, ohne dass der Zusammenbau sie kennt; sie alle umzustellen sprengte dieses Ticket. Neu ist `folderLog(folder)` als Objekt ohne Modulzustand; `compose` setzt den Ordner einmal, `logUncaught(process, logger)` und `uiErrorReporter(log)` nehmen das Protokoll als Parameter. Die Tests prüfen `folderLog` und setzen nichts mehr über `logToFolder` zurück. Vorschlag: eigenes Ticket für den Logger als Parameter.
  - `terminals.ts` (6), `attention-window.ts` (4), `stop.ts` (2), `window-title.ts` (2) und einige andere behalten ihren Zustand; für die Halbierung war das nicht nötig. Ihre Tests setzen keinen Zustand über Setter zurück (`terminals.test.ts` meldet den Zuhörer jetzt über `dispose()` ab statt mit einem leeren neuen).
  - `vi.resetModules()` steht in `tests/unit/main` nur noch in `adapters/node-pty/win32/pty.test.ts` (Adapter, nicht Teil dieses Tickets); die Tests von Sprache, Seitenleiste, Board, Fenster usw. legen stattdessen je Fall ein frisches Objekt an.
  - Die globale Setup-Datei `tests/unit/main/setup-files.ts` (setzte den Datei-Port für alle Tests) ist weg; Tests reichen den Port selbst weiter.
- Prüfung: `VITEST_MAX_WORKERS=1 npm run check` grün (Exit 0; 460 Testdateien, 5105 Tests bestanden, 15 übersprungen wie vorher). `npm run quality:change -- --base feature/fundament`: „No introduced issues in 125 changed files“ (Exit 0).
- Nicht geprüft: E2E-Stufe `fake` (läuft der Koordinator nach dem Merge), darum bleibt das Kriterium offen und das Ticket in seiner Spalte. Kein Lauf der gestarteten App, nichts unter Windows oder macOS; der Start ist nur über `tests/unit/main/app/compose.test.ts` mit falscher Hülle geprüft.
- 2026-12-09, Review: Alle Kriterien halten, gegen e880c9a4 und den Stand auf `feature/fundament` (e3e3d7e4) geprüft. Kein exportiertes `provide…`/`init…` in `src/main` (Lint-Test `tests/lint/zustand-auf-modulebene.test.ts` grün; nachgezählt mit derselben Zählung: vor e880c9a4 71 Deklarationen in 35 Dateien und 22 exportierte `provide…`/`init…`/`set…`, danach 30 in 16, heute 27 in 14 bei Grenze 29 nach technik/129). Kein Test setzt Modulzustand über einen Setter zurück (`logToFolder` nur noch in `compose.ts`; `vi.resetModules()` nur im Adapter-Test `node-pty/win32/pty.test.ts`). Gestrichene Tests und Einträge in `feste-texte.test.ts` gehören zu entfernten Wächtern „… fehlt.“; keine neuen eslint-disable, fallow-ignore oder Unterdrückungen. `npx vitest run tests/lint/zustand-auf-modulebene.test.ts tests/lint/feste-texte.test.ts tests/unit/main`: 132 Dateien, 1496 Tests bestanden. E2E `fake` und `npm run check` grün im Wellenlauf `npm run check:full` bei 4ebcace3 (Exit 0; E2E fake 101 bestanden, 6 übersprungen). `logToFolder` als Senke auf Modulebene ist vom Kriterium nicht erfasst und als Abweichung begründet; den Logger als Parameter übernimmt technik/147.
