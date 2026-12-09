---
stage: build
---
# 147: Logger als Parameter statt Senke auf Modulebene

**What to build:** `src/main/logger.ts` behält nach `124` als einzige Senke auf Modulebene `processLog`, gesetzt über `logToFolder(path)`. Gut 30 Module im Hauptprozess protokollieren über `logError` und `logInfo`, ohne dass der Zusammenbau sie kennt. Der Logger wird wie die übrigen Teile in `compose` gebaut und als Parameter durchgereicht; `logToFolder` und die Senke entfallen.

**Type:** task

**Status:** ready-for-agent

Bezug: [124](124-keine-setter-auf-modulebene.md), Kommentar "logToFolder bleibt"; [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../specs/fundament.md), Welle 3 (Nacharbeit).

## Entwurf

- `folderLog(folder)` gibt es seit `124` als Objekt ohne Modulzustand; `logUncaught(process, log)` und `uiErrorReporter(log)` nehmen es schon als Parameter. Dieses Objekt (oder ein schmaler Typ `Logger` mit `error` und `info`) ist das, was durchgereicht wird.
- `compose` baut den Logger einmal aus dem Ordner der App und gibt ihn den Teilen, die ihn brauchen: Routen über `RouteDependencies`, die von `compose` gebauten Objekte (`createWindows`, `createSessions`, …) über ihre Fabriken. Module, die nur Funktionen sind, bekommen ihn als Argument oder über das Objekt, das sie aufruft.
- Adapter unter `adapters/` dürfen ihn ebenfalls als Parameter bekommen; ein Adapter importiert `logError` nicht mehr.
- `logToFolder`, `logError`, `logInfo` und `processLog` verschwinden aus `logger.ts`. Der Lint-Test `tests/lint/zustand-auf-modulebene.test.ts` zählt danach eine Deklaration weniger; der Deckel sinkt mit.
- Tests übergeben einen Fake-Logger statt `logError` per `vi.mock` zu ersetzen; wo ein Test heute prüft, dass ein Fehler protokolliert wird, prüft er den Fake.
- Nicht Teil dieses Tickets: andere Modulzustände, die `124` stehen ließ (`terminals.ts`, `attention-window.ts`, `stop.ts`, `window-title.ts`).

## Abnahmekriterien

- [ ] `src/main/logger.ts` hat keinen Zustand auf Modulebene mehr; `logToFolder`, `logError` und `logInfo` gibt es nicht mehr, kein Modul in `src/main` importiert sie.
- [ ] `compose` baut den Logger und reicht ihn durch; ein Test zeigt, dass ein Fehler in einer Route im übergebenen Logger landet.
- [ ] Der Deckel in `tests/lint/zustand-auf-modulebene.test.ts` ist um die Senke gesenkt.
- [ ] E2E-Stufe `fake` ist grün (das Protokoll im Ordner der App wird weiter geschrieben).
- [ ] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus der Nacharbeit zu `124` (Vorschlag der Umsetzung: Logger als Parameter).
