---
stage: build
---
# 80: Logger als Parameter statt Senke auf Modulebene

**Früher:** `technik/147`

**What to build:** `src/main/logger.ts` behält nach `65` als einzige Senke auf Modulebene `processLog`, gesetzt über `logToFolder(path)`. Gut 30 Module im Hauptprozess protokollieren über `logError` und `logInfo`, ohne dass der Zusammenbau sie kennt. Der Logger wird wie die übrigen Teile in `compose` gebaut und als Parameter durchgereicht; `logToFolder` und die Senke entfallen.

**Type:** task

**Status:** resolved

Bezug: [124](65-keine-setter-auf-modulebene.md), Kommentar "logToFolder bleibt"; [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../specs/fundament.md), Welle 3 (Nacharbeit).

## Entwurf

- `folderLog(folder)` gibt es seit `65` als Objekt ohne Modulzustand; `logUncaught(process, log)` und `uiErrorReporter(log)` nehmen es schon als Parameter. Dieses Objekt (oder ein schmaler Typ `Logger` mit `error` und `info`) ist das, was durchgereicht wird.
- `compose` baut den Logger einmal aus dem Ordner der App und gibt ihn den Teilen, die ihn brauchen: Routen über `RouteDependencies`, die von `compose` gebauten Objekte (`createWindows`, `createSessions`, …) über ihre Fabriken. Module, die nur Funktionen sind, bekommen ihn als Argument oder über das Objekt, das sie aufruft.
- Adapter unter `adapters/` dürfen ihn ebenfalls als Parameter bekommen; ein Adapter importiert `logError` nicht mehr.
- `logToFolder`, `logError`, `logInfo` und `processLog` verschwinden aus `logger.ts`. Der Lint-Test `tests/lint/zustand-auf-modulebene.test.ts` zählt danach eine Deklaration weniger; der Deckel sinkt mit.
- Tests übergeben einen Fake-Logger statt `logError` per `vi.mock` zu ersetzen; wo ein Test heute prüft, dass ein Fehler protokolliert wird, prüft er den Fake.
- Nicht Teil dieses Tickets: andere Modulzustände, die `65` stehen ließ (`terminals.ts`, `attention-window.ts`, `stop.ts`, `window-title.ts`).

## Abnahmekriterien

- [x] `src/main/logger.ts` hat keinen Zustand auf Modulebene mehr; `logToFolder`, `logError` und `logInfo` gibt es nicht mehr, kein Modul in `src/main` importiert sie.
- [x] `compose` baut den Logger und reicht ihn durch; ein Test zeigt, dass ein Fehler in einer Route im übergebenen Logger landet.
- [x] Der Deckel in `tests/lint/zustand-auf-modulebene.test.ts` ist um die Senke gesenkt.
- [x] E2E-Stufe `fake` ist grün (das Protokoll im Ordner der App wird weiter geschrieben).
- [x] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus der Nacharbeit zu `65` (Vorschlag der Umsetzung: Logger als Parameter).
- 2026-12-09, umgesetzt:
  - `logger.ts` exportiert nur noch `errorLine`, `folderLog`, den Typ `FolderLog`, `uiErrorReporter` und `logUncaught`; `processLog`, `logToFolder`, `logError`, `logInfo`, `logger` und `reportUiError` sind weg. Kein Modul in `src/main` importiert sie, Tests und E2E-Einstiege auch nicht.
  - Die Schnittstelle bleibt der Port `Logger` (`ports/logger.ts`): `error(operation, error)` und `info(operation, details)`. `info` nimmt schon eine Zeile mit Feldern, daran kann performance/03 die Zeile `start` hängen. Die Routen bekommen `FolderLog` (`RouteDependencies.log`), weil `routeApp` daraus mit `uiErrorReporter(log)` die Fehler der Oberfläche meldet; alle anderen Teile nehmen `Logger` oder `Pick<Logger, 'error' | 'info'>`.
  - `compose` legt das Protokoll einmal an (`folderLog(appFiles.logFolder())`) und reicht es weiter: an `logUncaught`, `createAppData`, `createLanguage`, `createWindows`, `createDiagnostics`, `createAutoSave`, die Seitenleisten-Objekte, `createSessions`, `createBacklogSections`, `createBoardPreferences`, `installMenu`, `mayQuit`, `quitFlow`, `createRouter`, `trackWindowScopes`, die PTY-Adapter und über `RouteDependencies.log` an alle Routen. Was nur Funktion ist, bekommt es als Argument (`attachTerminal`, `runInStartTerminal`, `endGently`, `showAttention`, `windowStateOf`/`rememberWindowState`, `watchActivity`, die Wächter in `explorer/` und `workflow/`, `watchTemplateFolder`); Klassen halten es im Konstruktor (`FolderView`, `WorkflowOfWindow`). In `terminals.ts` trägt jede PTY das Protokoll, das ihr `attachTerminal` bekam, für die Wirkung `lost`.
  - **Abweichung, Form von `AppParts`:** `claudeData` und die Zwischenablage protokollieren, entstehen aber außerhalb von `compose` (`host-parts.ts`, E2E-Einstiege), und den Ordner der Protokolle kennt erst die Hülle. `AppParts` hat darum statt `claudeData`, `dialog`, `shell` und `clipboard` eine Fabrik `logged(log)`, die `compose` nach dem Anlegen des Protokolls aufruft. Beim zweiten Start ruft `compose` sie nicht (Test). `replaceableSystemHost(log)` setzt `globalThis.__minimapHost` darum erst im Zusammenbau, nicht mehr beim Laden des Moduls; der Treiber greift erst nach dem Start darauf zu.
  - `page/window-scope.ts`: `logScopeError` schrieb vor `trackWindowScopes` über `logError`, jetzt nur auf die Konsole. Die Variable selbst bleibt (Modulzustand, nicht Teil dieses Tickets).
  - Deckel: vor diesem Ticket waren es 27 Deklarationen (gezählt wie im Lint-Test auf dem Stand von `feature/fundament`; der Deckel stand noch bei 29), danach 26. Der Deckel steht jetzt bei 26.
  - Tests: Kein `vi.mock` des Loggers mehr; die Tests reichen `{ error: vi.fn(), info: vi.fn() }`. Neu bzw. geschärft: `compose.test.ts` zeigt, dass ein Fehler der Oberfläche (über `routeApp`) und eine gescheiterte Nachricht (über den Router) in `logs/main.log` im Ordner der Hülle landen; `terminals.test.ts` prüft „Terminal verloren“ im übergebenen Protokoll; `quit.test.ts` und `clipboard.test.ts` prüfen den Fake.
- Prüfung (nach dem Rebase auf `feature/fundament` mit 70, architecture/72, architecture/73, architecture/75 und architecture/66): `VITEST_MAX_WORKERS=1 npm run check` grün (Exit 0; 469 Testdateien, 5234 Tests bestanden, 15 übersprungen). Mehrere Läufe wurden vom System beendet (Exit 137, Speicher, andere Agenten liefen parallel) und wiederholt. Beim Rebase kam ein neuer Aufruf von `attachTerminal` in `terminals.test.ts` dazu; er bekommt jetzt auch `log`. `npm run test:pty` grün (Exit 0). `npm run quality:change -- --base feature/fundament`: „No introduced issues in 72 changed files“ (Exit 0).
- Nicht geprüft: E2E-Stufe `fake` (läuft der Koordinator nach dem Merge), darum bleibt das Kriterium offen und das Ticket in seiner Spalte. Keine gestartete App, nichts unter Windows oder macOS; dass das Protokoll im Ordner der App weiter geschrieben wird, zeigt bisher nur `compose.test.ts` mit falscher Hülle.
- 2026-12-09, Review: Alle Kriterien halten. `logger.ts` hat keinen Modulzustand mehr, `logToFolder`/`logError`/`logInfo`/`processLog` kommen in `src` und `tests` nicht mehr vor (nur noch als Muster im Lint-Test `feste-texte`). `compose` legt `folderLog(appFiles.logFolder())` einmal an und reicht es weiter; `compose.test.ts` zeigt Fehler aus `routeApp` und dem Router in `logs/main.log`. Deckel 26, Lint-Test grün. Gezielt gelaufen: `compose`, `zustand-auf-modulebene`, `logger`, `terminals`, `quit`, `routes/clipboard` (6 Dateien, 51 Tests grün). Keine neuen `eslint-disable`/`fallow-ignore`, keine gestrichenen Prüfungen (die `vi.mock`-Erwartungen auf `logError` prüfen jetzt den Fake). E2E-Kriterium angehakt mit dem Lauf `npm run check:full` des Koordinators auf `8836deab` (enthält `327edf0d`, Exit 0): E2E `fake` 102 bestanden / 6 übersprungen, darunter `minimap.e2e.mjs:3276` „protokolliert Fehler der Oberfläche … (Feinschliff 19)“, der `main.log` im Ordner der App liest; `real`, `sprache`, `englisch` grün, Linux-Paket startet und endet sauber. Nicht geprüft: Windows und macOS. Hinweis: `logScopeError` in `page/window-scope.ts` schreibt vor `trackWindowScopes` nur noch auf die Konsole (bewusst, Folgeticket 84).
